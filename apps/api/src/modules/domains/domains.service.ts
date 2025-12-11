import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { SES } from '@aws-sdk/client-ses';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { CreateDomainDto } from './dto/create-domain.dto';
import { UpdateDomainDto } from './dto/update-domain.dto';

interface DomainVerificationStatus {
  domain: string;
  verificationStatus: string;
  dkimTokens: string[];
  spfRecord: string;
  dmarcRecord: string;
}

interface DNSRecordCheckResult {
  isVerified: boolean;
  records: {
    spf: { exists: boolean; value: string };
    dkim: { exists: boolean; tokens: string[] };
    dmarc: { exists: boolean; value: string };
  };
}

@Injectable()
export class DomainsService {
  private readonly sesClient: SES;

  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('DomainsService');

    // Initialize AWS SES client
    this.sesClient = new SES({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
    });
  }

  /**
   * Create a new domain and initiate AWS SES verification
   */
  async create(workspaceId: string, dto: CreateDomainDto): Promise<any> {
    this.logger.logWithMeta('info', `Creating domain: ${dto.domain}`, {
      workspaceId,
      domain: dto.domain,
    });

    // Check if domain already exists for this workspace
    const existingDomain = await this.db.domain.findFirst({
      where: {
        workspaceId,
        domain: dto.domain,
      },
    });

    if (existingDomain) {
      throw new ConflictException(`Domain ${dto.domain} already exists for this workspace`);
    }

    // If this is set as default, unset any existing default domain
    if (dto.isDefault) {
      await this.db.domain.updateMany({
        where: { workspaceId, isDefault: true },
        data: { isDefault: false },
      });
    }

    try {
      // Initiate domain verification with AWS SES
      const verificationResult = await this.sesClient.verifyDomainIdentity({
        Domain: dto.domain,
      });

      this.logger.logWithMeta('info', `AWS SES verification initiated for domain: ${dto.domain}`, {
        verificationToken: verificationResult.VerificationToken,
      });

      // Get DKIM tokens
      const dkimResult = await this.sesClient.verifyDomainDkim({
        Domain: dto.domain,
      });

      const dkimTokens = dkimResult.DkimTokens || [];

      this.logger.logWithMeta('info', `DKIM tokens generated for domain: ${dto.domain}`, {
        tokenCount: dkimTokens.length,
      });

      // Generate SPF and DMARC records
      const spfRecord = `v=spf1 include:amazonses.com ~all`;
      const dmarcRecord = `v=DMARC1; p=quarantine; rua=mailto:postmaster@${dto.domain}`;

      // Create domain record in database
      const domain = await this.db.domain.create({
        data: {
          workspaceId,
          domain: dto.domain,
          verificationToken: verificationResult.VerificationToken || null,
          isVerified: false,
          dkimRecords: dkimTokens,
          spfRecord,
          dmarcRecord,
          isDefault: dto.isDefault || false,
          warmupStatus: 'NOT_STARTED',
          warmupDay: 0,
          dailySendLimit: 50,
        },
      });

      this.logger.logWithMeta('info', `Domain created successfully: ${dto.domain}`, {
        domainId: domain.id,
      });

      return domain;
    } catch (error: any) {
      this.logger.logWithMeta('error', `Failed to create domain: ${dto.domain}`, {
        error: error.message,
        stack: error.stack,
      });

      throw new BadRequestException(
        `Failed to initiate domain verification with AWS SES: ${error.message}`,
      );
    }
  }

  /**
   * Get all domains for a workspace
   */
  async findAll(workspaceId: string): Promise<any[]> {
    return this.db.domain.findMany({
      where: { workspaceId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  /**
   * Get a single domain by ID
   */
  async findOne(workspaceId: string, id: string): Promise<any> {
    const domain = await this.db.domain.findFirst({
      where: { id, workspaceId },
    });

    if (!domain) {
      throw new NotFoundException(`Domain not found`);
    }

    return domain;
  }

  /**
   * Update domain settings
   */
  async update(workspaceId: string, id: string, dto: UpdateDomainDto): Promise<any> {
    const domain = await this.findOne(workspaceId, id);

    // If setting as default, unset any existing default domain
    if (dto.isDefault) {
      await this.db.domain.updateMany({
        where: {
          workspaceId,
          isDefault: true,
          id: { not: id },
        },
        data: { isDefault: false },
      });
    }

    const updatedDomain = await this.db.domain.update({
      where: { id: domain.id },
      data: dto,
    });

    this.logger.logWithMeta('info', `Domain updated: ${domain.domain}`, {
      domainId: id,
      updates: dto,
    });

    return updatedDomain;
  }

  /**
   * Delete a domain
   */
  async remove(workspaceId: string, id: string): Promise<void> {
    const domain = await this.findOne(workspaceId, id);

    // Delete domain identity from AWS SES
    try {
      await this.sesClient.deleteIdentity({
        Identity: domain.domain,
      });

      this.logger.logWithMeta('info', `Domain identity deleted from AWS SES: ${domain.domain}`, {
        domainId: id,
      });
    } catch (error: any) {
      this.logger.logWithMeta('warn', `Failed to delete domain identity from AWS SES: ${domain.domain}`, {
        error: error.message,
      });
      // Continue with database deletion even if SES deletion fails
    }

    await this.db.domain.delete({
      where: { id: domain.id },
    });

    this.logger.logWithMeta('info', `Domain deleted: ${domain.domain}`, {
      domainId: id,
    });
  }

  /**
   * Check verification status with AWS SES
   */
  async checkVerificationStatus(workspaceId: string, id: string): Promise<DomainVerificationStatus> {
    const domain = await this.findOne(workspaceId, id);

    try {
      // Get domain verification attributes
      const result = await this.sesClient.getIdentityVerificationAttributes({
        Identities: [domain.domain],
      });

      const attributes = result.VerificationAttributes?.[domain.domain];
      const verificationStatus = attributes?.VerificationStatus || 'Pending';

      // Get DKIM attributes
      const dkimResult = await this.sesClient.getIdentityDkimAttributes({
        Identities: [domain.domain],
      });

      const dkimAttributes = dkimResult.DkimAttributes?.[domain.domain];
      const dkimTokens = dkimAttributes?.DkimTokens || (domain.dkimRecords as string[]) || [];

      // Update domain verification status in database
      const isVerified = verificationStatus === 'Success';
      const dkimVerified = dkimAttributes?.DkimVerificationStatus === 'Success';

      await this.db.domain.update({
        where: { id: domain.id },
        data: {
          isVerified,
          verifiedAt: isVerified ? new Date() : null,
          dkimVerified,
        },
      });

      this.logger.logWithMeta('info', `Domain verification status checked: ${domain.domain}`, {
        domainId: id,
        verificationStatus,
        isVerified,
        dkimVerified,
      });

      return {
        domain: domain.domain,
        verificationStatus,
        dkimTokens,
        spfRecord: domain.spfRecord || '',
        dmarcRecord: domain.dmarcRecord || '',
      };
    } catch (error: any) {
      this.logger.logWithMeta('error', `Failed to check verification status: ${domain.domain}`, {
        error: error.message,
      });

      throw new BadRequestException(
        `Failed to check domain verification status: ${error.message}`,
      );
    }
  }

  /**
   * Get DNS records that need to be added
   */
  async getDNSRecords(workspaceId: string, id: string): Promise<{
    verification: { type: string; name: string; value: string };
    spf: { type: string; name: string; value: string };
    dkim: Array<{ type: string; name: string; value: string }>;
    dmarc: { type: string; name: string; value: string };
  }> {
    const domain = await this.findOne(workspaceId, id);

    const dkimTokens = (domain.dkimRecords as string[]) || [];

    return {
      verification: {
        type: 'TXT',
        name: `_amazonses.${domain.domain}`,
        value: domain.verificationToken || '',
      },
      spf: {
        type: 'TXT',
        name: domain.domain,
        value: domain.spfRecord || '',
      },
      dkim: dkimTokens.map((token) => ({
        type: 'CNAME',
        name: `${token}._domainkey.${domain.domain}`,
        value: `${token}.dkim.amazonses.com`,
      })),
      dmarc: {
        type: 'TXT',
        name: `_dmarc.${domain.domain}`,
        value: domain.dmarcRecord || '',
      },
    };
  }
}


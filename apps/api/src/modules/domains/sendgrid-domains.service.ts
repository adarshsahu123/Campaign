import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { ConfigService } from '@nestjs/config';
import { CreateDomainDto } from './dto/create-domain.dto';
import { UpdateDomainDto } from './dto/update-domain.dto';
import * as sendgridClient from '@sendgrid/client';

interface SendGridDomainResponse {
  id: number;
  domain: string;
  subdomain: string;
  valid: boolean;
  dns: {
    mail_cname: { valid: boolean; type: string; host: string; data: string };
    dkim1: { valid: boolean; type: string; host: string; data: string };
    dkim2: { valid: boolean; type: string; host: string; data: string };
  };
}

@Injectable()
export class SendGridDomainsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
    private readonly configService: ConfigService,
  ) {
    this.logger.setContext('SendGridDomainsService');

    const apiKey = this.configService.get<string>('SENDGRID_API_KEY');
    if (!apiKey) {
      this.logger.logWithMeta('warn', 'SendGrid API key not configured');
    } else {
      sendgridClient.setApiKey(apiKey);
      this.logger.logWithMeta('info', 'SendGrid domain service initialized');
    }
  }

  /**
   * Create a new domain and authenticate with SendGrid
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
      // Authenticate domain with SendGrid
      const request = {
        method: 'POST' as const,
        url: '/v3/whitelabel/domains',
        body: {
          domain: dto.domain,
          subdomain: 'em', // Standard subdomain for SendGrid
          automatic_security: true, // Auto-generate DKIM keys
          custom_spf: true,
          default: dto.isDefault || false,
        },
      };

      const [response] = await sendgridClient.request(request);
      const sendgridDomain = response.body as SendGridDomainResponse;

      this.logger.logWithMeta('info', `SendGrid domain authentication initiated`, {
        sendgridDomainId: sendgridDomain.id,
        domain: dto.domain,
      });

      // Extract DNS records from SendGrid response
      const dkimRecords = [
        sendgridDomain.dns.dkim1,
        sendgridDomain.dns.dkim2,
      ];

      // Generate SPF and DMARC records
      const spfRecord = `v=spf1 include:sendgrid.net ~all`;
      const dmarcRecord = `v=DMARC1; p=quarantine; rua=mailto:postmaster@${dto.domain}; pct=100`;

      // Create domain record in database
      const domain = await this.db.domain.create({
        data: {
          workspaceId,
          domain: dto.domain,
          verificationToken: sendgridDomain.id.toString(), // Store SendGrid domain ID
          isVerified: sendgridDomain.valid,
          dkimRecords: JSON.stringify(dkimRecords),
          spfRecord,
          dmarcRecord,
          dkimVerified: sendgridDomain.dns.dkim1.valid && sendgridDomain.dns.dkim2.valid,
          spfVerified: false, // Manual verification required
          dmarcVerified: false, // Manual verification required
          isDefault: dto.isDefault || false,
        },
      });

      this.logger.logWithMeta('info', `Domain ${dto.domain} created successfully`, {
        domainId: domain.id,
      });

      return domain;
    } catch (error: any) {
      this.logger.logWithMeta('error', `Failed to create domain ${dto.domain}`, {
        error: error.message,
        response: error.response?.body,
      });

      // Handle SendGrid-specific errors
      if (error.response?.body?.errors) {
        const errorMessages = error.response.body.errors.map((e: any) => e.message).join(', ');
        throw new BadRequestException(`SendGrid error: ${errorMessages}`);
      }

      throw new BadRequestException(`Failed to authenticate domain with SendGrid: ${error.message}`);
    }
  }

  /**
   * Get all domains for a workspace
   */
  async findAll(workspaceId: string): Promise<any[]> {
    return this.db.domain.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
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
      throw new NotFoundException(`Domain with ID ${id} not found`);
    }

    return domain;
  }

  /**
   * Update a domain
   */
  async update(workspaceId: string, id: string, dto: UpdateDomainDto): Promise<any> {
    await this.findOne(workspaceId, id); // Ensure domain exists

    // If setting as default, unset other defaults
    if (dto.isDefault) {
      await this.db.domain.updateMany({
        where: { workspaceId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }

    return this.db.domain.update({
      where: { id },
      data: dto,
    });
  }

  /**
   * Delete a domain
   */
  async remove(workspaceId: string, id: string): Promise<void> {
    const domain = await this.findOne(workspaceId, id);

    // Don't allow deleting if it's the only verified domain
    const verifiedDomainsCount = await this.db.domain.count({
      where: { workspaceId, isVerified: true },
    });

    if (domain.isVerified && verifiedDomainsCount === 1) {
      throw new BadRequestException('Cannot delete the only verified domain. Add another verified domain first.');
    }

    await this.db.domain.delete({ where: { id } });

    this.logger.logWithMeta('info', `Domain ${domain.domain} deleted`, {
      workspaceId,
      domainId: id,
    });
  }

  /**
   * Check verification status with SendGrid
   */
  async checkVerificationStatus(workspaceId: string, id: string): Promise<any> {
    const domain = await this.findOne(workspaceId, id);

    const sendgridDomainId = domain.verificationToken; // We stored SendGrid ID here

    if (!sendgridDomainId) {
      throw new BadRequestException('Domain not registered with SendGrid');
    }

    try {
      // Validate domain with SendGrid
      const validateRequest = {
        method: 'POST' as const,
        url: `/v3/whitelabel/domains/${sendgridDomainId}/validate`,
      };

      const [validateResponse] = await sendgridClient.request(validateRequest);
      const validationResult = validateResponse.body as any;

      // Update domain verification status
      const updatedDomain = await this.db.domain.update({
        where: { id },
        data: {
          isVerified: validationResult.valid || false,
          verifiedAt: validationResult.valid ? new Date() : null,
          dkimVerified: validationResult.validation_results?.dkim1?.valid && 
                        validationResult.validation_results?.dkim2?.valid,
          spfVerified: validationResult.validation_results?.spf?.valid || false,
          dmarcVerified: validationResult.validation_results?.dmarc?.valid || false,
        },
      });

      this.logger.logWithMeta('info', `Domain verification status updated`, {
        domainId: id,
        isVerified: updatedDomain.isVerified,
      });

      return updatedDomain;
    } catch (error: any) {
      this.logger.logWithMeta('error', `Failed to check verification status for domain ${domain.domain}`, {
        error: error.message,
      });

      // Domain might not be verified yet, but don't throw error
      // Just return current state
      return domain;
    }
  }

  /**
   * Get DNS records for a domain
   */
  async getDNSRecords(workspaceId: string, id: string): Promise<any> {
    const domain = await this.findOne(workspaceId, id);

    const sendgridDomainId = domain.verificationToken;

    try {
      // Get domain details from SendGrid
      const request = {
        method: 'GET' as const,
        url: `/v3/whitelabel/domains/${sendgridDomainId}`,
      };

      const [response] = await sendgridClient.request(request);
      const sendgridDomain = response.body as SendGridDomainResponse;

      // Parse DKIM records
      const dkimRecords = domain.dkimRecords 
        ? JSON.parse(domain.dkimRecords as string)
        : [sendgridDomain.dns.dkim1, sendgridDomain.dns.dkim2];

      return {
        verification: {
          type: 'CNAME',
          host: sendgridDomain.dns.mail_cname.host,
          value: sendgridDomain.dns.mail_cname.data,
          status: sendgridDomain.dns.mail_cname.valid ? 'VERIFIED' : 'PENDING',
        },
        spf: {
          type: 'TXT',
          host: domain.domain,
          value: domain.spfRecord || `v=spf1 include:sendgrid.net ~all`,
          status: domain.spfVerified ? 'VERIFIED' : 'PENDING',
        },
        dkim: dkimRecords.map((record: any, index: number) => ({
          type: 'CNAME',
          host: record.host,
          value: record.data,
          status: record.valid ? 'VERIFIED' : 'PENDING',
          key: `dkim${index + 1}`,
        })),
        dmarc: {
          type: 'TXT',
          host: `_dmarc.${domain.domain}`,
          value: domain.dmarcRecord || `v=DMARC1; p=quarantine; rua=mailto:postmaster@${domain.domain}; pct=100`,
          status: domain.dmarcVerified ? 'VERIFIED' : 'PENDING',
        },
      };
    } catch (error: any) {
      this.logger.logWithMeta('error', `Failed to get DNS records for domain ${domain.domain}`, {
        error: error.message,
      });

      // Fallback to database records if SendGrid API fails
      const dkimRecords = domain.dkimRecords ? JSON.parse(domain.dkimRecords as string) : [];

      return {
        verification: {
          type: 'CNAME',
          host: `em.${domain.domain}`,
          value: 'Check SendGrid dashboard',
          status: domain.isVerified ? 'VERIFIED' : 'PENDING',
        },
        spf: {
          type: 'TXT',
          host: domain.domain,
          value: domain.spfRecord || `v=spf1 include:sendgrid.net ~all`,
          status: domain.spfVerified ? 'VERIFIED' : 'PENDING',
        },
        dkim: dkimRecords.map((record: any, index: number) => ({
          type: 'CNAME',
          host: record.host || `s${index + 1}._domainkey.${domain.domain}`,
          value: record.data || 'Check SendGrid dashboard',
          status: record.valid ? 'VERIFIED' : 'PENDING',
          key: `dkim${index + 1}`,
        })),
        dmarc: {
          type: 'TXT',
          host: `_dmarc.${domain.domain}`,
          value: domain.dmarcRecord || `v=DMARC1; p=quarantine; rua=mailto:postmaster@${domain.domain}; pct=100`,
          status: domain.dmarcVerified ? 'VERIFIED' : 'PENDING',
        },
      };
    }
  }
}


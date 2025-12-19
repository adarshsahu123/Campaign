import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { DatabaseService } from '@/common/database/database.service';
import { EncryptionService } from '@/common/encryption/encryption.service';

export type WhatsAppProvider = 'meta';

export interface WorkspaceWhatsAppConfig {
  provider: WhatsAppProvider;
  accessToken?: string; // encrypted at rest
  phoneNumberId?: string;
  businessAccountId?: string;
  apiVersion?: string;
  isActive?: boolean;
  verifiedAt?: string;
}

export interface WorkspaceWhatsAppConfigPublic {
  provider: WhatsAppProvider | null;
  phoneNumberId?: string | null;
  businessAccountId?: string | null;
  apiVersion?: string | null;
  isActive: boolean;
  verifiedAt?: string | null;
  hasAccessToken: boolean;
}

@Injectable()
export class ProviderCredentialsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly encryption: EncryptionService,
    private readonly configService: ConfigService,
  ) {}

  async getWorkspaceWhatsAppConfigPublic(workspaceId: string, tenantId: string): Promise<WorkspaceWhatsAppConfigPublic> {
    const ws = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
      select: { whatsappConfig: true },
    });

    const cfg = (ws?.whatsappConfig || null) as any as WorkspaceWhatsAppConfig | null;
    if (!cfg) {
      return {
        provider: null,
        isActive: false,
        verifiedAt: null,
        hasAccessToken: false,
        phoneNumberId: null,
        businessAccountId: null,
        apiVersion: null,
      };
    }

    return {
      provider: cfg.provider || 'meta',
      phoneNumberId: cfg.phoneNumberId || null,
      businessAccountId: cfg.businessAccountId || null,
      apiVersion: cfg.apiVersion || 'v21.0',
      isActive: !!cfg.isActive,
      verifiedAt: cfg.verifiedAt || null,
      hasAccessToken: !!cfg.accessToken,
    };
  }

  /**
   * Returns decrypted access token if stored; otherwise null.
   */
  async getWorkspaceWhatsAppConfigDecrypted(
    workspaceId: string,
    tenantId: string,
  ): Promise<(WorkspaceWhatsAppConfig & { accessToken?: string }) | null> {
    const ws = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
      select: { whatsappConfig: true },
    });

    const cfg = (ws?.whatsappConfig || null) as any as WorkspaceWhatsAppConfig | null;
    if (!cfg) return null;

    const out: WorkspaceWhatsAppConfig = { ...cfg };
    if (out.accessToken) {
      out.accessToken = this.encryption.decrypt(out.accessToken);
    }
    return out;
  }

  async upsertWorkspaceWhatsAppConfig(
    workspaceId: string,
    tenantId: string,
    input: Partial<WorkspaceWhatsAppConfig> & { accessToken?: string },
  ): Promise<WorkspaceWhatsAppConfigPublic> {
    const cfg: WorkspaceWhatsAppConfig = {
      provider: input.provider || 'meta',
      phoneNumberId: input.phoneNumberId,
      businessAccountId: input.businessAccountId,
      apiVersion: input.apiVersion || 'v21.0',
      isActive: input.isActive ?? true,
      verifiedAt: input.verifiedAt,
    };

    if (input.accessToken) {
      cfg.accessToken = this.encryption.encrypt(input.accessToken);
    } else {
      // preserve existing encrypted token if user doesn't provide a new one
      const existing = await this.db.workspace.findFirst({
        where: { id: workspaceId, tenantId },
        select: { whatsappConfig: true },
      });
      const existingCfg = (existing?.whatsappConfig || null) as any as WorkspaceWhatsAppConfig | null;
      if (existingCfg?.accessToken) {
        cfg.accessToken = existingCfg.accessToken;
      }
    }

    await this.db.workspace.update({
      where: { id: workspaceId, tenantId },
      data: { whatsappConfig: cfg as any },
    });

    return this.getWorkspaceWhatsAppConfigPublic(workspaceId, tenantId);
  }

  /**
   * Resolve WhatsApp credentials for sending.
   * If workspace config is missing/inactive, fall back to environment variables.
   */
  async resolveWhatsAppSendCredentials(workspaceId?: string | null): Promise<{
    accessToken: string;
    phoneNumberId: string;
    businessAccountId?: string;
    apiVersion: string;
    source: 'workspace' | 'env';
  }> {
    if (workspaceId) {
      const ws = await this.db.workspace.findUnique({
        where: { id: workspaceId },
        select: { whatsappConfig: true, tenantId: true },
      });
      const cfg = (ws?.whatsappConfig || null) as any as WorkspaceWhatsAppConfig | null;

      if (cfg?.isActive && cfg?.accessToken && cfg?.phoneNumberId) {
        return {
          accessToken: this.encryption.decrypt(cfg.accessToken),
          phoneNumberId: cfg.phoneNumberId,
          businessAccountId: cfg.businessAccountId,
          apiVersion: cfg.apiVersion || 'v21.0',
          source: 'workspace',
        };
      }
    }

    // Fallback to env
    const accessToken = this.configService.get<string>('META_WHATSAPP_ACCESS_TOKEN') || '';
    const phoneNumberId = this.configService.get<string>('META_WHATSAPP_PHONE_NUMBER_ID') || '';
    const businessAccountId = this.configService.get<string>('META_WHATSAPP_BUSINESS_ACCOUNT_ID') || '';
    const apiVersion = this.configService.get<string>('META_API_VERSION') || 'v21.0';

    return {
      accessToken,
      phoneNumberId,
      businessAccountId: businessAccountId || undefined,
      apiVersion,
      source: 'env',
    };
  }

  async testMetaWhatsAppConfig(input: {
    accessToken: string;
    phoneNumberId: string;
    apiVersion?: string;
  }): Promise<{ ok: boolean; phone?: any }> {
    const apiVersion = input.apiVersion || 'v21.0';
    const baseUrl = `https://graph.facebook.com/${apiVersion}`;

    // Minimal call to validate token + phone_number_id
    const resp = await axios.get(`${baseUrl}/${input.phoneNumberId}`, {
      headers: { Authorization: `Bearer ${input.accessToken}` },
      params: {
        fields: 'display_phone_number,verified_name,code_verification_status,quality_rating',
      },
    });

    return { ok: true, phone: resp.data };
  }
}



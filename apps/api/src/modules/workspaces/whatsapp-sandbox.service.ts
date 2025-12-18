import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { MetaProvider } from '@/modules/messaging/providers/whatsapp/meta.provider';
import { ConfigService } from '@nestjs/config';
import { ProviderCredentialsService } from '@/common/provider-credentials/provider-credentials.service';
import axios from 'axios';

type OtpEntry = {
  otp: string;
  expiresAt: number;
  attempts: number;
};

function normalizePhoneDigits(phone: string): string {
  return String(phone || '').replace(/\D/g, '');
}

@Injectable()
export class WhatsAppSandboxService {
  private readonly logger = new Logger(WhatsAppSandboxService.name);
  private readonly otpStore = new Map<string, OtpEntry>(); // key = `${workspaceId}:${digits}`

  constructor(
    private readonly db: DatabaseService,
    private readonly metaProvider: MetaProvider,
    private readonly configService: ConfigService,
    private readonly providerCredentials: ProviderCredentialsService,
  ) {}

  private key(workspaceId: string, digits: string) {
    return `${workspaceId}:${digits}`;
  }

  async sendOtp(workspaceId: string, tenantId: string, phone: string) {
    const digits = normalizePhoneDigits(phone);
    if (digits.length < 10 || digits.length > 15) {
      throw new BadRequestException('Invalid phone number');
    }

    const ws = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
      select: { id: true },
    });
    if (!ws) throw new NotFoundException('Workspace not found');

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 10 * 60 * 1000;
    this.otpStore.set(this.key(workspaceId, digits), { otp, expiresAt, attempts: 0 });

    // Prefer template message (works outside 24h window)
    const otpTemplateName =
      this.configService.get<string>('WHATSAPP_SANDBOX_OTP_TEMPLATE_NAME') ||
      this.configService.get<string>('META_WHATSAPP_OTP_TEMPLATE_NAME') ||
      '';
    const otpTemplateLanguage =
      this.configService.get<string>('WHATSAPP_SANDBOX_OTP_TEMPLATE_LANGUAGE') || 'en_US';

    const result = otpTemplateName
      ? await this.metaProvider.send({
          to: digits,
          content: '',
          templateName: otpTemplateName,
          variables: { '1': otp },
          metadata: { templateLanguage: otpTemplateLanguage },
        } as any)
      : await this.metaProvider.sendSessionMessage(
          digits,
          `Your VIZIQO WhatsApp sandbox verification code is: ${otp}\n\nThis code will expire in 10 minutes.`,
        );
    if (!result.success) {
      this.logger.error(`Failed to send sandbox OTP to ${digits}: ${result.error}`);
      // If using session message, common reason is 24h window restriction.
      if (!otpTemplateName && String(result.error || '').toLowerCase().includes('24-hour')) {
        throw new BadRequestException(
          'Cannot deliver OTP yet. Please send a WhatsApp message ("Hi") to our sandbox number first to open the 24-hour window, then retry. For production-grade OTP, configure WHATSAPP_SANDBOX_OTP_TEMPLATE_NAME to use a WhatsApp template.',
        );
      }
      throw new BadRequestException(result.error || 'Failed to send OTP. Please try again.');
    }

    const creds = await this.providerCredentials.resolveWhatsAppSendCredentials(null);
    this.logger.log(
      `Sandbox OTP accepted by Meta. to=${digits} providerMessageId=${result.providerMessageId || 'n/a'} senderPhoneNumberId=${creds.phoneNumberId}`,
    );

    return {
      success: true,
      message: 'OTP sent to your WhatsApp',
      providerMessageId: result.providerMessageId || null,
      senderPhoneNumberId: creds.phoneNumberId || null,
      usedTemplate: !!otpTemplateName,
      templateName: otpTemplateName || null,
    };
  }

  async verifyOtp(workspaceId: string, tenantId: string, phone: string, otp: string) {
    const digits = normalizePhoneDigits(phone);
    if (!/^\d{6}$/.test(String(otp))) {
      throw new BadRequestException('OTP must be 6 digits');
    }

    const ws = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
      select: { id: true, settings: true },
    });
    if (!ws) throw new NotFoundException('Workspace not found');

    const entryKey = this.key(workspaceId, digits);
    const entry = this.otpStore.get(entryKey);
    if (!entry) throw new BadRequestException('OTP not found or expired. Please request a new OTP.');
    if (Date.now() > entry.expiresAt) {
      this.otpStore.delete(entryKey);
      throw new BadRequestException('OTP expired. Please request a new OTP.');
    }
    if (entry.attempts >= 5) {
      this.otpStore.delete(entryKey);
      throw new BadRequestException('Too many failed attempts. Please request a new OTP.');
    }
    if (entry.otp !== otp) {
      entry.attempts += 1;
      this.otpStore.set(entryKey, entry);
      throw new BadRequestException('Invalid OTP. Please try again.');
    }

    this.otpStore.delete(entryKey);

    const settings: any = (ws.settings || {}) as any;
    const sandbox = settings.whatsappSandbox || {};
    const verifiedPhones: string[] = Array.isArray(sandbox.verifiedPhones) ? sandbox.verifiedPhones : [];
    const next = Array.from(new Set([...verifiedPhones, digits]));

    await this.db.workspace.update({
      where: { id: workspaceId, tenantId },
      data: {
        settings: {
          ...(settings || {}),
          whatsappSandbox: {
            ...(sandbox || {}),
            verifiedPhones: next,
            updatedAt: new Date().toISOString(),
          },
        } as any,
      },
    });

    return { success: true, verifiedPhone: digits };
  }

  async getSandboxStatus(workspaceId: string, tenantId: string) {
    const ws = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
      select: { settings: true },
    });
    if (!ws) throw new NotFoundException('Workspace not found');

    const settings: any = (ws.settings || {}) as any;
    const verifiedPhones: string[] = settings?.whatsappSandbox?.verifiedPhones || [];

    return {
      verifiedPhones: Array.isArray(verifiedPhones) ? verifiedPhones : [],
    };
  }

  /**
   * Returns the sandbox sender details (shared env-based Meta sender).
   * UI uses this to render QR / click-to-chat.
   */
  async getSandboxSenderInfo() {
    const creds = await this.providerCredentials.resolveWhatsAppSendCredentials(null);
    if (!creds.accessToken || !creds.phoneNumberId) {
      throw new BadRequestException('Sandbox WhatsApp sender is not configured on server (.env)');
    }

    const baseUrl = `https://graph.facebook.com/${creds.apiVersion || 'v21.0'}`;
    const resp = await axios.get(`${baseUrl}/${creds.phoneNumberId}`, {
      headers: { Authorization: `Bearer ${creds.accessToken}` },
      params: { fields: 'display_phone_number,verified_name' },
    });

    const displayPhoneNumber = resp.data?.display_phone_number || null;
    const verifiedName = resp.data?.verified_name || null;
    const digits = displayPhoneNumber ? String(displayPhoneNumber).replace(/\D/g, '') : null;

    // Click-to-chat supports prefilled text via ?text=...
    const defaultText = 'Hi';
    const waMeUrl = digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(defaultText)}`
      : null;

    return {
      phoneNumberId: creds.phoneNumberId,
      displayPhoneNumber,
      verifiedName,
      waMeUrl,
      defaultText,
    };
  }
}



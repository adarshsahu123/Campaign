import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { PlanTier, SubscriptionStatus, InvoiceStatus } from '@viziqo/database';
import { SUBSCRIPTION_PLANS, getPlanById, getPlanLimits } from './subscription-plans.config';

export interface UsageMetrics {
  contacts: number;
  emailsSent: number;
  smsSent: number;
  whatsappSent: number;
  automations: number;
  workspaces: number;
  users: number;
}

export interface UsageLimits {
  contacts: number;
  emailsPerMonth: number;
  smsPerMonth: number;
  whatsappPerMonth: number;
  automations: number;
  workspaces: number;
  users: number;
}

export interface UsageStatus {
  metrics: UsageMetrics;
  limits: UsageLimits;
  usagePercentages: {
    contacts: number;
    emails: number;
    sms: number;
    whatsapp: number;
    automations: number;
    workspaces: number;
    users: number;
  };
  isOverLimit: {
    contacts: boolean;
    emails: boolean;
    sms: boolean;
    whatsapp: boolean;
    automations: boolean;
    workspaces: boolean;
    users: boolean;
  };
}

@Injectable()
export class BillingService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Initialize trial for a new tenant
   */
  async initializeTrial(tenantId: string): Promise<void> {
    const trialDays = 14;
    const now = new Date();
    const trialEndAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);

    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        plan: PlanTier.TRIAL,
        trialStartAt: now,
        trialEndAt,
        trialConverted: false,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
      },
    });
  }

  /**
   * Get trial status
   */
  async getTrialStatus(tenantId: string): Promise<{
    isTrialActive: boolean;
    daysRemaining: number;
    trialEndAt: Date | null;
    trialStartAt: Date | null;
    trialConverted: boolean;
  }> {
    const tenant = await this.db.tenant.findUnique({
      where: { id: tenantId },
      select: {
        plan: true,
        trialStartAt: true,
        trialEndAt: true,
        trialConverted: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const now = new Date();
    const isTrialActive =
      tenant.plan === PlanTier.TRIAL &&
      tenant.trialEndAt !== null &&
      tenant.trialEndAt > now &&
      !tenant.trialConverted;

    const daysRemaining = tenant.trialEndAt
      ? Math.max(0, Math.ceil((tenant.trialEndAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      : 0;

    return {
      isTrialActive,
      daysRemaining,
      trialEndAt: tenant.trialEndAt,
      trialStartAt: tenant.trialStartAt,
      trialConverted: tenant.trialConverted,
    };
  }

  /**
   * Get usage metrics for a tenant
   */
  async getUsageMetrics(tenantId: string): Promise<UsageMetrics> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Get all workspaces for this tenant
    const workspaces = await this.db.workspace.findMany({
      where: { tenantId },
      select: { id: true },
    });
    const workspaceIds = workspaces.map((w: { id: string }) => w.id);

    // Count contacts
    const contactsCount = await this.db.contact.count({
      where: {
        workspaceId: { in: workspaceIds },
        status: { not: 'SUPPRESSED' },
      },
    });

    // Count emails sent this month
    const emailsSent = await this.db.message.count({
      where: {
        OR: [
          {
            campaign: {
              workspaceId: { in: workspaceIds },
            },
          },
          {
            contact: {
              workspaceId: { in: workspaceIds },
            },
          },
        ],
        channel: 'EMAIL',
        sentAt: { gte: startOfMonth },
      },
    });

    // Count SMS sent this month
    const smsSent = await this.db.message.count({
      where: {
        OR: [
          {
            campaign: {
              workspaceId: { in: workspaceIds },
            },
          },
          {
            contact: {
              workspaceId: { in: workspaceIds },
            },
          },
        ],
        channel: 'SMS',
        sentAt: { gte: startOfMonth },
      },
    });

    // Count WhatsApp sent this month
    const whatsappSent = await this.db.message.count({
      where: {
        OR: [
          {
            campaign: {
              workspaceId: { in: workspaceIds },
            },
          },
          {
            contact: {
              workspaceId: { in: workspaceIds },
            },
          },
        ],
        channel: 'WHATSAPP',
        sentAt: { gte: startOfMonth },
      },
    });

    // Count active automations
    const automations = await this.db.automation.count({
      where: {
        workspaceId: { in: workspaceIds },
        status: { in: ['ACTIVE', 'PAUSED'] },
      },
    });

    // Count users
    const users = await this.db.user.count({
      where: { tenantId },
    });

    return {
      contacts: contactsCount,
      emailsSent,
      smsSent,
      whatsappSent,
      automations,
      workspaces: workspaces.length,
      users,
    };
  }

  /**
   * Get usage status (metrics + limits + percentages)
   */
  async getUsageStatus(tenantId: string): Promise<UsageStatus> {
    const tenant = await this.db.tenant.findUnique({
      where: { id: tenantId },
      select: { plan: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const metrics = await this.getUsageMetrics(tenantId);
    const planLimits = getPlanLimits(tenant.plan);

    if (!planLimits) {
      throw new NotFoundException('Plan limits not found');
    }

    const limits: UsageLimits = {
      contacts: planLimits.contacts === -1 ? Number.MAX_SAFE_INTEGER : planLimits.contacts,
      emailsPerMonth: planLimits.emailsPerMonth === -1 ? Number.MAX_SAFE_INTEGER : planLimits.emailsPerMonth,
      smsPerMonth: planLimits.smsPerMonth === -1 ? Number.MAX_SAFE_INTEGER : planLimits.smsPerMonth,
      whatsappPerMonth: planLimits.whatsappPerMonth === -1 ? Number.MAX_SAFE_INTEGER : planLimits.whatsappPerMonth,
      automations: planLimits.automations === -1 ? Number.MAX_SAFE_INTEGER : planLimits.automations,
      workspaces: planLimits.workspaces === -1 ? Number.MAX_SAFE_INTEGER : planLimits.workspaces,
      users: planLimits.users === -1 ? Number.MAX_SAFE_INTEGER : planLimits.users,
    };

    const usagePercentages = {
      contacts: limits.contacts > 0 ? (metrics.contacts / limits.contacts) * 100 : 0,
      emails: limits.emailsPerMonth > 0 ? (metrics.emailsSent / limits.emailsPerMonth) * 100 : 0,
      sms: limits.smsPerMonth > 0 ? (metrics.smsSent / limits.smsPerMonth) * 100 : 0,
      whatsapp: limits.whatsappPerMonth > 0 ? (metrics.whatsappSent / limits.whatsappPerMonth) * 100 : 0,
      automations: limits.automations > 0 ? (metrics.automations / limits.automations) * 100 : 0,
      workspaces: limits.workspaces > 0 ? (metrics.workspaces / limits.workspaces) * 100 : 0,
      users: limits.users > 0 ? (metrics.users / limits.users) * 100 : 0,
    };

    const isOverLimit = {
      contacts: metrics.contacts >= limits.contacts,
      emails: metrics.emailsSent >= limits.emailsPerMonth,
      sms: metrics.smsSent >= limits.smsPerMonth,
      whatsapp: metrics.whatsappSent >= limits.whatsappPerMonth,
      automations: metrics.automations >= limits.automations,
      workspaces: metrics.workspaces >= limits.workspaces,
      users: metrics.users >= limits.users,
    };

    return {
      metrics,
      limits,
      usagePercentages,
      isOverLimit,
    };
  }

  /**
   * Upgrade or downgrade plan
   */
  async changePlan(tenantId: string, newPlan: PlanTier): Promise<void> {
    const tenant = await this.db.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    if (tenant.plan === newPlan) {
      throw new BadRequestException('Already on this plan');
    }

    const plan = getPlanById(newPlan);
    if (!plan) {
      throw new BadRequestException('Invalid plan');
    }

    // Update tenant plan
    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        plan: newPlan,
        // If upgrading from trial, mark as converted
        trialConverted: tenant.plan === PlanTier.TRIAL ? true : tenant.trialConverted,
      },
    });
  }

  /**
   * Generate invoice
   */
  async generateInvoice(
    tenantId: string,
    subtotal: number,
    taxAmount: number,
    currency: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<string> {
    const tenant = await this.db.tenant.findUnique({
      where: { id: tenantId },
      include: {
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Generate invoice number
    const invoiceCount = tenant.invoices.length;
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(invoiceCount + 1).padStart(6, '0')}`;

    const total = subtotal + taxAmount;

    const invoice = await this.db.invoice.create({
      data: {
        tenantId,
        invoiceNumber,
        subtotal,
        taxAmount,
        total,
        currency,
        periodStart,
        periodEnd,
        status: InvoiceStatus.PENDING,
      },
    });

    return invoice.id;
  }

  /**
   * Mark invoice as paid
   */
  async markInvoiceAsPaid(invoiceId: string): Promise<void> {
    await this.db.invoice.update({
      where: { id: invoiceId },
      data: {
        status: InvoiceStatus.PAID,
        paidAt: new Date(),
      },
    });
  }

  /**
   * Get invoices for tenant
   */
  async getInvoices(tenantId: string, limit: number = 50): Promise<any[]> {
    return this.db.invoice.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}


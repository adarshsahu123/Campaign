import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '@/common/database/database.service';
import { PlanTier, SubscriptionStatus } from '@viziqo/database';

// Stripe import - optional (parked for now, requires company registration)
let Stripe: any;
try {
  Stripe = require('stripe');
} catch (e) {
  // Stripe not installed - service will be disabled
}

@Injectable()
export class StripeService implements OnModuleInit {
  private readonly logger = new Logger(StripeService.name);
  private stripe: any; // Stripe instance (optional, parked for now)
  private readonly webhookSecret: string;

  constructor(
    private configService: ConfigService,
    private db: DatabaseService,
  ) {
    if (!Stripe) {
      this.logger.warn('Stripe package not installed. Stripe features are disabled (parked until company registration).');
      return;
    }

    const apiKey = this.configService.get<string>('STRIPE_SECRET_KEY');
    if (!apiKey) {
      this.logger.warn('STRIPE_SECRET_KEY not found. Stripe features will be disabled.');
    } else {
      this.stripe = new Stripe(apiKey, {
        apiVersion: '2024-12-18.acacia',
      });
    }
    this.webhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET') || '';
  }

  onModuleInit() {
    if (this.stripe) {
      this.logger.log('Stripe service initialized');
    }
  }

  /**
   * Create a Stripe customer for a tenant
   */
  async createCustomer(tenantId: string, email: string, name?: string): Promise<any> {
    if (!this.stripe) {
      throw new Error('Stripe is not configured');
    }

    const customer = await this.stripe.customers.create({
      email,
      name,
      metadata: {
        tenantId,
      },
    });

    // Update tenant with Stripe customer ID
    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        // Store customer ID in subscriptionId field for now (or add a new field)
        subscriptionId: customer.id,
      },
    });

    return customer;
  }

  /**
   * Create a checkout session for subscription
   */
  async createCheckoutSession(
    tenantId: string,
    priceId: string,
    successUrl: string,
    cancelUrl: string,
  ): Promise<any> {
    if (!this.stripe) {
      throw new Error('Stripe is not configured');
    }

    const tenant = await this.db.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Get or create Stripe customer
    let customerId = tenant.subscriptionId;
    if (!customerId || !customerId.startsWith('cus_')) {
      // Create customer if doesn't exist
      const user = await this.db.user.findFirst({
        where: { tenantId },
      });
      const customer = await this.createCustomer(
        tenantId,
        user?.email || 'customer@example.com',
        tenant.name,
      );
      customerId = customer.id;
    }

    const session = await this.stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        tenantId,
      },
      subscription_data: {
        metadata: {
          tenantId,
        },
      },
    });

    return session;
  }

  /**
   * Create a billing portal session
   */
  async createBillingPortalSession(
    tenantId: string,
    returnUrl: string,
  ): Promise<any> {
    if (!this.stripe) {
      throw new Error('Stripe is not configured');
    }

    const tenant = await this.db.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant?.subscriptionId || !tenant.subscriptionId.startsWith('cus_')) {
      throw new Error('No Stripe customer found for tenant');
    }

    const session = await this.stripe.billingPortal.sessions.create({
      customer: tenant.subscriptionId,
      return_url: returnUrl,
    });

    return session;
  }

  /**
   * Get subscription details
   */
  async getSubscription(subscriptionId: string): Promise<any> {
    if (!this.stripe) {
      throw new Error('Stripe is not configured');
    }

    return this.stripe.subscriptions.retrieve(subscriptionId);
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(
    subscriptionId: string,
    immediately = false,
  ): Promise<any> {
    if (!this.stripe) {
      throw new Error('Stripe is not configured');
    }

    if (immediately) {
      return this.stripe.subscriptions.cancel(subscriptionId);
    } else {
      // Cancel at period end
      return this.stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
    }
  }

  /**
   * Update subscription (change plan)
   */
  async updateSubscription(
    subscriptionId: string,
    newPriceId: string,
  ): Promise<any> {
    if (!this.stripe) {
      throw new Error('Stripe is not configured');
    }

    const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);

    return this.stripe.subscriptions.update(subscriptionId, {
      items: [
        {
          id: subscription.items.data[0].id,
          price: newPriceId,
        },
      ],
      proration_behavior: 'always_invoice',
    });
  }

  /**
   * Handle webhook event
   */
  async handleWebhook(signature: string, body: string): Promise<void> {
    if (!this.stripe || !this.webhookSecret) {
      throw new Error('Stripe webhook is not configured');
    }

    let event: any;
    try {
      event = this.stripe.webhooks.constructEvent(body, signature, this.webhookSecret);
    } catch (err: any) {
      this.logger.error(`Webhook signature verification failed: ${err.message}`);
      throw new Error(`Webhook Error: ${err.message}`);
    }

    this.logger.log(`Processing webhook event: ${event.type}`);

    switch (event.type) {
      case 'checkout.session.completed':
        await this.handleCheckoutCompleted(event.data.object as any);
        break;

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object as any);
        break;

      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(event.data.object as any);
        break;

      case 'invoice.paid':
        await this.handleInvoicePaid(event.data.object as any);
        break;

      case 'invoice.payment_failed':
        await this.handleInvoicePaymentFailed(event.data.object as any);
        break;

      default:
        this.logger.log(`Unhandled event type: ${event.type}`);
    }
  }

  private async handleCheckoutCompleted(session: any): Promise<void> {
    const tenantId = session.metadata?.tenantId;
    if (!tenantId) {
      this.logger.warn('No tenantId in checkout session metadata');
      return;
    }

    const subscriptionId = session.subscription as string;
    if (!subscriptionId) {
      this.logger.warn('No subscription ID in checkout session');
      return;
    }

    const subscription = await this.getSubscription(subscriptionId);
    await this.syncSubscriptionToTenant(tenantId, subscription);
  }

  private async handleSubscriptionUpdated(subscription: any): Promise<void> {
    const tenantId = subscription.metadata?.tenantId;
    if (!tenantId) {
      this.logger.warn('No tenantId in subscription metadata');
      return;
    }

    await this.syncSubscriptionToTenant(tenantId, subscription);
  }

  private async handleSubscriptionDeleted(subscription: any): Promise<void> {
    const tenantId = subscription.metadata?.tenantId;
    if (!tenantId) {
      this.logger.warn('No tenantId in subscription metadata');
      return;
    }

    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionStatus: SubscriptionStatus.CANCELLED,
        plan: PlanTier.TRIAL,
        subscriptionId: null,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      },
    });

    this.logger.log(`Subscription cancelled for tenant: ${tenantId}`);
  }

  private async handleInvoicePaid(invoice: any): Promise<void> {
    const subscriptionId = invoice.subscription as string;
    if (!subscriptionId) {
      return;
    }

    const subscription = await this.getSubscription(subscriptionId);
    const tenantId = subscription.metadata?.tenantId;
    if (!tenantId) {
      return;
    }

    // Create invoice record
    await this.db.invoice.create({
      data: {
        tenantId,
        invoiceNumber: invoice.number || `INV-${Date.now()}`,
        subtotal: invoice.subtotal / 100, // Convert from cents
        taxAmount: (invoice.tax || 0) / 100,
        total: invoice.amount_paid / 100,
        currency: invoice.currency.toUpperCase(),
        periodStart: new Date(invoice.period_start * 1000),
        periodEnd: new Date(invoice.period_end * 1000),
        status: 'PAID',
        paidAt: new Date(),
        pdfUrl: invoice.hosted_invoice_url || null,
      },
    });

    this.logger.log(`Invoice paid for tenant: ${tenantId}`);
  }

  private async handleInvoicePaymentFailed(invoice: any): Promise<void> {
    const subscriptionId = invoice.subscription as string;
    if (!subscriptionId) {
      return;
    }

    const subscription = await this.getSubscription(subscriptionId);
    const tenantId = subscription.metadata?.tenantId;
    if (!tenantId) {
      return;
    }

    // Update tenant subscription status
    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionStatus: SubscriptionStatus.PAST_DUE,
      },
    });

    this.logger.warn(`Invoice payment failed for tenant: ${tenantId}`);
  }

  private async syncSubscriptionToTenant(
    tenantId: string,
    subscription: any,
  ): Promise<void> {
    const priceId = subscription.items.data[0]?.price.id;
    const plan = this.getPlanFromPriceId(priceId);

    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionId: subscription.id,
        subscriptionStatus: this.mapSubscriptionStatus(subscription.status),
        plan,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      },
    });

    this.logger.log(`Subscription synced for tenant: ${tenantId}, plan: ${plan}`);
  }

  private getPlanFromPriceId(priceId: string): PlanTier {
    // Map Stripe price IDs to plan tiers
    // These should match your Stripe product/price IDs
    const priceIdToPlan: Record<string, PlanTier> = {
      // Add your actual Stripe price IDs here
      // Example: 'price_xxx': PlanTier.STARTER,
    };

    return priceIdToPlan[priceId] || PlanTier.TRIAL;
  }

  private mapSubscriptionStatus(status: string): SubscriptionStatus {
    const statusMap: Record<string, SubscriptionStatus> = {
      active: SubscriptionStatus.ACTIVE,
      past_due: SubscriptionStatus.PAST_DUE,
      canceled: SubscriptionStatus.CANCELLED,
      unpaid: SubscriptionStatus.PAST_DUE,
      incomplete: SubscriptionStatus.PAST_DUE,
      incomplete_expired: SubscriptionStatus.CANCELLED,
      trialing: SubscriptionStatus.ACTIVE,
      paused: SubscriptionStatus.PAUSED,
    };

    return statusMap[status] || SubscriptionStatus.ACTIVE;
  }
}

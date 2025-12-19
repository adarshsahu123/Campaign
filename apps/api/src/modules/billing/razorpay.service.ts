import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
const Razorpay = require('razorpay');
import { DatabaseService } from '@/common/database/database.service';
import { PlanTier, SubscriptionStatus } from '@viziqo/database';
import * as crypto from 'crypto';

@Injectable()
export class RazorpayService implements OnModuleInit {
  private readonly logger = new Logger(RazorpayService.name);
  private razorpay: any; // Razorpay instance (no TypeScript types available)
  private readonly webhookSecret: string;

  constructor(
    private configService: ConfigService,
    private db: DatabaseService,
  ) {
    const keyId = this.configService.get<string>('RAZORPAY_KEY_ID');
    const keySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET');
    
    if (!keyId || !keySecret) {
      this.logger.warn('RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET not found. Razorpay features will be disabled.');
    } else {
      this.razorpay = new Razorpay({
        key_id: keyId,
        key_secret: keySecret,
      });
    }
    this.webhookSecret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET') || '';
  }

  onModuleInit() {
    if (this.razorpay) {
      this.logger.log('Razorpay service initialized');
    }
  }

  /**
   * Create a Razorpay customer for a tenant
   */
  async createCustomer(tenantId: string, email: string, name?: string, contact?: string): Promise<any> {
    if (!this.razorpay) {
      throw new Error('Razorpay is not configured');
    }

    const customer = await this.razorpay.customers.create({
      name: name || email,
      email,
      contact: contact || '',
      notes: {
        tenantId,
      },
    });

    // Update tenant with Razorpay customer ID
    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionId: customer.id, // Store customer ID temporarily
      },
    });

    return customer;
  }

  /**
   * Create a subscription plan in Razorpay
   */
  async createPlan(
    name: string,
    amount: number, // in rupees (₹29 = 29)
    interval: 'daily' | 'weekly' | 'monthly' | 'yearly' = 'monthly',
    period: number = 1,
  ): Promise<any> {
    if (!this.razorpay) {
      throw new Error('Razorpay is not configured');
    }

    const plan = await this.razorpay.plans.create({
      period,
      interval,
      item: {
        name,
        amount: Math.round(amount * 100), // Convert rupees to paise
        currency: 'INR',
        description: `${name} subscription plan`,
      },
    });

    return plan;
  }

  /**
   * Create a subscription for a customer
   */
  async createSubscription(
    tenantId: string,
    planId: string,
    totalCount?: number, // Number of billing cycles (undefined = infinite)
  ): Promise<any> {
    if (!this.razorpay) {
      throw new Error('Razorpay is not configured');
    }

    const tenant = await this.db.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Get or create Razorpay customer
    let customerId = tenant.subscriptionId;
    if (!customerId || !customerId.startsWith('cust_')) {
      const user = await this.db.user.findFirst({
        where: { tenantId },
      });
      const customer = await this.createCustomer(
        tenantId,
        user?.email || 'customer@example.com',
        tenant.name,
        user?.phone || undefined,
      );
      customerId = customer.id;
    }

    const subscriptionOptions: any = {
      plan_id: planId,
      customer_notify: 1,
      total_count: totalCount || 0, // 0 = infinite
      start_at: Math.floor(Date.now() / 1000) + 60, // Start 1 minute from now
      notes: {
        tenantId,
      },
    };

    const subscription = await this.razorpay.subscriptions.create(subscriptionOptions);

    // Update tenant with subscription ID
    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionId: subscription.id,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        plan: this.getPlanFromPlanId(planId),
        currentPeriodStart: new Date(subscription.created_at * 1000),
        currentPeriodEnd: subscription.end_at ? new Date(subscription.end_at * 1000) : null,
      },
    });

    return subscription;
  }

  /**
   * Get subscription details
   */
  async getSubscription(subscriptionId: string): Promise<any> {
    if (!this.razorpay) {
      throw new Error('Razorpay is not configured');
    }

    return this.razorpay.subscriptions.fetch(subscriptionId);
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(subscriptionId: string, cancelAtCycleEnd = false): Promise<any> {
    if (!this.razorpay) {
      throw new Error('Razorpay is not configured');
    }

    if (cancelAtCycleEnd) {
      // Cancel at period end
      return this.razorpay.subscriptions.cancel(subscriptionId, {
        cancel_at_cycle_end: 1,
      });
    } else {
      // Cancel immediately
      return this.razorpay.subscriptions.cancel(subscriptionId);
    }
  }

  /**
   * Pause subscription
   */
  async pauseSubscription(subscriptionId: string): Promise<any> {
    if (!this.razorpay) {
      throw new Error('Razorpay is not configured');
    }

    return this.razorpay.subscriptions.pause(subscriptionId, {
      pause_at: 'now',
    });
  }

  /**
   * Resume subscription
   */
  async resumeSubscription(subscriptionId: string): Promise<any> {
    if (!this.razorpay) {
      throw new Error('Razorpay is not configured');
    }

    return this.razorpay.subscriptions.resume(subscriptionId, {
      resume_at: 'now',
    });
  }

  /**
   * Create payment order for one-time payment (for credits/top-up)
   */
  async createOrder(
    amount: number, // in rupees
    currency: string = 'INR',
    receipt?: string,
    notes?: Record<string, string>,
  ): Promise<any> {
    if (!this.razorpay) {
      throw new Error('Razorpay is not configured');
    }

    const order = await this.razorpay.orders.create({
      amount: amount * 100, // Convert to paise
      currency,
      receipt: receipt || `receipt_${Date.now()}`,
      notes: notes || {},
    });

    return order;
  }

  /**
   * Verify payment signature
   */
  verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
    if (!this.razorpay) {
      return false;
    }

    const text = `${orderId}|${paymentId}`;
    const generatedSignature = crypto
      .createHmac('sha256', this.configService.get<string>('RAZORPAY_KEY_SECRET') || '')
      .update(text)
      .digest('hex');

    return generatedSignature === signature;
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(body: string, signature: string): boolean {
    if (!this.webhookSecret) {
      return false;
    }

    const generatedSignature = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(body)
      .digest('hex');

    return generatedSignature === signature;
  }

  /**
   * Handle webhook event
   */
  async handleWebhook(body: string, signature: string): Promise<void> {
    if (!this.razorpay || !this.webhookSecret) {
      throw new Error('Razorpay webhook is not configured');
    }

    // Verify webhook signature
    if (!this.verifyWebhookSignature(body, signature)) {
      this.logger.error('Webhook signature verification failed');
      throw new Error('Invalid webhook signature');
    }

    const event = JSON.parse(body);
    this.logger.log(`Processing webhook event: ${event.event}`);

    switch (event.event) {
      case 'subscription.activated':
        await this.handleSubscriptionActivated(event.payload.subscription.entity);
        break;

      case 'subscription.charged':
        await this.handleSubscriptionCharged(event.payload.subscription.entity);
        break;

      case 'subscription.halted':
        await this.handleSubscriptionHalted(event.payload.subscription.entity);
        break;

      case 'subscription.cancelled':
        await this.handleSubscriptionCancelled(event.payload.subscription.entity);
        break;

      case 'payment.captured':
        await this.handlePaymentCaptured(event.payload.payment.entity);
        break;

      case 'payment.failed':
        await this.handlePaymentFailed(event.payload.payment.entity);
        break;

      case 'invoice.paid':
        await this.handleInvoicePaid(event.payload.invoice.entity);
        break;

      default:
        this.logger.log(`Unhandled event type: ${event.event}`);
    }
  }

  private async handleSubscriptionActivated(subscription: any): Promise<void> {
    const tenantId = subscription.notes?.tenantId;
    if (!tenantId) {
      this.logger.warn('No tenantId in subscription notes');
      return;
    }

    await this.syncSubscriptionToTenant(tenantId, subscription);
    this.logger.log(`Subscription activated for tenant: ${tenantId}`);
  }

  private async handleSubscriptionCharged(subscription: any): Promise<void> {
    const tenantId = subscription.notes?.tenantId;
    if (!tenantId) {
      return;
    }

    // Create invoice record
    const invoice = subscription.invoice;
    if (invoice) {
      await this.db.invoice.create({
        data: {
          tenantId,
          invoiceNumber: invoice.number || `INV-${Date.now()}`,
          subtotal: invoice.amount / 100, // Convert from paise
          taxAmount: (invoice.tax || 0) / 100,
          total: invoice.amount / 100,
          currency: invoice.currency?.toUpperCase() || 'INR',
          periodStart: new Date(subscription.current_start * 1000),
          periodEnd: new Date(subscription.current_end * 1000),
          status: 'PAID',
          paidAt: new Date(),
          pdfUrl: invoice.short_url || null,
        },
      });
    }

    this.logger.log(`Subscription charged for tenant: ${tenantId}`);
  }

  private async handleSubscriptionHalted(subscription: any): Promise<void> {
    const tenantId = subscription.notes?.tenantId;
    if (!tenantId) {
      return;
    }

    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionStatus: SubscriptionStatus.PAST_DUE,
      },
    });

    this.logger.warn(`Subscription halted for tenant: ${tenantId}`);
  }

  private async handleSubscriptionCancelled(subscription: any): Promise<void> {
    const tenantId = subscription.notes?.tenantId;
    if (!tenantId) {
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

  private async handlePaymentCaptured(payment: any): Promise<void> {
    // Handle one-time payments (credits, top-ups)
    const orderId = payment.order_id;
    // You can fetch order details and update wallet/credits
    this.logger.log(`Payment captured: ${payment.id}`);
  }

  private async handlePaymentFailed(payment: any): Promise<void> {
    this.logger.warn(`Payment failed: ${payment.id}`);
    // Handle payment failure logic
  }

  private async handleInvoicePaid(invoice: any): Promise<void> {
    this.logger.log(`Invoice paid: ${invoice.id}`);
    // Additional invoice handling if needed
  }

  private async syncSubscriptionToTenant(tenantId: string, subscription: any): Promise<void> {
    const planId = subscription.plan_id;
    const plan = this.getPlanFromPlanId(planId);

    await this.db.tenant.update({
      where: { id: tenantId },
      data: {
        subscriptionId: subscription.id,
        subscriptionStatus: this.mapSubscriptionStatus(subscription.status),
        plan,
        currentPeriodStart: new Date(subscription.current_start * 1000),
        currentPeriodEnd: subscription.current_end ? new Date(subscription.current_end * 1000) : null,
      },
    });

    this.logger.log(`Subscription synced for tenant: ${tenantId}, plan: ${plan}`);
  }

  private getPlanFromPlanId(planId: string): PlanTier {
    // Map Razorpay plan IDs to plan tiers
    // These should match your Razorpay plan IDs
    const planIdToPlan: Record<string, PlanTier> = {
      // Add your actual Razorpay plan IDs here
      // Example: 'plan_xxx': PlanTier.STARTER,
    };

    return planIdToPlan[planId] || PlanTier.TRIAL;
  }

  private mapSubscriptionStatus(status: string): SubscriptionStatus {
    const statusMap: Record<string, SubscriptionStatus> = {
      created: SubscriptionStatus.ACTIVE,
      authenticated: SubscriptionStatus.ACTIVE,
      active: SubscriptionStatus.ACTIVE,
      pending: SubscriptionStatus.ACTIVE,
      halted: SubscriptionStatus.PAST_DUE,
      cancelled: SubscriptionStatus.CANCELLED,
      completed: SubscriptionStatus.CANCELLED,
      expired: SubscriptionStatus.CANCELLED,
      paused: SubscriptionStatus.PAUSED,
    };

    return statusMap[status.toLowerCase()] || SubscriptionStatus.ACTIVE;
  }
}

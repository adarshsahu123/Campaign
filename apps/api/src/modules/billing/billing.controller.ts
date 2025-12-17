import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  Headers,
  Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { StripeService } from './stripe.service';
import { RazorpayService } from './razorpay.service';
import { BillingService } from './billing.service';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { CreateBillingPortalSessionDto } from './dto/create-billing-portal-session.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { ChangePlanDto } from './dto/change-plan.dto';
import { PLANS, getPlanById } from './plans.config';
import { DatabaseService } from '@/common/database/database.service';

@ApiTags('Billing')
@Controller('billing')
export class BillingController {
  constructor(
    private billingService: BillingService,
    private stripeService: StripeService,
    private razorpayService: RazorpayService,
    private db: DatabaseService,
  ) {}

  @Get('plans')
  @ApiOperation({ summary: 'Get available subscription plans' })
  async getPlans() {
    return {
      plans: PLANS,
    };
  }

  @Get('subscription')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current subscription details' })
  async getSubscription(@CurrentUser() user: CurrentUserPayload) {
    const tenant = await this.db.tenant.findUnique({
      where: { id: user.tenantId },
      include: {
        invoices: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    let stripeSubscription = null;
    if (tenant.subscriptionId && tenant.subscriptionId.startsWith('sub_')) {
      try {
        stripeSubscription = await this.stripeService.getSubscription(tenant.subscriptionId);
      } catch (error) {
        // Subscription might not exist in Stripe
      }
    }

    return {
      plan: tenant.plan,
      subscriptionStatus: tenant.subscriptionStatus,
      subscriptionId: tenant.subscriptionId,
      currentPeriodStart: tenant.currentPeriodStart,
      currentPeriodEnd: tenant.currentPeriodEnd,
      trialStartAt: tenant.trialStartAt,
      trialEndAt: tenant.trialEndAt,
      trialConverted: tenant.trialConverted,
      stripeSubscription,
      invoices: tenant.invoices,
    };
  }

  @Post('checkout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create payment checkout session (Razorpay for India, Stripe for international)' })
  async createCheckoutSession(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateCheckoutSessionDto,
  ) {
    // Get plan details
    const plan = getPlanById(dto.planId);
    if (!plan) {
      throw new Error('Invalid plan');
    }

    // Use Razorpay for India (primary), Stripe as fallback
    const useRazorpay = this.shouldUseRazorpay();
    
    if (useRazorpay) {
      // For Razorpay, we need to create or get a plan first
      // For now, we'll create a one-time payment order if no Razorpay plan exists
      // In production, you should pre-create Razorpay plans and map them
      
      // Create Razorpay plan if it doesn't exist (or use existing plan_id from dto.priceId)
      let razorpayPlanId: string = dto.priceId || '';
      
      if (!razorpayPlanId) {
        // Create plan on-the-fly (amount in rupees)
        const razorpayPlan = await this.razorpayService.createPlan(
          plan.name,
          plan.price,
          'monthly',
          1,
        );
        razorpayPlanId = razorpayPlan.id;
      }

      // Create Razorpay subscription
      const subscription = await this.razorpayService.createSubscription(
        user.tenantId,
        razorpayPlanId,
      );

      // Update tenant plan
      await this.billingService.changePlan(user.tenantId, dto.planId);

      // Return subscription details for frontend Razorpay Checkout
      return {
        subscriptionId: subscription.id,
        keyId: process.env.RAZORPAY_KEY_ID,
        amount: undefined, // Amount comes from plan
        currency: 'INR',
        gateway: 'razorpay',
      };
    } else {
      // Use Stripe for international
      // Note: Stripe priceId should be passed via dto.priceId
      const session = await this.stripeService.createCheckoutSession(
        user.tenantId,
        dto.priceId || '',
        dto.successUrl,
        dto.cancelUrl,
      );

      return {
        sessionId: session.id,
        url: session.url,
        gateway: 'stripe',
      };
    }
  }

  /**
   * Create Razorpay order for one-time payment (credits/top-up)
   */
  @Post('order')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create Razorpay order for one-time payment' })
  async createOrder(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateOrderDto,
  ) {
    const order = await this.razorpayService.createOrder(
      dto.amount,
      dto.currency || 'INR',
      dto.receipt,
      { tenantId: user.tenantId },
    );

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    };
  }

  @Post('portal')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create Stripe billing portal session' })
  async createBillingPortalSession(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateBillingPortalSessionDto,
  ) {
    const session = await this.stripeService.createBillingPortalSession(
      user.tenantId,
      dto.returnUrl,
    );

    return {
      url: session.url,
    };
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Payment gateway webhook endpoint (Razorpay/Stripe)' })
  @ApiBody({ description: 'Raw webhook body' })
  async handleWebhook(
    @Headers('x-razorpay-signature') razorpaySignature: string,
    @Headers('stripe-signature') stripeSignature: string,
    @Req() req: any,
  ) {
    const body = req.body instanceof Buffer ? req.body.toString('utf8') : 
                 typeof req.body === 'string' ? req.body : 
                 JSON.stringify(req.body);

    // Determine which gateway based on signature header
    if (razorpaySignature) {
      await this.razorpayService.handleWebhook(body, razorpaySignature);
    } else if (stripeSignature) {
      await this.stripeService.handleWebhook(stripeSignature, body);
    } else {
      throw new Error('No webhook signature found');
    }

    return { received: true };
  }

  @Get('trial-status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get trial status for current tenant' })
  async getTrialStatus(@CurrentUser() user: CurrentUserPayload) {
    return this.billingService.getTrialStatus(user.tenantId);
  }

  @Get('usage')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get usage metrics and limits' })
  async getUsage(@CurrentUser() user: CurrentUserPayload) {
    return this.billingService.getUsageStatus(user.tenantId);
  }

  @Get('invoices')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get invoices for current tenant' })
  async getInvoices(@CurrentUser() user: CurrentUserPayload) {
    return this.billingService.getInvoices(user.tenantId);
  }

  @Get('invoices/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get invoice by ID' })
  async getInvoice(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    const invoice = await this.db.invoice.findFirst({
      where: {
        id,
        tenantId: user.tenantId,
      },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    return invoice;
  }

  @Post('change-plan')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change subscription plan' })
  async changePlan(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ChangePlanDto,
  ) {
    await this.billingService.changePlan(user.tenantId, dto.plan);
    return { success: true, plan: dto.plan };
  }

  private shouldUseRazorpay(): boolean {
    // Default to Razorpay for India
    // Can be enhanced to detect user location or preference
    return true; // For now, always use Razorpay
  }
}

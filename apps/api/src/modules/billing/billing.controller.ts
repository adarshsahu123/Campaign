import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  Headers,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { StripeService } from './stripe.service';
import { RazorpayService } from './razorpay.service';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { CreateBillingPortalSessionDto } from './dto/create-billing-portal-session.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { SUBSCRIPTION_PLANS } from './subscription-plans.config';
import { DatabaseService } from '@/common/database/database.service';

@ApiTags('Billing')
@Controller('billing')
export class BillingController {
  constructor(
    private stripeService: StripeService,
    private razorpayService: RazorpayService,
    private db: DatabaseService,
  ) {}

  @Get('plans')
  @ApiOperation({ summary: 'Get available subscription plans' })
  async getPlans() {
    return {
      plans: SUBSCRIPTION_PLANS,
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
    // Use Razorpay for India (primary), Stripe as fallback
    const useRazorpay = this.shouldUseRazorpay();
    
    if (useRazorpay) {
      // Create Razorpay subscription
      const subscription = await this.razorpayService.createSubscription(
        user.tenantId,
        dto.priceId, // This should be Razorpay plan_id
      );

      // Return subscription details for frontend Razorpay Checkout
      return {
        subscriptionId: subscription.id,
        keyId: process.env.RAZORPAY_KEY_ID,
        amount: subscription.plan_id ? undefined : dto.priceId, // If plan_id, amount comes from plan
        currency: 'INR',
        gateway: 'razorpay',
      };
    } else {
      // Use Stripe for international
      const session = await this.stripeService.createCheckoutSession(
        user.tenantId,
        dto.priceId,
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

  private shouldUseRazorpay(): boolean {
    // Default to Razorpay for India
    // Can be enhanced to detect user location or preference
    return true; // For now, always use Razorpay
  }
}

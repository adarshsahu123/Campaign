import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { StripeService } from './stripe.service';
import { RazorpayService } from './razorpay.service';

@Module({
  controllers: [BillingController],
  providers: [BillingService, StripeService, RazorpayService],
  exports: [BillingService, StripeService, RazorpayService],
})
export class BillingModule {}


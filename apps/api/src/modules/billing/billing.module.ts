import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { StripeService } from './stripe.service';
import { RazorpayService } from './razorpay.service';

@Module({
  controllers: [BillingController],
  providers: [StripeService, RazorpayService],
  exports: [StripeService, RazorpayService],
})
export class BillingModule {}


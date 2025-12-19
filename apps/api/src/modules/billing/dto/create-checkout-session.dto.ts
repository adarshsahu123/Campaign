import { IsString, IsNotEmpty, IsUrl, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PlanTier } from '@viziqo/database';

export class CreateCheckoutSessionDto {
  @ApiProperty({
    description: 'Plan tier to subscribe to',
    enum: PlanTier,
    example: PlanTier.PRO,
  })
  @IsEnum(PlanTier)
  @IsNotEmpty()
  planId: PlanTier;

  @ApiProperty({
    description: 'Stripe price ID (optional, for Stripe integration)',
    example: 'price_1234567890',
    required: false,
  })
  @IsString()
  @IsOptional()
  priceId?: string;

  @ApiProperty({
    description: 'URL to redirect after successful payment',
    example: 'https://app.viziqo.com/billing/success',
  })
  @IsUrl()
  @IsNotEmpty()
  successUrl: string;

  @ApiProperty({
    description: 'URL to redirect if payment is cancelled',
    example: 'https://app.viziqo.com/billing/cancel',
  })
  @IsUrl()
  @IsNotEmpty()
  cancelUrl: string;
}

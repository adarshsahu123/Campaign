import { IsString, IsNotEmpty, IsUrl, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCheckoutSessionDto {
  @ApiProperty({
    description: 'Stripe price ID for the subscription plan',
    example: 'price_1234567890',
  })
  @IsString()
  @IsNotEmpty()
  priceId: string;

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

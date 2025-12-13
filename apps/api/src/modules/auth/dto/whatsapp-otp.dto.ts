import { IsString, IsNotEmpty, IsPhoneNumber, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendWhatsAppOtpDto {
  @ApiProperty({ description: 'Phone number in international format (e.g., +919876543210)' })
  @IsString()
  @IsNotEmpty()
  phone: string;
}

export class VerifyWhatsAppOtpDto {
  @ApiProperty({ description: 'Phone number in international format' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({ description: '6-digit OTP code' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: 'OTP must be 6 digits' })
  otp: string;
}


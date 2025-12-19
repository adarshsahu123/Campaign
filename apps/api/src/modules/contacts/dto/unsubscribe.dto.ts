import { IsString, IsOptional, IsEnum, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UnsubscribeDto {
  @ApiProperty({ required: false, description: 'Reason for unsubscribing' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiProperty({ 
    required: false, 
    enum: ['one-click', 'preference-center', 'manual', 'complaint'],
    description: 'Source of unsubscribe action'
  })
  @IsOptional()
  @IsEnum(['one-click', 'preference-center', 'manual', 'complaint'])
  source?: 'one-click' | 'preference-center' | 'manual' | 'complaint';
}

export class UnsubscribeChannelDto extends UnsubscribeDto {
  @ApiProperty({ 
    enum: ['email', 'sms', 'whatsapp'],
    description: 'Channel to unsubscribe from'
  })
  @IsEnum(['email', 'sms', 'whatsapp'])
  channel: 'email' | 'sms' | 'whatsapp';
}

export class ResubscribeDto {
  @ApiProperty({ 
    type: [String],
    description: 'Channels to resubscribe to',
    example: ['email', 'sms']
  })
  @IsArray()
  @IsString({ each: true })
  channels: string[];
}

export class UnsubscribeTokenDto {
  @ApiProperty({ description: 'Unsubscribe token' })
  @IsString()
  token: string;
}


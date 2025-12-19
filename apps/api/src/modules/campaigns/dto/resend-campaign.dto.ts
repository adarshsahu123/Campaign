import { IsEnum, IsOptional, IsNumber, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ResendFilter {
  NON_OPENERS = 'NON_OPENERS',
  NON_CLICKERS = 'NON_CLICKERS',
  BOUNCED = 'BOUNCED',
  ALL = 'ALL',
}

export class ResendCampaignDto {
  @ApiProperty({ 
    description: 'Filter for who to resend to',
    enum: ResendFilter,
    example: ResendFilter.NON_OPENERS 
  })
  @IsEnum(ResendFilter)
  filter: ResendFilter;

  @ApiPropertyOptional({ 
    description: 'Minimum hours to wait before allowing resend',
    example: 24,
    default: 24 
  })
  @IsNumber()
  @Min(1)
  @IsOptional()
  minHoursSinceLastSend?: number;
}


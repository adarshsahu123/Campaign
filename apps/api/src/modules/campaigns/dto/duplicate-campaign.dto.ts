import { IsString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DuplicateCampaignDto {
  @ApiPropertyOptional({ description: 'Name for the duplicated campaign', example: 'Copy of Summer Sale' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ description: 'Segment ID to target (if different from original)', example: '507f1f77bcf86cd799439011' })
  @IsString()
  @IsOptional()
  segmentId?: string;
}


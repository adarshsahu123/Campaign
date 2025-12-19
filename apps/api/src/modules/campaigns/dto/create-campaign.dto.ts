import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional, IsBoolean, IsObject, IsDateString, IsArray } from 'class-validator';
import { Channel } from '@viziqo/database';

export class CreateCampaignDto {
  @ApiProperty({ example: 'Summer Sale 2025' })
  @IsString()
  name: string;

  @ApiProperty({ enum: Channel, example: Channel.EMAIL })
  @IsEnum(Channel)
  channel: Channel;

  @ApiPropertyOptional({ example: 'Get 50% off on all products!' })
  @IsString()
  @IsOptional()
  subject?: string;

  @ApiProperty({ description: 'Campaign content (JSON)' })
  @IsObject()
  content: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  templateId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  segmentId?: string;

  @ApiPropertyOptional({ description: 'Additional targeting rules' })
  @IsObject()
  @IsOptional()
  targetRules?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  scheduleAt?: string;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsString()
  @IsOptional()
  timezone?: string;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  useSmartSend?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isAbTest?: boolean;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  abVariants?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  dltTemplateId?: string;

  @ApiPropertyOptional({ type: [String], description: 'Contact IDs to send to' })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  contactIds?: string[];
}


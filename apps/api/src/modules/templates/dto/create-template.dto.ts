import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional, IsBoolean, IsObject, IsArray } from 'class-validator';
import { Channel } from '@viziqo/database';

export class CreateTemplateDto {
  @ApiProperty({ example: 'Welcome Email' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Welcome email for new users' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ enum: Channel, example: Channel.EMAIL })
  @IsEnum(Channel)
  channel: Channel;

  @ApiProperty({ description: 'Template content (JSON structure)' })
  @IsObject()
  content: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Template variables' })
  @IsArray()
  @IsOptional()
  variables?: string[];

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  category?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  industry?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isSystem?: boolean;
}


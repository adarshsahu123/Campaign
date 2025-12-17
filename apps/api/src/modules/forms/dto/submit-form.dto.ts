import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

export class SubmitFormDto {
  @ApiProperty({ 
    description: 'Form submission data (fieldId -> value)', 
    type: 'object',
    additionalProperties: true,
  })
  @IsObject()
  data: Record<string, any>;

  @ApiPropertyOptional({ description: 'Contact email (for contact creation/linking)' })
  @IsString()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ description: 'Contact phone (for contact creation/linking)' })
  @IsString()
  @IsOptional()
  phone?: string;
}


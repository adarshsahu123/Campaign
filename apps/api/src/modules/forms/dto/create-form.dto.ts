import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsArray, IsObject, IsBoolean, ValidateNested, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class FormFieldDto {
  @IsString()
  id: string;

  @IsString()
  @IsIn(['text', 'email', 'phone', 'textarea', 'select', 'checkbox', 'radio', 'number', 'date'])
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'number' | 'date';

  @IsString()
  label: string;

  @IsString()
  @IsOptional()
  placeholder?: string;

  @IsBoolean()
  @IsOptional()
  required?: boolean;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  options?: string[];

  @IsObject()
  @IsOptional()
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export interface FormField {
  id: string;
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'number' | 'date';
  label: string;
  placeholder?: string;
  required?: boolean;
  options?: string[]; // For select, radio, checkbox
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export interface FormStyles {
  primaryColor?: string;
  backgroundColor?: string;
  fontFamily?: string;
  borderRadius?: string;
  buttonStyle?: 'filled' | 'outlined' | 'text';
}

export class CreateFormDto {
  @ApiProperty({ example: 'Contact Us Form' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Get in touch with us' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Form fields definition', type: [FormFieldDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields: FormFieldDto[];

  @ApiPropertyOptional({ description: 'Form styling options' })
  @IsObject()
  @IsOptional()
  styles?: FormStyles;

  @ApiPropertyOptional({ example: 'Thank you for your submission!' })
  @IsString()
  @IsOptional()
  successMessage?: string;

  @ApiPropertyOptional({ example: 'https://example.com/thank-you' })
  @IsString()
  @IsOptional()
  redirectUrl?: string;

  @ApiPropertyOptional({ description: 'Auto-create contacts from submissions', default: true })
  @IsBoolean()
  @IsOptional()
  createContacts?: boolean;

  @ApiPropertyOptional({ description: 'Auto-tag contacts with these tags', type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  autoTags?: string[];

  @ApiPropertyOptional({ description: 'Automation ID to trigger on submission' })
  @IsString()
  @IsOptional()
  automationId?: string;

  @ApiPropertyOptional({ description: 'URL slug for the form', example: 'contact-us' })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isPublished?: boolean;
}


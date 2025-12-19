import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsArray, IsObject, IsBoolean, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { FormFieldDto, FormStyles } from './create-form.dto';

export class UpdateFormDto {
  @ApiPropertyOptional({ example: 'Contact Us Form' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: 'Get in touch with us' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: 'Form fields definition', type: [FormFieldDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  @IsOptional()
  fields?: FormFieldDto[];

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

  @ApiPropertyOptional({ description: 'Auto-create contacts from submissions' })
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

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isPublished?: boolean;
}


import { IsString, IsOptional, IsObject, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

class EmailContentDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  html?: string;

  @ApiProperty({ required: false, type: 'array' })
  @IsOptional()
  blocks?: any[];
}

export class ValidateEmailDto {
  @ApiProperty({ example: 'Welcome to our newsletter!' })
  @IsString()
  subject: string;

  @ApiProperty({ type: EmailContentDto })
  @IsObject()
  @ValidateNested()
  @Type(() => EmailContentDto)
  content: EmailContentDto;

  @ApiProperty({ required: false, example: 'John Doe' })
  @IsOptional()
  @IsString()
  senderName?: string;

  @ApiProperty({ required: false, example: 'noreply@example.com' })
  @IsOptional()
  @IsString()
  senderEmail?: string;
}


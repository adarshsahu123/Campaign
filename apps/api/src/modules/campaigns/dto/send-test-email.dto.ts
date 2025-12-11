import { IsArray, IsEmail, IsString, MaxLength, ArrayMinSize, ArrayMaxSize, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendTestEmailDto {
  @ApiProperty({
    description: 'Array of email addresses to send test to',
    example: ['test1@example.com', 'test2@example.com'],
    type: [String],
    minItems: 1,
    maxItems: 10,
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one email address is required' })
  @ArrayMaxSize(10, { message: 'Maximum 10 test recipients allowed' })
  @IsEmail({}, { each: true, message: 'All recipients must be valid email addresses' })
  recipients: string[];

  @ApiProperty({
    description: 'Optional test name/note',
    example: 'Test to marketing team',
    required: false,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  testName?: string;

  @ApiProperty({
    description: 'Optional email subject (overrides campaign subject)',
    example: 'Check out this amazing offer!',
    required: false,
  })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiProperty({
    description: 'Optional email content (HTML or blocks) - overrides campaign content',
    example: { html: '<html>...</html>', blocks: [] },
    required: false,
  })
  @IsOptional()
  content?: any;
}


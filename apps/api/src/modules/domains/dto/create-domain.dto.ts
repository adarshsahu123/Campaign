import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, Matches, IsOptional, IsBoolean } from 'class-validator';

export class CreateDomainDto {
  @ApiProperty({
    description: 'Domain name (e.g., yourdomain.com)',
    example: 'example.com',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/i, {
    message: 'Please enter a valid domain name (e.g., example.com)',
  })
  domain: string;

  @ApiProperty({
    description: 'Set as default sending domain',
    example: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}


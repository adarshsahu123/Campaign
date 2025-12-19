import { IsString, IsEnum, IsOptional, IsArray, IsEmail } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum ReportFrequency {
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
}

export enum ReportFormat {
  CSV = 'csv',
  JSON = 'json',
  PDF = 'pdf',
}

export class CreateScheduledReportDto {
  @ApiProperty({ description: 'Workspace ID' })
  @IsString()
  workspaceId: string;

  @ApiProperty({ description: 'Report name', example: 'Weekly Campaign Report' })
  @IsString()
  name: string;

  @ApiProperty({
    enum: ReportFrequency,
    description: 'How often to send the report',
    example: ReportFrequency.WEEKLY,
  })
  @IsEnum(ReportFrequency)
  frequency: ReportFrequency;

  @ApiProperty({
    enum: ReportFormat,
    description: 'Report format',
    example: ReportFormat.CSV,
  })
  @IsEnum(ReportFormat)
  format: ReportFormat;

  @ApiProperty({
    description: 'Email addresses to send report to',
    type: [String],
    example: ['user@example.com'],
  })
  @IsArray()
  @IsEmail({}, { each: true })
  recipients: string[];

  @ApiProperty({
    description: 'Start date for report data (ISO string)',
    required: false,
  })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiProperty({
    description: 'End date for report data (ISO string)',
    required: false,
  })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiProperty({
    description: 'Whether the scheduled report is active',
    default: true,
    required: false,
  })
  @IsOptional()
  isActive?: boolean;
}






import { IsString, IsOptional, IsBoolean, IsObject, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SegmentRule {
  @ApiProperty({ description: 'Field to check (email, phone, tags, city, etc.)' })
  @IsString()
  field: string;

  @ApiProperty({ description: 'Operator (equals, contains, exists, in, notIn, etc.)' })
  @IsString()
  operator: string;

  @ApiPropertyOptional({ description: 'Value to compare against' })
  value?: any;
}

export class SegmentCondition {
  @ApiProperty({ description: 'Logical operator (AND, OR)' })
  @IsString()
  operator: 'AND' | 'OR';

  @ApiProperty({ description: 'Array of rules or nested conditions', type: [Object] })
  @ValidateNested({ each: true })
  @Type(() => Object)
  rules: (SegmentRule | SegmentCondition)[];
}

export class CreateSegmentDto {
  @ApiProperty({ description: 'Segment name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'Segment description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Segment rules (conditions)', type: Object })
  @IsObject()
  rules: SegmentCondition | SegmentRule;

  @ApiPropertyOptional({ description: 'Is dynamic segment (default: true)' })
  @IsOptional()
  @IsBoolean()
  isDynamic?: boolean;
}


import { IsBoolean, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdatePreferencesDto {
  @ApiProperty({ required: false, description: 'Marketing email preference' })
  @IsOptional()
  @IsBoolean()
  marketing?: boolean;

  @ApiProperty({ required: false, description: 'Transactional email preference' })
  @IsOptional()
  @IsBoolean()
  transactional?: boolean;

  @ApiProperty({ required: false, description: 'Newsletter email preference' })
  @IsOptional()
  @IsBoolean()
  newsletter?: boolean;

  @ApiProperty({ required: false, description: 'Promotional email preference' })
  @IsOptional()
  @IsBoolean()
  promotional?: boolean;
}


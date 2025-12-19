import { IsString, IsOptional, IsObject, IsEnum, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AutomationTrigger, AutomationStatus } from '@viziqo/database';
import { FlowGraphDto } from './create-automation.dto';

export class UpdateAutomationDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => FlowGraphDto)
  graph?: FlowGraphDto;

  @IsOptional()
  @IsEnum(AutomationTrigger)
  triggerType?: AutomationTrigger;

  @IsOptional()
  @IsObject()
  triggerConfig?: Record<string, any>;

  @IsOptional()
  @IsEnum(AutomationStatus)
  status?: AutomationStatus;
}








import { IsString, IsOptional, IsObject, IsEnum, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AutomationTrigger } from '@viziqo/database';

export class FlowNodeDto {
  @IsString()
  id!: string;

  @IsString()
  type!: string;

  @IsObject()
  position!: { x: number; y: number };

  @IsObject()
  data!: Record<string, any>;
}

export class FlowEdgeDto {
  @IsString()
  id!: string;

  @IsString()
  source!: string;

  @IsString()
  target!: string;

  @IsOptional()
  @IsString()
  sourceHandle?: string;

  @IsOptional()
  @IsString()
  targetHandle?: string;

  @IsOptional()
  @IsObject()
  data?: Record<string, any>;
}

export class FlowGraphDto {
  @ValidateNested({ each: true })
  @Type(() => FlowNodeDto)
  nodes!: FlowNodeDto[];

  @ValidateNested({ each: true })
  @Type(() => FlowEdgeDto)
  edges!: FlowEdgeDto[];
}

export class CreateAutomationDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @ValidateNested()
  @Type(() => FlowGraphDto)
  graph!: FlowGraphDto;

  @IsEnum(AutomationTrigger)
  triggerType!: AutomationTrigger;

  @IsOptional()
  @IsObject()
  triggerConfig?: Record<string, any>;
}








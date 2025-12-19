import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PlanTier } from '@viziqo/database';

export class ChangePlanDto {
  @ApiProperty({
    description: 'The plan tier to change to',
    enum: PlanTier,
    example: PlanTier.PRO,
  })
  @IsEnum(PlanTier)
  @IsNotEmpty()
  plan: PlanTier;
}


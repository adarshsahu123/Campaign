import { IsString, IsNotEmpty, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBillingPortalSessionDto {
  @ApiProperty({
    description: 'URL to return to after managing billing',
    example: 'https://app.viziqo.com/settings/billing',
  })
  @IsUrl()
  @IsNotEmpty()
  returnUrl: string;
}

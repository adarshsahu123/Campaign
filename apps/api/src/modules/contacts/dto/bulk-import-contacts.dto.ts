import { ApiProperty } from '@nestjs/swagger';
import { IsArray, ValidateNested, IsOptional, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateContactDto } from './create-contact.dto';

export class BulkImportContactsDto {
  @ApiProperty({
    description: 'Array of contacts to import',
    type: [CreateContactDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateContactDto)
  contacts: CreateContactDto[];

  @ApiProperty({
    description: 'Skip duplicate contacts (by email or phone)',
    default: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  skipDuplicates?: boolean = true;

  @ApiProperty({
    description: 'Update existing contacts if duplicate found',
    default: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  updateDuplicates?: boolean = false;
}


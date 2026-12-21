import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { businessConfig, decimalPattern } from '../config/business.config.js';
import { ListQueryDto } from '../common/pagination.js';
import { EmptyToNull, SingleLine } from '../common/transforms.js';
import { ProjectStatus } from '../generated/prisma/enums.js';

const STATUSES = Object.values(ProjectStatus);

export class ProjectListQueryDto extends ListQueryDto {
  @IsOptional()
  @IsIn(STATUSES)
  status?: ProjectStatus;

  @IsOptional()
  @IsUUID()
  customerId?: string;
}

class ProjectFieldsDto {
  @SingleLine()
  @IsString()
  @MinLength(1, { message: 'Enter the project name' })
  @MaxLength(120)
  name: string;

  /** Text, not a number, so "10.35" stays exact. */
  @EmptyToNull()
  @IsOptional()
  @Matches(
    decimalPattern(businessConfig.numbers.systemSizeKw, { aboveZero: true }),
    {
      message: 'System size must be a number in kW, like 10 or 12.5',
    },
  )
  systemSizeKw?: string | null;

  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(250)
  address?: string | null;

  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class CreateProjectDto extends ProjectFieldsDto {
  @IsUUID()
  customerId: string;
}

/** A project always stays with its client. */
export class UpdateProjectDto extends ProjectFieldsDto {
  @IsIn(STATUSES)
  status: ProjectStatus;

  @IsInt()
  @Min(1)
  version: number;
}

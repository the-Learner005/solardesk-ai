import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { NormalizeEmail, SingleLine, Trim } from '../../common/transforms.js';
import type { MemberRole } from '../../generated/prisma/enums.js';

export class CreateOrganizationDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @SingleLine()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city: string;

  @SingleLine()
  @IsString()
  @MinLength(5)
  @MaxLength(250)
  address: string;
}

// SUPER_ADMIN is not here on purpose: that role comes only from creating
// the organization.
export const ASSIGNABLE_ROLES = ['ADMIN', 'MEMBER', 'CLIENT'] as const;

export class AddMemberDto {
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsIn(ASSIGNABLE_ROLES)
  role: Exclude<MemberRole, 'SUPER_ADMIN'>;

  /** Needed only when this email has no account yet. */
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  temporaryPassword?: string;
}

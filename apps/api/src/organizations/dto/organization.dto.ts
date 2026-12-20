import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { NormalizeEmail, Trim } from '../../common/transforms.js';
import type { MemberRole } from '../../generated/prisma/enums.js';

// SUPER_ADMIN is not here on purpose: each company has one, the person
// who signed it up.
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

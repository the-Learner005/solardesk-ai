import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PHONE } from '../../common/phone.js';
import {
  THEME_KEYS,
  type QuotationThemeKey,
} from '../../config/quotation-themes.js';
import {
  EmptyToNull,
  NormalizeEmail,
  NormalizePhone,
  SingleLine,
  Trim,
} from '../../common/transforms.js';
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

export class UpdateOrganizationDto {
  @SingleLine()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @NormalizePhone()
  @IsOptional()
  @Matches(PHONE, { message: 'This phone number does not look right' })
  phone?: string | null;

  @EmptyToNull()
  @IsOptional()
  @IsEmail({}, { message: 'This email does not look right' })
  @MaxLength(254)
  email?: string | null;

  @SingleLine()
  @IsString()
  @MinLength(5)
  @MaxLength(250)
  address: string;

  @SingleLine()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city: string;

  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  quotationTerms?: string | null;

  @NormalizePhone()
  @IsOptional()
  @Matches(PHONE, { message: 'The second phone number does not look right' })
  phone2?: string | null;

  /** "solarscholar.com.pk" or "https://solarscholar.com.pk". */
  @EmptyToNull()
  @IsOptional()
  @Matches(/^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i, {
    message: 'The website does not look right, e.g. solarscholar.com.pk',
  })
  @MaxLength(200)
  website?: string | null;

  @SingleLine()
  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(250)
  branchAddress?: string | null;
}

/** Colour as #rrggbb, lower case; empty means "use the theme's colour". */
const Colour = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() || null : value,
  );

export class UpdateQuotationDesignDto {
  @IsIn(THEME_KEYS)
  quotationTheme: QuotationThemeKey;

  @Colour()
  @IsOptional()
  @Matches(/^#[0-9a-f]{6}$/, { message: 'Choose a colour like #a6ce39' })
  themePrimary?: string | null;

  @Colour()
  @IsOptional()
  @Matches(/^#[0-9a-f]{6}$/, { message: 'Choose a colour like #0b78be' })
  themeSecondary?: string | null;

  @IsBoolean()
  showCoverPage: boolean;

  /** "QO-", "SS/", or nothing at all. */
  @Trim()
  @IsString()
  @Matches(/^[A-Za-z0-9/._ -]{0,10}$/, {
    message:
      'The number prefix can have up to 10 letters, numbers, - / . or spaces',
  })
  quotationPrefix: string;

  @IsInt()
  @Min(1)
  @Max(9)
  quotationDigits: number;

  /** A new quotation is valid for this many days. */
  @IsInt()
  @Min(1)
  @Max(365)
  quotationValidDays: number;

  /** The number the next quotation gets. Can only go up. */
  @IsInt()
  @Min(1)
  @Max(999_999_999)
  nextQuotationNumber: number;
}

export const IMAGE_KINDS = ['logo', 'cover', 'stamp'] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

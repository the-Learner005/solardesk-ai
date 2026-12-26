import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PHONE } from '../common/phone.js';
import {
  EmptyToNull,
  NormalizePhone,
  SingleLine,
} from '../common/transforms.js';

export class CreateCustomerDto {
  @SingleLine()
  @IsString()
  @MinLength(1, { message: 'Enter the client name' })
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

  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(250)
  address?: string | null;

  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string | null;

  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  /** Save even though another client already has this phone number. */
  @IsOptional()
  @IsBoolean()
  allowSamePhone?: boolean;
}

export class UpdateCustomerDto extends CreateCustomerDto {
  @IsInt()
  @Min(1)
  version: number;
}

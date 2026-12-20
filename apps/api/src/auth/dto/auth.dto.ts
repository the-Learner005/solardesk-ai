import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { NormalizeEmail, SingleLine, Trim } from '../../common/transforms.js';

// Password limits: at least 8 characters; at most 128 so nobody can send a
// huge password to make hashing slow.
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

// The secret in an emailed link: 43 characters of base64url.
const LINK_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export class SignupDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  organizationName: string;

  // Where the company is.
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

  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(PASSWORD_MIN)
  @MaxLength(PASSWORD_MAX)
  password: string;
}

export class LoginDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX)
  password: string;
}

/** Resend a sign-up code, or ask for a password-reset link. */
export class EmailDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class VerifyEmailDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Trim()
  @Matches(/^\d{6}$/, { message: 'code must be the 6 digits from the email' })
  code: string;
}

export class VerifyEmailLinkDto {
  @IsString()
  @Matches(LINK_TOKEN, { message: 'This link is not valid' })
  token: string;

  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX)
  password: string;
}

export class ResetPasswordDto {
  @IsString()
  @Matches(LINK_TOKEN, { message: 'This reset link is not valid' })
  token: string;

  @IsString()
  @MinLength(PASSWORD_MIN)
  @MaxLength(PASSWORD_MAX)
  newPassword: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX)
  currentPassword: string;

  @IsString()
  @MinLength(PASSWORD_MIN)
  @MaxLength(PASSWORD_MAX)
  newPassword: string;
}

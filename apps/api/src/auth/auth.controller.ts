import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import type { AuthUser } from './auth.types.js';
import { CurrentUser, Public } from './decorators.js';
import {
  ChangePasswordDto,
  EmailDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
  VerifyEmailDto,
  VerifyEmailLinkDto,
} from './dto/auth.dto.js';

// At most 10 attempts per minute from one IP address on password, code and
// email routes, to slow down guessing and email flooding.
const SENSITIVE_ROUTE_LIMIT = { default: { limit: 10, ttl: 60_000 } };

// Sign-up is stricter: every call can create an account and send an email,
// so a bot on one IP address gets only 5 tries per minute.
const SIGNUP_LIMIT = { default: { limit: 5, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(SIGNUP_LIMIT)
  @Post('signup')
  signup(@Body() dto: SignupDto) {
    return this.auth.signup(dto);
  }

  @Public()
  @Throttle(SENSITIVE_ROUTE_LIMIT)
  @Post('verify-email')
  @HttpCode(200)
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.auth.verifyEmail(dto);
  }

  @Public()
  @Throttle(SENSITIVE_ROUTE_LIMIT)
  @Post('verify-email-link')
  @HttpCode(200)
  verifyEmailLink(@Body() dto: VerifyEmailLinkDto) {
    return this.auth.verifyEmailLink(dto);
  }

  @Public()
  @Throttle(SENSITIVE_ROUTE_LIMIT)
  @Post('resend-code')
  @HttpCode(200)
  resendCode(@Body() dto: EmailDto) {
    return this.auth.resendVerificationCode(dto);
  }

  @Public()
  @Throttle(SENSITIVE_ROUTE_LIMIT)
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @Throttle(SENSITIVE_ROUTE_LIMIT)
  @Post('forgot-password')
  @HttpCode(200)
  forgotPassword(@Body() dto: EmailDto) {
    return this.auth.forgotPassword(dto);
  }

  @Public()
  @Throttle(SENSITIVE_ROUTE_LIMIT)
  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  @Throttle(SENSITIVE_ROUTE_LIMIT)
  @Post('change-password')
  @HttpCode(200)
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.auth.changePassword(user.id, dto);
  }
}

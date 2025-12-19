import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SendWhatsAppOtpDto, VerifyWhatsAppOtpDto } from './dto/whatsapp-otp.dto';
import { Public } from '@/common/decorators/public.decorator';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RateLimits } from '@/common/decorators/rate-limit.decorator';
import type { Response } from 'express';
import { GoogleOAuthGuard } from './guards/google-oauth.guard';
import { LinkedInOAuthGuard } from './guards/linkedin-oauth.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @RateLimits.AUTH_REGISTER() // 🔐 3 per minute - prevents spam accounts
  @ApiOperation({ summary: 'Register a new user and tenant' })
  @ApiResponse({ status: 201, description: 'User registered successfully' })
  @ApiResponse({ status: 409, description: 'Email already registered' })
  @ApiResponse({ status: 429, description: 'Too many registration attempts' })
  async register(@Body() dto: RegisterDto, @Query('invite') inviteToken?: string) {
    return this.authService.register(dto, inviteToken);
  }

  @Public()
  @Post('login')
  @RateLimits.AUTH_LOGIN() // 🔐 5 per minute - prevents brute force
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 429, description: 'Too many login attempts' })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('refresh')
  @RateLimits.AUTH_REFRESH() // 🔐 10 per minute - normal token refresh
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 200, description: 'Tokens refreshed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  @ApiResponse({ status: 429, description: 'Too many refresh attempts' })
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto.refreshToken);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout user' })
  @ApiResponse({ status: 200, description: 'Logged out successfully' })
  async logout(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: RefreshTokenDto,
  ) {
    return this.authService.logout(user.userId, dto.refreshToken);
  }

  @Public()
  @Post('verify-email')
  @RateLimits.AUTH_REFRESH() // 10 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email address' })
  @ApiResponse({ status: 200, description: 'Email verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  @Public()
  @Post('resend-verification')
  @RateLimits.AUTH_LOGIN() // 5 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend email verification' })
  @ApiResponse({ status: 200, description: 'Verification email sent' })
  async resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerificationEmail(dto);
  }

  @Public()
  @Post('forgot-password')
  @RateLimits.AUTH_LOGIN() // 5 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  @ApiResponse({ status: 200, description: 'Password reset email sent' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @RateLimits.AUTH_LOGIN() // 5 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Public()
  @Post('whatsapp/send-otp')
  @RateLimits.AUTH_LOGIN() // 5 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send WhatsApp OTP for login' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  @ApiResponse({ status: 400, description: 'Failed to send OTP' })
  async sendWhatsAppOtp(@Body() dto: SendWhatsAppOtpDto) {
    return this.authService.sendWhatsAppOtp(dto);
  }

  @Public()
  @Post('whatsapp/verify-otp')
  @RateLimits.AUTH_LOGIN() // 5 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify WhatsApp OTP and login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 400, description: 'Invalid OTP' })
  async verifyWhatsAppOtp(@Body() dto: VerifyWhatsAppOtpDto) {
    return this.authService.verifyWhatsAppOtp(dto);
  }

  // ============================
  // OAuth (Google / LinkedIn)
  // ============================

  @Public()
  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  @ApiOperation({ summary: 'Start Google OAuth login' })
  async googleAuth() {
    // Passport guard handles redirect
    return;
  }

  @Public()
  @Get('google/callback')
  @UseGuards(GoogleOAuthGuard)
  @ApiOperation({ summary: 'Google OAuth callback' })
  async googleCallback(@Req() req: any, @Res() res: Response) {
    const result = await this.authService.oauthLogin(req.user);
    const payload = Buffer.from(
      JSON.stringify({ user: result.user, tenant: result.tenant, workspace: result.workspace }),
    ).toString('base64url');

    // Use FRONTEND_URL (single source of truth for frontend URL)
    const webUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const redirectUrl =
      `${webUrl}/oauth/callback` +
      `#accessToken=${encodeURIComponent(result.tokens.accessToken)}` +
      `&refreshToken=${encodeURIComponent(result.tokens.refreshToken)}` +
      `&payload=${encodeURIComponent(payload)}` +
      `&provider=google`;

    return res.redirect(redirectUrl);
  }

  @Public()
  @Get('linkedin')
  @UseGuards(LinkedInOAuthGuard)
  @ApiOperation({ summary: 'Start LinkedIn OAuth login' })
  async linkedinAuth() {
    return;
  }

  @Public()
  @Get('linkedin/callback')
  @UseGuards(LinkedInOAuthGuard)
  @ApiOperation({ summary: 'LinkedIn OAuth callback' })
  async linkedinCallback(@Req() req: any, @Res() res: Response) {
    const result = await this.authService.oauthLogin(req.user);
    const payload = Buffer.from(
      JSON.stringify({ user: result.user, tenant: result.tenant, workspace: result.workspace }),
    ).toString('base64url');

    // Use FRONTEND_URL (single source of truth for frontend URL)
    const webUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const redirectUrl =
      `${webUrl}/oauth/callback` +
      `#accessToken=${encodeURIComponent(result.tokens.accessToken)}` +
      `&refreshToken=${encodeURIComponent(result.tokens.refreshToken)}` +
      `&payload=${encodeURIComponent(payload)}` +
      `&provider=linkedin`;

    return res.redirect(redirectUrl);
  }
}


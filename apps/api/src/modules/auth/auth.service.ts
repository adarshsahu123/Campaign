import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { randomBytes } from 'crypto';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SendWhatsAppOtpDto, VerifyWhatsAppOtpDto } from './dto/whatsapp-otp.dto';
import { SendGridProvider } from '../messaging/providers/email/sendgrid.provider';
import { MetaProvider } from '../messaging/providers/whatsapp/meta.provider';

// In-memory OTP storage (for production, use Redis)
interface OtpData {
  otp: string;
  phone: string;
  expiresAt: Date;
  attempts: number;
}

@Injectable()
export class AuthService {
  // In-memory OTP storage (key: phone, value: OtpData)
  private otpStore = new Map<string, OtpData>();

  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly logger: LoggerService,
    private readonly sendGridProvider: SendGridProvider,
    private readonly metaProvider: MetaProvider,
  ) {
    this.logger.setContext('AuthService');
    
    // Clean up expired OTPs every 5 minutes
    setInterval(() => {
      this.cleanupExpiredOtps();
    }, 5 * 60 * 1000);
  }

  async register(dto: RegisterDto, inviteToken?: string) {
    // Normalize phone number
    const normalizedPhone = this.normalizePhoneNumber(dto.phone);
    
    // Check if user exists by email
    const existingUserByEmail = await this.db.user.findFirst({
      where: { email: dto.email.toLowerCase() },
    });

    // Check if user exists by phone (if phone is provided)
    const existingUserByPhone = normalizedPhone
      ? await this.db.user.findFirst({
          where: { phone: normalizedPhone },
        })
      : null;

    if (existingUserByEmail || existingUserByPhone) {
      const existingUser = existingUserByEmail || existingUserByPhone;
      const conflictType = existingUserByEmail ? 'email' : 'phone';
      
      // If there's an invite token, tell them to login instead
      if (inviteToken) {
        throw new ConflictException({
          message: `An account with this ${conflictType} already exists`,
          hint: 'Please log in to accept the invitation',
          action: 'LOGIN',
          inviteToken,
        });
      }
      throw new ConflictException(`${conflictType === 'email' ? 'Email' : 'Phone number'} already registered`);
    }

    let tenant;
    let workspace;
    let invitation = null;

    // If invite token provided, validate and use existing tenant/workspace
    if (inviteToken) {
      invitation = await this.db.workspaceInvitation.findFirst({
        where: {
          token: inviteToken,
          isAccepted: false,
          isExpired: false,
          tokenExpiry: { gt: new Date() },
        },
        include: {
          workspace: {
            include: {
              tenant: true,
            },
          },
        },
      });

      if (!invitation) {
        throw new BadRequestException('Invalid or expired invitation token');
      }

      if (invitation.email.toLowerCase() !== dto.email.toLowerCase()) {
        throw new BadRequestException('Invitation email does not match registration email');
      }

      tenant = invitation.workspace.tenant;
      workspace = invitation.workspace;
    } else {
      // Create new tenant and workspace
      const trialDays = 14;
      const now = new Date();
      const trialEndAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
      
      tenant = await this.db.tenant.create({
        data: {
          name: dto.companyName || `${dto.firstName}'s Business`,
          slug: this.generateSlug(dto.email),
          plan: 'TRIAL',
          trialStartAt: now,
          trialEndAt,
          trialConverted: false,
        },
      });

      workspace = await this.db.workspace.create({
        data: {
          tenantId: tenant.id,
          name: 'Default Workspace',
          slug: 'default',
          isDefault: true,
        },
      });
    }

    // Hash password
    const passwordHash = await argon2.hash(dto.password);

    // Generate email verification token
    const emailVerifyToken = crypto.randomBytes(32).toString('hex');

    // Create user
    const user = await this.db.user.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id, // User belongs directly to workspace
        email: dto.email.toLowerCase(),
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: normalizedPhone, // Store normalized phone number
        role: invitation ? invitation.role : 'OWNER', // Use invitation role if exists
        emailVerified: false,
        emailVerifyToken,
      },
    });

    // If invitation exists, mark it as accepted
    if (invitation) {
      await this.db.workspaceInvitation.update({
        where: { id: invitation.id },
        data: {
          isAccepted: true,
          acceptedAt: new Date(),
          acceptedBy: user.id,
        },
      });
    }

    // Create primary WorkspaceMember record for the user's primary workspace
    await this.db.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId: user.id,
        role: user.role,
        isPrimary: true,
      },
    });

    // For invitation registrations: Auto-verify email and generate tokens immediately
    // The invitation email already validates the email address
    // For regular registrations: Require email verification before tokens
    
    if (invitation) {
      // Invitation flow: Auto-verify email since invitation email validates it
      await this.db.user.update({
        where: { id: user.id },
        data: {
          emailVerified: true,
          emailVerifyToken: null,
        },
      });

      // Generate tokens immediately for invitation registrations
      const tokens = await this.generateTokens(user.id, tenant.id, user.email, user.role);
      await this.storeRefreshToken(user.id, tokens.refreshToken);

      this.logger.logStructured({
        level: 'info',
        message: 'User registered via invitation (auto-verified)',
        userId: user.id,
        workspaceId: workspace.id,
        action: 'auth.register.invitation',
        metadata: {
          email: dto.email,
          tenantName: tenant.name,
        },
      });

      return {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          tenantId: tenant.id,
          workspaceId: workspace.id,
        },
        tenant: {
          id: tenant.id,
          name: tenant.name,
          plan: tenant.plan,
          trialEndAt: tenant.trialEndAt,
        },
        workspace: {
          id: workspace.id,
          name: workspace.name,
        },
        tokens: {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        },
        isInvited: true,
      };
    }

    // Regular registration: Require email verification
    // DO NOT generate tokens until email is verified
    // This prevents unverified users from accessing the dashboard

    // Send verification email
    await this.sendVerificationEmail(user.email, user.firstName || 'User', emailVerifyToken);

    // Log user registration
    this.logger.logStructured({
      level: 'info',
      message: 'User registered',
      userId: user.id,
      workspaceId: workspace.id,
      action: 'auth.register',
      metadata: {
        email: dto.email,
        tenantName: tenant.name,
        plan: tenant.plan,
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        tenantId: tenant.id,
        workspaceId: workspace.id,
      },
      tenant: {
        id: tenant.id,
        name: tenant.name,
        plan: tenant.plan,
        trialEndAt: tenant.trialEndAt,
      },
      workspace: {
        id: workspace.id,
        name: workspace.name,
      },
      // No tokens returned - user must verify email first
      isInvited: !!invitation,
    };
  }

  async login(dto: LoginDto) {
    // Find user with tenant and current workspace
    const user = await this.db.user.findFirst({
      where: { email: dto.email.toLowerCase() },
      include: {
        tenant: {
          include: {
            workspaces: true, // Get all workspaces to find the user's current one
          },
        },
        workspace: true, // Include the user's current workspace
      },
    });

    if (!user) {
      throw new UnauthorizedException({
        message: 'No account found with this email',
        hint: 'Please check your email or create a new account',
        action: 'REGISTER',
      });
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(
        'Account is temporarily locked. Please try again later.',
      );
    }

    // Verify password
    const isValid = await argon2.verify(user.passwordHash, dto.password);

    if (!isValid) {
      // Increment failed attempts
      const updatedUser = await this.db.user.update({
        where: { id: user.id },
        data: {
          failedAttempts: { increment: 1 },
          lockedUntil:
            user.failedAttempts >= 4
              ? new Date(Date.now() + 15 * 60 * 1000)
              : null,
        },
      });

      // Log failed login attempt
      this.logger.logStructured({
        level: 'warn',
        message: 'Failed login attempt',
        userId: user.id,
        action: 'auth.loginFailed',
        metadata: {
          email: dto.email,
          failedAttempts: updatedUser.failedAttempts,
          accountLocked: !!updatedUser.lockedUntil,
        },
      });

      throw new UnauthorizedException({
        message: 'Incorrect password',
        hint: 'Please check your password or reset it if you forgot',
        action: 'RETRY',
      });
    }

    // Reset failed attempts
    await this.db.user.update({
      where: { id: user.id },
      data: {
        failedAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    // Generate tokens
    const tokens = await this.generateTokens(
      user.id,
      user.tenantId,
      user.email,
      user.role,
    );

    // Store refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    // Use the user's current workspace (from workspaceId), not the default
    let currentWorkspace = user.workspace;
    
    // Fallback: If workspace relation is null, fetch it directly using workspaceId
    // This handles cases where the relation might not be loaded properly
    if (!currentWorkspace && user.workspaceId) {
      currentWorkspace = await this.db.workspace.findUnique({
        where: { id: user.workspaceId },
      });
    }

    // Log successful login
    this.logger.logStructured({
      level: 'info',
      message: 'User logged in',
      userId: user.id,
      workspaceId: currentWorkspace?.id || user.workspaceId,
      action: 'auth.login',
      metadata: {
        email: dto.email,
        tenantId: user.tenantId,
        workspaceIdFromRelation: user.workspace?.id,
        workspaceIdFromField: user.workspaceId,
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      tenant: {
        id: user.tenant.id,
        name: user.tenant.name,
        plan: user.tenant.plan,
        trialEndAt: user.tenant.trialEndAt,
      },
      workspace: currentWorkspace
        ? {
            id: currentWorkspace.id,
            name: currentWorkspace.name,
          }
        : null,
      tokens,
    };
  }

  /**
   * OAuth login (Google/LinkedIn)
   * - If user exists by email: mark emailVerified=true and login
   * - Else: create tenant/workspace/user and login
   */
  async oauthLogin(profile: {
    provider: 'google' | 'linkedin';
    email?: string;
    firstName?: string;
    lastName?: string;
  }) {
    const email = profile.email?.toLowerCase();
    if (!email) {
      throw new BadRequestException('OAuth provider did not return an email address');
    }

    let user = await this.db.user.findFirst({
      where: { email },
      include: {
        tenant: { include: { workspaces: true } },
        workspace: true,
      },
    });

    if (!user) {
      // Create new tenant and workspace for OAuth signup
      const trialDays = 14;
      const now = new Date();
      const trialEndAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);

      const tenantName = profile.firstName ? `${profile.firstName}'s Workspace` : 'VIZIQO Workspace';
      const tenantSlug = `t-${randomBytes(6).toString('hex')}`;

      const tenant = await this.db.tenant.create({
        data: {
          name: tenantName,
          slug: tenantSlug,
          plan: 'TRIAL' as any,
          trialStartAt: now,
          trialEndAt,
        },
      });

      const workspace = await this.db.workspace.create({
        data: {
          tenantId: tenant.id,
          name: 'Main Workspace',
          slug: 'main',
        },
      });

      // Random password hash (not used for OAuth logins)
      const passwordHash = await argon2.hash(randomBytes(24).toString('hex'));

      user = await this.db.user.create({
        data: {
          email,
          passwordHash,
          firstName: profile.firstName,
          lastName: profile.lastName,
          role: 'OWNER' as any,
          isActive: true,
          emailVerified: true,
          tenantId: tenant.id,
          workspaceId: workspace.id,
        },
        include: {
          tenant: { include: { workspaces: true } },
          workspace: true,
        },
      });
    } else if (!user.emailVerified) {
      // Social providers confirm email ownership; treat as verified
      user = await this.db.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
        include: {
          tenant: { include: { workspaces: true } },
          workspace: true,
        },
      });
    }

    const tokens = await this.generateTokens(user.id, user.tenantId, user.email, user.role);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    const currentWorkspace = user.workspace || user.tenant?.workspaces?.[0] || null;

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        tenantId: user.tenantId,
        workspaceId: currentWorkspace?.id || user.workspaceId,
      },
      tenant: {
        id: user.tenantId,
        name: user.tenant?.name,
        plan: user.tenant?.plan,
        trialEndAt: user.tenant?.trialEndAt,
      },
      workspace: currentWorkspace
        ? {
            id: currentWorkspace.id,
            name: currentWorkspace.name,
          }
        : null,
      tokens,
      provider: profile.provider,
    };
  }

  async refreshTokens(refreshToken: string) {
    // Find the refresh token
    const storedToken = await this.db.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Delete old refresh token
    await this.db.refreshToken.delete({
      where: { id: storedToken.id },
    });

    // Generate new tokens
    const tokens = await this.generateTokens(
      storedToken.user.id,
      storedToken.user.tenantId,
      storedToken.user.email,
      storedToken.user.role,
    );

    // Store new refresh token
    await this.storeRefreshToken(storedToken.user.id, tokens.refreshToken);

    return tokens;
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.db.refreshToken.deleteMany({
        where: { userId, token: refreshToken },
      });
    } else {
      // Logout from all devices
      await this.db.refreshToken.deleteMany({
        where: { userId },
      });
    }

    return { success: true };
  }

  private async generateTokens(
    userId: string,
    tenantId: string,
    email: string,
    role: string,
  ) {
    const payload = { sub: userId, tenantId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload),
      this.jwtService.signAsync(payload, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: '7d' as const, // NestJS JWT v11 requires explicit typing
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: 900, // 15 minutes in seconds
    };
  }

  private async storeRefreshToken(userId: string, token: string) {
    await this.db.refreshToken.create({
      data: {
        userId,
        token,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });
  }

  private generateSlug(email: string): string {
    const base = email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '');
    const random = Math.random().toString(36).substring(2, 8);
    return `${base}-${random}`.toLowerCase();
  }

  // ===========================================
  // EMAIL VERIFICATION
  // ===========================================

  async verifyEmail(dto: VerifyEmailDto) {
    const user = await this.db.user.findFirst({
      where: {
        emailVerifyToken: dto.token,
      },
      include: {
        tenant: true,
      },
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    if (user.emailVerified) {
      throw new BadRequestException('Email is already verified');
    }

    // Mark email as verified
    const updatedUser = await this.db.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifyToken: null,
      },
      include: {
        tenant: true,
      },
    });

    // Get user's workspace
    const workspace = await this.db.workspace.findUnique({
      where: { id: user.workspaceId },
    });

    // NOW generate tokens after email verification
    const tokens = await this.generateTokens(user.id, user.tenantId, user.email, user.role);

    // Store refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    this.logger.logStructured({
      level: 'info',
      message: 'Email verified',
      userId: user.id,
      action: 'auth.emailVerified',
      metadata: {
        email: user.email,
      },
    });

    return {
      success: true,
      message: 'Email verified successfully',
      // Return tokens and user data for auto-login
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        tenantId: user.tenantId,
        workspaceId: user.workspaceId,
      },
      tenant: {
        id: user.tenant.id,
        name: user.tenant.name,
        plan: user.tenant.plan,
        trialEndAt: user.tenant.trialEndAt,
      },
      workspace: workspace ? {
        id: workspace.id,
        name: workspace.name,
      } : null,
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    };
  }

  async resendVerificationEmail(dto: ResendVerificationDto) {
    const user = await this.db.user.findFirst({
      where: {
        email: dto.email.toLowerCase(),
      },
    });

    if (!user) {
      // Don't reveal if user exists (security best practice)
      return { success: true, message: 'If the email exists, a verification link has been sent' };
    }

    if (user.emailVerified) {
      throw new BadRequestException('Email is already verified');
    }

    // Generate new verification token
    const emailVerifyToken = crypto.randomBytes(32).toString('hex');

    await this.db.user.update({
      where: { id: user.id },
      data: {
        emailVerifyToken,
      },
    });

    // Send verification email
    await this.sendVerificationEmail(
      user.email,
      user.firstName || 'User',
      emailVerifyToken,
    );

    this.logger.logStructured({
      level: 'info',
      message: 'Verification email resent',
      userId: user.id,
      action: 'auth.resendVerification',
      metadata: {
        email: user.email,
      },
    });

    return { success: true, message: 'Verification email sent' };
  }

  private async sendVerificationEmail(
    email: string,
    firstName: string,
    token: string,
  ) {
    // Use FRONTEND_URL (single source of truth for frontend URL)
    const webUrl = this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    const verifyUrl = `${webUrl}/verify-email?token=${token}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="color: white; margin: 0;">Verify Your Email</h1>
          </div>
          <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px;">
            <p>Hi ${firstName},</p>
            <p>Thank you for signing up! Please verify your email address by clicking the button below:</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${verifyUrl}" style="background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Verify Email</a>
            </div>
            <p style="font-size: 14px; color: #666;">Or copy and paste this link into your browser:</p>
            <p style="font-size: 12px; color: #999; word-break: break-all;">${verifyUrl}</p>
            <p style="font-size: 14px; color: #666; margin-top: 30px;">This link will expire in 24 hours.</p>
            <p style="font-size: 14px; color: #666;">If you didn't create an account, you can safely ignore this email.</p>
          </div>
        </body>
      </html>
    `;

    try {
      await this.sendGridProvider.send({
        to: email,
        subject: 'Verify Your Email - VIZIQO',
        content: htmlContent,
        metadata: {
          messageId: `verify-${crypto.randomUUID()}`,
        },
      });

      this.logger.log(`Verification email sent to ${email}`);
    } catch (error: any) {
      this.logger.error(`Failed to send verification email to ${email}:`, error);
      // Don't throw - registration should still succeed even if email fails
    }
  }

  // ===========================================
  // PASSWORD RESET
  // ===========================================

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.db.user.findFirst({
      where: { email: dto.email.toLowerCase() },
    });

    // Don't reveal if user exists (security best practice)
    if (!user) {
      // Still return success to prevent email enumeration
      return {
        success: true,
        message: 'If an account exists with this email, a password reset link has been sent.',
      };
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Store reset token
    await this.db.user.update({
      where: { id: user.id },
      data: {
        resetToken,
        resetTokenExpiry,
      },
    });

    // Send reset email
    await this.sendPasswordResetEmail(
      user.email,
      user.firstName || 'User',
      resetToken,
    );

    this.logger.logStructured({
      level: 'info',
      message: 'Password reset requested',
      userId: user.id,
      action: 'auth.forgotPassword',
      metadata: {
        email: user.email,
      },
    });

    return {
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent.',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.db.user.findFirst({
      where: { resetToken: dto.token },
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    if (!user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
      // Clear expired token
      await this.db.user.update({
        where: { id: user.id },
        data: {
          resetToken: null,
          resetTokenExpiry: null,
        },
      });
      throw new BadRequestException('Reset token has expired. Please request a new one.');
    }

    // Hash new password
    const passwordHash = await argon2.hash(dto.newPassword);

    // Update password and clear reset token
    await this.db.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpiry: null,
        failedAttempts: 0, // Reset failed attempts
        lockedUntil: null, // Unlock account if locked
      },
    });

    this.logger.logStructured({
      level: 'info',
      message: 'Password reset successful',
      userId: user.id,
      action: 'auth.resetPassword',
      metadata: {
        email: user.email,
      },
    });

    return { success: true, message: 'Password has been reset successfully' };
  }

  private async sendPasswordResetEmail(
    email: string,
    firstName: string,
    token: string,
  ) {
    // Use FRONTEND_URL (single source of truth for frontend URL)
    const webUrl = this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    const resetUrl = `${webUrl}/reset-password?token=${token}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="color: white; margin: 0;">Reset Your Password</h1>
          </div>
          <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px;">
            <p>Hi ${firstName},</p>
            <p>We received a request to reset your password. Click the button below to create a new password:</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" style="background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Reset Password</a>
            </div>
            <p style="font-size: 14px; color: #666;">Or copy and paste this link into your browser:</p>
            <p style="font-size: 12px; color: #999; word-break: break-all;">${resetUrl}</p>
            <p style="font-size: 14px; color: #666; margin-top: 30px;">This link will expire in 1 hour.</p>
            <p style="font-size: 14px; color: #666;">If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.</p>
          </div>
        </body>
      </html>
    `;

    try {
      await this.sendGridProvider.send({
        to: email,
        subject: 'Reset Your Password - VIZIQO',
        content: htmlContent,
        metadata: {
          messageId: `reset-${crypto.randomUUID()}`,
        },
      });

      this.logger.log(`Password reset email sent to ${email}`);
    } catch (error: any) {
      this.logger.error(`Failed to send password reset email to ${email}:`, error);
      // Don't throw - we already returned success to prevent email enumeration
    }
  }

  // ===========================================
  // WHATSAPP OTP LOGIN
  // ===========================================

  async sendWhatsAppOtp(dto: SendWhatsAppOtpDto) {
    // Normalize phone number
    const normalizedPhone = this.normalizePhoneNumber(dto.phone);

    // Check if user exists with this phone (try multiple formats)
    const phoneVariations = this.getPhoneVariations(normalizedPhone);
    const user = await this.db.user.findFirst({
      where: {
        OR: phoneVariations.map(phoneVar => ({
          phone: phoneVar,
        })),
      },
      include: {
        tenant: {
          include: {
            workspaces: {
              where: { isDefault: true },
              take: 1,
            },
          },
        },
      },
    });

    if (!user) {
      // Don't reveal if user exists (security best practice)
      // But we still send OTP to prevent phone enumeration
      this.logger.warn(`OTP requested for non-existent phone: ${normalizedPhone}`);
    } else {
      this.logger.log(`Found existing user ${user.id} for phone ${normalizedPhone} (stored as: ${user.phone})`);
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP
    this.otpStore.set(normalizedPhone, {
      otp,
      phone: normalizedPhone,
      expiresAt,
      attempts: 0,
    });

    // Send OTP via WhatsApp
    const message = `Your VIZIQO login code is: ${otp}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request this code, please ignore this message.`;

    try {
      const result = await this.metaProvider.sendSessionMessage(normalizedPhone, message);

      if (!result.success) {
        this.logger.error(`Failed to send WhatsApp OTP to ${normalizedPhone}:`, result.error);
        throw new BadRequestException('Failed to send OTP. Please try again.');
      }

      this.logger.logStructured({
        level: 'info',
        message: 'WhatsApp OTP sent',
        userId: user?.id,
        action: 'auth.whatsappOtpSent',
        metadata: {
          phone: normalizedPhone,
        },
      });

      return {
        success: true,
        message: 'OTP sent to your WhatsApp',
        // In production, don't return expiresAt
      };
    } catch (error: any) {
      this.logger.error(`WhatsApp OTP send error:`, error);
      throw new BadRequestException('Failed to send OTP. Please try again.');
    }
  }

  async verifyWhatsAppOtp(dto: VerifyWhatsAppOtpDto) {
    const normalizedPhone = this.normalizePhoneNumber(dto.phone);
    const otpData = this.otpStore.get(normalizedPhone);

    if (!otpData) {
      throw new BadRequestException('OTP not found or expired. Please request a new OTP.');
    }

    if (otpData.expiresAt < new Date()) {
      this.otpStore.delete(normalizedPhone);
      throw new BadRequestException('OTP expired. Please request a new OTP.');
    }

    // Check attempts (max 5 attempts)
    if (otpData.attempts >= 5) {
      this.otpStore.delete(normalizedPhone);
      throw new BadRequestException('Too many failed attempts. Please request a new OTP.');
    }

    // Verify OTP
    if (otpData.otp !== dto.otp) {
      otpData.attempts += 1;
      this.otpStore.set(normalizedPhone, otpData);
      throw new BadRequestException('Invalid OTP. Please try again.');
    }

    // OTP verified - find or create user
    // Try multiple phone number formats to find existing user
    const phoneVariations = this.getPhoneVariations(normalizedPhone);
    let user = await this.db.user.findFirst({
      where: {
        OR: phoneVariations.map(phoneVar => ({
          phone: phoneVar,
        })),
      },
      include: {
        tenant: {
          include: {
            workspaces: {
              where: { isDefault: true },
              take: 1,
            },
          },
        },
      },
    });

    if (user) {
      this.logger.log(`Found existing user ${user.id} for phone ${normalizedPhone} (stored as: ${user.phone})`);
      
      // Update phone to normalized format if different (for consistency)
      if (user.phone !== normalizedPhone) {
        await this.db.user.update({
          where: { id: user.id },
          data: { phone: normalizedPhone },
        });
        this.logger.log(`Updated user ${user.id} phone from ${user.phone} to ${normalizedPhone}`);
      }
    }

    // If user doesn't exist, create one (phone-based registration)
    if (!user) {
      // Create a minimal tenant for phone-based users
      const tenant = await this.db.tenant.create({
        data: {
          name: `User ${normalizedPhone}`,
          slug: `user-${normalizedPhone.replace(/[^0-9]/g, '')}`,
          plan: 'TRIAL',
          trialStartAt: new Date(),
          trialEndAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });

      const workspace = await this.db.workspace.create({
        data: {
          tenantId: tenant.id,
          name: 'Default Workspace',
          slug: 'default',
          isDefault: true,
        },
      });

      // Generate a random password hash (required field, but won't be used for OTP login)
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const passwordHash = await argon2.hash(randomPassword);

      user = await this.db.user.create({
        data: {
          tenantId: tenant.id,
          email: `${normalizedPhone}@whatsapp.viziqo.com`, // Placeholder email
          passwordHash, // Properly hashed random password (required field, but won't be used for OTP login)
          phone: normalizedPhone,
          role: 'OWNER',
          emailVerified: true, // Phone verified = email verified for OTP users
        },
      });

      // Fetch user with tenant and workspace
      user = await this.db.user.findUnique({
        where: { id: user.id },
        include: {
          tenant: {
            include: {
              workspaces: true,
            },
          },
          workspace: true, // Include the user's current workspace
        },
      });
    }

    // Delete OTP after successful verification
    this.otpStore.delete(normalizedPhone);

    // Generate tokens
    const tokens = await this.generateTokens(
      user.id,
      user.tenantId,
      user.email,
      user.role,
    );

    // Store refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    // Use the user's current workspace (from workspaceId), not the default
    const currentWorkspace = user.workspace;

    this.logger.logStructured({
      level: 'info',
      message: 'WhatsApp OTP login successful',
      userId: user.id,
      workspaceId: currentWorkspace?.id,
      action: 'auth.whatsappOtpLogin',
      metadata: {
        phone: normalizedPhone,
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        phone: user.phone,
      },
      tenant: {
        id: user.tenant.id,
        name: user.tenant.name,
        plan: user.tenant.plan,
        trialEndAt: user.tenant.trialEndAt,
      },
      workspace: currentWorkspace
        ? {
            id: currentWorkspace.id,
            name: currentWorkspace.name,
          }
        : null,
      tokens,
    };
  }

  private normalizePhoneNumber(phone: string): string {
    // Remove all non-digit characters
    let cleaned = phone.replace(/\D/g, '');
    
    // If starts with country code (91 for India), keep it
    // Otherwise, assume it's Indian number and add 91
    if (!cleaned.startsWith('91') && cleaned.length === 10) {
      cleaned = `91${cleaned}`;
    }

    return cleaned;
  }

  /**
   * Get all possible phone number format variations for lookup
   * This helps find users even if their phone was stored in a different format
   */
  private getPhoneVariations(normalizedPhone: string): string[] {
    const cleanPhone = normalizedPhone.replace(/\D/g, '');
    const withoutCountryCode = cleanPhone.startsWith('91') ? cleanPhone.slice(2) : cleanPhone;
    
    return [
      normalizedPhone,                    // 918889991993 (normalized)
      `+${normalizedPhone}`,              // +918889991993
      cleanPhone,                         // 918889991993 (cleaned)
      `+${cleanPhone}`,                  // +918889991993
      withoutCountryCode,                 // 8889991993 (without country code)
      `+91${withoutCountryCode}`,        // +918889991993
      `91${withoutCountryCode}`,         // 918889991993
      // Also try with spaces/dashes (common formats)
      normalizedPhone.match(/.{1,2}/g)?.join(' ') || normalizedPhone, // 91 88 89 99 19 93
      `+${normalizedPhone.match(/.{1,2}/g)?.join(' ') || normalizedPhone}`, // +91 88 89 99 19 93
    ].filter((v, i, arr) => arr.indexOf(v) === i); // Remove duplicates
  }

  private cleanupExpiredOtps() {
    const now = new Date();
    for (const [phone, data] of this.otpStore.entries()) {
      if (data.expiresAt < now) {
        this.otpStore.delete(phone);
      }
    }
  }
}


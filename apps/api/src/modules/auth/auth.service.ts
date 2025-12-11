import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('AuthService');
  }

  async register(dto: RegisterDto) {
    // Check if user exists
    const existingUser = await this.db.user.findFirst({
      where: { email: dto.email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Hash password
    const passwordHash = await argon2.hash(dto.password);

    // Create tenant
    const tenant = await this.db.tenant.create({
      data: {
        name: dto.companyName || `${dto.firstName}'s Business`,
        slug: this.generateSlug(dto.email),
        plan: 'TRIAL',
        trialStartAt: new Date(),
        trialEndAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
      },
    });

    // Create workspace
    const workspace = await this.db.workspace.create({
      data: {
        tenantId: tenant.id,
        name: 'Default Workspace',
        slug: 'default',
        isDefault: true,
      },
    });

    // Create user
    const user = await this.db.user.create({
      data: {
        tenantId: tenant.id,
        email: dto.email.toLowerCase(),
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        role: 'OWNER',
      },
    });

    // Generate tokens
    const tokens = await this.generateTokens(user.id, tenant.id, user.email, user.role);

    // Store refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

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
      tokens,
    };
  }

  async login(dto: LoginDto) {
    // Find user with tenant
    const user = await this.db.user.findFirst({
      where: { email: dto.email.toLowerCase() },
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

    const defaultWorkspace = user.tenant.workspaces[0];

    // Log successful login
    this.logger.logStructured({
      level: 'info',
      message: 'User logged in',
      userId: user.id,
      workspaceId: defaultWorkspace?.id,
      action: 'auth.login',
      metadata: {
        email: dto.email,
        tenantId: user.tenantId,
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
      workspace: defaultWorkspace
        ? {
            id: defaultWorkspace.id,
            name: defaultWorkspace.name,
          }
        : null,
      tokens,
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
}


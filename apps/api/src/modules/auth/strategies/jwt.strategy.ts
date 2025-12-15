import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DatabaseService } from '@/common/database/database.service';

interface JwtPayload {
  sub: string;
  tenantId: string;
  email: string;
  role: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly config: ConfigService,
    private readonly db: DatabaseService,
  ) {
    const jwtSecret = config.get<string>('JWT_SECRET');
    
    if (!jwtSecret) {
      console.error('[JWT Strategy] ❌ JWT_SECRET is not configured!');
      throw new Error('JWT_SECRET is required');
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('[JWT Strategy] ✅ JWT_SECRET loaded:', jwtSecret.substring(0, 10) + '...');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  async validate(payload: JwtPayload) {
    // Log for debugging (remove in production)
    if (process.env.NODE_ENV === 'development') {
      console.log('[JWT Strategy] Validating payload:', {
        sub: payload.sub,
        email: payload.email,
        tenantId: payload.tenantId,
      });
    }

    try {
      const user = await this.db.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          tenantId: true,
          email: true,
          role: true,
          isActive: true,
          emailVerified: true,
        },
      });

      if (!user) {
        if (process.env.NODE_ENV === 'development') {
          console.error('[JWT Strategy] User not found:', payload.sub);
        }
        throw new UnauthorizedException('User not found');
      }

      if (!user.isActive) {
        if (process.env.NODE_ENV === 'development') {
          console.error('[JWT Strategy] User is inactive:', payload.sub);
        }
        throw new UnauthorizedException('User account is inactive');
      }

      // Security: Require email verification before allowing access
      if (!user.emailVerified) {
        if (process.env.NODE_ENV === 'development') {
          console.error('[JWT Strategy] Email not verified:', payload.sub);
        }
        throw new UnauthorizedException('Please verify your email address before accessing the dashboard');
      }

      return {
        userId: user.id,
        tenantId: user.tenantId,
        email: user.email,
        role: user.role,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      // Database error
      console.error('[JWT Strategy] Database error:', error);
      throw new UnauthorizedException('Authentication failed');
    }
  }
}


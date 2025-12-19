import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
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
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private readonly config: ConfigService,
    private readonly db: DatabaseService,
  ) {
    const jwtSecret = config.get<string>('JWT_SECRET');
    
    if (!jwtSecret) {
      // Use console.error here since we can't use this.logger before super()
      console.error('[JWT Strategy] ❌ JWT_SECRET is not configured!');
      throw new Error('JWT_SECRET is required');
    }

    // Call super() first before accessing this.logger
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });

    // Now we can use this.logger after super() is called
    if (process.env.NODE_ENV === 'development') {
      this.logger.log(`✅ JWT_SECRET loaded: ${jwtSecret.substring(0, 10)}...`);
    }
  }

  async validate(payload: JwtPayload) {
    // Log for debugging (development only)
    if (process.env.NODE_ENV === 'development') {
      this.logger.debug('Validating payload', {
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
        this.logger.warn(`User not found: ${payload.sub}`);
        throw new UnauthorizedException('User not found');
      }

      if (!user.isActive) {
        this.logger.warn(`User is inactive: ${payload.sub}`);
        throw new UnauthorizedException('User account is inactive');
      }

      // Security: Require email verification before allowing access
      if (!user.emailVerified) {
        this.logger.warn(`Email not verified: ${payload.sub}`);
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
      this.logger.error('Database error during JWT validation', error);
      throw new UnauthorizedException('Authentication failed');
    }
  }
}


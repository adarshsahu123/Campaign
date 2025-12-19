import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }

  handleRequest(err: any, user: any, info: any) {
    if (err || !user) {
      // Log for debugging (remove in production)
      if (process.env.NODE_ENV === 'development') {
        console.error('[JWT Guard] Auth error:', {
          err: err?.message,
          info: info?.name || info?.message,
          hasUser: !!user,
        });
      }

      // Provide more detailed error messages
      if (info?.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Token has expired. Please log in again.');
      }
      if (info?.name === 'JsonWebTokenError') {
        throw new UnauthorizedException(`Invalid token: ${info.message || 'Please log in again.'}`);
      }
      if (info?.name === 'NotBeforeError') {
        throw new UnauthorizedException('Token not active yet.');
      }
      if (err) {
        throw err;
      }
      throw new UnauthorizedException(info?.message || 'Invalid or expired token');
    }
    return user;
  }
}


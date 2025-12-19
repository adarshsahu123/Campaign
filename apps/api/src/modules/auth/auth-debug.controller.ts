import { Controller, Get, Headers, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { ConfigService } from '@nestjs/config';
import { Public } from '@/common/decorators/public.decorator';

@ApiTags('debug')
@Controller('debug')
export class AuthDebugController {
  constructor(private readonly config: ConfigService) {}

  @Get('jwt-config')
  @Public()
  @ApiOperation({ summary: 'Check JWT configuration (development only)' })
  getJwtConfig(@Headers('authorization') authHeader?: string) {
    if (process.env.NODE_ENV !== 'development') {
      return { message: 'Not available in production' };
    }

    const jwtSecret = this.config.get<string>('JWT_SECRET');
    const hasToken = !!authHeader;

    return {
      jwtSecretLoaded: !!jwtSecret,
      jwtSecretPreview: jwtSecret ? jwtSecret.substring(0, 10) + '...' : 'Not set',
      hasAuthHeader: hasToken,
      authHeaderPreview: authHeader ? authHeader.substring(0, 30) + '...' : 'None',
      nodeEnv: process.env.NODE_ENV,
    };
  }

  @Get('test-auth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Test authentication (requires valid token)' })
  testAuth(@CurrentUser() user: CurrentUserPayload) {
    return {
      success: true,
      user: {
        userId: user.userId,
        email: user.email,
        tenantId: user.tenantId,
        role: user.role,
      },
      message: 'Authentication successful!',
    };
  }
}


import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class LinkedInOAuthGuard extends AuthGuard('linkedin') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  override canActivate(context: any) {
    const clientId = this.config.get<string>('LINKEDIN_CLIENT_ID');
    const clientSecret = this.config.get<string>('LINKEDIN_CLIENT_SECRET');
    // Callback URL can be explicitly set or auto-constructed from API_URL
    const callbackUrl = this.config.get<string>('LINKEDIN_CALLBACK_URL');
    const apiUrl = this.config.get<string>('API_URL');
    const hasCallbackUrl = callbackUrl || apiUrl; // Either explicit or can be auto-constructed
    
    if (
      !clientId ||
      !clientSecret ||
      !hasCallbackUrl
    ) {
      throw new ServiceUnavailableException(
        'LinkedIn OAuth is not configured. Set LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET, and either LINKEDIN_CALLBACK_URL or (API_URL + LINKEDIN_CALLBACK_PATH).',
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const passportAny: any = (() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        return require('passport');
      } catch {
        return null;
      }
    })();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hasStrategy =
      passportAny && typeof passportAny._strategy === 'function' && !!passportAny._strategy('linkedin');
    if (!hasStrategy) {
      throw new ServiceUnavailableException(
        'LinkedIn OAuth strategy is not loaded. Restart the API after setting LINKEDIN_* env vars.',
      );
    }
    return super.canActivate(context) as any;
  }
}



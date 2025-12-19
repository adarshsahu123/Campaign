import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GoogleOAuthGuard extends AuthGuard('google') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  override canActivate(context: any) {
    // If strategy is not configured, avoid Passport "Unknown authentication strategy"
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_CLIENT_SECRET');
    // Callback URL can be explicitly set or auto-constructed from API_URL
    const callbackUrl = this.config.get<string>('GOOGLE_CALLBACK_URL');
    const apiUrl = this.config.get<string>('API_URL');
    const hasCallbackUrl = callbackUrl || apiUrl; // Either explicit or can be auto-constructed
    
    if (
      !clientId ||
      !clientSecret ||
      !hasCallbackUrl
    ) {
      throw new ServiceUnavailableException(
        'Google OAuth is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and either GOOGLE_CALLBACK_URL or (API_URL + GOOGLE_CALLBACK_PATH).',
      );
    }

    // If env vars exist but the strategy is not registered (e.g. server not restarted),
    // avoid a 500 and return a clear message.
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
      passportAny && typeof passportAny._strategy === 'function' && !!passportAny._strategy('google');
    if (!hasStrategy) {
      throw new ServiceUnavailableException(
        'Google OAuth strategy is not loaded. Restart the API after setting GOOGLE_* env vars.',
      );
    }
    return super.canActivate(context) as any;
  }
}



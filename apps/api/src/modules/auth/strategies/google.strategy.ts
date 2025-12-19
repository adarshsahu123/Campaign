import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Strategy, Profile } from 'passport-google-oauth20';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private readonly config: ConfigService) {
    // Auto-construct callback URL from API_URL and callback path if not explicitly set
    const apiUrl = config.get<string>('API_URL') || 'http://localhost:4000';
    const callbackPath = config.get<string>('GOOGLE_CALLBACK_PATH') || '/api/v1/auth/google/callback';
    const callbackUrl = config.get<string>('GOOGLE_CALLBACK_URL') || `${apiUrl}${callbackPath}`;
    
    super({
      // Passport strategy types require non-optional strings
      // Use a non-empty placeholder so passport-oauth2 doesn't throw at boot.
      // Guards will prevent using OAuth routes until real env vars are set.
      clientID: config.get<string>('GOOGLE_CLIENT_ID') || 'disabled',
      clientSecret: config.get<string>('GOOGLE_CLIENT_SECRET') || 'disabled',
      callbackURL: callbackUrl,
      scope: ['profile', 'email'],
    });
  }

  async validate(_accessToken: string, _refreshToken: string, profile: Profile) {
    const email = profile.emails?.[0]?.value?.toLowerCase();
    return {
      provider: 'google' as const,
      providerId: profile.id,
      email,
      firstName: profile.name?.givenName,
      lastName: profile.name?.familyName,
      displayName: profile.displayName,
    };
  }
}



import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Strategy, Profile } from 'passport-linkedin-oauth2';

@Injectable()
export class LinkedInStrategy extends PassportStrategy(Strategy, 'linkedin') {
  constructor(private readonly config: ConfigService) {
    // Auto-construct callback URL from API_URL and callback path if not explicitly set
    const apiUrl = config.get<string>('API_URL') || 'http://localhost:4000';
    const callbackPath = config.get<string>('LINKEDIN_CALLBACK_PATH') || '/api/v1/auth/linkedin/callback';
    const callbackUrl = config.get<string>('LINKEDIN_CALLBACK_URL') || `${apiUrl}${callbackPath}`;
    
    super({
      clientID: config.get<string>('LINKEDIN_CLIENT_ID') || 'disabled',
      clientSecret: config.get<string>('LINKEDIN_CLIENT_SECRET') || 'disabled',
      callbackURL: callbackUrl,
      scope: ['r_emailaddress', 'r_liteprofile'],
    });
  }

  async validate(_accessToken: string, _refreshToken: string, profile: Profile) {
    // passport-linkedin-oauth2 usually exposes email via profile.emails
    const email = profile.emails?.[0]?.value?.toLowerCase();
    return {
      provider: 'linkedin' as const,
      providerId: profile.id,
      email,
      firstName: profile.name?.givenName,
      lastName: profile.name?.familyName,
      displayName: profile.displayName,
    };
  }
}



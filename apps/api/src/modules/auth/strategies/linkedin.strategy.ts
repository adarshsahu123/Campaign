import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Strategy, Profile } from 'passport-linkedin-oauth2';

@Injectable()
export class LinkedInStrategy extends PassportStrategy(Strategy, 'linkedin') {
  constructor(private readonly config: ConfigService) {
    super({
      clientID: config.get<string>('LINKEDIN_CLIENT_ID') || 'disabled',
      clientSecret: config.get<string>('LINKEDIN_CLIENT_SECRET') || 'disabled',
      callbackURL: config.get<string>('LINKEDIN_CALLBACK_URL') || 'http://localhost:4000/api/v1/auth/linkedin/callback',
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



import {
  Controller,
  Post,
  Get,
  Put,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { 
  UnsubscribeService, 
  UnsubscribeResult, 
  PreferencesResult, 
  PreferenceUpdateResult 
} from './unsubscribe.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { Public } from '@/common/decorators/public.decorator';
import { RateLimits } from '@/common/decorators/rate-limit.decorator';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { 
  UnsubscribeDto, 
  UnsubscribeChannelDto, 
  ResubscribeDto,
  UnsubscribeTokenDto 
} from './dto/unsubscribe.dto';

@ApiTags('Unsubscribe')
@Controller({ path: 'unsubscribe', version: '1' })
export class UnsubscribeController {
  constructor(private readonly unsubscribeService: UnsubscribeService) {}

  // ===========================================
  // PUBLIC ENDPOINTS (No Auth Required)
  // ===========================================

  /**
   * One-click unsubscribe via token (public endpoint)
   * Used in email footer: "Click here to unsubscribe"
   */
  @Public()
  @RateLimits.PUBLIC_ENDPOINT() // 20 per minute per IP
  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'One-click unsubscribe via token (public)' })
  @ApiResponse({ status: 200, description: 'Successfully unsubscribed' })
  @ApiResponse({ status: 404, description: 'Invalid token' })
  async oneClickUnsubscribe(
    @Body() body: { token: string; reason?: string },
  ): Promise<UnsubscribeResult> {
    // Validate token
    const contact = await this.unsubscribeService.validateUnsubscribeToken(body.token);

    // Unsubscribe
    return this.unsubscribeService.unsubscribe(contact.id, {
      reason: body.reason || 'User requested unsubscribe',
      source: 'one-click',
    });
  }

  /**
   * Get contact preferences via token (public endpoint)
   * Used in preference center: "Manage your preferences"
   */
  @Public()
  @RateLimits.PUBLIC_ENDPOINT() // 20 per minute per IP
  @Get('preferences')
  @ApiOperation({ summary: 'Get contact preferences via token (public)' })
  @ApiResponse({ status: 200, description: 'Preferences retrieved' })
  @ApiResponse({ status: 404, description: 'Invalid token' })
  async getPreferencesPublic(@Query('token') token: string): Promise<PreferencesResult> {
    // Validate token
    const contact = await this.unsubscribeService.validateUnsubscribeToken(token);

    // Get preferences
    return this.unsubscribeService.getPreferences(contact.id);
  }

  /**
   * Update contact preferences via token (public endpoint)
   */
  @Public()
  @Put('preferences')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update contact preferences via token (public)' })
  @ApiResponse({ status: 200, description: 'Preferences updated' })
  @ApiResponse({ status: 404, description: 'Invalid token' })
  async updatePreferencesPublic(
    @Query('token') token: string,
    @Body() preferences: UpdatePreferencesDto,
  ): Promise<PreferenceUpdateResult> {
    // Validate token
    const contact = await this.unsubscribeService.validateUnsubscribeToken(token);

    // Update preferences
    return this.unsubscribeService.updateEmailPreferences(contact.id, preferences);
  }

  /**
   * Resubscribe via token (public endpoint)
   */
  @Public()
  @Post('resubscribe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resubscribe via token (public)' })
  @ApiResponse({ status: 200, description: 'Successfully resubscribed' })
  @ApiResponse({ status: 404, description: 'Invalid token' })
  async resubscribePublic(
    @Body() body: { token: string; channels?: string[] },
  ): Promise<UnsubscribeResult> {
    // Validate token
    const contact = await this.unsubscribeService.validateUnsubscribeToken(body.token);

    // Resubscribe
    return this.unsubscribeService.resubscribe(contact.id, body.channels || ['email']);
  }

  // ===========================================
  // AUTHENTICATED ENDPOINTS
  // ===========================================

  /**
   * Generate unsubscribe token for a contact (admin only)
   */
  @UseGuards(JwtAuthGuard)
  @Post('contacts/:id/token')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate unsubscribe token for contact' })
  @ApiResponse({ status: 200, description: 'Token generated' })
  async generateToken(@Param('id') contactId: string) {
    const token = await this.unsubscribeService.generateUnsubscribeToken(contactId);
    
    // Generate full unsubscribe URL
    // Use FRONTEND_URL (single source of truth for frontend URL)
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const unsubscribeUrl = `${baseUrl}/unsubscribe?token=${token}`;
    
    return {
      success: true,
      token,
      unsubscribeUrl,
    };
  }

  /**
   * Manually unsubscribe a contact (admin only)
   */
  @UseGuards(JwtAuthGuard)
  @Post('contacts/:id/unsubscribe')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Manually unsubscribe a contact' })
  @ApiResponse({ status: 200, description: 'Contact unsubscribed' })
  async unsubscribeContact(
    @Param('id') contactId: string,
    @Body() body: UnsubscribeDto,
  ): Promise<UnsubscribeResult> {
    return this.unsubscribeService.unsubscribe(contactId, {
      ...body,
      source: 'manual',
    });
  }

  /**
   * Unsubscribe from specific channel (admin only)
   */
  @UseGuards(JwtAuthGuard)
  @Post('contacts/:id/unsubscribe-channel')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Unsubscribe contact from specific channel' })
  @ApiResponse({ status: 200, description: 'Contact unsubscribed from channel' })
  async unsubscribeChannel(
    @Param('id') contactId: string,
    @Body() body: UnsubscribeChannelDto,
  ): Promise<UnsubscribeResult> {
    return this.unsubscribeService.unsubscribeChannel(contactId, body.channel, {
      reason: body.reason,
      source: body.source,
    });
  }

  /**
   * Resubscribe a contact (admin only)
   */
  @UseGuards(JwtAuthGuard)
  @Post('contacts/:id/resubscribe')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Resubscribe a contact' })
  @ApiResponse({ status: 200, description: 'Contact resubscribed' })
  async resubscribeContact(
    @Param('id') contactId: string,
    @Body() body: ResubscribeDto,
  ): Promise<UnsubscribeResult> {
    return this.unsubscribeService.resubscribe(contactId, body.channels);
  }

  /**
   * Get contact preferences (admin only)
   */
  @UseGuards(JwtAuthGuard)
  @Get('contacts/:id/preferences')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get contact preferences' })
  @ApiResponse({ status: 200, description: 'Preferences retrieved' })
  async getContactPreferences(@Param('id') contactId: string): Promise<PreferencesResult> {
    return this.unsubscribeService.getPreferences(contactId);
  }

  /**
   * Update contact preferences (admin only)
   */
  @UseGuards(JwtAuthGuard)
  @Put('contacts/:id/preferences')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update contact preferences' })
  @ApiResponse({ status: 200, description: 'Preferences updated' })
  async updateContactPreferences(
    @Param('id') contactId: string,
    @Body() preferences: UpdatePreferencesDto,
  ): Promise<PreferenceUpdateResult> {
    return this.unsubscribeService.updateEmailPreferences(contactId, preferences);
  }
}


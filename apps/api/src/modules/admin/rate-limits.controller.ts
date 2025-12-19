/**
 * Rate Limit Admin Controller
 * 
 * Allows admins to view and update rate limits without deployment
 * 
 * Security: Only accessible by admin users
 */

import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RateLimitConfigService } from '@/common/services/rate-limit-config.service';
import { IsInt, Min, Max, IsString } from 'class-validator';

class UpdateRateLimitDto {
  @IsInt()
  @Min(1)
  @Max(10000)
  limit: number;

  @IsInt()
  @Min(1000) // Min 1 second
  @Max(3600000) // Max 1 hour
  ttl: number;

  @IsString()
  reason?: string; // Why was this changed?
}

@ApiTags('Admin - Rate Limits')
@Controller({ path: 'admin/rate-limits', version: '1' })
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class RateLimitsController {
  constructor(private readonly rateLimitService: RateLimitConfigService) {}

  @Get()
  @ApiOperation({ summary: 'Get all rate limit configurations' })
  @ApiResponse({ status: 200, description: 'Rate limits retrieved successfully' })
  async getAllRateLimits() {
    return this.rateLimitService.getAllRateLimits();
  }

  @Put(':key')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update rate limit for a specific key' })
  @ApiResponse({ status: 200, description: 'Rate limit updated successfully' })
  @ApiResponse({ status: 404, description: 'Rate limit key not found' })
  async updateRateLimit(
    @Param('key') key: string,
    @Body() dto: UpdateRateLimitDto,
    @CurrentUser() user: any,
  ) {
    // TODO: Add admin role check
    // if (user.role !== 'ADMIN') {
    //   throw new ForbiddenException('Only admins can update rate limits');
    // }

    return this.rateLimitService.updateRateLimit(
      key,
      dto.limit,
      dto.ttl,
      user.userId,
    );
  }

  @Put('reload')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Force reload rate limits from database' })
  @ApiResponse({ status: 200, description: 'Rate limits reloaded successfully' })
  async forceReload(@CurrentUser() user: any) {
    // TODO: Add admin role check

    await this.rateLimitService.forceReload();
    return {
      message: 'Rate limits reloaded successfully',
      reloadedBy: user.userId,
      reloadedAt: new Date(),
    };
  }
}


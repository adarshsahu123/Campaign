import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
  Header,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { DuplicateCampaignDto } from './dto/duplicate-campaign.dto';
import { ResendCampaignDto } from './dto/resend-campaign.dto';
import { SendTestEmailDto } from './dto/send-test-email.dto';
import { ValidateEmailDto } from './dto/validate-email.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { DatabaseService } from '@/common/database/database.service';
import { RateLimits } from '@/common/decorators/rate-limit.decorator';

@ApiTags('campaigns')
@Controller('campaigns')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CampaignsController {
  constructor(
    private readonly campaignsService: CampaignsService,
    private readonly db: DatabaseService,
  ) {}

  @Post()
  @RateLimits.CREATE_RESOURCE() // 20 per minute
  @ApiOperation({ summary: 'Create a new campaign' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: CreateCampaignDto,
  ): Promise<any> {
    return this.campaignsService.create(workspaceId, dto, user.userId);
  }

  @Get()
  @ApiOperation({ summary: 'List all campaigns' })
  async findAll(
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('channel') channel?: string,
    @Query('status') status?: string,
  ): Promise<any> {
    return this.campaignsService.findAll(workspaceId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      channel,
      status,
    });
  }

  @Get('stats')
  @Header('Cache-Control', 'private, max-age=10, stale-while-revalidate=30')
  @ApiOperation({ summary: 'Get campaign statistics' })
  async getStats(@Query('workspaceId') workspaceId: string): Promise<any> {
    return this.campaignsService.getStats(workspaceId);
  }

  @Get(':id/analytics')
  @ApiOperation({ summary: 'Get detailed campaign analytics' })
  async getAnalytics(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.getCampaignAnalytics(id, workspaceId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get campaign by ID' })
  async findOne(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    // Reject common route names that might be mistaken for IDs
    if (id === 'analytics' || id === 'stats' || id === 'send') {
      throw new BadRequestException('Invalid campaign ID');
    }
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.findOne(id, workspaceId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update campaign' })
  async update(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: UpdateCampaignDto,
  ): Promise<any> {
    return this.campaignsService.update(id, workspaceId, dto);
  }

  @Post(':id/send')
  @RateLimits.SEND_CAMPAIGN() // 🔥 5 per minute - prevents bulk send abuse
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send campaign' })
  async send(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.campaignsService.send(id, workspaceId);
  }

  @Post(':id/send-test')
  @RateLimits.TEST_EMAIL() // 🔥 5 per minute - prevents SES cost overruns
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ 
    summary: 'Send test email - sends immediately to specified recipients', 
    description: 'Bypasses the queue for instant delivery. Maximum 10 test recipients. Campaign ID can be "test" if sending without a saved campaign. Rate limit: 5 per minute.' 
  })
  async sendTest(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: SendTestEmailDto,
  ): Promise<any> {
    // Allow 'test' as campaign ID for testing without a saved campaign
    if (id !== 'test' && !this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.sendTest(id, workspaceId, dto, user.userId);
  }

  @Post('validate-email')
  @RateLimits.READ_RESOURCE() // 100 per minute - validation is read-only
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ 
    summary: 'Validate email content before sending',
    description: 'Performs comprehensive validation checks: empty content, broken links, spam keywords, unsubscribe link, images, sender info. Returns validation results with errors/warnings.' 
  })
  async validateEmail(
    @Body() dto: ValidateEmailDto,
  ): Promise<any> {
    return this.campaignsService.validateEmail(dto);
  }

  @Post(':id/duplicate')
  @RateLimits.DUPLICATE_RESOURCE() // 10 per minute
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Duplicate campaign - creates a new draft copy' })
  async duplicate(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: DuplicateCampaignDto,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.duplicate(id, workspaceId, user.userId, dto);
  }

  @Post(':id/resend')
  @RateLimits.SEND_CAMPAIGN() // 🔥 5 per minute - prevents bulk resend abuse
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend campaign to filtered audience' })
  async resend(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: ResendCampaignDto,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.resend(id, workspaceId, dto);
  }

  @Post('fix-stuck')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Fix stuck campaigns (SENDING status but all messages complete)' })
  async fixStuckCampaigns(
    @Query('workspaceId') workspaceId?: string,
  ): Promise<any> {
    return this.campaignsService.fixStuckCampaigns(workspaceId);
  }

  @Get(':id/recipients')
  @ApiOperation({ summary: 'Get campaign recipients with delivery status' })
  async getRecipients(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.getRecipients(id, workspaceId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
    });
  }

  @Get(':id/preview')
  @ApiOperation({ summary: 'Get campaign content preview' })
  async getPreview(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.getPreview(id, workspaceId);
  }

  @Get(':id/export')
  @ApiOperation({ summary: 'Export campaign report' })
  async exportReport(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Query('format') format?: string,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.exportReport(id, workspaceId, format || 'csv');
  }

  @Post(':id/pause')
  @RateLimits.UPDATE_RESOURCE() // 20 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Pause a sending campaign' })
  async pause(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.pause(id, workspaceId);
  }

  @Post(':id/resume')
  @RateLimits.UPDATE_RESOURCE() // 20 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resume a paused campaign' })
  async resume(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.resume(id, workspaceId);
  }

  @Post(':id/cancel')
  @RateLimits.UPDATE_RESOURCE() // 20 per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a campaign (stop sending completely)' })
  async cancel(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    if (!this.db.isValidCuid(id)) {
      throw new BadRequestException('Invalid campaign ID');
    }
    return this.campaignsService.cancel(id, workspaceId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete campaign' })
  async delete(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.campaignsService.delete(id, workspaceId);
  }
}

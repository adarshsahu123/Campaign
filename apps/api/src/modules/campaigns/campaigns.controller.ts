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
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { DatabaseService } from '@/common/database/database.service';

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
    if (!this.db.isValidObjectId(id)) {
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
    if (!this.db.isValidObjectId(id)) {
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
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send campaign' })
  async send(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.campaignsService.send(id, workspaceId);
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

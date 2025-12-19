import { Controller, Get, Post, Body, Query, UseGuards, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { MetaTemplateService } from '../messaging/providers/whatsapp/meta-template.service';
import { DatabaseService } from '@/common/database/database.service';
import { WATemplateStatus } from '@viziqo/database';

@ApiTags('wa-templates')
@Controller('wa-templates')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class WATemplatesController {
  private readonly logger = new Logger(WATemplatesController.name);

  constructor(
    private readonly metaTemplateService: MetaTemplateService,
    private readonly db: DatabaseService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all WhatsApp templates' })
  @ApiQuery({ name: 'workspaceId', required: true })
  @ApiQuery({ name: 'status', required: false, enum: ['APPROVED', 'PENDING', 'REJECTED'] })
  async listTemplates(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Query('status') status?: 'APPROVED' | 'PENDING' | 'REJECTED',
  ) {
    const where: any = { workspaceId };
    
    if (status) {
      let templateStatus: WATemplateStatus;
      switch (status) {
        case 'APPROVED':
          templateStatus = WATemplateStatus.APPROVED;
          break;
        case 'PENDING':
          templateStatus = WATemplateStatus.PENDING;
          break;
        case 'REJECTED':
          templateStatus = WATemplateStatus.REJECTED;
          break;
      }
      where.status = templateStatus;
    }

    const templates = await this.db.waTemplate.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: templates,
      count: templates.length,
    };
  }

  @Post('sync')
  @ApiOperation({ summary: 'Sync templates from Meta WhatsApp Business API' })
  @ApiQuery({ name: 'workspaceId', required: true })
  @ApiQuery({ name: 'status', required: false, enum: ['APPROVED', 'PENDING', 'REJECTED'], description: 'Filter by status' })
  async syncTemplates(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Query('status') status?: 'APPROVED' | 'PENDING' | 'REJECTED',
  ) {
    this.logger.log(`Syncing WhatsApp templates for workspace ${workspaceId}`);
    
    const result = await this.metaTemplateService.syncTemplates(workspaceId, status);
    
    return {
      success: true,
      ...result,
      message: `Synced ${result.synced} templates (${result.created} created, ${result.updated} updated)`,
    };
  }

  @Post('submit')
  @ApiOperation({ summary: 'Submit a new template to Meta for approval' })
  @ApiQuery({ name: 'workspaceId', required: true })
  async submitTemplate(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() templateData: {
      name: string;
      language: string;
      category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
      components: Array<{
        type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS';
        format?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
        text?: string;
        example?: {
          header_text?: string[];
          body_text?: string[][];
        };
        buttons?: Array<{
          type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';
          text: string;
          url?: string;
          phone_number?: string;
        }>;
      }>;
    },
  ) {
    this.logger.log(`Submitting WhatsApp template for workspace ${workspaceId}`);
    
    const result = await this.metaTemplateService.submitTemplate(workspaceId, templateData);
    
    if (result.success) {
      return {
        success: true,
        templateId: result.templateId,
        message: 'Template submitted successfully. It will be reviewed by Meta.',
      };
    } else {
      return {
        success: false,
        error: result.error,
      };
    }
  }
}


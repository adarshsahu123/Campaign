import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AutomationService } from './automation.service';
import { AutomationExecutionService } from './automation-execution.service';
import { AutomationTriggerService } from './automation-trigger.service';
import { AutomationTemplatesService } from './services/automation-templates.service';
import { CreateAutomationDto } from './dto/create-automation.dto';
import { UpdateAutomationDto } from './dto/update-automation.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { AutomationStatus } from '@viziqo/database';
import { DatabaseService } from '@/common/database/database.service';

@ApiTags('automation')
@Controller('automations')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AutomationController {
  constructor(
    private readonly automationService: AutomationService,
    private readonly executionService: AutomationExecutionService,
    private readonly triggerService: AutomationTriggerService,
    private readonly templatesService: AutomationTemplatesService,
    private readonly db: DatabaseService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new automation' })
  @ApiResponse({ status: 201, description: 'Automation created successfully' })
  async create(
    @Body() dto: CreateAutomationDto,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId query parameter is required');
    }
    return this.automationService.create(workspaceId, dto, user.userId);
  }

  @Get()
  @ApiOperation({ summary: 'Get all automations for a workspace' })
  @ApiResponse({ status: 200, description: 'List of automations' })
  async findAll(@Query('workspaceId') workspaceId: string) {
    return this.automationService.findAll(workspaceId);
  }

  @Get('templates')
  @ApiOperation({ summary: 'Get pre-built automation templates' })
  @ApiResponse({ status: 200, description: 'List of automation templates' })
  async getTemplates(@Query('category') category?: string) {
    if (category) {
      return this.templatesService.getTemplatesByCategory(category);
    }
    return this.templatesService.getTemplates();
  }

  @Get('templates/:id')
  @ApiOperation({ summary: 'Get automation template by ID' })
  @ApiResponse({ status: 200, description: 'Template details' })
  async getTemplate(@Param('id') id: string) {
    const template = this.templatesService.getTemplateById(id);
    if (!template) {
      throw new NotFoundException('Template not found');
    }
    return template;
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get automation by ID' })
  @ApiResponse({ status: 200, description: 'Automation details' })
  @ApiResponse({ status: 404, description: 'Automation not found' })
  async findOne(@Param('id') id: string, @Query('workspaceId') workspaceId: string) {
    return this.automationService.findOne(id, workspaceId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update automation' })
  @ApiResponse({ status: 200, description: 'Automation updated successfully' })
  async update(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: UpdateAutomationDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.automationService.update(id, workspaceId, dto, user.userId);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update automation status' })
  @ApiResponse({ status: 200, description: 'Status updated successfully' })
  async updateStatus(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() body: { status: AutomationStatus },
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.automationService.updateStatus(id, workspaceId, body.status, user.userId);
  }

  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Duplicate an automation' })
  @ApiResponse({ status: 201, description: 'Automation duplicated successfully' })
  async duplicate(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.automationService.duplicate(id, workspaceId, user.userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete automation' })
  @ApiResponse({ status: 200, description: 'Automation deleted successfully' })
  async delete(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.automationService.delete(id, workspaceId, user.userId);
  }

  @Post(':id/trigger')
  @ApiOperation({ summary: 'Manually trigger an automation' })
  @ApiResponse({ status: 200, description: 'Automation triggered successfully' })
  async trigger(
    @Param('id') id: string,
    @Body() body: { contactId: string; context?: Record<string, any> },
  ) {
    return this.triggerService.triggerManually(id, body.contactId, body.context);
  }

  @Get(':id/analytics')
  @ApiOperation({ summary: 'Get automation analytics and performance metrics' })
  @ApiResponse({ status: 200, description: 'Automation analytics' })
  async getAnalytics(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ) {
    const automation = await this.automationService.findOne(id, workspaceId);
    
    // Get run statistics from actual run counts (more accurate than denormalized fields)
    const runs = await this.executionService.getRunStats(id);
    
    return {
      automation: {
        id: automation.id,
        name: automation.name,
        status: automation.status,
        // Use actual run counts instead of denormalized fields
        totalRuns: runs.total,
        activeRuns: runs.running + runs.waiting,
        completedRuns: runs.completed,
      },
      runs,
    };
  }

  @Get(':id/runs')
  @ApiOperation({ summary: 'Get automation run history' })
  @ApiResponse({ status: 200, description: 'List of automation runs' })
  async getRuns(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    await this.automationService.findOne(id, workspaceId);
    return this.executionService.getRuns(id, {
      limit: limit ? parseInt(limit, 10) : 50,
      offset: offset ? parseInt(offset, 10) : 0,
    });
  }

  @Post('webhook/:automationId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger automation via webhook' })
  @ApiResponse({ status: 200, description: 'Automation triggered successfully' })
  @ApiResponse({ status: 404, description: 'Automation not found' })
  async triggerWebhook(
    @Param('automationId') automationId: string,
    @Body() body: { contactId?: string; contactEmail?: string; data?: Record<string, any> },
  ) {
    // Find automation with workspace (workspaceId not required for webhook triggers)
    const automation = await this.db.automation.findUnique({
      where: { id: automationId },
      select: {
        id: true,
        workspaceId: true,
        triggerType: true,
        status: true,
      },
    });
    
    if (!automation) {
      throw new NotFoundException('Automation not found');
    }
    
    if (automation.triggerType !== 'WEBHOOK') {
      throw new BadRequestException('Automation is not a webhook trigger');
    }

    if (automation.status !== 'ACTIVE') {
      throw new BadRequestException('Automation is not active');
    }

    // Find or create contact if contactEmail provided
    let contactId = body.contactId;
    if (!contactId && body.contactEmail) {
      // Try to find contact by email in the automation's workspace
      const contact = await this.db.contact.findFirst({
        where: { 
          email: body.contactEmail,
          workspaceId: automation.workspaceId,
        },
        select: { id: true },
      });
      
      if (contact) {
        contactId = contact.id;
      } else {
        // Create new contact if not found
        const newContact = await this.db.contact.create({
          data: {
            workspaceId: automation.workspaceId,
            email: body.contactEmail,
            status: 'SUBSCRIBED',
          },
          select: { id: true },
        });
        contactId = newContact.id;
      }
    }

    if (!contactId) {
      throw new BadRequestException('contactId or contactEmail is required');
    }

    return this.triggerService.triggerManually(automationId, contactId, {
      event: 'webhook',
      webhookData: body.data || {},
    });
  }
}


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
  Res,
  Header,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { BulkImportContactsDto } from './dto/bulk-import-contacts.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { RateLimits } from '@/common/decorators/rate-limit.decorator';
import { DatabaseService } from '@/common/database/database.service';
import * as XLSX from 'xlsx';
import * as Papa from 'papaparse';

@ApiTags('contacts')
@Controller('contacts')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ContactsController {
  constructor(
    private readonly contactsService: ContactsService,
    private readonly db: DatabaseService,
  ) {}

  /**
   * Validate that user has access to the workspace
   * User must be either:
   * 1. Primary member (user.workspaceId === workspaceId)
   * 2. Guest member (WorkspaceMember record exists)
   */
  private async validateWorkspaceAccess(userId: string, workspaceId: string): Promise<void> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // Get user's primary workspace and guest memberships
    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: {
        workspaceId: true,
        workspaceMembers: {
          where: { workspaceId },
          select: { id: true },
        },
      },
    });

    if (!user) {
      throw new ForbiddenException('User not found');
    }

    // Check if user is primary member or guest member
    const isPrimaryMember = user.workspaceId === workspaceId;
    const isGuestMember = user.workspaceMembers.length > 0;

    // Debug logging to understand the mismatch
    if (process.env.NODE_ENV === 'development' && !isPrimaryMember && !isGuestMember) {
      console.log('[Workspace Access] Validation failed:', {
        userId,
        requestedWorkspaceId: workspaceId,
        userPrimaryWorkspaceId: user.workspaceId,
        isPrimaryMember,
        isGuestMember,
        workspaceMembersCount: user.workspaceMembers.length,
      });
    }

    if (!isPrimaryMember && !isGuestMember) {
      throw new ForbiddenException(
        `You do not have access to this workspace. Your workspace: ${user.workspaceId}, Requested: ${workspaceId}`
      );
    }
  }

  @Post()
  @RateLimits.CREATE_RESOURCE() // 20 per minute
  @ApiOperation({ summary: 'Create a new contact' })
  @ApiResponse({ status: 201, description: 'Contact created successfully' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: CreateContactDto,
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.create(workspaceId, dto);
  }

  @Post('bulk-import')
  @RateLimits.CREATE_RESOURCE() // 20 per minute
  @ApiOperation({ 
    summary: 'Bulk import contacts from CSV/Excel',
    description: 'Import multiple contacts at once. Supports duplicate detection and optional update of existing contacts.'
  })
  @ApiResponse({ status: 200, description: 'Bulk import completed' })
  async bulkImport(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: BulkImportContactsDto,
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.bulkImport(workspaceId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all contacts' })
  async findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('tags') tags?: string,
    @Query('status') status?: string,
  ): Promise<any> {
    // Validate workspace access
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    
    const tagArray = tags ? tags.split(',') : undefined;
    return this.contactsService.findAll(workspaceId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
      tags: tagArray,
      status,
    });
  }

  @Get('stats')
  @Header('Cache-Control', 'private, max-age=10, stale-while-revalidate=30')
  @ApiOperation({ summary: 'Get contact statistics' })
  async getStats(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.getStats(workspaceId);
  }

  @Get('tags')
  @ApiOperation({ summary: 'Get all tags used in workspace' })
  async getAllTags(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<string[]> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.getAllTags(workspaceId);
  }

  @Get('export')
  @ApiOperation({ summary: 'Export contacts to CSV or Excel' })
  async export(
    @CurrentUser() user: CurrentUserPayload,
    @Res() res: Response,
    @Query('workspaceId') workspaceId: string,
    @Query('format') format: 'csv' | 'xlsx' = 'csv',
    @Query('search') search?: string,
    @Query('tags') tags?: string,
    @Query('status') status?: string,
    @Query('fields') fields?: string,
  ): Promise<void> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    const tagArray = tags ? tags.split(',') : undefined;
    const fieldArray = fields ? fields.split(',') : undefined;

    const { data, headers } = await this.contactsService.exportContacts(workspaceId, {
      format,
      search,
      tags: tagArray,
      status,
      fields: fieldArray,
    });

    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `contacts-export-${timestamp}`;

    if (format === 'xlsx') {
      // Create Excel file
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Contacts');
      
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);
      res.send(buffer);
    } else {
      // Create CSV file
      const csv = Papa.unparse(data, {
        header: true,
        columns: headers,
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
      res.send(csv);
    }
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get contact by ID' })
  async findOne(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.findOne(id, workspaceId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update contact' })
  async update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: UpdateContactDto,
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.update(id, workspaceId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete contact' })
  async delete(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.delete(id, workspaceId);
  }

  @Post('bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete multiple contacts' })
  async bulkDelete(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() body: { ids: string[] },
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.bulkDelete(body.ids, workspaceId);
  }

  @Post(':id/tags')
  @ApiOperation({ summary: 'Add tags to contact' })
  async addTags(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() body: { tags: string[] },
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.addTags(id, workspaceId, body.tags);
  }

  @Delete(':id/tags')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove tags from contact' })
  async removeTags(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() body: { tags: string[] },
  ): Promise<any> {
    await this.validateWorkspaceAccess(user.userId, workspaceId);
    return this.contactsService.removeTags(id, workspaceId, body.tags);
  }
}

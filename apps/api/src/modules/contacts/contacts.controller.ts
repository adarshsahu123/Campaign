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
import * as XLSX from 'xlsx';
import * as Papa from 'papaparse';

@ApiTags('contacts')
@Controller('contacts')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Post()
  @RateLimits.CREATE_RESOURCE() // 20 per minute
  @ApiOperation({ summary: 'Create a new contact' })
  @ApiResponse({ status: 201, description: 'Contact created successfully' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: CreateContactDto,
  ): Promise<any> {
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
    return this.contactsService.bulkImport(workspaceId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all contacts' })
  async findAll(
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('tags') tags?: string,
    @Query('status') status?: string,
  ): Promise<any> {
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
  async getStats(@Query('workspaceId') workspaceId: string): Promise<any> {
    return this.contactsService.getStats(workspaceId);
  }

  @Get('tags')
  @ApiOperation({ summary: 'Get all tags used in workspace' })
  async getAllTags(@Query('workspaceId') workspaceId: string): Promise<string[]> {
    return this.contactsService.getAllTags(workspaceId);
  }

  @Get('export')
  @ApiOperation({ summary: 'Export contacts to CSV or Excel' })
  async export(
    @Res() res: Response,
    @Query('workspaceId') workspaceId: string,
    @Query('format') format: 'csv' | 'xlsx' = 'csv',
    @Query('search') search?: string,
    @Query('tags') tags?: string,
    @Query('status') status?: string,
    @Query('fields') fields?: string,
  ): Promise<void> {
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
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.contactsService.findOne(id, workspaceId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update contact' })
  async update(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: UpdateContactDto,
  ): Promise<any> {
    return this.contactsService.update(id, workspaceId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete contact' })
  async delete(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.contactsService.delete(id, workspaceId);
  }

  @Post('bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete multiple contacts' })
  async bulkDelete(
    @Query('workspaceId') workspaceId: string,
    @Body() body: { ids: string[] },
  ): Promise<any> {
    return this.contactsService.bulkDelete(body.ids, workspaceId);
  }

  @Post(':id/tags')
  @ApiOperation({ summary: 'Add tags to contact' })
  async addTags(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() body: { tags: string[] },
  ): Promise<any> {
    return this.contactsService.addTags(id, workspaceId, body.tags);
  }

  @Delete(':id/tags')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove tags from contact' })
  async removeTags(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() body: { tags: string[] },
  ): Promise<any> {
    return this.contactsService.removeTags(id, workspaceId, body.tags);
  }
}

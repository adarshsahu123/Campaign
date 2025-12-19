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
  Req,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { FormsService } from './forms.service';
import { CreateFormDto } from './dto/create-form.dto';
import { UpdateFormDto } from './dto/update-form.dto';
import { SubmitFormDto } from './dto/submit-form.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { RateLimits } from '@/common/decorators/rate-limit.decorator';

@ApiTags('forms')
@Controller('forms')
export class FormsController {
  constructor(private readonly formsService: FormsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @RateLimits.CREATE_RESOURCE()
  @ApiOperation({ summary: 'Create a new form' })
  @ApiResponse({ status: 201, description: 'Form created successfully' })
  async create(
    @Query('workspaceId') workspaceId: string,
    @Body() dto: CreateFormDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId query parameter is required');
    }
    return this.formsService.create(workspaceId, dto, user.userId);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all forms for a workspace' })
  @ApiResponse({ status: 200, description: 'List of forms' })
  async findAll(@Query('workspaceId') workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId query parameter is required');
    }
    return this.formsService.findAll(workspaceId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get form by ID' })
  @ApiResponse({ status: 200, description: 'Form details' })
  @ApiResponse({ status: 404, description: 'Form not found' })
  async findOne(@Param('id') id: string, @Query('workspaceId') workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId query parameter is required');
    }
    return this.formsService.findOne(id, workspaceId);
  }

  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get published form by slug (public endpoint)' })
  @ApiResponse({ status: 200, description: 'Form details' })
  @ApiResponse({ status: 404, description: 'Form not found' })
  async findBySlug(
    @Param('slug') slug: string,
    @Query('workspaceId') workspaceId?: string,
    @Req() req?: any,
  ) {
    const ip = req?.headers?.['x-forwarded-for']?.split(',')[0] || req?.ip || 'unknown';
    const userAgent = req?.headers?.['user-agent'] || '';
    return this.formsService.findBySlug(slug, workspaceId, ip, userAgent);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update form' })
  @ApiResponse({ status: 200, description: 'Form updated successfully' })
  async update(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: UpdateFormDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId query parameter is required');
    }
    return this.formsService.update(id, workspaceId, dto, user.userId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete form' })
  @ApiResponse({ status: 200, description: 'Form deleted successfully' })
  async delete(@Param('id') id: string, @Query('workspaceId') workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId query parameter is required');
    }
    return this.formsService.delete(id, workspaceId);
  }

  @Post(':id/submit')
  @RateLimits.SUBMIT_FORM() // Higher rate limit for form submissions
  @ApiOperation({ summary: 'Submit a form (public endpoint)' })
  @ApiResponse({ status: 200, description: 'Form submitted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid submission data' })
  async submit(
    @Param('id') id: string,
    @Body() dto: SubmitFormDto,
    @Req() req: any,
  ) {
    const metadata = {
      ipAddress: req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
      referrer: req.headers['referer'] || req.headers['referrer'],
    };

    return this.formsService.submitForm(id, dto.data, metadata);
  }

  @Get(':id/submissions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get form submissions' })
  @ApiResponse({ status: 200, description: 'List of submissions' })
  async getSubmissions(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId query parameter is required');
    }
    return this.formsService.getSubmissions(
      id,
      workspaceId,
      limit ? parseInt(limit, 10) : 50,
      offset ? parseInt(offset, 10) : 0,
    );
  }

  @Post('submissions/:submissionId/create-contact')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a contact from a form submission' })
  @ApiResponse({ status: 201, description: 'Contact created successfully' })
  @ApiResponse({ status: 400, description: 'Submission already has a contact or missing required data' })
  async createContactFromSubmission(
    @Param('submissionId') submissionId: string,
    @Query('workspaceId') workspaceId: string,
  ) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId query parameter is required');
    }
    return this.formsService.createContactFromSubmission(submissionId, workspaceId);
  }
}


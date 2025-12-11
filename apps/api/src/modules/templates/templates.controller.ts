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
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { TemplatesService } from './templates.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { RateLimits } from '@/common/decorators/rate-limit.decorator';

@ApiTags('templates')
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Post()
  @RateLimits.CREATE_RESOURCE() // 20 per minute
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new template' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: CreateTemplateDto,
  ): Promise<any> {
    return this.templatesService.create(workspaceId, dto, user.userId);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all templates' })
  async findAll(
    @Query('workspaceId') workspaceId: string,
    @Query('channel') channel?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
  ): Promise<any> {
    return this.templatesService.findAll(workspaceId, {
      channel,
      category,
      search,
    });
  }

  @Get('system/all')
  @ApiOperation({ summary: 'Get system (pre-built) templates' })
  async getSystemTemplates(
    @Query('category') category?: string,
    @Query('search') search?: string,
  ): Promise<any> {
    return this.templatesService.getSystemTemplates({
      category,
      search,
    });
  }

  @Get('system/categories')
  @ApiOperation({ summary: 'Get all template categories' })
  async getCategories(): Promise<any> {
    return this.templatesService.getCategories();
  }

  @Get('system/by-name/:name')
  @ApiOperation({ summary: 'Get system template by name' })
  async getSystemTemplateByName(
    @Param('name') name: string,
  ): Promise<any> {
    return this.templatesService.getSystemTemplateByName(name);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get template by ID' })
  async findOne(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.templatesService.findOne(id, workspaceId);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update template' })
  async update(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: UpdateTemplateDto,
  ): Promise<any> {
    return this.templatesService.update(id, workspaceId, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete template' })
  async delete(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.templatesService.delete(id, workspaceId);
  }
}


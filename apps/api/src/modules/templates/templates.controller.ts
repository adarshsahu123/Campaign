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

@ApiTags('templates')
@Controller('templates')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new template' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: CreateTemplateDto,
  ): Promise<any> {
    return this.templatesService.create(workspaceId, dto, user.userId);
  }

  @Get()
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

  @Get(':id')
  @ApiOperation({ summary: 'Get template by ID' })
  async findOne(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.templatesService.findOne(id, workspaceId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update template' })
  async update(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: UpdateTemplateDto,
  ): Promise<any> {
    return this.templatesService.update(id, workspaceId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete template' })
  async delete(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.templatesService.delete(id, workspaceId);
  }
}


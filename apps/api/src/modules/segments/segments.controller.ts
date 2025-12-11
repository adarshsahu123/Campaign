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
import { SegmentsService } from './segments.service';
import { CreateSegmentDto } from './dto/create-segment.dto';
import { UpdateSegmentDto } from './dto/update-segment.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { RateLimits } from '@/common/decorators/rate-limit.decorator';

@ApiTags('segments')
@Controller('segments')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SegmentsController {
  constructor(private readonly segmentsService: SegmentsService) {}

  @Post()
  @RateLimits.CREATE_RESOURCE() // 20 per minute
  @ApiOperation({ summary: 'Create a new segment' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: CreateSegmentDto,
  ): Promise<any> {
    return this.segmentsService.create(workspaceId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all segments' })
  async findAll(
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
  ): Promise<any> {
    return this.segmentsService.findAll(
      workspaceId,
      page ? Number(page) : 1,
      limit ? Number(limit) : 25,
      search,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get segment by ID' })
  async findOne(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.segmentsService.findOne(id, workspaceId);
  }

  @Get(':id/count')
  @ApiOperation({ summary: 'Get segment contact count' })
  async getCount(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<{ count: number }> {
    const count = await this.segmentsService.getSegmentCount(id, workspaceId);
    return { count };
  }

  @Get(':id/preview')
  @ApiOperation({ summary: 'Preview segment contacts' })
  async preview(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Query('limit') limit?: number,
  ): Promise<any> {
    return this.segmentsService.preview(id, workspaceId, limit ? Number(limit) : 10);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update segment' })
  async update(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() dto: UpdateSegmentDto,
  ): Promise<any> {
    return this.segmentsService.update(id, workspaceId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete segment' })
  async delete(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.segmentsService.delete(id, workspaceId);
  }
}


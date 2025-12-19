import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { ScheduledReportsService } from './scheduled-reports.service';
import { CreateScheduledReportDto } from './dto/create-scheduled-report.dto';

@ApiTags('analytics')
@Controller('analytics/scheduled-reports')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ScheduledReportsController {
  constructor(private readonly scheduledReportsService: ScheduledReportsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a scheduled report' })
  async createScheduledReport(
    @Body() dto: CreateScheduledReportDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.scheduledReportsService.createScheduledReport(dto, user.userId);
  }

  @Get()
  @ApiOperation({ summary: 'Get all scheduled reports for a workspace' })
  @ApiQuery({ name: 'workspaceId', required: true, description: 'Workspace ID' })
  async getScheduledReports(
    @Query('workspaceId') workspaceId: string,
  ) {
    return this.scheduledReportsService.getScheduledReports(workspaceId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a scheduled report' })
  @ApiQuery({ name: 'workspaceId', required: true, description: 'Workspace ID' })
  async deleteScheduledReport(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ) {
    return this.scheduledReportsService.deleteScheduledReport(id, workspaceId);
  }
}


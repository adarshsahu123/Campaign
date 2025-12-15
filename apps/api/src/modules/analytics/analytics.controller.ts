import { Controller, Get, Query, UseGuards, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@Controller('analytics')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('workspace')
  @ApiOperation({ summary: 'Get comprehensive workspace analytics' })
  @ApiQuery({ name: 'workspaceId', required: true, description: 'Workspace ID' })
  @ApiQuery({ name: 'startDate', required: false, description: 'Start date (ISO string)' })
  @ApiQuery({ name: 'endDate', required: false, description: 'End date (ISO string)' })
  async getWorkspaceAnalytics(
    @Query('workspaceId') workspaceId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @CurrentUser() user?: CurrentUserPayload,
  ) {
    const timeRange = startDate && endDate
      ? {
          startDate: new Date(startDate),
          endDate: new Date(endDate),
        }
      : undefined;

    return this.analyticsService.getWorkspaceAnalytics(workspaceId, timeRange);
  }

  @Get('time-series')
  @ApiOperation({ summary: 'Get time-series analytics' })
  @ApiQuery({ name: 'workspaceId', required: true, description: 'Workspace ID' })
  @ApiQuery({ name: 'granularity', required: false, enum: ['hourly', 'daily', 'weekly'], description: 'Time granularity' })
  @ApiQuery({ name: 'days', required: false, description: 'Number of days to analyze (default: 30)' })
  async getTimeSeriesAnalytics(
    @Query('workspaceId') workspaceId: string,
    @Query('granularity') granularity: 'hourly' | 'daily' | 'weekly' = 'daily',
    @Query('days') days: string = '30',
  ) {
    return this.analyticsService.getTimeSeriesAnalytics(
      workspaceId,
      granularity,
      parseInt(days, 10),
    );
  }

  @Get('contacts/engagement')
  @ApiOperation({ summary: 'Get contact engagement analytics' })
  @ApiQuery({ name: 'workspaceId', required: true, description: 'Workspace ID' })
  async getContactEngagementAnalytics(
    @Query('workspaceId') workspaceId: string,
  ) {
    return this.analyticsService.getContactEngagementAnalytics(workspaceId);
  }

  @Get('export')
  @ApiOperation({ summary: 'Export analytics report' })
  @ApiQuery({ name: 'workspaceId', required: true, description: 'Workspace ID' })
  @ApiQuery({ name: 'format', required: false, enum: ['csv', 'json', 'pdf'], description: 'Export format' })
  @ApiQuery({ name: 'startDate', required: false, description: 'Start date (ISO string)' })
  @ApiQuery({ name: 'endDate', required: false, description: 'End date (ISO string)' })
  async exportAnalytics(
    @Query('workspaceId') workspaceId: string,
    @Query('format') format: 'csv' | 'json' | 'pdf' = 'csv',
    @Res() res: Response,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const timeRange = startDate && endDate
      ? {
          startDate: new Date(startDate),
          endDate: new Date(endDate),
        }
      : undefined;

    const report = await this.analyticsService.exportReport(workspaceId, format, timeRange);

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="analytics-report-${new Date().toISOString().split('T')[0]}.json"`);
      res.json(report);
    } else if (format === 'pdf') {
      // PDF export - returns HTML that can be converted to PDF on client or via service
      res.setHeader('Content-Type', 'text/html');
      res.setHeader('Content-Disposition', `attachment; filename="analytics-report-${new Date().toISOString().split('T')[0]}.html"`);
      res.send(report);
    } else {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="analytics-report-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(report);
    }
  }
}


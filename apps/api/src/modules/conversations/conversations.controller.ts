import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ConversationsService } from './conversations.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { ConversationStatus } from '@viziqo/database';

@ApiTags('conversations')
@Controller('conversations')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  @ApiOperation({ summary: 'List all conversations' })
  async findAll(
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: ConversationStatus,
    @Query('channel') channel?: string,
    @Query('search') search?: string,
  ): Promise<any> {
    return this.conversationsService.findAll(workspaceId, {
      page: page ? parseInt(page) : undefined,
      limit: limit ? parseInt(limit) : undefined,
      status,
      channel,
      search,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single conversation with messages' })
  async findOne(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    return this.conversationsService.findOne(id, workspaceId);
  }

  @Post(':id/reply')
  @ApiOperation({ summary: 'Send a reply message' })
  async sendReply(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() body: { content: string; mediaUrl?: string },
  ): Promise<any> {
    return this.conversationsService.sendReply(
      id,
      workspaceId,
      user.userId,
      body.content,
      body.mediaUrl,
    );
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update conversation status' })
  async updateStatus(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
    @Body() body: { status: ConversationStatus },
  ): Promise<any> {
    return this.conversationsService.updateStatus(id, workspaceId, body.status);
  }
}


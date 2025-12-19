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
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { WorkspaceMembersService, CreateWorkspaceMemberDto, UpdateWorkspaceMemberDto, TransferOwnershipDto, AcceptInvitationDto } from './workspace-members.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RBACGuard } from '@/common/guards/rbac.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/public.decorator';
import { UserRole } from '@viziqo/database';

@ApiTags('workspace-members')
@Controller('workspaces/:workspaceId/members')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class WorkspaceMembersController {
  constructor(private readonly workspaceMembersService: WorkspaceMembersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all workspace members' })
  @ApiResponse({ status: 200, description: 'List of workspace members' })
  async findAll(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.workspaceMembersService.findAll(workspaceId, user.tenantId);
  }

  @Post()
  @UseGuards(RBACGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Add a member to workspace' })
  @ApiResponse({ status: 201, description: 'Member added successfully' })
  async create(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateWorkspaceMemberDto,
  ) {
    return this.workspaceMembersService.create(workspaceId, user.tenantId, user.userId, dto);
  }

  @Put(':memberId')
  @UseGuards(RBACGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Update workspace member' })
  @ApiResponse({ status: 200, description: 'Member updated successfully' })
  async update(
    @Param('workspaceId') workspaceId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateWorkspaceMemberDto,
  ) {
    return this.workspaceMembersService.update(workspaceId, user.tenantId, memberId, user.userId, dto);
  }

  @Delete(':memberId')
  @UseGuards(RBACGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Remove member from workspace' })
  @ApiResponse({ status: 200, description: 'Member removed successfully' })
  async remove(
    @Param('workspaceId') workspaceId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.workspaceMembersService.remove(workspaceId, user.tenantId, memberId, user.userId);
  }

  @Post('transfer-ownership')
  @UseGuards(RBACGuard)
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Transfer workspace ownership to another member' })
  @ApiResponse({ status: 200, description: 'Ownership transferred successfully' })
  async transferOwnership(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: TransferOwnershipDto,
  ) {
    return this.workspaceMembersService.transferOwnership(workspaceId, user.tenantId, user.userId, dto);
  }
}

@ApiTags('workspaces')
@Controller('workspaces')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class WorkspacesController {
  constructor(private readonly workspaceMembersService: WorkspaceMembersService) {}

  @Get('list')
  @ApiOperation({ summary: 'Get all workspaces for current user' })
  @ApiResponse({ status: 200, description: 'List of workspaces' })
  async getUserWorkspaces(@CurrentUser() user: CurrentUserPayload) {
    return this.workspaceMembersService.getUserWorkspaces(user.userId, user.tenantId);
  }

  @Post('switch')
  @ApiOperation({ summary: 'Switch to a different workspace' })
  @ApiResponse({ status: 200, description: 'Workspace switched successfully' })
  async switchWorkspace(
    @CurrentUser() user: CurrentUserPayload,
    @Body() body: { workspaceId: string },
  ) {
    return this.workspaceMembersService.switchWorkspace(user.userId, user.tenantId, body.workspaceId);
  }

  @Post('create')
  @ApiOperation({ summary: 'Create a new workspace for the current user' })
  @ApiResponse({ status: 201, description: 'Workspace created successfully' })
  async createOwnWorkspace(
    @CurrentUser() user: CurrentUserPayload,
    @Body() body: { name: string; companyName?: string },
  ) {
    return this.workspaceMembersService.createOwnWorkspace(user.userId, user.tenantId, body);
  }
}

@ApiTags('workspace-invitations')
@Controller('workspaces/invitations')
export class WorkspaceInvitationsController {
  constructor(private readonly workspaceMembersService: WorkspaceMembersService) {}

  @Get('validate')
  @Public()
  @ApiOperation({ summary: 'Validate invitation token and check if user exists (public)' })
  @ApiResponse({ status: 200, description: 'Invitation validation result' })
  @ApiResponse({ status: 400, description: 'Invalid or expired invitation token' })
  async validateInvitation(@Query('token') token: string) {
    return this.workspaceMembersService.validateInvitationToken(token);
  }

  @Post('accept')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Accept workspace invitation (for existing logged-in users)' })
  @ApiResponse({ status: 200, description: 'Invitation accepted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or expired invitation token' })
  async acceptInvitation(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.workspaceMembersService.acceptInvitation(user.tenantId, user.userId, dto);
  }
}

@ApiTags('workspace-members')
@Controller('workspaces/:workspaceId/invitations')
@UseGuards(JwtAuthGuard, RBACGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
@ApiBearerAuth()
export class WorkspaceInvitationsManagementController {
  constructor(private readonly workspaceMembersService: WorkspaceMembersService) {}

  @Post(':invitationId/resend')
  @ApiOperation({ summary: 'Resend workspace invitation' })
  @ApiResponse({ status: 200, description: 'Invitation resent successfully' })
  @ApiResponse({ status: 404, description: 'Invitation not found' })
  async resendInvitation(
    @Param('workspaceId') workspaceId: string,
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.workspaceMembersService.resendInvitation(workspaceId, user.tenantId, invitationId, user.userId);
  }
}


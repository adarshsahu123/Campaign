import { Module } from '@nestjs/common';
import { WorkspaceMembersController, WorkspaceInvitationsController, WorkspaceInvitationsManagementController, WorkspacesController } from './workspace-members.controller';
import { WorkspaceMembersService } from './workspace-members.service';
import { DatabaseModule } from '@/common/database/database.module';
import { LoggerModule } from '@/common/logger/logger.module';
import { RBACGuard } from '@/common/guards/rbac.guard';
import { MessagingModule } from '@/modules/messaging/messaging.module';

@Module({
  imports: [DatabaseModule, LoggerModule, MessagingModule],
  controllers: [WorkspaceMembersController, WorkspaceInvitationsController, WorkspaceInvitationsManagementController, WorkspacesController],
  providers: [WorkspaceMembersService, RBACGuard],
  exports: [WorkspaceMembersService],
})
export class WorkspacesModule {}


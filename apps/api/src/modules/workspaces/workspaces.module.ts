import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { WorkspaceMembersController, WorkspaceInvitationsController, WorkspaceInvitationsManagementController, WorkspacesController } from './workspace-members.controller';
import { WorkspaceMembersService } from './workspace-members.service';
import { DatabaseModule } from '@/common/database/database.module';
import { LoggerModule } from '@/common/logger/logger.module';
import { RBACGuard } from '@/common/guards/rbac.guard';
import { MessagingModule } from '@/modules/messaging/messaging.module';
import { WorkspaceProvidersController } from './workspace-providers.controller';
import { ProviderCredentialsModule } from '@/common/provider-credentials/provider-credentials.module';
import { WhatsAppSandboxService } from './whatsapp-sandbox.service';

@Module({
  imports: [ConfigModule, DatabaseModule, LoggerModule, MessagingModule, ProviderCredentialsModule],
  controllers: [WorkspaceMembersController, WorkspaceInvitationsController, WorkspaceInvitationsManagementController, WorkspacesController, WorkspaceProvidersController],
  providers: [WorkspaceMembersService, WhatsAppSandboxService, RBACGuard],
  exports: [WorkspaceMembersService],
})
export class WorkspacesModule {}


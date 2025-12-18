import { BadRequestException, Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RBACGuard } from '@/common/guards/rbac.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { UserRole } from '@viziqo/database';
import { ProviderCredentialsService } from '@/common/provider-credentials/provider-credentials.service';
import { IsBoolean, IsIn, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { WhatsAppSandboxService } from './whatsapp-sandbox.service';

class UpdateWhatsAppConfigDto {
  @IsOptional()
  @IsIn(['meta'])
  provider?: 'meta';

  @IsOptional()
  @IsString()
  @MinLength(10)
  accessToken?: string;

  @IsOptional()
  @IsString()
  phoneNumberId?: string;

  @IsOptional()
  @IsString()
  businessAccountId?: string;

  @IsOptional()
  @IsString()
  @Matches(/^v\d+\.\d+$/)
  apiVersion?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class TestWhatsAppConfigDto {
  @IsString()
  @MinLength(10)
  accessToken!: string;

  @IsString()
  phoneNumberId!: string;

  @IsOptional()
  @IsString()
  @Matches(/^v\d+\.\d+$/)
  apiVersion?: string;
}

@ApiTags('workspace-providers')
@Controller('workspaces/:workspaceId/providers')
@UseGuards(JwtAuthGuard, RBACGuard)
@ApiBearerAuth()
export class WorkspaceProvidersController {
  constructor(
    private readonly providerCredentials: ProviderCredentialsService,
    private readonly waSandbox: WhatsAppSandboxService,
  ) {}

  @Get('whatsapp')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Get workspace WhatsApp provider config (public fields only)' })
  @ApiResponse({ status: 200, description: 'WhatsApp config' })
  async getWhatsApp(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.providerCredentials.getWorkspaceWhatsAppConfigPublic(workspaceId, user.tenantId);
  }

  @Put('whatsapp')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Update workspace WhatsApp provider config' })
  @ApiResponse({ status: 200, description: 'Updated WhatsApp config' })
  async updateWhatsApp(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateWhatsAppConfigDto,
  ) {
    try {
      return await this.providerCredentials.upsertWorkspaceWhatsAppConfig(workspaceId, user.tenantId, {
        provider: dto.provider || 'meta',
        accessToken: dto.accessToken,
        phoneNumberId: dto.phoneNumberId,
        businessAccountId: dto.businessAccountId,
        apiVersion: dto.apiVersion,
        isActive: dto.isActive,
      });
    } catch (err: any) {
      if (typeof err?.message === 'string' && err.message.includes('ENCRYPTION_KEY')) {
        throw new BadRequestException(
          'Server is missing ENCRYPTION_KEY. Set ENCRYPTION_KEY (32-byte hex / 64 hex chars) in apps/api .env to save provider credentials securely.',
        );
      }
      throw err;
    }
  }

  @Post('whatsapp/test')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Test Meta WhatsApp config (token + phone_number_id)' })
  @ApiResponse({ status: 200, description: 'Test result' })
  async testWhatsApp(
    @Body() dto: TestWhatsAppConfigDto,
  ) {
    const res = await this.providerCredentials.testMetaWhatsAppConfig(dto);
    return res;
  }

  @Get('whatsapp/sandbox')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Get WhatsApp sandbox status (verified recipient phones)' })
  async getWhatsAppSandbox(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.waSandbox.getSandboxStatus(workspaceId, user.tenantId);
  }

  @Post('whatsapp/sandbox/send-otp')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Send OTP to verify a recipient phone for WhatsApp sandbox mode' })
  async sendWhatsAppSandboxOtp(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() body: { phone: string },
  ) {
    return this.waSandbox.sendOtp(workspaceId, user.tenantId, body.phone);
  }

  @Post('whatsapp/sandbox/verify-otp')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Verify OTP and allow this phone as recipient in WhatsApp sandbox mode' })
  async verifyWhatsAppSandboxOtp(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() body: { phone: string; otp: string },
  ) {
    return this.waSandbox.verifyOtp(workspaceId, user.tenantId, body.phone, body.otp);
  }

  @Get('whatsapp/sandbox/sender')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Get WhatsApp sandbox sender info (for QR/click-to-chat)' })
  async getWhatsAppSandboxSender() {
    return this.waSandbox.getSandboxSenderInfo();
  }
}



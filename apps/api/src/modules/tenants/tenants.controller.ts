import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { TenantsService } from './tenants.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';

@ApiTags('tenants')
@Controller('tenants')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get('current')
  @ApiOperation({ summary: 'Get current tenant details' })
  async getCurrentTenant(@CurrentUser() user: CurrentUserPayload): Promise<any> {
    return this.tenantsService.findById(user.tenantId);
  }

  @Get('trial-status')
  @ApiOperation({ summary: 'Get trial status' })
  async getTrialStatus(@CurrentUser() user: CurrentUserPayload): Promise<any> {
    return this.tenantsService.getTrialStatus(user.tenantId);
  }
}

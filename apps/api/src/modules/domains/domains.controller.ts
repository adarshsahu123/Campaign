import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { RateLimits } from '@/common/decorators/rate-limit.decorator';
import { DomainsServiceFactory } from './domains-factory.service';
import { CreateDomainDto } from './dto/create-domain.dto';
import { UpdateDomainDto } from './dto/update-domain.dto';

@ApiTags('domains')
@Controller('domains')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DomainsController {
  constructor(private readonly domainsFactory: DomainsServiceFactory) {}

  @Post()
  @RateLimits.CREATE_RESOURCE()
  @ApiOperation({ summary: 'Add a new domain and initiate verification' })
  @ApiResponse({ status: 201, description: 'Domain created successfully' })
  @ApiResponse({ status: 409, description: 'Domain already exists' })
  async create(
    @Body() createDomainDto: CreateDomainDto,
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    const domainsService = this.domainsFactory.getService();
    return domainsService.create(workspaceId, createDomainDto);
  }

  @Get()
  @RateLimits.READ_RESOURCE()
  @ApiOperation({ summary: 'Get all domains for workspace' })
  @ApiResponse({ status: 200, description: 'Domains retrieved successfully' })
  async findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    const domainsService = this.domainsFactory.getService();
    return domainsService.findAll(workspaceId);
  }

  @Get('provider')
  @RateLimits.READ_RESOURCE()
  @ApiOperation({ summary: 'Get current email provider' })
  @ApiResponse({ status: 200, description: 'Provider retrieved successfully' })
  async getCurrentProvider(): Promise<{ provider: string }> {
    return { provider: this.domainsFactory.getCurrentProvider() };
  }

  @Get(':id')
  @RateLimits.READ_RESOURCE()
  @ApiOperation({ summary: 'Get a single domain' })
  @ApiResponse({ status: 200, description: 'Domain retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Domain not found' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    const domainsService = this.domainsFactory.getService();
    return domainsService.findOne(workspaceId, id);
  }

  @Patch(':id')
  @RateLimits.UPDATE_RESOURCE()
  @ApiOperation({ summary: 'Update domain settings' })
  @ApiResponse({ status: 200, description: 'Domain updated successfully' })
  @ApiResponse({ status: 404, description: 'Domain not found' })
  async update(
    @Param('id') id: string,
    @Body() updateDomainDto: UpdateDomainDto,
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    const domainsService = this.domainsFactory.getService();
    return domainsService.update(workspaceId, id, updateDomainDto);
  }

  @Delete(':id')
  @RateLimits.UPDATE_RESOURCE()
  @ApiOperation({ summary: 'Delete a domain' })
  @ApiResponse({ status: 200, description: 'Domain deleted successfully' })
  @ApiResponse({ status: 404, description: 'Domain not found' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<{ message: string }> {
    const domainsService = this.domainsFactory.getService();
    await domainsService.remove(workspaceId, id);
    return { message: 'Domain deleted successfully' };
  }

  @Post(':id/verify')
  @RateLimits.READ_RESOURCE()
  @ApiOperation({ summary: 'Check domain verification status' })
  @ApiResponse({ status: 200, description: 'Verification status retrieved' })
  @ApiResponse({ status: 404, description: 'Domain not found' })
  async checkVerification(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    const domainsService = this.domainsFactory.getService();
    return domainsService.checkVerificationStatus(workspaceId, id);
  }

  @Get(':id/dns-records')
  @RateLimits.READ_RESOURCE()
  @ApiOperation({ summary: 'Get DNS records that need to be added' })
  @ApiResponse({ status: 200, description: 'DNS records retrieved' })
  @ApiResponse({ status: 404, description: 'Domain not found' })
  async getDNSRecords(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('workspaceId') workspaceId: string,
  ): Promise<any> {
    const domainsService = this.domainsFactory.getService();
    return domainsService.getDNSRecords(workspaceId, id);
  }
}

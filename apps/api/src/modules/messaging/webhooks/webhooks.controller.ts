import { Controller, Post, Body, Headers, Logger, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody } from '@nestjs/swagger';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus } from '@viziqo/database';
import { SESWebhookService } from './ses-webhook.service';
import { MSG91WebhookService } from './msg91-webhook.service';
import { GupshupWebhookService } from './gupshup-webhook.service';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly sesWebhookService: SESWebhookService,
    private readonly msg91WebhookService: MSG91WebhookService,
    private readonly gupshupWebhookService: GupshupWebhookService,
  ) {}

  @Post('ses')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'AWS SES webhook handler' })
  @ApiBody({ description: 'SES SNS notification payload' })
  async handleSESWebhook(
    @Body() payload: any,
    @Headers('x-amz-sns-message-type') messageType?: string,
  ) {
    this.logger.log('Received SES webhook');
    
    try {
      // Handle SNS subscription confirmation
      if (messageType === 'SubscriptionConfirmation') {
        // In production, you should verify and confirm the subscription
        this.logger.log('SES subscription confirmation received');
        return { status: 'confirmed' };
      }

      // Handle SNS notification
      if (messageType === 'Notification') {
        await this.sesWebhookService.handleNotification(payload);
      }

      return { status: 'ok' };
    } catch (error: any) {
      this.logger.error('Error processing SES webhook:', error);
      return { status: 'error', message: error.message };
    }
  }

  @Post('msg91')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'MSG91 DLR webhook handler' })
  @ApiBody({ description: 'MSG91 delivery report payload' })
  async handleMSG91Webhook(@Body() payload: any) {
    this.logger.log('Received MSG91 webhook');
    
    try {
      await this.msg91WebhookService.handleDeliveryReport(payload);
      return { status: 'ok' };
    } catch (error: any) {
      this.logger.error('Error processing MSG91 webhook:', error);
      return { status: 'error', message: error.message };
    }
  }

  @Post('gupshup')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gupshup WhatsApp webhook handler' })
  @ApiBody({ description: 'Gupshup delivery/read receipt payload' })
  async handleGupshupWebhook(@Body() payload: any) {
    this.logger.log('Received Gupshup webhook');
    
    try {
      await this.gupshupWebhookService.handleWebhook(payload);
      return { status: 'ok' };
    } catch (error: any) {
      this.logger.error('Error processing Gupshup webhook:', error);
      return { status: 'error', message: error.message };
    }
  }
}


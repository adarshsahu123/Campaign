import { Controller, Post, Body, Headers, Logger, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody } from '@nestjs/swagger';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus } from '@viziqo/database';
import { SESWebhookService } from './ses-webhook.service';
import { SendGridWebhookService } from './sendgrid-webhook.service';
import { MSG91WebhookService } from './msg91-webhook.service';
import { GupshupWebhookService } from './gupshup-webhook.service';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly sesWebhookService: SESWebhookService,
    private readonly sendGridWebhookService: SendGridWebhookService,
    private readonly msg91WebhookService: MSG91WebhookService,
    private readonly gupshupWebhookService: GupshupWebhookService,
  ) {}

  @Post('ses-new')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'AWS SES webhook handler' })
  @ApiBody({ description: 'SES SNS notification payload' })
  async handleSESWebhook(
    @Body() payload: any,
    @Headers('x-amz-sns-message-type') messageType?: string,
  ) {
    this.logger.log('Received SES webhook',payload);
    
    try {
      // Handle SNS subscription confirmation
      if (messageType === 'SubscriptionConfirmation') {
        this.logger.log('SES subscription confirmation received');
        
        // Log payload structure for debugging
        this.logger.log(`Payload keys: ${Object.keys(payload).join(', ')}`);
        
        // Try different possible field names for the subscribe URL
        const subscribeUrl = 
          payload.SubscribeURL || 
          payload.subscribe_url || 
          payload.subscribeUrl ||
          payload.SubscribeUrl;
        
        if (!subscribeUrl) {
          this.logger.error('No SubscribeURL in payload!');
          this.logger.log(`Full payload: ${JSON.stringify(payload, null, 2)}`);
          return {
            status: 'error',
            message: 'No SubscribeURL found in confirmation payload',
            payload: payload, // Return payload for debugging
          };
        }
        
        this.logger.log(`Auto-confirming SES subscription: ${subscribeUrl.substring(0, 100)}...`);
        try {
          const response = await fetch(subscribeUrl);
          if (response.ok) {
            this.logger.log('✅ SES subscription confirmed successfully!');
            return { status: 'confirmed', message: 'Subscription auto-confirmed' };
          } else {
            this.logger.error(`❌ Failed to confirm: HTTP ${response.status}`);
            const text = await response.text();
            this.logger.error(`Response: ${text.substring(0, 500)}`);
          }
        } catch (error: any) {
          this.logger.error('❌ Failed to auto-confirm subscription:', error.message);
        }
        
        // Return the SubscribeURL for manual confirmation
        return { 
          status: 'confirmation_required', 
          subscribeUrl: subscribeUrl,
          message: 'Visit the SubscribeURL to confirm subscription or check logs for errors' 
        };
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

  @Post('sendgrid')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'SendGrid Event Webhook handler' })
  @ApiBody({ 
    description: 'SendGrid Event Webhook payload (array of events)'
  })
  async handleSendGridWebhook(@Body() payload: any[], @Headers() headers: any) {
    this.logger.log(`======= SENDGRID WEBHOOK RECEIVED =======`);
    this.logger.log(`Received ${payload?.length || 0} event(s)`);
    
    // Log headers for debugging
    this.logger.log(`Headers: ${JSON.stringify({
      'content-type': headers['content-type'],
      'user-agent': headers['user-agent'],
      'x-twilio-email-event-webhook-signature': headers['x-twilio-email-event-webhook-signature'],
    })}`);
    
    // Log full payload
    this.logger.log(`Full Payload: ${JSON.stringify(payload, null, 2)}`);
    
    try {
      // SendGrid sends events as an array
      if (!Array.isArray(payload)) {
        this.logger.warn('SendGrid webhook payload is not an array');
        return { status: 'error', message: 'Payload must be an array of events' };
      }

      // Log each event individually
      payload.forEach((event, index) => {
        this.logger.log(`Event ${index + 1}:`);
        this.logger.log(`  - Type: ${event.event}`);
        this.logger.log(`  - Email: ${event.email}`);
        this.logger.log(`  - Message ID: ${event.messageId || 'NOT FOUND'}`);
        this.logger.log(`  - SG Message ID: ${event.sg_message_id || 'NOT FOUND'}`);
        this.logger.log(`  - Campaign ID: ${event.campaignId || 'NOT FOUND'}`);
        this.logger.log(`  - All Keys: ${Object.keys(event).join(', ')}`);
      });

      await this.sendGridWebhookService.handleWebhook(payload);
      
      this.logger.log(`======= WEBHOOK PROCESSING COMPLETE =======`);
      return { status: 'ok', processed: payload.length };
    } catch (error: any) {
      this.logger.error('Error processing SendGrid webhook:', error);
      this.logger.error(`Error stack: ${error.stack}`);
      return { status: 'error', message: error.message };
    }
  }
}


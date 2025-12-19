import { Controller, Post, Body, Headers, Logger, HttpCode, HttpStatus, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { WebhookQueueService } from './webhook-queue.service';
import { WebhookValidationService } from './webhook-validation.service';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksControllerV2 {
  private readonly logger = new Logger(WebhooksControllerV2.name);

  constructor(
    private readonly webhookQueue: WebhookQueueService,
    private readonly webhookValidation: WebhookValidationService,
  ) {}

  @Post('ses')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 1000, ttl: 60000 } }) // 1000/min for webhooks (bypass global limits)
  @ApiOperation({ summary: 'AWS SES webhook handler (High Volume)' })
  @ApiBody({ description: 'SES SNS notification payload' })
  async handleSESWebhook(
    @Body() payload: any,
    @Headers('x-amz-sns-message-type') messageType?: string,
    @Headers() headers?: Record<string, string>,
  ) {
    const startTime = Date.now();
    this.logger.log(`Received SES webhook (type: ${messageType})`);
    
    try {
      // Validate SNS signature BEFORE processing (security check)
      const isValid = await this.webhookValidation.validateSNSSignature(payload, headers || {});
      if (!isValid) {
        this.logger.warn('SES webhook rejected: Invalid signature');
        throw new BadRequestException('Invalid SNS signature');
      }

      // Handle SNS subscription confirmation synchronously
      if (messageType === 'SubscriptionConfirmation') {
        this.logger.log('SES subscription confirmation received');
        
        if (process.env.NODE_ENV === 'development') {
          const subscribeUrl = payload.SubscribeURL;
          if (subscribeUrl) {
            this.logger.log(`Auto-confirming SES subscription: ${subscribeUrl}`);
            try {
              const response = await fetch(subscribeUrl);
              if (response.ok) {
                this.logger.log('SES subscription confirmed successfully');
                return { status: 'confirmed', message: 'Subscription auto-confirmed' };
              }
            } catch (error: any) {
              this.logger.warn('Failed to auto-confirm subscription:', error.message);
            }
          }
        }
        
        return { 
          status: 'confirmation_required', 
          subscribeUrl: payload.SubscribeURL,
          message: 'Visit the SubscribeURL to confirm subscription' 
        };
      }

      // Extract event ID for idempotency
      const message = typeof payload.Message === 'string' ? JSON.parse(payload.Message) : payload.Message;
      const eventId = message?.mail?.messageId || payload.MessageId || `${Date.now()}-${Math.random()}`;

      // QUEUE-FIRST: Enqueue to Redis immediately, respond fast
      // This ensures we don't lose data even if PostgreSQL is down
      await this.webhookQueue.queueWebhook({
        provider: 'ses',
        eventId,
        payload,
        receivedAt: new Date(),
        headers,
      });

      const duration = Date.now() - startTime;
      this.logger.log(`SES webhook enqueued in ${duration}ms`);

      return { status: 'accepted', processingTime: duration, eventId };
    } catch (error: any) {
      this.logger.error('Error queueing SES webhook:', error);
      // Return 200 anyway to prevent provider retries
      // Queue failures are logged and can be investigated
      return { status: 'error', message: error.message };
    }
  }

  @Post('msg91')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 1000, ttl: 60000 } }) // 1000/min for webhooks
  @ApiOperation({ summary: 'MSG91 DLR webhook handler (High Volume)' })
  @ApiBody({ description: 'MSG91 delivery report payload' })
  async handleMSG91Webhook(
    @Body() payload: any,
    @Headers() headers?: Record<string, string>,
  ) {
    const startTime = Date.now();
    this.logger.log('Received MSG91 webhook');
    
    try {
      // Validate MSG91 signature/auth BEFORE processing (security check)
      const isValid = this.webhookValidation.validateMSG91(payload, headers || {});
      if (!isValid) {
        this.logger.warn('MSG91 webhook rejected: Invalid auth');
        throw new BadRequestException('Invalid MSG91 authentication');
      }

      // Extract event ID for idempotency
      const eventId = payload?.request_id || payload?.requestId || `${Date.now()}-${Math.random()}`;

      // QUEUE-FIRST: Enqueue immediately
      await this.webhookQueue.queueWebhook({
        provider: 'msg91',
        eventId,
        payload,
        receivedAt: new Date(),
        headers,
      });

      const duration = Date.now() - startTime;
      this.logger.log(`MSG91 webhook enqueued in ${duration}ms`);

      return { status: 'accepted', processingTime: duration, eventId };
    } catch (error: any) {
      this.logger.error('Error queueing MSG91 webhook:', error);
      return { status: 'error', message: error.message };
    }
  }

  @Post('meta/whatsapp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 1000, ttl: 60000 } }) // 1000/min for webhooks
  @ApiOperation({ summary: 'Meta WhatsApp webhook handler (High Volume)' })
  @ApiBody({ description: 'Meta WhatsApp webhook payload' })
  async handleMetaWebhook(
    @Body() payload: any,
    @Headers() headers?: Record<string, string>,
  ) {
    const startTime = Date.now();
    this.logger.log('Received Meta WhatsApp webhook');
    
    try {
      // Validate Meta webhook structure BEFORE processing (security check)
      const isValid = this.webhookValidation.validateMeta(payload, headers || {});
      if (!isValid) {
        this.logger.warn('Meta webhook rejected: Invalid payload structure');
        throw new BadRequestException('Invalid Meta webhook payload');
      }

      // Extract event ID for idempotency
      const eventId = this.webhookValidation.extractEventId('meta', payload);

      // QUEUE-FIRST: Enqueue immediately
      await this.webhookQueue.queueWebhook({
        provider: 'meta',
        eventId,
        payload,
        receivedAt: new Date(),
        headers,
      });

      const duration = Date.now() - startTime;
      this.logger.log(`Meta webhook enqueued in ${duration}ms`);

      return { status: 'accepted', processingTime: duration, eventId };
    } catch (error: any) {
      this.logger.error('Error queueing Meta webhook:', error);
      return { status: 'error', message: error.message };
    }
  }
}


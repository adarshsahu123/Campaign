# Winston Logger Service

Enterprise-grade logging system for VIZIQO API using Winston.

## Features

✅ **Daily Rotating File Logs** - Automatic log rotation with retention policies
✅ **Structured Logging** - JSON format for production, human-readable for development  
✅ **Multiple Log Levels** - Error, Warn, Info, HTTP, Debug, Verbose
✅ **Separate Error Logs** - Dedicated files for errors (30-day retention)
✅ **HTTP Request Logging** - Automatic tracking of all API requests
✅ **NestJS Integration** - Seamlessly integrates with NestJS framework
✅ **Contextual Logging** - Add context to group related log entries
✅ **Exception Handling** - Automatic logging of uncaught exceptions and promise rejections

---

## Usage

### Basic Logging

```typescript
import { LoggerService } from '@/common/logger/logger.service';

@Injectable()
export class MyService {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext('MyService');
  }

  someMethod() {
    // Info level
    this.logger.log('Something happened');

    // Error level
    this.logger.error('Something went wrong', error.stack);

    // Warning level
    this.logger.warn('This is a warning');

    // Debug level (only in development)
    this.logger.debug('Debug information');
  }
}
```

### Structured Logging (Recommended)

For analytics and searchable logs:

```typescript
this.logger.logStructured({
  level: 'info',
  message: 'Campaign sent',
  userId: '123',
  workspaceId: 'abc',
  campaignId: 'xyz',
  action: 'campaign.send',
  metadata: {
    recipientCount: 100,
    channel: 'EMAIL',
  },
});
```

### HTTP Request Logging

HTTP requests are automatically logged via the `HttpLoggerMiddleware`:

```
[2025-12-10 12:30:45] [HTTP] POST /api/campaigns 201 - 45ms
```

Logged data includes:
- Method, URL, status code
- Response time
- User ID (if authenticated)
- IP address, user agent

---

## Log Files

Logs are stored in `apps/api/logs/` (excluded from git):

| File | Purpose | Retention | Max Size |
|------|---------|-----------|----------|
| `combined-YYYY-MM-DD.log` | All logs | 14 days | 20MB |
| `error-YYYY-MM-DD.log` | Errors only | 30 days | 20MB |
| `http-YYYY-MM-DD.log` | HTTP requests | 7 days | 50MB |
| `exceptions-YYYY-MM-DD.log` | Uncaught exceptions | 30 days | 20MB |
| `rejections-YYYY-MM-DD.log` | Unhandled rejections | 30 days | 20MB |

---

## Log Levels

From highest to lowest priority:

1. **error** - Error events (always logged)
2. **warn** - Warning events
3. **info** - Important events (default in production)
4. **http** - HTTP requests
5. **verbose** - Detailed operational information
6. **debug** - Debugging information (only in development)

### Setting Log Level

Via environment variable:
```bash
LOG_LEVEL=debug  # development
LOG_LEVEL=info   # production (default)
```

---

## Configuration

### Development vs Production

**Development:**
- Colorized console output
- Human-readable format
- Debug level enabled
- Pretty-printed JSON

**Production:**
- JSON format for log aggregation
- Info level by default
- Optimized for parsing by tools like ELK, Loki, Datadog

---

## Examples

### Campaign Service

```typescript
@Injectable()
export class CampaignsService {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext('CampaignsService');
  }

  async create(dto: CreateCampaignDto, userId: string) {
    const campaign = await this.db.campaign.create({ ... });

    this.logger.logStructured({
      level: 'info',
      message: 'Campaign created',
      userId,
      workspaceId: campaign.workspaceId,
      campaignId: campaign.id,
      action: 'campaign.create',
      metadata: {
        campaignName: dto.name,
        channel: dto.channel,
        totalRecipients: campaign.totalRecipients,
      },
    });

    return campaign;
  }

  async send(campaignId: string) {
    try {
      await this.sendMessages(campaignId);
      
      this.logger.logStructured({
        level: 'info',
        message: 'Campaign sent',
        campaignId,
        action: 'campaign.send',
      });
    } catch (error) {
      this.logger.error(
        `Failed to send campaign ${campaignId}`,
        error.stack,
      );
      throw error;
    }
  }
}
```

### Error Logging

```typescript
try {
  await dangerousOperation();
} catch (error) {
  this.logger.error(
    `Operation failed: ${error.message}`,
    error.stack, // Include stack trace
    'MyService', // Optional context override
  );
  
  // Or with metadata:
  this.logger.logWithMeta('error', 'Operation failed', {
    operationId: '123',
    userId: 'abc',
    errorCode: error.code,
  });
}
```

---

## Best Practices

### ✅ DO

- **Use structured logging** for business events (campaigns, messages, etc.)
- **Set context** in constructor: `this.logger.setContext('ServiceName')`
- **Include user/workspace/campaign IDs** for traceability
- **Log errors with stack traces**: `this.logger.error(message, error.stack)`
- **Use appropriate log levels** (don't log everything as 'error')
- **Add action field** for searchability: `action: 'campaign.send'`

### ❌ DON'T

- **Don't log sensitive data** (passwords, API keys, tokens, credit cards)
- **Don't use console.log()** - always use the logger service
- **Don't over-log** - avoid logging in tight loops
- **Don't log full request/response bodies** - they can be huge
- **Don't use 'error' level for warnings** - use appropriate levels

---

## Querying Logs

### Local Development

```bash
# View latest logs
tail -f apps/api/logs/combined-$(date +%Y-%m-%d).log

# View errors only
tail -f apps/api/logs/error-$(date +%Y-%m-% d).log

# Search for specific campaign
grep "campaignId.*xyz" apps/api/logs/combined-*.log

# View HTTP logs
tail -f apps/api/logs/http-$(date +%Y-%m-%d).log
```

### Production (with log aggregation tools)

When using ELK/Loki/Datadog:

```
// Find all campaign sends
action:"campaign.send"

// Find errors for specific user
level:error AND userId:"123"

// Find slow requests
duration:>1000 AND level:http

// Find test email sends
action:"campaign.sendTest"
```

---

## Future Enhancements

When you scale to 100K+ messages/day:

1. **Add Loki + Grafana** (lightweight log aggregation)
2. **Add Application Performance Monitoring** (Datadog/New Relic)
3. **Implement log sampling** (log 1% of successful requests)
4. **Add distributed tracing** (OpenTelemetry)

---

## Troubleshooting

### Logs not being created?

Check file permissions:
```bash
mkdir -p apps/api/logs
chmod 755 apps/api/logs
```

### Too many log files?

Adjust retention in `winston.config.ts`:
```typescript
maxFiles: '7d',  // Keep for 7 days
```

### Logs too large?

Adjust max size:
```typescript
maxSize: '10m',  // Max 10MB per file
```

---

**Questions?** See the main [Winston documentation](https://github.com/winstonjs/winston)


# Workspace Provider Credentials - Implementation Guide

## 🎯 **Goal**

Allow each workspace to configure their own provider credentials (SendGrid, Meta WhatsApp) via UI or API, stored in the existing `Workspace` model's JSON config fields.

---

## 📋 **Current State**

- ✅ `Workspace` model has: `emailConfig`, `smsConfig`, `whatsappConfig` (JSON fields)
- ✅ Credentials currently in `.env` (shared)
- ❌ No UI/API to manage workspace credentials
- ❌ Providers don't check workspace config

---

## 🏗️ **Architecture**

### **Use Existing Workspace Fields**

```prisma
model Workspace {
  // ... existing fields ...
  emailConfig    Json? @db.JsonB  // Store SendGrid/SES credentials here
  smsConfig      Json? @db.JsonB  // Store MSG91 credentials here
  whatsappConfig Json? @db.JsonB // Store Meta WhatsApp credentials here
}
```

### **Credential Storage Format**

**`emailConfig` (SendGrid):**
```json
{
  "provider": "sendgrid",
  "apiKey": "SG.xxx...", // Encrypted
  "fromEmail": "noreply@customer.com",
  "fromName": "Customer Name",
  "replyToEmail": "replies@customer.com",
  "inboundParseSubdomain": "replies",
  "isActive": true,
  "verifiedAt": "2025-12-13T08:00:00Z"
}
```

**`whatsappConfig` (Meta):**
```json
{
  "provider": "meta",
  "accessToken": "xxx...", // Encrypted
  "phoneNumberId": "123456789",
  "businessAccountId": "987654321",
  "verifyToken": "my_verify_token",
  "apiVersion": "v21.0",
  "isActive": true,
  "verifiedAt": "2025-12-13T08:00:00Z"
}
```

---

## 🔧 **Implementation Steps**

### **Step 1: Create Encryption Service**

```typescript
// apps/api/src/common/encryption/encryption.service.ts
@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;

  constructor(private readonly configService: ConfigService) {
    const encryptionKey = this.configService.get<string>('ENCRYPTION_KEY');
    if (!encryptionKey) {
      throw new Error('ENCRYPTION_KEY is required');
    }
    this.key = Buffer.from(encryptionKey, 'hex');
  }

  encrypt(text: string): string {
    // Implementation using crypto
  }

  decrypt(encrypted: string): string {
    // Implementation using crypto
  }
}
```

### **Step 2: Create Workspace Provider Service**

```typescript
// apps/api/src/modules/workspaces/workspace-provider.service.ts
@Injectable()
export class WorkspaceProviderService {
  async getEmailConfig(workspaceId: string): Promise<any> {
    const workspace = await this.db.workspace.findUnique({
      where: { id: workspaceId },
      select: { emailConfig: true },
    });
    
    if (!workspace?.emailConfig) {
      return null; // Fallback to .env
    }
    
    // Decrypt credentials
    const config = workspace.emailConfig as any;
    if (config.apiKey) {
      config.apiKey = this.encryptionService.decrypt(config.apiKey);
    }
    
    return config;
  }
  
  async updateEmailConfig(workspaceId: string, config: any): Promise<void> {
    // Encrypt sensitive fields
    if (config.apiKey) {
      config.apiKey = this.encryptionService.encrypt(config.apiKey);
    }
    
    await this.db.workspace.update({
      where: { id: workspaceId },
      data: { emailConfig: config },
    });
  }
  
  async testEmailConfig(workspaceId: string, config: any): Promise<boolean> {
    // Test SendGrid API key by making a test API call
    // Return true if valid, false if invalid
  }
}
```

### **Step 3: Create API Endpoints**

```typescript
// apps/api/src/modules/workspaces/workspace-provider.controller.ts
@Controller('workspaces/:workspaceId/providers')
export class WorkspaceProviderController {
  
  @Get('email')
  async getEmailConfig(@Param('workspaceId') workspaceId: string) {
    // Return email config (without decrypted API key)
  }
  
  @Put('email')
  async updateEmailConfig(
    @Param('workspaceId') workspaceId: string,
    @Body() dto: UpdateEmailConfigDto,
  ) {
    // Update email config
    // Test credentials before saving
    // Encrypt and save
  }
  
  @Post('email/test')
  async testEmailConfig(
    @Param('workspaceId') workspaceId: string,
    @Body() dto: TestEmailConfigDto,
  ) {
    // Test credentials
    // Return success/failure
  }
  
  @Get('whatsapp')
  async getWhatsAppConfig(@Param('workspaceId') workspaceId: string) {
    // Return WhatsApp config
  }
  
  @Put('whatsapp')
  async updateWhatsAppConfig(
    @Param('workspaceId') workspaceId: string,
    @Body() dto: UpdateWhatsAppConfigDto,
  ) {
    // Update WhatsApp config
  }
  
  @Post('whatsapp/test')
  async testWhatsAppConfig(
    @Param('workspaceId') workspaceId: string,
    @Body() dto: TestWhatsAppConfigDto,
  ) {
    // Test WhatsApp credentials
  }
}
```

### **Step 4: Modify Providers to Use Workspace Config**

**SendGrid Provider:**
```typescript
async send(options: SendMessageOptions): Promise<SendMessageResult> {
  const { metadata } = options;
  const workspaceId = metadata?.workspaceId;
  
  // Get workspace-specific config or fallback to env
  let apiKey: string;
  let fromEmail: string;
  let fromName: string;
  let replyToEmail: string;
  
  if (workspaceId) {
    const config = await this.workspaceProviderService.getEmailConfig(workspaceId);
    if (config) {
      apiKey = config.apiKey;
      fromEmail = config.fromEmail || this.fromEmail;
      fromName = config.fromName || this.fromName;
      replyToEmail = config.replyToEmail || this.replyToEmail;
    } else {
      // Fallback to env
      apiKey = this.configService.get<string>('SENDGRID_API_KEY');
      fromEmail = this.fromEmail;
      fromName = this.fromName;
      replyToEmail = this.replyToEmail;
    }
  } else {
    // No workspace context, use env
    apiKey = this.configService.get<string>('SENDGRID_API_KEY');
    fromEmail = this.fromEmail;
    fromName = this.fromName;
    replyToEmail = this.replyToEmail;
  }
  
  // Create temporary SendGrid client with workspace credentials
  const tempClient = sendgridMail.setApiKey(apiKey);
  // ... send email
}
```

**Meta Provider:**
```typescript
async send(options: MetaSendOptions): Promise<SendMessageResult> {
  const { metadata } = options;
  const workspaceId = metadata?.workspaceId;
  
  // Get workspace-specific config or fallback to env
  let accessToken: string;
  let phoneNumberId: string;
  let businessAccountId: string;
  
  if (workspaceId) {
    const config = await this.workspaceProviderService.getWhatsAppConfig(workspaceId);
    if (config) {
      accessToken = config.accessToken;
      phoneNumberId = config.phoneNumberId;
      businessAccountId = config.businessAccountId;
    } else {
      // Fallback to env
      accessToken = this.accessToken;
      phoneNumberId = this.phoneNumberId;
      businessAccountId = this.businessAccountId;
    }
  } else {
    // Use env defaults
    accessToken = this.accessToken;
    phoneNumberId = this.phoneNumberId;
    businessAccountId = this.businessAccountId;
  }
  
  // Create temporary client with workspace credentials
  const client = axios.create({
    baseURL: this.baseUrl,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });
  // ... send message
}
```

### **Step 5: Create UI Components**

**Settings Page: `/workspace/settings/integrations`**

```tsx
// apps/web/src/app/(dashboard)/settings/integrations/page.tsx
export default function IntegrationsPage() {
  return (
    <div>
      <h1>Provider Integrations</h1>
      
      {/* SendGrid Card */}
      <Card>
        <CardHeader>
          <CardTitle>SendGrid Email</CardTitle>
        </CardHeader>
        <CardContent>
          <SendGridConfigForm workspaceId={workspaceId} />
        </CardContent>
      </Card>
      
      {/* Meta WhatsApp Card */}
      <Card>
        <CardHeader>
          <CardTitle>Meta WhatsApp</CardTitle>
        </CardHeader>
        <CardContent>
          <MetaWhatsAppConfigForm workspaceId={workspaceId} />
        </CardContent>
      </Card>
    </div>
  );
}
```

**SendGrid Config Form:**
```tsx
// apps/web/src/components/settings/sendgrid-config-form.tsx
export function SendGridConfigForm({ workspaceId }: { workspaceId: string }) {
  const [apiKey, setApiKey] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [fromName, setFromName] = useState('');
  const [replyToEmail, setReplyToEmail] = useState('');
  
  const testMutation = useMutation({
    mutationFn: (data) => api.post(`/workspaces/${workspaceId}/providers/email/test`, data),
  });
  
  const saveMutation = useMutation({
    mutationFn: (data) => api.put(`/workspaces/${workspaceId}/providers/email`, data),
  });
  
  return (
    <form>
      <Input
        type="password"
        label="SendGrid API Key"
        value={apiKey}
        onChange={(e) => setApiKey(e.target.value)}
        placeholder="SG.xxx..."
      />
      <Input
        label="From Email"
        value={fromEmail}
        onChange={(e) => setFromEmail(e.target.value)}
        placeholder="noreply@yourdomain.com"
      />
      <Input
        label="From Name"
        value={fromName}
        onChange={(e) => setFromName(e.target.value)}
        placeholder="Your Company"
      />
      <Input
        label="Reply-To Email"
        value={replyToEmail}
        onChange={(e) => setReplyToEmail(e.target.value)}
        placeholder="replies@yourdomain.com"
      />
      
      <div className="flex gap-2">
        <Button
          onClick={() => testMutation.mutate({ apiKey, fromEmail })}
          disabled={testMutation.isPending}
        >
          Test Connection
        </Button>
        <Button
          onClick={() => saveMutation.mutate({ apiKey, fromEmail, fromName, replyToEmail })}
          disabled={saveMutation.isPending}
        >
          Save
        </Button>
      </div>
    </form>
  );
}
```

---

## 🔐 **Security**

### **1. Encryption**

Add to `.env`:
```bash
ENCRYPTION_KEY=your-32-byte-hex-key-here
```

Generate key:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### **2. Access Control**

- Only workspace admins can add/edit credentials
- Validate workspace ownership
- Use workspace-scoped guards

### **3. Credential Validation**

- Test API keys before saving
- Verify permissions/scopes
- Show validation errors in UI

---

## 📝 **API Examples**

### **Get Email Config**
```bash
GET /api/v1/workspaces/workspace-123/providers/email
```

### **Update Email Config**
```bash
PUT /api/v1/workspaces/workspace-123/providers/email
{
  "apiKey": "SG.xxx...",
  "fromEmail": "noreply@customer.com",
  "fromName": "Customer Name",
  "replyToEmail": "replies@customer.com"
}
```

### **Test Email Config**
```bash
POST /api/v1/workspaces/workspace-123/providers/email/test
{
  "apiKey": "SG.xxx...",
  "testEmail": "test@example.com"
}
```

---

## ✅ **Benefits**

1. **Multi-Tenant:** Each workspace uses their own accounts
2. **Backward Compatible:** Falls back to `.env` if no workspace config
3. **Flexible:** Workspaces can use different providers
4. **Secure:** Credentials encrypted at rest
5. **UI/API:** Both options available

---

## 🚧 **Implementation Checklist**

- [ ] Create `EncryptionService`
- [ ] Create `WorkspaceProviderService`
- [ ] Create API endpoints (`WorkspaceProviderController`)
- [ ] Create DTOs for config updates
- [ ] Modify `SendGridProvider` to use workspace config
- [ ] Modify `MetaProvider` to use workspace config
- [ ] Create UI page for settings
- [ ] Create SendGrid config form
- [ ] Create Meta WhatsApp config form
- [ ] Add credential testing
- [ ] Add encryption key to `.env`
- [ ] Update documentation

---

**Ready to implement? Let's start with the database service and encryption!**

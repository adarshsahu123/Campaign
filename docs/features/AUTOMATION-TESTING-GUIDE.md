# Automation Flow Testing Guide

_Last updated: December 14, 2025_

This guide covers all methods to test automation flows in VIZIQO, from manual testing to automated E2E tests.

---

## 📋 Table of Contents

1. [Quick Start - Manual Testing](#quick-start---manual-testing)
2. [API-Based Testing](#api-based-testing)
3. [UI-Based Testing](#ui-based-testing)
4. [E2E Testing with Playwright](#e2e-testing-with-playwright)
5. [Testing Different Trigger Types](#testing-different-trigger-types)
6. [Testing Different Action Types](#testing-different-action-types)
7. [Testing Complex Flows](#testing-complex-flows)
8. [Debugging Tips](#debugging-tips)

---

## 🚀 Quick Start - Manual Testing

### Prerequisites

1. **Start your development servers:**
   ```bash
   # Terminal 1: Backend API
   cd apps/api
   pnpm dev

   # Terminal 2: Frontend
   cd apps/web
   pnpm dev

   # Terminal 3: Redis (for BullMQ queues)
   redis-server
   ```

2. **Create test data:**
   - At least one workspace
   - At least one contact
   - An automation flow (DRAFT or ACTIVE)

### Method 1: Manual Trigger via API (Recommended for Testing)

The fastest way to test an automation is using the manual trigger API endpoint.

#### Step 1: Create/Get an Automation

```bash
# Get your automation ID from the UI or API
curl -X GET "http://localhost:4000/api/v1/automations?workspaceId=YOUR_WORKSPACE_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### Step 2: Get a Contact ID

```bash
# Get a contact ID
curl -X GET "http://localhost:4000/api/v1/contacts?workspaceId=YOUR_WORKSPACE_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### Step 3: Publish the Automation (if in DRAFT)

```bash
# Automation must be ACTIVE to be triggered
curl -X PATCH "http://localhost:4000/api/v1/automations/AUTOMATION_ID/status?workspaceId=YOUR_WORKSPACE_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status": "ACTIVE"}'
```

#### Step 4: Manually Trigger the Automation

```bash
# Trigger automation for a specific contact
curl -X POST "http://localhost:4000/api/v1/automations/AUTOMATION_ID/trigger" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "contactId": "CONTACT_ID",
    "context": {
      "event": "manual.test",
      "testMode": true
    }
  }'
```

#### Step 5: Check Run Status

```bash
# Get automation details including runs
curl -X GET "http://localhost:4000/api/v1/automations/AUTOMATION_ID?workspaceId=YOUR_WORKSPACE_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

The response will include a `runs` array showing recent automation runs with their status.

---

## 🔌 API-Based Testing

### Using Postman/Insomnia

1. **Import Collection:**
   - Base URL: `http://localhost:4000/api/v1`
   - Authentication: Bearer Token (JWT)

2. **Test Flow:**
   ```
   1. POST /auth/login → Get JWT token
   2. GET /automations?workspaceId=xxx → List automations
   3. GET /automations/:id?workspaceId=xxx → Get automation details
   4. PATCH /automations/:id/status → Set status to ACTIVE
   5. POST /automations/:id/trigger → Trigger automation
   6. GET /automations/:id?workspaceId=xxx → Check run status
   ```

### Using cURL Script

Create a test script `test-automation.sh`:

```bash
#!/bin/bash

# Configuration
API_URL="http://localhost:4000/api/v1"
WORKSPACE_ID="your-workspace-id"
AUTOMATION_ID="your-automation-id"
CONTACT_ID="your-contact-id"
JWT_TOKEN="your-jwt-token"

# Trigger automation
echo "Triggering automation $AUTOMATION_ID for contact $CONTACT_ID..."
RESPONSE=$(curl -s -X POST "$API_URL/automations/$AUTOMATION_ID/trigger" \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"contactId\": \"$CONTACT_ID\",
    \"context\": {
      \"event\": \"manual.test\",
      \"testMode\": true
    }
  }")

echo "Response: $RESPONSE"

# Wait a bit for processing
sleep 2

# Check run status
echo "Checking run status..."
curl -s -X GET "$API_URL/automations/$AUTOMATION_ID?workspaceId=$WORKSPACE_ID" \
  -H "Authorization: Bearer $JWT_TOKEN" | jq '.runs[0]'
```

---

## 🖥️ UI-Based Testing

### Current Status

The "Test Flow" button in the automation editor currently shows a placeholder message. To test via UI:

1. **Publish the automation** (set status to ACTIVE)
2. **Trigger the automation manually** using one of these methods:
   - Create/update a contact (for `contact.created` or `contact.updated` triggers)
   - Add/remove a tag (for `tag.added` or `tag.removed` triggers)
   - Open/click a campaign (for `campaign.opened` or `campaign.clicked` triggers)
   - Use the API trigger endpoint (see above)

### Future: Test Flow UI Implementation

The Test Flow button should:
1. Open a modal to select a test contact
2. Show a preview of what will happen
3. Execute the flow in "test mode" (no actual sends, just validation)
4. Show step-by-step execution log
5. Display results and any errors

---

## 🧪 E2E Testing with Playwright

### Setup

1. **Install dependencies:**
   ```bash
   pnpm install
   pnpm exec playwright install chromium
   ```

2. **Create test user** (see `e2e/README.md`)

### Example Test: Automation Flow

Create `e2e/automation/automation-flow.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { login } from '../helpers/auth';

test.describe('Automation Flow Testing', () => {
  test.beforeEach(async ({ page }) => {
    try {
      await login(page);
    } catch (error) {
      test.skip();
    }
  });

  test('should create and trigger a welcome email automation', async ({ page }) => {
    // Navigate to automations
    await page.goto('/automation');
    await page.waitForLoadState('networkidle');

    // Create new automation
    await page.click('text=New Automation');
    await page.fill('input[name="name"]', 'Test Welcome Automation');
    
    // Add trigger node (contact.created)
    // ... add nodes via drag-drop or API
    
    // Save automation
    await page.click('button:has-text("Save Draft")');
    await page.waitForSelector('text=Automation saved');

    // Publish automation
    await page.click('button:has-text("Publish")');
    await page.waitForSelector('text=Automation published');

    // Get automation ID from URL or API
    const automationId = await page.evaluate(() => {
      return window.location.pathname.split('/').pop();
    });

    // Create a test contact (this should trigger the automation)
    await page.goto('/contacts');
    await page.click('text=New Contact');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="firstName"]', 'Test');
    await page.fill('input[name="lastName"]', 'User');
    await page.click('button:has-text("Save")');

    // Wait for automation to process
    await page.waitForTimeout(3000);

    // Check automation runs
    await page.goto(`/automation/${automationId}/edit`);
    await page.waitForSelector('[data-testid="runs-list"]');
    
    // Verify run was created
    const runsCount = await page.locator('[data-testid="run-item"]').count();
    expect(runsCount).toBeGreaterThan(0);
  });

  test('should test automation with manual trigger', async ({ page, request }) => {
    // Get workspace ID and auth token
    const workspaceId = await page.evaluate(() => {
      return window.localStorage.getItem('workspaceId');
    });

    // Create automation via API
    const automationResponse = await request.post(
      `http://localhost:4000/api/v1/automations?workspaceId=${workspaceId}`,
      {
        headers: {
          Authorization: `Bearer ${await getAuthToken(page)}`,
        },
        data: {
          name: 'API Test Automation',
          triggerType: 'CONTACT_CREATED',
          graph: {
            nodes: [
              {
                id: 'trigger-1',
                type: 'trigger',
                position: { x: 0, y: 0 },
                data: { config: { triggerType: 'CONTACT_CREATED' } },
              },
              {
                id: 'action-1',
                type: 'action',
                position: { x: 200, y: 0 },
                data: {
                  config: {
                    actionType: 'SEND_EMAIL',
                    templateId: 'template-id',
                  },
                },
              },
            ],
            edges: [
              { id: 'e1', source: 'trigger-1', target: 'action-1' },
            ],
          },
        },
      }
    );

    const automation = await automationResponse.json();

    // Publish automation
    await request.patch(
      `http://localhost:4000/api/v1/automations/${automation.id}/status?workspaceId=${workspaceId}`,
      {
        headers: {
          Authorization: `Bearer ${await getAuthToken(page)}`,
        },
        data: { status: 'ACTIVE' },
      }
    );

    // Get a contact ID
    const contactsResponse = await request.get(
      `http://localhost:4000/api/v1/contacts?workspaceId=${workspaceId}`,
      {
        headers: {
          Authorization: `Bearer ${await getAuthToken(page)}`,
        },
      }
    );
    const contacts = await contactsResponse.json();
    const contactId = contacts[0]?.id;

    // Trigger automation
    const triggerResponse = await request.post(
      `http://localhost:4000/api/v1/automations/${automation.id}/trigger`,
      {
        headers: {
          Authorization: `Bearer ${await getAuthToken(page)}`,
        },
        data: {
          contactId,
          context: { event: 'e2e.test' },
        },
      }
    );

    expect(triggerResponse.ok()).toBeTruthy();

    // Wait for processing
    await page.waitForTimeout(2000);

    // Verify run was created
    const automationDetails = await request.get(
      `http://localhost:4000/api/v1/automations/${automation.id}?workspaceId=${workspaceId}`,
      {
        headers: {
          Authorization: `Bearer ${await getAuthToken(page)}`,
        },
      }
    );
    const details = await automationDetails.json();
    expect(details.runs.length).toBeGreaterThan(0);
  });
});

async function getAuthToken(page: any): Promise<string> {
  return await page.evaluate(() => {
    return window.localStorage.getItem('authToken');
  });
}
```

---

## 🎯 Testing Different Trigger Types

### 1. Contact Created Trigger

```bash
# Create a new contact (this will automatically trigger)
curl -X POST "http://localhost:4000/api/v1/contacts?workspaceId=xxx" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newcontact@example.com",
    "firstName": "New",
    "lastName": "Contact"
  }'
```

### 2. Contact Updated Trigger

```bash
# Update an existing contact
curl -X PATCH "http://localhost:4000/api/v1/contacts/CONTACT_ID?workspaceId=xxx" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Updated"
  }'
```

### 3. Tag Added Trigger

```bash
# Add a tag to a contact
curl -X POST "http://localhost:4000/api/v1/contacts/CONTACT_ID/tags?workspaceId=xxx" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "tagName": "vip"
  }'
```

### 4. Campaign Opened Trigger

```bash
# Simulate campaign open (via webhook or API)
# This is typically triggered by email tracking pixels
# For testing, you may need to manually trigger via automation trigger endpoint
```

### 5. Campaign Clicked Trigger

```bash
# Simulate campaign click (via webhook or API)
# Similar to campaign opened, typically via tracking
```

---

## ⚙️ Testing Different Action Types

### 1. Send Email Action

**What to verify:**
- Email is queued in BullMQ
- Email is sent via provider (SendGrid/SES)
- Email appears in sent campaigns
- Contact receives the email

**Check:**
```bash
# Check Redis queue
redis-cli
> KEYS automation:*
> LRANGE bull:automation:waiting 0 -1

# Check database
SELECT * FROM "AutomationRun" WHERE "automationId" = 'xxx';
SELECT * FROM "Campaign" WHERE "automationRunId" IS NOT NULL;
```

### 2. Send SMS Action

**What to verify:**
- SMS is queued
- SMS is sent via provider (MSG91/2Factor)
- Credits are deducted
- Delivery status is tracked

### 3. Send WhatsApp Action

**What to verify:**
- WhatsApp message is queued
- Template is used correctly
- Message is sent via Meta API
- Delivery status is tracked

### 4. Add/Remove Tag Action

**What to verify:**
- Tag is added/removed from contact
- Tag appears in contact details
- Tag-based segments update

```bash
# Check contact tags
curl -X GET "http://localhost:4000/api/v1/contacts/CONTACT_ID?workspaceId=xxx" \
  -H "Authorization: Bearer TOKEN"
```

### 5. Update Field Action

**What to verify:**
- Contact field is updated
- Update appears in contact history
- Field value is correct

### 6. Delay Action

**What to verify:**
- Run status changes to WAITING
- Job is scheduled in BullMQ
- Run resumes after delay period
- Next step executes after delay

**Check delay:**
```bash
# Check Redis for scheduled jobs
redis-cli
> ZRANGE bull:automation:delayed 0 -1 WITHSCORES
```

### 7. Branch (IF/ELSE) Action

**What to verify:**
- Condition is evaluated correctly
- Correct branch path is taken
- Both branches work independently
- Nested branches work

### 8. Webhook Action

**What to verify:**
- Webhook is called with correct payload
- HTTP status is handled
- Retries work on failure
- Response is logged

---

## 🔀 Testing Complex Flows

### Example: Welcome Email with Delay and Branch

```
Trigger: contact.created
  ↓
Action: Send Welcome Email
  ↓
Delay: Wait 2 days
  ↓
Branch: IF contact.opened_email THEN
  ├─ Yes → Send Follow-up Email
  └─ No → Send Reminder Email
```

**Test Steps:**

1. **Create automation** with this flow
2. **Publish automation** (set to ACTIVE)
3. **Create a test contact** (triggers automation)
4. **Verify:**
   - Welcome email is sent immediately
   - Run status is WAITING (delay active)
   - After 2 days (or reduce delay for testing), check branch evaluation
   - Verify correct branch path based on email open status

### Example: Tag-Based Nurture Sequence

```
Trigger: tag.added (tag: "lead")
  ↓
Action: Send Email 1
  ↓
Delay: 1 day
  ↓
Action: Send Email 2
  ↓
Delay: 2 days
  ↓
Action: Send Email 3
  ↓
Branch: IF contact.clicked_link THEN
  ├─ Yes → Add tag "qualified"
  └─ No → Add tag "needs-followup"
```

**Test Steps:**

1. Create automation
2. Publish automation
3. Add "lead" tag to a contact
4. Verify sequence executes correctly
5. Test both branch paths

---

## 🐛 Debugging Tips

### 1. Check Automation Run Status

```bash
# Get automation with runs
curl -X GET "http://localhost:4000/api/v1/automations/AUTOMATION_ID?workspaceId=xxx" \
  -H "Authorization: Bearer TOKEN" | jq '.runs[]'
```

**Run Statuses:**
- `RUNNING`: Currently executing
- `WAITING`: Waiting for delay
- `COMPLETED`: Finished successfully
- `FAILED`: Encountered an error
- `PAUSED`: Manually paused

### 2. Check BullMQ Queue

```bash
redis-cli

# List all automation queues
KEYS bull:automation:*

# Check waiting jobs
LRANGE bull:automation:waiting 0 -1

# Check delayed jobs
ZRANGE bull:automation:delayed 0 -1 WITHSCORES

# Check failed jobs
LRANGE bull:automation:failed 0 -1
```

### 3. Check Logs

```bash
# Backend logs
cd apps/api
pnpm dev

# Look for:
# - AutomationExecutionService logs
# - AutomationTriggerService logs
# - AutomationProcessor logs
```

### 4. Database Queries

```sql
-- Check automation runs
SELECT * FROM "AutomationRun" 
WHERE "automationId" = 'xxx' 
ORDER BY "createdAt" DESC 
LIMIT 10;

-- Check automation status
SELECT id, name, status, "totalRuns", "activeRuns" 
FROM "Automation" 
WHERE id = 'xxx';

-- Check run context and current node
SELECT id, status, "currentNodeId", context 
FROM "AutomationRun" 
WHERE id = 'xxx';
```

### 5. Common Issues

**Issue: Automation not triggering**
- ✅ Check automation status is ACTIVE
- ✅ Verify trigger type matches event
- ✅ Check trigger config (tag name, segment, etc.)
- ✅ Verify contact exists and is in correct workspace

**Issue: Run stuck in WAITING**
- ✅ Check Redis for delayed jobs
- ✅ Verify BullMQ worker is running
- ✅ Check delay duration (might be too long)
- ✅ Check for errors in logs

**Issue: Action not executing**
- ✅ Verify action node is connected to trigger
- ✅ Check action configuration (template ID, etc.)
- ✅ Verify provider credentials
- ✅ Check queue for failed jobs

**Issue: Branch not working**
- ✅ Verify condition syntax
- ✅ Check contact data matches condition
- ✅ Verify both branch paths are connected
- ✅ Check logs for condition evaluation

---

## 📝 Testing Checklist

### Before Testing
- [ ] Automation is saved and published (ACTIVE)
- [ ] Test contact exists
- [ ] Required templates exist (for email/SMS/WhatsApp actions)
- [ ] Provider credentials are configured
- [ ] Redis/BullMQ is running

### During Testing
- [ ] Trigger fires correctly
- [ ] Run is created in database
- [ ] Steps execute in correct order
- [ ] Actions perform correctly (sends, tags, etc.)
- [ ] Delays work as expected
- [ ] Branches evaluate correctly
- [ ] Errors are handled gracefully

### After Testing
- [ ] Verify all expected actions completed
- [ ] Check run status is COMPLETED
- [ ] Verify no failed jobs in queue
- [ ] Check logs for errors
- [ ] Clean up test data if needed

---

## 🚀 Next Steps

1. **Implement Test Flow UI** - Add modal for testing automations from UI
2. **Add Test Mode** - Execute flows without actual sends (validation only)
3. **Add Step-by-Step Debugger** - Show execution log in real-time
4. **Add Automation Run Viewer** - Visual representation of flow execution
5. **Add Performance Testing** - Test with high volume of runs

---

## 📚 Related Documentation

- [Automation Specification](../Specs/viziqo_ai_automation_intelligence.md)
- [E2E Testing Guide](../../e2e/README.md)
- [Email Testing Guide](./EMAIL-TESTING-GUIDE.md)
- [API Documentation](../../README.md)

---

**Need Help?** Check the logs, database, and Redis queues. Most issues can be debugged by checking the automation run status and BullMQ queue state.

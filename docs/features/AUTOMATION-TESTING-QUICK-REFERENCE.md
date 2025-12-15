# Automation Testing - Quick Reference

## 🚀 Quick Test (3 Steps)

### 1. Get Your IDs
```bash
# Get automation ID
curl -X GET "http://localhost:4000/api/v1/automations?workspaceId=YOUR_WORKSPACE_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Get contact ID
curl -X GET "http://localhost:4000/api/v1/contacts?workspaceId=YOUR_WORKSPACE_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### 2. Publish Automation (if DRAFT)
```bash
curl -X PATCH "http://localhost:4000/api/v1/automations/AUTOMATION_ID/status?workspaceId=YOUR_WORKSPACE_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status": "ACTIVE"}'
```

### 3. Trigger Automation
```bash
curl -X POST "http://localhost:4000/api/v1/automations/AUTOMATION_ID/trigger" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "contactId": "CONTACT_ID",
    "context": {"event": "manual.test"}
  }'
```

### 4. Check Results
```bash
curl -X GET "http://localhost:4000/api/v1/automations/AUTOMATION_ID?workspaceId=YOUR_WORKSPACE_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" | jq '.runs[0]'
```

---

## 📝 Using the Test Script

```bash
# Set your JWT token
export TEST_JWT_TOKEN="your-jwt-token"

# Run the test script
pnpm ts-node scripts/test-automation.ts AUTOMATION_ID CONTACT_ID [WORKSPACE_ID]
```

---

## 🧪 E2E Testing

```bash
# Run automation E2E tests
pnpm test:e2e e2e/automation/automation-flow.spec.ts

# Run in UI mode (recommended)
pnpm test:e2e:ui e2e/automation/automation-flow.spec.ts
```

---

## 🔍 Debugging Commands

### Check Run Status
```bash
curl -X GET "http://localhost:4000/api/v1/automations/AUTOMATION_ID?workspaceId=WORKSPACE_ID" \
  -H "Authorization: Bearer TOKEN" | jq '.runs[] | {id, status, currentNodeId}'
```

### Check Redis Queue
```bash
redis-cli
> KEYS bull:automation:*
> LRANGE bull:automation:waiting 0 -1
> ZRANGE bull:automation:delayed 0 -1 WITHSCORES
```

### Check Database
```sql
SELECT id, status, "currentNodeId", "createdAt" 
FROM "AutomationRun" 
WHERE "automationId" = 'xxx' 
ORDER BY "createdAt" DESC 
LIMIT 5;
```

---

## ⚠️ Common Issues

| Issue | Solution |
|-------|----------|
| Automation not triggering | Check status is ACTIVE |
| Run stuck in WAITING | Check Redis delayed queue, verify BullMQ worker running |
| Action not executing | Verify action node connected, check provider credentials |
| Branch not working | Verify condition syntax, check contact data |

---

## 📚 Full Documentation

See [AUTOMATION-TESTING-GUIDE.md](./AUTOMATION-TESTING-GUIDE.md) for complete guide.

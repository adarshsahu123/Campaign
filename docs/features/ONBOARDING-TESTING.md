# 🧪 Onboarding Wizard - Testing Guide

## Quick Test Steps

### 1. Test New User Detection

**Method A: Create a New User Account**
1. Register a new account
2. Login and navigate to `/dashboard`
3. Onboarding wizard should appear automatically

**Method B: Simulate New User (Development)**
1. Open browser DevTools → Application → Local Storage
2. Delete key: `onboarding-{workspaceId}`
3. Optionally modify user creation date in database
4. Refresh page - onboarding should appear

### 2. Test Onboarding Flow

1. **Welcome Step:**
   - ✅ Should show welcome message
   - ✅ Should display progress (0%)
   - ✅ Click "Next" to proceed

2. **First Campaign Step:**
   - ✅ Should show channel selection (Email, SMS, WhatsApp)
   - ✅ Select a channel
   - ✅ Enter campaign name
   - ✅ For email: Enter subject
   - ✅ Click "Create Campaign" → Should navigate to campaign creation
   - ✅ Or click "Skip" → Should proceed to next step

3. **Import Contacts Step:**
   - ✅ Click "Import Contacts" → Should navigate to import page
   - ✅ Or click "Skip for now" → Should proceed

4. **Setup Automation Step:**
   - ✅ Click "Create Automation" → Should navigate to automation builder
   - ✅ Or click "Skip for now" → Should proceed

5. **Explore Features Step:**
   - ✅ Should show feature cards
   - ✅ Click any card → Should navigate to that feature
   - ✅ Or click "I'll explore later" → Should finish onboarding

6. **Finish:**
   - ✅ Click "Finish" on last step
   - ✅ Should create welcome email automation (check automations list)
   - ✅ Should show success toast
   - ✅ Wizard should disappear
   - ✅ Should not show again on refresh

### 3. Test Welcome Email Automation

After completing onboarding:

1. **Check Automation Created:**
   ```bash
   curl -X GET "http://localhost:4000/api/v1/automations?workspaceId=YOUR_WORKSPACE_ID" \
     -H "Authorization: Bearer YOUR_JWT_TOKEN"
   ```
   - Should see "Welcome Email Series" automation
   - Status should be "ACTIVE"

2. **Test Automation:**
   - Create a new contact
   - Automation should trigger automatically
   - Check if welcome email is sent

3. **Verify Email Content:**
   - Email should include `{{firstName}}` variable
   - Subject should be "Welcome to VIZIQO!"
   - Content should include welcome message and tips

### 4. Test Enhanced User Detection

**Test Case 1: User with No Activity**
- New user (created < 7 days ago)
- No campaigns
- No contacts
- **Expected:** Onboarding shows ✅

**Test Case 2: User with Campaigns**
- New user (created < 7 days ago)
- Has 1+ campaigns
- **Expected:** Onboarding doesn't show ❌

**Test Case 3: User with Contacts**
- New user (created < 7 days ago)
- Has 1+ contacts
- **Expected:** Onboarding doesn't show ❌

**Test Case 4: Old User**
- User created > 7 days ago
- **Expected:** Onboarding doesn't show ❌

**Test Case 5: Completed Onboarding**
- User completed onboarding before
- **Expected:** Onboarding doesn't show again ❌

### 5. Test State Persistence

1. **Start onboarding**
2. **Complete first step**
3. **Refresh page**
4. **Expected:** Should resume at same step ✅

### 6. Test Skip Functionality

1. **Click "Skip" on any step**
2. **Expected:** Should proceed to next step ✅

3. **Click "Skip" on final step**
4. **Expected:** Should finish onboarding ✅

### 7. Test Progress Tracking

1. **Complete required steps**
2. **Check progress bar**
3. **Expected:** Progress should increase ✅

### 8. Test Manual Restart

```typescript
// In browser console
const { resetOnboarding } = useOnboarding();
resetOnboarding();
```

**Expected:** Onboarding should restart ✅

---

## 🐛 Common Issues & Fixes

### Issue: Onboarding Not Showing

**Check:**
1. User creation date (must be < 7 days)
2. Campaign stats (must be 0)
3. Contact stats (must be 0)
4. LocalStorage key: `onboarding-{workspaceId}` (should not exist or `isOnboarding: false`)

**Fix:**
```javascript
// Clear onboarding state
localStorage.removeItem(`onboarding-${workspaceId}`);
// Refresh page
```

### Issue: Welcome Automation Not Created

**Check:**
1. API is running
2. Workspace ID is valid
3. User has permissions
4. Check browser console for errors

**Fix:**
- Automation creation is optional (silent fail)
- Can manually create from automation templates

### Issue: Steps Not Completing

**Check:**
1. Step IDs match exactly (case-sensitive)
2. `completeStep()` is being called
3. Check browser console for errors

---

## ✅ Test Checklist

- [ ] New user sees onboarding automatically
- [ ] All 5 steps work correctly
- [ ] Progress bar updates
- [ ] Skip functionality works
- [ ] State persists on refresh
- [ ] Welcome automation is created
- [ ] Welcome automation is ACTIVE
- [ ] Onboarding doesn't show again after completion
- [ ] User with campaigns doesn't see onboarding
- [ ] User with contacts doesn't see onboarding
- [ ] Old users don't see onboarding

---

## 📊 Expected Behavior

| Scenario | Onboarding Shows? |
|----------|-------------------|
| New user (< 7 days), no campaigns, no contacts | ✅ Yes |
| New user with campaigns | ❌ No |
| New user with contacts | ❌ No |
| Old user (> 7 days) | ❌ No |
| Completed onboarding before | ❌ No |
| Cleared localStorage | ✅ Yes (if new user) |

---

**Last Updated:** December 2024

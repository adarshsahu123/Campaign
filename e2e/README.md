# E2E Testing with Playwright

> **📖 Manual Testing Guide**: See [MANUAL_TESTING_GUIDE.md](./MANUAL_TESTING_GUIDE.md) for instructions on manually testing pause, resume, and cancel campaign functionality.

This directory contains end-to-end tests for the Viziqo application using Playwright.

## ✅ Master QA Checklist

For the full beta checklist (manual QA + automation candidates), see:
- `docs/testing/OVERALL_TEST_CASES.md`

## ⚠️ IMPORTANT: Setup Test User First!

**Before running tests that require authentication, you MUST create a test user in your database.**

### Option 1: Create Test User via Registration (Recommended)

1. Start your dev server: `pnpm dev`
2. Register a test user via the UI at `http://localhost:3000/register`
   - Email: `test@example.com` (or your preferred test email)
   - Password: `testpassword` (or your preferred password)
3. Update credentials in `e2e/helpers/auth.ts` if different

### Option 2: Use Environment Variables

Set these before running tests:
```bash
export TEST_USER_EMAIL=your-test-email@example.com
export TEST_USER_PASSWORD=your-test-password
```

Or in PowerShell:
```powershell
$env:TEST_USER_EMAIL="your-test-email@example.com"
$env:TEST_USER_PASSWORD="your-test-password"
```

### Option 3: Create via API

```bash
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "testpassword",
    "firstName": "Test",
    "lastName": "User",
    "companyName": "Test Company"
  }'
```

## Setup

1. Install dependencies:
```bash
pnpm install
```

2. Install Playwright browsers:
```bash
pnpm exec playwright install chromium
```

3. **Create a test user** (see above)

## Running Tests

### Run all tests (Chromium only - faster)
```bash
pnpm test:e2e
```

### Run tests in UI mode (recommended for development)
```bash
pnpm test:e2e:ui
```

### Run tests in headed mode (see browser)
```bash
pnpm test:e2e:headed
```

### Run specific test file
```bash
pnpm exec playwright test e2e/auth/login.spec.ts
```

### Run tests in debug mode
```bash
pnpm test:e2e:debug
```

## Test Structure

```
e2e/
├── auth/              # Authentication tests
│   └── login.spec.ts
├── campaigns/         # Campaign management tests
│   └── campaign-creation.spec.ts
├── contacts/          # Contact management tests
│   └── contact-management.spec.ts
├── helpers/           # Test helper functions
│   └── auth.ts
├── example.spec.ts    # Basic example tests
└── README.md          # This file
```

## Current Test Status

✅ **Working Tests (No Auth Required):**
- Login page display
- Login page navigation
- Login form validation
- Invalid credentials error handling

⏭️ **Tests Requiring Authentication:**
- Campaign creation tests (will skip if test user doesn't exist)
- Contact management tests (will skip if test user doesn't exist)

**Note:** These tests will automatically skip if login fails (test user doesn't exist).

## Writing Tests

### Basic Test Example

```typescript
import { test, expect } from '@playwright/test';

test('should do something', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Viziqo/i);
});
```

### Using Authentication Helper

```typescript
import { test } from '@playwright/test';
import { login } from '../helpers/auth';

test('should access protected route', async ({ page }) => {
  await login(page); // Logs in with test credentials
  await page.goto('/campaigns');
  // Your test here
});
```

### Handling Login Failures

```typescript
test.beforeEach(async ({ page }) => {
  try {
    await login(page);
  } catch (error) {
    // Skip tests if login fails (user doesn't exist)
    test.skip();
  }
});
```

## Configuration

Test configuration is in `playwright.config.ts` at the root of the project.

Key settings:
- **Base URL**: `http://localhost:3000` (or set `PLAYWRIGHT_BASE_URL` env var)
- **Browsers**: Chromium (others commented out for faster runs)
- **Retries**: 2 retries on CI, 0 locally
- **Screenshots**: On failure only
- **Videos**: Retained on failure
- **Auto-start dev server**: Yes (starts `pnpm dev` automatically)

## Troubleshooting

### Tests skip with "Login failed"
- **Solution**: Create a test user in your database (see Setup section above)
- Check that credentials in `e2e/helpers/auth.ts` match your test user
- Or set `TEST_USER_EMAIL` and `TEST_USER_PASSWORD` environment variables

### Tests fail with "Navigation timeout"
- Ensure the dev server is running on port 3000
- Check that `PLAYWRIGHT_BASE_URL` is set correctly
- The config auto-starts the dev server, but it may take time

### Tests fail with "Element not found"
- Use `page.waitForSelector()` before interacting
- Check that the element is actually visible (not hidden by CSS)
- Add `data-testid` attributes to your components for more reliable selectors

### Tests are flaky
- Add explicit waits for async operations
- Use `page.waitForLoadState('domcontentloaded')` instead of `networkidle`
- Increase timeout for slow operations

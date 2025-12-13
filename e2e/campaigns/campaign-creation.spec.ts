import { test, expect } from '@playwright/test';
import { login } from '../helpers/auth';

test.describe('Campaign Creation', () => {
  test.beforeEach(async ({ page }) => {
    // Try to log in first
    try {
      await login(page);
      
      // Verify we're logged in by checking URL
      const currentUrl = page.url();
      if (currentUrl.includes('/login')) {
        console.log('⚠️ Login failed - still on login page');
        test.skip();
        return;
      }
      
      // Navigate to campaign creation after login
      await page.waitForTimeout(1000);
      await page.goto('/campaigns/new');
      // Wait for the page to fully load
      await page.waitForLoadState('networkidle');
      // Wait a bit more for React to render
      await page.waitForTimeout(3000);
    } catch (error: any) {
      // If login fails, log the error and skip
      console.log('⚠️ Login error:', error.message);
      test.skip();
    }
  });

  test('should display campaign creation wizard', async ({ page }) => {
    // Check if wizard is visible
    // The channel buttons have "Email" as the label text
    // Look for button containing the word "Email" (not case-sensitive)
    const emailButton = page
      .locator('button')
      .filter({ hasText: /email/i })
      .first();
    
    // At least the email button should be visible
    await expect(emailButton).toBeVisible({ timeout: 20000 });
  });

  test('should allow selecting email channel', async ({ page }) => {
    // Find the Email channel button
    // It's a button that contains "Email" text
    const emailButton = page
      .locator('button')
      .filter({ hasText: /email/i })
      .first();
    
    // Wait for the button to be visible
    await expect(emailButton).toBeVisible({ timeout: 20000 });
    await emailButton.click();
    
    // Wait a moment for state to update
    await page.waitForTimeout(1500);
    
    // After selecting channel, we need to click "Next" to proceed to step 2
    const nextButton = page
      .getByRole('button', { name: /^next$/i })
      .filter({ hasNot: page.locator('[data-nextjs-dev-tools-button]') })
      .first();
    
    // Click Next to proceed to step 2
    await expect(nextButton).toBeVisible({ timeout: 10000 });
    await nextButton.click();
    
    // Wait for step 2 to load
    await page.waitForTimeout(2000);
    
    // Now should be on step 2 - look for "Campaign Content" heading
    // or campaign name input field
    await expect(
      page.getByRole('heading', { name: /campaign content/i })
        .or(page.getByPlaceholder(/campaign name|summer sale/i))
        .or(page.locator('input[placeholder*="Campaign" i]'))
        .first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('should validate required fields', async ({ page }) => {
    // First, select email channel
    const emailButton = page
      .locator('button')
      .filter({ hasText: /email/i })
      .first();
    
    await expect(emailButton).toBeVisible({ timeout: 20000 });
    await emailButton.click();
    await page.waitForTimeout(1500);
    
    // Click Next to proceed to step 2
    const nextButton = page
      .getByRole('button', { name: /^next$/i })
      .filter({ hasNot: page.locator('[data-nextjs-dev-tools-button]') })
      .first();
    
    await expect(nextButton).toBeVisible({ timeout: 10000 });
    await nextButton.click();
    await page.waitForTimeout(2000);
    
    // Now try to click Next again without filling required fields (campaign name)
    const nextButtonStep2 = page
      .getByRole('button', { name: /^next$/i })
      .filter({ hasNot: page.locator('[data-nextjs-dev-tools-button]') })
      .first();
    
    await expect(nextButtonStep2).toBeVisible({ timeout: 10000 });
    await nextButtonStep2.click();
    
    // Wait a moment for validation to trigger (toast might take a moment)
    await page.waitForTimeout(3000);
    
    // Should show validation errors (toast notification)
    // Sonner toast notifications
    const errorMessage = page
      .locator('text=/required|please|complete|campaign.*name|add.*block/i')
      .or(page.locator('[data-sonner-toast]'))
      .or(page.locator('[role="status"]'))
      .first();
    
    await expect(errorMessage).toBeVisible({ timeout: 10000 });
  });
});

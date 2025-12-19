import { test, expect } from '@playwright/test';
import { login } from '../helpers/auth';

/**
 * Test to verify login actually works with real credentials
 * Run this first to debug login issues
 */
test.describe('Test Login with Real Credentials', () => {
  test('should successfully log in', async ({ page }) => {
    try {
      await login(page);
      const currentUrl = page.url();
      
      // Should be redirected away from login
      expect(currentUrl).not.toContain('/login');
      console.log(`✅ Login successful! Redirected to: ${currentUrl}`);
    } catch (error: any) {
      // Take a screenshot for debugging
      await page.screenshot({ path: 'test-results/login-failed.png', fullPage: true });
      throw error;
    }
  });
});


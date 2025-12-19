import { test, expect } from '@playwright/test';

/**
 * Example E2E tests for Viziqo
 * 
 * These tests verify basic page navigation and structure.
 * 
 * To run these tests:
 * 1. Start your dev server: pnpm dev
 * 2. Run tests: pnpm test:e2e
 */

test('should load home/login page', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // Check if page loads (should redirect to login or show login)
  // The app likely redirects to /login or shows login page
  await expect(page).toHaveURL(/login|dashboard/i);
});

test('should navigate to login page', async ({ page }) => {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  
  // Check if login form is visible
  // The login page has email input with placeholder "you@example.com"
  const emailInput = page.getByPlaceholder(/you@example.com/i);
  const passwordInput = page.getByPlaceholder(/enter your password/i);
  
  await expect(emailInput.or(passwordInput).first()).toBeVisible();
  
  // Also check for the welcome heading
  await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
});

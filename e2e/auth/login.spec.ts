import { test, expect } from '@playwright/test';

test.describe('Login Flow', () => {
  test('should display login page', async ({ page }) => {
    await page.goto('/login');
    
    // Wait for page to load
    await page.waitForLoadState('networkidle');
    
    // Check if login form elements are visible
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
    await expect(page.getByPlaceholder(/you@example.com/i)).toBeVisible();
    await expect(page.getByPlaceholder(/enter your password/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });

  test('should show validation errors for empty form', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    
    // Try to submit empty form
    await page.getByRole('button', { name: /sign in/i }).click();
    
    // Wait a bit for validation to trigger
    await page.waitForTimeout(500);
    
    // Should show validation errors (zod/react-hook-form shows error messages)
    // Check for either email or password error
    const emailError = page.locator('text=/invalid email|email.*required/i');
    const passwordError = page.locator('text=/password.*required/i');
    
    // At least one error should be visible
    await expect(emailError.or(passwordError).first()).toBeVisible({ timeout: 2000 });
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    
    // Fill in invalid credentials
    await page.getByPlaceholder(/you@example.com/i).fill('invalid@example.com');
    await page.getByPlaceholder(/enter your password/i).fill('wrongpassword');
    await page.getByRole('button', { name: /sign in/i }).click();
    
    // Wait for API response and error toast/message
    // The error might appear as a toast notification or inline error
    // Adjust selector based on your toast implementation (sonner, etc.)
    await expect(
      page.locator('text=/invalid|incorrect|error|failed/i').first()
    ).toBeVisible({ timeout: 10000 });
  });
});

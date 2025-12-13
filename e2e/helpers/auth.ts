import { Page } from '@playwright/test';

// Get environment variables (works in Node.js context where Playwright runs)
const getEnv = (key: string, defaultValue: string): string => {
  try {
    // @ts-ignore - process is available in Node.js runtime
    return process.env[key] || defaultValue;
  } catch {
    return defaultValue;
  }
};

/**
 * Helper function to log in a user
 * 
 * IMPORTANT: You need to create a test user in your database first!
 * 
 * Option 1: Create via registration endpoint or seed script
 * Option 2: Set environment variables:
 *   - TEST_USER_EMAIL=your-test-email@example.com
 *   - TEST_USER_PASSWORD=your-test-password
 * 
 * Default credentials (update these if needed):
 *   - Email: patelankit1216@gmail.com
 *   - Password: Ankit@1612
 */
export async function login(
  page: Page,
  email: string = getEnv('TEST_USER_EMAIL', 'patelankit1216@gmail.com'),
  password: string = getEnv('TEST_USER_PASSWORD', 'Ankit@1612')
) {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  
  // Fill in login form
  await page.getByPlaceholder(/you@example.com/i).fill(email);
  await page.getByPlaceholder(/enter your password/i).fill(password);
  
  // Click sign in button
  const clickPromise = page.getByRole('button', { name: /sign in/i }).click();
  
  // Wait for navigation away from login page
  const navigationPromise = page.waitForURL(
    (url) => !url.pathname.includes('/login'),
    { timeout: 20000 }
  );
  
  try {
    await Promise.all([clickPromise, navigationPromise]);
  } catch (error) {
    // Navigation didn't happen - check if we're still on login page
    await page.waitForTimeout(3000); // Wait for error message
    
    const currentUrl = page.url();
    if (currentUrl.includes('/login')) {
      // Try to find error message
      const errorSelectors = [
        page.locator('text=/invalid|incorrect|error|failed|wrong|credentials/i'),
        page.locator('[role="alert"]'),
        page.locator('[data-sonner-toast]'),
        page.locator('[data-sonner-toast]').locator('text=/error|failed/i'),
      ];
      
      for (const errorElement of errorSelectors) {
        const isVisible = await errorElement.first().isVisible({ timeout: 2000 }).catch(() => false);
        if (isVisible) {
          const errorText = await errorElement.first().textContent().catch(() => 'Unknown error');
          throw new Error(`Login failed: ${errorText.trim()}`);
        }
      }
      
      throw new Error(
        `Login failed - still on login page. ` +
        `Email: ${email}. ` +
        `Please verify the user exists in the database.`
      );
    }
    // If we're not on login page, login succeeded
  }
  
  // Verify we're logged in
  const currentUrl = page.url();
  if (currentUrl.includes('/login')) {
    throw new Error(`Login failed - still on login page. Email: ${email}`);
  }
  
  // Success! Wait a moment for auth state to be set
  await page.waitForTimeout(1000);
  console.log(`✅ Login successful, redirected to: ${currentUrl}`);
}

/**
 * Helper function to check if user is logged in
 */
export async function isLoggedIn(page: Page): Promise<boolean> {
  // Check for elements that only appear when logged in
  const loggedInIndicators = [
    page.getByRole('heading', { name: /dashboard|campaigns|contacts/i }),
    page.locator('[data-testid="user-menu"]'),
    page.getByText(/logout|sign out/i),
    page.locator('nav'), // Navigation sidebar
  ];
  
  try {
    // Wait for any logged-in indicator
    await Promise.race(
      loggedInIndicators.map(locator => locator.waitFor({ timeout: 2000 }))
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Helper to log out
 */
export async function logout(page: Page) {
  // Find and click logout button
  const logoutButton = page
    .getByRole('button', { name: /logout|sign out/i })
    .or(page.locator('button:has-text("Logout")'))
    .first();
  
  if (await logoutButton.isVisible({ timeout: 2000 })) {
    await logoutButton.click();
    await page.waitForURL(/login/i, { timeout: 5000 });
  }
}

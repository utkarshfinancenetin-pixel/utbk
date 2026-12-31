import { test, expect } from '@playwright/test';

test.describe('Mobile Viewport Portal Accessibility & Responsive Layout', () => {
  test('renders mobile auth and disclosure views with zero horizontal overflow', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
    await expect(page.locator('#otpContact')).toBeVisible();
    const authOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2
    );
    expect(authOverflow).toBe(true);

    await page.goto('/lender-disclosures');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const discOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2
    );
    expect(discOverflow).toBe(true);
  });
});

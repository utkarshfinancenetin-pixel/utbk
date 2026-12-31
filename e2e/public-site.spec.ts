import { test, expect } from '@playwright/test';

test.describe('Preserved Public Website, Enquiries & Responsive Viewport', () => {
  test('Public website preservation, MSME enquiry, and print slip flow', async ({ page }, testInfo) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('header')).toContainText(/Utkarsh/i);

    const noHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2
    );
    expect(noHorizontalOverflow).toBe(true);

    await page.goto('/msme-loan');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/MSME/i);

    await page.goto('/online-loan-apply');
    await page.locator('#fullName').fill(`Playwright Borrower ${testInfo.project.name}`);
    await page.locator('#phone').fill('9876543219');
    await page.locator('#email').fill(`pw.pub.${Date.now()}@sandbox.test`);
    await page.locator('#city').fill('Ahmedabad');
    await page.locator('#loanType').selectOption('MSME Loan');
    await page.locator('#loanAmount').fill('500000');
    await page.locator('#monthlyIncome').fill('65000');
    await page.locator('#termsAccepted').check();

    await page.keyboard.press('Tab');
    await page.getByRole('button', { name: /Submit/i }).click();

    await expect(page).toHaveURL(/\/thank-you/);
    await expect(page.getByRole('button', { name: /Print \/ Save Slip/i })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });
});

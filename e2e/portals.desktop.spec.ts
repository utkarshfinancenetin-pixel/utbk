import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { test, expect } from '@playwright/test';

function generateBase32Totp(secretBase32: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secretBase32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  const key = Buffer.from(bytes);
  const step = Math.floor(Date.now() / 1000 / 30);
  const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(step / 0x100000000), 0);
  msg.writeUInt32BE(step >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const code =
    (((hmac[offset]! & 0x7f) << 24) |
      ((hmac[offset + 1]! & 0xff) << 16) |
      ((hmac[offset + 2]! & 0xff) << 8) |
      (hmac[offset + 3]! & 0xff)) %
    1_000_000;
  return String(code).padStart(6, '0');
}

test.describe('Desktop Cross-Portal Workflow', () => {
  const dbUrl =
    process.env.DATABASE_URL ||
    'postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance';
  let adminEmail = '';
  let adminMfaSecret = '';
  const sharedPass = 'E2eStrong!2026';

  test.beforeAll(() => {
    adminEmail = `e2eadmin.${Date.now()}@sandbox.test`;
    const out = execFileSync('corepack', ['pnpm', '--filter', '@utkarsh/db', 'bootstrap:admin'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: dbUrl,
        BOOTSTRAP_ADMIN_EMAIL: adminEmail,
        BOOTSTRAP_ADMIN_PASSWORD: sharedPass,
        BOOTSTRAP_ADMIN_NAME: 'E2E Super Admin',
      },
    });
    const jsonLine = out
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.startsWith('{') && l.includes('bootstrap_admin_created'));
    if (!jsonLine) {
      throw new Error(`Unexpected bootstrap:admin output: ${out}`);
    }
    const parsed = JSON.parse(jsonLine) as { otpauthUri?: string };
    const secretMatch = parsed.otpauthUri?.match(/secret=([A-Z2-7]+)/);
    if (!secretMatch?.[1]) {
      throw new Error('Could not parse MFA secret from bootstrap:admin output');
    }
    adminMfaSecret = secretMatch[1];
  });

  test('End-to-end Customer multi-step submit without fee -> Admin MFA login, review & internal note isolation', async ({
    browser,
  }) => {
    const custContext = await browser.newContext();
    const custPage = await custContext.newPage();

    const ts = Date.now();
    const custEmail = `pw.cust.${ts}@sandbox.test`;
    const custMobile = `98${String(ts).slice(-8)}`;
    await custPage.goto('/auth/register');
    await custPage.locator('#regName').fill('Playwright Applicant');
    await custPage.locator('#regEmail').fill(custEmail);
    await custPage.locator('#regMobile').fill(custMobile);
    await custPage.locator('#regPassword').fill('CustSecure!2026');
    await custPage.getByRole('button', { name: /Create Customer Account/i }).click();

    await expect(custPage).toHaveURL(/\/customer\/dashboard/);

    await custPage.goto('/customer/applications/new');
    await custPage.locator('#newAppAmount').fill('450000');
    await custPage.locator('#newAppTenure').fill('36');
    await custPage.getByRole('button', { name: /Save Draft & Continue to Step 1/i }).click();
    await expect(custPage).toHaveURL(/\/customer\/applications\/.+\/edit\/1/);

    await custPage.locator('#st1Purpose').fill('Working Capital Expansion');
    await custPage.getByRole('button', { name: /Save & Continue/i }).click();
    await expect(custPage).toHaveURL(/\/edit\/2/);

    await custPage.locator('#st2Name').fill('Playwright Applicant');
    await custPage.getByLabel(/at least 21 years old/i).check();
    await custPage.getByRole('button', { name: /Save & Continue/i }).click();
    await expect(custPage).toHaveURL(/\/edit\/3/);

    await custPage.locator('#st3State').selectOption('GJ');
    await custPage.locator('#st3Pin').fill('380008');
    await expect(custPage.locator('#st3Dist option').nth(1)).toBeAttached();
    await custPage.locator('#st3Dist').selectOption({ index: 1 });
    await custPage.getByRole('button', { name: /Save & Continue/i }).click();
    await expect(custPage).toHaveURL(/\/edit\/4/);

    await custPage.locator('#st4Cat').selectOption('Business Owner');
    await custPage.locator('#st4Udyam').fill('UDYAM-GJ-01-0000999');
    await custPage.getByRole('button', { name: /Save & Continue/i }).click();
    await expect(custPage).toHaveURL(/\/edit\/5/);

    await custPage.getByRole('button', { name: /Save & Continue/i }).click();
    await expect(custPage).toHaveURL(/\/edit\/6/);

    await custPage.getByLabel(/confirm the provided details are accurate/i).check();
    await custPage.getByRole('button', { name: /Submit Application \(Zero Fee\)/i }).click();

    await expect(custPage).toHaveURL(/\/customer\/applications\/.+\/track/);
    await expect(custPage.getByText('Submitted for Intake Review', { exact: true }).first()).toBeVisible();
    await expect(custPage.getByRole('button', { name: /Print \/ Save/i })).toBeVisible();

    await custPage.goto('/customer/payments');
    await expect(custPage.locator('text=No payment due').first()).toBeVisible();

    await custPage.goto('/customer/support');
    await custPage.getByRole('button', { name: /Raise Support Ticket/i }).click();
    await custPage.getByPlaceholder(/Brief summary of your question or grievance/i).fill('E2E Support Clarification');
    await custPage.getByPlaceholder(/Explain how we can help/i).fill('Checking Udyam turnover proof requirements.');
    await custPage.getByRole('button', { name: /Submit Ticket/i }).click();
    await expect(custPage).toHaveURL(/\/customer\/support\/.+/);
    const ticketUrl = custPage.url();

    await custPage.goto('/admin/leads');
    await expect(custPage.locator('text=403 — Access Denied')).toBeVisible();

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await adminPage.goto('/auth/login');
    await adminPage.getByRole('tab', { name: /Password \/ Staff MFA/i }).click();
    await adminPage.locator('#loginIdentifier').fill(adminEmail);
    await adminPage.locator('#loginPassword').fill(sharedPass);
    await adminPage.locator('#loginTotp').fill(generateBase32Totp(adminMfaSecret));
    await adminPage.getByRole('button', { name: /^Sign In$/i }).click();

    await expect(adminPage).toHaveURL(/\/admin\/dashboard/);
    await expect(adminPage.locator('text=Executive Business Overview')).toBeVisible();
    await expect(adminPage.locator('text=Leads by State')).toBeVisible();

    const ticketId = ticketUrl.split('/').pop()!;
    await adminPage.goto(`/admin/support/${ticketId}`);
    const secretNote = `CONFIDENTIAL_E2E_INTERNAL_${Date.now()}`;
    await adminPage.getByPlaceholder(/Internal handoff or investigation note/i).fill(secretNote);
    await adminPage.getByRole('button', { name: /Save Internal Note/i }).click();
    await expect(adminPage.locator(`text=${secretNote}`)).toBeVisible();

    const publicReply = 'Customer-visible update: digital Udyam certificate suffices.';
    await adminPage.getByPlaceholder(/Write a clear, helpful customer update/i).fill(publicReply);
    await adminPage.getByRole('button', { name: /Send Reply to Customer/i }).click();
    await expect(adminPage.locator(`text=${publicReply}`)).toBeVisible();

    await custPage.goto(ticketUrl);
    await expect(custPage.locator(`text=${publicReply}`)).toBeVisible();
    await expect(custPage.locator(`text=${secretNote}`)).toHaveCount(0);

    await custContext.close();
    await adminContext.close();
  });
});

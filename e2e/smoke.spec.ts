import { test, expect, type Page } from '@playwright/test';

const stamp = Date.now();
const userA = { username: `e2e_a_${stamp}`, email: `e2e_a_${stamp}@test.dev`, password: 'Password123!' };
const userB = { username: `e2e_b_${stamp}`, email: `e2e_b_${stamp}@test.dev`, password: 'Password123!' };

async function register(page: Page, u: typeof userA) {
  await page.goto('/register');
  await page.getByLabel(/username/i).fill(u.username);
  await page.getByLabel(/email/i).fill(u.email);
  await page.getByLabel(/password/i).first().fill(u.password);
  await page.getByLabel(/confirm/i).fill(u.password);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /register|sign up|create/i }).click();
  await expect(page).not.toHaveURL(/register/, { timeout: 15_000 });
}

test('register, create room, join second context, chat round-trip', async ({ browser }) => {
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

  await register(pageA, userA);
  await register(pageB, userB);

  // A creates a public room
  await pageA.goto('/rooms');
  await pageA.getByRole('button', { name: /create/i }).click();
  await pageA.getByLabel(/name/i).first().fill('E2E Room');
  await pageA.getByRole('button', { name: /create room/i }).click();
  await expect(pageA).toHaveURL(/\/room\//, { timeout: 15_000 });
  const roomUrl = pageA.url();

  // B joins via the same URL
  await pageB.goto(roomUrl);
  await pageB.waitForTimeout(2000);

  // Chat round-trip: A sends, B sees it (requires chat enabled)
  await pageA.getByPlaceholder(/message/i).fill('hello from e2e');
  await pageA.keyboard.press('Enter');
  await expect(pageB.getByText('hello from e2e')).toBeVisible({ timeout: 10_000 });

  await ctxA.close();
  await ctxB.close();
});

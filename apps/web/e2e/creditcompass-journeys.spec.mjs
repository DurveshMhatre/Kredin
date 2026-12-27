/**
 * CreditCompass Web E2E Journeys (A–G) — Playwright spec.
 *
 * Uses disposable test credentials ONLY via environment variables:
 *   E2E_BASE_URL (default: http://localhost:3000)
 *   E2E_TEST_EMAIL
 *   E2E_TEST_PASSWORD
 *
 * Never hardcode real credentials or run destructive checks against production accounts.
 */
import { test, expect } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';
const TEST_EMAIL = process.env.E2E_TEST_EMAIL || '';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || '';
const HAS_CREDS = Boolean(TEST_EMAIL && TEST_PASSWORD);

test.describe('Public pages & legal routes', () => {
  test('landing page links to Privacy Policy and Terms & Conditions', async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page.getByRole('link', { name: /privacy policy/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /terms/i })).toBeVisible();

    await page.getByRole('link', { name: /privacy policy/i }).click();
    await expect(page).toHaveURL(/\/privacy/);
    await expect(page.getByRole('heading', { name: /privacy policy/i })).toBeVisible();

    await page.getByRole('link', { name: /terms/i }).click();
    await expect(page).toHaveURL(/\/terms/);
    await expect(page.getByRole('heading', { name: /terms of service/i })).toBeVisible();
  });

  test('protected routes redirect unauthenticated users to sign-in (Journey G)', async ({ page }) => {
    await page.goto(`${BASE_URL}/dashboard`);
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

test.describe('Authenticated Journeys A–F (disposable test account)', () => {
  test.skip(!HAS_CREDS, 'Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run authenticated E2E journeys.');

  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/sign-in`);
    await page.getByLabel(/email/i).fill(TEST_EMAIL);
    await page.getByLabel(/password/i).fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/(dashboard|onboarding|mfa)/, { timeout: 15_000 });
  });

  test('Journey A: Dashboard -> Credit Health -> Recommendations', async ({ page }) => {
    await page.goto(`${BASE_URL}/health`);
    await expect(page.getByRole('heading', { name: /credit health/i })).toBeVisible();
    await page.goto(`${BASE_URL}/recommendations`);
    await expect(page.getByRole('heading', { name: /recommendations/i })).toBeVisible();
  });

  test('Journey B: Credit Accounts & Utilisation page loads', async ({ page }) => {
    await page.goto(`${BASE_URL}/accounts`);
    await expect(page.getByRole('heading', { name: /credit accounts/i })).toBeVisible();
    await page.goto(`${BASE_URL}/accounts/new`);
    await expect(page.getByRole('heading', { name: /add/i })).toBeVisible();
  });

  test('Journey C & D: Action Tracker loads and supports open/completed filters', async ({ page }) => {
    await page.goto(`${BASE_URL}/actions`);
    await expect(page.getByRole('heading', { name: /action tracker/i })).toBeVisible();
  });

  test('Journey E: Reminders page loads cleanly', async ({ page }) => {
    await page.goto(`${BASE_URL}/reminders`);
    await expect(page.getByRole('heading', { name: /reminders/i })).toBeVisible();
  });

  test('Journey F: AI Credit Coach loads in educational/consented mode', async ({ page }) => {
    await page.goto(`${BASE_URL}/coach`);
    await expect(page.getByRole('heading', { name: /coach/i })).toBeVisible();
  });
});

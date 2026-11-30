import { test, expect } from '@playwright/test';

test('AtlasWMS frontend loads successfully', async ({ page }) => {
  await page.goto('http://localhost:3000/');

  await expect(page.locator('body')).toBeVisible();
  await expect(page.locator('body')).not.toBeEmpty();
});
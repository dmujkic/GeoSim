import { expect, test } from '@playwright/test';

test('real content: the game can be played in Croatian, and the language changed in the middle of it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Hrvatski' }).check();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hr');
  await page.getByRole('button', { name: 'Počni u rujnu 1945.' }).click();
  await expect(page.getByRole('heading', { name: 'Što učiniti s carem' })).toBeVisible();
  await page.getByRole('button', { name: /Zadrži cara/ }).click();
  await page.getByRole('button', { name: 'Potvrdi' }).click();
  await expect(page.getByText('Hirohito surađuje s okupacijskom vlašću.')).toBeVisible();

  await page.getByRole('button', { name: 'Postavke' }).click();
  await page.getByRole('radio', { name: 'English' }).check();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('Hirohito cooperates with the occupation.')).toBeVisible();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'The Marshall mission to China' })).toBeVisible();
});

import { expect, test } from '@playwright/test';

test('plays the seed event from the start screen to the phase report', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'GeoSim' })).toBeVisible();
  await expect(page.getByText('Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0')).toBeVisible();
  await expect(page.locator('.credits')).toBeInViewport();

  await page.getByRole('button', { name: 'Begin in September 1945' }).click();
  await expect(page.locator('.top-bar .date')).toHaveText('June 1948');
  await expect(page.getByRole('heading', { name: 'Berlin Blockade' })).toBeVisible();
  await expect(page.locator('.badge-draft')).toBeVisible();
  expect(await page.locator('path.unit').count()).toBeGreaterThan(100);
  await expect(page.locator('circle.crisis-marker')).toHaveCount(1);

  await page.getByRole('button', { name: 'Read the full context ⤢' }).click();
  await expect(page.getByText('Why now?')).toBeVisible();
  await expect(page.locator('.credits')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.locator('section.event-window.expanded')).toHaveCount(0);

  const airlift = page.getByRole('button', { name: /Organize an airlift/ });
  await airlift.click();
  await expect(page.getByRole('button', { name: 'Confirm' })).toBeFocused();
  await expect(airlift).toBeVisible();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('What really happened')).toBeVisible();

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Divergence from history: 0%')).toBeVisible();
  await expect(page.getByText('You followed history exactly.')).toBeVisible();
  await expect(page.locator('.credits')).toBeInViewport();
});

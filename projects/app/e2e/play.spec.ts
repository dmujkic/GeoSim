import { expect, test, type Page } from '@playwright/test';

/**
 * The credit line must be visible and not covered by any other element (it is fixed to the bottom,
 * so being "in the viewport" alone would not catch a full-screen view drawn on top of it).
 */
async function expectCreditUncovered(page: Page): Promise<void> {
  const credits = page.locator('.credits');
  await expect(credits).toBeVisible();
  const box = await credits.boundingBox();
  expect(box).not.toBeNull();
  const onTop = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest('.credits') !== null,
    [box!.x + box!.width / 2, box!.y + box!.height / 2] as const,
  );
  expect(onTop).toBe(true);
}

// Seed-dependent: this walks the single draft seed event (Berlin Blockade, June 1948).
// When plan 3 adds phase 1 events, update the expected first event, date and draft badge.
test('plays the seed event from the start screen to the phase report', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'GeoSim' })).toBeVisible();
  await expect(page.getByText('Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0')).toBeVisible();
  await expectCreditUncovered(page);

  await page.getByRole('button', { name: 'Begin in September 1945' }).click();
  await expect(page.locator('.top-bar .date')).toHaveText('June 1948');
  await expect(page.getByRole('heading', { name: 'Berlin Blockade' })).toBeVisible();
  await expect(page.locator('.badge-draft')).toBeVisible();
  // The map loads separately from the content, so wait for it rather than counting once.
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await expect(page.locator('circle.crisis-marker')).toHaveCount(1);

  await page.getByRole('button', { name: 'Read the full context ⤢', exact: true }).click();
  await expect(page.getByText('Why now?')).toBeVisible();
  await expectCreditUncovered(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('section.event-window.expanded')).toHaveCount(0);

  const airlift = page.getByRole('button', { name: /Organize an airlift/ });
  await airlift.click();
  const confirm = page.getByRole('button', { name: 'Confirm', exact: true });
  await expect(confirm).toBeFocused();
  await expect(airlift).toBeVisible();
  await confirm.click();
  await expect(page.getByText('What really happened')).toBeVisible();

  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByText('Divergence from history: 0%')).toBeVisible();
  await expect(page.getByText('You followed history exactly.')).toBeVisible();
  await expectCreditUncovered(page);
});

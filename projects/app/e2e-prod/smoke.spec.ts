import { expect, test } from '@playwright/test';

test('the production bundle starts under the Pages base path', async ({ page }) => {
  const errors: string[] = [];
  const failed: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });

  const content = page.waitForResponse((r) => r.url().endsWith('/GeoSim/content/content.json'));
  await page.goto('./');
  expect((await content).ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'GeoSim', level: 1 })).toBeVisible();
  await expect(page.getByText('Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0')).toBeVisible();

  // Production content holds only ai-verified events, so phase 1 may not be playable yet.
  const begin = page.getByRole('button', { name: /^Begin in / });
  await expect(begin).toBeVisible();
  if (await begin.isEnabled()) {
    await begin.click();
    await expect(page.locator('app-event-window h2')).toBeVisible();
    await expect(page.locator('.badge-draft')).toHaveCount(0);
    await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
    await page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Start screen' }).click();
  } else {
    await expect(page.getByText('No events are ready for this phase yet. Check back soon.').first()).toBeVisible();
    expect((await page.request.get('map/borders-1945-1949.topo.json')).ok()).toBe(true);
  }

  await page.getByRole('button', { name: 'About our research' }).click();
  await expect(page.getByRole('dialog', { name: 'About' })).toContainText('CShapes 2.0');
  expect((await page.request.get('map/NOTICE.md')).ok()).toBe(true);

  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});

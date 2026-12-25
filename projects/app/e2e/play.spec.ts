import { expect, test, type Page } from '@playwright/test';
import { useFixtureContent } from './fixture-content';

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

// The UI-mechanics tests below run on a fixed bundle (fixture-content.ts), not on the real content.
test.beforeEach(async ({ page }, testInfo) => {
  if (!testInfo.title.startsWith('real content:')) await useFixtureContent(page);
});

async function begin(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Begin in September 1945' }).click();
  await expect(page.getByRole('heading', { name: 'Berlin Blockade' })).toBeVisible();
}

async function decide(page: Page, option: RegExp): Promise<void> {
  await page.getByRole('button', { name: option }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('What really happened')).toBeVisible();
}

/** Goes to the start screen. The save list showing proves only that some save exists; callers wait for the specific save state they need. */
async function toStartScreen(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Start screen' }).click();
  await expect(page.getByRole('heading', { name: 'Your saves' })).toBeVisible();
}

test('plays the fixture event from the start screen to the phase report', async ({ page }) => {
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

test('a save survives a page reload', async ({ page }) => {
  await begin(page);
  await toStartScreen(page);
  await page.reload();
  await page.getByRole('button', { name: 'Resume Phase 1: The postwar settlement' }).click();
  await expect(page.getByRole('heading', { name: 'Berlin Blockade' })).toBeVisible();
  await expect(page.locator('.top-bar .date')).toHaveText('June 1948');

  await decide(page, /Organize an airlift/);
  await toStartScreen(page);
  await expect(page.getByRole('button', { name: 'View the report of Phase 1: The postwar settlement' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'View the report of Phase 1: The postwar settlement' }).click();
  await expect(page.getByText(/followed history exactly\./)).toBeVisible();
});

test('a diverged path shows up in the report', async ({ page }) => {
  await begin(page);
  await decide(page, /Force an armed convoy through/);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByText(/Divergence from history: [1-9]\d*%/)).toBeVisible();
  await expect(page.getByText('you chose “Force an armed convoy through”; history chose “Organize an airlift”')).toBeVisible();
});

test('a timeline can be exported, deleted and imported again', async ({ page }) => {
  await begin(page);
  await decide(page, /Organize an airlift/);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export my timeline' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^geosim-phase1-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await download.path();

  await page.locator('.report-actions').getByRole('button', { name: 'Start screen' }).click();
  await page.getByRole('button', { name: 'Delete Phase 1: The postwar settlement' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your saves' })).toHaveCount(0);

  await page.getByLabel('Import a timeline file').setInputFiles(file);
  await expect(page.getByText(/followed history exactly\./)).toBeVisible();
});

test('Tab stays inside a dialog, and closing one opened from the map returns focus to the page', async ({ page }) => {
  await begin(page);
  await expect.poll(() => page.locator('path.unit.has-country').count()).toBeGreaterThan(0);
  await page.locator('path.unit.has-country').first().click({ force: true });
  await expect(page.getByRole('dialog')).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(i < 8 ? 'Tab' : 'Shift+Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null)).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#event-title')).toBeFocused();
});

test('a broken import file gets a clear message', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Import a timeline file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });
  const dialog = page.getByRole('dialog', { name: 'This file could not be imported' });
  await expect(dialog).toContainText('This file is not a GeoSim timeline');
  await expectCreditUncovered(page);
});

test('settings persist, scale the text and can mark the historical option', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.getByLabel('Larger').check();
  await dialog.getByLabel('Show which option history took, before I choose').check();
  await expectCreditUncovered(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();

  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20.8px');
  await page.getByRole('button', { name: 'Begin in September 1945' }).click();
  await expect(page.locator('.option', { hasText: 'Organize an airlift' }).locator('.historical')).toBeVisible();
});

test('the country panel opens from the keyboard and from the map', async ({ page }) => {
  await begin(page);
  const countries = page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Countries' });
  await countries.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Countries' }).getByRole('button', { name: 'United States' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'United States' })).toContainText('Bloc');
  await page.keyboard.press('Escape');
  await expect(countries).toBeFocused();

  await expect.poll(() => page.locator('path.unit.has-country').count()).toBeGreaterThan(0);
  await page.locator('path.unit.has-country').first().click({ force: true });
  await expect(page.getByRole('dialog')).toContainText('Bloc');
});

test('at larger text a dialog stops above the credit line', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.getByLabel('Larger').check();
  await expectCreditUncovered(page);
  const creditsTop = (await page.locator('.credits').boundingBox())!.y;
  for (const selector of ['.dialog-backdrop', '.dialog']) {
    const box = (await page.locator(selector).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(creditsTop + 1);
  }
});

test.describe('on a short desktop window', () => {
  test.use({ viewport: { width: 1280, height: 600 } });

  // Uses the real content: its event tiles are tall enough to overflow a short window.
  test('real content: the game fits the window and only the side column scrolls', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^Begin in / }).click();
    await expect(page.locator('app-event-window h2')).toBeVisible();
    await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
    const sizes = await page.evaluate(() => ({ page: document.scrollingElement!.scrollHeight, window: innerHeight }));
    expect(sizes.page).toBeLessThanOrEqual(sizes.window);
    await expectCreditUncovered(page);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the event tile is a bottom sheet above the credit line', async ({ page }) => {
    await begin(page);
    const side = page.locator('.side');
    expect(await side.evaluate((e) => getComputedStyle(e).position)).toBe('fixed');
    const box = await side.boundingBox();
    const credits = await page.locator('.credits').boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(credits!.y + 1);
    await expectCreditUncovered(page);
    await page.getByRole('button', { name: 'Read the full context ⤢', exact: true }).click();
    await expect(page.locator('section.event-window.expanded')).toBeVisible();
    await expectCreditUncovered(page);
  });

  test('real content: each panel of the sheet opens at its top', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^Begin in / }).click();
    const inSheet = async (heading: string) => {
      const title = page.locator(heading);
      await expect(title).toBeFocused();
      await expect.poll(async () => (await title.boundingBox())!.y - (await page.locator('.side').boundingBox())!.y).toBeGreaterThanOrEqual(0);
    };
    await inSheet('#event-title');
    await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await inSheet('#result-title');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await inSheet('#event-title');
  });

  test('the About dialog leaves the wrapped credit line uncovered', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'About' }).click();
    await expect(page.getByRole('dialog', { name: 'About', exact: true })).toBeVisible();
    expect((await page.locator('.credits').boundingBox())!.height).toBeGreaterThan(40);
    await expectCreditUncovered(page);
    const creditsTop = (await page.locator('.credits').boundingBox())!.y;
    const dialog = (await page.locator('.dialog').boundingBox())!;
    expect(dialog.y + dialog.height).toBeLessThanOrEqual(creditsTop + 1);
  });

  test('the expanded event window stops above the credit line', async ({ page }) => {
    await begin(page);
    await page.getByRole('button', { name: 'Read the full context ⤢', exact: true }).click();
    const expanded = page.locator('section.event-window.expanded');
    await expect(expanded).toBeVisible();
    const box = (await expanded.boundingBox())!;
    const creditsTop = (await page.locator('.credits').boundingBox())!.y;
    expect(box.y + box.height).toBeLessThanOrEqual(creditsTop + 1);
    await expectCreditUncovered(page);
  });
});

/** Real content: turn on the historical marker, then always take the historical option until the phase report. */
async function showHistoricalOption(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog', { name: 'Settings' }).getByLabel('Show which option history took, before I choose').check();
  await page.keyboard.press('Escape');
}

async function followHistoryToReport(page: Page): Promise<void> {
  const report = page.getByText(/Divergence from history: \d+%/);
  for (let decisions = 0; decisions < 60; decisions++) {
    const others = page.getByRole('heading', { name: 'Meanwhile in the world' });
    await expect(page.locator('app-event-window h2').or(report).or(others)).toBeVisible();
    if (await report.isVisible()) break;
    if (await others.isVisible()) {
      const before = await page.locator('.reports-panel').textContent();
      await page.locator('.reports-panel').getByRole('button', { name: 'Continue', exact: true }).click();
      // Read in one step: a panel that goes away between a check and a read would be waited for until the test times out.
      await expect.poll(async () => (await page.locator('.reports-panel').allTextContents()).join()).not.toBe(before);
      continue;
    }
    await page.locator('button.option', { has: page.locator('.historical') }).click();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(page.getByText('What really happened')).toBeVisible();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
  }
  await expect(page.getByText('Divergence from history: 0%')).toBeVisible();
  await expect(page.getByText(/followed history exactly\./)).toBeVisible();
}

test('real content: following history through phase 1 and on into phase 2 stays on history', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: /^Begin in / }).click();
  await followHistoryToReport(page);

  await page.getByRole('button', { name: /^Continue to .* with my world$/ }).click();
  await expect(page.locator('.top-bar .phase')).toContainText('The hot edges');
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 2 started from history follows history exactly', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1950' }).click();
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 3 started from history follows history exactly', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1956' }).click();
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 2 started from history continues into phase 3 on history', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1950' }).click();
  await followHistoryToReport(page);
  await page.getByRole('button', { name: /^Continue to .* with my world$/ }).click();
  await expect(page.locator('.top-bar .phase')).toContainText('Thaw and brinkmanship');
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 4 started from history follows history exactly', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1963' }).click();
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 3 started from history continues into phase 4 on history', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1956' }).click();
  await followHistoryToReport(page);
  await page.getByRole('button', { name: /^Continue to .* with my world$/ }).click();
  await expect(page.locator('.top-bar .phase')).toContainText('Upheaval');
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 5 started from history follows history exactly', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1973' }).click();
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 4 started from history continues into phase 5 on history', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1963' }).click();
  await followHistoryToReport(page);
  await page.getByRole('button', { name: /^Continue to .* with my world$/ }).click();
  await expect(page.locator('.top-bar .phase')).toContainText('Détente and its cracks');
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 6 started from history continues into phase 7 on history', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1980' }).click();
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
  await page.getByRole('button', { name: /^Continue to .* with my world$/ }).click();
  await expect(page.locator('.top-bar .phase')).toContainText('After the Cold War');
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: phase 7 started from history continues into phase 8 on history, to the end of the game', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1992' }).click();
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
  await page.getByRole('button', { name: /^Continue to .* with my world$/ }).click();
  await expect(page.locator('.top-bar .phase')).toContainText('The new century');
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
  await expect(page.getByRole('heading', { name: 'Looking back: 1992–2011' })).toBeVisible();
  await expect(page.getByText('followed history every time')).toBeVisible();
  await expect(page.getByText('This was the last phase: the game ends here.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Continue to / })).toHaveCount(0);
});

test('real content: phase 5 started from history continues into phase 6 on history', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('button', { name: 'Start from history in January 1973' }).click();
  await followHistoryToReport(page);
  await page.getByRole('button', { name: /^Continue to .* with my world$/ }).click();
  await expect(page.locator('.top-bar .phase')).toContainText('Endgame');
  await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
  await followHistoryToReport(page);
});

test('real content: playing as the United States, the others follow history as long as the player does', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('radio', { name: /The United States/ }).check();
  await page.getByRole('button', { name: /^Begin in / }).click();
  await expect(page.locator('app-event-window .decider')).toContainText('United States');
  await followHistoryToReport(page);
  await page.locator('.report-actions').getByRole('button', { name: 'Start screen' }).click();
  await expect(page.locator('.save-name').first()).toContainText('as the United States');
});

test('real content: playing as the Soviet Union, only Moscow decides, and Washington follows history as long as the player does', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await showHistoricalOption(page);
  await page.getByRole('radio', { name: /The Soviet Union/ }).check();
  await page.getByRole('button', { name: /^Begin in / }).click();
  // Washington decides twice before Moscow's first decision.
  await expect(page.getByRole('heading', { name: 'Meanwhile in the world' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.locator('app-event-window .decider')).toContainText('Soviet Union');
  await followHistoryToReport(page);
  await page.locator('.report-actions').getByRole('button', { name: 'Start screen' }).click();
  await expect(page.locator('.save-name').first()).toContainText('as the Soviet Union');
});

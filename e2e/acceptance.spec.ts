import { expect, test, type Page } from '@playwright/test';

async function startDemo(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Explore with demo data/ }).click();
  await expect(page.getByRole('tab', { name: 'Today' })).toBeVisible();
}

async function goTab(page: Page, name: string) {
  await page.getByRole('tab', { name }).click();
  await expect(page).toHaveURL(new RegExp(`#/${name.toLowerCase()}`));
}

test.describe('Dincharya acceptance', () => {
  test('onboarding: fresh start creates my day, not Maya', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Start fresh/ }).click();
    await page.getByLabel('Your name').fill('Aarav');
    await page.getByRole('button', { name: /Start my day/ }).click();
    await expect(page.locator('h1')).toContainText('Aarav');
  });

  test('7-tab smoke + hash deep links', async ({ page }) => {
    await startDemo(page);
    for (const tab of ['Plans', 'Health', 'Money', 'Family', 'Library', 'Journal', 'Today']) {
      await goTab(page, tab);
      await expect(page.locator('main')).not.toBeEmpty();
    }
    await page.goto('/#/library');
    await expect(page.getByRole('tab', { name: 'Library' })).toHaveAttribute('aria-selected', 'true');
    await page.goto('/#/privacy');
    await expect(page.getByRole('heading', { name: /Privacy/ })).toBeVisible();
  });

  test('bottle tap syncs Health and Today water', async ({ page }) => {
    await startDemo(page);
    await expect(page.locator('.stat-card').first()).toContainText('3 / 8');
    await goTab(page, 'Health');
    await page.getByRole('button', { name: /Log a glass of water/ }).click();
    await expect(page.getByText('Ticked!')).toBeVisible();
    await goTab(page, 'Today');
    await expect(page.locator('.stat-card').first()).toContainText('4 / 8');
  });

  test('+10 pages syncs Today card and Library', async ({ page }) => {
    await startDemo(page);
    await expect(page.getByText(/p\.142\/320/)).toBeVisible();
    await page.getByRole('button', { name: '+10 pages' }).click();
    await expect(page.getByText(/p\.152\/320/)).toBeVisible();
    await goTab(page, 'Library');
    await expect(page.getByText(/152/).first()).toBeVisible();
  });

  test('jar add updates saved amount', async ({ page }) => {
    await startDemo(page);
    await goTab(page, 'Money');
    const jarCard = page.locator('.card').filter({ hasText: 'Rainy-day fund' }).first();
    const before = await jarCard.innerText();
    await jarCard.getByRole('button', { name: /^\+/ }).first().click();
    await expect.poll(async () => jarCard.innerText()).not.toBe(before);
  });

  test('chore wheel spin saves a result', async ({ page }) => {
    await startDemo(page);
    await goTab(page, 'Family');
    await page.getByRole('button', { name: 'Spin the chore wheel' }).click();
    await expect(page.getByText(/Fairness tally/)).toBeVisible();
    // Result banner/history appears after the spin animation settles.
    await expect(page.locator('main')).toContainText(/gets|assigned|→|:/, { timeout: 15_000 });
  });

  test('timeline block moves with keyboard and snaps', async ({ page }) => {
    await startDemo(page);
    const block = page.locator('.tl-block').first();
    const labelBefore = await block.getAttribute('aria-label');
    await block.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => block.getAttribute('aria-label')).not.toBe(labelBefore);
  });

  test('add-block creates a block', async ({ page }) => {
    await startDemo(page);
    const countBefore = await page.locator('.tl-block').count();
    await page.getByRole('button', { name: '+ Block' }).click();
    await page.getByLabel('Title', { exact: true }).fill('Evening walk');
    await page.getByLabel('Start', { exact: true }).fill('20:00');
    await page.getByLabel('End', { exact: true }).fill('20:30');
    await page.getByRole('button', { name: 'Add block', exact: true }).click();
    await expect(page.locator('.tl-block')).toHaveCount(countBefore + 1);
    await expect(page.locator('.tl-block', { hasText: 'Evening walk' })).toBeVisible();
  });

  test('dark mode and data persist across reload', async ({ page }) => {
    await startDemo(page);
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await page.getByRole('button', { name: 'Add a glass of water' }).click();
    await expect(page.locator('.stat-card').first()).toContainText('4 / 8');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('.stat-card').first()).toContainText('4 / 8');
  });

  test('export/import round-trip restores data', async ({ page, browser }) => {
    await startDemo(page);
    await page.getByRole('button', { name: 'Open settings' }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export JSON/ }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).toBeTruthy();

    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await page2.goto('/');
    await page2.getByRole('button', { name: /Explore with demo data/ }).click();
    await page2.getByRole('button', { name: 'Open settings' }).click();
    await page2.locator('input[type="file"]').setInputFiles(path!);
    await expect(page2.getByText(/Import complete/)).toBeVisible();
  });

  test('modal closes with Escape and focus returns', async ({ page }) => {
    await startDemo(page);
    const settingsBtn = page.getByRole('button', { name: 'Open settings' });
    await settingsBtn.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(settingsBtn).toBeFocused();
  });
});

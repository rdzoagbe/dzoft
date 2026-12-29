import { test, expect } from '@playwright/test';

test('plombier demo: every service tile is a link to the quote form', async ({page}) => {
  await page.goto('demos/plombier/', {waitUntil: 'domcontentloaded'});
  const tiles = page.locator('a.svc[href="#devis"]');
  await expect(tiles).toHaveCount(6);
  await tiles.first().click();
  await expect(page).toHaveURL(/#devis$/);
  await expect(page.locator('#devis')).toBeInViewport();
});

test('admin auth: forgot-password and back are keyboard-operable buttons', async ({page}) => {
  await page.goto('admin/', {waitUntil: 'domcontentloaded'});
  await page.locator('#email-signin-summary').click();
  const forgot = page.locator('#go-forgot');
  await expect(forgot).toHaveJSProperty('tagName', 'BUTTON');
  await forgot.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#f-forgot')).toBeVisible();
  const back = page.locator('#f-forgot .go-login');
  await expect(back).toHaveJSProperty('tagName', 'BUTTON');
  await back.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#f-login')).toBeVisible();
});

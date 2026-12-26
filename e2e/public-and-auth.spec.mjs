import { test, expect } from '@playwright/test';

function captureScriptFailures(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  return () => expect(errors, 'Unexpected browser JavaScript errors').toEqual([]);
}

async function noHorizontalOverflow(page) {
  // The standard mobile design should not force horizontal page scrolling.
  const metrics = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth
  }));
  expect(metrics.document, 'Page extends beyond the viewport').toBeLessThanOrEqual(metrics.viewport + 4);
}

test('French homepage renders the hero, imagery, public navigation and quote link', async ({page}) => {
  const assertNoScripts = captureScriptFailures(page);
  await page.goto('', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('h1').first()).toContainText('Des sites');
  await expect(page.locator('.studio-brand')).toBeVisible();
  await expect(page.locator('.hero-actions a[href="devis.html"]')).toBeVisible();
  await expect(page.locator('.hero-screen img')).toBeVisible();
  await expect.poll(() => page.locator('.hero-screen img').evaluate(img => img.complete && img.naturalWidth > 0)).toBeTruthy();
  await expect(page.locator('main')).toBeVisible();
  await noHorizontalOverflow(page);
  assertNoScripts();
});

test('English website uses the correct navigation and quote page', async ({page}) => {
  const assertNoScripts = captureScriptFailures(page);
  await page.goto('en/', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('h1').first()).toContainText('Websites');
  await expect(page.locator('.hero-actions a[href="quote.html"]')).toBeVisible();
  await expect(page.locator('.studio-languages a[lang="en"]')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.hero-screen img')).toBeVisible();
  await noHorizontalOverflow(page);
  assertNoScripts();
});

test('The mobile menu opens, closes with Escape and preserves links', async ({page}, testInfo) => {
  test.skip(!testInfo.project.name.includes('mobile'), 'Mobile-only navigation');
  await page.goto('', {waitUntil: 'domcontentloaded'});
  const toggle = page.locator('#studio-menu');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#studio-navigation')).toHaveClass(/open/);
  await expect(page.locator('#studio-navigation a[href="services.html"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await noHorizontalOverflow(page);
});

test('Admin login and password-recovery screens work without granting access', async ({page}) => {
  const assertNoScripts = captureScriptFailures(page);
  await page.goto('admin/', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('#auth')).toBeVisible();
  await expect(page.locator('#f-login')).toBeVisible();
  await expect(page.locator('#l-email')).toBeVisible();
  await expect(page.locator('#magic-go')).toBeVisible();
  await expect(page.locator('#l-pass')).toBeHidden();
  await expect(page.locator('#app')).toBeHidden();
  await page.locator('#email-signin-summary').click();
  await expect(page.locator('#l-pass')).toBeVisible();
  await page.locator('#go-forgot').click();
  await expect(page.locator('#f-forgot')).toBeVisible();
  await expect(page.locator('#f-login')).toBeHidden();
  await page.locator('#f-forgot .go-login').click();
  await expect(page.locator('#f-login')).toBeVisible();
  await noHorizontalOverflow(page);
  assertNoScripts();
});

test('Client portal sign-in, sign-up and recovery remain reachable, without leaking private data', async ({page}) => {
  const assertNoScripts = captureScriptFailures(page);
  await page.goto('espace/', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('#s-auth')).toBeVisible();
  await expect(page.locator('#f-login')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await page.locator('button[data-go="f-signup"]').click();
  await expect(page.locator('#f-signup')).toBeVisible();
  await page.locator('#f-signup button[data-go="f-login"]').click();
  await expect(page.locator('#f-login')).toBeVisible();
  await page.locator('button[data-go="f-forgot"]').click();
  await expect(page.locator('#f-forgot')).toBeVisible();
  await noHorizontalOverflow(page);
  assertNoScripts();
});

test('Private client project page redirects an unauthenticated visitor to login', async ({page}) => {
  await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211', {waitUntil: 'domcontentloaded'});
  await expect(page).toHaveURL(/\/admin\/?(?:\?.*)?$/);
  await expect(page.locator('#f-login')).toBeVisible();
  await expect(page.locator('#jr-tasks-slot')).toHaveCount(0);
});


test('Admin login offers a magic link first and never probes passkey endpoints', async ({page}) => {
  const passkeyRequests=[];
  await page.route('**/auth/v1/passkeys/**', async route=>{
    passkeyRequests.push(route.request().url());
    await route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({
      code:'not_found',message:'Not Found'
    })});
  });
  const otpBodies=[]; const otpUrls=[];
  await page.route('**/auth/v1/otp*', async route=>{
    otpBodies.push(route.request().postDataJSON()); otpUrls.push(route.request().url());
    await route.fulfill({status:200,contentType:'application/json',body:'{}'});
  });
  await page.goto('admin/', {waitUntil:'domcontentloaded'});
  await expect(page.locator('#f-login')).toBeVisible();
  await expect(page.locator('#device-signin')).toHaveCount(0);
  await expect(page.locator('#email-signin-details')).not.toHaveAttribute('open','');
  await page.locator('#l-email').fill('owner@example.invalid');
  await page.locator('#magic-go').click();
  await expect(page.locator('#magic-sent')).toBeVisible();
  await expect(page.locator('#magic-resend')).toBeDisabled();
  expect(otpBodies).toHaveLength(1);
  expect(otpBodies[0].create_user).toBe(false);
  expect(otpBodies[0].options).toBeUndefined();
  expect(new URL(otpUrls[0]).searchParams.get('redirect_to')).toContain('/admin/');
  await page.waitForTimeout(200);
  expect(passkeyRequests, 'Login screen must not probe passkey endpoints').toEqual([]);
});

test('Magic-link refusal looks identical to success (no account enumeration)', async ({page}) => {
  await page.route('**/auth/v1/otp*', async route=>{
    await route.fulfill({status:422,contentType:'application/json',body:JSON.stringify({
      code:'otp_disabled',msg:'Signups not allowed for otp'
    })});
  });
  await page.goto('admin/', {waitUntil:'domcontentloaded'});
  await page.locator('#l-email').fill('nobody@example.invalid');
  await page.locator('#magic-go').click();
  await expect(page.locator('#magic-sent')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
});

test('Quote page: Marketing asks for the vision and keeps the monthly price apart, in French and English', async ({page}) => {
  for (const [url, vision, range, monthly] of [
    ['devis.html', 'Votre vision du projet', 'À partir de 150', /À partir de 250\s€ \+ 300\s€ par mois/],
    ['en/quote.html', 'Your vision for the project', 'From 150', /From 250\s€ \+ 300\s€ a month/]
  ]) {
    await page.goto(url, {waitUntil: 'domcontentloaded'});
    await page.locator('.kind[data-kind="Marketing"]').click();
    await expect(page.locator('[data-estimate-range]')).toContainText(range);
    await expect(page.locator('label[for="message"]')).toHaveText(vision);
    await page.locator('label:has([data-estimate-option="flyer2"])').click(); // like a visitor: waits for the smooth scroll to end
    await expect(page.locator('[data-estimate-option="flyer2"]')).toBeChecked();
    await page.locator('label:has([data-estimate-option="social"])').click(); // like a visitor: waits for the smooth scroll to end
    await expect(page.locator('[data-estimate-option="social"]')).toBeChecked();
    await expect(page.locator('[data-estimate-range]')).toHaveText(monthly);
    await page.locator('#quote-more > summary').click();
    await expect(page.locator('#marketing-brief')).toBeVisible();
    await expect(page.locator('#mobile-brief')).toBeHidden();
    const width = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(width).toBeLessThanOrEqual(0);
  }
});

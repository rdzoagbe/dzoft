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
  await expect(page.locator('#l-pass')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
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


test('Unconfigured device sign-in does not repeatedly call unsupported Supabase passkey endpoints', async ({page}) => {
  const requests=[];
  await page.route('**/auth/v1/passkeys/authentication/options', async route=>{
    requests.push(route.request().method());
    await route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({
      code:'not_found',message:'Not Found'
    })});
  });
  await page.goto('admin/', {waitUntil:'domcontentloaded'});
  await expect(page.locator('#f-login')).toBeVisible();
  await expect(page.locator('#device-signin')).toBeHidden();
  await expect(page.locator('#email-signin-details')).toHaveAttribute('open','');
  await expect.poll(() => requests.length).toBe(1);
  await page.waitForTimeout(200);
  expect(requests, 'Capability is probed once and a 404 cannot trigger repeated requests').toEqual(['POST']);
});

test('Hosted Supabase Passkeys beta enables device login without a passkey sign-in', async ({page}) => {
  const requests=[];
  await page.route('**/auth/v1/passkeys/authentication/options', async route=>{
    requests.push(route.request().method());
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
      challenge_id:'00000000-0000-4000-8000-000000000001',
      options:{challenge:'YQ',rpId:'rdzoagbe.github.io',userVerification:'preferred'}
    })});
  });
  await page.goto('admin/', {waitUntil:'domcontentloaded'});
  const supported=await page.evaluate(()=>!!(
    window.isSecureContext && window.PublicKeyCredential &&
    navigator.credentials && navigator.credentials.create && navigator.credentials.get
  ));
  test.skip(!supported,'WebAuthn not supported by this browser');
  await expect(page.locator('#device-signin')).toBeVisible();
  await expect(page.locator('#f-login')).toBeVisible();
  await expect(page.locator('#email-signin-details')).toHaveAttribute('open','');
  expect(requests).toEqual(['POST']);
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

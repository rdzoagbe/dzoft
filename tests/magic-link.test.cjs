const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../admin/sb.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../admin/index.html'), 'utf8');

function context(mock) {
  const requests = [];
  const storage = new Map();
  const window = {
    isSecureContext: true,
    location: { hostname: 'dzoft.com', origin: 'https://dzoft.com', hash: mock.hash || '', pathname: '/admin/', search: '' },
    navigator: {},
  };
  window.fetch = async (url, opts) => {
    requests.push({ url, opts });
    const status = mock.status || 200;
    return { ok: status < 400, status, text: async () => JSON.stringify(mock.body || {}) };
  };
  window.localStorage = {
    getItem: k => storage.get(k) || null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: k => storage.delete(k),
  };
  window.atob = x => Buffer.from(x, 'base64').toString('latin1');
  const replaced = [];
  const ctx = vm.createContext({
    window, localStorage: window.localStorage, navigator: window.navigator,
    fetch: window.fetch, atob: window.atob, btoa: x => Buffer.from(x, 'latin1').toString('base64'),
    history: { replaceState: (...a) => replaced.push(a) }, console,
  });
  vm.runInContext(source, ctx);
  return { sb: window.RDsb, requests, storage, replaced };
}

test('signInWithLink posts to /auth/v1/otp with create_user:false and the admin redirect', async () => {
  const ctx = context({});
  await ctx.sb.signInWithLink('owner@example.invalid');
  assert.equal(ctx.requests.length, 1);
  assert.equal(ctx.requests[0].url, 'https://rzghbvmszbjlqkdjzpxc.supabase.co/auth/v1/otp?redirect_to=' + encodeURIComponent('https://dzoft.com/admin/'), 'raw Auth reads redirect_to from the query string, not options in the body');
  const body = JSON.parse(ctx.requests[0].opts.body);
  assert.equal(body.email, 'owner@example.invalid');
  assert.equal(body.create_user, false, 'a magic link must never mint an account');
  assert.equal(body.options, undefined, 'no options object: destination travels in the URL');
  assert.equal(ctx.sb.session(), null, 'requesting a link grants no session');
});

test('signInWithLink honours an explicit return address (espace later)', async () => {
  const ctx = context({});
  await ctx.sb.signInWithLink('client@example.invalid', 'https://dzoft.com/espace/');
  const body = JSON.parse(ctx.requests[0].opts.body);
  assert.ok(ctx.requests[0].url.endsWith('/auth/v1/otp?redirect_to=' + encodeURIComponent('https://dzoft.com/espace/')));
  assert.equal(body.create_user, false);
});

test('unknown address is refused by the server and the UI swallows the distinction', async () => {
  const ctx = context({ status: 422, body: { code: 'otp_disabled', msg: 'Signups not allowed for otp' } });
  await assert.rejects(ctx.sb.signInWithLink('nobody@example.invalid'));
  // Anti-enumeration: same check-inbox state on success and refusal,
  // with only the 429 rate limit called out plainly.
  assert.match(html, /err\.status === 429/);
  assert.match(html, /Anti-enumeration/);
  assert.equal((html.match(/\$\('magic-sent'\)\.hidden = false/g) || []).length, 3);
  assert.match(html, /Si ce compte existe, un lien de connexion vient d’être envoyé/);
});

test('magic-link return hash is parsed by fromUrl and stripped from the address bar', () => {
  const ctx = context({ hash: '#access_token=tok&refresh_token=ref&expires_in=3600&type=magiclink' });
  assert.equal(ctx.sb.fromUrl(), 'magiclink');
  assert.equal(ctx.sb.session().access_token, 'tok');
  assert.equal(ctx.replaced.length, 1, 'tokens are removed from the URL immediately');
});

test('login card: magic link first, password fallback, no device button, resend cooldown', () => {
  assert.match(html, /id="f-magic"/);
  assert.match(html, /Recevoir mon lien de connexion/);
  assert.match(html, /id="magic-resend"/);
  assert.match(html, /magicCooldownUntil = Date\.now\(\) \+ 60000/);
  assert.match(html, /<details id="email-signin-details" class="device-fallback">/);
  assert.doesNotMatch(html, /<details id="email-signin-details"[^>]*\bopen\b/, 'password fallback starts closed');
  assert.match(html, /id="f-password"/);
  assert.match(html, /id="go-forgot"/, 'forgot-password stays inside the fallback');
  assert.doesNotMatch(html, /id="device-signin"/, 'no passkey button on the login screen');
  assert.doesNotMatch(html, /initDeviceEntry/, 'no passkey capability probe on the login screen');
  assert.doesNotMatch(html, /sb\.devicePasskey\.signIn\(\)/, 'device sign-in is not offered at the door');
  // The boot gate is unchanged: TOTP freshness, then server is_owner().
  assert.match(html, /if \(f && !sb\.mfaFresh\(MFA_WINDOW\)\)/);
  assert.match(html, /sb\.rpc\('is_owner', \{\}, true\)/);
  assert.match(html, /var MFA_WINDOW = 7 \* 24 \* 60 \* 60/, 'step 1 keeps the 7-day window');
});

test('passkeys stay in Settings with a one-time dismissible prompt', () => {
  assert.match(html, /id="device-passkeys"/);
  assert.match(html, /sb\.devicePasskey\.register\(\)/);
  assert.match(html, /id="passkey-prompt"/);
  assert.match(html, /dzoft-passkey-prompt-dismissed/);
  assert.match(html, /maybePasskeyPrompt\(\)/);
});

test('sb.js cache-buster bumped everywhere it is loaded', () => {
  for (const f of ['admin/index.html', 'admin/devis.html', 'admin/suivi.html', 'espace/index.html', 'devis.html', 'en/quote.html']) {
    const page = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.match(page, /sb\.js\?v=20261226-magiclink/, f);
  }
});

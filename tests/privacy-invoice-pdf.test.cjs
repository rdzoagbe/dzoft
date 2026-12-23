// 23 Dec 2026: invoices and reminders carry their PDF by default; the privacy pages must say so (FR and EN).
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('the privacy pages describe the invoice PDF as it is really sent', () => {
  const fr = read('confidentialite.html'), en = read('en/confidentialite.html');
  assert.doesNotMatch(fr, /coche cette option|explicitement sélectionné/);
  assert.doesNotMatch(en, /selects that option|explicitly selected/);
  assert.match(fr, /vous envoie une facture ou vous rappelle son paiement/);
  assert.match(en, /sends you an invoice or reminds you to pay it/);
});

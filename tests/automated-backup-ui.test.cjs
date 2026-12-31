'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('Settings shows automated backup status with pre-migration fallback', () => {
  const html = read('admin/index.html');
  const js = read('admin/backup.js');
  assert.match(html, /id="automated-backup-status"/);
  assert.match(html, /Sauvegarde automatique hebdomadaire vers Google Drive/);
  assert.match(html, /docs\/automated-drive-backup\.md/);
  // Quick manual backup stays; full manual copy is no longer Windows-only,
  // and the not-verified banner stays until the restore drill passes.
  assert.match(html, /id="backup-box"/);
  assert.match(html, /Sauvegarde complète manuelle \(secours\)/);
  assert.doesNotMatch(html, /Sauvegarde complète, depuis votre ordinateur Windows/);
  assert.match(html, /Sauvegarde récupérable : vérifiée le 31 décembre 2026/);
  assert.match(js, /owner_automated_backup_status/);
  assert.match(js, /pas encore activée/);
  assert.match(js, /10\*864e5/); // stale after 10 days
});

test('next automated run is the next Sunday 03:17 UTC', () => {
  const js = read('admin/backup.js');
  const fn = js.match(/function nextAutomatedRun\(from\)\{[\s\S]*?\n\}/);
  assert.ok(fn, 'nextAutomatedRun present');
  const nextAutomatedRun = new Function(fn[0] + '; return nextAutomatedRun;')();
  // Thursday 31 Dec 2026 -> Sunday 3 Jan 2027 03:17 UTC
  assert.equal(nextAutomatedRun('2026-12-31T07:53:00Z').toISOString(), '2027-01-03T03:17:00.000Z');
  // Sunday before the slot -> same day; after the slot -> next week
  assert.equal(nextAutomatedRun('2027-01-03T01:00:00Z').toISOString(), '2027-01-03T03:17:00.000Z');
  assert.equal(nextAutomatedRun('2027-01-03T04:00:00Z').toISOString(), '2027-01-10T03:17:00.000Z');
});

test('English dictionary covers the automated section', () => {
  const en = read('admin/english.js');
  assert.match(en, /Weekly automatic backup to Google Drive/);
  assert.match(en, /Manual full backup \(fallback\)/);
});

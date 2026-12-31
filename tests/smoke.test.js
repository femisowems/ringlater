/* Node smoke tests for RingLater shared logic. Run: node tests/smoke.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const sandbox = { self: {}, console, URL };
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'lib.js'), 'utf8'), sandbox);
const Lib = sandbox.RingLaterLib;
assert(Lib, 'RingLaterLib exposed');

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

// Number parsing
check('parses NANP tel link', () => {
  const p = Lib.parseTel('tel:+14035550148');
  assert.strictEqual(p.number, '+14035550148');
  assert.strictEqual(p.display, '+1 (403) 555-0148');
  assert.strictEqual(p.emergency, false);
});
check('parses bare 10-digit', () => {
  const p = Lib.parseTel('tel:4165550119');
  assert.strictEqual(p.display, '(416) 555-0119');
});
check('keeps extension', () => {
  const p = Lib.parseTel('tel:+18005550142;ext=204');
  assert.strictEqual(p.number, '+18005550142;ext=204');
  assert(p.display.includes('ext. 204'));
});
check('emergency numbers flagged', () => {
  assert.strictEqual(Lib.parseTel('tel:911').emergency, true);
  assert.strictEqual(Lib.parseTel('tel:112').emergency, true);
  assert.strictEqual(Lib.isEmergency('999'), true);
  assert.strictEqual(Lib.isEmergency('4035550148'), false);
});
check('rejects empty', () => {
  assert.strictEqual(Lib.parseTel('tel:'), null);
  assert.strictEqual(Lib.parseTel(''), null);
});
check('extracts from selected text', () => {
  const p = Lib.extractFromText('Call +1 (587) 555-0163 today');
  assert(p && p.digits === '15875550163');
  assert.strictEqual(Lib.extractFromText('no number here'), null);
});

// Receipts
check('receipt ref format', () => {
  assert(/^RL-[A-Z2-9]{4}$/.test(Lib.makeRef(() => 0)));
});
check('scheduled note: who + callback first, clear ask, ref last', () => {
  const r = {
    ref: 'RL-QT7J', createdAt: Date.now(), choice: '15',
    scheduledFor: Date.now() + 15 * 60000, display: '+1 (403) 555-0148',
    host: 'mail.zoho.com', reason: 'Existing job', detail: 'Testing 123....',
    name: 'Alex', mobile: '(437) 555-0100'
  };
  const t = Lib.receiptTexts(r);
  assert(t.recipient.startsWith("Hi, it's Alex, (437) 555-0100. Could we speak "));
  assert(t.recipient.includes(' at '), 'day at time phrasing');
  assert(t.recipient.includes('Re: Existing job - Testing 123.'));
  assert(t.recipient.endsWith('Sent with RingLater (ref RL-QT7J).'), 'ref at end');
  assert(!t.recipient.includes('missed'), 'no missed-it line before the call');
  assert(!t.recipient.includes('....') && !t.caller.includes('....'), 'dots normalized');
  assert(t.caller.startsWith('RingLater proof (ref RL-QT7J): You scheduled a call to +1 (403) 555-0148'));
  assert(t.caller.includes('Reminder 5 min before.'));
  // SMS-length aware: typical note fits two GSM segments, plain ASCII only
  assert(t.recipient.length <= 306, 'within two GSM segments: ' + t.recipient.length);
  assert(/^[\x00-\x7F]*$/.test(t.recipient), 'no emoji / unicode punctuation');
});
check('scheduled note degrades without name/mobile', () => {
  const base = {
    ref: 'RL-BBBB', createdAt: Date.now(), choice: '30',
    scheduledFor: Date.now() + 30 * 60000, display: '(403) 555-0148',
    host: '', reason: 'Quote', detail: '', name: '', mobile: ''
  };
  const anon = Lib.receiptTexts(base).recipient;
  assert(anon.startsWith('Hi, could we speak '), anon);
  assert(!anon.includes('A caller') && !anon.includes('()'), anon);
  const mobileOnly = Lib.receiptTexts({ ...base, mobile: '(437) 555-0100' }).recipient;
  assert(mobileOnly.includes('My number is (437) 555-0100.'), mobileOnly);
  const nameOnly = Lib.receiptTexts({ ...base, name: 'Alex' }).recipient;
  assert(nameOnly.startsWith("Hi, it's Alex. Could we speak "), nameOnly);
  const bare = Lib.receiptTexts({ ...base, reason: '', detail: '  spaced   out... ' }).recipient;
  assert(bare.includes('Re: spaced out.'), bare);
  const noReason = Lib.receiptTexts({ ...base, reason: '', detail: '' }).recipient;
  assert(!noReason.includes('Re:'), noReason);
});
check('call-now note: missed line only here', () => {
  const t = Lib.receiptTexts({
    ref: 'RL-AAAA', createdAt: Date.now(), choice: 'now', scheduledFor: null,
    display: '(403) 555-0148', host: '', reason: 'Billing', detail: 'Invoice 42..',
    name: 'Alex', mobile: '(437) 555-0100'
  });
  assert(t.recipient.startsWith("Hi, it's Alex, (437) 555-0100 - calling now about Billing - Invoice 42."));
  assert(t.recipient.includes('If we miss each other, please call me back.'));
  assert(t.recipient.endsWith('Sent with RingLater (ref RL-AAAA).'));
  assert(t.caller.includes('proof of the attempt'));
  const anon = Lib.receiptTexts({
    ref: 'RL-CCCC', createdAt: Date.now(), choice: 'now', scheduledFor: null,
    display: '(403) 555-0148', host: '', reason: '', detail: '', name: '', mobile: '(437) 555-0100'
  }).recipient;
  assert(anon.startsWith('Hi, calling now.'), anon);
  assert(anon.includes('please call me back at (437) 555-0100.'), anon);
});

// Settings helpers
check('excluded hosts incl. subdomains', () => {
  assert.strictEqual(Lib.isExcluded('www.example.com', ['example.com']), true);
  assert.strictEqual(Lib.isExcluded('example.com', ['example.com']), true);
  assert.strictEqual(Lib.isExcluded('notexample.com', ['example.com']), false);
  assert.strictEqual(Lib.isExcluded('example.com', []), false);
});
check('parseExcluded cleans input', () => {
  assert.strictEqual(
    Lib.parseExcluded('https://Example.com/path\nintranet.local, foo.ca').join(','),
    'example.com,intranet.local,foo.ca'
  );
});

// Alarm planning
check('alarm plan: soon + due for 30 min out', () => {
  const now = 1000000;
  const plan = Lib.alarmPlan(now + 30 * 60000, now);
  assert.strictEqual(plan.map(a => a.kind).join(','), 'soon,due');
  assert.strictEqual(plan[0].when, now + 25 * 60000);
});
check('alarm plan: due only when under 5 min out', () => {
  const now = 1000000;
  assert.strictEqual(Lib.alarmPlan(now + 3 * 60000, now).map(a => a.kind).join(','), 'due');
});
check('alarm plan: none in the past', () => {
  assert.strictEqual(Lib.alarmPlan(500, 1000).length, 0);
});
check('countdown labels', () => {
  const now = 1000000;
  assert.strictEqual(Lib.countdown(now + 15 * 60000, now), 'in 15 min');
  assert.strictEqual(Lib.countdown(now - 1, now), 'due now');
  assert.strictEqual(Lib.countdown(now + 90 * 60000, now), 'in 1 hr 30 min');
});

check('malformed tel URI does not throw', () => {
  const parsed = Lib.parseTel('tel:+1%ZZ4035550148');
  assert(parsed && parsed.digits.includes('4035550148'));
});

// Update checker
check('semver compare', () => {
  assert.strictEqual(Lib.compareVersions('0.2.0', '0.1.0'), 1);
  assert.strictEqual(Lib.compareVersions('0.2.0', '0.2.0'), 0);
  assert.strictEqual(Lib.compareVersions('v0.1.9', '0.2.0'), -1);
  assert.strictEqual(Lib.compareVersions('1.0.0', '1.0.0-beta.1'), 1);
  assert.strictEqual(Lib.compareVersions('banana', '0.2.0'), null);
});
check('release parsing picks ringlater zip asset', () => {
  const rel = Lib.parseRelease({
    tag_name: 'v0.3.0', html_url: 'https://github.com/femisowems/ringlater/releases/tag/v0.3.0',
    assets: [
      { name: 'other.zip', browser_download_url: 'https://github.com/x/other.zip' },
      { name: 'ringlater-extension-v0.3.0.zip', browser_download_url: 'https://github.com/x/ringlater-extension-v0.3.0.zip' }
    ]
  }, '0.2.0');
  assert.strictEqual(rel.latestVersion, '0.3.0');
  assert.strictEqual(rel.updateAvailable, true);
  assert(rel.downloadUrl.endsWith('ringlater-extension-v0.3.0.zip'));
});
check('release parsing: up to date + unsafe urls dropped', () => {
  const rel = Lib.parseRelease({ tag_name: 'v0.2.0', html_url: 'http://evil.example/x',
    assets: [{ name: 'a.zip', browser_download_url: 'http://evil.example/a.zip' }] }, '0.2.0');
  assert.strictEqual(rel.updateAvailable, false);
  assert.strictEqual(rel.downloadUrl, '');
  assert.strictEqual(rel.releaseUrl, Lib.UPDATE_PAGE_URL);
  assert.strictEqual(Lib.parseRelease({ tag_name: 'nightly' }, '0.2.0'), null);
});
check('public Releases API shape: update + direct asset download', () => {
  // Mock of api.github.com/repos/femisowems/ringlater/releases/latest (public, unauthenticated).
  const st = Lib.interpretUpdateResponse(200, {
    tag_name: 'v0.4.2', name: 'RingLater v0.4.2', draft: false, prerelease: false,
    html_url: 'https://github.com/femisowems/ringlater/releases/tag/v0.4.2',
    published_at: '2026-12-31T23:30:00Z',
    assets: [{ name: 'ringlater-extension-v0.4.2.zip',
      browser_download_url: 'https://github.com/femisowems/ringlater/releases/download/v0.4.2/ringlater-extension-v0.4.2.zip' }]
  }, '0.4.1', 99);
  assert.strictEqual(st.status, 'update-available');
  assert.strictEqual(st.latestVersion, '0.4.2');
  assert(st.downloadUrl.endsWith('/releases/download/v0.4.2/ringlater-extension-v0.4.2.zip'));
  assert.strictEqual(st.releaseUrl, 'https://github.com/femisowems/ringlater/releases/tag/v0.4.2');
});
check('feed 404 handled generically (public repo)', () => {
  const st = Lib.interpretUpdateResponse(404, null, '0.2.0', 1234);
  assert.strictEqual(st.status, 'unavailable');
  assert.strictEqual(st.message, "Couldn't check automatically just now — Download opens the GitHub release.");
  assert(!/private/i.test(st.message));
  assert.strictEqual(st.releaseUrl, Lib.UPDATE_PAGE_URL);
  assert.strictEqual(st.checkedAt, 1234);
});
check('update response: available / current / error', () => {
  const up = Lib.interpretUpdateResponse(200, { tag_name: 'v0.2.1', assets: [] }, '0.2.0', 5);
  assert.strictEqual(up.status, 'update-available');
  const cur = Lib.interpretUpdateResponse(200, { tag_name: 'v0.2.0', assets: [] }, '0.2.0', 5);
  assert.strictEqual(cur.status, 'up-to-date');
  assert.strictEqual(Lib.interpretUpdateResponse(500, null, '0.2.0', 5).status, 'error');
  assert.strictEqual(Lib.interpretUpdateResponse(200, {}, '0.2.0', 5).status, 'error');
});

check('popup layout: fixed width, no viewport cap', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'popup.css'), 'utf8');
  assert(!css.includes('max-width:100vw'), 'no 100vw cap on popup body');
  assert(css.includes('html,body{width:360px}'), 'explicit 360px popup width');
  assert(css.includes('.switch{position:relative;flex:none;width:48px'), 'toggle fixed size');
  const st = Lib.interpretUpdateResponse(404, null, '0.2.1', 1);
  assert(st.message.length <= 90, 'feed-failure status copy stays short');
});

// Plain-text detection (v0.3.0)
check('detects clear plain-text phone shapes', () => {
  const cases = [
    ['+14375807035', '+14375807035'],
    ['(403) 555-0148', '4035550148'],
    ['403-555-0148', '4035550148'],
    ['403.555.0148', '4035550148'],
    ['403 555 0148', '4035550148'],
    ['+1 (403) 555-0148', '+14035550148'],
    ['1-403-555-0148', '14035550148'],
    ['+44 20 7946 0958', '+442079460958'],
    ['+234 803 555 0148', '+2348035550148'],
    ['+49 30 901820', '+4930901820']
  ];
  for (const [text, number] of cases) {
    const found = Lib.findPhoneNumbers('Call ' + text + ' today');
    assert.strictEqual(found.length, 1, text);
    assert.strictEqual(found[0].text, text, text);
    assert.strictEqual(found[0].parsed.number, number, text);
    assert.strictEqual(found[0].parsed.emergency, false, text);
  }
});
check('detects extension suffix and multiple numbers', () => {
  const found = Lib.findPhoneNumbers('Ring 1-800-555-0142 ext. 204 or (587) 555-0163.');
  assert.strictEqual(found.length, 2);
  assert.strictEqual(found[0].parsed.number, '18005550142;ext=204');
  assert.strictEqual(found[1].parsed.number, '5875550163');
});
check('rejects dates, prices, orders, cards, emergency, locals', () => {
  const rejects = [
    '2026-12-31', '12/31/2026', '3:19 PM', '$1,234.56', '$403.55',
    '555-0148', '911', '112', '999', '4111 1111 1111 1111',
    '3782 822463 10005', 'Order 123456789012', 'Tracking 1Z999AA10123456784',
    '14375807035', '4035550148', 'Year 2026', '403-555-01489',
    'SKU403-555-0148', '2026-12-31 15:07', 'no digits here'
  ];
  for (const text of rejects) {
    assert.strictEqual(Lib.findPhoneNumbers(text).length, 0, text);
  }
});
check('detection wiring present in content/options', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(content.includes('ringlater-number'), 'wraps in span');
  assert(content.includes('MutationObserver'), 'observes SPA content');
  assert(content.includes('detectPlainText'), 'respects toggle');
  assert(content.includes('MAX_MATCHES_PER_PAGE = 200'), 'match cap');
  const options = fs.readFileSync(path.join(__dirname, '..', 'options.html'), 'utf8');
  assert(options.includes('Detect plain-text numbers'), 'options toggle label');
});

// v0.4.0 sweep
check('service codes dial directly', () => {
  for (const code of ['211','311','411','511','611','711','811']) {
    assert.strictEqual(Lib.parseTel('tel:' + code).emergency, true, code);
    assert.strictEqual(Lib.findPhoneNumbers(code).length, 0, code);
  }
});
check('excluded hosts tolerate ports, paths, wildcards', () => {
  assert.strictEqual(Lib.isExcluded('www.example.com', ['*.example.com:8443/path']), true);
  assert.strictEqual(Lib.parseExcluded('*.Example.com:8443/x').join(','), 'example.com');
});
check('countdown under a minute', () => {
  assert.strictEqual(Lib.countdown(1030000, 1000000), 'in under a minute');
});
check('extractFromText prefers real shapes, rejects dates', () => {
  assert.strictEqual(Lib.extractFromText('Call (403) 555-0148 on 2026-12-31').digits, '4035550148');
  assert.strictEqual(Lib.extractFromText('2026-12-31'), null);
});
check('v0.4.0 wiring: logo, revive, manifest', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
  assert.strictEqual(manifest.version, '0.4.3');
  assert(manifest.description.length <= 132, 'store-length description');
  assert(manifest.permissions.includes('scripting') && manifest.permissions.includes('activeTab'));
  for (const size of [16, 32, 48, 128]) {
    const png = fs.readFileSync(path.join(__dirname, '..', 'icons', 'icon' + size + '.png'));
    assert.strictEqual(png.readUInt32BE(16), size, 'icon' + size + ' width');
    assert.strictEqual(png.readUInt32BE(20), size, 'icon' + size + ' height');
  }
  const popup = fs.readFileSync(path.join(__dirname, '..', 'popup.js'), 'utf8');
  assert(popup.includes('executeScript') && popup.includes('reload-tab'), 'tab revive + fallback');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes('reconcileScheduled') && bg.includes('sendToTab'), 'startup reconcile + revive');
  const logo = fs.readFileSync(path.join(__dirname, '..', 'assets', 'logo.svg'), 'utf8');
  assert(logo.includes('#f59e0b') && logo.includes('#0f766e'), 'Compact Modern colours');
});

// v0.4.1 book date/time UX
check('quick picks: Thursday evening (owner case)', () => {
  const now = new Date(2026, 11, 31, 17, 14).getTime(); // Thu Dec 31 2026 5:14 PM local
  const picks = Lib.quickPicks(now);
  assert.strictEqual(picks.length, 4);
  assert(picks.every(p => p.ts > now), 'all future');
  assert.strictEqual(new Set(picks.map(p => p.ts)).size, 4, 'deduped');
  const byId = Object.fromEntries(picks.map(p => [p.id, p]));
  assert.strictEqual(new Date(byId.tomorrow9.ts).getDate(), 1);
  assert.strictEqual(new Date(byId.tomorrow9.ts).getHours(), 9);
  assert.strictEqual(new Date(byId.tomorrow14.ts).getHours(), 14);
  // Tomorrow is Friday (weekday) so next-weekday steps past it to Monday.
  assert.strictEqual(new Date(byId.weekday9.ts).getDay(), 1, 'Monday');
  assert(byId.tomorrow9.when.includes('9:00 AM'));
  assert.strictEqual(Lib.defaultBooking(now), byId.tomorrow9.ts, 'evening default = tomorrow 9 AM');
});
check('quick picks: Friday afternoon skips weekend for weekday pick', () => {
  const now = new Date(2027, 0, 1, 15, 0).getTime(); // Fri Jan 1 2027 3 PM
  const byId = Object.fromEntries(Lib.quickPicks(now).map(p => [p.id, p]));
  assert.strictEqual(new Date(byId.tomorrow9.ts).getDay(), 6, 'tomorrow Saturday');
  assert.strictEqual(new Date(byId.weekday9.ts).getDay(), 1, 'next weekday Monday');
  assert.strictEqual(new Date(byId.weekday9.ts).getDate(), 4);
});
check('quick picks: Saturday morning + daytime default rounding', () => {
  const sat = new Date(2027, 0, 2, 10, 20).getTime();
  const byId = Object.fromEntries(Lib.quickPicks(sat).map(p => [p.id, p]));
  assert.strictEqual(new Date(byId.weekday9.ts).getDay(), 1, 'Monday');
  const def = new Date(Lib.defaultBooking(sat));
  assert.strictEqual(def.getHours(), 11); assert.strictEqual(def.getMinutes(), 30);
  const early = new Date(2027, 0, 4, 5, 30).getTime(); // Monday 5:30 AM
  assert.strictEqual(new Date(Lib.defaultBooking(early)).getHours(), 9, 'early default today 9 AM');
});
check('booking validation + input value round-trip', () => {
  const now = new Date(2026, 11, 31, 17, 14).getTime();
  assert.strictEqual(Lib.validateBooking(now - 60000, now), 'Pick a time in the future.');
  assert(Lib.validateBooking(now + 3 * 365 * 24 * 3600000, now).includes('two years'));
  assert.strictEqual(Lib.validateBooking(now + 3600000, now), '');
  assert.strictEqual(Lib.validateBooking(NaN, now), 'Pick a date and time.');
  const ts = new Date(2027, 0, 1, 9, 0).getTime();
  assert.strictEqual(new Date(Lib.toLocalInputValue(ts)).getTime(), ts);
});
check('v0.4.1 wiring: showPicker, chips, summary', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(content.includes('showPicker()'), 'click opens native picker');
  assert(content.includes('data-picks') && content.includes('quickPicks'), 'quick-pick chips');
  assert(content.includes('data-when-summary') && content.includes('aria-describedby'), 'summary + describedby');
  assert(content.includes('calendar-picker-indicator'), 'visible calendar affordance');
  assert(!content.includes('Date.now() + 60 * 60000);\n          d.setMinutes'), 'near-now default gone');
});

check('v0.4.3 wiring: prominent calendar button, chips above Book', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(content.includes('class="calbtn"') && content.includes('data-act="pick-when"'), 'calendar button');
  assert(content.includes('aria-label="Pick date and time"') && content.includes('title="Pick date and time"'), 'labelled');
  assert(content.includes('<svg viewBox="0 0 24 24"'), 'inline calendar svg');
  assert(content.includes('Tap the calendar to pick a day and time.'), 'helper text');
  assert(content.includes("act === 'pick-when') openWhenPicker()"), 'button opens picker');
  assert(content.indexOf('data-picks') < content.indexOf('data-act="book-confirm"'), 'chips above Book button');
  assert(content.indexOf('data-when-summary') < content.indexOf('data-act="book-confirm"'), 'summary above Book button');
});

console.log(`\n${passed} checks passed`);

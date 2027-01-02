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
  assert(css.includes('html,body{width:384px}'), 'explicit 384px popup width');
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
  assert.strictEqual(manifest.version, '0.9.2');
  assert(manifest.description.length <= 132, 'store-length description');
  assert(manifest.permissions.includes('scripting') && manifest.permissions.includes('activeTab'));
  for (const size of [16, 32, 48, 128]) {
    const png = fs.readFileSync(path.join(__dirname, '..', 'icons', 'icon' + size + '.png'));
    assert.strictEqual(png.readUInt32BE(16), size, 'icon' + size + ' width');
    assert.strictEqual(png.readUInt32BE(20), size, 'icon' + size + ' height');
  }
  const popup = fs.readFileSync(path.join(__dirname, '..', 'queue.js'), 'utf8');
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
  assert(content.includes('Tap the field or calendar to pick a day and time'), 'helper text');
  assert(content.includes("calBtn.addEventListener('click'"), 'button toggles picker panel (direct handler v0.8.1)');
  assert(content.indexOf('data-picks') < content.indexOf('data-act="book-confirm"'), 'chips above Book button');
  assert(content.indexOf('data-when-summary') < content.indexOf('data-act="book-confirm"'), 'summary above Book button');
});


// v0.5.0 hosted manage links + label cleanup
check('cleanLabel strips number/hours soup, keeps names', () => {
  assert.strictEqual(Lib.cleanLabel('403.569.3325Mon–Sat 8:30–4:30', '+1 (403) 569-3325'), '');
  assert.strictEqual(Lib.cleanLabel('Centre for Newcomers 403.569.3325 Mon-Sat 8:30-4:30', ''), 'Centre for Newcomers');
  assert.strictEqual(Lib.cleanLabel('NorthPeak Plumbing & Heating', ''), 'NorthPeak Plumbing & Heating');
  assert.strictEqual(Lib.cleanLabel('Call us (403) 555-0148', ''), '');
  assert.strictEqual(Lib.cleanLabel('(403) 555-0148', '(403) 555-0148'), '');
  assert.strictEqual(Lib.cleanLabel('Open Mon-Fri 9am-5pm — Acme Dental', ''), 'Acme Dental');
  assert.strictEqual(Lib.cleanLabel('', ''), '');
  assert.strictEqual(Lib.cleanLabel('4035550148', ''), '');
  const long = Lib.cleanLabel('A Very Long Business Name That Keeps Going And Going Forever', '');
  assert(long.length <= 48 && long.endsWith('…'), long);
});
check('hosted endpoint validation https-only', () => {
  assert.strictEqual(Lib.validateHostedEndpoint('https://ringlater.starterdev.com/'), 'https://ringlater.starterdev.com');
  assert.strictEqual(Lib.validateHostedEndpoint('http://localhost:3000'), 'http://localhost:3000');
  assert.strictEqual(Lib.validateHostedEndpoint('http://evil.example'), '');
  assert.strictEqual(Lib.validateHostedEndpoint('https://user:pass@x.example'), '');
  assert.strictEqual(Lib.validateHostedEndpoint('not a url'), '');
  assert.strictEqual(Lib.HOSTED_DEFAULT_ENDPOINT, 'https://ringlater.starterdev.com');
});
check('hosted payload minimum fields, ext stripped, label cleaned', () => {
  const p = Lib.hostedPayload({
    ref: 'RL-AB2C', choice: '15', createdAt: 1000, scheduledFor: 901000,
    number: '+14035550148;ext=9', display: '+1 (403) 555-0148',
    label: '403.555.0148Mon-Fri 9-5', host: 'example.com',
    reason: 'Quote', detail: 'Leak', name: 'Alex', mobile: '(437) 555-0100',
    pageUrl: 'https://example.com/secret', pageTitle: 'Secret'
  });
  assert.strictEqual(p.kind, 'scheduled');
  assert.strictEqual(p.recipientNumber, '+14035550148');
  assert.strictEqual(p.callerMobile, '(437) 555-0100');
  assert(!('recipientLabel' in p), 'garbled label omitted');
  assert(!('pageUrl' in p) && !('pageTitle' in p), 'no browsing data');
  const now = Lib.hostedPayload({ ref: 'RL-AB2C', choice: 'now', createdAt: 5000,
    number: '4035550148', display: '', label: 'Acme Dental', host: '', reason: '', detail: '', name: '', mobile: 'junk' });
  assert.strictEqual(now.kind, 'call-now');
  assert.strictEqual(now.scheduledFor, new Date(5000).toISOString());
  assert.strictEqual(now.recipientLabel, 'Acme Dental');
  assert(!('callerMobile' in now), 'invalid mobile omitted');
});
check('receipt texts carry manage links, reject unsafe urls', () => {
  const base = { ref: 'RL-AB2C', choice: '30', createdAt: Date.now(),
    scheduledFor: Date.now() + 1800000, display: '(403) 555-0148', host: '',
    reason: 'Quote', detail: '', name: 'Alex', mobile: '(437) 555-0100' };
  const t = Lib.receiptTexts({ ...base,
    manageUrl: 'https://ringlater.starterdev.com/r/RL-AB2C?t=tok1',
    callerManageUrl: 'https://ringlater.starterdev.com/r/RL-AB2C?t=tok2' });
  assert(t.recipient.endsWith('Manage: https://ringlater.starterdev.com/r/RL-AB2C?t=tok1'), t.recipient);
  assert(t.caller.endsWith('Manage: https://ringlater.starterdev.com/r/RL-AB2C?t=tok2'), t.caller);
  assert(!t.recipient.includes('tok2') && !t.caller.includes('tok1'), 'each side only its own token');
  const bad = Lib.receiptTexts({ ...base, manageUrl: 'javascript:alert(1)', callerManageUrl: 'http://evil.example/x' });
  assert(!bad.recipient.includes('Manage:') && !bad.caller.includes('Manage:'), 'unsafe links omitted');
  const none = Lib.receiptTexts(base);
  assert(!none.recipient.includes('Manage:'), 'no link when hosted unavailable');
});
check('v0.5.0 wiring: options toggle, background POST, receipt actions', () => {
  const options = fs.readFileSync(path.join(__dirname, '..', 'options.html'), 'utf8');
  assert(options.includes('Hosted manage links') && options.includes('hosted-endpoint'), 'options toggle+endpoint');
  const optionsJs = fs.readFileSync(path.join(__dirname, '..', 'options.js'), 'utf8');
  assert(optionsJs.includes('validateHostedEndpoint') && optionsJs.includes('permissions.request'), 'validation + optional permission');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes("endpoint + '/api/receipts'") && bg.includes('hostedPayload'), 'background creates hosted receipt');
  assert(bg.includes("status: 'unavailable'") && bg.includes("status: 'off'"), 'graceful degradation states');
  const content = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(content.includes('Open manage page') && content.includes('Copy link'), 'receipt manage actions');
  assert(content.includes('Manage link unavailable right now'), 'honest unavailable line');
  assert(content.includes('cleanLabel(label, parsed.display)'), 'header label cleanup');
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
  assert(!manifest.host_permissions, 'no broad required host permissions');
});

check('v0.6.0 desktop landscape two-column + Book 3 wiring', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(content.includes('@media(min-width:768px)'), 'wide breakpoint');
  assert(content.includes('width:min(840px,calc(100vw - 40px))'), 'landscape width');
  assert(content.includes('grid-template-columns:minmax(0,1fr) minmax(0,1.08fr)'), 'two columns');
  assert(content.includes('class="layout"') && content.includes('col col-left') && content.includes('col col-right'), 'column wrappers');
  assert(content.indexOf('col col-left') < content.indexOf('data-reason'), 'reason in left column');
  assert(content.indexOf('col col-right') < content.indexOf('data-act="now"'), 'call now in right column');
  assert(content.includes('.receipt-mode{width:min(640px'), 'receipt wide adaptation');
  const labels = Lib.quickPicks(new Date(2027,0,1,12,0).getTime()).map(p=>p.label);
  assert.strictEqual(labels.join('|'), 'In 2 hours|Tomorrow 9:00 AM|Tomorrow 2:00 PM|Next weekday 9 AM');
});

check('v0.6.1 in-popup calendar panel (native showPicker no-op fix)', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(content.includes('data-calpanel') && content.includes('renderCal'), 'calendar panel');
  assert(content.includes("whenInput.addEventListener('click'"), 'field click opens panel');
  assert(content.includes('data-calday') && content.includes('data-caltime'), 'day grid + time selects');
  assert(content.includes('Use browser picker instead') && content.includes('openNativePicker'), 'native still offered');
  assert(content.includes("panel.hidden = true;"), 'Esc closes panel before popup');
  const receipt = fs.readFileSync(path.join(__dirname, '..', 'web/components/ReceiptClient.tsx'), 'utf8');
  assert(receipt.includes('calpanel') || receipt.includes('showPicker'), 'manage page picker');
});

check('v0.6.1 receipt Back button preserves + replaces', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(content.includes('data-act="back"') && content.includes('← Back'), 'back button');
  assert(content.includes("act === 'back'"), 'back action');
  assert(content.includes('state.lastReceipt ? state.lastReceipt.id'), 'resubmit reuses id (no duplicate)');
  assert(content.includes('state.lastReceipt ? state.lastReceipt.ref'), 'resubmit reuses ref');
});


check('v0.7.0 revamp A: compact receipts, collapsing updates', () => {
  const q = fs.readFileSync(path.join(__dirname, '..', 'queue.js'), 'utf8');
  assert(q.includes('stripManage'), 'raw token URLs stripped from display');
  assert(q.includes('data-filter') || q.includes("'[data-filter]'"), 'filter chips wired');
  assert(q.includes('receipt-search'), 'search wired');
  assert(q.includes('Open manage') && q.includes('Copy link') && q.includes('Cancel call'), 'receipt actions');
  assert(q.includes("updateEl.classList.toggle('expanded', attention)"), 'updates collapse until attention');
  assert(q.includes("'Up to date.'"), 'quiet up-to-date line');
  const css = fs.readFileSync(path.join(__dirname, '..', 'popup.css'), 'utf8');
  assert(css.includes('.num{font-weight:700;font-size:15.5px;white-space:nowrap}'), 'numbers never wrap');
  assert(css.includes('width:384px'), 'toolbar width');
  const html = fs.readFileSync(path.join(__dirname, '..', 'popup.html'), 'utf8');
  assert(html.includes('id="side-panel"') && html.includes('queue.js'), 'side panel button + shared queue');
});

check('v0.7.0 side panel: manifest, quick-schedule, toolbar choice', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
  assert(manifest.permissions.includes('sidePanel'), 'sidePanel permission');
  assert.strictEqual(manifest.side_panel.default_path, 'sidepanel.html');
  const side = fs.readFileSync(path.join(__dirname, '..', 'sidepanel.html'), 'utf8');
  assert(side.includes('quick-number') && side.includes('data-quick="15"') && side.includes('queue.js'), 'quick schedule UI');
  const q = fs.readFileSync(path.join(__dirname, '..', 'queue.js'), 'utf8');
  assert(q.includes('RL_FIRST_NUMBER') && q.includes('chrome.sidePanel.open'), 'detect + open wiring');
  const content = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(content.includes('RL_FIRST_NUMBER') && content.includes('findPhoneNumbers'), 'content detects first number');
  const options = fs.readFileSync(path.join(__dirname, '..', 'options.html'), 'utf8');
  assert(options.includes('Toolbar button opens') && options.includes('toolbar-sidepanel'), 'options choice');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes('setPanelBehavior') && bg.includes('openPanelOnActionClick'), 'panel behavior applied');
  assert(bg.includes("toolbarAction: 'popup'"), 'default stays popup');
});

check('v0.7.0 notification buttons: call + snooze 10', () => {
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes("buttons: [{ title: 'Call now' }, { title: 'Snooze 10 min' }]"), 'buttons on reminders');
  assert(bg.includes('onButtonClicked'), 'button handler');
  assert(bg.includes('Date.now() + 10 * 60000'), 'snooze 10 minutes');
  assert(bg.includes("chrome.tabs.create({ url: 'tel:' + item.number })"), 'call button dials');
});


check('v0.8.0 reminder sync: server wins, outcome preserved', () => {
  const local = { choice: '30', scheduledFor: 1000000, status: 'scheduled', outcome: 'Missed', detail: 'old' };
  const out = Lib.applyHostedSync(local, { status: 'rescheduled', scheduledFor: new Date(2000000).toISOString(), detail: 'new' });
  assert.strictEqual(out.changed, true);
  assert.strictEqual(out.receipt.scheduledFor, 2000000);
  assert.strictEqual(out.receipt.outcome, 'Missed');
  assert.strictEqual(out.receipt.detail, 'new');
  assert(out.receipt.syncNote.includes('time moved'));
  const cancelled = Lib.applyHostedSync(local, { status: 'cancelled', scheduledFor: new Date(1000000).toISOString() });
  assert.strictEqual(cancelled.receipt.status, 'cancelled');
  const confirmed = Lib.applyHostedSync(local, { status: 'confirmed', scheduledFor: new Date(1000000).toISOString() });
  assert.strictEqual(confirmed.receipt.status, 'confirmed');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes("periodInMinutes:15") && bg.includes('RL_SYNC') && bg.includes('syncHosted();'), 'poll alarm + startup + on-open');
});
check('v0.8.0 outcomes everywhere', () => {
  assert.strictEqual(Lib.OUTCOMES.join(','), 'Answered,Missed,Voicemail,No answer');
  const q = fs.readFileSync(path.join(__dirname, '..', 'queue.js'), 'utf8');
  assert(q.includes('data-outcome') && q.includes('data-outcome-note') && q.includes('r.outcome, r.outcomeNote'), 'queue UI + search');
  const c = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(c.includes('data-outcome') && c.includes('RL_OUTCOME'), 'receipt screen chips');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes('rl-outcome-note-') && bg.includes('How did the call go?'), 'follow-up notification');
});
check('v0.8.0 export/import round-trip, secrets excluded', () => {
  const settings = { name: 'Alex', webhookUrl: 'https://secret.example', email: { address: 'a@example.com', verified: true, token: 'SECRET', prefs: { receipts: true } } };
  const receipts = [{ id: 'r1', ref: 'RL-AB23', choice: '30', number: '+14035550148', display: '(403) 555-0148', scheduledFor: 2000000, createdAt: 1000, outcome: 'Answered', outcomeNote: 'Booked', manageUrl: 'https://x/r/RL-AB23?t=SECRET' }];
  const exp = Lib.buildExport(settings, receipts, {});
  const text = JSON.stringify(exp);
  assert(!text.includes('SECRET'), 'no tokens/webhook/links by default');
  assert.strictEqual(exp.receipts[0].outcome, 'Answered');
  const parsed = Lib.parseImport(text);
  assert.strictEqual(parsed.ok, true);
  assert.strictEqual(parsed.data.receipts.length, 1);
  const withLinks = Lib.buildExport(settings, receipts, { includeLinks: true });
  assert(withLinks.warning.includes('private') && JSON.stringify(withLinks).includes('manageUrl'), 'links opt-in with warning');
  assert.strictEqual(Lib.parseImport('{"nope":1}').ok, false);
  assert.strictEqual(Lib.mergeReceipts(receipts, [{ id: 'r2', ref: 'RL-CD45', createdAt: 2000 }], 'merge').length, 2);
  assert.strictEqual(Lib.mergeReceipts(receipts, [{ id: 'r2', ref: 'RL-CD45', createdAt: 2000 }], 'replace').length, 1);
  const o = fs.readFileSync(path.join(__dirname, '..', 'options.html'), 'utf8');
  assert(o.includes('export-btn') && o.includes('import-file') && o.includes('import-merge'), 'options UI');
});
check('v0.8.0 email guided setup + consent', () => {
  assert.strictEqual(Lib.validEmail('a@example.com'), true);
  assert.strictEqual(Lib.validEmail('nope'), false);
  const o = fs.readFileSync(path.join(__dirname, '..', 'options.html'), 'utf8');
  assert(o.includes('email-start') && o.includes('email-code') && o.includes('email-pref-reminders') && o.includes('email-test') && o.includes('email-pause'), 'guided steps');
  const c = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(c.includes('email-proof') && c.includes('data-them-consent') && c.includes('only email people who agreed'), 'receipt email + consent gate');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes("maybeEmail(data.settings, item, 'reminder')") && bg.includes("maybeSms(data.settings, item, 'reminder')"), 'reminder email+sms on soon alarm');
  assert(bg.includes("'cancelled'") && bg.includes("'rescheduled'"), 'change emails on sync');
});

check('v0.8.1 calendar button: direct handler, single toggle, stale takeover', () => {
  const c = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(c.includes("calBtn.addEventListener('click'"), 'direct button handler');
  assert(c.includes('e.stopPropagation();\n      toggleWhenPicker();'), 'no delegated double-toggle');
  assert(c.includes("aria-expanded") && c.includes('scrollIntoView'), 'aria + scroll into view');
  assert(c.includes('[hidden]{display:none!important}'), 'explicit hidden CSS');
  assert(c.includes('prior.teardown') && c.includes('data-ringlater-version'), 'stale script takeover + version stamp');
  assert(c.includes("VERSION = '0.9.2'"), 'version const');
  const receipt = fs.readFileSync(path.join(__dirname, '..', 'web/components/ReceiptClient.tsx'), 'utf8');
  assert(receipt.includes('rl-calpanel') && receipt.includes('Use browser picker instead'), 'manage in-page panel');
});
check('v0.8.1 side panel routing + live refresh', () => {
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes("port.name !== 'ringlater-sidepanel'") && bg.includes('RL_ROUTE_CLICK') && bg.includes('RL_SIDE_SCHEDULE'), 'port presence + routing');
  assert(bg.includes('sidePanelPorts.delete(port)'), 'disconnect clears presence');
  const c = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(c.includes('routeOrPopup') && c.includes('Sent to RingLater side panel'), 'content routes with toast + fallback');
  const q = fs.readFileSync(path.join(__dirname, '..', 'queue.js'), 'utf8');
  assert(q.includes("connect({ name: 'ringlater-sidepanel' })") && q.includes('applyDetected(msg, true)'), 'panel receives routed click');
  assert(q.includes('detectFromActiveTab') && q.includes('setInterval(detectFromActiveTab, 1500)'), 'detection follows tab/page');
  assert(q.includes('changes.receipts') && q.includes("window.addEventListener('focus', render)"), 'live receipts refresh');
  assert(q.includes('data-quick-reason') && q.includes('quick-book'), 'reason chips + book');
  const side = fs.readFileSync(path.join(__dirname, '..', 'sidepanel.html'), 'utf8');
  assert(side.includes('quick-reasons') && side.includes('quick-detail') && side.includes('quick-card'), 'side panel UI');
  const css = fs.readFileSync(path.join(__dirname, '..', 'popup.css'), 'utf8');
  assert(css.includes('@keyframes rl-flash'), 'flash animation');
});

check('v0.9.0 calendar links + ics stable UID', () => {
  const r = { ref: 'RL-AB23', label: 'NorthPeak', display: '(403) 555-0148', number: '+14035550148',
    scheduledFor: Date.parse('2027-02-02T19:00:00Z'), createdAt: 1, reason: 'Quote' };
  assert(Lib.googleCalendarUrl(r).includes('calendar.google.com'));
  assert(Lib.outlookCalendarUrl(r).includes('outlook.live.com'));
  const ics = Lib.buildIcs(r);
  assert(ics.includes('UID:ringlater-RL-AB23@ringlater.starterdev.com') && ics.includes('TRIGGER:-PT5M'));
  const c = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(c.includes('Add to calendar') && c.includes("data-act=\"ics\"") && c.includes('calendarAuto'), 'receipt buttons + auto-add');
  const o = fs.readFileSync(path.join(__dirname, '..', 'options.html'), 'utf8');
  assert(o.includes('calendar-auto'), 'options auto-add toggle');
});
check('v0.9.0 sms consent + embed + wordpress', () => {
  const c = fs.readFileSync(path.join(__dirname, '..', 'content.js'), 'utf8');
  assert(c.includes('sms-consent') && c.includes('Reply STOP to opt out'), 'per-receipt consent unchecked');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert(bg.includes('smsConsentOwn') && bg.includes('smsConsentThem') && bg.includes('x-ringlater-sms-token'), 'consent floor + guard');
  const exp = Lib.buildExport({ smsSendToken: 'SECRET' }, [], {});
  assert(!JSON.stringify(exp).includes('SECRET'), 'sms token never exported');
  const embed = fs.readFileSync(path.join(__dirname, '..', 'web/public/embed.js'), 'utf8');
  assert(embed.includes('data-business') && embed.includes('isEmergency') && embed.includes('smsConsent'), 'embed config/emergency/consent');
  assert(embed.includes("type=\"checkbox\"") && !embed.includes('checked>'), 'embed consent unchecked');
  const wp = fs.readFileSync(path.join(__dirname, '..', 'wordpress/ringlater-embed/ringlater-embed.php'), 'utf8');
  assert(wp.includes('Plugin Name: RingLater Embed') && wp.includes("plugin_dir_url(__FILE__) . 'assets/embed.js'") && !wp.includes('ringlater.starterdev.com/embed.js'), 'wordpress plugin: bundled embed script, no remote load');
  assert(wp.includes('data-endpoint') && wp.includes("esc_url('https://ringlater.starterdev.com')"), 'wordpress plugin: bundled script posts to hosted service, not WP origin');
  assert(wp.includes("esc_html__('RingLater Embed', 'ringlater-embed')") || wp.includes("esc_html_e('RingLater Embed', 'ringlater-embed')"), 'wordpress plugin: i18n text domain');
  const un = fs.readFileSync(path.join(__dirname, '..', 'wordpress/ringlater-embed/uninstall.php'), 'utf8');
  assert(un.includes('WP_UNINSTALL_PLUGIN') && un.includes("delete_option('ringlater_business')"), 'wordpress plugin: uninstall cleanup');
  const o = fs.readFileSync(path.join(__dirname, '..', 'options.html'), 'utf8');
  assert(o.includes('sms-auto') && o.includes('sms-check') && o.includes('sms-test'), 'options sms section');
});


check('v0.9.1 popup margins', () => {
  const c = fs.readFileSync(path.join(__dirname,'..','content.js'),'utf8'); const css = fs.readFileSync(path.join(__dirname,'..','popup.css'),'utf8');
  assert(c.includes('padding:22px 20px 18px'), 'mobile sheet padding');
  assert(c.includes('padding:28px 30px 22px'), 'desktop sheet padding');
  assert(c.includes('scrollbar-gutter:stable'), 'column gutter');
  assert(css.includes('main{padding:8px 20px 6px'), 'toolbar/sidepanel padding');
});

check('v0.9.2 setup-needed indication, no silent no-ops', () => {
  const o = fs.readFileSync(path.join(__dirname,'..','options.html'),'utf8');
  const js = fs.readFileSync(path.join(__dirname,'..','options.js'),'utf8');
  const css = fs.readFileSync(path.join(__dirname,'..','popup.css'),'utf8');
  assert(o.includes('email-setup-banner') && o.includes('sms-setup-banner') && o.includes('options-toast'), 'banners + toast');
  assert(js.includes("checkProvider('email')") && js.includes("checkProvider('sms')"), 'status checked on load');
  assert(js.includes('Resend is not configured') && js.includes('Twilio is not configured'), 'plain provider copy');
  assert(js.includes('ensureProvider') && js.includes('providerBlocked') && js.includes('nothing will be sent'), 'clicks intercepted with notice');
  assert(!js.includes('if (!emailSettings || !emailSettings.token) return;'), 'no silent email returns');
  assert(css.includes('.setup-banner.warn') && css.includes('.options-toast'), 'banner/toast styles');
});

check('apple hybrid: safari manifest transform + shim', () => {
  const { execFileSync } = require('child_process');
  const out = execFileSync(process.execPath,
    [path.join(__dirname, '..', 'apple/safari-extension/build-safari-extension.mjs'), '--check'],
    { encoding: 'utf8' });
  const m = JSON.parse(out);
  assert.strictEqual(m.manifest_version, 3);
  assert.strictEqual(m.background.service_worker, 'safari-background.js');
  assert.deepStrictEqual(m.content_scripts[0].js, ['safari-shim.js', 'lib.js', 'content.js']);
  assert(!m.side_panel && !m.permissions.includes('sidePanel') && !m.permissions.includes('contextMenus'),
    'no Chrome-only surfaces in Safari manifest');
  assert.strictEqual(m.options_ui.page, 'options.html');
  const shim = fs.readFileSync(path.join(__dirname, '..', 'apple/safari-extension/safari-shim.js'), 'utf8');
  assert(shim.includes('contextMenus') && shim.includes('notifications') && shim.includes('alarms'),
    'shim stubs missing namespaces');
  const bg = fs.readFileSync(path.join(__dirname, '..', 'apple/safari-extension/safari-background.js'), 'utf8');
  assert(bg.includes("importScripts('safari-shim.js', 'background.js')"), 'shim loads first');
});
check('apple hybrid: native scaffold + honest limits', () => {
  const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  const phone = read('apple/RingLaterApple/Shared/PhoneNumber.swift');
  assert(phone.includes('"911"') && phone.includes('"811"') && phone.includes('isEmergency'),
    'emergency bypass in Swift parser');
  const mac = read('apple/RingLaterApple/macOS/RingLaterMacApp.swift');
  assert(mac.includes('MenuBarExtra') && mac.includes('LSSetDefaultHandlerForURLScheme') &&
    mac.includes('facetime://'), 'menu bar + tel handler + FaceTime handoff');
  assert(read('apple/RingLaterApple/macOS/Info.plist').includes('<string>tel</string>'),
    'CFBundleURLTypes tel declared');
  const ios = read('apple/RingLaterApple/iOS/RingLaterIOSApp.swift');
  assert(ios.includes('UIPasteboard') && ios.includes('Share'), 'iOS paste/share companion');
  assert(read('apple/RingLaterApple/ShareExtension/ShareViewController.swift')
    .includes('com.apple.share-services') === false, 'share VC present');
  assert(read('apple/RingLaterApple/ShareExtension/Info.plist')
    .includes('com.apple.share-services'), 'share extension point declared');
  const docs = read('apple/README.md') + read('apple/docs/APPLE-DEVELOPER-APP-STORE.md');
  assert(docs.includes('Safari only') && docs.includes('99 USD') &&
    docs.includes('Nothing is published') && docs.includes('compiles in CI'),
    'honest limits + account gate documented');
  assert(!docs.includes('$4.99') && !/per month/.test(docs), 'no pricing introduced');
});

check('apple icon + themes: asset catalog + adaptive Compact Modern', () => {
  const fs2 = require('fs');
  const dir = path.join(__dirname, '..', 'apple/RingLaterApple/Assets.xcassets');
  const icon = JSON.parse(fs2.readFileSync(path.join(dir, 'AppIcon.appiconset/Contents.json'), 'utf8'));
  assert(icon.images.length >= 28, 'all icon sizes declared');
  // Icon PNGs are binary and not in the text-only GitHub snapshot; macOS CI
  // regenerates them (apple/tools/generate-icons.py). Assert files when
  // present locally, otherwise assert the generator that CI runs.
  const pngsPresent = icon.images.some(img =>
    fs2.existsSync(path.join(dir, 'AppIcon.appiconset', img.filename)));
  if (pngsPresent) {
    for (const img of icon.images)
      assert(fs2.existsSync(path.join(dir, 'AppIcon.appiconset', img.filename)), img.filename + ' exists');
  } else {
    assert(fs2.existsSync(path.join(__dirname, '..', 'apple/tools/generate-icons.py')),
      'icon generator present for CI (PNGs not committed)');
  }
  for (const c of ['AccentColor', 'RLBackground', 'RLSurface', 'RLInk', 'RLAmber']) {
    const set = JSON.parse(fs2.readFileSync(path.join(dir, c + '.colorset/Contents.json'), 'utf8'));
    assert(set.colors.some(x => x.appearances), c + ' has dark variant');
  }
  const theme = fs2.readFileSync(path.join(__dirname, '..', 'apple/RingLaterApple/Shared/Theme.swift'), 'utf8');
  assert(theme.includes('AppearanceChoice') && theme.includes('RingLaterMark') && theme.includes('#2dd4bf'),
    'theme + appearance picker + logo mark');
  const proj = fs2.readFileSync(path.join(__dirname, '..', 'apple/RingLaterApple/project.yml'), 'utf8');
  assert(proj.includes('ASSETCATALOG_COMPILER_APPICON_NAME: AppIcon') &&
    proj.includes('sources: [Shared, macOS, Assets.xcassets]') &&
    proj.includes('sources: [Shared, iOS, Assets.xcassets]') &&
    !proj.includes('resources: [Assets.xcassets]'),
    'xcodegen wires icon/assets under sources (resources: is ignored)');
  // Hand-written Info.plist: actool's partial plist is not merged, so the
  // icon keys must be declared or Finder shows the placeholder icon.
  const macPlist = fs2.readFileSync(
    path.join(__dirname, '..', 'apple/RingLaterApple/macOS/Info.plist'), 'utf8');
  assert(macPlist.includes('<key>CFBundleIconName</key>') &&
    macPlist.includes('<key>CFBundleIconFile</key>'),
    'macOS Info.plist declares CFBundleIconName/CFBundleIconFile');
  const pkg = fs2.readFileSync(
    path.join(__dirname, '..', 'apple/tools/package-macos.sh'), 'utf8');
  assert(pkg.includes('AppIcon.icns') && pkg.includes('CFBundleIconName'),
    'packaging fails if the app icon is not embedded');
});

check('macOS installer DMG + uninstaller packaging', () => {
  const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  const pkg = read('apple/tools/package-macos.sh');
  assert(pkg.includes('RingLater-macOS.dmg') && pkg.includes('ln -s /Applications') &&
    pkg.includes('hdiutil create') && pkg.includes('RingLater-macOS-Uninstaller.zip'),
    'DMG drag-to-Applications + uninstaller zip');
  assert(pkg.includes('generate-dmg-background.py') && pkg.includes('.background:background.png') &&
    pkg.includes('set position of item "RingLater.app"') &&
    pkg.includes('set position of item "Applications"') &&
    pkg.includes('Uninstall.command'),
    'DMG A Teal Ring designed background + locked positions + uninstall pill');
  const bg = read('apple/tools/generate-dmg-background.py');
  assert(bg.includes('Drag to install') && bg.includes('background@2x.png'),
    'DMG background art: arrow label + retina asset');
  const un = read('apple/tools/uninstall-ringlater.command');
  assert(un.includes('Type UNINSTALL') && un.includes('com.starterdev.ringlater.mac') &&
    un.includes('group.com.starterdev.ringlater') && un.includes('/Applications/RingLater.app'),
    'confirmation-gated uninstaller removes app + local data');
  const wf = read('.github/workflows/macos-app.yml');
  assert(wf.includes('runs-on: macos-latest') && wf.includes('package-macos.sh') &&
    wf.includes('RingLater-macOS.dmg') && wf.includes('RingLater-macOS-Uninstaller.zip'),
    'workflow publishes DMG + uninstaller');
  const readme = read('README.md') + read('apple/README.md');
  assert(readme.includes('assets/ringlater-dmg-install.gif') &&
    readme.includes('releases/download/macos-app/RingLater-macOS.dmg') &&
    readme.includes('releases/download/macos-app/RingLater-macOS.zip') &&
    readme.includes('releases/download/macos-app/RingLater-macOS-Uninstaller.zip'),
    'READMEs show DMG install GIF + download/uninstaller links');
  const shot = read('assets/ringlater-dmg-installer.svg');
  assert(shot.includes('Drag to install') && shot.includes('Applications') &&
    shot.includes('Uninstall') && shot.includes('Teal Ring'),
    'DMG installer screenshot asset present');
});

console.log(`\n${passed} checks passed`);

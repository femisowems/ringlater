/* Node smoke tests for RingLater shared logic. Run: node tests/smoke.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const sandbox = { self: {}, console };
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
check('receipt texts include reason, detail, callback', () => {
  const r = {
    ref: 'RL-TEST', createdAt: Date.now(), choice: '30',
    scheduledFor: Date.now() + 30 * 60000, display: '(403) 555-0148',
    host: 'example.com', reason: 'Quote', detail: 'Kitchen sink leaking',
    name: 'Alex', mobile: '(437) 555-0100'
  };
  const t = Lib.receiptTexts(r);
  assert(t.caller.includes('RL-TEST') && t.caller.includes('Quote'));
  assert(t.recipient.includes('Alex') && t.recipient.includes('Kitchen sink leaking'));
  assert(t.recipient.includes('(437) 555-0100'));
});
check('call-now receipt wording', () => {
  const t = Lib.receiptTexts({
    ref: 'RL-AAAA', createdAt: Date.now(), choice: 'now', scheduledFor: null,
    display: '(403) 555-0148', host: '', reason: '', detail: '', name: '', mobile: ''
  });
  assert(t.caller.includes('proof of the call attempt'));
  assert(t.recipient.includes('return the call'));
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

console.log(`\n${passed} checks passed`);

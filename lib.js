/* RingLater shared logic. Loaded by content script, popup, options, and
   (via importScripts) the background service worker. No network calls here. */
(function (global) {
  'use strict';

  var EMERGENCY = ['911', '112', '999', '000', '111', '110', '119', '118', '108', '100', '101', '102'];
  var REASONS = ['Quote', 'Emergency', 'Existing job', 'Billing', 'Reschedule', 'Other'];

  function digitsOf(value) {
    return String(value == null ? '' : value).replace(/[^\d]/g, '');
  }

  /* Parse a tel: href (or raw text) into { raw, number, display, digits, emergency }.
     Returns null when there is nothing dialable. */
  function parseTel(input) {
    if (!input) return null;
    var raw = String(input).trim();
    var body = raw.replace(/^tel:/i, '');
    // Strip URI parameters such as ;ext=123 (keep extension for display/dial).
    var ext = '';
    var semi = body.indexOf(';');
    if (semi !== -1) {
      var params = body.slice(semi + 1);
      body = body.slice(0, semi);
      var m = params.match(/ext=([\d]+)/i);
      if (m) ext = m[1];
    }
    try { body = decodeURIComponent(body); } catch (e) { /* malformed %-escapes: use raw body */ }
    body = body.trim();
    var plus = body.charAt(0) === '+';
    var digits = digitsOf(body);
    if (!digits) return null;
    var number = (plus ? '+' : '') + digits + (ext ? ';ext=' + ext : '');
    return {
      raw: raw,
      number: number,
      digits: digits,
      extension: ext,
      display: formatNumber(digits, plus) + (ext ? ' ext. ' + ext : ''),
      emergency: isEmergency(digits)
    };
  }

  function isEmergency(digits) {
    var d = digitsOf(digits);
    return EMERGENCY.indexOf(d) !== -1;
  }

  /* Friendly display for common NANP numbers; otherwise group lightly. */
  function formatNumber(digits, plus) {
    var d = digitsOf(digits);
    if (d.length === 10) return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
    if (d.length === 11 && d.charAt(0) === '1') {
      return '+1 (' + d.slice(1, 4) + ') ' + d.slice(4, 7) + '-' + d.slice(7);
    }
    if (plus) return '+' + d;
    return d;
  }

  /* Extract a plausible phone number from selected text. */
  function extractFromText(text) {
    if (!text) return null;
    var candidates = String(text).match(/\+?[\d][\d\s().-]{5,}\d/g) || [];
    for (var i = 0; i < candidates.length; i++) {
      var d = digitsOf(candidates[i]);
      if (d.length >= 7 && d.length <= 15) return parseTel(candidates[i]);
    }
    var only = digitsOf(text);
    if (only.length >= 7 && only.length <= 15) return parseTel(text);
    return null;
  }

  function makeRef(random) {
    var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    var out = '';
    var rnd = random || Math.random;
    for (var i = 0; i < 4; i++) out += chars.charAt(Math.floor(rnd() * chars.length));
    return 'RL-' + out;
  }

  function fmtWhen(ts) {
    var d = new Date(ts);
    return d.toLocaleString(undefined, {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit'
    });
  }
  function fmtTime(ts) {
    return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  function choiceLabel(choice, scheduledFor) {
    if (choice === 'now') return 'Call now';
    if (choice === '15') return 'In 15 minutes';
    if (choice === '30') return 'In 30 minutes';
    if (choice === '60') return 'In 1 hour';
    if (choice === 'book') return 'Booked for ' + fmtWhen(scheduledFor);
    return choice;
  }

  /* Build the two receipt texts. The extension cannot send SMS by itself;
     these are shown, copyable, and usable via an sms: link or a webhook. */
  function receiptTexts(r) {
    var when = r.choice === 'now'
      ? 'called at ' + fmtTime(r.createdAt)
      : 'scheduled for ' + fmtWhen(r.scheduledFor);
    var reasonLine = r.reason ? ' Reason: ' + r.reason + (r.detail ? ' — ' + r.detail : '') + '.' : (r.detail ? ' Note: ' + r.detail + '.' : '');
    var caller = 'RingLater receipt ' + r.ref + ': You ' + when + ' — ' + r.display +
      (r.host ? ' (via ' + r.host + ')' : '') + '.' + reasonLine +
      ' Keep this as proof of the call' + (r.choice === 'now' ? ' attempt.' : '.');
    var who = r.name ? r.name : 'A caller';
    var callback = r.mobile ? ' Call back: ' + r.mobile + '.' : '';
    var recipient = 'RingLater ' + r.ref + ': ' + who + ' ' +
      (r.choice === 'now' ? 'called you at ' + fmtTime(r.createdAt) : 'asked to speak at ' + fmtWhen(r.scheduledFor)) +
      '.' + reasonLine + callback + ' If you missed it, please return the call.';
    return { caller: caller, recipient: recipient };
  }

  function isExcluded(host, excludedHosts) {
    if (!host || !excludedHosts) return false;
    var h = String(host).toLowerCase();
    return excludedHosts.some(function (entry) {
      var e = String(entry || '').trim().toLowerCase().replace(/^\*\./, '');
      return e && (h === e || h.slice(-(e.length + 1)) === '.' + e);
    });
  }

  function parseExcluded(text) {
    return String(text || '')
      .split(/[\n,]+/)
      .map(function (s) { return s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''); })
      .filter(Boolean);
  }

  /* Decide alarms for a scheduled call: a heads-up 5 minutes before
     (only if that is still in the future) and one at the due time. */
  function alarmPlan(scheduledFor, now) {
    var plan = [];
    if (!scheduledFor || scheduledFor <= now) return plan;
    if (scheduledFor - 5 * 60 * 1000 > now) plan.push({ kind: 'soon', when: scheduledFor - 5 * 60 * 1000 });
    plan.push({ kind: 'due', when: scheduledFor });
    return plan;
  }

  function countdown(scheduledFor, now) {
    var diff = scheduledFor - now;
    if (diff <= 0) return 'due now';
    var mins = Math.round(diff / 60000);
    if (mins < 60) return 'in ' + mins + ' min';
    var hrs = Math.floor(mins / 60);
    var rem = mins % 60;
    if (hrs < 24) return 'in ' + hrs + ' hr' + (rem ? ' ' + rem + ' min' : '');
    var days = Math.floor(hrs / 24);
    return 'in ' + days + ' day' + (days === 1 ? '' : 's');
  }

  global.RingLaterLib = {
    EMERGENCY: EMERGENCY,
    REASONS: REASONS,
    digitsOf: digitsOf,
    parseTel: parseTel,
    isEmergency: isEmergency,
    formatNumber: formatNumber,
    extractFromText: extractFromText,
    makeRef: makeRef,
    fmtWhen: fmtWhen,
    fmtTime: fmtTime,
    choiceLabel: choiceLabel,
    receiptTexts: receiptTexts,
    isExcluded: isExcluded,
    parseExcluded: parseExcluded,
    alarmPlan: alarmPlan,
    countdown: countdown
  };
})(typeof self !== 'undefined' ? self : this);

/* RingLater shared logic. Loaded by content script, popup, options, and
   (via importScripts) the background service worker. No network calls here. */
(function (global) {
  'use strict';

  var EMERGENCY = ['911', '112', '999', '000', '111', '110', '119', '118', '108', '100', '101', '102'];
  /* NANP N11 service codes (211/311/411/511/611/711/811/911) dial directly too. */
  var SERVICE_CODES = ['211','311','411','511','611','711','811'];
  var REASONS = ['Quote', 'Emergency', 'Existing job', 'Billing', 'Reschedule', 'Other'];
  var OUTCOMES = ['Answered', 'Missed', 'Voicemail', 'No answer'];

  /* Update feed: the public repo's GitHub Releases API (single place to
     change if the feed ever moves to a hosted file). The automatic
     daily/manual check reads this unauthenticated; the download button
     opens the release asset directly, or UPDATE_PAGE_URL as fallback. */
  var UPDATE_FEED_URL = 'https://api.github.com/repos/femisowems/ringlater/releases/latest';
  var UPDATE_PAGE_URL = 'https://github.com/femisowems/ringlater/releases/latest';
  /* Hosted receipt pages (v0.5.0): manage links either side can use to
     confirm / reschedule / cancel / edit. Endpoint is user-configurable
     in Options; this is only the default. */
  var HOSTED_DEFAULT_ENDPOINT = 'https://ringlater.starterdev.com';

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
    return EMERGENCY.indexOf(d) !== -1 || SERVICE_CODES.indexOf(d) !== -1;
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
    var found = findPhoneNumbers(text);
    if (found.length) return found[0].parsed;
    if (/^\s*\d{4}-\d{2}-\d{2}\s*$/.test(String(text))) return null; // a date
    var candidates = String(text).match(/\+?[\d][\d\s().-]{5,}\d/g) || [];
    for (var i = 0; i < candidates.length; i++) {
      var d = digitsOf(candidates[i]);
      if (d.length >= 7 && d.length <= 15) return parseTel(candidates[i]);
    }
    var only = digitsOf(text);
    if (/^\d{4}-\d{2}-\d{2}/.test(String(text).trim())) return null; // a date, not a number
    if (only.length >= 7 && only.length <= 15) return parseTel(text);
    return null;
  }

  /* --- Plain-text phone detection (pure; DOM wrapping lives in content.js) ---
     Deliberately conservative: only clear phone shapes match. Dates, times,
     prices, years, 7-digit locals, credit-card 4x4 groups, and digit strings
     that are part of a longer sequence are rejected. Emergency numbers are
     never returned. */
  var PHONE_CANDIDATE = new RegExp([
    // International: +<country> then grouped digits, or +<digits> continuous.
    '\\+\\d{1,3}(?:[ .-]\\(?\\d{2,6}\\)?){2,4}',
    '\\+\\d{8,15}',
    // NANP with country code: 1-xxx-xxx-xxxx / 1 xxx xxx xxxx.
    // (Bare 11-digit strings are left alone: too order-number-like.)
    '1[ .-]\\(?[2-9]\\d{2}\\)?[ .-][2-9]\\d{2}[ .-]\\d{4}',
    // NANP: (xxx) xxx-xxxx, xxx-xxx-xxxx, xxx.xxx.xxxx, xxx xxx xxxx
    '\\([2-9]\\d{2}\\)\\s?[2-9]\\d{2}[ .-]\\d{4}',
    '[2-9]\\d{2}[ .-][2-9]\\d{2}[ .-]\\d{4}'
  ].join('|'), 'g');

  function validNanp(digits) {
    var d = digits.length === 11 && digits.charAt(0) === '1' ? digits.slice(1) : digits;
    if (d.length !== 10) return false;
    if (!/^[2-9]/.test(d) || !/^[2-9]/.test(d.slice(3))) return false;
    // 555-01xx is the fictional range (kept: test/sample numbers); other
    // N11 area codes (911, 411, ...) are service codes, not callable areas.
    if (/^\d11$/.test(d.slice(0, 3))) return false;
    return true;
  }

  /* Context guard: reject matches glued to a longer digit sequence or to
     a neighbouring digit group (credit cards, order/tracking numbers). */
  function gluedToDigits(text, start, end) {
    var before = text.slice(Math.max(0, start - 2), start);
    var after = text.slice(end, end + 2);
    if (/\d$/.test(before) || /^\d/.test(after)) return true;
    if (/[\d][ .-]$/.test(before)) return true;      // "4111 1111 ..." style group before
    if (/^[ .-]\d/.test(after)) return true;          // another digit group follows
    if (/[A-Za-z]$/.test(before) || /^[A-Za-z]/.test(after)) return true; // inside an ID/SKU
    return false;
  }

  function findPhoneNumbers(text) {
    var str = String(text == null ? '' : text);
    var out = [];
    if (!/\d/.test(str)) return out;
    PHONE_CANDIDATE.lastIndex = 0;
    var m;
    while ((m = PHONE_CANDIDATE.exec(str)) !== null) {
      var raw = m[0];
      var start = m.index;
      var end = start + raw.length;
      // Optional extension suffix belongs to the number.
      var extMatch = str.slice(end).match(/^\s*(?:ext\.?|x)\s*(\d{1,6})(?!\d)/i);
      var ext = extMatch ? extMatch[1] : '';
      var fullEnd = extMatch ? end + extMatch[0].length : end;
      if (gluedToDigits(str, start, fullEnd)) continue;
      var plus = raw.charAt(0) === '+';
      var digits = digitsOf(raw);
      if (isEmergency(digits)) continue;
      if (plus && digits.length === 11 && digits.charAt(0) === '1') {
        if (!validNanp(digits)) continue;
      } else if (plus) {
        if (digits.length < 8 || digits.length > 15) continue;
        if (digits.charAt(0) === '0') continue;
        // Grouped international must not be a card-like 4x4: with '+' it
        // cannot be a card, but reject uniform repeated groups anyway.
        var groups = raw.slice(1).split(/[ .-]+/).filter(Boolean);
        if (groups.length >= 4 && groups.every(function (g) { return g.length === 4; })) continue;
      } else {
        if (!validNanp(digits)) continue;
      }
      var parsed = parseTel((plus ? '+' : '') + digits + (ext ? ';ext=' + ext : ''));
      if (!parsed || parsed.emergency) continue;
      out.push({
        start: start, end: fullEnd, text: str.slice(start, fullEnd), parsed: parsed
      });
      PHONE_CANDIDATE.lastIndex = fullEnd;
    }
    return out;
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

  /* Tidy user-typed receipt fields for SMS: collapse whitespace and drop
     trailing punctuation so "Testing 123...." never becomes "123...." plus
     the template's own full stop. */
  function cleanText(s) {
    return String(s == null ? '' : s)
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[\s.,;:!?…]+$/, '');
  }

  /* "Thu, Dec 31 at 3:22 PM" — device-local time, no timezone abbreviation
     (abbreviations are ambiguous across regions; see README limits). */
  function fmtWhenAt(ts) {
    var d = new Date(ts);
    var day = d.toLocaleDateString(undefined, {
      weekday: 'short', month: 'short', day: 'numeric'
    });
    return day + ' at ' + fmtTime(ts);
  }

  /* Clean an anchor's text into a short label for the popup header.
     Real-world anchors concatenate number + hours with no spaces
     ("403.569.3325Mon-Sat 8:30-4:30"); strip phone shapes, opening-hours
     soup, and generic call words. Returns '' when nothing useful is
     left, so the header falls back to the host alone. */
  function cleanLabel(label, display) {
    var s = String(label == null ? '' : label);
    if (!s.trim()) return '';
    /* Insert a boundary where digits run into letters and vice versa. */
    s = s.replace(/(\d)([A-Za-z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2');
    /* Remove phone-number shapes (dotted/dashed/spaced/+1/international). */
    var found = findPhoneNumbers(s);
    for (var i = found.length - 1; i >= 0; i--) {
      s = s.slice(0, found[i].start) + ' ' + s.slice(found[i].end);
    }
    if (display) s = s.split(display).join(' ');
    /* Opening hours: weekday ranges/names, time ranges, am/pm, open/closed. */
    s = s.replace(/\b(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day)?\s*(?:[-–—]|to|through|&|and|,)?\s*(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)?(?:day)?\b/gi, ' ');
    s = s.replace(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*[-–—]\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/gi, ' ');
    s = s.replace(/\b\d{1,2}:\d{2}\s*(?:am|pm)?\b/gi, ' ');
    s = s.replace(/\b(?:open|closed|hours?|call|calling|phone|tel|telephone|contact|us|now|today)\b/gi, ' ');
    /* Leftover digit groups (bare numbers, extensions) carry no label value. */
    s = s.replace(/[+()]/g, ' ').replace(/\b\d[\d .-]*\d\b/g, ' ').replace(/\b\d+\b/g, ' ');
    s = s.replace(/[|•·/\\]+/g, ' ').replace(/\s+/g, ' ')
      .replace(/^[\s.,;:!?\-–—]+|[\s.,;:!?\-–—]+$/g, '').trim();
    if (s.replace(/[^A-Za-z]/g, '').length < 3) return '';
    if (s.length > 48) s = s.slice(0, 47).replace(/\s+\S*$/, '') + '…';
    return s;
  }

  /* Hosted endpoint: HTTPS only (HTTP only for localhost dev), no
     credentials/query/fragment. Returns normalized base or ''. */
  function validateHostedEndpoint(value) {
    var raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    var u;
    try { u = new URL(raw); } catch (e) { return ''; }
    var localHttp = u.protocol === 'http:' &&
      (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
    if (u.protocol !== 'https:' && !localHttp) return '';
    if (u.username || u.password || u.search || u.hash) return '';
    return (u.origin + u.pathname).replace(/\/+$/, '');
  }
  function safeManageUrl(u) {
    var raw = String(u == null ? '' : u).trim();
    if (!raw) return '';
    var parsed;
    try { parsed = new URL(raw); } catch (e) { return ''; }
    var localHttp = parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    return (parsed.protocol === 'https:' || localHttp) ? parsed.href : '';
  }
  /* Minimum-fields payload for POST /api/receipts. No page URL/title,
     no browsing data: numbers, optional name/label, time, reason/detail. */
  function hostedPayload(r) {
    var mobile = cleanText(r.mobile);
    var mobileDigits = digitsOf(mobile);
    var recipient = String(r.number || '').replace(/;ext=\d+$/i, '');
    var payload = {
      ref: r.ref,
      kind: r.choice === 'now' ? 'call-now' : 'scheduled',
      recipientNumber: recipient,
      scheduledFor: new Date(r.choice === 'now' ? r.createdAt : r.scheduledFor).toISOString()
    };
    if (cleanText(r.name)) payload.callerName = cleanText(r.name).slice(0, 80);
    if (mobileDigits.length >= 7 && mobileDigits.length <= 15 &&
        /^\+?[\d\s().-]+$/.test(mobile)) payload.callerMobile = mobile;
    var label = cleanLabel(r.label, r.display);
    if (label) payload.recipientLabel = label.slice(0, 80);
    if (cleanText(r.reason)) payload.reason = cleanText(r.reason).slice(0, 60);
    if (cleanText(r.detail)) payload.detail = cleanText(r.detail).slice(0, 500);
    if (r.host) payload.host = String(r.host).slice(0, 253);
    return payload;
  }

  /* Build the two receipt texts. The extension cannot send SMS by itself;
     these are shown, copyable, and usable via an sms: link or a webhook.
     Voice: friendly, who + callback number first, clear ask, ref last.
     Plain ASCII punctuation only (no emoji / em dashes) so a typical note
     stays within two GSM SMS segments. */
  function receiptTexts(r) {
    var name = cleanText(r.name);
    var mobile = cleanText(r.mobile);
    var reason = cleanText(r.reason);
    var detail = cleanText(r.detail);
    var about = reason && detail ? reason + ' - ' + detail : (reason || detail);
    var reLine = about ? ' Re: ' + about + '.' : '';
    var signOff = ' Sent with RingLater (ref ' + r.ref + ').';
    /* "(437) 555-0100" already carries parentheses; don't double them. */
    var callbackSuffix = !mobile ? ''
      : (mobile.charAt(0) === '(' ? ', ' + mobile : ' (' + mobile + ')');
    var caller, recipient;

    if (r.choice === 'now') {
      caller = 'RingLater proof (ref ' + r.ref + '): You called ' + r.display +
        (r.host ? ' (via ' + r.host + ')' : '') + ' at ' + fmtTime(r.createdAt) + '.' +
        reLine + ' Keep this as proof of the attempt.';
      var introNow = name
        ? "Hi, it's " + name + callbackSuffix + ' - calling now'
        : 'Hi, calling now';
      var callbackNow = mobile && !name
        ? ' If we miss each other, please call me back at ' + mobile + '.'
        : ' If we miss each other, please call me back.';
      recipient = introNow + (about ? ' about ' + about : '') + '.' + callbackNow + signOff;
    } else {
      caller = 'RingLater proof (ref ' + r.ref + '): You scheduled a call to ' + r.display +
        (r.host ? ' (via ' + r.host + ')' : '') + ' for ' + fmtWhenAt(r.scheduledFor) + '.' +
        reLine + ' Reminder 5 min before.';
      var intro = name
        ? "Hi, it's " + name + callbackSuffix + '. Could we speak '
        : 'Hi, could we speak ';
      var myNumber = mobile && !name ? ' My number is ' + mobile + '.' : '';
      recipient = intro + fmtWhenAt(r.scheduledFor) + '?' +
        myNumber + reLine + signOff;
    }
    var recipientManage = safeManageUrl(r.manageUrl);
    var callerManage = safeManageUrl(r.callerManageUrl);
    if (recipientManage) recipient += ' Manage: ' + recipientManage;
    if (callerManage) caller += ' Manage: ' + callerManage;
    return { caller: caller, recipient: recipient };
  }

  function isExcluded(host, excludedHosts) {
    if (!host || !excludedHosts) return false;
    var h = String(host).toLowerCase();
    return excludedHosts.some(function (entry) {
      var e = String(entry || '').trim().toLowerCase().replace(/^\*\./, '')
        .replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '').replace(/\.$/, '');
      return e && (h === e || h.slice(-(e.length + 1)) === '.' + e);
    });
  }

  function parseExcluded(text) {
    return String(text || '')
      .split(/[\n,]+/)
      .map(function (s) { return s.trim().toLowerCase().replace(/^\*\./, '')
        .replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '').replace(/\.$/, ''); })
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
    if (diff < 60000) return 'in under a minute';
    if (mins < 60) return 'in ' + mins + ' min';
    var hrs = Math.floor(mins / 60);
    var rem = mins % 60;
    if (hrs < 24) return 'in ' + hrs + ' hr' + (rem ? ' ' + rem + ' min' : '');
    var days = Math.floor(hrs / 24);
    return 'in ' + days + ' day' + (days === 1 ? '' : 's');
  }

  /* --- Update checker helpers (pure; network lives in background.js) --- */
  function parseVersion(v) {
    var m = String(v == null ? '' : v).trim().replace(/^v/i, '')
      .match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
    if (!m) return null;
    return { parts: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] || '' };
  }
  function compareVersions(a, b) {
    var va = parseVersion(a), vb = parseVersion(b);
    if (!va || !vb) return null;
    for (var i = 0; i < 3; i++) {
      if (va.parts[i] !== vb.parts[i]) return va.parts[i] < vb.parts[i] ? -1 : 1;
    }
    if (va.pre === vb.pre) return 0;
    if (!va.pre) return 1; // release > prerelease
    if (!vb.pre) return -1;
    return va.pre < vb.pre ? -1 : 1;
  }
  function safeHttpsUrl(u) {
    try {
      var parsed = new URL(String(u || ''));
      return parsed.protocol === 'https:' ? parsed.href : '';
    } catch (e) { return ''; }
  }
  /* Turn a GitHub "latest release" JSON payload into an update verdict. */
  function parseRelease(json, currentVersion) {
    if (!json || typeof json !== 'object') return null;
    var tag = String(json.tag_name || json.name || '').trim();
    var latest = tag.replace(/^v/i, '');
    if (!parseVersion(latest)) return null;
    var assets = Array.isArray(json.assets) ? json.assets : [];
    var zip = null;
    assets.forEach(function (a) {
      if (!a || !/\.zip$/i.test(a.name || '')) return;
      if (!zip || /ringlater/i.test(a.name)) zip = a;
    });
    var cmp = compareVersions(latest, currentVersion);
    return {
      latestVersion: latest,
      updateAvailable: cmp !== null && cmp > 0,
      releaseUrl: safeHttpsUrl(json.html_url) || UPDATE_PAGE_URL,
      downloadUrl: zip ? safeHttpsUrl(zip.browser_download_url) : '',
      publishedAt: String(json.published_at || '')
    };
  }
  /* Map an HTTP result to stored checker state. A 404 (or any failure)
     is reported generically; Download still opens the GitHub release. */
  function interpretUpdateResponse(status, json, currentVersion, now) {
    var base = { checkedAt: now, latestVersion: '', downloadUrl: '', releaseUrl: UPDATE_PAGE_URL };
    if (status === 404) {
      return Object.assign(base, { status: 'unavailable',
        message: "Couldn't check automatically just now — Download opens the GitHub release." });
    }
    if (status !== 200) {
      return Object.assign(base, { status: 'error',
        message: "Couldn't check (feed returned " + status + '). Try Download instead.' });
    }
    var rel = parseRelease(json, currentVersion);
    if (!rel) {
      return Object.assign(base, { status: 'error',
        message: "Couldn't read the latest release info. Use the download button to check on GitHub." });
    }
    return Object.assign(base, rel, {
      status: rel.updateAvailable ? 'update-available' : 'up-to-date',
      message: rel.updateAvailable
        ? 'RingLater v' + rel.latestVersion + ' is available (you have v' + currentVersion + ').'
        : 'RingLater is up to date (v' + currentVersion + ').'
    });
  }

  /* ---- Book appointment quick picks (v0.4.1) ----
     Clicking a bare datetime-local field in Chrome only focuses a segment;
     the picker opens from the small calendar indicator or showPicker().
     These helpers power quick-pick chips so manual entry is rarely needed. */
  function atTime(base, addDays, hour, minute) {
    var d = new Date(base);
    d.setDate(d.getDate() + addDays);
    d.setHours(hour, minute || 0, 0, 0);
    return d.getTime();
  }
  function isWeekday(ts) {
    var day = new Date(ts).getDay();
    return day >= 1 && day <= 5;
  }
  /* Next weekday 9 AM strictly after the given timestamp's day. */
  function nextWeekday9(fromTs) {
    for (var i = 1; i <= 7; i++) {
      var t = atTime(fromTs, i, 9, 0);
      if (isWeekday(t)) return t;
    }
    return atTime(fromTs, 1, 9, 0);
  }
  /* Sensible default: +1h rounded up to the half hour during the day,
     today 9 AM in the early morning, tomorrow 9 AM in the evening. */
  function defaultBooking(nowTs) {
    var now = new Date(nowTs);
    var hour = now.getHours();
    if (hour < 7) return atTime(nowTs, 0, 9, 0);
    if (hour >= 17) return atTime(nowTs, 1, 9, 0);
    var d = new Date(nowTs + 60 * 60000);
    d.setSeconds(0, 0);
    var rem = d.getMinutes() % 30;
    if (rem) d.setMinutes(d.getMinutes() + (30 - rem));
    if (d.getHours() >= 18) return atTime(nowTs, 1, 9, 0);
    return d.getTime();
  }
  /* Four quick picks, all in the future, de-duplicated by timestamp. */
  function quickPicks(nowTs) {
    var twoHours = new Date(nowTs + 2 * 3600000);
    twoHours.setSeconds(0, 0);
    var rem = twoHours.getMinutes() % 15;
    if (rem) twoHours.setMinutes(twoHours.getMinutes() + (15 - rem));
    var tomorrow9 = atTime(nowTs, 1, 9, 0);
    var tomorrow14 = atTime(nowTs, 1, 14, 0);
    var weekday9 = nextWeekday9(nowTs);
    /* Avoid a chip duplicating "Tomorrow 9 AM": step to the weekday after. */
    if (weekday9 === tomorrow9) weekday9 = nextWeekday9(tomorrow9);
    var picks = [
      { id: 'plus2h', label: 'In 2 hours', ts: twoHours.getTime() },
      { id: 'tomorrow9', label: 'Tomorrow 9:00 AM', ts: tomorrow9 },
      { id: 'tomorrow14', label: 'Tomorrow 2:00 PM', ts: tomorrow14 },
      { id: 'weekday9', label: 'Next weekday 9 AM', ts: weekday9 }
    ];
    var seen = {};
    return picks.filter(function (p) {
      if (p.ts <= nowTs || seen[p.ts]) return false;
      seen[p.ts] = true;
      p.when = fmtWhenAt(p.ts);
      return true;
    });
  }
  /* Format a timestamp as a datetime-local input value (local time). */
  function toLocalInputValue(ts) {
    var d = new Date(ts);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  }
  /* Existing booking rules, shared by UI validation and submit. */
  function validateBooking(ts, nowTs) {
    if (!ts || isNaN(ts)) return 'Pick a date and time.';
    if (ts <= nowTs) return 'Pick a time in the future.';
    if (ts > nowTs + 2 * 365 * 24 * 3600000) return 'Pick a time within the next two years.';
    return '';
  }


  /* ---- v0.8.0: outcomes, reminder sync, export/import, email ---- */
  function validEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v||'').trim()) && String(v).length<=254;}
  /* Apply hosted receipt state to local receipt. Server wins for status/time/
     reason/detail/callback; local outcome/note/links preserved. Returns
     {receipt, changed, note} — pure, used by background sync + tests. */
  function applyHostedSync(local, hosted, timeline){
    var r=Object.assign({},local); var notes=[];
    var serverStatus=hosted&&hosted.status;
    var when=hosted&&hosted.scheduledFor?Date.parse(hosted.scheduledFor):NaN;
    if(!isNaN(when)&&r.choice!=='now'&&when!==r.scheduledFor){r.scheduledFor=when;notes.push('time moved to '+fmtWhenAt(when));}
    if(serverStatus==='cancelled'&&r.status!=='cancelled'){r.status='cancelled';notes.push('cancelled on manage page');}
    else if(serverStatus==='confirmed'&&r.status!=='confirmed'){r.status='confirmed';notes.push('confirmed on manage page');}
    else if((serverStatus==='rescheduled'||serverStatus==='scheduled')&&r.status!=='scheduled'&&r.status!=='confirmed'){r.status='scheduled';}
    else if(serverStatus==='rescheduled'&&r.status==='confirmed'){r.status='scheduled';notes.push('rescheduled — needs confirm');}
    if(hosted){
      if(typeof hosted.reason==='string'&&hosted.reason&&hosted.reason!==r.reason)r.reason=hosted.reason.slice(0,60);
      if(typeof hosted.detail==='string'&&hosted.detail!==(r.detail||''))r.detail=hosted.detail.slice(0,500);
      if(typeof hosted.callerMobile==='string'&&hosted.callerMobile)r.mobile=hosted.callerMobile.slice(0,32);
      if(hosted.updatedAt)r.hostedUpdatedAt=hosted.updatedAt;
    }
    if(notes.length)r.syncNote='Synced: '+notes.join('; ')+'.';
    r.lastSyncedAt=Date.now();
    return {receipt:r,changed:notes.length>0||r.scheduledFor!==local.scheduledFor||r.status!==local.status,note:r.syncNote||''};
  }
  function stripReceiptForExport(r,includeLinks){
    var o={};['id','ref','createdAt','choice','scheduledFor','number','display','host','label','reason','detail','name','mobile','status','outcome','outcomeNote','outcomeAt','syncNote'].forEach(function(k){if(r[k]!=null&&r[k]!=='')o[k]=r[k];});
    if(includeLinks){if(r.manageUrl)o.manageUrl=r.manageUrl;if(r.callerManageUrl)o.callerManageUrl=r.callerManageUrl;}
    return o;
  }
  function buildExport(settings,receipts,opts){
    opts=opts||{};var s=Object.assign({},settings||{});
    /* Never export secrets: email verification token + webhook URL stay home. */
    var email=s.email?{address:s.email.address||'',verified:!!s.email.verified,paused:!!s.email.paused,prefs:s.email.prefs||{}}:undefined;
    delete s.webhookUrl; delete s.smsSendToken; if(email)s.email=email; else delete s.email;
    return {app:'RingLater',kind:'ringlater-export',version:1,exportedAt:new Date().toISOString(),
      includesManageLinks:!!opts.includeLinks,
      warning:opts.includeLinks?'Contains private manage links — anyone with this file can confirm/reschedule/cancel these calls. Keep it private.':'Manage links and secrets excluded.',
      settings:s,receipts:(receipts||[]).map(function(r){return stripReceiptForExport(r,opts.includeLinks);})};
  }
  function parseImport(text){
    var data;try{data=typeof text==='string'?JSON.parse(text):text;}catch(e){return {ok:false,error:'That file is not valid JSON.'};}
    if(!data||data.kind!=='ringlater-export'||!Array.isArray(data.receipts))return {ok:false,error:'That is not a RingLater export file.'};
    if(data.receipts.length>500)return {ok:false,error:'Export has too many receipts (max 500).'};
    var receipts=data.receipts.filter(function(r){return r&&typeof r==='object'&&/^RL-[A-Z0-9]{4}$/.test(r.ref||'')&&r.number&&['now','15','30','60','book'].indexOf(r.choice)!==-1;});
    var settings=(data.settings&&typeof data.settings==='object')?data.settings:{};
    delete settings.webhookUrl; delete settings.smsSendToken; if(settings.email)delete settings.email.token;
    return {ok:true,data:{settings:settings,receipts:receipts},skipped:data.receipts.length-receipts.length};
  }
  function mergeReceipts(existing,imported,mode){
    if(mode==='replace')return (imported||[]).slice(0,200);
    var seen={};var out=[];
    (imported||[]).concat(existing||[]).forEach(function(r){var k=r.id||r.ref;if(seen[k])return;seen[k]=1;out.push(r);});
    return out.sort(function(a,b){return (b.createdAt||0)-(a.createdAt||0);}).slice(0,200);
  }


  /* ---- v0.9.0: calendar links/.ics (stable UID per ref) ---- */
  function icsDate(ts){var d=new Date(ts);function p(n){return String(n).padStart(2,'0');}
    return d.getUTCFullYear()+p(d.getUTCMonth()+1)+p(d.getUTCDate())+'T'+p(d.getUTCHours())+p(d.getUTCMinutes())+p(d.getUTCSeconds())+'Z';}
  function calEvent(r){var start=r.scheduledFor||r.createdAt;var who=r.label||r.display||r.number;
    return {ref:r.ref,title:'Call '+who+' (RingLater '+r.ref+')',start:start,end:start+30*60000,
      description:[r.reason?'Reason: '+r.reason:'',r.detail||'',r.callerManageUrl?'Manage: '+r.callerManageUrl:'','RingLater ref '+r.ref].filter(Boolean).join('\n'),
      location:r.number,cancelled:r.status==='cancelled'};}
  function qs(o){return Object.keys(o).map(function(k){return k+'='+encodeURIComponent(o[k]);}).join('&');}
  function googleCalendarUrl(r){var e=calEvent(r);
    return 'https://calendar.google.com/calendar/render?'+qs({action:'TEMPLATE',text:e.title,
      dates:icsDate(e.start)+'/'+icsDate(e.end),details:e.description,location:e.location});}
  function outlookCalendarUrl(r){var e=calEvent(r);
    return 'https://outlook.live.com/calendar/0/deeplink/compose?'+qs({path:'/calendar/action/compose',rru:'addevent',
      subject:e.title,startdt:new Date(e.start).toISOString(),enddt:new Date(e.end).toISOString(),body:e.description,location:e.location});}
  function buildIcs(r){var e=calEvent(r);function esc(v){return String(v).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');}
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RingLater//StarterDev//EN',e.cancelled?'METHOD:CANCEL':'METHOD:PUBLISH',
    'BEGIN:VEVENT','UID:ringlater-'+e.ref+'@ringlater.starterdev.com','SEQUENCE:0','DTSTAMP:'+icsDate(Date.now()),
    'DTSTART:'+icsDate(e.start),'DTEND:'+icsDate(e.end),'SUMMARY:'+esc(e.title),'DESCRIPTION:'+esc(e.description),
    'LOCATION:'+esc(e.location),e.cancelled?'STATUS:CANCELLED':'STATUS:CONFIRMED','BEGIN:VALARM','TRIGGER:-PT5M',
    'ACTION:DISPLAY','DESCRIPTION:'+esc(e.title),'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n')+'\r\n';}

  global.RingLaterLib = {
    googleCalendarUrl: googleCalendarUrl,
    outlookCalendarUrl: outlookCalendarUrl,
    buildIcs: buildIcs,
    EMERGENCY: EMERGENCY,
    SERVICE_CODES: SERVICE_CODES,
    REASONS: REASONS,
    OUTCOMES: OUTCOMES,
    validEmail: validEmail,
    applyHostedSync: applyHostedSync,
    buildExport: buildExport,
    parseImport: parseImport,
    mergeReceipts: mergeReceipts,
    digitsOf: digitsOf,
    parseTel: parseTel,
    isEmergency: isEmergency,
    formatNumber: formatNumber,
    extractFromText: extractFromText,
    findPhoneNumbers: findPhoneNumbers,
    makeRef: makeRef,
    fmtWhen: fmtWhen,
    fmtWhenAt: fmtWhenAt,
    fmtTime: fmtTime,
    cleanText: cleanText,
    cleanLabel: cleanLabel,
    HOSTED_DEFAULT_ENDPOINT: HOSTED_DEFAULT_ENDPOINT,
    validateHostedEndpoint: validateHostedEndpoint,
    safeManageUrl: safeManageUrl,
    hostedPayload: hostedPayload,
    choiceLabel: choiceLabel,
    receiptTexts: receiptTexts,
    isExcluded: isExcluded,
    parseExcluded: parseExcluded,
    alarmPlan: alarmPlan,
    countdown: countdown,
    UPDATE_FEED_URL: UPDATE_FEED_URL,
    UPDATE_PAGE_URL: UPDATE_PAGE_URL,
    parseVersion: parseVersion,
    compareVersions: compareVersions,
    parseRelease: parseRelease,
    interpretUpdateResponse: interpretUpdateResponse,
    defaultBooking: defaultBooking,
    quickPicks: quickPicks,
    toLocalInputValue: toLocalInputValue,
    validateBooking: validateBooking
  };
})(typeof self !== 'undefined' ? self : this);

/* RingLater background service worker: storage, alarms, notifications,
   context menu, optional webhook. No network calls unless the user sets
   a webhook URL in Options. */
importScripts('lib.js');
var Lib = self.RingLaterLib;

var DEFAULT_SETTINGS = { name: '', mobile: '', enabled: true, excludedHosts: [], webhookUrl: '' };

function getAll(cb) {
  chrome.storage.local.get(['settings', 'receipts', 'scheduled'], function (res) {
    cb({
      settings: Object.assign({}, DEFAULT_SETTINGS, res.settings || {}),
      receipts: res.receipts || [],
      scheduled: res.scheduled || []
    });
  });
}

function setAlarmsFor(item) {
  Lib.alarmPlan(item.scheduledFor, Date.now()).forEach(function (a) {
    chrome.alarms.create('rl-' + a.kind + '-' + item.id, { when: a.when });
  });
}
function clearAlarmsFor(id) {
  chrome.alarms.clear('rl-soon-' + id);
  chrome.alarms.clear('rl-due-' + id);
}

/* Receipts arrive from our own content script, but validate shape and cap
   field sizes before storing or posting to a webhook regardless. */
function sanitizeReceipt(r) {
  if (!r || typeof r !== 'object') return null;
  var choices = ['now', '15', '30', '60', 'book'];
  if (choices.indexOf(r.choice) === -1) return null;
  function str(v, max) { return String(v == null ? '' : v).slice(0, max); }
  var number = str(r.number, 32);
  if (!/^[+\d;ext=]+$/i.test(number)) return null;
  var createdAt = Number(r.createdAt) || Date.now();
  var scheduledFor = r.choice === 'now' ? null : (Number(r.scheduledFor) || null);
  if (r.choice !== 'now' && !scheduledFor) return null;
  return {
    id: str(r.id, 40) || ('r' + createdAt.toString(36)),
    ref: /^RL-[A-Z0-9]{4}$/.test(r.ref || '') ? r.ref : Lib.makeRef(),
    createdAt: createdAt,
    choice: r.choice,
    scheduledFor: scheduledFor,
    number: number,
    display: str(r.display, 40) || number,
    host: str(r.host, 253),
    pageTitle: str(r.pageTitle, 200),
    pageUrl: str(r.pageUrl, 500),
    reason: Lib.REASONS.indexOf(r.reason) !== -1 ? r.reason : '',
    detail: str(r.detail, 140),
    name: str(r.name, 80),
    mobile: str(r.mobile, 32),
    status: r.choice === 'now' ? 'called' : 'scheduled'
  };
}

function saveReceipt(receipt, sendResponse) {
  getAll(function (data) {
    var receipts = [receipt].concat(data.receipts).slice(0, 200);
    var scheduled = data.scheduled;
    if (receipt.choice !== 'now' && receipt.scheduledFor) {
      scheduled = [receipt].concat(scheduled.filter(function (s) { return s.id !== receipt.id; }));
      setAlarmsFor(receipt);
    }
    chrome.storage.local.set({ receipts: receipts, scheduled: scheduled }, function () {
      maybeWebhook(data.settings, receipt);
      sendResponse({ ok: true });
    });
  });
}

function maybeWebhook(settings, receipt) {
  var url = (settings.webhookUrl || '').trim();
  if (!url) return;
  var parsedUrl = null;
  try { parsedUrl = new URL(url); } catch (e) { return; }
  var localHttp = parsedUrl.protocol === 'http:' &&
    (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1');
  if (parsedUrl.protocol !== 'https:' && !localHttp) return;
  var texts = Lib.receiptTexts(receipt);
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'ringlater-extension', receipt: receipt, texts: texts })
  }).catch(function () { /* user's endpoint; failure is non-fatal */ });
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg) return;
  if (msg.type === 'RL_SAVE' && msg.receipt) {
    var clean = sanitizeReceipt(msg.receipt);
    if (!clean) { sendResponse({ ok: false }); return; }
    saveReceipt(clean, sendResponse);
    return true; // async response
  }
  if (msg.type === 'RL_CANCEL' && msg.id) {
    getAll(function (data) {
      clearAlarmsFor(msg.id);
      chrome.storage.local.set({
        scheduled: data.scheduled.filter(function (s) { return s.id !== msg.id; }),
        receipts: data.receipts.map(function (r) {
          return r.id === msg.id ? Object.assign({}, r, { status: 'cancelled' }) : r;
        })
      }, function () { sendResponse({ ok: true }); });
    });
    return true;
  }
});

chrome.alarms.onAlarm.addListener(function (alarm) {
  var m = alarm.name.match(/^rl-(soon|due)-(.+)$/);
  if (!m) return;
  var kind = m[1], id = m[2];
  getAll(function (data) {
    var item = data.scheduled.filter(function (s) { return s.id === id; })[0];
    if (!item) return;
    var title = kind === 'soon'
      ? 'RingLater: call in 5 minutes'
      : 'RingLater: time to call ' + item.display;
    var bits = [item.display];
    if (item.reason) bits.push(item.reason);
    if (item.detail) bits.push(item.detail);
    if (item.host) bits.push('via ' + item.host);
    chrome.notifications.create('rl-note-' + kind + '-' + id, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: title,
      message: bits.join(' · ') + ' (' + item.ref + ')',
      priority: 2,
      requireInteraction: kind === 'due'
    });
    if (kind === 'due') {
      chrome.storage.local.set({
        scheduled: data.scheduled.map(function (s) {
          return s.id === id ? Object.assign({}, s, { status: 'due' }) : s;
        })
      });
    }
  });
});

chrome.notifications.onClicked.addListener(function (notificationId) {
  chrome.notifications.clear(notificationId);
  chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') });
});

function ensureContextMenu() {
  chrome.contextMenus.removeAll(function () {
    chrome.contextMenus.create({
      id: 'ringlater-number',
      title: 'RingLater this number',
      contexts: ['selection', 'link']
    });
  });
}
chrome.runtime.onInstalled.addListener(function () {
  ensureContextMenu();
  getAll(function (data) {
    if (!data.settings) chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
    data.scheduled.forEach(setAlarmsFor);
  });
});
chrome.runtime.onStartup.addListener(function () {
  ensureContextMenu();
  getAll(function (data) { data.scheduled.forEach(setAlarmsFor); });
});

chrome.contextMenus.onClicked.addListener(function (info, tab) {
  if (info.menuItemId !== 'ringlater-number' || !tab || tab.id == null) return;
  var parsed = null;
  if (info.linkUrl && /^tel:/i.test(info.linkUrl)) parsed = Lib.parseTel(info.linkUrl);
  if (!parsed && info.selectionText) parsed = Lib.extractFromText(info.selectionText);
  if (!parsed) {
    chrome.notifications.create('rl-noparse-' + Date.now(), {
      type: 'basic', iconUrl: 'icons/icon128.png',
      title: 'RingLater',
      message: 'Could not find a phone number in that selection.'
    });
    return;
  }
  if (parsed.emergency) return; // never intercept emergency numbers
  chrome.tabs.sendMessage(tab.id, { type: 'RL_OPEN', number: parsed.number, label: '' }, function () {
    if (chrome.runtime.lastError) {
      chrome.notifications.create('rl-noinject-' + Date.now(), {
        type: 'basic', iconUrl: 'icons/icon128.png',
        title: 'RingLater',
        message: 'RingLater cannot run on this page (browser-internal pages are off-limits).'
      });
    }
  });
});

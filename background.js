/* RingLater background service worker: storage, alarms, notifications,
   context menu, optional webhook, update checker. Network calls only for
   a user-set webhook and the update check (daily if enabled, or manual;
   sends no user data). */
importScripts('lib.js');
var Lib = self.RingLaterLib;

var DEFAULT_SETTINGS = { name: '', mobile: '', enabled: true, excludedHosts: [], webhookUrl: '', autoUpdateCheck: true, detectPlainText: true };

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


/* --- Update checker -----------------------------------------------------
   Load-unpacked extensions cannot install updates by themselves (only the
   Chrome Web Store can). This checks GitHub Releases, badges the toolbar
   when a newer version exists, and the popup/options download button opens
   the release so updating is: download zip, unzip into the same permanent
   folder, chrome://extensions -> Reload. While the repo is private the
   unauthenticated API returns 404; that is reported honestly and the
   button still works in a signed-in GitHub tab. No credentials in code,
   no user data sent. GitHub's API sends CORS headers, so no host
   permission is needed for the check. */
var UPDATE_ALARM = 'rl-update-check';
var UPDATE_PERIOD_MINUTES = 24 * 60;

function setUpdateBadge(state) {
  if (!chrome.action || !chrome.action.setBadgeText) return;
  var available = state && state.status === 'update-available';
  chrome.action.setBadgeText({ text: available ? '1' : '' });
  if (available && chrome.action.setBadgeBackgroundColor) {
    chrome.action.setBadgeBackgroundColor({ color: '#0f766e' });
  }
  if (chrome.action.setTitle) {
    chrome.action.setTitle({ title: available
      ? 'RingLater — update v' + state.latestVersion + ' available'
      : 'RingLater' });
  }
}

function checkForUpdates(sendResponse) {
  var current = chrome.runtime.getManifest().version;
  function finish(state) {
    chrome.storage.local.get(['updateCheck'], function (res) {
      var prev = res.updateCheck || {};
      chrome.storage.local.set({ updateCheck: state }, function () {
        setUpdateBadge(state);
        if (state.status === 'update-available' &&
            prev.latestVersion !== state.latestVersion) {
          chrome.notifications.create('rl-update-' + state.latestVersion, {
            type: 'basic', iconUrl: 'icons/icon128.png',
            title: 'RingLater update available',
            message: 'v' + state.latestVersion + ' is ready. Open RingLater and tap Download update.'
          });
        }
        if (sendResponse) sendResponse({ ok: true, updateCheck: state });
      });
    });
  }
  fetch(Lib.UPDATE_FEED_URL, { headers: { 'Accept': 'application/vnd.github+json' } })
    .then(function (res) {
      if (res.status !== 200) {
        finish(Lib.interpretUpdateResponse(res.status, null, current, Date.now()));
        return null;
      }
      return res.json().then(function (json) {
        finish(Lib.interpretUpdateResponse(200, json, current, Date.now()));
      });
    })
    .catch(function () {
      finish({ status: 'error', checkedAt: Date.now(), latestVersion: '',
        downloadUrl: '', releaseUrl: Lib.UPDATE_PAGE_URL,
        message: "Couldn't check (network error) — try Download instead." });
    });
}

function ensureUpdateAlarm() {
  getAll(function (data) {
    if (data.settings.autoUpdateCheck === false) {
      chrome.alarms.clear(UPDATE_ALARM);
      return;
    }
    chrome.alarms.get(UPDATE_ALARM, function (alarm) {
      if (!alarm) {
        chrome.alarms.create(UPDATE_ALARM, { periodInMinutes: UPDATE_PERIOD_MINUTES, delayInMinutes: UPDATE_PERIOD_MINUTES });
      }
    });
    chrome.storage.local.get(['updateCheck'], function (res) {
      var last = res.updateCheck && res.updateCheck.checkedAt;
      if (!last || Date.now() - last > UPDATE_PERIOD_MINUTES * 60000) checkForUpdates();
      else setUpdateBadge(res.updateCheck);
    });
  });
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg) return;
  if (msg.type === 'RL_SAVE' && msg.receipt) {
    var clean = sanitizeReceipt(msg.receipt);
    if (!clean) { sendResponse({ ok: false }); return; }
    saveReceipt(clean, sendResponse);
    return true; // async response
  }
  if (msg.type === 'RL_CHECK_UPDATE') {
    checkForUpdates(sendResponse);
    return true;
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
  if (alarm.name === UPDATE_ALARM) { checkForUpdates(); return; }
  var m = alarm.name.match(/^rl-(soon|due)-(.+)$/);
  if (!m) return;
  var kind = m[1], id = m[2];
  getAll(function (data) {
    var item = data.scheduled.filter(function (s) { return s.id === id; })[0];
    if (!item) return;
    var title = kind === 'soon'
      ? 'RingLater: call in 5 minutes'
      : 'RingLater: time to call ' + item.display;
    var about = [Lib.cleanText(item.reason), Lib.cleanText(item.detail)]
      .filter(Boolean).join(' - ');
    var bits = kind === 'soon' ? [item.display] : [];
    if (about) bits.push('Re: ' + about);
    if (item.host) bits.push('via ' + item.host);
    bits.push('ref ' + item.ref);
    chrome.notifications.create('rl-note-' + kind + '-' + id, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: title,
      message: bits.join(' · '),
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
  if (notificationId.indexOf('rl-update-') === 0) {
    chrome.storage.local.get(['updateCheck'], function (res) {
      var u = res.updateCheck || {};
      chrome.tabs.create({ url: u.downloadUrl || u.releaseUrl || Lib.UPDATE_PAGE_URL });
    });
    return;
  }
  chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') });
});

chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'local' && changes.settings) ensureUpdateAlarm();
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
  ensureUpdateAlarm();
  getAll(function (data) {
    if (!data.settings) chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
    data.scheduled.forEach(setAlarmsFor);
  });
});
chrome.runtime.onStartup.addListener(function () {
  ensureContextMenu();
  ensureUpdateAlarm();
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

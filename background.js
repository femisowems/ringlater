/* RingLater background service worker: storage, alarms, notifications,
   context menu, hosted manage links, optional webhook, update checker.
   Network calls only for hosted receipts (toggle in Options), a user-set
   webhook, and the update check (daily if enabled, or manual). */
importScripts('lib.js');
var Lib = self.RingLaterLib;

var DEFAULT_SETTINGS = { name: '', mobile: '', enabled: true, excludedHosts: [], webhookUrl: '', autoUpdateCheck: true, detectPlainText: true, hostedLinks: true, hostedEndpoint: Lib.HOSTED_DEFAULT_ENDPOINT, toolbarAction: 'popup', smsAuto: false, smsConsentOwn: false, smsSendToken: '', calendarAuto: 'off', email: { address: '', verified: false, paused: false, prefs: { receipts: true, reminders: true, changes: true }, token: '' } };

function getAll(cb) {
  chrome.storage.local.get(['settings', 'receipts', 'scheduled'], function (res) {
    cb({
      settings: Object.assign({}, DEFAULT_SETTINGS, res.settings || {}),
      receipts: res.receipts || [],
      scheduled: res.scheduled || []
    });
  });
}


/* Toolbar click opens popup (default) or side panel (Options choice). */
function applyPanelBehavior() {
  if (!chrome.sidePanel || !chrome.sidePanel.setPanelBehavior) return;
  getAll(function (data) {
    chrome.sidePanel.setPanelBehavior(
      { openPanelOnActionClick: data.settings.toolbarAction === 'sidepanel' },
      function () { void chrome.runtime.lastError; });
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
  /* Reject stale/absurd bookings (clock skew grace: 5 min; horizon: 2 years). */
  if (scheduledFor && (scheduledFor < Date.now() - 5 * 60000 ||
      scheduledFor > Date.now() + 2 * 365 * 24 * 3600000)) return null;
  return {
    id: str(r.id, 40) || ('r' + createdAt.toString(36)),
    ref: /^RL-[A-Z0-9]{4}$/.test(r.ref || '') ? r.ref : Lib.makeRef(),
    createdAt: createdAt,
    choice: r.choice,
    scheduledFor: scheduledFor,
    number: number,
    display: str(r.display, 40) || number,
    host: str(r.host, 253),
    label: Lib.cleanLabel(str(r.label, 200), str(r.display, 40)),
    pageTitle: str(r.pageTitle, 200),
    pageUrl: str(r.pageUrl, 500),
    reason: Lib.REASONS.indexOf(r.reason) !== -1 ? r.reason : '',
    detail: str(r.detail, 140),
    name: str(r.name, 80),
    mobile: str(r.mobile, 32),
    status: r.choice === 'now' ? 'called' : 'scheduled',
    outcome: Lib.OUTCOMES.indexOf(r.outcome) !== -1 ? r.outcome : '',
    outcomeNote: str(r.outcomeNote, 300),
    outcomeAt: Number(r.outcomeAt) || null
  };
}

function saveReceipt(receipt, sendResponse) {
  getAll(function (data) {
    var receipts = [receipt].concat(
      data.receipts.filter(function (r) { return r.id !== receipt.id; })).slice(0, 200);
    /* Prune long-past entries so the queue cannot grow without bound. */
    var cutoff = Date.now() - 7 * 24 * 3600000;
    var scheduled = data.scheduled.filter(function (s) {
      return s.id !== receipt.id && s.scheduledFor > cutoff;
    });
    if (receipt.choice !== 'now' && receipt.scheduledFor) {
      scheduled = [receipt].concat(scheduled).slice(0, 200);
      setAlarmsFor(receipt);
    }
    chrome.storage.local.set({ receipts: receipts, scheduled: scheduled }, function () {
      maybeHosted(data.settings, receipt, function (hosted) {
        if (hosted.status === 'ready') {
          receipt.manageUrl = hosted.manageUrl;
          receipt.callerManageUrl = hosted.callerManageUrl;
        }
        receipt.hostedStatus = hosted.status;
        /* Persist links with the receipt so the queue keeps them. */
        getAll(function (fresh) {
          chrome.storage.local.set({
            receipts: fresh.receipts.map(function (r) {
              return r.id === receipt.id ? Object.assign({}, r, {
                manageUrl: receipt.manageUrl || '', callerManageUrl: receipt.callerManageUrl || '',
                hostedStatus: hosted.status }) : r;
            }),
            scheduled: fresh.scheduled.map(function (s) {
              return s.id === receipt.id ? Object.assign({}, s, {
                manageUrl: receipt.manageUrl || '', callerManageUrl: receipt.callerManageUrl || '',
                hostedStatus: hosted.status }) : s;
            })
          }, function () {
            maybeWebhook(data.settings, receipt);
            maybeEmail(data.settings, receipt, receipt.choice === 'now' ? 'call-now' : 'receipt'); maybeSms(data.settings, receipt, receipt.choice === 'now' ? 'call-now' : 'receipt');
            sendResponse({ ok: true, hosted: hosted });
          });
        });
      });
    });
  });
}

/* Hosted manage links (v0.5.0): POST the minimum receipt fields to the
   configured endpoint and get back two private token links (recipient +
   caller). Any failure — offline, endpoint not deployed yet, bad reply —
   degrades to the local receipt with no link, honestly reported. The
   endpoint's CORS allows extension origins; Options also requests the
   optional per-origin host permission when settings are saved. */
function maybeHosted(settings, receipt, cb) {
  if (settings.hostedLinks === false) { cb({ status: 'off' }); return; }
  var endpoint = Lib.validateHostedEndpoint(settings.hostedEndpoint || Lib.HOSTED_DEFAULT_ENDPOINT);
  if (!endpoint) { cb({ status: 'unavailable', detail: 'Invalid hosted endpoint in Options.' }); return; }
  var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = controller ? setTimeout(function () { controller.abort(); }, 6000) : null;
  function done(result) { if (timer) clearTimeout(timer); cb(result); }
  fetch(endpoint + '/api/receipts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Lib.hostedPayload(receipt)),
    signal: controller ? controller.signal : undefined
  }).then(function (res) {
    if (!res.ok) { done({ status: 'unavailable', detail: 'Hosted endpoint returned HTTP ' + res.status }); return null; }
    return res.json();
  }).then(function (json) {
    if (!json) return;
    var manageUrl = Lib.safeManageUrl(json.manageUrl);
    var callerManageUrl = Lib.safeManageUrl(json.callerManageUrl);
    /* Links must come from the configured endpoint's origin. */
    try {
      if (new URL(manageUrl).origin !== new URL(endpoint).origin ||
          new URL(callerManageUrl).origin !== new URL(endpoint).origin) {
        done({ status: 'unavailable', detail: 'Hosted endpoint returned unexpected links.' });
        return;
      }
    } catch (e) {
      done({ status: 'unavailable', detail: 'Hosted endpoint returned unexpected links.' });
      return;
    }
    done({ status: 'ready', manageUrl: manageUrl, callerManageUrl: callerManageUrl });
  }).catch(function () {
    done({ status: 'unavailable', detail: 'Could not reach the hosted endpoint.' });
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
  var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
  function record(ok, detail) {
    if (timer) clearTimeout(timer);
    chrome.storage.local.set({ webhookStatus: { ok: ok, at: Date.now(), detail: detail } });
  }
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'ringlater-extension', receipt: receipt, texts: texts }),
    signal: controller ? controller.signal : undefined
  }).then(function (res) {
    record(res.ok, res.ok ? 'Delivered (HTTP ' + res.status + ')' : 'Endpoint returned HTTP ' + res.status);
  }).catch(function () { record(false, 'Could not reach the webhook endpoint.'); });
}



/* --- Email receipts (v0.8.0): server sends via Resend when configured;
   honest status stored, never faked. Token is the signed preferences
   capability from guided setup in Options. --- */
function emailEndpoint(settings){return Lib.validateHostedEndpoint(settings.hostedEndpoint||Lib.HOSTED_DEFAULT_ENDPOINT);}
function maybeEmail(settings, receipt, type, extra, cb){
  var em=settings&&settings.email;
  function done(r){ if(cb)cb(r); }
  if(!em||!em.verified||em.paused||!em.token){done({ok:false,skipped:true});return;}
  var endpoint=emailEndpoint(settings); if(!endpoint){done({ok:false});return;}
  var body={token:em.token,type:type,receipt:{ref:receipt.ref,display:receipt.display,number:receipt.number,
    when:receipt.scheduledFor?Lib.fmtWhenAt(receipt.scheduledFor):Lib.fmtWhenAt(receipt.createdAt),
    reason:receipt.reason,detail:receipt.detail,host:receipt.host,
    manageUrl:extra&&extra.toThem?receipt.manageUrl:receipt.callerManageUrl,startIso:new Date(receipt.scheduledFor||receipt.createdAt).toISOString()}};
  if(extra&&extra.toThem){body.toThem=extra.toThem;body.consent=extra.consent===true;}
  fetch(endpoint+'/api/email/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(function(res){return res.json().catch(function(){return {};}).then(function(j){
      var st={ok:res.ok&&!j.skipped,skipped:!!j.skipped,at:Date.now(),type:type,
        detail:j.message||(res.ok?'Email sent.':'Email endpoint returned HTTP '+res.status)};
      chrome.storage.local.set({emailStatus:st}); done(st);});})
    .catch(function(){var st={ok:false,at:Date.now(),type:type,detail:'Could not reach the email endpoint.'};
      chrome.storage.local.set({emailStatus:st});done(st);});
}


/* --- Automatic SMS (v0.9.0): server sends via Twilio when configured.
   Consent floor: own number needs Options consent tick; their number needs
   the per-receipt consent tick in the popup. Honest status, never faked;
   "Text it" remains the fallback. --- */
function maybeSms(settings, receipt, type){
  if(!settings||!settings.smsAuto||!settings.smsSendToken)return;
  var endpoint=emailEndpoint(settings); if(!endpoint)return;
  var jobs=[];
  if(settings.smsConsentOwn&&settings.mobile)jobs.push({to:settings.mobile,consent:true,
    receipt:{ref:receipt.ref,display:receipt.display,number:receipt.number,
      when:Lib.fmtWhenAt(receipt.scheduledFor||receipt.createdAt),reason:receipt.reason,
      detail:receipt.detail,host:receipt.host,manageUrl:receipt.callerManageUrl}});
  if(receipt.smsConsentThem&&receipt.number)jobs.push({to:receipt.number,consent:true,
    receipt:{ref:receipt.ref,display:receipt.name||receipt.mobile||'Your caller',number:receipt.mobile,
      when:Lib.fmtWhenAt(receipt.scheduledFor||receipt.createdAt),reason:receipt.reason,
      detail:receipt.detail,host:receipt.host,manageUrl:receipt.manageUrl}});
  jobs.forEach(function(job){
    fetch(endpoint+'/api/sms/send',{method:'POST',
      headers:{'Content-Type':'application/json','x-ringlater-sms-token':settings.smsSendToken},
      body:JSON.stringify({to:job.to,type:type,consent:true,receipt:job.receipt})})
      .then(function(res){return res.json().catch(function(){return{};}).then(function(j){
        chrome.storage.local.set({smsStatus:{ok:res.ok,at:Date.now(),type:type,
          detail:j.message||(res.ok?'Text sent ('+(j.status||'queued')+').':'SMS endpoint returned HTTP '+res.status)}});});})
      .catch(function(){chrome.storage.local.set({smsStatus:{ok:false,at:Date.now(),type:type,detail:'Could not reach the SMS endpoint.'}});});
  });
}

/* --- Reminder sync (v0.8.0): poll hosted status for upcoming receipts.
   Manage-page reschedule/cancel/confirm updates local receipt, alarms and
   queue; server wins, outcome preserved, offline is a no-op. --- */
var SYNC_ALARM='rl-sync'; var syncInFlight=false;
function parseManage(url){try{var u=new URL(url);var m=u.pathname.match(/\/r\/(RL-[A-Z0-9]{4})$/);var t=u.searchParams.get('t');
  return m&&t?{ref:m[1],token:t,origin:u.origin}:null;}catch(e){return null;}}
function syncHosted(cb){
  if(syncInFlight){if(cb)cb({ok:true,changed:0});return;}
  syncInFlight=true;
  getAll(function(data){
    var endpoint=emailEndpoint(data.settings);
    var targets=data.receipts.filter(function(r){return r.callerManageUrl&&r.status!=='cancelled'&&
      (r.choice==='now'?Date.now()-r.createdAt<7*24*3600000:(r.scheduledFor&&r.scheduledFor>Date.now()-24*3600000));}).slice(0,30);
    if(!endpoint||!targets.length){syncInFlight=false;if(cb)cb({ok:true,changed:0});return;}
    var changed=0,pending=targets.length,updates={};
    function finish(){
      if(--pending>0)return;
      syncInFlight=false;
      if(!changed){chrome.storage.local.set({syncStatus:{ok:true,at:Date.now(),changed:0}});if(cb)cb({ok:true,changed:0});return;}
      getAll(function(fresh){
        var receipts=fresh.receipts.map(function(r){return updates[r.id]||r;});
        var scheduled=receipts.filter(function(r){return r.choice!=='now'&&r.status!=='cancelled'&&r.scheduledFor&&r.scheduledFor>Date.now()-7*24*3600000;}).slice(0,200);
        chrome.storage.local.set({receipts:receipts,scheduled:scheduled,syncStatus:{ok:true,at:Date.now(),changed:changed}},function(){
          scheduled.forEach(function(item){clearAlarmsFor(item.id);if(item.status==='scheduled'||item.status==='confirmed')setAlarmsFor(item);});
          Object.keys(updates).forEach(function(id){var u=updates[id];
            if(u.status==='cancelled'){clearAlarmsFor(id);maybeEmail(fresh.settings,u,'cancelled');maybeSms(fresh.settings,u,'cancelled');}
            else if(u.syncNote&&/time moved/.test(u.syncNote)){maybeEmail(fresh.settings,u,'rescheduled');maybeSms(fresh.settings,u,'rescheduled');}});
          if(cb)cb({ok:true,changed:changed});
        });
      });
    }
    targets.forEach(function(r){
      var parsed=parseManage(r.callerManageUrl);
      if(!parsed||parsed.origin!==new URL(endpoint).origin){finish();return;}
      fetch(endpoint+'/api/receipts/'+parsed.ref+'?t='+encodeURIComponent(parsed.token))
        .then(function(res){return res.ok?res.json():null;})
        .then(function(j){if(j&&j.receipt){var out=Lib.applyHostedSync(r,j.receipt,j.timeline);
          if(out.changed){updates[r.id]=out.receipt;changed++;}}finish();})
        .catch(function(){finish();});
    });
  });
}
function ensureSyncAlarm(){chrome.alarms.get(SYNC_ALARM,function(a){if(!a)chrome.alarms.create(SYNC_ALARM,{periodInMinutes:15,delayInMinutes:1});});}

/* --- Update checker -----------------------------------------------------
   Load-unpacked extensions cannot install updates by themselves (only the
   Chrome Web Store can). This checks GitHub Releases, badges the toolbar
   when a newer version exists, and the popup/options download button opens
   the release so updating is: download zip, unzip into the same permanent
   folder, chrome://extensions -> Reload. The repo is public, so the
   unauthenticated Releases API answers the check directly and Download
   opens the release asset. No credentials in code,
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

var updateCheckInFlight = false;
function checkForUpdates(sendResponse) {
  if (updateCheckInFlight) {
    if (sendResponse) chrome.storage.local.get(['updateCheck'], function (res) {
      sendResponse({ ok: true, updateCheck: res.updateCheck || null });
    });
    return;
  }
  updateCheckInFlight = true;
  var current = chrome.runtime.getManifest().version;
  function finish(state) {
    updateCheckInFlight = false;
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
  var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = controller ? setTimeout(function () { controller.abort(); }, 10000) : null;
  fetch(Lib.UPDATE_FEED_URL, { headers: { 'Accept': 'application/vnd.github+json' },
    signal: controller ? controller.signal : undefined })
    .then(function (res) { if (timer) clearTimeout(timer); return res; })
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

/* --- Reaching already-open tabs -----------------------------------------
   After install/update, tabs opened earlier hold an orphaned content
   script that no longer answers messages. Rather than demanding broad
   host access to re-inject everywhere, we use the activeTab grant that a
   toolbar/context-menu invocation already gives us, plus the scripting
   permission, to inject into just that tab on demand. The content script
   is idempotent (window flag), so re-injection never duplicates UI or
   plain-text wrapping. Browser-internal pages still refuse, honestly. */
function sendToTab(tabId, msg, cb) {
  chrome.tabs.sendMessage(tabId, msg, function () {
    if (!chrome.runtime.lastError) { cb(true); return; }
    if (!chrome.scripting || !chrome.scripting.executeScript) { cb(false); return; }
    chrome.scripting.executeScript(
      { target: { tabId: tabId }, files: ['lib.js', 'content.js'] },
      function () {
        if (chrome.runtime.lastError) { cb(false); return; }
        chrome.tabs.sendMessage(tabId, msg, function () {
          cb(!chrome.runtime.lastError);
        });
      });
  });
}

/* On startup/install: re-arm alarms, and surface calls that came due
   while Chrome was closed (within 24h) instead of silently dropping them. */
function reconcileScheduled() {
  getAll(function (data) {
    var now = Date.now();
    var changed = false;
    var scheduled = data.scheduled.map(function (item) {
      if (item.status === 'scheduled' && item.scheduledFor <= now) {
        changed = true;
        if (now - item.scheduledFor <= 24 * 3600000) {
          chrome.notifications.create('rl-note-due-' + item.id, {
            type: 'basic', iconUrl: 'icons/icon128.png',
            title: 'RingLater: time to call ' + item.display,
            message: 'This came due while Chrome was closed · ref ' + item.ref,
            priority: 2, requireInteraction: true,
            buttons: [{ title: 'Call now' }, { title: 'Snooze 10 min' }]
          });
          return Object.assign({}, item, { status: 'due' });
        }
        return Object.assign({}, item, { status: 'missed' });
      }
      return item;
    }).filter(function (item) { return item.scheduledFor > now - 7 * 24 * 3600000; });
    if (changed || scheduled.length !== data.scheduled.length) {
      chrome.storage.local.set({ scheduled: scheduled });
    }
    scheduled.forEach(function (item) {
      if (item.status === 'scheduled') setAlarmsFor(item);
    });
  });
}

/* Side-panel presence (v0.8.1): the panel holds a runtime Port open
   while visible. Number clicks route to it instead of a modal. */
var sidePanelPorts = new Set();
chrome.runtime.onConnect.addListener(function (port) {
  if (port.name !== 'ringlater-sidepanel') return;
  port._windowId = null;
  sidePanelPorts.add(port);
  port.onMessage.addListener(function (m) {
    if (m && m.type === 'RL_SIDE_HELLO') port._windowId = m.windowId;
  });
  port.onDisconnect.addListener(function () { sidePanelPorts.delete(port); });
});
function routeToSidePanel(payload, windowId) {
  var sent = false;
  sidePanelPorts.forEach(function (port) {
    if (windowId != null && port._windowId != null && port._windowId !== windowId) return;
    try { port.postMessage(Object.assign({ type: 'RL_SIDE_SCHEDULE' }, payload)); sent = true; }
    catch (e) { sidePanelPorts.delete(port); }
  });
  return sent;
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg) return;
  if (msg.type === 'RL_ROUTE_CLICK') {
    var parsed = Lib.parseTel(msg.number);
    if (!parsed || parsed.emergency) { sendResponse({ routed: 'popup' }); return; }
    var payload = {
      number: parsed.number, display: parsed.display,
      label: Lib.cleanLabel(String(msg.label || '').slice(0, 200), parsed.display),
      host: String(msg.host || '').slice(0, 253),
      pageTitle: String(msg.pageTitle || '').slice(0, 200),
      pageUrl: String(msg.pageUrl || '').slice(0, 500)
    };
    var winId = sender && sender.tab ? sender.tab.windowId : null;
    sendResponse({ routed: routeToSidePanel(payload, winId) ? 'sidepanel' : 'popup' });
    return;
  }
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

  if (msg.type === 'RL_SYNC') { syncHosted(sendResponse); return true; }
  if (msg.type === 'RL_OUTCOME' && msg.id) {
    getAll(function (data) {
      var outcome = Lib.OUTCOMES.indexOf(msg.outcome) !== -1 ? msg.outcome : '';
      var patch = { outcome: outcome, outcomeNote: String(msg.note || '').slice(0, 300), outcomeAt: outcome ? Date.now() : null };
      chrome.storage.local.set({
        receipts: data.receipts.map(function (r) { return r.id === msg.id ? Object.assign({}, r, patch) : r; }),
        scheduled: data.scheduled.map(function (r) { return r.id === msg.id ? Object.assign({}, r, patch) : r; })
      }, function () { sendResponse({ ok: true }); });
    });
    return true;
  }
  if (msg.type === 'RL_EMAIL_SEND' && msg.id) {
    getAll(function (data) {
      var r = data.receipts.filter(function (x) { return x.id === msg.id; })[0];
      if (!r) { sendResponse({ ok: false, detail: 'Receipt not found.' }); return; }
      maybeEmail(data.settings, r, msg.emailType || (r.choice === 'now' ? 'call-now' : 'receipt'),
        { toThem: msg.toThem || '', consent: msg.consent === true }, sendResponse);
    });
    return true;
  }
  if (msg.type === 'RL_IMPORT' && Array.isArray(msg.receipts)) {
    getAll(function (data) {
      var imported = msg.receipts.map(function (r) {
        var clean = sanitizeReceipt(Object.assign({}, r, { scheduledFor: r.scheduledFor || Date.now() + 3600000 }));
        if (!clean) return null;
        clean.scheduledFor = r.choice === 'now' ? null : (Number(r.scheduledFor) || null);
        clean.status = ['scheduled','confirmed','cancelled','called','due','missed'].indexOf(r.status) !== -1 ? r.status : clean.status;
        if (Lib.safeManageUrl(r.manageUrl)) clean.manageUrl = r.manageUrl;
        if (Lib.safeManageUrl(r.callerManageUrl)) clean.callerManageUrl = r.callerManageUrl;
        return clean;
      }).filter(Boolean);
      var receipts = Lib.mergeReceipts(data.receipts, imported, msg.mode === 'replace' ? 'replace' : 'merge');
      var settings = Object.assign({}, data.settings, msg.settings || {});
      if (settings.email && data.settings.email && data.settings.email.token) settings.email = Object.assign({}, settings.email, { token: data.settings.email.token });
      var scheduled = receipts.filter(function (r) { return r.choice !== 'now' && r.status !== 'cancelled' && r.scheduledFor && r.scheduledFor > Date.now() - 7*24*3600000; }).slice(0, 200);
      chrome.storage.local.set({ receipts: receipts, scheduled: scheduled, settings: settings }, function () {
        scheduled.forEach(function (item) { clearAlarmsFor(item.id); if (item.scheduledFor > Date.now()) setAlarmsFor(item); });
        sendResponse({ ok: true, imported: imported.length, total: receipts.length });
      });
    });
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
  if (alarm.name === SYNC_ALARM) { syncHosted(); return; }
  var om = alarm.name.match(/^rl-outcome-(.+)$/);
  if (om) { getAll(function (data) { var it = data.receipts.filter(function (r) { return r.id === om[1]; })[0];
    if (it && !it.outcome) chrome.notifications.create('rl-outcome-note-' + it.id, { type: 'basic', iconUrl: 'icons/icon128.png',
      title: 'How did the call go?', message: it.display + ' · ref ' + it.ref + ' — tap to mark Answered, Missed, Voicemail or No answer.',
      buttons: [{ title: 'Answered' }, { title: 'Missed' }] }); }); return; }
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
      requireInteraction: kind === 'due',
      buttons: [{ title: 'Call now' }, { title: 'Snooze 10 min' }]
    });
    if (kind === 'soon') { maybeEmail(data.settings, item, 'reminder'); maybeSms(data.settings, item, 'reminder'); }
    if (kind === 'due') { chrome.alarms.create('rl-outcome-' + id, { when: Date.now() + 15 * 60000 });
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
  chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?queue=1') });
});


/* Reminder buttons: Call now dials; Snooze 10 min moves the call (and
   its alarms + receipt) 10 minutes out. Dismiss is the notification's
   own close. */
chrome.notifications.onButtonClicked.addListener(function (notificationId, buttonIndex) {
  var om2 = notificationId.match(/^rl-outcome-note-(.+)$/);
  if (om2) { chrome.notifications.clear(notificationId);
    getAll(function (data) { var patch = { outcome: buttonIndex === 0 ? 'Answered' : 'Missed', outcomeAt: Date.now() };
      chrome.storage.local.set({ receipts: data.receipts.map(function (r) { return r.id === om2[1] ? Object.assign({}, r, patch) : r; }) }); });
    return; }
  var m = notificationId.match(/^rl-note-(?:soon|due)-(.+)$/);
  if (!m) return;
  var id = m[1];
  chrome.notifications.clear(notificationId);
  getAll(function (data) {
    var item = data.scheduled.filter(function (s) { return s.id === id; })[0] ||
      data.receipts.filter(function (r) { return r.id === id; })[0];
    if (!item) return;
    if (buttonIndex === 0) {
      chrome.tabs.create({ url: 'tel:' + item.number });
      return;
    }
    var when = Date.now() + 10 * 60000;
    clearAlarmsFor(id);
    var moved = Object.assign({}, item, { scheduledFor: when, status: 'scheduled' });
    setAlarmsFor(moved);
    chrome.storage.local.set({
      scheduled: [moved].concat(data.scheduled.filter(function (s) { return s.id !== id; })),
      receipts: data.receipts.map(function (r) {
        return r.id === id ? Object.assign({}, r, { scheduledFor: when, status: 'scheduled' }) : r;
      })
    });
    chrome.notifications.create('rl-snoozed-' + id, {
      type: 'basic', iconUrl: 'icons/icon128.png', title: 'RingLater: snoozed',
      message: 'Call to ' + item.display + ' moved 10 minutes · ref ' + item.ref
    });
  });
});

chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'local' && changes.settings) { ensureUpdateAlarm(); applyPanelBehavior(); }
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
  applyPanelBehavior();
  reconcileScheduled();
  ensureSyncAlarm();
  syncHosted();
});
chrome.runtime.onStartup.addListener(function () {
  ensureContextMenu();
  ensureUpdateAlarm();
  applyPanelBehavior();
  reconcileScheduled();
  ensureSyncAlarm();
  syncHosted();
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
  if (parsed.emergency) {
    chrome.notifications.create('rl-emergency-' + Date.now(), {
      type: 'basic', iconUrl: 'icons/icon128.png',
      title: 'RingLater',
      message: 'Emergency/service numbers always dial directly — RingLater never intercepts them.'
    });
    return;
  }
  if (routeToSidePanel({ number: parsed.number, display: parsed.display, label: '', host: '', pageTitle: tab.title || '', pageUrl: tab.url || '' }, tab.windowId)) return;
  sendToTab(tab.id, { type: 'RL_OPEN', number: parsed.number, label: '' }, function (ok) {
    if (!ok) {
      chrome.notifications.create('rl-noinject-' + Date.now(), {
        type: 'basic', iconUrl: 'icons/icon128.png',
        title: 'RingLater',
        message: 'RingLater cannot run on this page (browser-internal pages are off-limits). Reload the tab and try again.'
      });
    }
  });
});

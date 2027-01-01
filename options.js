(function () {
  'use strict';
  var Lib = window.RingLaterLib;
  var fields = {
    enabled: document.getElementById('enabled'),
    detectPlain: document.getElementById('detect-plain'),
    name: document.getElementById('name'),
    mobile: document.getElementById('mobile'),
    excluded: document.getElementById('excluded'),
    webhook: document.getElementById('webhook'),
    autoUpdate: document.getElementById('auto-update'),
    hostedLinks: document.getElementById('hosted-links'),
    hostedEndpoint: document.getElementById('hosted-endpoint'),
    toolbarPopup: document.getElementById('toolbar-popup'),
    toolbarSidepanel: document.getElementById('toolbar-sidepanel'),
    smsAuto: document.getElementById('sms-auto'),
    smsConsentOwn: document.getElementById('sms-consent-own'),
    smsToken: document.getElementById('sms-token'),
    calendarAuto: document.getElementById('calendar-auto')
  };
  var $ = function (id) { return document.getElementById(id); };
  var toastTimer = null;
  function notify(message, ok) {
    var toast = $('options-toast');
    toast.textContent = message;
    toast.className = 'options-toast' + (ok ? ' ok' : '');
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 6500);
  }
  function endpoint() { return Lib.validateHostedEndpoint(fields.hostedEndpoint.value) || Lib.HOSTED_DEFAULT_ENDPOINT; }
  var providerState = { email: null, sms: null }; // true configured, false setup-needed, 'unreachable'
  var providerChecks = {};
  var PROVIDERS = {
    email: { label: 'Email', service: 'Resend', path: '/api/email/status', banner: 'email-setup-banner', status: 'email-status',
      buttons: ['email-start', 'email-verify', 'email-test'],
      needed: 'Email setup needed — Resend is not configured on the hosted server, so no code or email will be sent. Configure RESEND_API_KEY and EMAIL_FROM on the server, then reopen Options.' },
    sms: { label: 'SMS', service: 'Twilio', path: '/api/sms/status', banner: 'sms-setup-banner', status: 'sms-status',
      buttons: ['sms-test'],
      needed: 'SMS setup needed — Twilio is not configured on the hosted server, so no text will be sent. Configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER and SMS_SEND_TOKEN, then reopen Options. “Text it” still works.' }
  };
  function renderProvider(kind) {
    var cfg = PROVIDERS[kind], banner = $(cfg.banner), state = providerState[kind];
    cfg.buttons.forEach(function (id) { var b = $(id); if (b) b.classList.toggle('setup-needed', state !== true); });
    if (state === true) {
      banner.className = 'setup-banner ok';
      banner.innerHTML = '<strong>✓ ' + cfg.label + ' sending is configured</strong>' + cfg.service + ' is ready on the hosted server.';
    } else if (state === false) {
      banner.className = 'setup-banner warn';
      banner.innerHTML = '<strong>⚠ ' + cfg.label + ' setup needed — nothing will be sent</strong>' + cfg.needed;
    } else if (state === 'unreachable') {
      banner.className = 'setup-banner warn';
      banner.innerHTML = '<strong>⚠ Could not check ' + cfg.label + ' setup</strong>The hosted endpoint did not answer, so ' + cfg.label.toLowerCase() + ' sending may not work. Check the endpoint above and your connection, then reopen Options.';
    } else {
      banner.className = 'setup-banner checking';
      banner.textContent = 'Checking ' + cfg.label.toLowerCase() + ' setup…';
    }
  }
  function checkProvider(kind) {
    if (providerChecks[kind]) return providerChecks[kind];
    renderProvider(kind);
    providerChecks[kind] = fetch(endpoint() + PROVIDERS[kind].path)
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        providerState[kind] = j.configured === true;
        renderProvider(kind);
        return providerState[kind];
      })
      .catch(function () {
        providerState[kind] = 'unreachable';
        renderProvider(kind);
        return providerState[kind];
      })
      .then(function (state) { providerChecks[kind] = null; return state; });
    return providerChecks[kind];
  }
  function providerBlocked(kind) {
    var cfg = PROVIDERS[kind];
    if (providerState[kind] === true) return false;
    var message = providerState[kind] === 'unreachable'
      ? '⚠ Could not reach the hosted endpoint — ' + cfg.label.toLowerCase() + ' was not sent. Check the endpoint/connection and try again.'
      : '⚠ ' + cfg.needed;
    $(cfg.status).textContent = message;
    renderProvider(kind);
    $(cfg.banner).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    notify(message);
    return true;
  }
  function ensureProvider(kind) {
    if (providerState[kind] !== null) return Promise.resolve(!providerBlocked(kind));
    return checkProvider(kind).then(function () { return !providerBlocked(kind); });
  }
  var version = chrome.runtime.getManifest().version;
  document.getElementById('version-line').textContent = 'Installed version: v' + version;
  var updateStatusEl = document.getElementById('update-status');
  var downloadEl = document.getElementById('download-update');
  var updateStepsEl = document.getElementById('update-steps');
  var checkBtn = document.getElementById('check-update');
  function renderUpdate(u) {
    if (!u || !u.status) { updateStatusEl.textContent = 'Not checked yet.'; return; }
    var when = u.checkedAt ? ' Last checked ' + Lib.fmtWhen(u.checkedAt) + '.' : '';
    updateStatusEl.textContent = (u.message || '') + when;
    var available = u.status === 'update-available';
    var show = available || u.status === 'unavailable' || u.status === 'error';
    downloadEl.hidden = !show;
    updateStepsEl.hidden = !show;
    downloadEl.href = u.downloadUrl || u.releaseUrl || Lib.UPDATE_PAGE_URL;
    downloadEl.textContent = available ? 'Download v' + u.latestVersion : 'Open releases on GitHub';
  }
  chrome.storage.local.get(['updateCheck'], function (res) { renderUpdate(res.updateCheck); });
  checkBtn.addEventListener('click', function () {
    checkBtn.disabled = true;
    updateStatusEl.textContent = 'Checking for updates…';
    chrome.runtime.sendMessage({ type: 'RL_CHECK_UPDATE' }, function (res) {
      void chrome.runtime.lastError;
      checkBtn.disabled = false;
      if (!res || !res.updateCheck) {
        updateStatusEl.textContent = '⚠ Update check did not complete — nothing was changed. Try again, or open GitHub Releases below.';
        downloadEl.hidden = false; updateStepsEl.hidden = false;
        notify(updateStatusEl.textContent);
        return;
      }
      renderUpdate(res.updateCheck);
    });
  });
  var savedEl = document.getElementById('saved');

  chrome.storage.local.get(['webhookStatus'], function (res) {
    var w = res.webhookStatus;
    if (w) document.getElementById('webhook-status').textContent =
      'Last webhook delivery: ' + (w.ok ? '✓ ' : '✕ ') + w.detail + ' (' + Lib.fmtWhen(w.at) + ')';
  });
  var emailSettings = null;
  chrome.storage.local.get(['settings'], function (res) {
    var s = res.settings || {};
    emailSettings = s.email || null;
    renderEmail();
    fields.enabled.checked = s.enabled !== false;
    fields.detectPlain.checked = s.detectPlainText !== false;
    fields.name.value = s.name || '';
    fields.mobile.value = s.mobile || '';
    fields.excluded.value = (s.excludedHosts || []).join('\n');
    fields.webhook.value = s.webhookUrl || '';
    fields.autoUpdate.checked = s.autoUpdateCheck !== false;
    fields.hostedLinks.checked = s.hostedLinks !== false;
    fields.hostedEndpoint.value = s.hostedEndpoint || Lib.HOSTED_DEFAULT_ENDPOINT;
    fields.toolbarSidepanel.checked = s.toolbarAction === 'sidepanel';
    fields.toolbarPopup.checked = s.toolbarAction !== 'sidepanel';
    fields.smsAuto.checked = s.smsAuto === true;
    fields.smsConsentOwn.checked = s.smsConsentOwn === true;
    fields.smsToken.value = s.smsSendToken || '';
    fields.calendarAuto.value = s.calendarAuto || 'off';
    checkProvider('email');
    checkProvider('sms');
  });
  fields.hostedEndpoint.addEventListener('change', function () {
    providerState.email = null; providerState.sms = null;
    checkProvider('email'); checkProvider('sms');
  });

  document.getElementById('save').addEventListener('click', function () {
    var webhook = fields.webhook.value.trim();
    var webhookOrigin = '';
    if (webhook) {
      var parsedUrl = null;
      try { parsedUrl = new URL(webhook); } catch (e) { /* handled below */ }
      var localHttp = parsedUrl && parsedUrl.protocol === 'http:' &&
        (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1');
      if (!parsedUrl || (parsedUrl.protocol !== 'https:' && !localHttp)) {
        savedEl.textContent = '⚠ Webhook must be an https:// URL (http:// only for localhost). Nothing was saved.';
        notify(savedEl.textContent); return;
      }
      webhookOrigin = parsedUrl.origin;
    }
    var hostedEndpoint = Lib.validateHostedEndpoint(fields.hostedEndpoint.value);
    if (fields.hostedLinks.checked && !hostedEndpoint) {
      savedEl.textContent = '⚠ Hosted endpoint must be an https:// URL (http:// only for localhost). Nothing was saved.';
      notify(savedEl.textContent); return;
    }
    var settings = {
      hostedLinks: fields.hostedLinks.checked,
      hostedEndpoint: hostedEndpoint || Lib.HOSTED_DEFAULT_ENDPOINT,
      enabled: fields.enabled.checked,
      detectPlainText: fields.detectPlain.checked,
      name: fields.name.value.trim(),
      mobile: fields.mobile.value.trim(),
      excludedHosts: Lib.parseExcluded(fields.excluded.value),
      webhookUrl: webhook,
      autoUpdateCheck: fields.autoUpdate.checked,
      toolbarAction: fields.toolbarSidepanel.checked ? 'sidepanel' : 'popup',
      smsAuto: fields.smsAuto.checked,
      smsConsentOwn: fields.smsConsentOwn.checked,
      smsSendToken: fields.smsToken.value.trim(),
      calendarAuto: fields.calendarAuto.value,
      email: emailSettings || { address: '', verified: false, paused: false, prefs: { receipts: true, reminders: true, changes: true }, token: '' }
    };
    function save() {
      chrome.storage.local.set({ settings: settings }, function () {
        savedEl.textContent = 'Saved ✓';
        setTimeout(function () { savedEl.textContent = ''; }, 2000);
      });
    }
    var origins = [];
    if (webhookOrigin) origins.push(webhookOrigin + '/*');
    if (settings.hostedLinks) {
      try { origins.push(new URL(settings.hostedEndpoint).origin + '/*'); } catch (e) { /* validated above */ }
    }
    origins = origins.filter(function (o, i) { return origins.indexOf(o) === i; });
    if (origins.length && chrome.permissions && chrome.permissions.request) {
      // Ask only for the origins the user configured (optional permission).
      chrome.permissions.request({ origins: origins }, function (granted) {
        if (!granted) {
          notify('Saved, but Chrome did not grant access to the configured origin(s).');
          savedEl.textContent = 'Saved, but Chrome did not grant access to the configured origin(s) — hosted links/webhook may not work until allowed.';
          chrome.storage.local.set({ settings: settings });
          return;
        }
        save();
      });
    } else {
      save();
    }
  });


  /* ---- SMS status/test (v0.9.0) ---- */
  chrome.storage.local.get(['smsStatus'], function (res) {
    if (res.smsStatus) $('sms-status').textContent = 'Last text: ' + (res.smsStatus.ok ? '✓ ' : '') + res.smsStatus.detail + ' (' + Lib.fmtWhen(res.smsStatus.at) + ')';
  });
  $('sms-check').addEventListener('click', function () {
    $('sms-status').textContent = 'Checking SMS setup…';
    providerState.sms = null;
    checkProvider('sms').then(function (state) {
      if (state === true) { $('sms-status').textContent = 'SMS configured ✓ Twilio is ready.'; notify('SMS configured ✓', true); }
      else providerBlocked('sms');
    });
  });
  $('sms-test').addEventListener('click', function () {
    ensureProvider('sms').then(function (ready) {
      if (!ready) return;
      var mobile = fields.mobile.value.trim();
      if (!fields.smsConsentOwn.checked) { $('sms-status').textContent = '⚠ Tick “Text my own mobile” first — consent is required. No text was sent.'; notify($('sms-status').textContent); return; }
      if (!mobile) { $('sms-status').textContent = '⚠ Add your mobile above first, then Save. No text was sent.'; notify($('sms-status').textContent); return; }
      if (!fields.smsToken.value.trim()) { $('sms-status').textContent = '⚠ Paste the server SMS_SEND_TOKEN first, then Save. No text was sent.'; notify($('sms-status').textContent); return; }
      $('sms-status').textContent = 'Sending test…';
      fetch(endpoint() + '/api/sms/send', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-ringlater-sms-token': fields.smsToken.value.trim() },
        body: JSON.stringify({ to: mobile, type: 'test', consent: true, receipt: {} }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
          $('sms-status').textContent = r.ok ? 'Test text sent ✓ (' + (j.status || 'queued') + ')' : '⚠ ' + (j.message || ('HTTP ' + r.status)) + ' No text was sent.';
          notify($('sms-status').textContent, r.ok); }); })
        .catch(function () { $('sms-status').textContent = '⚠ Could not reach the SMS endpoint. No text was sent.'; notify($('sms-status').textContent); });
    });
  });

  /* ---- Email guided setup (B) + export/import (v0.8.0) ---- */
  var challenge = '';
  function emailApi(path, body) {
    return fetch(endpoint() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok) { if (/not set up|RESEND_API_KEY|EMAIL_FROM/i.test(j.message || '')) { providerState.email = false; renderProvider('email'); } throw new Error(j.message || ('HTTP ' + res.status)); } return j; }); });
  }
  function saveEmail(em, note) {
    emailSettings = em;
    chrome.storage.local.get(['settings'], function (res) {
      var settings = Object.assign({}, res.settings || {}, { email: em });
      chrome.storage.local.set({ settings: settings }, function () { renderEmail(); if (note) $('email-status').textContent = note; });
    });
  }
  function renderEmail() {
    var em = emailSettings || {};
    var verified = !!(em.verified && em.token);
    $('email-address').value = em.address || $('email-address').value || '';
    $('email-step-prefs').hidden = !verified;
    $('email-step-done').hidden = !verified;
    if (verified) {
      var prefs = em.prefs || {};
      $('email-pref-receipts').checked = prefs.receipts !== false;
      $('email-pref-reminders').checked = prefs.reminders !== false;
      $('email-pref-changes').checked = prefs.changes !== false;
      $('email-done-line').textContent = em.paused ? 'Email receipts paused for ' + em.address + '.' : 'Email receipts are on for ' + em.address + '.';
      $('email-pause').textContent = em.paused ? 'Resume' : 'Pause';
      $('email-state').textContent = 'Verified ✓ — from RingLater via the hosted endpoint.';
    } else {
      $('email-state').textContent = em.address ? 'Not verified yet — send a code to finish.' : 'Not set up yet.';
    }
  }
  chrome.storage.local.get(['emailStatus'], function (res) {
    if (res.emailStatus) $('email-status').textContent = 'Last email: ' + (res.emailStatus.ok ? '✓ ' : '') + res.emailStatus.detail + ' (' + Lib.fmtWhen(res.emailStatus.at) + ')';
  });
  $('email-start').addEventListener('click', function () {
    var email = $('email-address').value.trim().toLowerCase();
    if (!Lib.validEmail(email)) { $('email-status').textContent = '⚠ Enter a valid email address first. No code was sent.'; notify($('email-status').textContent); $('email-address').focus(); return; }
    ensureProvider('email').then(function (ready) {
      if (!ready) return;
      $('email-status').textContent = 'Sending code…';
      emailApi('/api/email/start', { email: email }).then(function (j) {
        challenge = j.challenge; $('email-step-code').hidden = false;
        $('email-status').textContent = j.message || 'Code sent — check your inbox.';
        notify('Code sent — check your inbox.', true);
        $('email-code').focus();
      }).catch(function (e) { $('email-status').textContent = '⚠ ' + e.message + ' No code was sent.'; notify($('email-status').textContent); });
    });
  });
  $('email-verify').addEventListener('click', function () {
    var email = $('email-address').value.trim().toLowerCase();
    if (!challenge || !$('email-code').value.trim()) { $('email-status').textContent = '⚠ Send a code first, then enter the 6-digit code. Nothing was verified.'; notify($('email-status').textContent); return; }
    if (providerBlocked('email')) return;
    emailApi('/api/email/verify', { email: email, code: $('email-code').value.trim(), challenge: challenge })
      .then(function (j) {
        $('email-step-code').hidden = true;
        saveEmail({ address: j.email, verified: true, paused: false, prefs: j.prefs, token: j.token },
          'Verified ✓ Choose what to receive, then send a test.');
      }).catch(function (e) { $('email-status').textContent = '⚠ ' + e.message; notify($('email-status').textContent); });
  });
  function currentPrefs() { return { receipts: $('email-pref-receipts').checked, reminders: $('email-pref-reminders').checked, changes: $('email-pref-changes').checked }; }
  $('email-save-prefs').addEventListener('click', function () {
    if (!emailSettings || !emailSettings.token) { $('email-status').textContent = '⚠ Verify your email first — preferences were not saved.'; notify($('email-status').textContent); return; }
    if (providerBlocked('email')) return;
    emailApi('/api/email/preferences', { token: emailSettings.token, prefs: currentPrefs() })
      .then(function (j) { saveEmail(Object.assign({}, emailSettings, { prefs: j.prefs, token: j.token }), 'Preferences saved ✓'); })
      .catch(function (e) { $('email-status').textContent = '⚠ ' + e.message; notify($('email-status').textContent); });
  });
  $('email-test').addEventListener('click', function () {
    if (providerBlocked('email')) return;
    if (!emailSettings || !emailSettings.token) { $('email-status').textContent = '⚠ Verify your email first — no test email was sent.'; notify($('email-status').textContent); return; }
    $('email-status').textContent = 'Sending test…';
    emailApi('/api/email/send', { token: emailSettings.token, type: 'test', receipt: {} })
      .then(function () { $('email-status').textContent = 'Test email sent ✓ Check your inbox.'; notify($('email-status').textContent, true); })
      .catch(function (e) { $('email-status').textContent = '⚠ ' + e.message; notify($('email-status').textContent); });
  });
  $('email-pause').addEventListener('click', function () {
    if (!emailSettings || !emailSettings.token) { $('email-status').textContent = '⚠ No verified email to pause or resume.'; notify($('email-status').textContent); return; }
    saveEmail(Object.assign({}, emailSettings, { paused: !emailSettings.paused }),
      emailSettings.paused ? 'Email receipts resumed.' : 'Email receipts paused — nothing will be sent.');
  });
  $('email-change').addEventListener('click', function () {
    saveEmail({ address: '', verified: false, paused: false, prefs: { receipts: true, reminders: true, changes: true }, token: '' },
      'Enter the new email and send a code.');
    $('email-address').value = ''; $('email-address').focus();
  });
  $('email-remove').addEventListener('click', function () {
    saveEmail({ address: '', verified: false, paused: false, prefs: { receipts: true, reminders: true, changes: true }, token: '' },
      'Email receipts removed. No more email will be sent.');
    $('email-address').value = '';
  });

  $('export-btn').addEventListener('click', function () {
    chrome.storage.local.get(['settings', 'receipts'], function (res) {
      var data = Lib.buildExport(res.settings || {}, res.receipts || [], { includeLinks: $('export-links').checked });
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ringlater-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      $('import-status').textContent = 'Exported ' + data.receipts.length + ' receipts' +
        (data.includesManageLinks ? ' WITH private manage links — keep this file private.' : ' (manage links and secrets excluded).');
    });
  });
  $('import-btn').addEventListener('click', function () {
    var file = $('import-file').files && $('import-file').files[0];
    if (!file) { $('import-status').textContent = '⚠ Choose a RingLater backup file first. Nothing was imported.'; notify($('import-status').textContent); return; }
    file.text().then(function (text) {
      var parsed = Lib.parseImport(text);
      if (!parsed.ok) { $('import-status').textContent = '⚠ ' + parsed.error; notify($('import-status').textContent); return; }
      var mode = $('import-replace').checked ? 'replace' : 'merge';
      chrome.runtime.sendMessage({ type: 'RL_IMPORT', mode: mode, settings: parsed.data.settings, receipts: parsed.data.receipts }, function (res) {
        void chrome.runtime.lastError;
        $('import-status').textContent = res && res.ok
          ? 'Imported ' + res.imported + ' receipts (' + mode + ') — ' + res.total + ' total. Future reminders re-armed.' +
            (parsed.skipped ? ' Skipped ' + parsed.skipped + ' invalid entries.' : '')
          : '⚠ Import failed — nothing changed.'; notify($('import-status').textContent, !!(res && res.ok));
      });
    }).catch(function () { $('import-status').textContent = '⚠ Could not read that file. Nothing was imported.'; notify($('import-status').textContent); });
  });
})();

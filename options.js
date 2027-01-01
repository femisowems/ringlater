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
    toolbarSidepanel: document.getElementById('toolbar-sidepanel')
  };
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
      renderUpdate(res && res.updateCheck);
    });
  });
  var savedEl = document.getElementById('saved');

  chrome.storage.local.get(['webhookStatus'], function (res) {
    var w = res.webhookStatus;
    if (w) document.getElementById('webhook-status').textContent =
      'Last webhook delivery: ' + (w.ok ? '✓ ' : '✕ ') + w.detail + ' (' + Lib.fmtWhen(w.at) + ')';
  });
  chrome.storage.local.get(['settings'], function (res) {
    var s = res.settings || {};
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
        savedEl.textContent = 'Webhook must be an https:// URL (http:// only for localhost).';
        return;
      }
      webhookOrigin = parsedUrl.origin;
    }
    var hostedEndpoint = Lib.validateHostedEndpoint(fields.hostedEndpoint.value);
    if (fields.hostedLinks.checked && !hostedEndpoint) {
      savedEl.textContent = 'Hosted endpoint must be an https:// URL (http:// only for localhost).';
      return;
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
      toolbarAction: fields.toolbarSidepanel.checked ? 'sidepanel' : 'popup'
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
})();

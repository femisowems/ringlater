(function () {
  'use strict';
  var Lib = window.RingLaterLib;
  var fields = {
    enabled: document.getElementById('enabled'),
    name: document.getElementById('name'),
    mobile: document.getElementById('mobile'),
    excluded: document.getElementById('excluded'),
    webhook: document.getElementById('webhook')
  };
  var savedEl = document.getElementById('saved');

  chrome.storage.local.get(['settings'], function (res) {
    var s = res.settings || {};
    fields.enabled.checked = s.enabled !== false;
    fields.name.value = s.name || '';
    fields.mobile.value = s.mobile || '';
    fields.excluded.value = (s.excludedHosts || []).join('\n');
    fields.webhook.value = s.webhookUrl || '';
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
    var settings = {
      enabled: fields.enabled.checked,
      name: fields.name.value.trim(),
      mobile: fields.mobile.value.trim(),
      excludedHosts: Lib.parseExcluded(fields.excluded.value),
      webhookUrl: webhook
    };
    function save() {
      chrome.storage.local.set({ settings: settings }, function () {
        savedEl.textContent = 'Saved ✓';
        setTimeout(function () { savedEl.textContent = ''; }, 2000);
      });
    }
    if (webhookOrigin && chrome.permissions && chrome.permissions.request) {
      // Ask only for the one origin the user configured (optional permission).
      chrome.permissions.request({ origins: [webhookOrigin + '/*'] }, function (granted) {
        if (!granted) {
          savedEl.textContent = 'Saved, but Chrome did not grant access to that webhook origin — receipts will not be posted until it is allowed.';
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

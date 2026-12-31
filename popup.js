(function () {
  'use strict';
  var Lib = window.RingLaterLib;
  if (/[?&]queue=1/.test(location.search)) document.body.classList.add('page');
  var upcomingEl = document.getElementById('upcoming');
  var historyEl = document.getElementById('history');
  var statusEl = document.getElementById('status');
  var enabledEl = document.getElementById('enabled');
  var versionEl = document.getElementById('version');
  var updateStatusEl = document.getElementById('update-status');
  var updateBadgeEl = document.getElementById('update-badge');
  var downloadEl = document.getElementById('download-update');
  var updateStepsEl = document.getElementById('update-steps');
  var checkBtn = document.getElementById('check-update');
  var checking = false;
  versionEl.textContent = 'RingLater v' + chrome.runtime.getManifest().version;

  function renderUpdate(u) {
    if (checking) { updateStatusEl.textContent = 'Checking for updates…'; return; }
    if (!u || !u.status) {
      updateStatusEl.textContent = 'Not checked yet.';
      updateBadgeEl.textContent = '';
      downloadEl.hidden = true; updateStepsEl.hidden = true;
      return;
    }
    var when = u.checkedAt ? ' Last checked ' + Lib.fmtWhen(u.checkedAt) + '.' : '';
    updateStatusEl.textContent = (u.message || '') + when;
    var available = u.status === 'update-available';
    updateBadgeEl.textContent = available ? 'v' + u.latestVersion + ' available' : '';
    // Download button: direct asset when the feed gave one, else the
    // releases page (works signed-in while the repo is private). Shown
    // whenever an update exists or the automatic check could not run.
    var showDownload = available || u.status === 'unavailable' || u.status === 'error';
    downloadEl.hidden = !showDownload;
    updateStepsEl.hidden = !showDownload;
    downloadEl.href = u.downloadUrl || u.releaseUrl || Lib.UPDATE_PAGE_URL;
    downloadEl.textContent = available ? 'Download v' + u.latestVersion : 'Open releases on GitHub';
  }
  checkBtn.addEventListener('click', function () {
    checking = true; checkBtn.disabled = true; renderUpdate(null);
    chrome.runtime.sendMessage({ type: 'RL_CHECK_UPDATE' }, function (res) {
      void chrome.runtime.lastError;
      checking = false; checkBtn.disabled = false;
      renderUpdate(res && res.updateCheck);
    });
  });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function metaLine(r) {
    var bits = [];
    if (r.reason) bits.push(r.reason);
    if (r.detail) bits.push(r.detail);
    if (r.host) bits.push(r.host);
    bits.push(r.ref);
    return bits.join(' · ');
  }

  function render() {
    chrome.storage.local.get(['settings', 'receipts', 'scheduled', 'updateCheck'], function (res) {
      renderUpdate(res.updateCheck);
      var settings = res.settings || {};
      enabledEl.checked = settings.enabled !== false;
      var now = Date.now();
      var scheduled = (res.scheduled || [])
        .filter(function (s) { return s.status !== 'cancelled'; })
        .sort(function (a, b) { return a.scheduledFor - b.scheduledFor; });
      var receipts = res.receipts || [];

      upcomingEl.innerHTML = scheduled.length ? scheduled.map(function (s) {
        return '<div class="card"><div class="top"><span class="num">' + esc(s.display) + '</span>' +
          '<span class="when">' + esc(Lib.countdown(s.scheduledFor, now)) + '</span></div>' +
          '<div class="meta">' + esc(Lib.fmtWhen(s.scheduledFor)) + ' · ' + esc(metaLine(s)) + '</div>' +
          '<div class="row"><a class="btn primary" href="tel:' + esc(s.number) + '">Call now</a>' +
          '<button data-cancel="' + esc(s.id) + '" class="danger">Cancel</button></div></div>';
      }).join('') : '<div class="empty">No scheduled calls. Click a phone number on any website and pick 15, 30, or 60 minutes.</div>';

      historyEl.innerHTML = receipts.length ? receipts.slice(0, 12).map(function (r) {
        var texts = Lib.receiptTexts(r);
        var sms = 'sms:' + encodeURIComponent(r.number) + '?&body=' + encodeURIComponent(texts.recipient);
        return '<div class="card"><div class="top"><span class="num">' + esc(r.display) + '</span>' +
          '<span class="when">' + esc(Lib.choiceLabel(r.choice, r.scheduledFor)) + '</span></div>' +
          '<div class="meta">' + esc(Lib.fmtWhen(r.createdAt)) + ' · ' + esc(metaLine(r)) +
          (r.status === 'cancelled' ? ' · cancelled' : '') + '</div>' +
          '<div class="sms"><b>Your proof</b>' + esc(texts.caller) + '</div>' +
          '<div class="sms"><b>Note for them</b>' + esc(texts.recipient) + '</div>' +
          '<div class="row"><button data-copy="' + esc(r.id) + '">Copy receipt</button>' +
          '<a class="btn" href="' + sms + '">Text it to them</a></div></div>';
      }).join('') : '<div class="empty">No receipts yet. Every call, delay, and booking leaves one here.</div>';

      upcomingEl.querySelectorAll('[data-cancel]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          chrome.runtime.sendMessage({ type: 'RL_CANCEL', id: btn.getAttribute('data-cancel') }, function () {
            void chrome.runtime.lastError;
            render();
          });
        });
      });
      historyEl.querySelectorAll('[data-copy]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var r = receipts.filter(function (x) { return x.id === btn.getAttribute('data-copy'); })[0];
          if (!r) return;
          var texts = Lib.receiptTexts(r);
          navigator.clipboard.writeText(texts.caller + '\n' + texts.recipient).then(function () {
            btn.textContent = 'Copied ✓';
            setTimeout(function () { btn.textContent = 'Copy receipt'; }, 1600);
          });
        });
      });
    });
  }

  enabledEl.addEventListener('change', function () {
    chrome.storage.local.get(['settings'], function (res) {
      var settings = Object.assign({}, res.settings || {}, { enabled: enabledEl.checked });
      chrome.storage.local.set({ settings: settings });
      statusEl.textContent = enabledEl.checked
        ? 'On: phone-number clicks show the RingLater popup.'
        : 'Off: phone-number clicks dial as usual.';
    });
  });

  document.getElementById('options').addEventListener('click', function () {
    chrome.runtime.openOptionsPage();
  });

  var reloadRow = document.getElementById('reload-row');
  var lastTabId = null;
  document.getElementById('reload-tab').addEventListener('click', function () {
    if (lastTabId != null && chrome.tabs.reload) {
      chrome.tabs.reload(lastTabId);
      statusEl.textContent = 'Tab reloading — open RingLater again and tap Test popup.';
      reloadRow.hidden = true;
    }
  });
  document.getElementById('test').addEventListener('click', function () {
    /* activeTab (granted by opening this popup) + scripting lets us revive
       tabs opened before install/update, whose content script is orphaned,
       without broad host access. Internal pages still refuse honestly. */
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var target = tabs && tabs[0];
      if (!target || target.id == null) {
        statusEl.textContent = 'Open any normal website tab first, then tap Test popup.';
        return;
      }
      lastTabId = target.id;
      function done(ok) {
        if (ok) {
          reloadRow.hidden = true;
          statusEl.textContent = 'Test popup sent to the active tab.';
          if (window.innerWidth < 500 && !document.body.classList.contains('page')) window.close();
        } else {
          statusEl.textContent = 'Could not reach that tab. Browser-internal pages (chrome://, Web Store) are off-limits; on a normal site, reload the tab and try again.';
          reloadRow.hidden = false;
        }
      }
      chrome.tabs.sendMessage(target.id, { type: 'RL_TEST' }, function () {
        if (!chrome.runtime.lastError) { done(true); return; }
        if (!chrome.scripting || !chrome.scripting.executeScript) { done(false); return; }
        chrome.scripting.executeScript(
          { target: { tabId: target.id }, files: ['lib.js', 'content.js'] },
          function () {
            if (chrome.runtime.lastError) { done(false); return; }
            chrome.tabs.sendMessage(target.id, { type: 'RL_TEST' }, function () {
              done(!chrome.runtime.lastError);
            });
          });
      });
    });
  });

  chrome.storage.onChanged.addListener(render);
  render();
  setInterval(render, 30000);
})();

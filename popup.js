(function () {
  'use strict';
  var Lib = window.RingLaterLib;
  var upcomingEl = document.getElementById('upcoming');
  var historyEl = document.getElementById('history');
  var statusEl = document.getElementById('status');
  var enabledEl = document.getElementById('enabled');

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
    chrome.storage.local.get(['settings', 'receipts', 'scheduled'], function (res) {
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

  document.getElementById('test').addEventListener('click', function () {
    // No "tabs" permission by design: query the active tab id only and let
    // sendMessage fail honestly on browser-internal pages.
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var target = tabs && tabs[0];
      if (!target || target.id == null) {
        statusEl.textContent = 'Open any normal website tab first, then tap Test popup.';
        return;
      }
      chrome.tabs.sendMessage(target.id, { type: 'RL_TEST' }, function () {
        if (chrome.runtime.lastError) {
          statusEl.textContent = 'Could not reach that tab — reload it (extensions cannot inject into already-open or browser-internal pages), then try again.';
        } else {
          statusEl.textContent = 'Test popup sent to the active tab.';
          if (window.innerWidth < 500) window.close();
        }
      });
    });
  });

  chrome.storage.onChanged.addListener(render);
  render();
  setInterval(render, 30000);
})();

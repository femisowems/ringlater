/* RingLater queue surfaces (v0.7.0): shared by the toolbar popup and the
   Chrome side panel. Upcoming calls, collapsing updates line, compact
   searchable receipts (no raw manage-token URLs — buttons instead), and
   (side panel only) quick-schedule for a detected/manual number. */
(function () {
  'use strict';
  var Lib = window.RingLaterLib;
  var isSide = document.body.classList.contains('side');
  if (/[?&]queue=1/.test(location.search)) document.body.classList.add('page');
  var upcomingEl = document.getElementById('upcoming');
  var historyEl = document.getElementById('history');
  var statusEl = document.getElementById('status');
  var enabledEl = document.getElementById('enabled');
  var versionEl = document.getElementById('version');
  var updateEl = document.getElementById('update');
  var updateStatusEl = document.getElementById('update-status');
  var updateBadgeEl = document.getElementById('update-badge');
  var downloadEl = document.getElementById('download-update');
  var updateStepsEl = document.getElementById('update-steps');
  var checkBtn = document.getElementById('check-update');
  var searchEl = document.getElementById('receipt-search');
  var checking = false;
  var filter = 'all';
  var expandedId = null;
  var tabById = {};
  var lastReceipts = [];
  versionEl.textContent = 'RingLater v' + chrome.runtime.getManifest().version;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* Displayed proof/note text never shows the raw token URL; the manage
     link lives behind Open manage / Copy link buttons. Copied/texted
     versions keep the full link. */
  function stripManage(text) {
    return String(text || '').replace(/\s*Manage:\s*https?:\/\/\S+/g, '');
  }
  function metaLine(r) {
    var bits = [];
    if (r.reason) bits.push(r.reason);
    if (r.detail) bits.push(r.detail);
    if (r.host) bits.push(r.host);
    return bits.join(' · ');
  }
  function isUpcoming(r, now) {
    return r.choice !== 'now' && r.status !== 'cancelled' &&
      r.scheduledFor && r.scheduledFor > now;
  }
  function statusPill(r, now) {
    if (r.outcome) return '<span class="pill pill-teal">' + esc(r.outcome) + '</span>';
    if (r.status === 'cancelled') return '<span class="pill pill-red">Cancelled</span>';
    if (r.status === 'confirmed') return '<span class="pill pill-teal">Confirmed</span>';
    if (r.choice === 'now') return '<span class="pill">Called</span>';
    if (isUpcoming(r, now)) return '<span class="pill pill-teal">' + esc(Lib.countdown(r.scheduledFor, now)) + '</span>';
    if (r.status === 'due') return '<span class="pill pill-amber">Due</span>';
    return '<span class="pill">Past</span>';
  }
  function manageUrl(r) {
    return Lib.safeManageUrl(r.callerManageUrl) || Lib.safeManageUrl(r.manageUrl) || '';
  }

  /* Updates: one quiet line until an update (or a failed check) needs
     attention, then the card expands with Download + steps. */
  function renderUpdate(u) {
    if (checking) {
      updateStatusEl.textContent = 'Checking for updates…';
      updateEl.classList.remove('expanded');
      return;
    }
    if (!u || !u.status) {
      updateStatusEl.textContent = 'Not checked yet.';
      updateBadgeEl.hidden = true;
      downloadEl.hidden = true; updateStepsEl.hidden = true;
      updateEl.classList.remove('expanded');
      return;
    }
    var when = u.checkedAt ? ' Last checked ' + Lib.fmtWhen(u.checkedAt) + '.' : '';
    var available = u.status === 'update-available';
    var attention = available || u.status === 'unavailable' || u.status === 'error';
    updateStatusEl.textContent = attention
      ? (u.message || '') + when
      : 'Up to date.' + when;
    updateBadgeEl.hidden = !available;
    updateBadgeEl.textContent = available ? 'v' + u.latestVersion + ' available' : '';
    downloadEl.hidden = !attention;
    updateStepsEl.hidden = !attention;
    updateEl.classList.toggle('expanded', attention);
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

  function receiptDetail(r, now) {
    var texts = Lib.receiptTexts(r);
    var tab = tabById[r.id] || 'proof';
    var url = manageUrl(r);
    var sms = 'sms:' + encodeURIComponent(r.number) + '?&body=' + encodeURIComponent(texts.recipient);
    var html = '<div class="detail">' +
      '<div class="seg" role="group" aria-label="Receipt text">' +
      '<button data-tab="proof" data-id="' + esc(r.id) + '" aria-pressed="' + (tab === 'proof') + '">Your proof</button>' +
      '<button data-tab="note" data-id="' + esc(r.id) + '" aria-pressed="' + (tab === 'note') + '">Note for them</button></div>' +
      '<div class="sms">' + esc(stripManage(tab === 'proof' ? texts.caller : texts.recipient)) + '</div>' +
      (url ? '<div class="meta">Manage link ready — either side can confirm, reschedule, cancel or edit.</div>' : '') +
      (r.syncNote ? '<div class="meta sync-note">' + esc(r.syncNote) + '</div>' : '') +
      '<div class="meta" style="margin-top:10px"><strong>Outcome</strong>' + (r.outcome ? ' — ' + esc(r.outcome) : ' — how did it go?') + '</div>' +
      '<div class="outcome-row" role="group" aria-label="Call outcome">' +
      Lib.OUTCOMES.map(function (o) { return '<button data-outcome="' + esc(o) + '" data-id="' + esc(r.id) + '" aria-pressed="' + (r.outcome === o) + '">' + esc(o) + '</button>'; }).join('') +
      '</div><input type="text" data-outcome-note="' + esc(r.id) + '" maxlength="300" placeholder="Outcome note (optional)" value="' + esc(r.outcomeNote || '') + '">' +
      '<div class="row">' +
      (url ? '<a class="btn primary" href="' + esc(url) + '" target="_blank" rel="noopener">Open manage</a>' : '') +
      '<a class="btn" href="tel:' + esc(r.number) + '">Call</a>' +
      '<button data-copy="' + esc(r.id) + '">Copy ' + (tab === 'proof' ? 'proof' : 'note') + '</button>' +
      '</div><div class="row">' +
      '<a class="btn" href="' + sms + '">Text it to them</a>' +
      '<button data-email-proof="' + esc(r.id) + '">Email proof</button>' +
      (url ? '<button data-copy-link="' + esc(r.id) + '">Copy link</button>' : '') +
      (isUpcoming(r, now) ? '<button data-cancel="' + esc(r.id) + '" class="danger">Cancel call</button>' : '') +
      '</div></div>';
    return html;
  }

  function render() {
    chrome.storage.local.get(['settings', 'receipts', 'scheduled', 'updateCheck'], function (res) {
      renderUpdate(res.updateCheck);
      var settings = res.settings || {};
      enabledEl.checked = settings.enabled !== false;
      var now = Date.now();
      var scheduled = (res.scheduled || [])
        .filter(function (s) { return s.status !== 'cancelled' && s.scheduledFor > now - 24 * 3600000; })
        .sort(function (a, b) { return a.scheduledFor - b.scheduledFor; });
      var receipts = (res.receipts || []).slice()
        .sort(function (a, b) { return b.createdAt - a.createdAt; });
      lastReceipts = receipts;

      upcomingEl.innerHTML = scheduled.length ? scheduled.map(function (s) {
        var url = manageUrl(s);
        return '<div class="card"><div class="top"><span class="num">' + esc(s.display) + '</span>' +
          '<span class="when">' + esc(Lib.countdown(s.scheduledFor, now)) + '</span></div>' +
          '<div class="meta">' + esc(Lib.fmtWhen(s.scheduledFor)) +
          (metaLine(s) ? ' · ' + esc(metaLine(s)) : '') +
          ' <span class="ref">' + esc(s.ref) + '</span></div>' +
          '<div class="row"><a class="btn primary" href="tel:' + esc(s.number) + '">Call now</a>' +
          (url ? '<a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener">Manage</a>' : '') +
          '<button data-cancel="' + esc(s.id) + '" class="danger">Cancel</button></div></div>';
      }).join('') : '<div class="empty">No scheduled calls. Click a phone number on any website and pick 15, 30, or 60 minutes.</div>';

      var q = (searchEl.value || '').trim().toLowerCase();
      var shown = receipts.filter(function (r) {
        if (filter === 'upcoming' && !isUpcoming(r, now)) return false;
        if (filter === 'past' && isUpcoming(r, now)) return false;
        if (!q) return true;
        return [r.display, r.number, r.host, r.label, r.reason, r.detail, r.ref, r.outcome, r.outcomeNote, r.status]
          .join(' ').toLowerCase().indexOf(q) !== -1;
      }).slice(0, 30);

      historyEl.innerHTML = shown.length ? shown.map(function (r) {
        var open = expandedId === r.id;
        return '<div class="receipt' + (open ? ' open' : '') + '">' +
          '<button class="receipt-row" data-expand="' + esc(r.id) + '" aria-expanded="' + open + '">' +
          '<span class="receipt-main"><span class="num">' + esc(r.display) + '</span>' +
          '<span class="meta">' + esc(Lib.choiceLabel(r.choice, r.scheduledFor)) +
          (metaLine(r) ? ' · ' + esc(metaLine(r)) : '') + '</span></span>' +
          statusPill(r, now) +
          '<span class="ref">' + esc(r.ref) + '</span>' +
          '<span class="chev" aria-hidden="true">' + (open ? '▾' : '▸') + '</span></button>' +
          (open ? receiptDetail(r, now) : '') + '</div>';
      }).join('') : '<div class="empty">' +
        (receipts.length ? 'No receipts match. Try another search or filter.'
          : 'No receipts yet. Every call, delay, and booking leaves one here.') + '</div>';

      bindActions();
    });
  }

  function copyText(text, btn, doneLabel) {
    navigator.clipboard.writeText(text).then(function () {
      var old = btn.textContent;
      btn.textContent = doneLabel || 'Copied ✓';
      setTimeout(function () { btn.textContent = old; }, 1600);
    });
  }
  function bindActions() {
    document.querySelectorAll('[data-cancel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        chrome.runtime.sendMessage({ type: 'RL_CANCEL', id: btn.getAttribute('data-cancel') }, function () {
          void chrome.runtime.lastError;
          render();
        });
      });
    });
    historyEl.querySelectorAll('[data-expand]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-expand');
        expandedId = expandedId === id ? null : id;
        render();
      });
    });
    historyEl.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        tabById[btn.getAttribute('data-id')] = btn.getAttribute('data-tab');
        render();
      });
    });
    historyEl.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var r = lastReceipts.filter(function (x) { return x.id === btn.getAttribute('data-copy'); })[0];
        if (!r) return;
        var texts = Lib.receiptTexts(r);
        copyText((tabById[r.id] || 'proof') === 'proof' ? texts.caller : texts.recipient, btn);
      });
    });
    historyEl.querySelectorAll('[data-copy-link]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var r = lastReceipts.filter(function (x) { return x.id === btn.getAttribute('data-copy-link'); })[0];
        if (r && manageUrl(r)) copyText(manageUrl(r), btn, 'Link copied ✓');
      });
    });
    historyEl.querySelectorAll('[data-outcome]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        var noteEl = historyEl.querySelector('[data-outcome-note="' + id + '"]');
        chrome.runtime.sendMessage({ type: 'RL_OUTCOME', id: id, outcome: btn.getAttribute('data-outcome'), note: noteEl ? noteEl.value : '' }, function () {
          void chrome.runtime.lastError; render();
        });
      });
    });
    historyEl.querySelectorAll('[data-outcome-note]').forEach(function (input) {
      input.addEventListener('change', function () {
        var r = lastReceipts.filter(function (x) { return x.id === input.getAttribute('data-outcome-note'); })[0];
        if (!r) return;
        chrome.runtime.sendMessage({ type: 'RL_OUTCOME', id: r.id, outcome: r.outcome || '', note: input.value }, function () { void chrome.runtime.lastError; });
      });
    });
    historyEl.querySelectorAll('[data-email-proof]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        btn.disabled = true; btn.textContent = 'Sending…';
        chrome.runtime.sendMessage({ type: 'RL_EMAIL_SEND', id: btn.getAttribute('data-email-proof') }, function (res) {
          void chrome.runtime.lastError; btn.disabled = false;
          btn.textContent = res && res.ok ? 'Emailed ✓' : (res && res.skipped ? 'Email off — see Options' : 'Email failed — see Options');
          setTimeout(function () { btn.textContent = 'Email proof'; }, 2600);
        });
      });
    });
  }
  searchEl.addEventListener('input', render);
  document.querySelectorAll('[data-filter]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      filter = chip.getAttribute('data-filter');
      document.querySelectorAll('[data-filter]').forEach(function (c) {
        c.setAttribute('aria-pressed', String(c === chip));
      });
      render();
    });
  });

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

  var sideBtn = document.getElementById('side-panel');
  if (sideBtn) sideBtn.addEventListener('click', function () {
    if (!chrome.sidePanel || !chrome.sidePanel.open) {
      statusEl.textContent = 'Side panel needs a newer Chrome (114+).';
      return;
    }
    chrome.windows.getCurrent(function (win) {
      chrome.sidePanel.open({ windowId: win.id }, function () {
        if (chrome.runtime.lastError) {
          statusEl.textContent = 'Could not open the side panel: ' + chrome.runtime.lastError.message;
        } else if (!isSide && window.innerWidth < 500) window.close();
      });
    });
  });

  /* Side panel quick-schedule: detected number from the active tab
     (content script answers RL_FIRST_NUMBER), manual entry always works. */
  var quickInput = document.getElementById('quick-number');
  if (quickInput) {
    var quickStatus = document.getElementById('quick-status');
    var detectStatus = document.getElementById('quick-detect-status');
    var callLink = document.getElementById('quick-call');
    var quickCard = document.getElementById('quick-card');
    var detailInput = document.getElementById('quick-detail');
    var detected = null;
    var quickReason = '';
    var lastTabKey = '';
    var reasonsEl = document.getElementById('quick-reasons');
    if (reasonsEl) {
      reasonsEl.innerHTML = Lib.REASONS.map(function (r) {
        return '<button class="chip" data-quick-reason="' + esc(r) + '" aria-pressed="false">' + esc(r) + '</button>';
      }).join('');
      reasonsEl.querySelectorAll('[data-quick-reason]').forEach(function (chip) {
        chip.addEventListener('click', function () {
          var was = chip.getAttribute('aria-pressed') === 'true';
          reasonsEl.querySelectorAll('[data-quick-reason]').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
          chip.setAttribute('aria-pressed', was ? 'false' : 'true');
          quickReason = was ? '' : chip.getAttribute('data-quick-reason');
        });
      });
    }
    function refreshQuick() {
      var parsed = Lib.parseTel(quickInput.value) || Lib.extractFromText(quickInput.value);
      callLink.href = parsed && !parsed.emergency ? 'tel:' + parsed.number : '#';
      [15, 30, 60].forEach(function (mins) {
        var el = document.querySelector('[data-quick-when="' + mins + '"]');
        if (el) el.textContent = Lib.fmtTime(Date.now() + mins * 60000);
      });
      return parsed;
    }
    quickInput.addEventListener('input', refreshQuick);

    function applyDetected(res, routed) {
      detected = res;
      quickInput.value = res.display || res.number;
      detectStatus.textContent = (routed ? 'From the number you just clicked' : 'Detected on this page') +
        (res.host ? ' (' + res.host + ')' : '') + (res.label ? ' · ' + res.label : '') + ' — edit if needed.';
      refreshQuick();
      if (routed) {
        quickStatus.textContent = 'Pick Call now, 15, 30, 1 hr, or Book — no popup needed.';
        if (quickCard) {
          quickCard.classList.remove('flash');
          void quickCard.offsetWidth; /* restart animation */
          quickCard.classList.add('flash');
          quickCard.scrollIntoView({ block: 'start' });
        }
        quickInput.focus();
        quickInput.select();
      }
    }
    /* Detection follows the active tab/page: poll tab identity (no broad
       tabs permission needed for id/url of the active tab under
       activeTab) and re-detect on change, focus, and visibility. A
       manually typed number is never overwritten by detection. */
    function detectFromActiveTab() {
      if (!chrome.tabs || !chrome.tabs.query) return;
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        void chrome.runtime.lastError;
        var tab = tabs && tabs[0];
        if (!tab || tab.id == null) return;
        var key = tab.id + '|' + (tab.url || '');
        if (key === lastTabKey) return;
        lastTabKey = key;
        chrome.tabs.sendMessage(tab.id, { type: 'RL_FIRST_NUMBER' }, function (res) {
          if (chrome.runtime.lastError || !res || !res.number) {
            if (!quickInput.value) detectStatus.textContent = 'No number detected on this page — type one below, or click a number.';
            return;
          }
          var manual = quickInput.value && (!detected ||
            (quickInput.value !== (detected.display || detected.number)));
          if (!manual) applyDetected(res, false);
          else detected = res;
        });
      });
    }
    detectFromActiveTab();
    setInterval(detectFromActiveTab, 1500);
    window.addEventListener('focus', detectFromActiveTab);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) detectFromActiveTab();
    });

    /* Presence Port: while this panel is open, background routes number
       clicks here instead of opening the modal popup. */
    if (isSide && chrome.runtime.connect) {
      var port = chrome.runtime.connect({ name: 'ringlater-sidepanel' });
      if (chrome.windows && chrome.windows.getCurrent) {
        chrome.windows.getCurrent(function (win) {
          try { port.postMessage({ type: 'RL_SIDE_HELLO', windowId: win && win.id }); } catch (e) {}
        });
      }
      port.onMessage.addListener(function (msg) {
        if (msg && msg.type === 'RL_SIDE_SCHEDULE' && msg.number) applyDetected(msg, true);
      });
    }

    function quickReceipt(choice, mins, parsed) {
      return new Promise(function (resolve) {
        chrome.storage.local.get(['settings'], function (res) {
          var st = res.settings || {};
          resolve({
            id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            ref: Lib.makeRef(), createdAt: Date.now(), choice: choice,
            scheduledFor: choice === 'now' ? null : Date.now() + mins * 60000,
            number: parsed.number, display: parsed.display || quickInput.value.trim(),
            host: detected && Lib.digitsOf(detected.number).slice(-10) === Lib.digitsOf(parsed.number).slice(-10) ? (detected.host || '') : '',
            label: detected && Lib.digitsOf(detected.number).slice(-10) === Lib.digitsOf(parsed.number).slice(-10) ? (detected.label || '') : '',
            pageTitle: detected && Lib.digitsOf(detected.number).slice(-10) === Lib.digitsOf(parsed.number).slice(-10) ? (detected.pageTitle || '') : '',
            pageUrl: detected && Lib.digitsOf(detected.number).slice(-10) === Lib.digitsOf(parsed.number).slice(-10) ? (detected.pageUrl || '') : '',
            reason: quickReason, detail: detailInput ? detailInput.value.trim() : '',
            name: st.name || '', mobile: st.mobile || ''
          });
        });
      });
    }
    document.querySelectorAll('[data-quick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parsed = refreshQuick();
        if (!parsed) { quickStatus.textContent = 'Enter a valid phone number first.'; return; }
        if (parsed.emergency) { quickStatus.textContent = 'Emergency/service numbers always dial directly.'; return; }
        var mins = Number(btn.getAttribute('data-quick'));
        quickReceipt(String(mins), mins, parsed).then(function (receipt) {
          chrome.runtime.sendMessage({ type: 'RL_SAVE', receipt: receipt }, function (resp) {
            void chrome.runtime.lastError;
            quickStatus.textContent = resp && resp.ok
              ? 'Scheduled ' + receipt.display + ' for ' + Lib.fmtTime(receipt.scheduledFor) +
                ' · ref ' + receipt.ref + (resp.hosted && resp.hosted.status === 'ready' ? ' · manage link ready.' : '.')
              : 'Could not schedule that number.';
            render();
          });
        });
      });
    });
    callLink.addEventListener('click', function (e) {
      var parsed = refreshQuick();
      if (!parsed || parsed.emergency) {
        e.preventDefault();
        quickStatus.textContent = parsed && parsed.emergency
          ? 'Emergency/service numbers always dial directly.' : 'Enter a valid phone number first.';
        return;
      }
      /* Save the call-now receipt first (like the modal), then dial. */
      e.preventDefault();
      quickReceipt('now', 0, parsed).then(function (receipt) {
        chrome.runtime.sendMessage({ type: 'RL_SAVE', receipt: receipt }, function () {
          void chrome.runtime.lastError;
          quickStatus.textContent = 'Calling ' + receipt.display + ' · ref ' + receipt.ref;
          render();
          window.location.href = 'tel:' + parsed.number;
        });
      });
    });
    var bookBtn = document.getElementById('quick-book');
    if (bookBtn) bookBtn.addEventListener('click', function () {
      var parsed = refreshQuick();
      if (!parsed || parsed.emergency) { quickStatus.textContent = 'Enter a valid phone number first.'; return; }
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        var tab = tabs && tabs[0];
        if (!tab || tab.id == null) { quickStatus.textContent = 'Open the page with the number, then Book.'; return; }
        chrome.tabs.sendMessage(tab.id, { type: 'RL_OPEN', number: parsed.number, label: detected ? detected.label || '' : '' }, function () {
          quickStatus.textContent = chrome.runtime.lastError
            ? 'Could not open Book on that tab — reload it and try again.'
            : 'Book opened on the page — pick a day and time there.';
        });
      });
    });
    refreshQuick();
    setInterval(refreshQuick, 30000);
  }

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
          if (!isSide && window.innerWidth < 500 && !document.body.classList.contains('page')) window.close();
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

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === 'local' && (changes.receipts || changes.scheduled || changes.settings || changes.updateCheck)) render();
  });
  window.addEventListener('focus', render);
  chrome.runtime.sendMessage({ type: 'RL_SYNC' }, function () { void chrome.runtime.lastError; render(); });
  render();
  setInterval(render, 30000);
})();

/* RingLater Safari shim.
   Safari Web Extensions (macOS Safari 14+ / iOS 15+, MV3 from Safari 15.4)
   expose the WebExtensions APIs, but not every Chrome API RingLater uses.
   This file only fills gaps with honest no-ops so shared code never crashes
   on a missing namespace; it never fakes a capability:
   - contextMenus: no iOS equivalent -> right-click entry simply absent.
   - sidePanel: no Safari equivalent -> popup is the surface.
   - notifications/alarms: stubbed only if Safari build lacks them;
     native wrapper reminders cover scheduled calls outside Safari.
   Loaded before lib.js/content.js (content scripts + pages) and first in
   the background service worker (see safari-background.js). */
(function (global) {
  'use strict';
  var api = global.chrome || global.browser;
  if (!api) return; // fail open: content script guards its own storage calls
  if (!global.chrome) global.chrome = api;

  function event() {
    return { addListener: function () {}, removeListener: function () {}, hasListener: function () { return false; } };
  }
  if (!api.contextMenus) {
    api.contextMenus = {
      create: function () {}, removeAll: function (cb) { if (cb) cb(); },
      onClicked: event()
    };
  }
  if (!api.sidePanel) {
    api.sidePanel = undefined; // queue.js/background.js already feature-check
  }
  if (!api.notifications) {
    api.notifications = {
      create: function (id, opts, cb) { if (typeof opts === 'function') opts(id); else if (cb) cb(id); },
      clear: function (id, cb) { if (cb) cb(true); },
      onClicked: event(), onButtonClicked: event()
    };
  }
  if (!api.alarms) {
    api.alarms = {
      create: function () {}, clear: function (name, cb) { if (cb) cb(true); },
      get: function (name, cb) { if (cb) cb(undefined); },
      onAlarm: event()
    };
  }
  global.__ringLaterSafari = true;
})(typeof self !== 'undefined' ? self : window);

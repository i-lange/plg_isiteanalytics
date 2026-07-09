/*
 * Local TikTok Pixel runtime shim for plg_system_isiteanalytics.
 * It intentionally does not inject remote scripts.
 */
(function (window) {
  'use strict';

  var name = window.TiktokAnalyticsObject || 'ttq';
  var queue = window[name] || [];
  var methods = [
    'page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once',
    'ready', 'alias', 'group', 'enableCookie', 'disableCookie',
    'holdConsent', 'revokeConsent', 'grantConsent'
  ];

  function defer(target, method) {
    target[method] = target[method] || function () {
      target.push([method].concat(Array.prototype.slice.call(arguments, 0)));
    };
  }

  methods.forEach(function (method) {
    defer(queue, method);
  });

  queue.load = queue.load || function (pixelId, options) {
    queue._i = queue._i || {};
    queue._i[pixelId] = queue._i[pixelId] || [];
    queue._i[pixelId]._o = options || {};
    queue._i[pixelId]._t = Date.now();
    queue.push(['load', pixelId, options || {}]);
  };

  queue.instance = queue.instance || function (pixelId) {
    queue._i = queue._i || {};
    queue._i[pixelId] = queue._i[pixelId] || [];
    methods.forEach(function (method) {
      defer(queue._i[pixelId], method);
    });

    return queue._i[pixelId];
  };

  window.TiktokAnalyticsObject = name;
  window[name] = queue;
})(window);

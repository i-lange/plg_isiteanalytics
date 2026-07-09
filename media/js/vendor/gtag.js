/*
 * Local gtag runtime shim for plg_system_isiteanalytics.
 * Replace this file with a downloaded Google runtime when the project policy allows vendor refreshes.
 */
(function (window) {
  'use strict';

  window.dataLayer = window.dataLayer || [];

  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      var args = Array.prototype.slice.call(arguments);
      window.dataLayer.push(args);

      if (args[0] === 'get' && args[2] === 'client_id' && typeof args[3] === 'function') {
        args[3](window.localStorage && window.localStorage.getItem('isiteanalytics_ga_client_id') || createClientId());
      }
    };
  }

  function createClientId() {
    var id = String(Date.now()) + '.' + String(Math.floor(Math.random() * 1000000000));

    try {
      window.localStorage.setItem('isiteanalytics_ga_client_id', id);
    } catch (error) {}

    return id;
  }
})(window);

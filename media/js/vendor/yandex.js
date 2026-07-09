/*
 * Local Yandex Metrica runtime shim for plg_system_isiteanalytics.
 * Replace this file with a downloaded Metrica runtime when vendor refreshes are planned.
 */
(function (window) {
  'use strict';

  if (typeof window.ym !== 'function') {
    window.ym = function ym() {
      var args = Array.prototype.slice.call(arguments);
      (window.ym.a = window.ym.a || []).push(args);

      if (args[1] === 'getClientID' && typeof args[2] === 'function') {
        args[2](getClientId());
      }
    };
  }

  window.ym.l = window.ym.l || Date.now();

  function getClientId() {
    try {
      var existing = window.localStorage.getItem('isiteanalytics_ym_client_id');

      if (existing) {
        return existing;
      }

      var id = String(Date.now()) + String(Math.floor(Math.random() * 1000000000));
      window.localStorage.setItem('isiteanalytics_ym_client_id', id);

      return id;
    } catch (error) {
      return String(Date.now());
    }
  }
})(window);

/*
 * @package    plg_system_isiteanalytics
 * @license    GNU General Public License version 2 or later
 */

;(function bootstrapYandexMetrica(win) {
  if (!win || typeof win.ym === 'function') {
    return
  }

  win.ym = function ym() {
    ;(win.ym.a = win.ym.a || []).push(arguments)
  }

  win.ym.a = win.ym.a || []
  win.ym.l = win.ym.l || Date.now()
})(typeof window !== 'undefined' ? window : null)

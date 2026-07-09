/*
 * @package    plg_system_isiteanalytics
 * @author     Pavel Lange <pavel@ilange.ru>
 * @license    GNU General Public License version 2 or later
 */

;(function bootstrapIsiteAnalytics(win, doc) {
  if (!win || !doc || win.__iSiteAnalyticsBootstrap) {
    return
  }

  win.__iSiteAnalyticsBootstrap = true
  win.__iSiteAnalyticsQueue = Array.isArray(win.__iSiteAnalyticsQueue) ? win.__iSiteAnalyticsQueue : []

  function queue(type, event) {
    if (win.iSiteAnalytics && win.iSiteAnalytics.__initialized) {
      return
    }

    win.__iSiteAnalyticsQueue.push({
      type,
      detail: event && event.detail ? event.detail : {},
    })
  }

  doc.addEventListener('isiteanalytics:event', queue.bind(null, 'event'), true)
  doc.addEventListener('isiteanalytics:ecommerce', queue.bind(null, 'ecommerce'), true)
  doc.addEventListener('isiteanalytics:context', queue.bind(null, 'context'), true)
})(window, document)

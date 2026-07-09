/*
 * @package    plg_system_isiteanalytics
 * @license    GNU General Public License version 2 or later
 */

import { STANDARD_ECOMMERCE_EVENTS, initIsiteAnalytics, writeClientId } from '../core.js'

function buildYandexEcommerce(payload) {
  return {
    event: payload.event,
    ecommerce: {
      currency: payload.currency,
      value: payload.value,
      items: payload.items,
      transaction_id: payload.transaction_id || undefined,
    },
  }
}

export function createYandexProvider(win = window, doc = document, config = {}) {
  const counterId = Number.parseInt(config.counterId, 10)
  const dataLayerName = config.dataLayerName || 'dataLayer'

  return {
    name: 'yandex',

    init() {
      if (!counterId) {
        return
      }

      win[dataLayerName] = win[dataLayerName] || []
      win.ym = win.ym || function ym() {
        (win.ym.a = win.ym.a || []).push(arguments)
      }
      win.ym.l = win.ym.l || Date.now()

      win.ym(counterId, 'init', {
        clickmap: Boolean(config.clickmap),
        ecommerce: dataLayerName,
        referrer: doc.referrer,
        url: win.location ? win.location.href : '',
        accurateTrackBounce: Boolean(config.accurateTrackBounce),
        trackLinks: Boolean(config.trackLinks),
      })

      if (config.writeClientIds !== false) {
        win.ym(counterId, 'getClientID', (clientId) => {
          writeClientId(doc, 'input[name="metrika_client_id"]', clientId)
        })
      }
    },

    trackEvent(payload) {
      if (!config.goals || typeof win.ym !== 'function' || !counterId) {
        return
      }

      win.ym(counterId, 'reachGoal', payload.name, payload.params || {})
    },

    trackEcommerce(payload) {
      if (config.goals && typeof win.ym === 'function' && counterId) {
        win.ym(counterId, 'reachGoal', payload.event, {
          value: payload.value,
          currency: payload.currency,
        })
      }

      if (!config.ecommerce || !STANDARD_ECOMMERCE_EVENTS.has(payload.event)) {
        return
      }

      win[dataLayerName] = win[dataLayerName] || []
      win[dataLayerName].push(buildYandexEcommerce(payload))
    },
  }
}

export function initYandexProvider(win = window, doc = document) {
  const analytics = initIsiteAnalytics(win, doc)
  const config = analytics.options.providers.yandex || {}

  if (!config.enabled || !config.counterId) {
    return null
  }

  return analytics.registerProvider(createYandexProvider(win, doc, {
    ...config,
    writeClientIds: analytics.options.writeClientIds,
  }))
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  initYandexProvider(window, document)
}

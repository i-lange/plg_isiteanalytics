/*
 * @package    plg_system_isiteanalytics
 * @license    GNU General Public License version 2 or later
 */

import { STANDARD_ECOMMERCE_EVENTS, initIsiteAnalytics, writeClientId } from '../core.js'

export function createGa4Provider(win = window, doc = document, config = {}) {
  const measurementId = String(config.measurementId || '').trim()

  return {
    name: 'ga4',

    init() {
      if (!measurementId) {
        return
      }

      win.dataLayer = win.dataLayer || []
      win.gtag = win.gtag || function gtag() {
        win.dataLayer.push(arguments)
      }

      win.gtag('js', new Date())
      if (config.debugMode) {
        win.gtag('config', measurementId, { debug_mode: true })
      } else {
        win.gtag('config', measurementId)
      }

      if (config.writeClientIds !== false) {
        win.gtag('get', measurementId, 'client_id', (clientId) => {
          writeClientId(doc, 'input[name="google_client_id"]', clientId)
        })
      }
    },

    trackEvent(payload) {
      if (!config.customEvents || typeof win.gtag !== 'function') {
        return
      }

      win.gtag('event', payload.name, buildParams(payload.params || {}, config.debugMode))
    },

    trackEcommerce(payload) {
      if (typeof win.gtag !== 'function') {
        return
      }

      if (STANDARD_ECOMMERCE_EVENTS.has(payload.event)) {
        if (!config.ecommerce) {
          return
        }

        const params = buildParams({
          currency: payload.currency,
          value: payload.value,
          items: payload.items,
          ...payload.params,
        }, config.debugMode)

        if (payload.transaction_id) {
          params.transaction_id = String(payload.transaction_id)
        }

        win.gtag('event', payload.event, params)
        return
      }

      if (config.customEvents) {
        win.gtag('event', payload.event, buildParams({
          currency: payload.currency,
          value: payload.value,
          items: payload.items,
          ...payload.params,
        }, config.debugMode))
      }
    },
  }
}

function buildParams(params = {}, debugMode = false) {
  if (!debugMode) {
    return params
  }

  return {
    ...params,
    debug_mode: true,
  }
}

export function initGa4Provider(win = window, doc = document) {
  const analytics = initIsiteAnalytics(win, doc)
  const config = analytics.options.providers.ga4 || {}

  if (!config.enabled || !config.measurementId) {
    return null
  }

  return analytics.registerProvider(createGa4Provider(win, doc, {
    ...config,
    writeClientIds: analytics.options.writeClientIds,
  }))
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  initGa4Provider(window, document)
}

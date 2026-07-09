/*
 * @package    plg_system_isiteanalytics
 * @license    GNU General Public License version 2 or later
 */

import { STANDARD_ECOMMERCE_EVENTS, initIsiteAnalytics } from '../core.js'

const STANDARD_MAP = {
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
  purchase: 'Purchase',
}

const CUSTOM_STANDARD_MAP = {
  ADD_TO_WISHLIST: 'AddToWishlist',
  GET_MAP: 'FindLocation',
  PHONE_CLICK: 'Contact',
  EMAIL_CLICK: 'Contact',
  VIBER_CLICK: 'Contact',
  TELEGRAM_CLICK: 'Contact',
  VK_CLICK: 'Contact',
  OK_CLICK: 'Contact',
}

function buildTikTokParams(payload) {
  const items = payload.items || []

  return {
    currency: payload.currency,
    value: payload.value,
    content_type: 'product',
    content_ids: items.map((item) => String(item.item_id)),
    contents: items.map((item) => ({
      content_id: String(item.item_id),
      content_name: item.item_name || '',
      quantity: item.quantity || 1,
      price: item.price || 0,
    })),
  }
}

export function createTikTokProvider(win = window, config = {}) {
  const pixelId = String(config.pixelId || '').trim()

  return {
    name: 'tiktok',

    init() {
      if (!pixelId || !win.ttq) {
        return
      }

      if (typeof win.ttq.load === 'function') {
        win.ttq.load(pixelId)
      }

      if (typeof win.ttq.page === 'function') {
        win.ttq.page()
      }
    },

    trackEvent(payload) {
      if (!win.ttq || typeof win.ttq.track !== 'function') {
        return
      }

      const standardName = CUSTOM_STANDARD_MAP[payload.name]

      if (standardName) {
        if (config.standardEvents) {
          win.ttq.track(standardName, payload.params || {})
        }
        return
      }

      if (config.customEvents) {
        win.ttq.track(payload.name, payload.params || {})
      }
    },

    trackEcommerce(payload) {
      if (!win.ttq || typeof win.ttq.track !== 'function') {
        return
      }

      const standardName = STANDARD_MAP[payload.event]

      if (standardName && STANDARD_ECOMMERCE_EVENTS.has(payload.event)) {
        if (config.standardEvents) {
          win.ttq.track(standardName, buildTikTokParams(payload))
        }
        return
      }

      if (config.customEvents) {
        win.ttq.track(payload.event, buildTikTokParams(payload))
      }
    },
  }
}

export function initTikTokProvider(win = window, doc = document) {
  const analytics = initIsiteAnalytics(win, doc)
  const config = analytics.options.providers.tiktok || {}

  if (!config.enabled || !config.pixelId) {
    return null
  }

  return analytics.registerProvider(createTikTokProvider(win, config))
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  initTikTokProvider(window, document)
}

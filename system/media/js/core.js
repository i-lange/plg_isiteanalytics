/*
 * @package    plg_system_isiteanalytics
 * @author     Pavel Lange <pavel@ilange.ru>
 * @license    GNU General Public License version 2 or later
 */

export const STANDARD_ECOMMERCE_EVENTS = new Set([
  'view_item_list',
  'select_item',
  'view_item',
  'add_to_cart',
  'remove_from_cart',
  'view_cart',
  'begin_checkout',
  'purchase',
])

export const CUSTOM_EVENT_NAMES = new Set([
  'PHONE_CLICK',
  'EMAIL_CLICK',
  'VIBER_CLICK',
  'TELEGRAM_CLICK',
  'VK_CLICK',
  'OK_CLICK',
  'GET_MAP',
  'ADD_TO_COMPARE',
  'REMOVE_FROM_COMPARE',
  'ADD_TO_WISHLIST',
  'REMOVE_FROM_WISHLIST',
])

export const DEFAULT_OPTIONS = {
  debug: false,
  currency: 'BYN',
  writeClientIds: true,
  events: {
    contactLinks: true,
    lists: true,
    ecommerce: true,
  },
  providers: {},
}

export function mergeOptions(base = DEFAULT_OPTIONS, extra = {}) {
  return {
    ...base,
    ...extra,
    events: {
      ...base.events,
      ...(extra.events || {}),
    },
    providers: {
      ...base.providers,
      ...(extra.providers || {}),
    },
  }
}

export function getJoomlaOptions(win = window) {
  if (!win.Joomla || typeof win.Joomla.getOptions !== 'function') {
    return {}
  }

  return win.Joomla.getOptions('plg_system_isiteanalytics', {}) || {}
}

export function normalizeNumber(value, fallback = 0) {
  if (typeof value === 'string') {
    value = value.replace(/\s+/g, '').replace(',', '.')
  }

  const number = Number(value)

  return Number.isFinite(number) ? number : fallback
}

export function normalizeItem(item = {}, fallback = {}) {
  if (!item || typeof item !== 'object') {
    return null
  }

  const rawId = item.item_id ?? item.id ?? item.product_id ?? fallback.item_id
  const itemId = Number.parseInt(rawId, 10)

  if (!Number.isFinite(itemId) || itemId <= 0) {
    return null
  }

  const quantity = Math.max(1, Number.parseInt(item.quantity ?? item.count ?? fallback.quantity ?? 1, 10) || 1)
  const price = normalizeNumber(item.price ?? item.sale_price ?? item.checkout_price ?? fallback.price, 0)
  const normalized = {
    ...fallback,
    ...item,
    item_id: itemId,
    item_name: String(item.item_name ?? item.product_name ?? item.name ?? item.title ?? fallback.item_name ?? ''),
    price,
    quantity,
  }

  if (normalized.item_category === undefined && (item.category_title || fallback.item_category)) {
    normalized.item_category = item.category_title || fallback.item_category
  }

  if (normalized.item_brand === undefined && (item.manufacturer_title || fallback.item_brand)) {
    normalized.item_brand = item.manufacturer_title || fallback.item_brand
  }

  return normalized
}

export function normalizeItems(items = [], fallback = {}) {
  if (!Array.isArray(items)) {
    return []
  }

  return items
    .map((item, index) => normalizeItem(item, { ...fallback, index: item?.index ?? index }))
    .filter(Boolean)
}

export function calculateValue(items = []) {
  return items.reduce((total, item) => total + normalizeNumber(item.price, 0) * (Number(item.quantity) || 1), 0)
}

export function writeClientId(doc, selector, value) {
  if (!value || !doc?.querySelectorAll) {
    return
  }

  doc.querySelectorAll(selector).forEach((input) => {
    input.value = value
  })
}

export function normalizeEventPayload(detail = {}) {
  const name = String(detail.name || '').trim()

  if (name === '') {
    return null
  }

  return {
    type: 'event',
    name,
    params: detail.params && typeof detail.params === 'object' ? { ...detail.params } : {},
    element: detail.element || null,
    source: String(detail.source || ''),
    original: detail,
  }
}

export function normalizeEcommercePayload(detail = {}, analytics = null) {
  const event = String(detail.event || detail.name || '').trim()

  if (event === '') {
    return null
  }

  const currency = String(detail.currency || analytics?.options?.currency || DEFAULT_OPTIONS.currency).toUpperCase()
  let items = normalizeItems(detail.items || [], detail.list || {})

  if (items.length === 0 && (detail.item_id || detail.product_id) && analytics) {
    const rawItemId = detail.item_id || detail.product_id
    const stored = analytics.findItem(rawItemId)

    if (stored) {
      items = normalizeItems([{ ...stored, quantity: detail.quantity || stored.quantity || 1 }])
    } else {
      items = normalizeItems([{
        item_id: rawItemId,
        quantity: detail.quantity || 1,
      }])
    }
  }

  const value = detail.value === undefined || detail.value === null
    ? calculateValue(items)
    : normalizeNumber(detail.value, 0)

  return {
    type: 'ecommerce',
    event,
    currency,
    value,
    items,
    transaction_id: detail.transaction_id || detail.order_id || detail.orderId || '',
    source: String(detail.source || ''),
    list: detail.list || {},
    params: detail.params && typeof detail.params === 'object' ? { ...detail.params } : {},
    original: detail,
  }
}

export function createAnalytics(win = window, options = {}) {
  const mergedOptions = mergeOptions(DEFAULT_OPTIONS, options)
  const providers = []
  const history = []
  const itemMap = new Map()

  function log(...args) {
    if (mergedOptions.debug && win.console && typeof win.console.info === 'function') {
      win.console.info('[iSiteAnalytics]', ...args)
    }
  }

  function warn(...args) {
    if (mergedOptions.debug && win.console && typeof win.console.warn === 'function') {
      win.console.warn('[iSiteAnalytics]', ...args)
    }
  }

  function safeCall(provider, method, payload) {
    if (!provider || typeof provider[method] !== 'function') {
      return
    }

    try {
      provider[method](payload)
    } catch (error) {
      warn(`${provider.name || 'provider'}.${method} failed`, error)
    }
  }

  function replay(provider) {
    history.forEach((payload) => {
      safeCall(provider, payload.type === 'ecommerce' ? 'trackEcommerce' : 'trackEvent', payload)
    })
  }

  function registerProvider(provider) {
    if (!provider || providers.includes(provider)) {
      return null
    }

    providers.push(provider)
    safeCall(provider, 'init', analytics)
    replay(provider)
    log('provider registered', provider.name || 'anonymous')

    return provider
  }

  function registerItems(items = [], fallback = {}) {
    normalizeItems(items, fallback).forEach((item) => {
      const current = itemMap.get(Number(item.item_id)) || {}
      itemMap.set(Number(item.item_id), { ...current, ...item })
    })

    return Array.from(itemMap.values())
  }

  function findItem(itemId) {
    const numericId = Number.parseInt(itemId, 10)

    return Number.isFinite(numericId) ? itemMap.get(numericId) || null : null
  }

  function dispatch(payload) {
    if (!payload) {
      return
    }

    history.push(payload)
    providers.forEach((provider) => {
      safeCall(provider, payload.type === 'ecommerce' ? 'trackEcommerce' : 'trackEvent', payload)
    })
    log('event', payload)
  }

  function handleEvent(detail = {}) {
    const payload = normalizeEventPayload(detail)

    if (payload) {
      dispatch(payload)
    }
  }

  function handleEcommerce(detail = {}) {
    const payload = normalizeEcommercePayload(detail, analytics)

    if (payload) {
      registerItems(payload.items)
      dispatch(payload)
    }
  }

  function handleContext(detail = {}) {
    registerItems(detail.items || [], detail.list || {})

    if (detail.event) {
      handleEcommerce({
        ...detail,
        source: detail.source || `context:${detail.page || 'page'}`,
      })
    }
  }

  const analytics = {
    options: mergedOptions,
    providers,
    history,
    registerProvider,
    registerItems,
    findItem,
    handleEvent,
    handleEcommerce,
    handleContext,
    normalizeItem,
    normalizeItems,
    normalizeEcommercePayload: (detail) => normalizeEcommercePayload(detail, analytics),
  }

  return analytics
}

export function drainQueuedEvents(win = window, analytics) {
  if (!analytics || !Array.isArray(win.__iSiteAnalyticsQueue)) {
    return 0
  }

  const queued = win.__iSiteAnalyticsQueue.splice(0)

  queued.forEach((entry) => {
    if (entry.type === 'event') {
      analytics.handleEvent(entry.detail || {})
    } else if (entry.type === 'ecommerce') {
      analytics.handleEcommerce(entry.detail || {})
    } else if (entry.type === 'context') {
      analytics.handleContext(entry.detail || {})
    }
  })

  return queued.length
}

export function initIsiteAnalytics(win = window, doc = document, options = null) {
  if (win.iSiteAnalytics && win.iSiteAnalytics.__initialized) {
    return win.iSiteAnalytics
  }

  const analytics = createAnalytics(win, options || getJoomlaOptions(win))
  analytics.__initialized = true
  win.iSiteAnalytics = analytics

  doc.addEventListener('isiteanalytics:event', (event) => {
    analytics.handleEvent(event.detail || {})
  })
  doc.addEventListener('isiteanalytics:ecommerce', (event) => {
    analytics.handleEcommerce(event.detail || {})
  })
  doc.addEventListener('isiteanalytics:context', (event) => {
    analytics.handleContext(event.detail || {})
  })

  drainQueuedEvents(win, analytics)

  return analytics
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  initIsiteAnalytics(window, document)
}

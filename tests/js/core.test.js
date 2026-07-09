import { beforeEach, describe, expect, test, vi } from 'vitest'
import {
  createAnalytics,
  initIsiteAnalytics,
  normalizeEcommercePayload,
  normalizeItem,
} from '../../system/media/js/core.js'

describe('core event normalization', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  test('normalizes product id, price and quantity', () => {
    expect(normalizeItem({
      id: '123',
      title: 'Product',
      price: '12,50',
      count: '2',
      category_title: 'Category',
      manufacturer_title: 'Brand',
    })).toMatchObject({
      item_id: 123,
      item_name: 'Product',
      price: 12.5,
      quantity: 2,
      item_category: 'Category',
      item_brand: 'Brand',
    })
  })

  test('uses plugin currency as ecommerce fallback', () => {
    const analytics = createAnalytics(globalThis.window, { currency: 'EUR' })
    const payload = normalizeEcommercePayload({
      event: 'add_to_cart',
      items: [{ item_id: 5, item_name: 'A', price: 10, quantity: 3 }],
    }, analytics)

    expect(payload.currency).toBe('EUR')
    expect(payload.value).toBe(30)
  })

  test('builds minimal ecommerce item from product id', () => {
    const analytics = createAnalytics(globalThis.window, { currency: 'BYN' })
    const payload = normalizeEcommercePayload({
      event: 'add_to_cart',
      product_id: '77',
      quantity: 2,
    }, analytics)

    expect(payload.items).toEqual([
      expect.objectContaining({
        item_id: 77,
        quantity: 2,
      }),
    ])
  })

  test('replays event history to late provider', () => {
    const analytics = createAnalytics(globalThis.window, { currency: 'BYN' })
    const provider = {
      name: 'test',
      trackEvent: vi.fn(),
      trackEcommerce: vi.fn(),
    }

    analytics.handleEvent({ name: 'PHONE_CLICK' })
    analytics.handleEcommerce({ event: 'add_to_cart', items: [{ item_id: 1, price: 2 }] })
    analytics.registerProvider(provider)

    expect(provider.trackEvent).toHaveBeenCalledWith(expect.objectContaining({ name: 'PHONE_CLICK' }))
    expect(provider.trackEcommerce).toHaveBeenCalledWith(expect.objectContaining({ event: 'add_to_cart' }))
  })

  test('drains early CustomEvent queue created before module core is ready', () => {
    const doc = document.implementation.createHTMLDocument('analytics')
    const win = {
      console,
      __iSiteAnalyticsQueue: [
        {
          type: 'context',
          detail: {
            items: [{ item_id: 5, item_name: 'Queued product', price: 10 }],
          },
        },
        {
          type: 'ecommerce',
          detail: {
            event: 'view_item',
            product_id: 5,
          },
        },
        {
          type: 'event',
          detail: {
            name: 'PHONE_CLICK',
          },
        },
      ],
    }

    const analytics = initIsiteAnalytics(win, doc, { currency: 'BYN' })

    expect(win.__iSiteAnalyticsQueue).toHaveLength(0)
    expect(analytics.history).toEqual([
      expect.objectContaining({ event: 'view_item' }),
      expect.objectContaining({ name: 'PHONE_CLICK' }),
    ])
    expect(analytics.history[0].items).toEqual([
      expect.objectContaining({
        item_id: 5,
        item_name: 'Queued product',
      }),
    ])
  })
})

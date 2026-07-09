import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createAnalytics } from '../../system/media/js/core.js'
import { createGa4Provider } from '../../system/media/js/providers/ga4.js'
import { createTikTokProvider } from '../../system/media/js/providers/tiktok.js'
import { createYandexProvider } from '../../system/media/js/providers/yandex.js'

const root = path.resolve(import.meta.dirname, '../..')

function runYandexBootstrap(win) {
  const code = fs.readFileSync(path.join(root, 'system/media/js/providers/yandex-bootstrap.js'), 'utf8')

  Function('window', code)(win)
}

describe('provider mappings', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  test('Yandex bootstrap creates an early ym queue', () => {
    const win = {}

    runYandexBootstrap(win)
    win.ym(123, 'init', { clickmap: true })

    expect(typeof win.ym).toBe('function')
    expect(Array.isArray(win.ym.a)).toBe(true)
    expect(win.ym.a).toHaveLength(1)
    expect(Array.from(win.ym.a[0])).toEqual([123, 'init', { clickmap: true }])
    expect(typeof win.ym.l).toBe('number')
  })

  test('Yandex bootstrap leaves an existing ym implementation intact', () => {
    const existingYm = vi.fn()
    existingYm.a = [['existing']]
    existingYm.l = 123
    const win = { ym: existingYm }

    runYandexBootstrap(win)

    expect(win.ym).toBe(existingYm)
    expect(win.ym.a).toEqual([['existing']])
    expect(win.ym.l).toBe(123)
  })

  test('GA4 sends standard ecommerce and writes client id', () => {
    document.body.innerHTML = '<input name="google_client_id">'
    const calls = []
    const win = {
      dataLayer: [],
      gtag: vi.fn((...args) => {
        calls.push(args)
        if (args[0] === 'get') {
          args[3]('client-1')
        }
      }),
      console,
    }
    const provider = createGa4Provider(win, document, {
      measurementId: 'G-TEST',
      ecommerce: true,
      customEvents: true,
      writeClientIds: true,
      debugMode: true,
    })

    provider.init()
    provider.trackEcommerce({
      event: 'add_to_cart',
      currency: 'BYN',
      value: 20,
      items: [{ item_id: 1, item_name: 'A', price: 20, quantity: 1 }],
      params: {},
    })

    expect(document.querySelector('input').value).toBe('client-1')
    expect(calls).toContainEqual(['config', 'G-TEST', { debug_mode: true }])
    expect(calls).toContainEqual(['event', 'add_to_cart', expect.objectContaining({ currency: 'BYN', value: 20, debug_mode: true })])
  })

  test('Yandex sends reachGoal and pushes ecommerce layer', () => {
    document.body.innerHTML = '<input name="metrika_client_id">'
    const win = {
      dataLayer: [],
      location: { href: 'https://example.test/' },
      ym: vi.fn((...args) => {
        if (args[1] === 'getClientID') {
          args[2]('ym-1')
        }
      }),
    }
    const provider = createYandexProvider(win, document, {
      counterId: '123',
      dataLayerName: 'dataLayer',
      goals: true,
      ecommerce: true,
      writeClientIds: true,
    })

    provider.init()
    provider.trackEvent({ name: 'PHONE_CLICK', params: { href: 'tel:+1' } })
    provider.trackEcommerce({
      event: 'purchase',
      currency: 'BYN',
      value: 30,
      items: [{ item_id: 2, item_name: 'B', price: 30, quantity: 1 }],
    })

    expect(document.querySelector('input').value).toBe('ym-1')
    expect(win.ym).toHaveBeenCalledWith(123, 'reachGoal', 'PHONE_CLICK', { href: 'tel:+1' })
    expect(win.dataLayer[0]).toMatchObject({
      event: 'purchase',
      ecommerce: {
        currency: 'BYN',
      },
    })
  })

  test('TikTok maps ecommerce and custom events', () => {
    const win = {
      ttq: {
        load: vi.fn(),
        page: vi.fn(),
        track: vi.fn(),
      },
    }
    const provider = createTikTokProvider(win, {
      pixelId: 'PIXEL',
      standardEvents: true,
      customEvents: true,
    })

    provider.init()
    provider.trackEcommerce({
      event: 'add_to_cart',
      currency: 'BYN',
      value: 15,
      items: [{ item_id: 7, item_name: 'C', price: 15, quantity: 1 }],
    })
    provider.trackEvent({ name: 'REMOVE_FROM_COMPARE', params: { product_id: 7 } })

    expect(win.ttq.load).toHaveBeenCalledWith('PIXEL')
    expect(win.ttq.page).toHaveBeenCalled()
    expect(win.ttq.track).toHaveBeenCalledWith('AddToCart', expect.objectContaining({ content_ids: ['7'] }))
    expect(win.ttq.track).toHaveBeenCalledWith('REMOVE_FROM_COMPARE', { product_id: 7 })
  })

  test('core can register all providers', () => {
    const analytics = createAnalytics(window, {
      providers: {},
    })

    analytics.registerProvider({ name: 'a' })
    analytics.registerProvider({ name: 'b' })

    expect(analytics.providers).toHaveLength(2)
  })
})

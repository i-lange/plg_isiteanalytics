import { beforeEach, describe, expect, test, vi } from 'vitest'
import { initDomTracking, matchTrackedLink } from '../../system/media/js/dom.js'

describe('DOM contact tracking', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  test('matches required contact/social/map links', () => {
    expect(matchTrackedLink('tel:+375').name).toBe('PHONE_CLICK')
    expect(matchTrackedLink('mailto:test@example.com').name).toBe('EMAIL_CLICK')
    expect(matchTrackedLink('viber://chat')).toMatchObject({ name: 'VIBER_CLICK' })
    expect(matchTrackedLink('https://t.me/example')).toMatchObject({ name: 'TELEGRAM_CLICK' })
    expect(matchTrackedLink('https://vk.com/example')).toMatchObject({ name: 'VK_CLICK' })
    expect(matchTrackedLink('https://ok.ru/example')).toMatchObject({ name: 'OK_CLICK' })
    expect(matchTrackedLink('https://yandex.ru/maps/?rtext=1')).toMatchObject({ name: 'GET_MAP' })
  })

  test('dispatches CustomEvent without preventing default navigation', () => {
    document.body.innerHTML = '<a href="tel:+375291111111">Call</a>'
    const spy = vi.fn()

    document.addEventListener('isiteanalytics:event', spy)
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    const result = document.querySelector('a').dispatchEvent(event)

    expect(result).toBe(true)
    expect(event.defaultPrevented).toBe(false)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][0].detail).toMatchObject({
      name: 'PHONE_CLICK',
      params: {
        href: 'tel:+375291111111',
        value: '+375291111111',
      },
    })
  })

  test('dispatches select_item for tracked product links', () => {
    document.body.innerHTML = '<a href="/product" data-isiteanalytics-select-item data-isiteanalytics-product-id="77">Product</a>'
    const spy = vi.fn()

    document.addEventListener('isiteanalytics:ecommerce', spy)
    document.querySelector('a').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      detail: expect.objectContaining({
        event: 'select_item',
        product_id: 77,
      }),
    }))
  })
})

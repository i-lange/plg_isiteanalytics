/*
 * @package    plg_system_isiteanalytics
 * @license    GNU General Public License version 2 or later
 */

import './core.js'

const MATCHERS = [
  {
    name: 'PHONE_CLICK',
    test: (href) => href.startsWith('tel:'),
    value: (href) => href.replace(/^tel:/i, ''),
  },
  {
    name: 'EMAIL_CLICK',
    test: (href) => href.startsWith('mailto:'),
    value: (href) => href.replace(/^mailto:/i, '').split('?')[0],
  },
  {
    name: 'VIBER_CLICK',
    test: (href) => href.startsWith('viber:') || href.includes('viber.com') || href.includes('invite.viber.com'),
  },
  {
    name: 'TELEGRAM_CLICK',
    test: (href) => href.includes('t.me/') || href.startsWith('tg:') || href.includes('telegram.me/'),
  },
  {
    name: 'VK_CLICK',
    test: (href) => href.includes('vk.com/') || href.includes('vk.ru/'),
  },
  {
    name: 'OK_CLICK',
    test: (href) => href.includes('ok.ru/') || href.includes('odnoklassniki.ru/'),
  },
  {
    name: 'GET_MAP',
    test: (href) => href.includes('yandex.ru/maps') || href.includes('google.com/maps') || href.includes('2gis.'),
  },
]

export function matchTrackedLink(href = '') {
  const normalizedHref = String(href || '').trim().toLowerCase()

  return MATCHERS.find((matcher) => matcher.test(normalizedHref)) || null
}

export function initDomTracking(doc = document) {
  if (!doc || doc.__isiteAnalyticsDomBound) {
    return false
  }

  doc.__isiteAnalyticsDomBound = true
  doc.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement
    const productLink = target?.closest ? target.closest('[data-isiteanalytics-select-item]') : null

    if (productLink) {
      const productId = Number.parseInt(productLink.dataset.isiteanalyticsProductId || productLink.dataset.productId || '', 10)

      if (Number.isFinite(productId) && productId > 0) {
        doc.dispatchEvent(new CustomEvent('isiteanalytics:ecommerce', {
          bubbles: true,
          detail: {
            event: 'select_item',
            product_id: productId,
            source: 'plg_system_isiteanalytics.dom',
          },
        }))
      }
    }

    const link = target?.closest ? target.closest('a[href]') : null

    if (!link) {
      return
    }

    const href = link.getAttribute('href') || ''
    const matcher = matchTrackedLink(href)

    if (!matcher) {
      return
    }

    doc.dispatchEvent(new CustomEvent('isiteanalytics:event', {
      bubbles: true,
      detail: {
        name: matcher.name,
        params: {
          href,
          value: typeof matcher.value === 'function' ? matcher.value(href) : href,
          target: link.getAttribute('target') || '',
          text: (link.textContent || '').trim(),
        },
        element: link,
        source: 'plg_system_isiteanalytics.dom',
      },
    }))
  }, true)

  return true
}

if (typeof document !== 'undefined') {
  initDomTracking(document)
}

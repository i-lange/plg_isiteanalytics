# plg_system_isiteanalytics

`plg_system_isiteanalytics` is a Joomla 6 system plugin that owns analytics loading and event dispatching for the site. Templates, components and modules must not call GA4, Yandex Metrica or TikTok Pixel directly; they publish DOM `CustomEvent` payloads instead.

## Providers

- GA4 through a local `gtag.js` asset.
- Yandex Metrica through a local runtime asset.
- TikTok Pixel through a local runtime asset.

The first version intentionally has no consent layer and does not inject external `<script src>` tags.

For GA4 DebugView checks, enable the `GA4 DebugView` plugin option. It adds
`debug_mode: true` to `gtag('config', ...)` and every GA4 event payload.

## Event Contract

Generic event:

```js
document.dispatchEvent(new CustomEvent('isiteanalytics:event', {
  bubbles: true,
  detail: {
    name: 'PHONE_CLICK',
    params: {
      href: 'tel:+375...',
      value: '+375...'
    },
    source: 'tpl_itheme'
  }
}))
```

Ecommerce event:

```js
document.dispatchEvent(new CustomEvent('isiteanalytics:ecommerce', {
  bubbles: true,
  detail: {
    event: 'add_to_cart',
    currency: 'BYN',
    value: 120,
    items: [
      {
        item_id: 123,
        item_name: 'Product title',
        price: 120,
        quantity: 1,
        item_category: 'Category title'
      }
    ],
    source: 'com_ishop.addtocart'
  }
}))
```

Page context:

```js
document.dispatchEvent(new CustomEvent('isiteanalytics:context', {
  bubbles: true,
  detail: {
    page: 'category',
    list: {
      item_list_id: '12',
      item_list_name: 'Category title'
    },
    items: []
  }
}))
```

## Commands

- `pnpm install`
- `pnpm build`
- `pnpm test`
- `pnpm zip`

## Known Limitations

- Local vendor runtimes are refreshed manually.
- Checkout `purchase` is temporarily integrated with the legacy form flow and should later move to the real `com_ishop` checkout response with `orderId`.
- Consent mode is intentionally absent in the first version.
- Real GA4 DebugView, Yandex Metrica and TikTok Events Manager verification requires production/test provider IDs and dashboards.

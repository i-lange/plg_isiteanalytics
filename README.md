# plg_isiteanalytics

`pkg_isiteanalytics` устанавливает два Joomla 6 плагина:

- `plg_system_isiteanalytics` подключает локальные assets аналитики на frontend и принимает события сайта через DOM `CustomEvent`.
- `plg_task_isiteanalytics` добавляет задачу Joomla Scheduler `isiteanalytics.refresh_vendor_assets`, которая обновляет локальные runtime-файлы активных провайдеров.

Основной installable-артефакт:

```bash
pnpm zip
```

После сборки устанавливается файл:

```text
build/pkg_isiteanalytics-1.0.0.zip
```

## Структура проекта

- `system/` содержит исходники `plg_system_isiteanalytics`.
- `task/` содержит исходники `plg_task_isiteanalytics`.
- `language/` в корне содержит только языковые файлы package.
- `pkg_isiteanalytics.xml`, `pkg_script.php` и `pack.mjs` собирают оба child-плагина в один package zip.

## Провайдеры

- GA4 через локальный `gtag.js`.
- Яндекс Метрика через локальный `yandex.js`.
- TikTok Pixel через локальный `tiktok.js`.

Frontend не добавляет внешние analytics `<script src>`. Интеграция других расширений с аналитикой остаётся только через `CustomEvent`.

Локальные runtime-файлы на установленном сайте:

```text
media/plg_system_isiteanalytics/js/vendor/
```

Task plugin обновляет только активных провайдеров: включённый флаг провайдера плюс заполненный ID. При ошибке скачивания текущий рабочий файл не удаляется, а предыдущая версия сохраняется рядом как `.bak`. При update package текущие `vendor/*.js` и metadata сохраняются package script-ом и восстанавливаются после установки, чтобы скачанные runtime-файлы не откатывались к bundled shim-файлам.

## Scheduler

Package script публикует `task/isiteanalytics` и создаёт задачу `iSite Analytics: refresh vendor assets`, если такой задачи ещё нет. На первой установке package также публикует `system/isiteanalytics`; при update он не включает system plugin принудительно, чтобы не переопределять ручное решение администратора. Дефолтный интервал — раз в 12 часов.

Ручной запуск всех due-задач:

```bash
php cli/joomla.php scheduler:run --all
```

Задачу также можно запустить из админки Joomla: System -> Scheduled Tasks.

## Источники runtime-файлов

- GA4: `https://www.googletagmanager.com/gtag/js?id=<measurementId>`
- Яндекс Метрика: `https://mc.yandex.ru/metrika/tag.js`
- TikTok Pixel: `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=<pixelId>&lib=ttq`

GA4 и TikTok runtime могут зависеть от ID. Upstream URL и содержимое CDN могут меняться, поэтому downloader проверяет allowlist доменов, HTTP-статус, размер, content type, базовые JS-признаки и provider-specific токены.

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

## Команды

- `pnpm install`
- `pnpm build`
- `pnpm test`
- `pnpm zip`

## Проверка

- Установить `build/pkg_isiteanalytics-1.0.0.zip`.
- Проверить, что установлены `system/isiteanalytics` и `task/isiteanalytics`; task plugin должен быть опубликован, system plugin опубликован после первой установки или включён администратором вручную.
- Включить нужных провайдеров и заполнить ID в настройках system plugin.
- Запустить задачу `iSite Analytics: refresh vendor assets` из Scheduler UI или через CLI.
- Проверить файлы в `media/plg_system_isiteanalytics/js/vendor/`.
- Открыть frontend и убедиться, что analytics scripts идут только из `/media/plg_system_isiteanalytics/...`.
- Проверить страницы: главная, категория, карточка товара, корзина, checkout, successful order, one-click/buy-now, сравнение, избранное, контакты и соцсети.

## Troubleshooting

- Task plugin не виден в Scheduler: проверьте, что `task/isiteanalytics` опубликован.
- Задачи не запускаются: проверьте `com_scheduler`, `system/schedulerunner`, CLI cron или webcron.
- Файлы не скачиваются: проверьте доступ сервера к `www.googletagmanager.com`, `mc.yandex.ru`, `analytics.tiktok.com`.
- Провайдер пропущен: проверьте, что он включён и ID заполнен.
- Ошибка записи: проверьте права на `media/plg_system_isiteanalytics/js/vendor/`.
- Браузер держит старый файл: system plugin пере-регистрирует vendor assets с hash-based версией; очистите Joomla/browser cache, если старый URL уже был закеширован до обновления.

## Known Limitations

- Consent mode отсутствует намеренно в первой версии.
- Checkout `purchase` временно интегрирован с legacy form flow и позже должен переехать на реальный response `com_ishop` checkout с `orderId`.
- Реальная проверка GA4 DebugView, Яндекс Метрики и TikTok Events Manager требует production/test provider IDs и dashboards.
- PHP unit runner в проект не добавлен; downloader и registry проверяются статически, через package tests и интеграционный запуск Scheduler на Joomla 6.

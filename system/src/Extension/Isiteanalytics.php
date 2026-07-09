<?php
/**
 * @package    plg_system_isiteanalytics
 * @author     Pavel Lange <pavel@ilange.ru>
 * @link       https://github.com/i-lange/plg_isiteanalytics
 * @copyright  (C) 2026 Pavel Lange <https://ilange.ru>
 * @license    GNU General Public License version 2 or later
 */

namespace Joomla\Plugin\System\Isiteanalytics\Extension;

defined('_JEXEC') or die;

use Joomla\CMS\Document\HtmlDocument;
use Joomla\CMS\Event\Application\AfterInitialiseEvent;
use Joomla\CMS\Plugin\CMSPlugin;
use Joomla\CMS\WebAsset\WebAssetManager;
use Joomla\Event\SubscriberInterface;
use Joomla\Plugin\System\Isiteanalytics\Service\UtmSessionRecorder;

final class Isiteanalytics extends CMSPlugin implements SubscriberInterface
{
    /**
     * Автоматическая загрузка языковых строк плагина.
     *
     * @var boolean
     */
    protected $autoloadLanguage = true;

    /**
     * Возвращает события Joomla, необходимые плагину.
     *
     * @return array<string, string>
     */
    public static function getSubscribedEvents(): array
    {
        return [
            'onAfterInitialise'    => 'onAfterInitialise',
            'onBeforeCompileHead' => 'onBeforeCompileHead',
        ];
    }

    /**
     * Запоминает первые UTM-метки текущей сессии до рендера форм.
     */
    public function onAfterInitialise(AfterInitialiseEvent $event): void
    {
        (new UtmSessionRecorder())->record($event->getApplication(), $this->params);
    }

    /**
     * Подключает аналитику только на frontend HTML-страницах.
     */
    public function onBeforeCompileHead(): void
    {
        $app = $this->getApplication();

        if (!$app->isClient('site') || (int) $this->params->get('enabled_frontend', 1) !== 1) {
            return;
        }

        $document = $app->getDocument();

        if (!$document instanceof HtmlDocument) {
            return;
        }

        $config = $this->buildScriptOptions();
        $document->addScriptOptions('plg_system_isiteanalytics', $config);

        $wa = $document->getWebAssetManager();
        $wa->getRegistry()->addExtensionRegistryFile('plg_system_isiteanalytics');
        $this->registerVersionedVendorAssets($wa);
        $wa->useScript('plg_system_isiteanalytics.bootstrap');
        $wa->useScript('plg_system_isiteanalytics.core');

        if ($config['events']['contactLinks']) {
            $wa->useScript('plg_system_isiteanalytics.dom');
        }

        if ($config['providers']['ga4']['enabled']) {
            $wa->useScript($config['providers']['ga4']['vendorAsset']);
            $wa->useScript('plg_system_isiteanalytics.ga4');
        }

        if ($config['providers']['yandex']['enabled']) {
            $wa->useScript($config['providers']['yandex']['vendorAsset']);
            $wa->useScript('plg_system_isiteanalytics.yandex');
        }

        if ($config['providers']['tiktok']['enabled']) {
            $wa->useScript($config['providers']['tiktok']['vendorAsset']);
            $wa->useScript('plg_system_isiteanalytics.tiktok');
        }
    }

    /**
     * Собирает безопасную конфигурацию, доступную frontend-скриптам.
     *
     * @return array<string, mixed>
     */
    private function buildScriptOptions(): array
    {
        $currency = strtoupper(trim((string) $this->params->get('currency', 'BYN')));

        if ($currency === '') {
            $currency = 'BYN';
        }

        return [
            'debug'          => (bool) $this->params->get('debug', 0),
            'currency'       => $currency,
            'writeClientIds' => (bool) $this->params->get('write_client_ids', 1),
            'events'         => [
                'contactLinks' => (bool) $this->params->get('track_contact_links', 1),
                'lists'        => (bool) $this->params->get('track_lists', 1),
                'ecommerce'    => (bool) $this->params->get('track_ecommerce', 1),
            ],
            'providers'      => [
                'ga4'    => [
                    'enabled'       => (bool) $this->params->get('ga4_enabled', 0)
                        && trim((string) $this->params->get('ga4_measurement_id', '')) !== '',
                    'measurementId' => trim((string) $this->params->get('ga4_measurement_id', '')),
                    'vendorAsset'   => $this->assetName(
                        (string) $this->params->get('ga4_vendor_asset', 'plg_system_isiteanalytics.vendor.gtag'),
                        'plg_system_isiteanalytics.vendor.gtag'
                    ),
                    'debugMode'     => (bool) $this->params->get('ga4_debug_mode', 0),
                    'ecommerce'     => (bool) $this->params->get('ga4_ecommerce', 1),
                    'customEvents'  => (bool) $this->params->get('ga4_custom_events', 1),
                ],
                'yandex' => [
                    'enabled'             => (bool) $this->params->get('yandex_enabled', 0)
                        && trim((string) $this->params->get('yandex_counter_id', '')) !== '',
                    'counterId'           => trim((string) $this->params->get('yandex_counter_id', '')),
                    'vendorAsset'         => $this->assetName(
                        (string) $this->params->get('yandex_vendor_asset', 'plg_system_isiteanalytics.vendor.yandex'),
                        'plg_system_isiteanalytics.vendor.yandex'
                    ),
                    'clickmap'            => (bool) $this->params->get('yandex_clickmap', 1),
                    'trackLinks'          => (bool) $this->params->get('yandex_track_links', 1),
                    'accurateTrackBounce' => (bool) $this->params->get('yandex_accurate_track_bounce', 1),
                    'dataLayerName'       => $this->dataLayerName((string) $this->params->get('yandex_data_layer', 'dataLayer')),
                    'goals'               => (bool) $this->params->get('yandex_goals', 1),
                    'ecommerce'           => (bool) $this->params->get('yandex_ecommerce', 1),
                ],
                'tiktok' => [
                    'enabled'        => (bool) $this->params->get('tiktok_enabled', 0)
                        && trim((string) $this->params->get('tiktok_pixel_id', '')) !== '',
                    'pixelId'        => trim((string) $this->params->get('tiktok_pixel_id', '')),
                    'vendorAsset'    => $this->assetName(
                        (string) $this->params->get('tiktok_vendor_asset', 'plg_system_isiteanalytics.vendor.tiktok'),
                        'plg_system_isiteanalytics.vendor.tiktok'
                    ),
                    'standardEvents' => (bool) $this->params->get('tiktok_standard_events', 1),
                    'customEvents'   => (bool) $this->params->get('tiktok_custom_events', 1),
                ],
            ],
        ];
    }

    /**
     * Возвращает безопасное имя asset или значение по умолчанию.
     */
    private function assetName(string $value, string $fallback): string
    {
        $value = trim($value);

        return preg_match('/^[A-Za-z0-9_.-]+$/', $value) ? $value : $fallback;
    }

    /**
     * Нормализует имя dataLayer-переменной для Яндекс Метрики.
     */
    private function dataLayerName(string $value): string
    {
        $value = trim($value);

        return preg_match('/^[A-Za-z_$][A-Za-z0-9_$]*$/', $value) ? $value : 'dataLayer';
    }

    /**
     * Re-registers vendor assets with a content-aware version for browser cache busting.
     */
    private function registerVersionedVendorAssets(WebAssetManager $wa): void
    {
        $vendors = [
            'plg_system_isiteanalytics.vendor.gtag'   => [
                'path'         => 'vendor/gtag.js',
                'dependencies' => [],
            ],
            'plg_system_isiteanalytics.vendor.yandex' => [
                'path'         => 'vendor/yandex.js',
                'dependencies' => ['plg_system_isiteanalytics.yandex.bootstrap'],
            ],
            'plg_system_isiteanalytics.vendor.tiktok' => [
                'path'         => 'vendor/tiktok.js',
                'dependencies' => [],
            ],
        ];

        foreach ($vendors as $assetName => $vendor) {
            $relativePath = $vendor['path'];
            $filePath = JPATH_ROOT . '/media/plg_system_isiteanalytics/js/' . $relativePath;
            $version = is_file($filePath)
                ? substr((string) hash_file('sha256', $filePath), 0, 12)
                : '1.0.0';

            $wa->registerScript(
                $assetName,
                'plg_system_isiteanalytics/' . $relativePath,
                ['version' => $version],
                ['defer' => true],
                $vendor['dependencies']
            );
        }
    }
}

<?php
/**
 * @package    plg_task_isiteanalytics
 * @author     Pavel Lange <pavel@ilange.ru>
 * @link       https://github.com/i-lange/plg_isiteanalytics
 * @copyright  (C) 2026 Pavel Lange <https://ilange.ru>
 * @license    GNU General Public License version 2 or later
 */

namespace Joomla\Plugin\Task\Isiteanalytics\Service;

defined('_JEXEC') or die;

use Joomla\CMS\Plugin\PluginHelper;
use Joomla\Registry\Registry;

final class VendorProviderRegistry
{
    /**
     * @return VendorProvider[]
     */
    public function getProviders(): array
    {
        $plugin = PluginHelper::getPlugin('system', 'isiteanalytics');

        if (!$plugin) {
            return [
                $this->skipped('ga4', 'GA4', 'gtag.js', 'System plugin is not installed.'),
                $this->skipped('yandex', 'Yandex Metrica', 'yandex.js', 'System plugin is not installed.'),
                $this->skipped('tiktok', 'TikTok Pixel', 'tiktok.js', 'System plugin is not installed.'),
            ];
        }

        $params = new Registry($plugin->params ?? '{}');

        return [
            $this->ga4($params),
            $this->yandex($params),
            $this->tiktok($params),
        ];
    }

    private function ga4(Registry $params): VendorProvider
    {
        $measurementId = trim((string) $params->get('ga4_measurement_id', ''));

        if ((int) $params->get('ga4_enabled', 0) !== 1 || $measurementId === '') {
            return $this->skipped('ga4', 'GA4', 'gtag.js', 'Provider disabled or measurement ID is empty.');
        }

        if (!preg_match('/^[A-Za-z0-9_-]+$/', $measurementId)) {
            return $this->skipped('ga4', 'GA4', 'gtag.js', 'Measurement ID contains unsupported characters.');
        }

        return new VendorProvider(
            'ga4',
            'GA4',
            'gtag.js',
            'https://www.googletagmanager.com/gtag/js?id=' . rawurlencode($measurementId),
            ['www.googletagmanager.com'],
            ['gtag', 'dataLayer'],
            true
        );
    }

    private function yandex(Registry $params): VendorProvider
    {
        $counterId = trim((string) $params->get('yandex_counter_id', ''));

        if ((int) $params->get('yandex_enabled', 0) !== 1 || $counterId === '') {
            return $this->skipped('yandex', 'Yandex Metrica', 'yandex.js', 'Provider disabled or counter ID is empty.');
        }

        if (!preg_match('/^\d+$/', $counterId)) {
            return $this->skipped('yandex', 'Yandex Metrica', 'yandex.js', 'Counter ID must contain digits only.');
        }

        return new VendorProvider(
            'yandex',
            'Yandex Metrica',
            'yandex.js',
            'https://mc.yandex.ru/metrika/tag.js',
            ['mc.yandex.ru'],
            ['ym', 'Ya.Metrika'],
            true
        );
    }

    private function tiktok(Registry $params): VendorProvider
    {
        $pixelId = trim((string) $params->get('tiktok_pixel_id', ''));

        if ((int) $params->get('tiktok_enabled', 0) !== 1 || $pixelId === '') {
            return $this->skipped('tiktok', 'TikTok Pixel', 'tiktok.js', 'Provider disabled or pixel ID is empty.');
        }

        if (!preg_match('/^[A-Za-z0-9_-]+$/', $pixelId)) {
            return $this->skipped('tiktok', 'TikTok Pixel', 'tiktok.js', 'Pixel ID contains unsupported characters.');
        }

        // TikTok and GA4 runtime URLs are ID-dependent; metadata stores the URL path/hash used for the local copy.
        return new VendorProvider(
            'tiktok',
            'TikTok Pixel',
            'tiktok.js',
            'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' . rawurlencode($pixelId) . '&lib=ttq',
            ['analytics.tiktok.com'],
            ['ttq', 'TiktokAnalyticsObject'],
            true
        );
    }

    private function skipped(string $name, string $label, string $fileName, string $reason): VendorProvider
    {
        return new VendorProvider($name, $label, $fileName, '', [], [], false, $reason);
    }
}

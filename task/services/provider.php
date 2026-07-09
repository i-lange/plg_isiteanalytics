<?php
/**
 * @package    plg_task_isiteanalytics
 * @author     Pavel Lange <pavel@ilange.ru>
 * @link       https://github.com/i-lange/plg_isiteanalytics
 * @copyright  (C) 2026 Pavel Lange <https://ilange.ru>
 * @license    GNU General Public License version 2 or later
 */

defined('_JEXEC') or die;

use Joomla\CMS\Extension\PluginInterface;
use Joomla\CMS\Factory;
use Joomla\CMS\Plugin\PluginHelper;
use Joomla\DI\Container;
use Joomla\DI\ServiceProviderInterface;
use Joomla\Http\HttpFactory;
use Joomla\Plugin\Task\Isiteanalytics\Extension\Isiteanalytics;
use Joomla\Plugin\Task\Isiteanalytics\Service\VendorProviderRegistry;
use Joomla\Plugin\Task\Isiteanalytics\Service\VendorRuntimeUpdater;

return new class () implements ServiceProviderInterface {
    public function register(Container $container): void
    {
        $container->set(
            PluginInterface::class,
            static function (Container $container) {
                $httpFactory = new HttpFactory();

                $plugin = new Isiteanalytics(
                    (array) PluginHelper::getPlugin('task', 'isiteanalytics'),
                    new VendorProviderRegistry(),
                    new VendorRuntimeUpdater($httpFactory, JPATH_ROOT)
                );
                $plugin->setApplication(Factory::getApplication());

                return $plugin;
            }
        );
    }
};

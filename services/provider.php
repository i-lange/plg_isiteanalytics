<?php
/**
 * @package    plg_system_isiteanalytics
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
use Joomla\Event\DispatcherInterface;
use Joomla\Plugin\System\Isiteanalytics\Extension\Isiteanalytics;

return new class () implements ServiceProviderInterface {
    /**
     * Register the plugin through Joomla's DI container.
     */
    public function register(Container $container): void
    {
        $container->set(
            PluginInterface::class,
            function (Container $container) {
                $plugin = new Isiteanalytics(
                    $container->get(DispatcherInterface::class),
                    (array) PluginHelper::getPlugin('system', 'isiteanalytics')
                );
                $plugin->setApplication(Factory::getApplication());

                return $plugin;
            }
        );
    }
};

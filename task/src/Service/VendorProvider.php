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

final class VendorProvider
{
    /**
     * @param string[] $allowedHosts
     * @param string[] $expectedTokens
     */
    public function __construct(
        public readonly string $name,
        public readonly string $label,
        public readonly string $fileName,
        public readonly string $url,
        public readonly array $allowedHosts,
        public readonly array $expectedTokens,
        public readonly bool $enabled,
        public readonly string $skipReason = ''
    ) {
    }
}

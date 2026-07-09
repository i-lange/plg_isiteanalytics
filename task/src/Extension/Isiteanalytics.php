<?php
/**
 * @package    plg_task_isiteanalytics
 * @author     Pavel Lange <pavel@ilange.ru>
 * @link       https://github.com/i-lange/plg_isiteanalytics
 * @copyright  (C) 2026 Pavel Lange <https://ilange.ru>
 * @license    GNU General Public License version 2 or later
 */

namespace Joomla\Plugin\Task\Isiteanalytics\Extension;

defined('_JEXEC') or die;

use Joomla\CMS\Plugin\CMSPlugin;
use Joomla\Component\Scheduler\Administrator\Event\ExecuteTaskEvent;
use Joomla\Component\Scheduler\Administrator\Task\Status;
use Joomla\Component\Scheduler\Administrator\Traits\TaskPluginTrait;
use Joomla\Event\SubscriberInterface;
use Joomla\Plugin\Task\Isiteanalytics\Service\VendorProviderRegistry;
use Joomla\Plugin\Task\Isiteanalytics\Service\VendorRuntimeUpdater;

final class Isiteanalytics extends CMSPlugin implements SubscriberInterface
{
    use TaskPluginTrait;

    protected const TASKS_MAP = [
        'isiteanalytics.refresh_vendor_assets' => [
            'langConstPrefix' => 'PLG_TASK_ISITEANALYTICS_REFRESH_VENDOR_ASSETS',
            'method'          => 'refreshVendorAssets',
        ],
    ];

    protected $autoloadLanguage = true;

    private VendorProviderRegistry $providerRegistry;

    private VendorRuntimeUpdater $runtimeUpdater;

    public function __construct(
        array $config,
        VendorProviderRegistry $providerRegistry,
        VendorRuntimeUpdater $runtimeUpdater
    ) {
        parent::__construct($config);

        $this->providerRegistry = $providerRegistry;
        $this->runtimeUpdater = $runtimeUpdater;
    }

    public static function getSubscribedEvents(): array
    {
        return [
            'onTaskOptionsList' => 'advertiseRoutines',
            'onExecuteTask'     => 'standardRoutineHandler',
        ];
    }

    private function refreshVendorAssets(ExecuteTaskEvent $event): int
    {
        $this->logTask('Starting iSite Analytics vendor runtime refresh.');

        $providers = $this->providerRegistry->getProviders();
        $results = $this->runtimeUpdater->refreshActiveProviders($providers);
        $hasFailures = false;
        $activeCount = 0;

        foreach ($results as $result) {
            if ($result['status'] !== 'skipped') {
                $activeCount++;
            }

            if ($result['status'] === 'failed') {
                $hasFailures = true;
            }

            $priority = $result['status'] === 'failed' ? 'error' : 'info';
            $this->logTask($this->formatResultMessage($result), $priority);
        }

        if ($activeCount === 0) {
            $this->logTask('No active providers found.');
        }

        $this->snapshot['output'] = json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

        return $hasFailures ? Status::KNOCKOUT : Status::OK;
    }

    /**
     * @param array<string, mixed> $result
     */
    private function formatResultMessage(array $result): string
    {
        $provider = (string) ($result['provider'] ?? 'unknown');
        $status = (string) ($result['status'] ?? 'unknown');
        $message = (string) ($result['message'] ?? '');

        if ($status === 'downloaded') {
            return sprintf(
                '%s downloaded: %d bytes, sha256=%s.',
                $provider,
                (int) ($result['size'] ?? 0),
                (string) ($result['sha256'] ?? '')
            );
        }

        return trim(sprintf('%s %s. %s', $provider, $status, $message));
    }
}

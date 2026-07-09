<?php
/**
 * @package    pkg_isiteanalytics
 * @author     Pavel Lange <pavel@ilange.ru>
 * @link       https://github.com/i-lange/plg_isiteanalytics
 * @copyright  (C) 2026 Pavel Lange <https://ilange.ru>
 * @license    GNU General Public License version 2 or later
 */

defined('_JEXEC') or die;

use Joomla\CMS\Factory;
use Joomla\CMS\Installer\InstallerAdapter;
use Joomla\CMS\Installer\InstallerScript;
use Joomla\Database\DatabaseInterface;
use Joomla\Database\ParameterType;
use Joomla\Filesystem\File;
use Joomla\Filesystem\Folder;
use Joomla\Filesystem\Path;

final class Pkg_IsiteanalyticsInstallerScript extends InstallerScript
{
    private const TASK_TYPE = 'isiteanalytics.refresh_vendor_assets';

    private const TASK_TITLE = 'iSite Analytics: refresh vendor assets';

    private const VENDOR_DIRECTORY = '/media/plg_system_isiteanalytics/js/vendor';

    private const VENDOR_BACKUP_DIRECTORY = '/tmp/pkg_isiteanalytics-vendor-backup';

    private const VENDOR_RUNTIME_FILES = [
        'gtag.js',
        'yandex.js',
        'tiktok.js',
        'gtag.js.bak',
        'yandex.js.bak',
        'tiktok.js.bak',
        '.isiteanalytics-vendor.json',
    ];

    protected $minimumJoomla = '6.0';

    protected $minimumPhp = '8.2';

    public function preflight($type, $parent): bool
    {
        if ($type === 'update') {
            $this->backupInstalledVendorFiles();
        }

        return true;
    }

    public function postflight($type, $parent): bool
    {
        $this->publishPlugin('task', 'isiteanalytics', true);

        if ($type === 'install') {
            $this->publishPlugin('system', 'isiteanalytics', true);
        }

        if ($type === 'update') {
            $this->restoreInstalledVendorFiles();
        }

        $this->createSchedulerTaskIfMissing();

        return true;
    }

    private function publishPlugin(string $group, string $element, bool $enabled): void
    {
        $db = Factory::getContainer()->get(DatabaseInterface::class);
        $enabledValue = $enabled ? 1 : 0;
        $query = $db->getQuery(true)
            ->update($db->quoteName('#__extensions'))
            ->set($db->quoteName('enabled') . ' = :enabled')
            ->where($db->quoteName('type') . ' = ' . $db->quote('plugin'))
            ->where($db->quoteName('folder') . ' = :folder')
            ->where($db->quoteName('element') . ' = :element')
            ->bind(':enabled', $enabledValue, ParameterType::INTEGER)
            ->bind(':folder', $group)
            ->bind(':element', $element);

        $db->setQuery($query)->execute();
    }

    private function createSchedulerTaskIfMissing(): void
    {
        $db = Factory::getContainer()->get(DatabaseInterface::class);
        $taskType = self::TASK_TYPE;

        if (!$this->tableExists($db, '#__scheduler_tasks')) {
            return;
        }

        $query = $db->getQuery(true)
            ->select('COUNT(*)')
            ->from($db->quoteName('#__scheduler_tasks'))
            ->where($db->quoteName('type') . ' = :type')
            ->where($db->quoteName('state') . ' != -2')
            ->bind(':type', $taskType);

        if ((int) $db->setQuery($query)->loadResult() > 0) {
            return;
        }

        $now = Factory::getDate('now', 'UTC');
        $columns = [
            'title',
            'type',
            'execution_rules',
            'cron_rules',
            'state',
            'last_exit_code',
            'last_execution',
            'next_execution',
            'times_executed',
            'times_failed',
            'priority',
            'ordering',
            'cli_exclusive',
            'params',
            'note',
            'created',
            'created_by',
        ];

        $values = [
            $db->quote(self::TASK_TITLE),
            $db->quote(self::TASK_TYPE),
            $db->quote(json_encode([
                'rule-type' => 'interval-hours',
                'interval-hours' => '12',
                'exec-day' => $now->format('d'),
                'exec-time' => $now->format('H:i'),
            ])),
            $db->quote(json_encode([
                'type' => 'interval',
                'exp' => 'PT12H',
            ])),
            '1',
            '0',
            'NULL',
            $db->quote($now->toSql()),
            '0',
            '0',
            '0',
            '0',
            '0',
            $db->quote(json_encode([
                'individual_log' => 0,
                'log_file' => '',
            ])),
            $db->quote('Created by pkg_isiteanalytics.'),
            $db->quote($now->toSql()),
            '0',
        ];

        $query = $db->getQuery(true)
            ->insert($db->quoteName('#__scheduler_tasks'))
            ->columns($db->quoteName($columns))
            ->values(implode(',', $values));

        $db->setQuery($query)->execute();
    }

    private function tableExists(DatabaseInterface $db, string $table): bool
    {
        $tableName = $db->replacePrefix($table);

        return in_array($tableName, $db->getTableList(), true);
    }

    private function backupInstalledVendorFiles(): void
    {
        $sourceDirectory = $this->vendorDirectory();

        if (!is_dir($sourceDirectory)) {
            return;
        }

        $backupDirectory = $this->vendorBackupDirectory();

        if (is_dir($backupDirectory)) {
            Folder::delete($backupDirectory);
        }

        Folder::create($backupDirectory);

        foreach (self::VENDOR_RUNTIME_FILES as $fileName) {
            $source = $sourceDirectory . '/' . $fileName;

            if (is_file($source)) {
                File::copy($source, $backupDirectory . '/' . $fileName);
            }
        }
    }

    private function restoreInstalledVendorFiles(): void
    {
        $backupDirectory = $this->vendorBackupDirectory();

        if (!is_dir($backupDirectory)) {
            return;
        }

        $targetDirectory = $this->vendorDirectory();
        Folder::create($targetDirectory);

        foreach (self::VENDOR_RUNTIME_FILES as $fileName) {
            $backup = $backupDirectory . '/' . $fileName;

            if (is_file($backup)) {
                File::copy($backup, $targetDirectory . '/' . $fileName);
            }
        }

        Folder::delete($backupDirectory);
    }

    private function vendorDirectory(): string
    {
        return Path::clean(JPATH_ROOT . self::VENDOR_DIRECTORY);
    }

    private function vendorBackupDirectory(): string
    {
        return Path::clean(JPATH_ROOT . self::VENDOR_BACKUP_DIRECTORY);
    }
}

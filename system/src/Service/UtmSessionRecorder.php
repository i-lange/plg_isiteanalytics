<?php
/**
 * @package    plg_system_isiteanalytics
 * @author     Pavel Lange <pavel@ilange.ru>
 * @link       https://github.com/i-lange/plg_isiteanalytics
 * @copyright  (C) 2026 Pavel Lange <https://ilange.ru>
 * @license    GNU General Public License version 2 or later
 */

namespace Joomla\Plugin\System\Isiteanalytics\Service;

defined('_JEXEC') or die;

use Joomla\CMS\Application\CMSApplication;
use Joomla\Registry\Registry;

final class UtmSessionRecorder
{
    /**
     * @var string
     */
    private const DEFAULT_SESSION_KEY = 'UTM';

    /**
     * @var string[]
     */
    private const DEFAULT_UTM_PARAMETERS = [
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'utm_content',
        'utm_term',
        'utm_id',
    ];

    /**
     * @var string[]
     */
    private const CLICK_ID_PARAMETERS = [
        'gclid',
        'yclid',
        'fbclid',
        'ttclid',
    ];

    /**
     * Stores first attribution parameters in the current Joomla session.
     */
    public function record(CMSApplication $app, Registry $params): void
    {
        if (!$app->isClient('site') || (int) $params->get('capture_utm', 1) !== 1) {
            return;
        }

        $session = $app->getSession();
        $sessionKey = $this->sessionKey((string) $params->get('utm_session_key', self::DEFAULT_SESSION_KEY));

        if (is_array($session->get($sessionKey))) {
            return;
        }

        $input = $app->getInput();
        $allowedParameters = $this->allowedParameters(
            (string) $params->get('utm_allowed_params', implode(',', self::DEFAULT_UTM_PARAMETERS)),
            (bool) $params->get('utm_capture_click_ids', 0)
        );
        $maxLength = $this->maxValueLength((int) $params->get('utm_max_value_length', 255));
        $utm = [];

        foreach ($allowedParameters as $name) {
            $value = $this->normaliseValue($input->get->get($name, null, 'STRING'), $maxLength);

            if ($value !== '') {
                $utm[$name] = $value;
            }
        }

        if ($utm !== []) {
            $session->set($sessionKey, $utm);
        }
    }

    /**
     * @return string[]
     */
    private function allowedParameters(string $configuredParameters, bool $captureClickIds): array
    {
        $parameters = preg_split('/[\s,]+/', strtolower(trim($configuredParameters))) ?: [];
        $parameters = array_filter($parameters);

        if ($parameters === []) {
            $parameters = self::DEFAULT_UTM_PARAMETERS;
        }

        if ($captureClickIds) {
            $parameters = array_merge($parameters, self::CLICK_ID_PARAMETERS);
        }

        $parameters = array_filter(
            array_unique($parameters),
            static fn (string $name): bool => (bool) preg_match('/^[a-z][a-z0-9_]{0,63}$/', $name)
        );

        return array_values($parameters);
    }

    private function sessionKey(string $sessionKey): string
    {
        $sessionKey = trim($sessionKey);

        return preg_match('/^[A-Za-z0-9_.-]{1,64}$/', $sessionKey) ? $sessionKey : self::DEFAULT_SESSION_KEY;
    }

    private function maxValueLength(int $maxLength): int
    {
        if ($maxLength < 1) {
            return 255;
        }

        return min($maxLength, 2048);
    }

    private function normaliseValue(mixed $value, int $maxLength): string
    {
        if (!is_scalar($value)) {
            return '';
        }

        $value = trim((string) $value);

        if ($value === '') {
            return '';
        }

        $value = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $value) ?? $value;

        if (function_exists('mb_substr')) {
            return mb_substr($value, 0, $maxLength);
        }

        return substr($value, 0, $maxLength);
    }
}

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

use Joomla\CMS\Version;
use Joomla\Filesystem\File;
use Joomla\Filesystem\Folder;
use Joomla\Filesystem\Path;
use Joomla\Http\HttpFactory;
use Joomla\Registry\Registry;

final class VendorRuntimeUpdater
{
    private const VENDOR_DIRECTORY = '/media/plg_system_isiteanalytics/js/vendor';

    private const METADATA_FILE = '.isiteanalytics-vendor.json';

    private const DEFAULT_TIMEOUT = 15;

    private const MAX_BYTES = 1048576;

    public function __construct(
        private readonly HttpFactory $httpFactory,
        private readonly string $rootDirectory,
        private readonly int $timeout = self::DEFAULT_TIMEOUT,
        private readonly int $maxBytes = self::MAX_BYTES
    ) {
    }

    /**
     * @param VendorProvider[] $providers
     *
     * @return array<int, array<string, mixed>>
     */
    public function refreshActiveProviders(array $providers): array
    {
        $results = [];
        $metadata = $this->loadMetadata();

        foreach ($providers as $provider) {
            $result = $this->refreshProvider($provider, $metadata);
            $results[] = $result;

            if (($result['status'] ?? '') === 'downloaded' || ($result['status'] ?? '') === 'unchanged') {
                $metadata[$provider->name] = $result['metadata'] ?? ($metadata[$provider->name] ?? []);
            }
        }

        $this->saveMetadata($metadata);

        return $results;
    }

    /**
     * @param array<string, mixed> $metadata
     *
     * @return array<string, mixed>
     */
    private function refreshProvider(VendorProvider $provider, array $metadata): array
    {
        if (!$provider->enabled) {
            return [
                'provider' => $provider->name,
                'status'   => 'skipped',
                'message'  => $provider->skipReason,
            ];
        }

        if (!$this->isAllowedUrl($provider)) {
            return $this->failed($provider, 'URL host is not allowed.');
        }

        $vendorDirectory = $this->vendorDirectory();
        $target = $vendorDirectory . '/' . $provider->fileName;
        $previous = $metadata[$provider->name] ?? [];
        $headers = $this->conditionalHeaders((array) $previous);

        try {
            Folder::create($vendorDirectory);
            $response = $this->httpFactory
                ->getHttp($this->httpOptions())
                ->get($provider->url, $headers, $this->timeout);
        } catch (\Throwable $e) {
            return $this->failed($provider, 'HTTP request failed: ' . $e->getMessage());
        }

        $statusCode = $response->getStatusCode();
        $responseHeaders = array_change_key_case($response->getHeaders(), CASE_LOWER);

        if ($statusCode === 304) {
            return [
                'provider' => $provider->name,
                'status'   => 'unchanged',
                'message'  => 'Remote file was not modified.',
                'metadata' => $previous,
            ];
        }

        if ($statusCode !== 200) {
            return $this->failed($provider, 'Unexpected HTTP status ' . $statusCode . '.');
        }

        $body = (string) $response->getBody();
        $bodyLength = strlen($body);

        if ($bodyLength === 0) {
            return $this->failed($provider, 'Response body is empty.');
        }

        if ($bodyLength > $this->maxBytes) {
            return $this->failed($provider, 'Response body exceeds size limit.');
        }

        $contentType = $this->firstHeader($responseHeaders, 'content-type');

        if (!$this->hasAllowedContentType($contentType) && !$this->passesBodyChecks($provider, $body)) {
            return $this->failed($provider, 'Response is not a JavaScript runtime.');
        }

        if (!$this->passesBodyChecks($provider, $body)) {
            return $this->failed($provider, 'Response body failed provider sanity checks.');
        }

        $sha256 = hash('sha256', $body);

        if (is_file($target) && hash_file('sha256', $target) === $sha256) {
            $providerMetadata = $this->buildMetadata($provider, $responseHeaders, $sha256, $bodyLength);

            return [
                'provider' => $provider->name,
                'status'   => 'unchanged',
                'message'  => 'Local file already has the same content.',
                'metadata' => $providerMetadata,
            ];
        }

        try {
            $this->writeAtomically($target, $body);
        } catch (\Throwable $e) {
            return $this->failed($provider, 'Unable to write vendor file: ' . $e->getMessage());
        }

        $providerMetadata = $this->buildMetadata($provider, $responseHeaders, $sha256, $bodyLength);

        return [
            'provider' => $provider->name,
            'status'   => 'downloaded',
            'message'  => 'Vendor runtime refreshed.',
            'size'     => $bodyLength,
            'sha256'   => $sha256,
            'metadata' => $providerMetadata,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function loadMetadata(): array
    {
        $file = $this->metadataPath();

        if (!is_file($file)) {
            return [];
        }

        $data = json_decode((string) file_get_contents($file), true);

        return is_array($data) ? $data : [];
    }

    /**
     * @param array<string, mixed> $metadata
     */
    private function saveMetadata(array $metadata): void
    {
        $vendorDirectory = $this->vendorDirectory();

        Folder::create($vendorDirectory);
        File::write(
            $this->metadataPath(),
            json_encode($metadata, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n"
        );
    }

    private function metadataPath(): string
    {
        return $this->vendorDirectory() . '/' . self::METADATA_FILE;
    }

    private function vendorDirectory(): string
    {
        return Path::clean($this->rootDirectory . self::VENDOR_DIRECTORY);
    }

    private function httpOptions(): Registry
    {
        $options = new Registry();
        $options->set('userAgent', (new Version())->getUserAgent('Joomla', true, false));

        return $options;
    }

    /**
     * @param array<string, mixed> $metadata
     *
     * @return array<string, string>
     */
    private function conditionalHeaders(array $metadata): array
    {
        $headers = [];

        if (!empty($metadata['etag'])) {
            $headers['If-None-Match'] = (string) $metadata['etag'];
        }

        if (!empty($metadata['lastModified'])) {
            $headers['If-Modified-Since'] = (string) $metadata['lastModified'];
        }

        return $headers;
    }

    private function isAllowedUrl(VendorProvider $provider): bool
    {
        $host = strtolower((string) parse_url($provider->url, PHP_URL_HOST));

        return $host !== '' && in_array($host, array_map('strtolower', $provider->allowedHosts), true);
    }

    private function hasAllowedContentType(string $contentType): bool
    {
        if ($contentType === '') {
            return false;
        }

        $contentType = strtolower(trim(explode(';', $contentType)[0]));

        return in_array($contentType, [
            'application/javascript',
            'text/javascript',
            'application/x-javascript',
        ], true);
    }

    private function passesBodyChecks(VendorProvider $provider, string $body): bool
    {
        $trimmed = ltrim($body);

        if ($trimmed === '' || str_starts_with($trimmed, '<')) {
            return false;
        }

        foreach ($provider->expectedTokens as $token) {
            if (str_contains($body, $token)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param array<string, string[]> $headers
     *
     * @return array<string, mixed>
     */
    private function buildMetadata(VendorProvider $provider, array $headers, string $sha256, int $size): array
    {
        $parts = parse_url($provider->url);

        return [
            'provider'     => $provider->name,
            'host'         => strtolower((string) ($parts['host'] ?? '')),
            'path'         => (string) ($parts['path'] ?? ''),
            'etag'         => $this->firstHeader($headers, 'etag'),
            'lastModified' => $this->firstHeader($headers, 'last-modified'),
            'sha256'       => $sha256,
            'size'         => $size,
            'downloadedAt' => gmdate('c'),
        ];
    }

    /**
     * @param array<string, string[]> $headers
     */
    private function firstHeader(array $headers, string $name): string
    {
        $value = $headers[strtolower($name)] ?? [];

        if (is_array($value)) {
            return (string) ($value[0] ?? '');
        }

        return (string) $value;
    }

    private function writeAtomically(string $target, string $body): void
    {
        $temporary = $target . '.tmp.' . bin2hex(random_bytes(6));
        $backup = $target . '.bak';

        File::write($temporary, $body);

        if (is_file($target)) {
            File::copy($target, $backup);
        }

        if (!File::move($temporary, $target)) {
            File::delete($temporary);
            throw new \RuntimeException('Atomic move failed.');
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function failed(VendorProvider $provider, string $message): array
    {
        return [
            'provider' => $provider->name,
            'status'   => 'failed',
            'message'  => $message,
        ];
    }
}

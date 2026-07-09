import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, test } from 'vitest'
import yauzl from 'yauzl'

const root = path.resolve(import.meta.dirname, '../..')
const zipMediaJsDir = ['media', 'js'].join('/')

function read(file) {
  return fs.readFileSync(path.join(root, file), 'utf8')
}

describe('extension contracts', () => {
  test('manifest declares system plugin, namespace, media and language files', () => {
    const xml = read('system/isiteanalytics.xml')

    expect(xml).toContain('<extension type="plugin" group="system" method="upgrade">')
    expect(xml).toContain('<namespace path="src">Joomla\\Plugin\\System\\Isiteanalytics</namespace>')
    expect(xml).toContain('<folder plugin="isiteanalytics">services</folder>')
    expect(xml).toContain('<media destination="plg_system_isiteanalytics" folder="media">')
    expect(xml).toContain('language/ru-RU/plg_system_isiteanalytics.ini')
  })

  test('asset manifest contains required assets without external script urls', () => {
    const asset = JSON.parse(read('system/media/joomla.asset.json'))
    const names = asset.assets.map((item) => item.name)

    expect(names).toEqual(expect.arrayContaining([
      'plg_system_isiteanalytics.bootstrap',
      'plg_system_isiteanalytics.core',
      'plg_system_isiteanalytics.dom',
      'plg_system_isiteanalytics.ga4',
      'plg_system_isiteanalytics.yandex',
      'plg_system_isiteanalytics.yandex.bootstrap',
      'plg_system_isiteanalytics.tiktok',
      'plg_system_isiteanalytics.vendor.gtag',
      'plg_system_isiteanalytics.vendor.yandex',
      'plg_system_isiteanalytics.vendor.tiktok',
    ]))
    const yandexBootstrap = asset.assets.find((item) => item.name === 'plg_system_isiteanalytics.yandex.bootstrap')
    const yandexVendor = asset.assets.find((item) => item.name === 'plg_system_isiteanalytics.vendor.yandex')

    expect(yandexBootstrap).toMatchObject({
      type: 'script',
      uri: 'plg_system_isiteanalytics/providers/yandex-bootstrap.js',
      dependencies: ['core'],
    })
    expect(yandexVendor.dependencies).toContain('plg_system_isiteanalytics.yandex.bootstrap')
    asset.assets.forEach((item) => {
      expect(item.uri, item.name).not.toMatch(/^https?:\/\//)
      expect(item.uri, item.name).toMatch(/^plg_system_isiteanalytics\//)
    })
  })

  test('plugin loads its web asset registry before using scripts', () => {
    const php = read('system/src/Extension/Isiteanalytics.php')

    expect(php).toContain("addExtensionRegistryFile('plg_system_isiteanalytics')")
    expect(php).toContain("'dependencies' => ['plg_system_isiteanalytics.yandex.bootstrap']")
    expect(php).toContain('$vendor[\'dependencies\']')
    expect(php.indexOf("addExtensionRegistryFile('plg_system_isiteanalytics')"))
      .toBeLessThan(php.indexOf("useScript('plg_system_isiteanalytics.bootstrap')"))
    expect(php.indexOf("useScript('plg_system_isiteanalytics.bootstrap')"))
      .toBeLessThan(php.indexOf("useScript('plg_system_isiteanalytics.core')"))
  })

  test('source analytics scripts do not inject external script src', () => {
    const files = [
      'system/media/js/bootstrap.js',
      'system/media/js/core.js',
      'system/media/js/dom.js',
      'system/media/js/providers/ga4.js',
      'system/media/js/providers/yandex-bootstrap.js',
      'system/media/js/providers/yandex.js',
      'system/media/js/providers/tiktok.js',
      'system/media/js/vendor/gtag.js',
      'system/media/js/vendor/yandex.js',
      'system/media/js/vendor/tiktok.js',
    ]

    files.forEach((file) => {
      expect(read(file), file).not.toMatch(/createElement\(['"]script['"]\)/)
      expect(read(file), file).not.toMatch(/\.src\s*=\s*['"]https?:\/\//)
    })
  })

  test('package archive contains installable plugin files when built', async () => {
    const archivePath = path.join(root, 'build/constituents/plg_system_isiteanalytics-1.0.0.zip')

    if (!fs.existsSync(archivePath)) {
      return
    }

    const entries = await new Promise((resolve, reject) => {
      yauzl.open(archivePath, { lazyEntries: true }, (openError, zipfile) => {
        if (openError) {
          reject(openError)
          return
        }

        const names = []
        zipfile.readEntry()
        zipfile.on('entry', (entry) => {
          names.push(entry.fileName)
          zipfile.readEntry()
        })
        zipfile.on('end', () => resolve(names))
        zipfile.on('error', reject)
      })
    })

    expect(entries).toEqual(expect.arrayContaining([
      'isiteanalytics.xml',
      'services/provider.php',
      'src/Extension/Isiteanalytics.php',
      'media/joomla.asset.json',
      `${zipMediaJsDir}/bootstrap.js`,
      `${zipMediaJsDir}/providers/ga4.min.js`,
      'language/ru-RU/plg_system_isiteanalytics.ini',
    ]))
  })
})

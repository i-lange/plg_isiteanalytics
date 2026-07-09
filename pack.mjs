#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import archiver from 'archiver'
import yauzl from 'yauzl'
import pkg from './package.json' with { type: 'json' }

const outputDir = 'build'
const constituentsDir = path.join(outputDir, 'constituents')
const packageWorkDir = path.join(outputDir, 'pkg_isiteanalytics')
const packageConstituentsDir = path.join(packageWorkDir, 'constituents')
const zipMediaJsDir = ['media', 'js'].join('/')

const archives = {
  system: path.join(constituentsDir, `plg_system_isiteanalytics-${pkg.version}.zip`),
  task: path.join(constituentsDir, `plg_task_isiteanalytics-${pkg.version}.zip`),
  package: path.join(outputDir, `pkg_isiteanalytics-${pkg.version}.zip`),
}

fs.rmSync(outputDir, { recursive: true, force: true })
fs.mkdirSync(constituentsDir, { recursive: true })
fs.mkdirSync(packageConstituentsDir, { recursive: true })

await createZip(archives.system, [
  { type: 'directory', source: 'system/language', target: 'language' },
  { type: 'directory', source: 'system/media', target: 'media' },
  { type: 'directory', source: 'system/services', target: 'services' },
  { type: 'directory', source: 'system/src', target: 'src' },
  { type: 'file', source: 'system/isiteanalytics.xml', target: 'isiteanalytics.xml' },
  { type: 'file', source: 'README.md', target: 'README.md' },
])

await createZip(archives.task, [
  { type: 'directory', source: 'task/language', target: 'language' },
  { type: 'directory', source: 'task/services', target: 'services' },
  { type: 'directory', source: 'task/src', target: 'src' },
  { type: 'file', source: 'task/isiteanalytics.xml', target: 'isiteanalytics.xml' },
])

fs.copyFileSync(archives.system, path.join(packageConstituentsDir, path.basename(archives.system)))
fs.copyFileSync(archives.task, path.join(packageConstituentsDir, path.basename(archives.task)))

verifyPackageManifest()

await createZip(archives.package, [
  { type: 'file', source: 'pkg_isiteanalytics.xml', target: 'pkg_isiteanalytics.xml' },
  { type: 'file', source: 'pkg_script.php', target: 'pkg_script.php' },
  { type: 'directory', source: 'language', target: 'language', filter: (entry) => entry.includes('pkg_isiteanalytics') },
  { type: 'directory', source: packageConstituentsDir, target: 'constituents' },
])

await verifyZip(archives.system, [
  'isiteanalytics.xml',
  'services/provider.php',
  'src/Extension/Isiteanalytics.php',
  'media/joomla.asset.json',
  `${zipMediaJsDir}/vendor/gtag.js`,
  `${zipMediaJsDir}/providers/yandex-bootstrap.min.js`,
  `${zipMediaJsDir}/providers/yandex-bootstrap.min.js.gz`,
  `${zipMediaJsDir}/providers/ga4.min.js`,
  `${zipMediaJsDir}/providers/ga4.min.js.gz`,
  'language/en-GB/plg_system_isiteanalytics.ini',
  'language/ru-RU/plg_system_isiteanalytics.ini',
])

await verifyZip(archives.task, [
  'isiteanalytics.xml',
  'services/provider.php',
  'src/Extension/Isiteanalytics.php',
  'src/Service/VendorProvider.php',
  'src/Service/VendorProviderRegistry.php',
  'src/Service/VendorRuntimeUpdater.php',
  'language/en-GB/plg_task_isiteanalytics.ini',
  'language/ru-RU/plg_task_isiteanalytics.ini',
])

await verifyZip(archives.package, [
  'pkg_isiteanalytics.xml',
  'pkg_script.php',
  'language/en-GB/pkg_isiteanalytics.ini',
  `constituents/plg_system_isiteanalytics-${pkg.version}.zip`,
  `constituents/plg_task_isiteanalytics-${pkg.version}.zip`,
])

console.log(`Installable package created: ${archives.package}`)

async function createZip(outputPath, entries) {
  await new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputPath)
    const archive = archiver('zip', { zlib: { level: 9 } })

    output.on('close', resolve)
    archive.on('error', reject)
    archive.pipe(output)

    for (const entry of entries) {
      assertExists(entry.source)

      if (entry.type === 'directory') {
        archive.directory(entry.source, entry.target, (data) => {
          const normalized = data.name.replace(/\\/g, '/')

          if (entry.filter && !entry.filter(normalized)) {
            return false
          }

          return data
        })
      } else {
        archive.file(entry.source, { name: entry.target })
      }
    }

    archive.finalize()
  })
}

async function verifyZip(zipPath, requiredEntries) {
  const entries = await listZipEntries(zipPath)
  const missing = requiredEntries.filter((entry) => !entries.has(entry))

  if (missing.length > 0) {
    throw new Error(`Archive ${zipPath} is missing entries: ${missing.join(', ')}`)
  }
}

async function listZipEntries(zipPath) {
  return new Promise((resolve, reject) => {
    const entries = new Set()

    yauzl.open(zipPath, { lazyEntries: true }, (error, zipfile) => {
      if (error) {
        reject(error)
        return
      }

      zipfile.readEntry()
      zipfile.on('entry', (entry) => {
        entries.add(entry.fileName)
        zipfile.readEntry()
      })
      zipfile.on('end', () => resolve(entries))
      zipfile.on('error', reject)
    })
  })
}

function assertExists(source) {
  if (!fs.existsSync(source)) {
    throw new Error(`Required package source is missing: ${source}`)
  }
}

function verifyPackageManifest() {
  const manifest = fs.readFileSync('pkg_isiteanalytics.xml', 'utf8')
  const requiredFiles = [
    path.basename(archives.system),
    path.basename(archives.task),
  ]
  const missing = requiredFiles.filter((file) => !manifest.includes(file))

  if (missing.length > 0) {
    throw new Error(`Package manifest does not reference built child archives: ${missing.join(', ')}`)
  }
}

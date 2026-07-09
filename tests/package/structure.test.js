import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import pkg from '../../package.json' with { type: 'json' }

const root = process.cwd()

describe('package structure', () => {
  it('contains package and child plugin manifests', () => {
    for (const file of [
      'pkg_isiteanalytics.xml',
      'pkg_script.php',
      'system/isiteanalytics.xml',
      'system/services/provider.php',
      'system/src/Extension/Isiteanalytics.php',
      'system/src/Service/UtmSessionRecorder.php',
      'task/isiteanalytics.xml',
      'task/services/provider.php',
      'task/src/Extension/Isiteanalytics.php',
      'task/src/Service/VendorRuntimeUpdater.php',
    ]) {
      expect(fs.existsSync(path.join(root, file)), file).toBe(true)
    }
  })

  it('declares system and task child plugins in the package manifest', () => {
    const manifest = fs.readFileSync(path.join(root, 'pkg_isiteanalytics.xml'), 'utf8')

    expect(manifest).toContain('<extension type="package"')
    expect(manifest).toContain('group="system"')
    expect(manifest).toContain('group="task"')
    expect(manifest).toContain(`plg_system_isiteanalytics-${pkg.version}.zip`)
    expect(manifest).toContain(`plg_task_isiteanalytics-${pkg.version}.zip`)
  })

  it('does not include external analytics script tags in plugin sources', () => {
    const files = listFiles(root).filter((file) => /\.(php|js|json|xml)$/.test(file))
    const externalScriptPattern = /<script[^>]+src=["']https?:\/\/[^"']*(googletagmanager|mc\.yandex|analytics\.tiktok)/i
    const offenders = files.filter((file) => externalScriptPattern.test(fs.readFileSync(file, 'utf8')))

    expect(offenders).toEqual([])
  })

  it('captures UTM parameters server-side without changing the frontend event contract', () => {
    const plugin = fs.readFileSync(path.join(root, 'system/src/Extension/Isiteanalytics.php'), 'utf8')
    const recorder = fs.readFileSync(path.join(root, 'system/src/Service/UtmSessionRecorder.php'), 'utf8')
    const manifest = fs.readFileSync(path.join(root, 'system/isiteanalytics.xml'), 'utf8')

    expect(plugin).toContain("'onAfterInitialise'    => 'onAfterInitialise'")
    expect(plugin).toContain('new UtmSessionRecorder()')
    expect(recorder).toContain("private const DEFAULT_SESSION_KEY = 'UTM'")
    expect(recorder).toContain("'utm_source'")
    expect(recorder).toContain('$input->get->get($name, null, \'STRING\')')
    expect(manifest).toContain('name="capture_utm"')
    expect(manifest).toContain('name="utm_allowed_params"')
  })
})

function listFiles(directory) {
  const files = []

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'build', '.idea'].includes(entry.name)) {
      continue
    }

    const fullPath = path.join(directory, entry.name)

    if (entry.isDirectory()) {
      files.push(...listFiles(fullPath))
    } else {
      files.push(fullPath)
    }
  }

  return files
}

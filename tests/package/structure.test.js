import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

describe('package structure', () => {
  it('contains package and child plugin manifests', () => {
    for (const file of [
      'pkg_isiteanalytics.xml',
      'pkg_script.php',
      'system/isiteanalytics.xml',
      'system/services/provider.php',
      'system/src/Extension/Isiteanalytics.php',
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
    expect(manifest).toContain('plg_system_isiteanalytics-1.0.0.zip')
    expect(manifest).toContain('plg_task_isiteanalytics-1.0.0.zip')
  })

  it('does not include external analytics script tags in plugin sources', () => {
    const files = listFiles(root).filter((file) => /\.(php|js|json|xml)$/.test(file))
    const externalScriptPattern = /<script[^>]+src=["']https?:\/\/[^"']*(googletagmanager|mc\.yandex|analytics\.tiktok)/i
    const offenders = files.filter((file) => externalScriptPattern.test(fs.readFileSync(file, 'utf8')))

    expect(offenders).toEqual([])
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

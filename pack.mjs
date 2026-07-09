#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import archiver from 'archiver'
import pkg from './package.json' with { type: 'json' }

const filename = `plg_system_isiteanalytics-${pkg.version}.zip`
const outputDir = 'build'
const outputPath = path.join(outputDir, filename)

fs.mkdirSync(outputDir, { recursive: true })

const output = fs.createWriteStream(outputPath)
const archive = archiver('zip', { zlib: { level: 9 } })

archive.pipe(output)

for (const dir of ['language', 'media', 'services', 'src']) {
  archive.directory(dir, dir)
}

for (const file of [
  'isiteanalytics.xml',
  'README.md',
  'AGENTS.md',
  'PLAN.md',
  'package.json',
  'build.mjs',
  'pack.mjs',
]) {
  archive.file(file, { name: file })
}

await archive.finalize()

console.log(`Installable archive created: ${outputPath}`)

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import viteCompression from 'vite-plugin-compression'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const JS_ENTRY_FILES = [
  'bootstrap.js',
  'core.js',
  'dom.js',
  'providers/ga4.js',
  'providers/yandex-bootstrap.js',
  'providers/yandex.js',
  'providers/tiktok.js',
]

function getJsEntries(): Record<string, string> {
  const jsDir = path.resolve(__dirname, 'system/media/js')
  const entries: Record<string, string> = {}

  for (const file of JS_ENTRY_FILES) {
    const fullPath = path.resolve(jsDir, file)

    if (!fs.existsSync(fullPath)) {
      console.warn(`[vite] JS entry not found: ${fullPath}`)
      continue
    }

    entries[file.replace(/\.js$/, '').replace(/\\/g, '/')] = fullPath
  }

  return entries
}

export default defineConfig({
  publicDir: false,

  build: {
    outDir: path.resolve(__dirname, 'system/media/js'),
    assetsDir: '.',
    emptyOutDir: false,
    sourcemap: false,
    minify: 'oxc',
    cssMinify: false,
    manifest: false,
    copyPublicDir: false,

    rolldownOptions: {
      input: getJsEntries(),
      output: {
        codeSplitting: true,
        entryFileNames: '[name].min.js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: '[name][extname]',
      },
    },
  },

  plugins: [
    (viteCompression as any)({
      algorithm: 'gzip',
      ext: '.gz',
      threshold: 0,
      filter: (file) => file.endsWith('.min.js'),
    }),
  ],
})

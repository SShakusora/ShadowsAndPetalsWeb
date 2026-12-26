import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import vue from '@vitejs/plugin-vue'
import {defineConfig} from 'vite'
import type {HtmlTagDescriptor, Plugin, ResolvedConfig} from 'vite'

interface AssetsManifest {
  fontSubsetWebp?: string
  fontSubsetHash?: string
  modelsBundle?: string
  modelsHash?: string
  iconsAtlasWebp?: string
  iconsAtlasPng?: string
  iconsAtlasHash?: string
}

function normalizeBase(value?: string): string {
  const trimmed = value?.trim()
  if (!trimmed || trimmed === '/') return '/'
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

function readAssetsManifest(root: string): AssetsManifest {
  const manifestPath = path.join(root, 'public', 'mc', 'generated', 'assets-manifest.json')
  if (!fs.existsSync(manifestPath)) return {}
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as AssetsManifest
  } catch {
    return {}
  }
}

function preloadCriticalAssets(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'preload-critical-assets',
    configResolved(resolved) {
      config = resolved
    },
    transformIndexHtml() {
      const base = config.base
      const manifest = readAssetsManifest(config.root)
      const tags: HtmlTagDescriptor[] = [
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'image',
            href: `${base}mc/assets/shadowsandpetals/textures/gui/logo.png`,
            fetchpriority: 'high',
          },
          injectTo: 'head',
        },
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'fetch',
            href: `${base}mc/fonts/default/manifest.json`,
            crossorigin: '',
          },
          injectTo: 'head',
        },
      ]

      if (manifest.iconsAtlasWebp) {
        tags.unshift({
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'image',
            type: 'image/webp',
            href: `${base}mc/${manifest.iconsAtlasWebp}`,
            fetchpriority: 'high',
          },
          injectTo: 'head',
        })
      }

      if (manifest.fontSubsetWebp) {
        tags.push({
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'image',
            type: 'image/webp',
            href: `${base}mc/${manifest.fontSubsetWebp}`,
          },
          injectTo: 'head',
        })
      }

      return tags
    },
  }
}

function versionServiceWorker(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'version-service-worker',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    writeBundle(options, bundle) {
      const outDir = options.dir ?? path.resolve(config.root, config.build.outDir)
      const swPath = path.join(outDir, 'sw.js')
      if (!fs.existsSync(swPath)) return
      const manifest = readAssetsManifest(config.root)
      const fingerprint = crypto
        .createHash('sha256')
        .update(JSON.stringify({
          manifest,
          files: Object.keys(bundle).sort(),
        }))
        .digest('hex')
        .slice(0, 10)
      const content = fs.readFileSync(swPath, 'utf8')
      fs.writeFileSync(swPath, content.replace('__SAP_CACHE_VERSION__', fingerprint), 'utf8')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: normalizeBase(process.env.VITE_BASE),
  plugins: [vue(), preloadCriticalAssets(), versionServiceWorker()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 30},
            {name: 'vue', test: /node_modules[\\/]vue[\\/]/, priority: 20},
            {name: 'catalog-data', test: /catalog\.generated\.json/, priority: 15},
          ],
        },
      },
    },
  },
})

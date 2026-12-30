import {execFileSync} from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {chromium} from '@playwright/test'
import {createServer} from 'vite'

const ROOT = process.cwd()
const GENERATED_PUBLIC = path.join(ROOT, 'public', 'mc', 'generated')
const GENERATED_RENDERING = path.join(ROOT, 'src', 'minecraft', 'rendering')
const ASSETS_MANIFEST_PATH = path.join(GENERATED_PUBLIC, 'assets-manifest.json')
const CELL_SIZE = 64
const COLS = 21
const ROWS = 21

function sha8(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8)
}

async function launchBrowser() {
  const baseArgs = ['--enable-webgl', '--ignore-gpu-blocklist']
  const candidates = [
    {channel: 'chrome', args: baseArgs},
    {channel: 'msedge', args: baseArgs},
    {args: baseArgs},
  ]
  let lastError
  for (const options of candidates) {
    try {
      return await chromium.launch({headless: true, ...options})
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

function updateAssetsManifest(patch) {
  fs.mkdirSync(GENERATED_PUBLIC, {recursive: true})
  let current = {}
  if (fs.existsSync(ASSETS_MANIFEST_PATH)) {
    try {
      current = JSON.parse(fs.readFileSync(ASSETS_MANIFEST_PATH, 'utf8'))
    } catch {
      current = {}
    }
  }
  fs.writeFileSync(ASSETS_MANIFEST_PATH, JSON.stringify({...current, ...patch}, null, 2) + '\n', 'utf8')
}

async function main() {
  fs.mkdirSync(GENERATED_PUBLIC, {recursive: true})
  fs.mkdirSync(GENERATED_RENDERING, {recursive: true})

  const server = await createServer({
    root: ROOT,
    logLevel: 'error',
    server: {host: '127.0.0.1', port: 0, strictPort: false},
  })
  await server.listen()
  const address = server.httpServer?.address()
  if (!address || typeof address === 'string') {
    await server.close()
    throw new Error('Failed to obtain Vite server port')
  }
  const baseUrl = `http://127.0.0.1:${address.port}`

  let browser
  try {
    browser = await launchBrowser()
    const context = await browser.newContext({viewport: {width: 800, height: 600}})
    const page = await context.newPage()
    const pageErrors = []
    page.on('pageerror', err => pageErrors.push(err.message))

    await page.goto(`${baseUrl}/tests/fixtures/tooltip.html`, {waitUntil: 'domcontentloaded'})

    const result = await page.evaluate(async ({cellSize, cols, rows}) => {
      const {WIKI_ENTRIES} = await import('/src/wiki/catalog.ts')
      const {renderItemIcon, disposeIconRenderer} = await import('/src/minecraft/rendering/icons.ts')

      const uniqueEntries = [...new Map(WIKI_ENTRIES.map(entry => [entry.id, entry])).values()]
      if (uniqueEntries.length > cols * rows) {
        throw new Error(`Catalog has ${uniqueEntries.length} unique item IDs, exceeding atlas capacity ${cols * rows}`)
      }

      const atlasW = cols * cellSize
      const atlasH = rows * cellSize
      const canvas = document.createElement('canvas')
      canvas.width = atlasW
      canvas.height = atlasH
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('2D canvas context unavailable')
      ctx.imageSmoothingEnabled = false

      const probe = document.createElement('canvas')
      probe.width = cellSize
      probe.height = cellSize
      const pctx = probe.getContext('2d', {willReadFrequently: true})
      if (!pctx) throw new Error('Probe 2D canvas context unavailable')

      const entries = {}
      const failed = []
      const blank = []
      const batchSize = 24

      for (let start = 0; start < uniqueEntries.length; start += batchSize) {
        const batch = uniqueEntries.slice(start, start + batchSize)
        const rendered = await Promise.all(
          batch.map(async (entry, offset) => {
            const index = start + offset
            try {
              const url = await renderItemIcon({id: entry.id, kind: 'item'}, cellSize)
              return {entry, index, url}
            } catch (error) {
              return {entry, index, error: error instanceof Error ? error.message : String(error)}
            }
          }),
        )

        for (const item of rendered) {
          if (item.error || !item.url) {
            failed.push({id: item.entry.id, error: item.error ?? 'empty url'})
            continue
          }
          const img = new Image()
          img.src = item.url
          await img.decode()

          pctx.clearRect(0, 0, cellSize, cellSize)
          pctx.drawImage(img, 0, 0, cellSize, cellSize)
          const alphaData = pctx.getImageData(0, 0, cellSize, cellSize).data
          let nonEmpty = false
          for (let i = 3; i < alphaData.length; i += 4) {
            if (alphaData[i] > 0) {
              nonEmpty = true
              break
            }
          }
          if (!nonEmpty) blank.push(item.entry.id)

          const col = item.index % cols
          const row = Math.floor(item.index / cols)
          ctx.drawImage(img, col * cellSize, row * cellSize, cellSize, cellSize)
          entries[item.entry.id] = item.index
        }
      }

      const dataUrl = canvas.toDataURL('image/png')
      disposeIconRenderer()
      return {dataUrl, count: uniqueEntries.length, entries, failed, blank}
    }, {cellSize: CELL_SIZE, cols: COLS, rows: ROWS})

    if (pageErrors.length) {
      throw new Error(`Page errors during icon atlas generation:\n${pageErrors.join('\n')}`)
    }
    if (result.failed.length) {
      throw new Error(`Failed to render icons:\n${JSON.stringify(result.failed, null, 2)}`)
    }
    if (result.blank.length) {
      throw new Error(`Blank icons detected (${result.blank.length}):\n${result.blank.join(', ')}`)
    }

    const base64 = result.dataUrl.replace(/^data:image\/png;base64,/, '')
    const pngBuffer = Buffer.from(base64, 'base64')
    const hash = sha8(pngBuffer)
    const pngName = `icons-atlas-${hash}.png`
    const webpName = `icons-atlas-${hash}.webp`
    const pngPath = path.join(GENERATED_PUBLIC, pngName)
    const webpPath = path.join(GENERATED_PUBLIC, webpName)

    for (const existing of fs.readdirSync(GENERATED_PUBLIC)) {
      if (existing.startsWith('icons-atlas-') && existing !== pngName && existing !== webpName) {
        fs.unlinkSync(path.join(GENERATED_PUBLIC, existing))
      }
    }

    fs.writeFileSync(pngPath, pngBuffer)

    const pyScript = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGBA")
im.save(sys.argv[1], "PNG", optimize=True)
im.save(sys.argv[2], "WEBP", lossless=True, method=6)
`
    execFileSync('python', ['-c', pyScript, pngPath, webpPath])

    const atlasWidth = COLS * CELL_SIZE
    const atlasHeight = ROWS * CELL_SIZE
    const entryLines = Object.entries(result.entries).map(([id, idx]) => `  ${JSON.stringify(id)}: ${idx},`)
    const tsContent = `// Auto-generated by scripts/generate-icon-atlas.mjs — do not edit manually.
export const ICON_ATLAS = {
  cellSize: ${CELL_SIZE},
  cols: ${COLS},
  rows: ${ROWS},
  width: ${atlasWidth},
  height: ${atlasHeight},
  webp: 'generated/${webpName}',
  png: 'generated/${pngName}',
  entries: {
${entryLines.join('\n')}
  } as Record<string, number>,
} as const
`
    fs.writeFileSync(path.join(GENERATED_RENDERING, 'iconAtlas.generated.ts'), tsContent, 'utf8')

    updateAssetsManifest({
      iconsAtlasWebp: `generated/${webpName}`,
      iconsAtlasPng: `generated/${pngName}`,
      iconsAtlasHash: hash,
    })

    const pngKB = fs.statSync(pngPath).size / 1024
    const webpKB = fs.statSync(webpPath).size / 1024
    console.log(
      `[icon-atlas] ${result.count} icons rendered into ${atlasWidth}x${atlasHeight} (${COLS}x${ROWS}): ` +
      `webp ${webpKB.toFixed(1)} KB, png ${pngKB.toFixed(1)} KB`,
    )
  } finally {
    await browser?.close()
    await server.close()
  }
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})

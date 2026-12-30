import {execFileSync} from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const PUBLIC_MC = path.join(ROOT, 'public', 'mc')
const FONTS_DIR = path.join(PUBLIC_MC, 'fonts', 'default')
const ASSETS_DIR = path.join(PUBLIC_MC, 'assets')
const GENERATED_PUBLIC = path.join(PUBLIC_MC, 'generated')
const GENERATED_WIKI = path.join(ROOT, 'src', 'wiki', 'generated')
const GENERATED_MODELS = path.join(ROOT, 'src', 'minecraft', 'models')
const ASSETS_MANIFEST_PATH = path.join(GENERATED_PUBLIC, 'assets-manifest.json')

function ensureDir(dir) {
  fs.mkdirSync(dir, {recursive: true})
}

function sha8(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8)
}

function readAssetsManifest() {
  if (fs.existsSync(ASSETS_MANIFEST_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(ASSETS_MANIFEST_PATH, 'utf8'))
    } catch {
      return {}
    }
  }
  return {}
}

function writeAssetsManifest(patch) {
  ensureDir(GENERATED_PUBLIC)
  const merged = {...readAssetsManifest(), ...patch}
  fs.writeFileSync(ASSETS_MANIFEST_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8')
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkFiles(full, out)
    else out.push(full)
  }
  return out
}

function collectFontChars() {
  const chars = new Set()
  const add = value => {
    if (typeof value !== 'string') return
    for (const ch of value) {
      if (ch !== '\n' && ch !== '\r' && ch !== '\t') chars.add(ch)
    }
  }

  // ASCII printable characters
  for (let cp = 0x20; cp <= 0x7e; cp++) {
    chars.add(String.fromCodePoint(cp))
  }

  // Fixed UI & tooltip strings
  for (const str of [
    '自然', '建材', '家具', '传统', '料理',
    'Nature', 'Architecture', 'Furnishing', 'Tradition', 'Cuisine',
    '矾土与铝材、四季落叶林苗木及庭院植被基础。',
    '屋瓦楼梯、木柱、灰泥墙体与榻榻米等东方庭院建筑构件。',
    '庭院木长椅、锭堆、灯具与各类室内陈设。',
    '锤与凿、盆栽、枯山水假山与添水风铃等雅致工艺。',
    '时令果蔬、腌菜与饭团，还原四季风物饮食。',
    '分区：', '尺寸：', '悬绳：', '短册：', '按住 Shift 查看更多', '类型：方块模型', '类型：物品模型',
    '：·（）；“”‘’「」、。，！？—…×',
  ]) {
    add(str)
  }

  const catalogPath = path.join(ROOT, 'src', 'wiki', 'catalog.generated.json')
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
  for (const entry of catalog) {
    add(entry.id)
    add(entry.name)
    add(entry.englishName)
    add(entry.summary)
    add(entry.obtainHint)
    add(entry.note)
    if (Array.isArray(entry.tags)) {
      for (const tag of entry.tags) add(tag)
    }
    if (entry.tooltip) {
      add(entry.tooltip.sectionLabel)
      add(entry.tooltip.lore)
      add(entry.tooltip.detail)
      add(entry.tooltip.extra)
    }
  }

  return [...chars].sort((a, b) => a.codePointAt(0) - b.codePointAt(0))
}

function generateFontSubset() {
  const manifestPath = path.join(FONTS_DIR, 'manifest.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const availablePages = new Set(manifest.pages)
  const chars = collectFontChars()

  const pageJsonCache = new Map()
  const glyphs = []
  const includedChars = []

  for (const ch of chars) {
    const cp = ch.codePointAt(0)
    const pageName = (cp >> 8).toString(16)
    if (!availablePages.has(pageName)) continue

    let pageMetrics = pageJsonCache.get(pageName)
    if (!pageMetrics) {
      const jsonPath = path.join(FONTS_DIR, `${pageName}.json`)
      if (!fs.existsSync(jsonPath)) continue
      pageMetrics = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
      pageJsonCache.set(pageName, pageMetrics)
    }

    const metrics = pageMetrics[String(cp)]
    if (!metrics) continue

    const pngPath = path.join(FONTS_DIR, `${pageName}.png`)
    if (!fs.existsSync(pngPath)) continue

    glyphs.push({
      key: String(cp),
      char: ch,
      pngPath,
      metrics,
    })
    includedChars.push(ch)
  }

  const outPng = path.join(FONTS_DIR, 'wiki-subset.png')
  const outWebp = path.join(FONTS_DIR, 'wiki-subset.webp')
  const outJson = path.join(FONTS_DIR, 'wiki-subset.json')

  const pyScript = `
import json, sys
from PIL import Image

payload = json.loads(sys.stdin.read())
glyphs = payload["glyphs"]
out_png = payload["outPng"]
out_webp = payload["outWebp"]
atlas_w = 512
pad = 1

page_cache = {}
placements = []
cursor_x = pad
cursor_y = pad
row_h = 0

for g in glyphs:
    sx, sy, pw, ph, scale, advance, top, bold, shadow = g["metrics"]
    if pw > 0 and ph > 0:
        if cursor_x + pw + pad > atlas_w:
            cursor_x = pad
            cursor_y += row_h + pad
            row_h = 0
        placements.append((g, cursor_x, cursor_y))
        cursor_x += pw + pad
        if ph > row_h:
            row_h = ph
    else:
        placements.append((g, 0, 0))

atlas_h = max(1, cursor_y + row_h + pad)
atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
out_metrics = {}

for g, dx, dy in placements:
    sx, sy, pw, ph, scale, advance, top, bold, shadow = g["metrics"]
    if pw > 0 and ph > 0:
        p = g["pngPath"]
        if p not in page_cache:
            page_cache[p] = Image.open(p).convert("RGBA")
        crop = page_cache[p].crop((sx, sy, sx + pw, sy + ph))
        atlas.paste(crop, (dx, dy))
        out_metrics[g["key"]] = [dx, dy, pw, ph, scale, advance, top, bold, shadow]
    else:
        out_metrics[g["key"]] = [0, 0, pw, ph, scale, advance, top, bold, shadow]

atlas.save(out_png, "PNG", optimize=True)
atlas.save(out_webp, "WEBP", lossless=True, method=6)
sys.stdout.write(json.dumps({"width": atlas_w, "height": atlas_h, "metrics": out_metrics}))
`

  const rawOut = execFileSync('python', ['-c', pyScript], {
    input: JSON.stringify({glyphs, outPng, outWebp}),
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  })
  const packed = JSON.parse(rawOut)
  fs.writeFileSync(outJson, JSON.stringify(packed.metrics), 'utf8')

  const updatedManifest = {
    hash: manifest.hash,
    pages: manifest.pages,
    subset: {
      name: 'wiki-subset',
      format: 'webp',
      chars: includedChars.join(''),
    },
  }
  fs.writeFileSync(manifestPath, JSON.stringify(updatedManifest) + '\n', 'utf8')

  const pngSize = fs.statSync(outPng).size
  const webpSize = fs.statSync(outWebp).size
  const jsonSize = fs.statSync(outJson).size
  const subsetHash = sha8(Buffer.concat([fs.readFileSync(outWebp), fs.readFileSync(outJson)]))
  console.log(
    `[font-subset] ${includedChars.length}/${chars.length} chars packed into ${packed.width}x${packed.height}: ` +
    `webp ${(webpSize / 1024).toFixed(1)} KB, png ${(pngSize / 1024).toFixed(1)} KB, json ${(jsonSize / 1024).toFixed(1)} KB`,
  )
  return {subsetHash}
}

function generatePetalSheet() {
  ensureDir(GENERATED_WIKI)
  const particleDir = path.join(ASSETS_DIR, 'shadowsandpetals', 'textures', 'particle')
  const files = [
    ...Array.from({length: 12}, (_, i) => path.join(particleDir, `sakura_${i}.png`)),
    ...Array.from({length: 7}, (_, i) => path.join(particleDir, `maple_${i}.png`)),
    ...Array.from({length: 6}, (_, i) => path.join(particleDir, `ginkgo_${i}.png`)),
  ]
  for (const f of files) {
    if (!fs.existsSync(f)) throw new Error(`Missing petal texture: ${f}`)
  }

  const outPng = path.join(GENERATED_WIKI, 'petals-sheet.png')
  const outJson = path.join(GENERATED_WIKI, 'petals-sheet.json')

  const pyScript = `
import json, sys
from PIL import Image

payload = json.loads(sys.stdin.read())
files = payload["files"]
out_png = payload["outPng"]

imgs = [Image.open(f).convert("RGBA") for f in files]
total_w = sum(im.width for im in imgs)
max_h = max(im.height for im in imgs)
sheet = Image.new("RGBA", (total_w, max_h), (0, 0, 0, 0))
frames = []
x = 0
for im in imgs:
    sheet.paste(im, (x, 0))
    frames.append({"x": x, "y": 0, "w": im.width, "h": im.height})
    x += im.width

sheet.save(out_png, "PNG", optimize=True)
sys.stdout.write(json.dumps({"width": total_w, "height": max_h, "frames": frames}))
`

  const rawOut = execFileSync('python', ['-c', pyScript], {
    input: JSON.stringify({files, outPng}),
    encoding: 'utf8',
    maxBuffer: 5 * 1024 * 1024,
  })
  const packed = JSON.parse(rawOut)
  fs.writeFileSync(outJson, JSON.stringify(packed.frames, null, 2) + '\n', 'utf8')
  const pngSize = fs.statSync(outPng).size
  console.log(
    `[petals-sheet] ${packed.frames.length} frames packed into ${packed.width}x${packed.height}: ${pngSize} bytes`,
  )
}

function generateModelsBundle() {
  ensureDir(GENERATED_PUBLIC)
  ensureDir(GENERATED_MODELS)

  const jsonMap = {}
  const textMap = {}
  for (const full of walkFiles(ASSETS_DIR).sort()) {
    const rel = path.relative(PUBLIC_MC, full).replace(/\\/g, '/')
    if (rel.endsWith('.json') && (rel.includes('/models/') || rel.includes('/blockstates/'))) {
      jsonMap[rel] = JSON.parse(fs.readFileSync(full, 'utf8'))
    } else if (rel.endsWith('.obj') || rel.endsWith('.mtl')) {
      textMap[rel] = fs.readFileSync(full, 'utf8')
    }
  }

  const content = JSON.stringify({json: jsonMap, text: textMap})
  const hash = sha8(Buffer.from(content, 'utf8'))
  const fileName = `models-bundle-${hash}.json`
  const outFile = path.join(GENERATED_PUBLIC, fileName)

  for (const existing of fs.readdirSync(GENERATED_PUBLIC)) {
    if (existing.startsWith('models-bundle-') && existing.endsWith('.json') && existing !== fileName) {
      fs.unlinkSync(path.join(GENERATED_PUBLIC, existing))
    }
  }

  fs.writeFileSync(outFile, content, 'utf8')
  const manifestTs = `// Auto-generated by scripts/generate-assets.mjs — do not edit manually.\nexport const MODELS_BUNDLE_PATH = 'generated/${fileName}'\n`
  fs.writeFileSync(path.join(GENERATED_MODELS, 'bundleManifest.generated.ts'), manifestTs, 'utf8')

  const rawKB = Buffer.byteLength(content, 'utf8') / 1024
  console.log(
    `[models-bundle] ${Object.keys(jsonMap).length} json + ${Object.keys(textMap).length} obj/mtl -> ` +
    `${fileName} (${rawKB.toFixed(1)} KB uncompressed)`,
  )
  return {modelsBundle: `generated/${fileName}`, modelsHash: hash}
}

const {subsetHash} = generateFontSubset()
generatePetalSheet()
const {modelsBundle, modelsHash} = generateModelsBundle()
writeAssetsManifest({
  fontSubsetWebp: 'fonts/default/wiki-subset.webp',
  fontSubsetHash: subsetHash,
  modelsBundle,
  modelsHash,
})

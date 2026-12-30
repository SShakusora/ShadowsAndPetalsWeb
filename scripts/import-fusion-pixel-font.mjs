import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ROOT = process.cwd()
const FONTS_DIR = path.join(ROOT, 'public', 'mc', 'fonts', 'default')
const DIGITS_PATH = path.join(ROOT, 'src', 'minecraft', 'fonts', 'digits.json')
const LICENSES_DIR = path.join(ROOT, 'LICENSES')
const REPO_OFL_PATH = path.join(LICENSES_DIR, 'OFL-1.1-fusion-pixel-font.txt')
const FONT_OFL_PATH = path.join(FONTS_DIR, 'LICENSE-OFL.txt')

const FONTSOURCE_VERSION = '6.0.1'
const URL_12PX_TGZ = `https://registry.npmjs.org/@fontsource/fusion-pixel-12px-proportional-sc/-/fusion-pixel-12px-proportional-sc-${FONTSOURCE_VERSION}.tgz`
const URL_8PX_TGZ = `https://registry.npmjs.org/@fontsource/fusion-pixel-8px-monospaced-sc/-/fusion-pixel-8px-monospaced-sc-${FONTSOURCE_VERSION}.tgz`
const URL_OFL = 'https://raw.githubusercontent.com/TakWolf/fusion-pixel-font/master/LICENSE-OFL'

function collectRequiredCodepoints() {
  const cps = new Set()
  const addText = text => {
    for (const ch of text) {
      const cp = ch.codePointAt(0)
      if (cp !== undefined && cp !== 0x0a && cp !== 0x0d && cp !== 0x09) {
        cps.add(cp)
      }
    }
  }

  for (const rel of ['src/wiki/catalog.generated.json', 'src/minecraft/tooltip/examples.ts']) {
    const full = path.join(ROOT, rel)
    if (fs.existsSync(full)) addText(fs.readFileSync(full, 'utf8'))
  }
  return [...cps].sort((a, b) => a - b)
}

function downloadFile(url, destPath) {
  console.log(`[import-font] Downloading ${url}`)
  const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl'
  execFileSync(
    curlBin,
    ['-fSL', '--retry', '3', '--connect-timeout', '15', '--max-time', '90', '-A', 'ShadowsAndPetalsWeb-FontImporter', '-o', destPath, url],
    {stdio: ['ignore', 'inherit', 'inherit']},
  )
  const size = fs.statSync(destPath).size
  console.log(`[import-font] Saved ${path.basename(destPath)} (${(size / 1024).toFixed(1)} KB)`)
}

const PY_SCRIPT = `
import hashlib
import json
import os
import re
import sys
import tarfile
from collections import defaultdict
from PIL import Image, ImageFont

payload = json.loads(sys.stdin.read())
tgz_12 = payload["tgz12"]
tgz_8 = payload["tgz8"]
fonts_dir = payload["fontsDir"]
digits_path = payload["digitsPath"]
required_cps = set(payload["requiredCps"])
tmp_dir = payload["tmpDir"]
fallback_license_out = payload["fallbackLicenseOut"]

dir_12 = os.path.join(tmp_dir, "fp12")
dir_8 = os.path.join(tmp_dir, "fp8")
with tarfile.open(tgz_12, "r:gz") as tf:
    tf.extractall(dir_12, filter="data")
with tarfile.open(tgz_8, "r:gz") as tf:
    tf.extractall(dir_8, filter="data")

# Save bundled LICENSE as fallback if upstream GitHub download failed
pkg_lic = os.path.join(dir_12, "package", "LICENSE")
if os.path.isfile(pkg_lic) and fallback_license_out:
    with open(pkg_lic, "r", encoding="utf-8") as src, open(fallback_license_out, "w", encoding="utf-8") as dst:
        dst.write(src.read())

def parse_unicode_range(range_str):
    ranges = []
    for part in range_str.split(","):
        tok = part.strip()
        if not tok:
            continue
        m = re.match(r"^U\\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$", tok)
        if not m:
            continue
        start = int(m.group(1), 16)
        end = int(m.group(2), 16) if m.group(2) else start
        ranges.append((start, end))
    return ranges

def parse_font_faces(css_path):
    css = open(css_path, "r", encoding="utf-8").read()
    faces = []
    for block in re.findall(r"@font-face\\s*\\{([^}]+)\\}", css):
        src_m = re.search(r"url\\(\\./([^)]+\\.woff2)\\)", block)
        ur_m = re.search(r"unicode-range:\\s*([^;]+);", block)
        if not src_m or not ur_m:
            continue
        rel_woff2 = src_m.group(1).strip()
        woff2_path = os.path.join(os.path.dirname(css_path), rel_woff2.replace("/", os.sep))
        ranges = parse_unicode_range(ur_m.group(1))
        font = ImageFont.truetype(woff2_path, 12)
        is_latin = "-latin-" in rel_woff2
        faces.append({
            "file": rel_woff2,
            "ranges": ranges,
            "font": font,
            "is_latin": is_latin,
        })
    # Ensure latin subset is checked first for shared characters like U+0020 and U+00B7
    faces.sort(key=lambda item: (0 if item["is_latin"] else 1))
    return faces

def in_keep_range(cp):
    if cp < 0x20 or cp > 0xFFFF:
        return False
    return (
        (0x0020 <= cp <= 0x024F)
        or (0x2000 <= cp <= 0x21FF)
        or (0x2500 <= cp <= 0x26FF)
        or (0x3000 <= cp <= 0x30FF)
        or (0x4E00 <= cp <= 0x9FFF)
        or (0xFF00 <= cp <= 0xFFEF)
        or (cp in required_cps)
    )

def round_num(val):
    return round(val, 6)

faces = parse_font_faces(os.path.join(dir_12, "package", "index.css"))
print(f"[import-font] Loaded {len(faces)} 12px @font-face subsets: {[f['file'] for f in faces]}")

# Build codepoint -> font mapping (keep latin precedence)
cp_to_font = {}
for face in faces:
    for start, end in face["ranges"]:
        lo = max(0x20, start)
        hi = min(0xFFFF, end)
        if lo > hi:
            continue
        for cp in range(lo, hi + 1):
            if cp not in cp_to_font and in_keep_range(cp):
                cp_to_font[cp] = face["font"]

print(f"[import-font] Selected {len(cp_to_font)} BMP glyphs from Fusion Pixel 12px Proportional SC")

# Check required codepoints coverage (skip ASCII control chars)
missing_req = [cp for cp in sorted(required_cps) if 0x20 <= cp <= 0xFFFF and cp not in cp_to_font]
if missing_req:
    preview = ", ".join(f"U+{cp:04X} ({chr(cp)})" for cp in missing_req[:20])
    print(f"[import-font] ERROR missing required codepoints ({len(missing_req)}): {preview}")
    sys.exit(2)
else:
    print("[import-font] All required BMP codepoints covered by 12px font.")

ascent12, descent12 = faces[0]["font"].getmetrics()
em_top = ascent12 - 10
scale = 8.0 / 12.0
scale_r = round_num(scale)
print(f"[import-font] 12px metrics: ascent={ascent12}, descent={descent12}, em_top={em_top}, scale={scale_r}")

# Group by page
pages = defaultdict(list)
for cp in sorted(cp_to_font.keys()):
    page_name = format(cp >> 8, "x")
    pages[page_name].append((cp, cp_to_font[cp]))

# Wipe fonts_dir cleanly before writing new pages
os.makedirs(fonts_dir, exist_ok=True)
for entry in os.listdir(fonts_dir):
    full = os.path.join(fonts_dir, entry)
    if os.path.isfile(full):
        os.unlink(full)

atlas_w = 256
pad = 1
hasher = hashlib.sha256()
page_names = sorted(pages.keys(), key=lambda s: int(s, 16))
sample_chars = [" ", "A", "a", "0", "9", "i", "!", "×", "·", "枫", "织"]
sample_cps = {ord(c): c for c in sample_chars}
sample_metrics = {}

for page_name in page_names:
    items = pages[page_name]
    prepared = []
    cx = pad
    cy = pad
    row_h = 0

    for cp, font in items:
        ch = chr(cp)
        dwidth = float(font.getlength(ch))
        mask, (ox, oy) = font.getmask2(ch, mode="1")
        bbox = mask.getbbox()
        if bbox is None or mask.size[0] == 0 or mask.size[1] == 0:
            prepared.append((cp, dwidth, 0, 0, 0, 0, None, 0, 0, 0, 0))
            continue

        x0, y0, x1, y1 = bbox
        ink_w = x1 - x0
        ink_h = y1 - y0
        left_pad = max(0, ox + x0)
        pw = left_pad + ink_w
        ph = ink_h
        top_px = (oy + y0) - em_top
        if pw > atlas_w - 2 * pad:
            raise RuntimeError(f"Glyph U+{cp:04X} width {pw} exceeds atlas width {atlas_w}")
        if cx + pw + pad > atlas_w:
            cx = pad
            cy += row_h + pad
            row_h = 0
        dx, dy = cx, cy
        cx += pw + pad
        if ph > row_h:
            row_h = ph

        # Copy ink coordinates relative to cropped bbox
        pts = []
        raw_px = list(mask)
        mw = mask.size[0]
        for ry in range(y0, y1):
            row_off = ry * mw
            for rx in range(x0, x1):
                if raw_px[row_off + rx]:
                    pts.append((rx - x0, ry - y0))

        prepared.append((cp, dwidth, pw, ph, dx, dy, pts, left_pad, top_px, ox, oy))

    atlas_h = max(1, cy + row_h + pad)
    img = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    pixels = img.load()
    metrics = {}

    for cp, dwidth, pw, ph, dx, dy, pts, left_pad, top_px, ox, oy in prepared:
        adv = round_num(dwidth * scale)
        if pts is None:
            m = [0, 0, 0, 0, scale_r, adv, 0, scale_r, scale_r]
        else:
            for rx, ry in pts:
                pixels[dx + left_pad + rx, dy + ry] = (255, 255, 255, 255)
            m = [dx, dy, pw, ph, scale_r, adv, round_num(top_px * scale), scale_r, scale_r]
        metrics[str(cp)] = m
        if cp in sample_cps:
            sample_metrics[sample_cps[cp]] = {
                "cp": cp,
                "dwidth": dwidth,
                "ox": ox,
                "oy": oy,
                "top_px": top_px,
                "metrics": m,
            }

    png_path = os.path.join(fonts_dir, f"{page_name}.png")
    json_path = os.path.join(fonts_dir, f"{page_name}.json")
    img.save(png_path, "PNG", optimize=True)
    json_bytes = json.dumps(metrics, separators=(",", ":")).encode("utf-8")
    with open(json_path, "wb") as jf:
        jf.write(json_bytes)

    hasher.update(page_name.encode("utf-8"))
    with open(png_path, "rb") as pf:
        hasher.update(pf.read())
    hasher.update(json_bytes)

manifest = {
    "hash": hasher.hexdigest(),
    "pages": page_names,
}
manifest_path = os.path.join(fonts_dir, "manifest.json")
with open(manifest_path, "w", encoding="utf-8") as mf:
    json.dump(manifest, mf, separators=(",", ":"))
    mf.write("\\n")

print(f"[import-font] Wrote {len(page_names)} font pages to {fonts_dir} (hash={manifest['hash'][:12]}...)")
print("[import-font] Sample 12px->8px metrics:")
for ch in sample_chars:
    if ch in sample_metrics:
        s = sample_metrics[ch]
        print(f"  {repr(ch)} (U+{s['cp']:04X}): dwidth={s['dwidth']}, ox={s['ox']}, oy={s['oy']}, top_px={s['top_px']}, metrics={s['metrics']}")

# Extract digits 0..9 from 8px monospaced latin font
f8_path = os.path.join(dir_8, "package", "files", "fusion-pixel-8px-monospaced-sc-latin-400-normal.woff2")
f8 = ImageFont.truetype(f8_path, 8)
ascent8, descent8 = f8.getmetrics()
print(f"[import-font] 8px metrics: ascent={ascent8}, descent={descent8}")

digits_out = {"height": 8, "ascent": 7, "glyphs": {}}
for ch in "0123456789":
    dwidth = int(round(f8.getlength(ch)))
    mask, (ox, oy) = f8.getmask2(ch, mode="1")
    mw, mh = mask.size
    raw_px = list(mask)
    pts = []
    for ry in range(mh):
        row_off = ry * mw
        for rx in range(mw):
            if raw_px[row_off + rx]:
                x = max(0, ox) + rx
                y = oy + ry
                pts.append([x, y])
    max_x = max(p[0] for p in pts)
    min_y = min(p[1] for p in pts)
    max_y = max(p[1] for p in pts)
    advance = max(dwidth, max_x + 2)
    digits_out["glyphs"][ch] = {"advance": advance, "pixels": pts}
    print(f"  digit {ch}: dwidth={dwidth}, advance={advance}, x=0..{max_x}, y={min_y}..{max_y}, pixels={len(pts)}")

os.makedirs(os.path.dirname(digits_path), exist_ok=True)
with open(digits_path, "w", encoding="utf-8") as df:
    json.dump(digits_out, df, indent=2)
    df.write("\\n")
print(f"[import-font] Wrote digits.json to {digits_path}")
`

function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fusion-pixel-font-'))
  try {
    const tgz12 = path.join(tmpDir, 'fp12.tgz')
    const tgz8 = path.join(tmpDir, 'fp8.tgz')
    const oflPath = path.join(tmpDir, 'LICENSE-OFL')
    const fallbackOflPath = path.join(tmpDir, 'LICENSE-PKG')

    downloadFile(URL_12PX_TGZ, tgz12)
    downloadFile(URL_8PX_TGZ, tgz8)

    let hasUpstreamOfl = false
    try {
      downloadFile(URL_OFL, oflPath)
      hasUpstreamOfl = fs.existsSync(oflPath) && fs.statSync(oflPath).size > 1000
    } catch (err) {
      console.warn(`[import-font] Upstream LICENSE-OFL download failed, falling back to npm package LICENSE: ${err.message}`)
    }

    const requiredCps = collectRequiredCodepoints()
    execFileSync('python', ['-c', PY_SCRIPT], {
      input: JSON.stringify({
        tgz12,
        tgz8,
        fontsDir: FONTS_DIR,
        digitsPath: DIGITS_PATH,
        requiredCps,
        tmpDir,
        fallbackLicenseOut: fallbackOflPath,
      }),
      stdio: ['pipe', 'inherit', 'inherit'],
      maxBuffer: 20 * 1024 * 1024,
    })

    const licenseSrc = hasUpstreamOfl ? oflPath : fallbackOflPath
    if (!fs.existsSync(licenseSrc)) {
      throw new Error('Could not obtain SIL OFL 1.1 license text for Fusion Pixel Font.')
    }
    const oflContent = fs.readFileSync(licenseSrc, 'utf8')
    fs.mkdirSync(LICENSES_DIR, {recursive: true})
    fs.writeFileSync(REPO_OFL_PATH, oflContent, 'utf8')
    fs.writeFileSync(FONT_OFL_PATH, oflContent, 'utf8')
    console.log(`[import-font] Wrote OFL 1.1 license to ${REPO_OFL_PATH} and ${FONT_OFL_PATH}`)
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true})
  }
}

main()

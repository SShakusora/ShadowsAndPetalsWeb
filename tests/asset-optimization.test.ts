import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {test} from 'node:test'
import {MODELS_BUNDLE_PATH} from '../src/minecraft/models/bundleManifest.generated.ts'
import {ICON_ATLAS} from '../src/minecraft/rendering/iconAtlas.generated.ts'
import {WIKI_ENTRIES, WIKI_SECTIONS} from '../src/wiki/catalog.ts'
import petalFrames from '../src/wiki/generated/petals-sheet.json' with {type: 'json'}

const PUBLIC_MC = path.resolve(process.cwd(), 'public', 'mc')

test('pre-rendered icon atlas covers all 428 catalog entries (424 unique IDs) with non-empty image assets', () => {
    assert.equal(ICON_ATLAS.cols, 21)
    assert.equal(ICON_ATLAS.rows, 21)
    assert.equal(ICON_ATLAS.cellSize, 64)
    assert.equal(ICON_ATLAS.width, 1344)
    assert.equal(ICON_ATLAS.height, 1344)

    const uniqueIds = new Set(WIKI_ENTRIES.map(entry => entry.id))
    assert.equal(uniqueIds.size, 424)
    const seenIndices = new Set<number>()
    for (const id of uniqueIds) {
        const idx = ICON_ATLAS.entries[id]
        assert.equal(typeof idx, 'number', `Missing icon atlas index for ${id}`)
        assert.ok(idx! >= 0 && idx! < ICON_ATLAS.cols * ICON_ATLAS.rows)
        assert.ok(!seenIndices.has(idx!), `Duplicate icon atlas index ${idx} for ${id}`)
        seenIndices.add(idx!)
    }
    for (const entry of WIKI_ENTRIES) {
        assert.equal(typeof ICON_ATLAS.entries[entry.id], 'number', `Missing icon atlas index for ${entry.key}`)
    }

    for (const rel of [ICON_ATLAS.webp, ICON_ATLAS.png]) {
        const full = path.join(PUBLIC_MC, rel)
        assert.ok(fs.existsSync(full), `Missing icon atlas file: ${full}`)
        assert.ok(fs.statSync(full).size > 10_000, `Icon atlas file unexpectedly small: ${full}`)
    }
})

test('font subset covers section titles and catalog tooltips', () => {
    const fontsDir = path.join(PUBLIC_MC, 'fonts', 'default')
    const manifest = JSON.parse(fs.readFileSync(path.join(fontsDir, 'manifest.json'), 'utf8')) as {
        hash: string
        pages: string[]
        subset?: { name: string; format?: string; chars: string }
    }
    assert.ok(manifest.subset, 'Expected subset metadata in fonts/default/manifest.json')
    const subsetSet = new Set(manifest.subset.chars)

    for (const section of WIKI_SECTIONS) {
        for (const ch of section.title) {
            assert.ok(subsetSet.has(ch), `Missing section title char "${ch}" in font subset`)
        }
    }
    const rawCatalog = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'src', 'wiki', 'catalog.generated.json'), 'utf8'),
    ) as { id: string; name: string; tooltip: { sectionLabel: string; lore: string; detail: string; extra?: string } }[]
    for (const entry of rawCatalog) {
        for (const text of [entry.name, entry.tooltip.sectionLabel, entry.tooltip.lore, entry.tooltip.detail, entry.tooltip.extra ?? '']) {
            for (const ch of text) {
                if (ch === '\n' || ch === '\r') continue
                assert.ok(subsetSet.has(ch), `Missing tooltip char "${ch}" (${entry.id}) in font subset`)
            }
        }
    }
    for (const entry of WIKI_ENTRIES) {
        for (const el of entry.item.tooltip?.elements ?? []) {
            if (el.kind !== 'text') continue
            for (const run of el.runs) {
                for (const ch of run.text) {
                    if (ch === '\n' || ch === '\r') continue
                    assert.ok(subsetSet.has(ch), `Missing rendered tooltip char "${ch}" (${entry.key}) in font subset`)
                }
            }
        }
    }

    for (const ext of ['json', 'webp', 'png']) {
        const full = path.join(fontsDir, `${manifest.subset.name}.${ext}`)
        assert.ok(fs.existsSync(full), `Missing font subset file: ${full}`)
        assert.ok(fs.statSync(full).size > 0, `Font subset file empty: ${full}`)
    }
})

test('models bundle includes representative blockstates, models, and OBJ/MTL files', () => {
    const bundlePath = path.join(PUBLIC_MC, MODELS_BUNDLE_PATH)
    assert.ok(fs.existsSync(bundlePath), `Missing models bundle: ${bundlePath}`)
    const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8')) as {
        json: Record<string, unknown>
        text: Record<string, string>
    }
    assert.ok('assets/shadowsandpetals/blockstates/red_roof_tile_stairs.json' in bundle.json)
    assert.ok('assets/shadowsandpetals/models/item/vanity/oak.json' in bundle.json)
    assert.ok('assets/shadowsandpetals/models/block/curtain/item_display.json' in bundle.json)
    assert.ok('assets/shadowsandpetals/blockstates/irori.json' in bundle.json)
    assert.ok(Object.keys(bundle.text).some(k => k.endsWith('.obj')))
    assert.ok(Object.keys(bundle.text).some(k => k.endsWith('.mtl')))
})

test('petal sprite sheet packs all 25 frames cleanly', () => {
    assert.equal(petalFrames.length, 25)
    for (const frame of petalFrames) {
        assert.ok(frame.x >= 0 && frame.y >= 0 && frame.w > 0 && frame.h > 0)
    }
    const sheetPath = path.resolve(process.cwd(), 'src', 'wiki', 'generated', 'petals-sheet.png')
    assert.ok(fs.existsSync(sheetPath), `Missing petal sprite sheet: ${sheetPath}`)
    assert.ok(fs.statSync(sheetPath).size > 0)
})

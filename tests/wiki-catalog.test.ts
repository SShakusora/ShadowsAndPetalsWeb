import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {test} from 'node:test'
import {matchesCondition} from '../src/minecraft/models/blockstates.ts'
import {parseMtl} from '../src/minecraft/models/obj.ts'
import {WIND_CHIME_COLORS} from '../src/minecraft/models/windChime.ts'
import {
    buildBlockStates,
    filterEntries,
    findDefaultStateIndex,
    groupEntriesBySection,
    MOD_ASSETS,
    pickRandomPlank,
    WIKI_ENTRIES,
    WIKI_SECTIONS,
} from '../src/wiki/catalog.ts'

const ASSETS_ROOT = path.resolve(process.cwd(), 'public/mc')

function resourceToPath(id: string, kind: 'models' | 'blockstates' | 'textures', ext: string): string {
    const normalized = id.includes(':') ? id : `minecraft:${id}`
    const [ns, rel] = normalized.split(':')
    return path.join(ASSETS_ROOT, 'assets', ns!, kind, `${rel}.${ext}`)
}

function objResourceToPath(id: string): string {
    const normalized = id.includes(':') ? id : `minecraft:${id}`
    const [ns, rel] = normalized.split(':')
    return path.join(ASSETS_ROOT, 'assets', ns!, rel!)
}

function resolveModelChain(modelId: string, seen = new Set<string>()): {
    id: string
    loader?: string
    model?: string
    size?: 'curtain' | 'long_curtain' | 'large_curtain'
    color?: string
    item?: boolean
    builtinEntity: boolean
    textures: Record<string, string>
    elements: { faces?: Record<string, { texture?: string }> }[]
} {
    const normalized = modelId.includes(':') ? modelId : `minecraft:${modelId}`
    if (normalized === 'minecraft:builtin/generated') {
        return {id: normalized, builtinEntity: false, textures: {}, elements: []}
    }
    if (normalized === 'minecraft:builtin/entity') {
        return {id: normalized, builtinEntity: true, textures: {}, elements: []}
    }
    assert.ok(!normalized.startsWith('minecraft:builtin/'), `Unsupported builtin model: ${normalized}`)
    assert.ok(!seen.has(normalized), `Model parent loop: ${[...seen, normalized].join(' -> ')}`)
    seen.add(normalized)

    const file = resourceToPath(normalized, 'models', 'json')
    assert.ok(fs.existsSync(file), `Missing model JSON: ${normalized} (${file})`)
    const json = JSON.parse(fs.readFileSync(file, 'utf8')) as {
        loader?: string
        model?: string
        size?: 'curtain' | 'long_curtain' | 'large_curtain'
        color?: string
        item?: boolean
        parent?: string
        textures?: Record<string, string>
        elements?: { faces?: Record<string, { texture?: string }> }[]
    }
    assert.ok(
        !json.loader || json.loader === 'neoforge:obj' || json.loader === 'shadowsandpetals:curtain',
        `Unexpected custom loader ${json.loader} in ${normalized}`,
    )

    const parent = json.parent ? resolveModelChain(json.parent, seen) : undefined
    return {
        id: normalized,
        loader: json.loader ?? parent?.loader,
        model: json.model ?? parent?.model,
        size: json.size ?? parent?.size,
        color: json.color ?? parent?.color,
        item: json.item ?? parent?.item,
        builtinEntity: parent?.builtinEntity ?? false,
        textures: {...parent?.textures, ...(json.textures ?? {})},
        elements: json.elements?.length ? json.elements : parent?.elements ?? [],
    }
}

function checkModelClosure(modelId: string, ownerBlockId?: string): void {
    const resolved = resolveModelChain(modelId)
    const resolveTex = (ref: string): string => {
        let current = ref
        const visited = new Set<string>()
        while (current.startsWith('#')) {
            assert.ok(!visited.has(current), `Texture loop ${current} in ${resolved.id}`)
            visited.add(current)
            const next = resolved.textures[current.slice(1)]
            assert.ok(next, `Missing texture alias ${current} in ${resolved.id}`)
            current = next
        }
        return current
    }

    if (resolved.builtinEntity) {
        assert.ok(ownerBlockId, `builtin/entity item ${resolved.id} must have a blockstate fallback`)
        const bsFile = resourceToPath(ownerBlockId, 'blockstates', 'json')
        assert.ok(fs.existsSync(bsFile), `Missing blockstate fallback for builtin/entity: ${ownerBlockId}`)
        return
    }

    if (resolved.loader === 'shadowsandpetals:curtain') {
        assert.ok(
            resolved.size === 'curtain' || resolved.size === 'long_curtain' || resolved.size === 'large_curtain',
            `Curtain model ${resolved.id} missing/invalid size: ${resolved.size}`,
        )
        assert.ok(resolved.color, `Curtain model ${resolved.id} missing color`)
        const colorTex = resourceToPath(`shadowsandpetals:block/curtain/${resolved.color}`, 'textures', 'png')
        const decoTex = resourceToPath('shadowsandpetals:block/curtain/curtain_deco', 'textures', 'png')
        assert.ok(fs.existsSync(colorTex), `Missing curtain color texture: ${colorTex}`)
        assert.ok(fs.existsSync(decoTex), `Missing curtain deco texture: ${decoTex}`)
        const sourceModels = resolved.item
            ? (resolved.size === 'curtain'
                ? ['shadowsandpetals:block/long_curtain/right/upper']
                : resolved.size === 'long_curtain'
                    ? ['shadowsandpetals:block/long_curtain/item']
                    : ['shadowsandpetals:block/large_curtain/right/model'])
            : (resolved.size === 'curtain'
                ? ['shadowsandpetals:block/long_curtain/right/upper', 'shadowsandpetals:block/long_curtain/left/upper']
                : resolved.size === 'long_curtain'
                    ? [
                        'shadowsandpetals:block/long_curtain/right/upper',
                        'shadowsandpetals:block/long_curtain/left/upper',
                        'shadowsandpetals:block/long_curtain/right/lower',
                        'shadowsandpetals:block/long_curtain/left/lower',
                    ]
                    : ['shadowsandpetals:block/large_curtain/right/model', 'shadowsandpetals:block/large_curtain/left/model'])
        for (const src of sourceModels) {
            checkModelClosure(src)
        }
        return
    }

    if (resolved.loader === 'neoforge:obj') {
        assert.ok(resolved.model, `OBJ model ${resolved.id} missing model field`)
        const objFile = objResourceToPath(resolved.model)
        assert.ok(fs.existsSync(objFile), `Missing OBJ file ${resolved.model} (${objFile})`)
        const objText = fs.readFileSync(objFile, 'utf8')
        const objDir = path.dirname(objFile)
        for (const rawLine of objText.split(/\r?\n/)) {
            const line = rawLine.trim()
            if (line.toLowerCase().startsWith('mtllib ')) {
                const mtlFile = path.join(objDir, line.slice(7).trim())
                assert.ok(fs.existsSync(mtlFile), `Missing MTL file ${mtlFile} referenced by ${resolved.model}`)
                const mats = parseMtl(fs.readFileSync(mtlFile, 'utf8'))
                for (const mat of mats.values()) {
                    if (!mat.mapKd) continue
                    const texId = resolveTex(mat.mapKd)
                    const texFile = resourceToPath(texId, 'textures', 'png')
                    assert.ok(fs.existsSync(texFile), `Missing OBJ texture ${texId} (${texFile}) in ${resolved.id}`)
                }
            }
        }
        return
    }

    for (const element of resolved.elements) {
        for (const face of Object.values(element.faces ?? {})) {
            if (face?.texture) {
                const texId = resolveTex(face.texture)
                const texFile = resourceToPath(texId, 'textures', 'png')
                assert.ok(fs.existsSync(texFile), `Missing face texture ${texId} (${texFile}) referenced by ${resolved.id}`)
            }
        }
    }

    for (let i = 0; i < 5; i++) {
        const key = `layer${i}`
        if (resolved.textures[key]) {
            const texId = resolveTex(`#${key}`)
            const texFile = resourceToPath(texId, 'textures', 'png')
            assert.ok(fs.existsSync(texFile), `Missing layer texture ${texId} (${texFile}) referenced by ${resolved.id}`)
        }
    }
}

function stateMatchesBlockstate(
    state: {
        variants?: Record<string, unknown>
        multipart?: { when?: Record<string, unknown> }[]
    },
    props: Record<string, string>,
): boolean {
    if (state.variants) {
        return Object.keys(state.variants).some(key => !key || key.split(',').every(part => {
            const [name = '', value = ''] = part.split('=')
            return value.split('|').includes(props[name] ?? '')
        }))
    }
    if (state.multipart) {
        return state.multipart.some(part => !part.when || matchesCondition(part.when, props))
    }
    return false
}

test('sections are ordered 0..4 and contain all 428 unique mod entries', () => {
    assert.deepEqual(
        WIKI_SECTIONS.map(section => section.id),
        ['nature', 'architecture', 'furnishing', 'tradition', 'cuisine'],
    )
    assert.deepEqual(
        WIKI_SECTIONS.map(section => section.priority),
        [0, 1, 2, 3, 4],
    )

    assert.equal(WIKI_ENTRIES.length, 428)

    const sectionCounts: Record<string, number> = {}
    const sectionIds = new Set(WIKI_SECTIONS.map(section => section.id))
    const entryKeys = new Set<string>()
    const entryIds = new Set<string>()
    for (const entry of WIKI_ENTRIES) {
        assert.ok(sectionIds.has(entry.section), `Invalid section for ${entry.id}`)
        assert.ok(!entryKeys.has(entry.key), `Duplicate entry key: ${entry.key}`)
        entryKeys.add(entry.key)
        entryIds.add(entry.id)
        sectionCounts[entry.section] = (sectionCounts[entry.section] ?? 0) + 1
    }

    assert.equal(entryIds.size, 424)
    assert.deepEqual(sectionCounts, {
        nature: 72,
        architecture: 216,
        furnishing: 106,
        tradition: 13,
        cuisine: 21,
    })

    const rockeries = WIKI_ENTRIES.filter(entry => entry.id === 'shadowsandpetals:rockery')
    assert.deepEqual(
        rockeries.map(e => e.defaultProperties?.size),
        ['1_1_1', '1_1_2', '1_2_1', '1_2_2', '1_3_1'],
    )
    for (const rockery of rockeries) {
        const dec = rockery.item.decorators?.find(d => d.type === 'rockery-size')
        assert.ok(dec, `Missing rockery-size decorator on ${rockery.key}`)
        assert.equal(`${dec.width}_${dec.height}_${dec.depth}`, rockery.defaultProperties?.size)
        const sizeEl = rockery.item.tooltip?.elements[1]
        assert.ok(sizeEl?.kind === 'text', `Expected size tooltip element on ${rockery.key}`)
        assert.equal(sizeEl.runs.map(r => r.text).join(''), `尺寸：${dec.width}×${dec.height}×${dec.depth}`)
        assert.equal(sizeEl.runs[1]?.text, String(dec.width))
        assert.equal(sizeEl.runs[1]?.style.color, '#ff5555')
        assert.equal(sizeEl.runs[3]?.text, String(dec.height))
        assert.equal(sizeEl.runs[3]?.style.color, '#55ff55')
        assert.equal(sizeEl.runs[5]?.text, String(dec.depth))
        assert.equal(sizeEl.runs[5]?.style.color, '#5555ff')
    }

    const windChime = WIKI_ENTRIES.find(entry => entry.id === 'shadowsandpetals:wind_chime')
    assert.ok(windChime, 'Expected shadowsandpetals:wind_chime entry')
    const wcLines = (windChime.item.tooltip?.elements ?? [])
        .filter(el => el.kind === 'text')
        .map(el => el.runs.map(r => r.text).join(''))
    assert.ok(wcLines.includes('悬绳：粉红色'), `Expected ribbon color line, got ${wcLines.join(' | ')}`)
    assert.ok(wcLines.includes('短册：粉红色'), `Expected vane color line, got ${wcLines.join(' | ')}`)

    const featured = WIKI_ENTRIES.filter(entry => entry.featured)
    assert.equal(featured.length, 5)
})

test('filterEntries matches Chinese name, English name, ID, tags and section', () => {
    assert.equal(filterEntries(WIKI_ENTRIES, '', 'all').length, WIKI_ENTRIES.length)
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, '红瓦', 'all').map(e => e.id),
        ['shadowsandpetals:red_roof_tile_stairs'],
    )
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, 'Rice Ball', 'all').map(e => e.id),
        ['shadowsandpetals:rice_ball'],
    )
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, 'shadowsandpetals:bonsai', 'all').map(e => e.id),
        ['shadowsandpetals:bonsai'],
    )
    assert.ok(filterEntries(WIKI_ENTRIES, '栗子', 'nature').length === 7)
    assert.equal(filterEntries(WIKI_ENTRIES, '窗帘', 'furnishing').length, 48)
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, '铜茶壶', 'cuisine').map(e => e.id),
        ['shadowsandpetals:copper_teapot'],
    )
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, '木桶', 'cuisine').map(e => e.id),
        ['shadowsandpetals:wooden_barrel'],
    )
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, '日式围炉', 'furnishing').map(e => e.id),
        ['shadowsandpetals:irori'],
    )
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, '耙子', 'tradition').map(e => e.id),
        ['shadowsandpetals:harrow'],
    )
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, '砂纹', 'tradition').map(e => e.id),
        ['shadowsandpetals:harrow', 'shadowsandpetals:samon'],
    )
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, 'Samon', 'tradition').map(e => e.id),
        ['shadowsandpetals:samon'],
    )
    assert.equal(filterEntries(WIKI_ENTRIES, 'Rockery', 'tradition').length, 5)
    assert.ok(filterEntries(WIKI_ENTRIES, '石山', 'tradition').filter(e => e.id === 'shadowsandpetals:rockery').length === 5)
    assert.deepEqual(
        filterEntries(WIKI_ENTRIES, '1×2×2', 'tradition').map(e => e.key),
        ['shadowsandpetals:rockery@1_2_2'],
    )
    assert.equal(filterEntries(WIKI_ENTRIES, '铝', 'cuisine').length, 0)
    assert.ok(filterEntries(WIKI_ENTRIES, '铝', 'nature').length >= 2)
})

test('groupEntriesBySection preserves priority order and omits empty sections', () => {
    const onlyCuisine = filterEntries(WIKI_ENTRIES, '', 'cuisine')
    const grouped = groupEntriesBySection(onlyCuisine, WIKI_SECTIONS)
    assert.equal(grouped.length, 1)
    assert.equal(grouped[0]?.section.id, 'cuisine')

    const allGrouped = groupEntriesBySection(WIKI_ENTRIES, [...WIKI_SECTIONS].reverse())
    assert.deepEqual(
        allGrouped.map(g => g.section.id),
        ['nature', 'architecture', 'furnishing', 'tradition', 'cuisine'],
    )
})

test('every catalog entry model, parent, blockstate, OBJ/MTL and texture exists in public/mc', () => {
    for (const entry of WIKI_ENTRIES) {
        const [ns, rel] = entry.id.split(':')
        checkModelClosure(`${ns}:item/${rel}`, entry.kind === 'block' ? entry.id : undefined)
        if (entry.kind === 'block') {
            const stateFile = resourceToPath(entry.id, 'blockstates', 'json')
            assert.ok(fs.existsSync(stateFile), `Missing blockstate JSON: ${entry.id} (${stateFile})`)
            const state = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as {
                variants?: Record<string, { model: string } | { model: string }[]>
                multipart?: { when?: Record<string, unknown>; apply: { model: string } | { model: string }[] }[]
            }
            const models = new Set<string>()
            for (const variant of Object.values(state.variants ?? {})) {
                const list = Array.isArray(variant) ? variant : [variant]
                for (const item of list) models.add(item.model)
            }
            for (const part of state.multipart ?? []) {
                const list = Array.isArray(part.apply) ? part.apply : [part.apply]
                for (const item of list) models.add(item.model)
            }
            assert.ok(models.size > 0, `No variant/multipart models in blockstate ${entry.id}`)
            for (const modelId of models) checkModelClosure(modelId)

            if (entry.id === 'shadowsandpetals:rockery' && entry.defaultProperties?.size) {
                checkModelClosure(`shadowsandpetals:block/rockery/${entry.defaultProperties.size}`)
            }
            if (entry.id === 'shadowsandpetals:wind_chime') {
                checkModelClosure('shadowsandpetals:item/wind_chime/body')
                for (const color of WIND_CHIME_COLORS) {
                    checkModelClosure(`shadowsandpetals:block/wind_chime/body_${color.id}`)
                    checkModelClosure(`shadowsandpetals:block/wind_chime/main_ribbon_${color.id}`)
                    checkModelClosure(`shadowsandpetals:block/wind_chime/vane_${color.id}`)
                }
            }

            assert.ok(
                stateMatchesBlockstate(state, entry.defaultProperties ?? {}),
                `defaultProperties ${JSON.stringify(entry.defaultProperties)} did not match blockstate for ${entry.id}`,
            )
        }
    }

    // Check UI and all 25 particle assets copied for homepage
    assert.ok(fs.existsSync(path.join(ASSETS_ROOT, 'assets/shadowsandpetals/textures/gui/logo.png')))
    assert.ok(fs.existsSync(path.join(ASSETS_ROOT, 'assets/shadowsandpetals/textures/gui/creative_tab_sections/nature.png')))
    assert.ok(fs.existsSync(path.join(ASSETS_ROOT, MOD_ASSETS.rockerySizeDigits.replace(/^\/mc\//, ''))))
    assert.equal(MOD_ASSETS.petals.length, 25)
    for (const petalUrl of MOD_ASSETS.petals) {
        const file = path.join(ASSETS_ROOT, petalUrl.replace(/^\/mc\//, ''))
        assert.ok(fs.existsSync(file), `Missing petal texture: ${petalUrl} (${file})`)
    }
})

test('MOD_ASSETS.planks contains all three tree species and pickRandomPlank selects uniformly', () => {
    assert.deepEqual(
        MOD_ASSETS.planks.map(p => p.id),
        ['maple', 'ginkgo', 'sakura'],
    )
    assert.equal(pickRandomPlank(() => 0).id, 'maple')
    assert.equal(pickRandomPlank(() => 0.5).id, 'ginkgo')
    assert.equal(pickRandomPlank(() => 0.99).id, 'sakura')
    assert.equal(pickRandomPlank(() => 1).id, 'sakura')
    assert.equal(pickRandomPlank(() => -0.5).id, 'maple')

    for (const plank of MOD_ASSETS.planks) {
        const file = path.join(ASSETS_ROOT, plank.src.replace(/^\/mc\//, ''))
        assert.ok(fs.existsSync(file), `Missing plank texture: ${plank.id} (${file})`)
    }
})

test('buildBlockStates produces valid non-directional variants matching blockstates JSON across all blocks', () => {
    const forbidden = new Set(['facing', 'axis', 'rotation', 'waterlogged', 'persistent'])
    const expectedCounts: Record<string, number> = {
        'shadowsandpetals:red_roof_tile_stairs': 6,
        'shadowsandpetals:bench': 4,
        'shadowsandpetals:tatami': 2,
        'shadowsandpetals:aluminum_ingot_pile': 2,
        'shadowsandpetals:white_plaster': 2,
        'shadowsandpetals:white_curtain': 4,
        'shadowsandpetals:red_large_curtain': 4,
        'shadowsandpetals:samon': 2,
    }

    for (const entry of WIKI_ENTRIES) {
        for (const option of entry.propertyOptions ?? []) {
            assert.ok(!forbidden.has(option.key), `Unexpected directional/boilerplate property ${option.key} on ${entry.id}`)
        }
        const states = buildBlockStates(entry)
        if (expectedCounts[entry.id] !== undefined) {
            assert.equal(states.length, expectedCounts[entry.id], `Unexpected state count for ${entry.id}`)
        }
        if (states.length > 0) {
            const defaultIdx = findDefaultStateIndex(entry, states)
            assert.ok(defaultIdx >= 0 && defaultIdx < states.length)

            const stateFile = resourceToPath(entry.id, 'blockstates', 'json')
            const stateJson = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as {
                variants?: Record<string, unknown>
                multipart?: { when?: Record<string, unknown> }[]
            }
            for (const state of states) {
                assert.ok(
                    stateMatchesBlockstate(stateJson, state.properties),
                    `Generated state ${JSON.stringify(state.properties)} did not match ${entry.id}`,
                )
            }
        }
    }
})

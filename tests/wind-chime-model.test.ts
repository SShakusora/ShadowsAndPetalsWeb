import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {test} from 'node:test'
import {ModelResources} from '../src/minecraft/models/resources.ts'
import {
    bakeWindChimeBlockParts,
    bakeWindChimeItem,
    computeWindChimeVaneAnchor,
    sampleWindChimePose,
    WIND_CHIME_COLORS,
    WIND_CHIME_VANE_DROP,
} from '../src/minecraft/models/windChime.ts'

const ASSETS_ROOT = path.resolve(process.cwd(), 'public/mc')

const fsResources = new ModelResources(
    '/mc/',
    async rel => JSON.parse(fs.readFileSync(path.join(ASSETS_ROOT, rel), 'utf8')),
    async rel => fs.readFileSync(path.join(ASSETS_ROOT, rel), 'utf8'),
)

function assertValidQuads(quads: Awaited<ReturnType<typeof bakeWindChimeItem>>['quads'], expectedTextures: string[]) {
    assert.ok(quads.length > 0, 'Expected non-empty quads')
    const seen = new Set<string>()
    for (const q of quads) {
        assert.equal(q.positions.length, 4)
        assert.equal(q.uv.length, 4)
        for (const [x, y, z] of q.positions) {
            assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))
        }
        for (const [u, v] of q.uv) {
            assert.ok(Number.isFinite(u) && Number.isFinite(v))
        }
        const [ns, rel] = q.texture.split(':')
        const texFile = path.join(ASSETS_ROOT, 'assets', ns!, 'textures', `${rel}.png`)
        assert.ok(fs.existsSync(texFile), `Missing texture file: ${texFile}`)
        seen.add(q.texture)
    }
    for (const expected of expectedTextures) {
        assert.ok(seen.has(expected), `Expected texture ${expected}, saw ${[...seen].join(', ')}`)
    }
}

test('WIND_CHIME_COLORS lists all 16 Minecraft dye colors', () => {
    assert.equal(WIND_CHIME_COLORS.length, 16)
    assert.equal(new Set(WIND_CHIME_COLORS.map(c => c.id)).size, 16)
})

test('bakeWindChimeItem assembles bell, ribbon, and vane with cutout renderType', async () => {
    const defaultItem = await bakeWindChimeItem(fsResources)
    assert.equal(defaultItem.renderType, 'cutout')
    assertValidQuads(defaultItem.quads, [
        'shadowsandpetals:block/wind_chime/bell_bowl',
        'shadowsandpetals:block/wind_chime/ribbon/pink',
        'shadowsandpetals:block/wind_chime/vane/pink',
    ])

    const customItem = await bakeWindChimeItem(fsResources, {ribbon: 'cyan', vane: 'yellow'})
    assert.equal(customItem.renderType, 'cutout')
    assertValidQuads(customItem.quads, [
        'shadowsandpetals:block/wind_chime/bell_bowl',
        'shadowsandpetals:block/wind_chime/ribbon/cyan',
        'shadowsandpetals:block/wind_chime/vane/yellow',
    ])
})

test('bakeWindChimeBlockParts separates bell body from hanging ribbon and vane', async () => {
    const parts = await bakeWindChimeBlockParts(fsResources, {ribbon: 'red', vane: 'light_blue'})
    assert.equal(parts.hangingModel.render_type, 'cutout')
    assertValidQuads(parts.bodyQuads, [
        'shadowsandpetals:block/wind_chime/bell_bowl',
        'shadowsandpetals:block/wind_chime/ribbon/red',
    ])
    assertValidQuads(parts.hangingQuads, [
        'shadowsandpetals:block/wind_chime/ribbon/red',
        'shadowsandpetals:block/wind_chime/vane/light_blue',
    ])
})

test('computeWindChimeVaneAnchor matches rest offset and preserves drop distance', () => {
    assert.deepEqual(computeWindChimeVaneAnchor(0, 0), [0, 0.5 - WIND_CHIME_VANE_DROP, 0])
    const [x, y, z] = computeWindChimeVaneAnchor(15, -20)
    const dist = Math.hypot(x, y - 0.5, z)
    assert.ok(Math.abs(dist - WIND_CHIME_VANE_DROP) < 1e-6, `Expected distance ${WIND_CHIME_VANE_DROP}, got ${dist}`)
    assert.ok(x < 0 && z < 0 && y < 0.5)
})

test('sampleWindChimePose returns zero rest pose and bounded smooth breeze motion', () => {
    assert.deepEqual(sampleWindChimePose(0), {
        bodyX: 0, bodyZ: 0, bodyTwist: 0, vaneX: 0, vaneZ: 0, vaneTwist: 0,
    })
    const p = sampleWindChimePose(1.25)
    assert.ok(Math.abs(p.bodyX) <= 8 && Math.abs(p.bodyZ) <= 8)
    assert.ok(Math.abs(p.vaneX) <= 16 && Math.abs(p.vaneZ) <= 16)
    assert.ok(Math.abs(p.bodyTwist) <= 6 && Math.abs(p.vaneTwist) <= 18)
    assert.ok(Object.values(p).some(v => Math.abs(v) > 0.1))
})

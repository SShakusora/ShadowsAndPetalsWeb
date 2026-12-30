import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {test} from 'node:test'
import {bakeObjModel, parseMtl} from '../src/minecraft/models/obj.ts'
import {ModelResources} from '../src/minecraft/models/resources.ts'

const ASSETS_ROOT = path.resolve(process.cwd(), 'public/mc')

const fsResources = new ModelResources(
    '/mc/',
    async rel => JSON.parse(fs.readFileSync(path.join(ASSETS_ROOT, rel), 'utf8')),
    async rel => fs.readFileSync(path.join(ASSETS_ROOT, rel), 'utf8'),
)

test('parseMtl parses map_Kd and detects emissive materials', () => {
    const mtl = parseMtl(`
# sample
newmtl tex_0_base
Ka 0 0 0
Kd 1 1 1
map_Kd #0

newmtl tex_0_glow
Ka 1 1 1
Kd 1 1 1
map_Kd #0

newmtl none
`)
    assert.equal(mtl.get('tex_0_base')?.mapKd, '#0')
    assert.equal(mtl.get('tex_0_base')?.emissive, false)
    assert.equal(mtl.get('tex_0_glow')?.mapKd, '#0')
    assert.equal(mtl.get('tex_0_glow')?.emissive, true)
    assert.equal(mtl.get('none')?.mapKd, undefined)
})

test('bakeObjModel loads and bakes representative neoforge:obj models with valid textures and UVs', async () => {
    const samples = [
        'shadowsandpetals:block/stripped_oak_wood_pillar',
        'shadowsandpetals:block/bedroom_lamp/off',
        'shadowsandpetals:block/bedroom_lamp/on',
        'shadowsandpetals:item/vanity/oak',
        'shadowsandpetals:block/rockery/1_1_1',
        'shadowsandpetals:block/rockery/1_1_2',
        'shadowsandpetals:block/rockery/1_2_1',
        'shadowsandpetals:block/rockery/1_2_2',
        'shadowsandpetals:block/rockery/1_3_1',
    ]

    for (const modelId of samples) {
        const model = await fsResources.model(modelId)
        assert.equal(model.loader, 'neoforge:obj', `Expected neoforge:obj on ${modelId}`)
        const quads = await bakeObjModel(model, fsResources)
        assert.ok(quads.length > 0, `Expected non-empty quads for ${modelId}`)

        for (const q of quads) {
            assert.equal(q.positions.length, 4)
            assert.equal(q.uv.length, 4)
            const [ns, rel] = q.texture.split(':')
            const texFile = path.join(ASSETS_ROOT, 'assets', ns!, 'textures', `${rel}.png`)
            assert.ok(fs.existsSync(texFile), `Missing resolved texture ${q.texture} in ${modelId}`)
            for (const [u, v] of q.uv) {
                assert.ok(Number.isFinite(u) && Number.isFinite(v), `Invalid UV in ${modelId}`)
            }
        }

        if (modelId === 'shadowsandpetals:block/bedroom_lamp/on') {
            assert.ok(quads.some(q => q.shade === false), 'Expected emissive unshaded quads on lit bedroom lamp')
        }
    }
})

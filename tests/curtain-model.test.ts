import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {test} from 'node:test'
import {bakeCurtainModel} from '../src/minecraft/models/curtain.ts'
import {ModelResources} from '../src/minecraft/models/resources.ts'

const ASSETS_ROOT = path.resolve(process.cwd(), 'public/mc')

const fsResources = new ModelResources(
    '/mc/',
    async rel => JSON.parse(fs.readFileSync(path.join(ASSETS_ROOT, rel), 'utf8')),
    async rel => fs.readFileSync(path.join(ASSETS_ROOT, rel), 'utf8'),
)

function assertValidQuads(quads: Awaited<ReturnType<typeof bakeCurtainModel>>['quads'], color: string) {
    assert.ok(quads.length > 0, 'Expected non-empty quads')
    const expectedFabric = `shadowsandpetals:block/curtain/${color}`
    let sawFabric = false
    let sawDeco = false

    for (const q of quads) {
        assert.equal(q.positions.length, 4)
        assert.equal(q.uv.length, 4)
        for (const [x, y, z] of q.positions) {
            assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))
        }
        for (const [u, v] of q.uv) {
            assert.ok(Number.isFinite(u) && Number.isFinite(v))
        }
        if (color !== 'white') {
            assert.notEqual(q.texture, 'shadowsandpetals:block/curtain/white', 'White fabric texture should be remapped')
        }
        if (q.texture === expectedFabric) sawFabric = true
        if (q.texture === 'shadowsandpetals:block/curtain/curtain_deco') sawDeco = true
    }

    assert.ok(sawFabric, `Expected fabric texture ${expectedFabric}`)
    assert.ok(sawDeco, 'Expected curtain_deco texture to be preserved')
}

test('bakeCurtainModel bakes item models for curtain, long_curtain, and large_curtain with remapped color', async () => {
    const cases = [
        {id: 'shadowsandpetals:item/red_curtain', color: 'red'},
        {id: 'shadowsandpetals:item/red_long_curtain', color: 'red'},
        {id: 'shadowsandpetals:item/red_large_curtain', color: 'red'},
    ]

    for (const {id, color} of cases) {
        const model = await fsResources.model(id)
        assert.equal(model.loader, 'shadowsandpetals:curtain')
        const baked = await bakeCurtainModel(model, fsResources)
        assertValidQuads(baked.quads, color)
        assert.equal(baked.guiLight, 'front')
        assert.ok(baked.display.gui, `Expected gui display transform for ${id}`)
    }
})

test('bakeCurtainModel bakes block models for closed/open and left/right poses', async () => {
    for (const id of [
        'shadowsandpetals:block/red_curtain',
        'shadowsandpetals:block/red_long_curtain',
        'shadowsandpetals:block/red_large_curtain',
    ]) {
        const model = await fsResources.model(id)
        const closedRight = await bakeCurtainModel(model, fsResources, {open: 'false', side: 'right'})
        const openRight = await bakeCurtainModel(model, fsResources, {open: 'true', side: 'right'})
        const closedLeft = await bakeCurtainModel(model, fsResources, {open: 'false', side: 'left'})
        const openLeft = await bakeCurtainModel(model, fsResources, {open: 'true', side: 'left'})

        assertValidQuads(closedRight.quads, 'red')
        assertValidQuads(openRight.quads, 'red')
        assertValidQuads(closedLeft.quads, 'red')
        assertValidQuads(openLeft.quads, 'red')

        assert.equal(closedRight.quads.length, openRight.quads.length)
        assert.equal(closedLeft.quads.length, openLeft.quads.length)

        const movedRight = openRight.quads.some((q, i) =>
            q.positions.some((p, j) => Math.abs(p[0] - closedRight.quads[i]!.positions[j]![0]) > 0.01),
        )
        const movedLeft = openLeft.quads.some((q, i) =>
            q.positions.some((p, j) => Math.abs(p[0] - closedLeft.quads[i]!.positions[j]![0]) > 0.01),
        )
        assert.ok(movedRight, `Expected open=true, side=right to displace vertices for ${id}`)
        assert.ok(movedLeft, `Expected open=true, side=left to displace vertices for ${id}`)

        // Long curtain lower half should extend below y = -0.5 (below block center y = 0 => block y = 0).
        if (id.includes('long_curtain')) {
            const minY = Math.min(...closedRight.quads.flatMap(q => q.positions.map(p => p[1])))
            assert.ok(minY < -1.0, `Expected long curtain lower half to extend below y=-1.0, got ${minY}`)
        }
    }
})

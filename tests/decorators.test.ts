import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {test} from 'node:test'
import {
    computeRockerySizeSprites,
    ROCKERY_DIGITS_SHEET_HEIGHT,
    ROCKERY_DIGITS_SHEET_WIDTH,
    ROCKERY_DIGITS_TEXTURE_REL,
} from '../src/minecraft/decorators.ts'

test('computeRockerySizeSprites computes exact 3×5 sprite coordinates for all 5 rockery dimensions', () => {
    const cases: { dims: [number, number, number]; expectedU: [number, number, number] }[] = [
        {dims: [1, 1, 1], expectedU: [0, 0, 0]},
        {dims: [1, 1, 2], expectedU: [0, 0, 3]},
        {dims: [1, 2, 1], expectedU: [0, 3, 0]},
        {dims: [1, 2, 2], expectedU: [0, 3, 3]},
        {dims: [1, 3, 1], expectedU: [0, 6, 0]},
    ]

    for (const {dims: [w, h, d], expectedU} of cases) {
        const sprites = computeRockerySizeSprites(w, h, d)
        assert.equal(sprites.length, 3)
        assert.deepEqual(sprites, [
            {axis: 'width', digit: w, x: 0, y: 0, u: expectedU[0], v: 0, width: 3, height: 5},
            {axis: 'height', digit: h, x: 4, y: 0, u: expectedU[1], v: 5, width: 3, height: 5},
            {axis: 'depth', digit: d, x: 8, y: 0, u: expectedU[2], v: 10, width: 3, height: 5},
        ])
    }
})

test('computeRockerySizeSprites skips digits outside 1..9', () => {
    const sprites = computeRockerySizeSprites(0, 5, 10)
    assert.deepEqual(sprites, [
        {axis: 'height', digit: 5, x: 4, y: 0, u: 12, v: 5, width: 3, height: 5},
    ])
})

test('rockery_size_digits.png exists and matches 27×15 dimensions', () => {
    const fullPath = path.resolve(process.cwd(), 'public', ROCKERY_DIGITS_TEXTURE_REL)
    assert.ok(fs.existsSync(fullPath), `Missing texture: ${fullPath}`)
    const buf = fs.readFileSync(fullPath)
    assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const width = buf.readUInt32BE(16)
    const height = buf.readUInt32BE(20)
    assert.equal(width, ROCKERY_DIGITS_SHEET_WIDTH)
    assert.equal(height, ROCKERY_DIGITS_SHEET_HEIGHT)
})

import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
    canopyBottomY,
    canopyFillPath,
    canopyStrokePath,
    computeCanopyDimensions,
    footerFillPath,
    footerStrokePath,
    footerTopY,
    generateCanopyLeaves,
    generateFooterLeaves,
} from '../src/wiki/canopy.ts'
import {getPetalSpritesForPlank} from '../src/wiki/catalog.ts'

test('canopyBottomY forms symmetric downward-opening arcs tangent to flat middle', () => {
    for (const width of [390, 780, 1440]) {
        const dims = computeCanopyDimensions(width, 60)
        assert.ok(dims.archWidth > 0)
        assert.ok(dims.archWidth * 2 < dims.width, `expected middle straight section at width=${width}`)
        assert.ok(dims.archDrop >= 20 && dims.archDrop <= 48)

        // Edges curve downward (larger y) relative to the flat middle.
        const leftEdge = canopyBottomY(0, dims)
        const rightEdge = canopyBottomY(dims.width, dims)
        const mid = canopyBottomY(dims.width / 2, dims)
        assert.equal(leftEdge, dims.baseHeight + dims.archDrop)
        assert.equal(rightEdge, dims.baseHeight + dims.archDrop)
        assert.equal(mid, dims.baseHeight)
        assert.ok(leftEdge > mid)

        // Symmetry across the header center.
        for (const frac of [0.05, 0.12, 0.2, 0.35, 0.5]) {
            const x = dims.width * frac
            assert.ok(Math.abs(canopyBottomY(x, dims) - canopyBottomY(dims.width - x, dims)) < 1e-6)
        }

        // Exact horizontal straight line in the middle segment.
        const leftJoin = dims.archWidth
        const rightJoin = dims.width - dims.archWidth
        for (let i = 0; i <= 10; i++) {
            const x = leftJoin + ((rightJoin - leftJoin) * i) / 10
            assert.ok(Math.abs(canopyBottomY(x, dims) - dims.baseHeight) < 1e-6)
        }

        // Strict tangency (dy/dx -> 0) approaching both arc joins.
        const eps = 1e-3
        const leftSlope = (canopyBottomY(leftJoin, dims) - canopyBottomY(leftJoin - eps, dims)) / eps
        const rightSlope = (canopyBottomY(rightJoin + eps, dims) - canopyBottomY(rightJoin, dims)) / eps
        assert.ok(Math.abs(leftSlope) < 1e-2, `left slope at join too steep: ${leftSlope}`)
        assert.ok(Math.abs(rightSlope) < 1e-2, `right slope at join too steep: ${rightSlope}`)

        // Valid SVG paths include arc commands and straight middle joins.
        assert.match(canopyFillPath(dims), /^M 0 0 L .+ A .+ L .+ A .+ Z$/)
        assert.match(canopyStrokePath(dims), /^M 0 .+ A .+ L .+ A .+$/)
    }
})

test('generateCanopyLeaves fills the canopy densely including overhanging fringe leaves', () => {
    const dims = computeCanopyDimensions(1440, 60)
    const {urls, weightedIndices} = getPetalSpritesForPlank('sakura')
    assert.equal(urls.length, 25)
    assert.ok(weightedIndices.length > 0)

    const stampsA = generateCanopyLeaves(dims, weightedIndices)
    const stampsB = generateCanopyLeaves(dims, weightedIndices)
    assert.equal(stampsA.length, stampsB.length)
    assert.deepEqual(stampsA[0], stampsB[0])
    assert.ok(stampsA.length > 400, `expected dense leaf coverage, got ${stampsA.length}`)

    const overhangStamps = stampsA.filter(s => s.overhang)
    assert.ok(overhangStamps.length >= 60)
    assert.ok(
        overhangStamps.some(s => s.y > canopyBottomY(Math.min(dims.width, Math.max(0, s.x)), dims) + 6),
        'expected leaves protruding past the bottom contour',
    )
    assert.ok(stampsA.every(s => s.spriteIndex >= 0 && s.spriteIndex < urls.length))
})

test('footerTopY forms symmetric upward-opening arcs tangent to flat middle', () => {
    for (const width of [390, 780, 1440]) {
        const dims = computeCanopyDimensions(width, 80)
        const leftPeak = footerTopY(0, dims)
        const rightPeak = footerTopY(dims.width, dims)
        const mid = footerTopY(dims.width / 2, dims)

        assert.equal(leftPeak, dims.overhang)
        assert.equal(rightPeak, dims.overhang)
        assert.equal(mid, dims.overhang + dims.archDrop)
        assert.ok(leftPeak < mid)

        // Symmetry across the footer center.
        for (const frac of [0.05, 0.12, 0.2, 0.35, 0.5]) {
            const x = dims.width * frac
            assert.ok(Math.abs(footerTopY(x, dims) - footerTopY(dims.width - x, dims)) < 1e-6)
        }

        // Exact horizontal straight line in the middle segment.
        const leftJoin = dims.archWidth
        const rightJoin = dims.width - dims.archWidth
        for (let i = 0; i <= 10; i++) {
            const x = leftJoin + ((rightJoin - leftJoin) * i) / 10
            assert.ok(Math.abs(footerTopY(x, dims) - (dims.overhang + dims.archDrop)) < 1e-6)
        }

        // Strict tangency (dy/dx -> 0) approaching both arc joins.
        const eps = 1e-3
        const leftSlope = (footerTopY(leftJoin, dims) - footerTopY(leftJoin - eps, dims)) / eps
        const rightSlope = (footerTopY(rightJoin + eps, dims) - footerTopY(rightJoin, dims)) / eps
        assert.ok(Math.abs(leftSlope) < 1e-2, `footer left slope at join too steep: ${leftSlope}`)
        assert.ok(Math.abs(rightSlope) < 1e-2, `footer right slope at join too steep: ${rightSlope}`)

        // Valid SVG paths include arc commands and straight middle joins.
        assert.match(footerFillPath(dims), /^M 0 0 A .+ L .+ A .+ Z$/)
        assert.match(footerStrokePath(dims), /^M 0 0 A .+ L .+ A .+$/)
    }
})

test('generateFooterLeaves fills the footer bed densely including upward-overhanging fringe leaves', () => {
    const dims = computeCanopyDimensions(1440, 80)
    const {urls, weightedIndices} = getPetalSpritesForPlank('maple')
    const stampsA = generateFooterLeaves(dims, weightedIndices)
    const stampsB = generateFooterLeaves(dims, weightedIndices)
    assert.equal(stampsA.length, stampsB.length)
    assert.deepEqual(stampsA[0], stampsB[0])
    assert.ok(stampsA.length > 400, `expected dense footer leaf coverage, got ${stampsA.length}`)

    const overhangStamps = stampsA.filter(s => s.overhang)
    assert.ok(overhangStamps.length >= 60)
    assert.ok(
        overhangStamps.some(s => s.y < footerTopY(Math.min(dims.width, Math.max(0, s.x)), dims) - 6),
        'expected leaves protruding above the footer top contour',
    )
    assert.ok(stampsA.every(s => s.spriteIndex >= 0 && s.spriteIndex < urls.length))
})

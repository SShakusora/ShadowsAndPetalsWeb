export interface CanopyDimensions {
    width: number
    baseHeight: number
    archWidth: number
    archDrop: number
    overhang: number
}

export interface CanopyLeafStamp {
    x: number
    y: number
    size: number
    angle: number
    flipX: boolean
    alpha: number
    spriteIndex: number
    overhang: boolean
}

export function computeCanopyDimensions(width: number, baseHeight: number): CanopyDimensions {
    const w = Math.max(1, Math.round(width))
    const h = Math.max(44, Math.round(baseHeight))
    const archWidth = Math.min(Math.round(w * 0.22), 280, Math.floor(w * 0.36))
    const archDrop = Math.round(Math.max(20, Math.min(48, w * 0.036)))
    const overhang = 24
    return {width: w, baseHeight: h, archWidth, archDrop, overhang}
}

/**
 * Returns the non-negative elliptical arch deflection in [0, archDrop] at x.
 * - Left & right wings [0, archWidth] and [width - archWidth, width] curve smoothly
 *   toward the outer edges.
 * - Middle segment [archWidth, width - archWidth] has offset 0 (horizontal straight line).
 * - Both joins satisfy dy/dx = 0 (strictly tangent to the horizontal middle line).
 */
export function canopyArchOffset(x: number, dims: CanopyDimensions): number {
    const {width, archWidth, archDrop} = dims
    if (archWidth <= 0 || archDrop <= 0) return 0

    if (x < archWidth) {
        const u = Math.min(1, Math.max(0, (archWidth - x) / archWidth))
        return archDrop * (1 - Math.sqrt(Math.max(0, 1 - u * u)))
    }

    const rightStart = width - archWidth
    if (x > rightStart) {
        const u = Math.min(1, Math.max(0, (x - rightStart) / archWidth))
        return archDrop * (1 - Math.sqrt(Math.max(0, 1 - u * u)))
    }

    return 0
}

/**
 * Computes the header bottom boundary y-coordinate for a given horizontal x.
 * - Left & right wings [0, archWidth] and [width - archWidth, width] are downward-opening
 *   quarter-ellipses that drop toward the outer edges.
 * - Middle segment [archWidth, width - archWidth] is a horizontal straight line y = baseHeight.
 * - Both joins satisfy dy/dx = 0 (strictly tangent to the horizontal middle line).
 */
export function canopyBottomY(x: number, dims: CanopyDimensions): number {
    return dims.baseHeight + canopyArchOffset(x, dims)
}

/**
 * Computes the footer top contour y-coordinate in footer-canvas local space
 * (where y = 0 is the top of the overhang headroom, y = overhang is the peak of
 * the left/right upward-curving wings, and y = overhang + archDrop is the flat middle line).
 */
export function footerTopY(x: number, dims: CanopyDimensions): number {
    return dims.overhang + dims.archDrop - canopyArchOffset(x, dims)
}

export function canopyFillPath(dims: CanopyDimensions): string {
    const {width: w, baseHeight: h, archWidth: rx, archDrop: ry} = dims
    const edgeY = h + ry
    if (rx <= 0 || ry <= 0) {
        return `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`
    }
    return `M 0 0 L ${w} 0 L ${w} ${edgeY} A ${rx} ${ry} 0 0 0 ${w - rx} ${h} L ${rx} ${h} A ${rx} ${ry} 0 0 0 0 ${edgeY} Z`
}

export function canopyStrokePath(dims: CanopyDimensions): string {
    const {width: w, baseHeight: h, archWidth: rx, archDrop: ry} = dims
    const edgeY = h + ry
    if (rx <= 0 || ry <= 0) {
        return `M 0 ${h} L ${w} ${h}`
    }
    return `M 0 ${edgeY} A ${rx} ${ry} 0 0 1 ${rx} ${h} L ${w - rx} ${h} A ${rx} ${ry} 0 0 1 ${w} ${edgeY}`
}

export function footerFillPath(dims: CanopyDimensions): string {
    const {width: w, baseHeight: h, archWidth: rx, archDrop: ry} = dims
    if (rx <= 0 || ry <= 0) {
        return `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`
    }
    return `M 0 0 A ${rx} ${ry} 0 0 0 ${rx} ${ry} L ${w - rx} ${ry} A ${rx} ${ry} 0 0 0 ${w} 0 L ${w} ${ry + h} L 0 ${ry + h} Z`
}

export function footerStrokePath(dims: CanopyDimensions): string {
    const {width: w, archWidth: rx, archDrop: ry} = dims
    if (rx <= 0 || ry <= 0) {
        return `M 0 0 L ${w} 0`
    }
    return `M 0 0 A ${rx} ${ry} 0 0 0 ${rx} ${ry} L ${w - rx} ${ry} A ${rx} ${ry} 0 0 0 ${w} 0`
}

function mulberry32(seed: number): () => number {
    let state = seed >>> 0
    return () => {
        state = (state + 0x6d2b79f5) >>> 0
        let t = state
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function shuffleInPlace<T>(items: T[], rand: () => number): void {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1))
        const tmp = items[i]!
        items[i] = items[j]!
        items[j] = tmp
    }
}

export function generateCanopyLeaves(
    dims: CanopyDimensions,
    weightedSpriteIndices: readonly number[],
    seed = 202604,
): CanopyLeafStamp[] {
    const pool = weightedSpriteIndices.length ? weightedSpriteIndices : [0]
    const rand = mulberry32(seed)
    const pickSprite = () => pool[Math.floor(rand() * pool.length)]!

    const {width, archWidth} = dims
    const baseLayer: CanopyLeafStamp[] = []

    // Layer 1: Dense jittered base fill covering the entire arched canopy.
    const stepX = 17
    const stepY = 15
    for (let gx = -8; gx <= width + 8; gx += stepX) {
        const colX = gx + (rand() - 0.5) * 12
        const edgeY = canopyBottomY(Math.min(width, Math.max(0, colX)), dims)
        for (let gy = -8; gy <= edgeY + 3; gy += stepY) {
            const y = gy + (rand() - 0.5) * 11
            if (y > edgeY + 5) continue
            baseLayer.push({
                x: colX + (rand() - 0.5) * 8,
                y,
                size: 24 + Math.round(rand() * 14),
                angle: rand() * Math.PI * 2,
                flipX: rand() > 0.5,
                alpha: 0.72 + rand() * 0.2,
                spriteIndex: pickSprite(),
                overhang: false,
            })
        }
    }
    shuffleInPlace(baseLayer, rand)

    // Layer 2: Chaotic mid pile + fuller corner arch clusters.
    const midLayer: CanopyLeafStamp[] = []
    const extraCount = Math.max(24, Math.round(width * 0.085))
    for (let i = 0; i < extraCount; i++) {
        const x = -6 + rand() * (width + 12)
        const edgeY = canopyBottomY(Math.min(width, Math.max(0, x)), dims)
        midLayer.push({
            x,
            y: -4 + rand() * (edgeY + 4),
            size: 20 + Math.round(rand() * 16),
            angle: rand() * Math.PI * 2,
            flipX: rand() > 0.5,
            alpha: 0.82 + rand() * 0.16,
            spriteIndex: pickSprite(),
            overhang: false,
        })
    }

    const cornerZone = archWidth + 24
    const cornerCount = Math.max(18, Math.round(cornerZone * 0.18))
    for (let i = 0; i < cornerCount; i++) {
        const onLeft = i % 2 === 0
        const rawOffset = rand() * cornerZone
        const x = onLeft ? -6 + rawOffset : width + 6 - rawOffset
        const edgeY = canopyBottomY(Math.min(width, Math.max(0, x)), dims)
        midLayer.push({
            x,
            y: Math.max(-4, edgeY * (0.28 + rand() * 0.72)),
            size: 20 + Math.round(rand() * 16),
            angle: rand() * Math.PI * 2,
            flipX: rand() > 0.5,
            alpha: 0.84 + rand() * 0.14,
            spriteIndex: pickSprite(),
            overhang: false,
        })
    }
    shuffleInPlace(midLayer, rand)

    // Layer 3: Organic bottom overhang fringe extending slightly past the bottom boundary.
    const fringeLayer: CanopyLeafStamp[] = []
    const fringeStep = 18
    for (let fx = 0; fx <= width; fx += fringeStep) {
        const x = Math.min(width + 6, Math.max(-6, fx + (rand() - 0.5) * 14))
        const edgeY = canopyBottomY(Math.min(width, Math.max(0, x)), dims)
        const isAccent = rand() < 0.24
        const offset = isAccent ? 7 + rand() * 9 : -5 + rand() * 18
        fringeLayer.push({
            x,
            y: edgeY + offset,
            size: 20 + Math.round(rand() * 14),
            angle: rand() * Math.PI * 2,
            flipX: rand() > 0.5,
            alpha: 0.9 + rand() * 0.1,
            spriteIndex: pickSprite(),
            overhang: true,
        })
    }
    shuffleInPlace(fringeLayer, rand)

    return [...baseLayer, ...midLayer, ...fringeLayer]
}

export function generateFooterLeaves(
    dims: CanopyDimensions,
    weightedSpriteIndices: readonly number[],
    seed = 202605,
): CanopyLeafStamp[] {
    const pool = weightedSpriteIndices.length ? weightedSpriteIndices : [0]
    const rand = mulberry32(seed)
    const pickSprite = () => pool[Math.floor(rand() * pool.length)]!

    const {width, archWidth, overhang, archDrop, baseHeight} = dims
    const totalH = overhang + archDrop + baseHeight
    const baseLayer: CanopyLeafStamp[] = []

    // Layer 1: Dense jittered base fill covering the entire upward-arched footer bed.
    const stepX = 17
    const stepY = 15
    for (let gx = -8; gx <= width + 8; gx += stepX) {
        const colX = gx + (rand() - 0.5) * 12
        const topY = footerTopY(Math.min(width, Math.max(0, colX)), dims)
        for (let gy = topY - 3; gy <= totalH + 8; gy += stepY) {
            const y = gy + (rand() - 0.5) * 11
            if (y < topY - 5) continue
            baseLayer.push({
                x: colX + (rand() - 0.5) * 8,
                y,
                size: 24 + Math.round(rand() * 14),
                angle: rand() * Math.PI * 2,
                flipX: rand() > 0.5,
                alpha: 0.72 + rand() * 0.2,
                spriteIndex: pickSprite(),
                overhang: false,
            })
        }
    }
    shuffleInPlace(baseLayer, rand)

    // Layer 2: Chaotic mid pile + lush corner arch banks.
    const midLayer: CanopyLeafStamp[] = []
    const extraCount = Math.max(24, Math.round(width * 0.085))
    for (let i = 0; i < extraCount; i++) {
        const x = -6 + rand() * (width + 12)
        const topY = footerTopY(Math.min(width, Math.max(0, x)), dims)
        midLayer.push({
            x,
            y: topY - 2 + rand() * (totalH - topY + 6),
            size: 20 + Math.round(rand() * 16),
            angle: rand() * Math.PI * 2,
            flipX: rand() > 0.5,
            alpha: 0.82 + rand() * 0.16,
            spriteIndex: pickSprite(),
            overhang: false,
        })
    }

    const cornerZone = archWidth + 24
    const cornerCount = Math.max(18, Math.round(cornerZone * 0.18))
    for (let i = 0; i < cornerCount; i++) {
        const onLeft = i % 2 === 0
        const rawOffset = rand() * cornerZone
        const x = onLeft ? -6 + rawOffset : width + 6 - rawOffset
        const topY = footerTopY(Math.min(width, Math.max(0, x)), dims)
        const span = totalH - topY
        midLayer.push({
            x,
            y: Math.min(totalH + 4, topY + span * (rand() * 0.72)),
            size: 20 + Math.round(rand() * 16),
            angle: rand() * Math.PI * 2,
            flipX: rand() > 0.5,
            alpha: 0.84 + rand() * 0.14,
            spriteIndex: pickSprite(),
            overhang: false,
        })
    }
    shuffleInPlace(midLayer, rand)

    // Layer 3: Lively upward overhang fringe protruding slightly above the top contour.
    const fringeLayer: CanopyLeafStamp[] = []
    const fringeStep = 18
    for (let fx = 0; fx <= width; fx += fringeStep) {
        const x = Math.min(width + 6, Math.max(-6, fx + (rand() - 0.5) * 14))
        const topY = footerTopY(Math.min(width, Math.max(0, x)), dims)
        const isAccent = rand() < 0.24
        const offset = isAccent ? 7 + rand() * 9 : -5 + rand() * 18
        fringeLayer.push({
            x,
            y: topY - offset,
            size: 20 + Math.round(rand() * 14),
            angle: rand() * Math.PI * 2,
            flipX: rand() > 0.5,
            alpha: 0.9 + rand() * 0.1,
            spriteIndex: pickSprite(),
            overhang: true,
        })
    }
    shuffleInPlace(fringeLayer, rand)

    return [...baseLayer, ...midLayer, ...fringeLayer]
}

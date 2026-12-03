import {Matrix4, Vector3, Vector4} from 'three'
import {resolveTexture} from './resources'
import type {Direction, ModelElement, ModelVariant, ResolvedModel, Vec3} from './types'

export interface Quad {
    positions: Vec3[]
    uv: [number, number][] // Minecraft UV coordinates, top-left origin, 0..16
    texture: string
    tintIndex: number
    shade: boolean
}

// Vertex order and default UV projection follow Minecraft FaceInfo / BlockElement.
const corners: Record<Direction, Vec3[]> = {
    down: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
    up: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
    north: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]],
    south: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
    west: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]],
    east: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]],
}
const radians = (degrees: number) => degrees * Math.PI / 180

export function defaultUV(element: ModelElement, direction: Direction): [number, number, number, number] {
    const [x, y, z] = element.from, [X, Y, Z] = element.to
    switch (direction) {
        case 'down':
            return [x, 16 - Z, X, 16 - z]
        case 'up':
            return [x, z, X, Z]
        case 'north':
            return [16 - X, 16 - Y, 16 - x, 16 - y]
        case 'south':
            return [x, 16 - Y, X, 16 - y]
        case 'west':
            return [z, 16 - Y, Z, 16 - y]
        case 'east':
            return [16 - Z, 16 - Y, 16 - z, 16 - y]
    }
}

function facing(normal: Vector3): Direction {
    const a = normal.toArray().map(Math.abs)
    const axis = a.indexOf(Math.max(...a))
    return axis === 0 ? normal.x > 0 ? 'east' : 'west' : axis === 1 ? normal.y > 0 ? 'up' : 'down' : normal.z > 0 ? 'south' : 'north'
}

const uvLocalToGlobal: Record<Direction, Matrix4> = {
    south: new Matrix4(), east: new Matrix4().makeRotationY(Math.PI / 2),
    west: new Matrix4().makeRotationY(-Math.PI / 2), north: new Matrix4().makeRotationY(Math.PI),
    up: new Matrix4().makeRotationX(-Math.PI / 2), down: new Matrix4().makeRotationX(Math.PI / 2),
}

// Minecraft BlockMath.getUVLockTransform + FaceBakery.recomputeUVs.
function lockedUV(rect: [number, number, number, number], rotation: number, direction: Direction, state: Matrix4): {
    rect: typeof rect;
    rotation: number
} {
    const target = facing(new Vector3(...({
        down: [0, -1, 0],
        up: [0, 1, 0],
        north: [0, 0, -1],
        south: [0, 0, 1],
        west: [-1, 0, 0],
        east: [1, 0, 0]
    } as Record<Direction, Vec3>)[direction]).transformDirection(state))
    const matrix = new Matrix4().makeTranslation(.5, .5, .5)
        .multiply(uvLocalToGlobal[direction].clone().invert())
        .multiply(state.clone().invert()).multiply(uvLocalToGlobal[target])
        .multiply(new Matrix4().makeTranslation(-.5, -.5, -.5))
    const a = new Vector4(rect[0] / 16, rect[1] / 16, 0, 1).applyMatrix4(matrix)
    const b = new Vector4(rect[2] / 16, rect[3] / 16, 0, 1).applyMatrix4(matrix)
    const forwardU = Math.sign(rect[2] - rect[0]) === Math.sign(b.x - a.x)
    const forwardV = Math.sign(rect[3] - rect[1]) === Math.sign(b.y - a.y)
    const vector = new Vector3(Math.cos(radians(rotation)), Math.sin(radians(rotation)), 0).transformDirection(matrix)
    const angle = ((-Math.round(Math.atan2(vector.y, vector.x) * 180 / Math.PI / 90) * 90) % 360 + 360) % 360
    return {
        rect: [(forwardU ? a.x : b.x) * 16, (forwardV ? a.y : b.y) * 16, (forwardU ? b.x : a.x) * 16, (forwardV ? b.y : a.y) * 16],
        rotation: angle
    }
}

export function bakeElements(model: ResolvedModel, variant: Partial<ModelVariant> = {}): Quad[] {
    // Minecraft ModelRotation composes Y * X around the block center.
    const stateRotation = new Matrix4().makeRotationY(radians(-(variant.y ?? 0)))
        .multiply(new Matrix4().makeRotationX(radians(-(variant.x ?? 0))))
    const center = new Vector3(.5, .5, .5)
    const quads: Quad[] = []
    for (const element of model.elements) {
        const rotation = element.rotation
        const origin = new Vector3(...(rotation?.origin ?? [8, 8, 8])).divideScalar(16)
        const axis = rotation?.axis ?? 'y'
        const angle = radians(rotation?.angle ?? 0)
        const elementRotation = axis === 'x' ? new Matrix4().makeRotationX(angle)
            : axis === 'y' ? new Matrix4().makeRotationY(angle) : new Matrix4().makeRotationZ(angle)
        for (const [key, face] of Object.entries(element.faces)) {
            const direction = key as Direction
            if (!corners[direction] || !face) throw new Error(`无效的模型面：${key}`)
            const uvRect = face.uv ?? defaultUV(element, direction)
            const raw = corners[direction].map(corner => new Vector3(...corner.map((v, i) =>
                ((v ? element.to : element.from)[i]!) / 16) as Vec3))
            const locked = variant.uvlock ? lockedUV(uvRect, face.rotation ?? 0, direction, stateRotation) : {
                rect: uvRect,
                rotation: face.rotation ?? 0
            }
            const uv: [number, number][] = raw.map((_point, i) => {
                const index = (i + locked.rotation / 90) % 4
                return [locked.rect[index === 0 || index === 1 ? 0 : 2], locked.rect[index === 0 || index === 3 ? 1 : 3]]
            })
            const positions = raw.map(point => {
                point.sub(origin).applyMatrix4(elementRotation)
                if (rotation?.rescale) {
                    const scale = 1 / Math.cos(angle)
                    if (axis !== 'x') point.x *= scale
                    if (axis !== 'y') point.y *= scale
                    if (axis !== 'z') point.z *= scale
                }
                return point.add(origin).sub(center).applyMatrix4(stateRotation).toArray() as Vec3
            })
            quads.push({
                positions,
                uv,
                texture: resolveTexture(model, face.texture),
                tintIndex: face.tintindex ?? -1,
                shade: element.shade !== false
            })
        }
    }
    return quads
}

export interface PixelImage {
    width: number;
    height: number;
    data: Uint8ClampedArray
}

export function bakeGeneratedLayer(texture: string, image: PixelImage, layer: number): Quad[] {
    const {width, height, data} = image
    const visible = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3]! > 0
    const quads: Quad[] = []
    const model: ResolvedModel = {id: texture, textures: {layer: texture}, display: {}, generated: true, elements: []}
    const add = (from: Vec3, to: Vec3, faces: ModelElement['faces']) => {
        model.elements = [{from, to, faces, shade: false}]
        quads.push(...bakeElements(model))
    }
    const face = (uv: [number, number, number, number]) => ({texture: '#layer', uv, tintindex: layer})
    add([0, 0, 7.5], [16, 16, 8.5], {south: face([0, 0, 16, 16]), north: face([16, 0, 0, 16])})
    // Merge contiguous silhouette edges into spans, including holes inside the sprite.
    for (let y = 0; y < height; y++) for (const direction of ['up', 'down'] as const) {
        const neighbor = direction === 'up' ? -1 : 1
        for (let x = 0; x < width;) {
            if (!visible(x, y) || visible(x, y + neighbor)) {
                x++;
                continue
            }
            const start = x++
            while (x < width && visible(x, y) && !visible(x, y + neighbor)) x++
            const Y = 16 * (1 - (direction === 'up' ? y : y + 1) / height)
            add([start / width * 16, Y, 7.5], [x / width * 16, Y, 8.5], {[direction]: face([start / width * 16, (y + .5) / height * 16, x / width * 16, (y + .5) / height * 16])})
        }
    }
    for (let x = 0; x < width; x++) for (const direction of ['west', 'east'] as const) {
        const neighbor = direction === 'west' ? -1 : 1
        for (let y = 0; y < height;) {
            if (!visible(x, y) || visible(x + neighbor, y)) {
                y++;
                continue
            }
            const start = y++
            while (y < height && visible(x, y) && !visible(x + neighbor, y)) y++
            const X = (direction === 'west' ? x : x + 1) / width * 16
            add([X, 16 - y / height * 16, 7.5], [X, 16 - start / height * 16, 8.5], {[direction]: face([(x + .5) / width * 16, start / height * 16, (x + .5) / width * 16, y / height * 16])})
        }
    }
    return quads
}

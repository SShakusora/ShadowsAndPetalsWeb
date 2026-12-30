import {Matrix4, Vector3} from 'three'
import type {Quad} from './geometry'
import {bakeElements} from './geometry'
import type {ModelResources} from './resources'
import type {DisplayTransform, ModelVariant, ResolvedModel, Vec3} from './types'

const WHITE_TEXTURE = 'shadowsandpetals:block/curtain/white'
const LONG_RIGHT_UPPER = 'shadowsandpetals:block/long_curtain/right/upper'
const LONG_LEFT_UPPER = 'shadowsandpetals:block/long_curtain/left/upper'
const LONG_RIGHT_LOWER = 'shadowsandpetals:block/long_curtain/right/lower'
const LONG_LEFT_LOWER = 'shadowsandpetals:block/long_curtain/left/lower'
const LONG_ITEM = 'shadowsandpetals:block/long_curtain/item'
const LARGE_RIGHT = 'shadowsandpetals:block/large_curtain/right/model'
const LARGE_LEFT = 'shadowsandpetals:block/large_curtain/left/model'

const CURTAIN_ITEM_DZ = -6 / 16
const UPPER_ELEMENT_COUNT = 10
const LOWER_ELEMENT_COUNT = 4
const LARGE_ELEMENT_COUNT = 27

interface PanelSpec {
    pivotX: number
    pivotY: number
    pivotZ: number
    openTx: number
    openRy: number
}

const SMALL_RIGHT: readonly PanelSpec[] = [
    {pivotX: 2.50104, pivotY: 6.5, pivotZ: 14.50523, openTx: -2.0, openRy: 67.5},
    {pivotX: 6.73775, pivotY: 6.5, pivotZ: 14.50523, openTx: -5.2378, openRy: -67.5},
    {pivotX: 10.51253, pivotY: 6.5, pivotZ: 14.69657, openTx: -8.0, openRy: 67.5},
    {pivotX: 13.82536, pivotY: 6.5, pivotZ: 14.69657, openTx: -10.3254, openRy: -67.5},
]

const SMALL_LEFT: readonly PanelSpec[] = SMALL_RIGHT.map(right => ({
    pivotX: 16.0 - right.pivotX,
    pivotY: right.pivotY,
    pivotZ: right.pivotZ,
    openTx: -right.openTx,
    openRy: -right.openRy,
}))

const LARGE_RIGHT_SPECS: readonly PanelSpec[] = [
    {pivotX: -12.49896, pivotY: 16.0, pivotZ: 14.50523, openTx: -2.0, openRy: 67.5},
    {pivotX: -8.26225, pivotY: 16.0, pivotZ: 14.50523, openTx: -5.2377, openRy: -67.5},
    {pivotX: -4.48748, pivotY: 16.0, pivotZ: 14.69657, openTx: -8.0, openRy: 67.5},
    {pivotX: -1.18385, pivotY: 16.0, pivotZ: 14.69276, openTx: -10.3254, openRy: -67.5},
    {pivotX: 2.59093, pivotY: 16.0, pivotZ: 14.50142, openTx: -13.0899, openRy: 67.5},
    {pivotX: 6.82764, pivotY: 16.0, pivotZ: 14.50142, openTx: -16.3277, openRy: -67.5},
    {pivotX: 10.60241, pivotY: 16.0, pivotZ: 14.69276, openTx: -19.09, openRy: 67.5},
    {pivotX: 13.90604, pivotY: 16.0, pivotZ: 14.68895, openTx: -21.421, openRy: -67.5},
]

const LARGE_LEFT_SPECS: readonly PanelSpec[] = LARGE_RIGHT_SPECS.map(right => ({
    pivotX: -right.pivotX,
    pivotY: right.pivotY,
    pivotZ: right.pivotZ,
    openTx: -right.openTx,
    openRy: -right.openRy,
}))

const radians = (degrees: number) => (degrees * Math.PI) / 180

function remapFabric(quads: Quad[], fabricTexture: string): Quad[] {
    return quads.map(q =>
        q.texture === WHITE_TEXTURE ? {...q, texture: fabricTexture} : q,
    )
}

function transformQuads(quads: Quad[], matrix: Matrix4): Quad[] {
    return quads.map(q => ({
        ...q,
        positions: q.positions.map(pos => {
            const v = new Vector3(pos[0], pos[1], pos[2]).applyMatrix4(matrix)
            return [v.x, v.y, v.z] as Vec3
        }),
    }))
}

function translateQuads(quads: Quad[], dx: number, dy: number, dz: number): Quad[] {
    return quads.map(q => ({
        ...q,
        positions: q.positions.map(([x, y, z]) => [x + dx, y + dy, z + dz] as Vec3),
    }))
}

function panelOpenMatrix(panel: PanelSpec, rotateFabric: boolean): Matrix4 {
    const tx = panel.openTx / 16
    const matrix = new Matrix4().makeTranslation(tx, 0, 0)
    if (rotateFabric && panel.openRy !== 0) {
        // bakeElements already subtracts (0.5, 0.5, 0.5) from vertex coordinates.
        const px = panel.pivotX / 16 - 0.5
        const py = panel.pivotY / 16 - 0.5
        const pz = panel.pivotZ / 16 - 0.5
        matrix
            .multiply(new Matrix4().makeTranslation(px, py, pz))
            .multiply(new Matrix4().makeRotationY(radians(panel.openRy)))
            .multiply(new Matrix4().makeTranslation(-px, -py, -pz))
    }
    return matrix
}

function bakeElementAt(source: ResolvedModel, index: number, fabricTexture: string): Quad[] {
    const element = source.elements[index]
    if (!element) {
        throw new Error(`窗帘模型 ${source.id} 缺少第 ${index} 个元素`)
    }
    return remapFabric(bakeElements({...source, elements: [element]}), fabricTexture)
}

export interface BakedCurtain {
    quads: Quad[]
    display: Record<string, DisplayTransform>
    guiLight: 'front' | 'side'
}

export async function bakeCurtainModel(
    model: ResolvedModel,
    resources: ModelResources,
    properties?: Record<string, string>,
    variant?: Partial<ModelVariant>,
): Promise<BakedCurtain> {
    const size = model.size
    if (!size) {
        throw new Error(`窗帘模型 ${model.id} 缺少 size 字段`)
    }
    const color = model.color
    if (!color) {
        throw new Error(`窗帘模型 ${model.id} 缺少 color 字段`)
    }
    const fabricTexture = `shadowsandpetals:block/curtain/${color}`

    if (model.item) {
        const sourceId =
            size === 'curtain' ? LONG_RIGHT_UPPER : size === 'long_curtain' ? LONG_ITEM : LARGE_RIGHT
        const source = await resources.model(sourceId)
        let quads = remapFabric(bakeElements(source), fabricTexture)
        if (size === 'curtain') {
            quads = translateQuads(quads, 0, 0, CURTAIN_ITEM_DZ)
        }
        return {
            quads,
            display: size === 'curtain' ? model.display : source.display,
            guiLight: size === 'curtain' ? (model.gui_light ?? 'front') : (source.gui_light ?? 'front'),
        }
    }

    const left = properties?.side === 'left'
    const open = properties?.open === 'true'
    let quads: Quad[] = []

    if (size === 'curtain' || size === 'long_curtain') {
        const upperModel = await resources.model(left ? LONG_LEFT_UPPER : LONG_RIGHT_UPPER)
        if (upperModel.elements.length !== UPPER_ELEMENT_COUNT) {
            throw new Error(`Expected ${UPPER_ELEMENT_COUNT} elements in ${upperModel.id}, found ${upperModel.elements.length}`)
        }
        const lowerModel = size === 'long_curtain'
            ? await resources.model(left ? LONG_LEFT_LOWER : LONG_RIGHT_LOWER)
            : undefined
        if (lowerModel && lowerModel.elements.length !== LOWER_ELEMENT_COUNT) {
            throw new Error(`Expected ${LOWER_ELEMENT_COUNT} elements in ${lowerModel.id}, found ${lowerModel.elements.length}`)
        }

        quads.push(...bakeElementAt(upperModel, 8, fabricTexture))
        quads.push(...bakeElementAt(upperModel, 9, fabricTexture))

        const specs = left ? SMALL_LEFT : SMALL_RIGHT
        for (let i = 0; i < specs.length; i++) {
            const spec = specs[i]!
            let fabricQuads = bakeElementAt(upperModel, i * 2, fabricTexture)
            let anchorQuads = bakeElementAt(upperModel, i * 2 + 1, fabricTexture)
            if (open) {
                fabricQuads = transformQuads(fabricQuads, panelOpenMatrix(spec, true))
                anchorQuads = transformQuads(anchorQuads, panelOpenMatrix(spec, false))
            }
            quads.push(...fabricQuads, ...anchorQuads)

            if (lowerModel) {
                let lowerQuads = bakeElementAt(lowerModel, i, fabricTexture)
                if (open) {
                    lowerQuads = transformQuads(lowerQuads, panelOpenMatrix(spec, true))
                }
                quads.push(...translateQuads(lowerQuads, 0, -1, 0))
            }
        }
    } else {
        const source = await resources.model(left ? LARGE_LEFT : LARGE_RIGHT)
        if (source.elements.length !== LARGE_ELEMENT_COUNT) {
            throw new Error(`Expected ${LARGE_ELEMENT_COUNT} elements in ${source.id}, found ${source.elements.length}`)
        }
        for (let index = 24; index < 27; index++) {
            quads.push(...bakeElementAt(source, index, fabricTexture))
        }

        const specs = left ? LARGE_LEFT_SPECS : LARGE_RIGHT_SPECS
        for (let i = 0; i < specs.length; i++) {
            const spec = specs[i]!
            let lowerPart = bakeElementAt(source, i * 3, fabricTexture)
            let upperPart = bakeElementAt(source, i * 3 + 1, fabricTexture)
            let anchorPart = bakeElementAt(source, i * 3 + 2, fabricTexture)
            if (open) {
                const fabricMatrix = panelOpenMatrix(spec, true)
                const anchorMatrix = panelOpenMatrix(spec, false)
                lowerPart = transformQuads(lowerPart, fabricMatrix)
                upperPart = transformQuads(upperPart, fabricMatrix)
                anchorPart = transformQuads(anchorPart, anchorMatrix)
            }
            quads.push(...lowerPart, ...upperPart, ...anchorPart)
        }
    }

    if (variant?.x || variant?.y) {
        const stateRotation = new Matrix4()
            .makeRotationY(radians(-(variant.y ?? 0)))
            .multiply(new Matrix4().makeRotationX(radians(-(variant.x ?? 0))))
        quads = transformQuads(quads, stateRotation)
    }

    return {
        quads,
        display: model.display,
        guiLight: model.gui_light ?? 'side',
    }
}

import {
    BufferGeometry,
    Color,
    Float32BufferAttribute,
    Group,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    NearestFilter,
    NoColorSpace,
    ShaderMaterial,
    SRGBColorSpace,
    Texture,
} from 'three'
import {createMinecraftGuiMaterial} from './lighting'
import {assetPath, modelResources, resolveTexture} from '../models/resources'
import type {PixelImage, Quad} from '../models/geometry'
import {bakeElements, bakeGeneratedLayer} from '../models/geometry'
import {bakeCurtainModel} from '../models/curtain'
import {bakeObjModel} from '../models/obj'
import {
    bakeWindChimeBlockParts,
    bakeWindChimeItem,
    computeWindChimeVaneAnchor,
    sampleWindChimePose,
} from '../models/windChime'
import {selectBlockModels} from '../models/blockstates'
import type {PreviewRequest, RenderLayer, ResolvedModel} from '../models/types'

interface ImageResource {
    image: HTMLImageElement;
    pixels?: PixelImage
}

const images = new Map<string, Promise<ImageResource>>()

function extractPixels(image: HTMLImageElement): PixelImage {
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d', {willReadFrequently: true})!
    ctx.drawImage(image, 0, 0)
    return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

async function loadImage(id: string, needPixels = false): Promise<ImageResource> {
    let pending = images.get(id)
    if (!pending) {
        pending = (async () => {
            const image = new Image()
            image.src = modelResources.base + assetPath(id, 'textures', 'png')
            await image.decode().catch(() => {
                throw new Error(`贴图加载失败：${id}`)
            })
            return {image}
        })()
        images.set(id, pending)
        pending.catch(() => images.delete(id))
        // The imported catalog is small; bound decoded image storage for other callers.
        if (images.size > 512) images.delete(images.keys().next().value!)
    } else {
        images.delete(id)
        images.set(id, pending)
    }
    const resource = await pending
    if (needPixels && !resource.pixels) {
        resource.pixels = extractPixels(resource.image)
    }
    return resource
}

export interface BuiltScene {
    group: Group;
    guiLight: 'front' | 'side';
    warnings: string[];
    update?: (elapsedSeconds: number) => void;
    dispose: () => void
}

export async function buildModelScene(request: PreviewRequest, gui = false): Promise<BuiltScene> {
    const group = new Group()
    const textures = new Map<string, Texture>()
    const materials: (MeshBasicMaterial | MeshLambertMaterial | ShaderMaterial)[] = []
    const geometries: BufferGeometry[] = []
    const warnings: string[] = []
    const dispose = () => {
        textures.forEach(t => t.dispose());
        materials.forEach(m => m.dispose());
        geometries.forEach(g => g.dispose())
    }
    try {
        let models: { model: ResolvedModel; quads: Quad[] }[] = []
        let isWindChimeBlock = false
        let windChimeBlockParts: Awaited<ReturnType<typeof bakeWindChimeBlockParts>> | undefined
        if (request.kind === 'item') {
            const [ns, path] = request.id.split(':')
            let model = await modelResources.model(`${ns}:item/${path}`)
            // Item overrides in 1.21.1 use the last matching predicate set.
            const override = [...(model.overrides ?? [])].reverse().find(o => Object.entries(o.predicate).every(([key, value]) =>
                (request.predicates?.[key] ?? 0) >= value))
            if (override) model = await modelResources.model(override.model)
            if (model.overrides?.length && !request.predicates) warnings.push('物品 overrides 使用默认谓词值 0。')
            let quads: Quad[] = []
            if (request.id === 'shadowsandpetals:wind_chime') {
                const baked = await bakeWindChimeItem(modelResources, request.properties)
                quads = baked.quads
                model = {...model, render_type: baked.renderType}
            } else if (model.builtinEntity) {
                const state = await modelResources.blockstate(request.id)
                const fallbackProps = state.variants?.[''] ? {} : (() => {
                    const firstKey = Object.keys(state.variants ?? {})[0] ?? ''
                    const out: Record<string, string> = {}
                    for (const part of firstKey.split(',')) {
                        if (!part) continue
                        const [k = '', v = ''] = part.split('=')
                        out[k] = v.split('|')[0] ?? ''
                    }
                    return out
                })()
                const variants = selectBlockModels(state, fallbackProps, request.seed)
                const variant = variants[0]
                if (!variant) throw new Error(`builtin/entity 缺少回退方块模型：${request.id}`)
                const blockModel = await modelResources.model(variant.model)
                quads = blockModel.loader === 'neoforge:obj'
                    ? await bakeObjModel(blockModel, modelResources, variant)
                    : bakeElements(blockModel, variant)
                // Preserve item display transforms and gui_light from the builtin/entity item model.
                model = {
                    ...blockModel,
                    display: {...blockModel.display, ...model.display},
                    gui_light: model.gui_light ?? blockModel.gui_light,
                }
            } else if (model.loader === 'shadowsandpetals:curtain') {
                const baked = await bakeCurtainModel(model, modelResources)
                quads = baked.quads
                model = {
                    ...model,
                    display: baked.display,
                    gui_light: baked.guiLight,
                }
            } else if (model.loader === 'neoforge:obj') {
                quads = await bakeObjModel(model, modelResources)
            } else if (model.generated) {
                const layerEntries: { index: number; id: string }[] = []
                for (let i = 0; i < 5; i++) {
                    if (!model.textures[`layer${i}`]) break
                    layerEntries.push({index: i, id: resolveTexture(model, `#layer${i}`)})
                }
                const loadedLayers = await Promise.all(
                    layerEntries.map(async entry => ({...entry, resource: await loadImage(entry.id, true)})),
                )
                for (const layer of loadedLayers) {
                    quads.push(...bakeGeneratedLayer(layer.id, layer.resource.pixels!, layer.index))
                }
            } else quads = bakeElements(model)
            models = [{model, quads}]
        } else if (request.id === 'shadowsandpetals:wind_chime') {
            isWindChimeBlock = true
            windChimeBlockParts = await bakeWindChimeBlockParts(modelResources, request.properties)
            models = [
                {model: windChimeBlockParts.bodyModel, quads: windChimeBlockParts.bodyQuads},
                {model: windChimeBlockParts.hangingModel, quads: windChimeBlockParts.hangingQuads},
            ]
        } else if (
            request.id === 'shadowsandpetals:rockery' &&
            request.properties?.size &&
            /^\d+_\d+_\d+$/.test(request.properties.size)
        ) {
            const model = await modelResources.model(`shadowsandpetals:block/rockery/${request.properties.size}`)
            const quads = await bakeObjModel(model, modelResources)
            models = [{model, quads}]
        } else {
            const state = await modelResources.blockstate(request.id)
            models = await Promise.all(selectBlockModels(state, request.properties ?? {}, request.seed).map(async variant => {
                const model = await modelResources.model(variant.model)
                let quads: Quad[]
                if (model.loader === 'shadowsandpetals:curtain') {
                    quads = (await bakeCurtainModel(model, modelResources, request.properties, variant)).quads
                } else if (model.loader === 'neoforge:obj') {
                    quads = await bakeObjModel(model, modelResources, variant)
                } else {
                    quads = bakeElements(model, variant)
                }
                if (model.id === 'shadowsandpetals:block/teapot/copper/main') {
                    const lidModel = await modelResources.model('shadowsandpetals:block/teapot/copper/lid')
                    quads = [...quads, ...bakeElements(lidModel, variant)]
                }
                return {model, quads}
            }))
        }
        if (!models.some(m => m.quads.length)) throw new Error('当前状态没有可绘制的模型面')
        const requiredTextures = new Set<string>()
        for (const {quads} of models) {
            for (const quad of quads) requiredTextures.add(quad.texture)
        }
        const loadedImages = new Map<string, ImageResource>()
        await Promise.all(Array.from(requiredTextures, async texId => {
            loadedImages.set(texId, await loadImage(texId, false))
        }))
        const buildPartGroup = (model: ResolvedModel, quads: Quad[]): Group => {
            const part = new Group()
            const layer: RenderLayer = request.layer ?? (model.render_type?.includes('translucent') ? 'translucent' : model.render_type?.includes('cutout') || model.generated ? 'cutout' : 'solid')
            const buckets = new Map<string, Quad[]>()
            for (const quad of quads) {
                const key = `${quad.texture}|${quad.tintIndex}|${quad.shade}`
                buckets.set(key, [...(buckets.get(key) ?? []), quad])
            }
            for (const bucket of buckets.values()) {
                const first = bucket[0]!
                let texture = textures.get(first.texture)
                if (!texture) {
                    texture = new Texture(loadedImages.get(first.texture)!.image)
                    texture.magFilter = NearestFilter;
                    texture.minFilter = NearestFilter;
                    texture.generateMipmaps = false
                    texture.colorSpace = gui ? NoColorSpace : SRGBColorSpace;
                    texture.needsUpdate = true
                    textures.set(first.texture, texture)
                }
                const positions: number[] = [], uv: number[] = []
                for (const quad of bucket) for (const index of [0, 1, 2, 0, 2, 3]) {
                    positions.push(...quad.positions[index]!);
                    uv.push(quad.uv[index]![0] / 16, 1 - quad.uv[index]![1] / 16)
                }
                const geometry = new BufferGeometry()
                geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
                geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
                geometry.computeVertexNormals();
                geometries.push(geometry)
                const tint = first.tintIndex >= 0 ? request.tints?.[first.tintIndex] ?? '#ffffff' : '#ffffff'
                let material: MeshBasicMaterial | MeshLambertMaterial | ShaderMaterial
                if (gui) {
                    material = createMinecraftGuiMaterial({
                        map: texture,
                        tint,
                        layer,
                        guiLight: model.gui_light ?? 'side',
                    })
                } else {
                    const color = new Color(tint)
                    const settings = {
                        map: texture,
                        color,
                        transparent: layer === 'translucent',
                        opacity: 1,
                        depthWrite: layer !== 'translucent',
                        alphaTest: layer === 'cutout' ? .1 : 0
                    }
                    material = !first.shade ? new MeshBasicMaterial(settings) : new MeshLambertMaterial(settings)
                }
                materials.push(material)
                const mesh = new Mesh(geometry, material)
                mesh.renderOrder = model.generated ? Math.max(0, first.tintIndex) : 0
                part.add(mesh)
            }
            if (gui) {
                const transform = model.display.gui
                if (transform) {
                    const rotation = transform.rotation ?? [0, 0, 0]
                    part.rotation.set(...rotation.map(v => v * Math.PI / 180) as [number, number, number], 'XYZ')
                    part.scale.fromArray(transform.scale ?? [1, 1, 1])
                    part.position.fromArray(transform.translation ?? [0, 0, 0]).divideScalar(16)
                }
            }
            return part
        }
        let update: ((elapsedSeconds: number) => void) | undefined
        if (isWindChimeBlock && windChimeBlockParts) {
            const bodyPivot = new Group()
            bodyPivot.position.set(0, 0.5, 0)
            const bodyMeshGroup = buildPartGroup(windChimeBlockParts.bodyModel, windChimeBlockParts.bodyQuads)
            bodyMeshGroup.position.set(0, -0.5, 0)
            bodyPivot.add(bodyMeshGroup)

            const vanePivot = new Group()
            vanePivot.position.set(...computeWindChimeVaneAnchor(0, 0))
            const hangingMeshGroup = buildPartGroup(windChimeBlockParts.hangingModel, windChimeBlockParts.hangingQuads)
            hangingMeshGroup.position.set(0, -0.5, 0)
            vanePivot.add(hangingMeshGroup)

            group.add(bodyPivot, vanePivot)
            const degToRad = Math.PI / 180
            update = (elapsedSeconds: number) => {
                const pose = sampleWindChimePose(elapsedSeconds)
                bodyPivot.rotation.set(pose.bodyX * degToRad, pose.bodyTwist * degToRad, pose.bodyZ * degToRad, 'XZY')
                vanePivot.position.set(...computeWindChimeVaneAnchor(pose.bodyX, pose.bodyZ))
                vanePivot.rotation.set(pose.vaneX * degToRad, pose.vaneTwist * degToRad, pose.vaneZ * degToRad, 'XZY')
            }
        } else {
            for (const {model, quads} of models) {
                group.add(buildPartGroup(model, quads))
            }
        }
        // Bounds are intentionally not fitted in GUI mode: display.gui determines item scale.
        group.userData.vertexCount = geometries.reduce((n, g) => n + g.getAttribute('position').count, 0)
        return {group, guiLight: models[0]?.model.gui_light ?? 'side', warnings, update, dispose}
    } catch (error) {
        dispose();
        throw error
    }
}

import {Euler, Matrix4, Quaternion, Vector3} from 'three'
import type {Quad} from './geometry'
import {ModelResources, resourceId, resolveTexture} from './resources'
import type {ModelVariant, ResolvedModel, Vec3} from './types'

export interface MtlMaterial {
    mapKd?: string
    emissive: boolean
}

export function parseMtl(text: string): Map<string, MtlMaterial> {
    const materials = new Map<string, MtlMaterial>()
    let current: MtlMaterial | undefined

    for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#')) continue
        const spaceIdx = line.search(/\s/)
        const key = (spaceIdx === -1 ? line : line.slice(0, spaceIdx)).toLowerCase()
        const rest = spaceIdx === -1 ? '' : line.slice(spaceIdx + 1).trim()

        if (key === 'newmtl') {
            current = {emissive: false}
            materials.set(rest, current)
        } else if (current && key === 'map_kd' && rest) {
            current.mapKd = rest
        } else if (current && key === 'ka' && rest) {
            const parts = rest.split(/\s+/).map(Number)
            if (parts.length >= 3 && parts[0]! >= 0.9 && parts[1]! >= 0.9 && parts[2]! >= 0.9) {
                current.emissive = true
            }
        }
    }

    return materials
}

function objResourcePath(id: string): string {
    const [ns, rel] = resourceId(id).split(':')
    return `assets/${ns}/${rel}`
}

function dirnamePosix(p: string): string {
    const idx = p.lastIndexOf('/')
    return idx === -1 ? '' : p.slice(0, idx)
}

function joinPosix(dir: string, file: string): string {
    return dir ? `${dir}/${file}` : file
}

function resolveObjIndex(raw: string | undefined, length: number): number {
    if (!raw) return -1
    const n = Number.parseInt(raw, 10)
    if (!Number.isFinite(n) || n === 0) return -1
    return n > 0 ? n - 1 : length + n
}

const radians = (degrees: number) => (degrees * Math.PI) / 180

function buildModelTransformMatrix(model: ResolvedModel): Matrix4 | null {
    const tr = model.transform
    if (!tr) return null

    const matrix = new Matrix4()
    const translation = tr.translation ?? [0, 0, 0]
    const scale = tr.scale ?? [1, 1, 1]

    const leftQuat = tr.left_rotation
        ? new Quaternion(...tr.left_rotation)
        : tr.rotation
            ? new Quaternion().setFromEuler(
                new Euler(radians(tr.rotation[0]), radians(tr.rotation[1]), radians(tr.rotation[2]), 'XYZ'),
            )
            : new Quaternion()

    const rightQuat = tr.right_rotation
        ? new Quaternion(...tr.right_rotation)
        : new Quaternion()

    const mT = new Matrix4().makeTranslation(translation[0], translation[1], translation[2])
    const mL = new Matrix4().makeRotationFromQuaternion(leftQuat)
    const mS = new Matrix4().makeScale(scale[0], scale[1], scale[2])
    const mR = new Matrix4().makeRotationFromQuaternion(rightQuat)

    matrix.multiply(mT).multiply(mL).multiply(mS).multiply(mR)
    return matrix
}

export async function bakeObjModel(
    model: ResolvedModel,
    resources: ModelResources,
    variant: Partial<ModelVariant> = {},
): Promise<Quad[]> {
    if (!model.model) {
        throw new Error(`OBJ 模型 ${model.id} 缺少 model 字段`)
    }

    const objPath = objResourcePath(model.model)
    const objDir = dirnamePosix(objPath)
    const objText = await resources.text(objPath)

    const materials = new Map<string, MtlMaterial>()
    const vertices: Vec3[] = []
    const texCoords: [number, number][] = []
    const mtlFiles: string[] = []
    const rawFaces: { material: string; verts: { v: number; vt: number }[] }[] = []

    let currentMaterial = ''

    for (const rawLine of objText.split(/\r?\n/)) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#')) continue
        const parts = line.split(/\s+/)
        const cmd = parts[0]

        if (cmd === 'mtllib' && parts[1]) {
            mtlFiles.push(parts.slice(1).join(' '))
        } else if (cmd === 'usemtl') {
            currentMaterial = parts.slice(1).join(' ')
        } else if (cmd === 'v' && parts.length >= 4) {
            vertices.push([Number(parts[1]), Number(parts[2]), Number(parts[3])])
        } else if (cmd === 'vt' && parts.length >= 3) {
            texCoords.push([Number(parts[1]), Number(parts[2])])
        } else if (cmd === 'f' && parts.length >= 4) {
            const verts: { v: number; vt: number }[] = []
            for (let i = 1; i < parts.length; i++) {
                const token = parts[i]!.split('/')
                const vIdx = resolveObjIndex(token[0], vertices.length)
                const vtIdx = resolveObjIndex(token[1], texCoords.length)
                if (vIdx >= 0 && vIdx < vertices.length) {
                    verts.push({v: vIdx, vt: vtIdx})
                }
            }
            if (verts.length >= 3) {
                rawFaces.push({material: currentMaterial, verts})
            }
        }
    }

    for (const mtlFile of mtlFiles) {
        const mtlText = await resources.text(joinPosix(objDir, mtlFile))
        for (const [name, mat] of parseMtl(mtlText)) {
            materials.set(name, mat)
        }
    }

    const modelTransform = buildModelTransformMatrix(model)
    const center = new Vector3(0.5, 0.5, 0.5)
    const stateRotation = new Matrix4()
        .makeRotationY(radians(-(variant.y ?? 0)))
        .multiply(new Matrix4().makeRotationX(radians(-(variant.x ?? 0))))

    const flipV = model.flip_v === true
    const shadeQuads = model.shade_quads !== false
    const emissiveAmbient = model.emissive_ambient !== false

    const transformPoint = (raw: Vec3): Vec3 => {
        const p = new Vector3(raw[0], raw[1], raw[2])
        if (modelTransform) p.applyMatrix4(modelTransform)
        p.sub(center).applyMatrix4(stateRotation)
        return [p.x, p.y, p.z]
    }

    const mapUv = (vtIdx: number): [number, number] => {
        if (vtIdx < 0 || vtIdx >= texCoords.length) return [0, 0]
        const [u, v] = texCoords[vtIdx]!
        return [u * 16, (flipV ? 1 - v : v) * 16]
    }

    const quads: Quad[] = []
    const resolvedTexCache = new Map<string, string>()

    for (const face of rawFaces) {
        const mat = materials.get(face.material)
        if (!mat?.mapKd) continue

        let texture = resolvedTexCache.get(mat.mapKd)
        if (!texture) {
            texture = resolveTexture(model, mat.mapKd)
            resolvedTexCache.set(mat.mapKd, texture)
        }

        const shade = shadeQuads && !(emissiveAmbient && mat.emissive)
        const verts = face.verts

        if (verts.length === 4) {
            quads.push({
                positions: verts.map(fv => transformPoint(vertices[fv.v]!)),
                uv: verts.map(fv => mapUv(fv.vt)),
                texture,
                tintIndex: -1,
                shade,
            })
        } else {
            // Fan-triangulate triangles and n-gons into degenerate 4-vertex quads compatible with scene.ts.
            const v0 = verts[0]!
            const p0 = transformPoint(vertices[v0.v]!)
            const uv0 = mapUv(v0.vt)
            for (let i = 1; i < verts.length - 1; i++) {
                const v1 = verts[i]!
                const v2 = verts[i + 1]!
                const p1 = transformPoint(vertices[v1.v]!)
                const p2 = transformPoint(vertices[v2.v]!)
                const uv1 = mapUv(v1.vt)
                const uv2 = mapUv(v2.vt)
                quads.push({
                    positions: [p0, p1, p2, p2],
                    uv: [uv0, uv1, uv2, uv2],
                    texture,
                    tintIndex: -1,
                    shade,
                })
            }
        }
    }

    return quads
}

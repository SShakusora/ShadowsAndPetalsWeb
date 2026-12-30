export type Vec3 = [number, number, number]
export type Direction = 'down' | 'up' | 'north' | 'south' | 'west' | 'east'
export type RenderLayer = 'solid' | 'cutout' | 'translucent'

export interface DisplayTransform {
    rotation?: Vec3;
    translation?: Vec3;
    scale?: Vec3
}

export interface ModelFace {
    texture: string
    uv?: [number, number, number, number]
    rotation?: number
    tintindex?: number
    cullface?: Direction
}

export interface ModelElement {
    from: Vec3
    to: Vec3
    rotation?: { origin: Vec3; axis: 'x' | 'y' | 'z'; angle: number; rescale?: boolean }
    shade?: boolean
    faces: Partial<Record<Direction, ModelFace>>
}

export interface ModelTransform {
    translation?: Vec3
    scale?: Vec3
    rotation?: Vec3
    left_rotation?: [number, number, number, number]
    right_rotation?: [number, number, number, number]
    origin?: string
}

export interface ModelJson {
    parent?: string
    textures?: Record<string, string>
    elements?: ModelElement[]
    display?: Record<string, DisplayTransform>
    gui_light?: 'front' | 'side'
    ambientocclusion?: boolean
    render_type?: string
    loader?: string
    model?: string
    flip_v?: boolean
    emissive_ambient?: boolean
    shade_quads?: boolean
    transform?: ModelTransform
    size?: 'curtain' | 'long_curtain' | 'large_curtain'
    color?: string
    item?: boolean
    overrides?: { predicate: Record<string, number>; model: string }[]
}

export interface ResolvedModel extends ModelJson {
    id: string
    textures: Record<string, string>
    elements: ModelElement[]
    display: Record<string, DisplayTransform>
    generated: boolean
    builtinEntity?: boolean
}

export interface ModelVariant {
    model: string;
    x?: number;
    y?: number;
    uvlock?: boolean;
    weight?: number
}

export type StateCondition = { OR?: StateCondition[]; AND?: StateCondition[] } & Record<string, unknown>

export interface BlockstateJson {
    variants?: Record<string, ModelVariant | ModelVariant[]>
    multipart?: { when?: StateCondition; apply: ModelVariant | ModelVariant[] }[]
}

export interface CatalogEntry {
    id: string
    name: string
    kind: 'block' | 'item'
    layer?: RenderLayer
    properties?: Record<string, string>
    tints?: Record<number, string>
    note?: string
}

export interface ResourceManifest {
    minecraftVersion: string
    hash: string
    files: string[]
    catalog: CatalogEntry[]
    warnings: string[]
}

export interface PreviewRequest {
    id: string
    kind: 'block' | 'item'
    properties?: Record<string, string>
    seed?: number
    tints?: Record<number, string>
    predicates?: Record<string, number>
    layer?: RenderLayer
}

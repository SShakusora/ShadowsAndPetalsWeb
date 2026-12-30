import type {BlockstateJson, ModelJson, ResolvedModel} from './types'
import {MODELS_BUNDLE_PATH} from './bundleManifest.generated'

interface ModelsBundle {
    json: Record<string, unknown>
    text: Record<string, string>
}

export function resourceId(value: string): string {
    const id = value.includes(':') ? value : `minecraft:${value}`
    if (!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id) || id.includes('..')) throw new Error(`无效的资源 ID：${value}`)
    return id
}

export function assetPath(id: string, type: 'models' | 'textures' | 'blockstates', extension = 'json'): string {
    const [namespace, path] = resourceId(id).split(':')
    return `assets/${namespace}/${type}/${path}.${extension}`
}

export class ModelResources {
    readonly base: string
    private jsonCache = new Map<string, Promise<unknown>>()
    private textCache = new Map<string, Promise<string>>()
    private models = new Map<string, Promise<ResolvedModel>>()
    private read?: (path: string) => Promise<unknown>
    private readText?: (path: string) => Promise<string>
    private bundlePromise?: Promise<ModelsBundle | null>

    constructor(
        base = `${import.meta.env?.BASE_URL ?? "/"}mc/`,
        read?: (path: string) => Promise<unknown>,
        readText?: (path: string) => Promise<string>,
    ) {
        this.base = base
        this.read = read
        this.readText = readText
    }

    private loadBundle(): Promise<ModelsBundle | null> {
        if (this.read || this.readText) return Promise.resolve(null)
        if (!this.bundlePromise) {
            this.bundlePromise = fetch(this.base + MODELS_BUNDLE_PATH)
                .then(async response => {
                    if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null
                    const data = await response.json() as Partial<ModelsBundle>
                    if (!data || typeof data.json !== 'object' || typeof data.text !== 'object') return null
                    return data as ModelsBundle
                })
                .catch(() => null)
        }
        return this.bundlePromise
    }

    async text(path: string): Promise<string> {
        let pending = this.textCache.get(path)
        if (!pending) {
            pending = this.readText
                ? this.readText(path)
                : this.loadBundle().then(async bundle => {
                    if (bundle && Object.prototype.hasOwnProperty.call(bundle.text, path)) {
                        return bundle.text[path]!
                    }
                    const response = await fetch(this.base + path)
                    if (!response.ok) throw new Error(`缺少资源：${path}`)
                    return response.text()
                })
            this.textCache.set(path, pending)
            pending.catch(() => this.textCache.delete(path))
        }
        return pending
    }

    async json<T>(path: string): Promise<T> {
        let pending = this.jsonCache.get(path)
        if (!pending) {
            pending = this.read
                ? this.read(path)
                : this.loadBundle().then(async bundle => {
                    if (bundle && Object.prototype.hasOwnProperty.call(bundle.json, path)) {
                        return bundle.json[path]!
                    }
                    const response = await fetch(this.base + path)
                    if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw new Error(`缺少资源：${path}`)
                    return response.json()
                })
            this.jsonCache.set(path, pending)
            pending.catch(() => this.jsonCache.delete(path))
        }
        return pending as Promise<T>
    }

    blockstate(id: string): Promise<BlockstateJson> {
        return this.json(assetPath(id, 'blockstates'))
    }

    async model(value: string, chain: string[] = []): Promise<ResolvedModel> {
        const id = resourceId(value)
        if (chain.includes(id)) throw new Error(`模型 parent 循环：${[...chain, id].join(' → ')}`)
        // Recursive resolutions have their own chain. Only cache complete root requests to avoid A↔B promise deadlocks.
        if (!chain.length) {
            let pending = this.models.get(id)
            if (!pending) {
                pending = this.resolve(id, [])
                this.models.set(id, pending)
                pending.catch(() => this.models.delete(id))
            }
            return pending
        }
        return this.resolve(id, chain)
    }

    private async resolve(id: string, chain: string[]): Promise<ResolvedModel> {
        if (id === 'minecraft:builtin/generated') return {
            id,
            generated: true,
            textures: {},
            elements: [],
            display: {},
            gui_light: 'front'
        }
        if (id === 'minecraft:builtin/entity') return {
            id,
            generated: false,
            builtinEntity: true,
            textures: {},
            elements: [],
            display: {},
            gui_light: 'side',
        }
        if (id.startsWith('minecraft:builtin/')) throw new Error(`暂不支持内置特殊模型：${id}`)
        const own = await this.json<ModelJson>(assetPath(id, 'models'))
        if (own.loader && own.loader !== 'neoforge:obj' && own.loader !== 'shadowsandpetals:curtain') {
            throw new Error(`需要专用适配器的模型 loader：${own.loader}（${id}）`)
        }
        const parent = own.parent ? await this.model(own.parent, [...chain, id]) : undefined
        return {
            ...parent, ...own, id,
            generated: parent?.generated ?? false,
            builtinEntity: parent?.builtinEntity ?? false,
            loader: own.loader ?? parent?.loader,
            model: own.model ?? parent?.model,
            flip_v: own.flip_v ?? parent?.flip_v,
            emissive_ambient: own.emissive_ambient ?? parent?.emissive_ambient,
            shade_quads: own.shade_quads ?? parent?.shade_quads,
            transform: own.transform ?? parent?.transform,
            size: own.size ?? parent?.size,
            color: own.color ?? parent?.color,
            item: own.item ?? parent?.item,
            textures: {...parent?.textures, ...own.textures},
            elements: own.elements?.length ? own.elements : parent?.elements ?? [],
            display: {...parent?.display, ...own.display},
        }
    }
}

export function resolveTexture(model: ResolvedModel, reference: string): string {
    let value = reference
    const seen = new Set<string>()
    while (value.startsWith('#')) {
        if (seen.has(value)) throw new Error(`纹理引用循环：${model.id} ${[...seen, value].join(' → ')}`)
        seen.add(value)
        const next = model.textures[value.slice(1)]
        if (!next) throw new Error(`模型 ${model.id} 缺少纹理 ${value}`)
        value = next
    }
    return resourceId(value)
}

export const modelResources = new ModelResources()

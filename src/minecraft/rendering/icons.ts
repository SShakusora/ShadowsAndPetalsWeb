import {
    NoToneMapping,
    OrthographicCamera,
    Scene,
    SRGBColorSpace,
    WebGLRenderer
} from 'three'
import {registerIconRendererDisposer} from './iconLifecycle'
import {buildModelScene} from './scene'
import type {BuiltScene} from './scene'
import type {PreviewRequest} from '../models/types'

const MAX_PREP_CONCURRENCY = 6
const MAX_CACHE_ENTRIES = 512

let renderer: WebGLRenderer | undefined
let renderQueue: Promise<unknown> = Promise.resolve()
let activePreps = 0
const prepWaiters: (() => void)[] = []
const cache = new Map<string, Promise<string>>()
const objectUrls = new Map<string, string>()

function acquirePrepSlot(): Promise<void> {
    if (activePreps < MAX_PREP_CONCURRENCY) {
        activePreps++
        return Promise.resolve()
    }
    return new Promise(resolve => {
        prepWaiters.push(() => {
            activePreps++
            resolve()
        })
    })
}

function releasePrepSlot(): void {
    activePreps--
    const next = prepWaiters.shift()
    if (next) next()
}

function revokeKey(key: string): void {
    const objectUrl = objectUrls.get(key)
    if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
        objectUrls.delete(key)
    }
}

function exportCanvas(canvas: HTMLCanvasElement, key: string): Promise<string> {
    return new Promise(resolve => {
        if (typeof canvas.toBlob !== 'function') {
            resolve(canvas.toDataURL('image/png'))
            return
        }
        canvas.toBlob(blob => {
            if (!blob) {
                resolve(canvas.toDataURL('image/png'))
                return
            }
            const url = URL.createObjectURL(blob)
            revokeKey(key)
            objectUrls.set(key, url)
            resolve(url)
        }, 'image/png')
    })
}

function drawSceneToIcon(built: BuiltScene, size: number, key: string): Promise<string> {
    const job = renderQueue.then(async () => {
        try {
            renderer ??= new WebGLRenderer({alpha: true, antialias: false, preserveDrawingBuffer: true})
            renderer.outputColorSpace = SRGBColorSpace
            renderer.toneMapping = NoToneMapping
            renderer.setPixelRatio(1)
            renderer.setSize(size, size, false)
            renderer.setClearColor(0, 0)
            const scene = new Scene()
            scene.add(built.group)
            const camera = new OrthographicCamera(-.5, .5, .5, -.5, .01, 100)
            camera.position.set(0, 0, 10)
            camera.lookAt(0, 0, 0)
            renderer.render(scene, camera)
            return await exportCanvas(renderer.domElement, key)
        } finally {
            built.dispose()
        }
    })
    renderQueue = job.catch(() => {
    })
    return job
}

export function renderItemIcon(request: PreviewRequest, size = 64): Promise<string> {
    const key = JSON.stringify([request, size])
    const cached = cache.get(key)
    if (cached) {
        cache.delete(key)
        cache.set(key, cached)
        return cached
    }
    const pending = (async () => {
        let built: BuiltScene
        await acquirePrepSlot()
        try {
            built = await buildModelScene({...request, kind: 'item'}, true)
        } finally {
            releasePrepSlot()
        }
        return drawSceneToIcon(built, size, key)
    })()
    cache.set(key, pending)
    pending.catch(() => {
        cache.delete(key)
        revokeKey(key)
    })
    while (cache.size > MAX_CACHE_ENTRIES) {
        const oldest = cache.keys().next().value!
        cache.delete(oldest)
        revokeKey(oldest)
    }
    return pending
}

export function disposeIconRenderer() {
    renderer?.dispose()
    renderer?.forceContextLoss()
    renderer = undefined
    for (const key of objectUrls.keys()) revokeKey(key)
    cache.clear()
}

registerIconRendererDisposer(disposeIconRenderer)

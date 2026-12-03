import {
    AmbientLight,
    DirectionalLight,
    NoToneMapping,
    OrthographicCamera,
    Scene,
    SRGBColorSpace,
    WebGLRenderer
} from 'three'
import {buildModelScene} from './scene'
import type {PreviewRequest} from '../models/types'

let renderer: WebGLRenderer | undefined
let queue: Promise<unknown> = Promise.resolve()
const cache = new Map<string, Promise<string>>()

export function renderItemIcon(request: PreviewRequest, size = 64): Promise<string> {
    const key = JSON.stringify([request, size])
    const cached = cache.get(key)
    if (cached) {
        cache.delete(key);
        cache.set(key, cached);
        return cached
    }
    const pending = queue.then(async () => {
        renderer ??= new WebGLRenderer({alpha: true, antialias: false, preserveDrawingBuffer: true})
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.toneMapping = NoToneMapping
        renderer.setPixelRatio(1);
        renderer.setSize(size, size, false)
        renderer.setClearColor(0, 0)
        const built = await buildModelScene({...request, kind: 'item'}, true)
        try {
            const scene = new Scene()
            scene.add(built.group, new AmbientLight(0xffffff, 1.4))
            const light = new DirectionalLight(0xffffff, 2.2);
            light.position.set(-3, 5, 5);
            scene.add(light)
            const camera = new OrthographicCamera(-.5, .5, .5, -.5, .01, 100)
            camera.position.set(0, 0, 10);
            camera.lookAt(0, 0, 0)
            renderer.render(scene, camera)
            return renderer.domElement.toDataURL('image/png')
        } finally {
            built.dispose()
        }
    })
    queue = pending.catch(() => {
    })
    cache.set(key, pending)
    pending.catch(() => cache.delete(key))
    if (cache.size > 512) cache.delete(cache.keys().next().value!)
    return pending
}

export function disposeIconRenderer() {
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer = undefined;
    cache.clear()
}

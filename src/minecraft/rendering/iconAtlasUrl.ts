import {ICON_ATLAS} from './iconAtlas.generated'

let cachedUrl: string | undefined

function supportsWebp(): boolean {
    if (typeof document === 'undefined') return true
    try {
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        return canvas.toDataURL('image/webp').startsWith('data:image/webp')
    } catch {
        return false
    }
}

export function getIconAtlasUrl(): string {
    if (!cachedUrl) {
        const base = import.meta.env?.BASE_URL ?? '/'
        const file = supportsWebp() ? ICON_ATLAS.webp : ICON_ATLAS.png
        cachedUrl = `${base}mc/${file}`
    }
    return cachedUrl
}

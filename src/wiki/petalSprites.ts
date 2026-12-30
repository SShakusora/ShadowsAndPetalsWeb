import framesData from './generated/petals-sheet.json'
import sheetUrl from './generated/petals-sheet.png'

export interface PetalSpriteFrame {
    x: number
    y: number
    w: number
    h: number
}

export interface PetalSpriteSheet {
    image: HTMLImageElement
    frames: readonly PetalSpriteFrame[]
}

const frames = framesData as PetalSpriteFrame[]
let pendingSheet: Promise<PetalSpriteSheet | null> | undefined

export function loadPetalSpriteSheet(): Promise<PetalSpriteSheet | null> {
    if (!pendingSheet) {
        pendingSheet = new Promise<PetalSpriteSheet | null>(resolve => {
            const image = new Image()
            image.onload = () => resolve({image, frames})
            image.onerror = () => {
                pendingSheet = undefined
                resolve(null)
            }
            image.src = sheetUrl
        })
    }
    return pendingSheet
}

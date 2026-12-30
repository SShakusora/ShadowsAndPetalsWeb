import type {PreparedFont} from '../fonts/font'
import {textComponent, wrapRuns} from './layout'
import type {TooltipComponent, TooltipElement} from './types'

export type TooltipAdapter = (data: unknown, font: PreparedFont, maxWidth: number, alt: string) => Promise<TooltipComponent>
const adapters = new Map<string, TooltipAdapter>()

/** Return an unregister callback. Custom data must be validated by its adapter. */
export function registerTooltipAdapter(type: string, adapter: TooltipAdapter): () => void {
    adapters.set(type, adapter)
    return () => {
        if (adapters.get(type) === adapter) adapters.delete(type)
    }
}

export async function customComponent(element: Extract<TooltipElement, {
    kind: 'custom'
}>, font: PreparedFont, width: number): Promise<TooltipComponent> {
    const adapter = adapters.get(element.type)
    if (adapter) return adapter(element.data, font, width, element.alt)
    const lines = wrapRuns([{text: element.alt, style: {color: '#aaaaaa'}}], font, width)
    const parts = lines.map(line => textComponent(line, font))
    return {
        width: Math.max(0, ...parts.map(p => p.width)), height: parts.length * 10, alt: element.alt,
        renderText: (ctx, x, y, time) => parts.forEach((p, i) => p.renderText(ctx, x, y + i * 10, time)),
        renderImage: () => {
        },
    }
}

registerTooltipAdapter('image', async (data, _font, maxWidth, alt) => {
    if (!data || typeof data !== 'object') throw new Error('图片 Tooltip 数据无效')
    const value = data as { src?: string; width?: number; height?: number }
    if (typeof value.src !== 'string' || !Number.isFinite(value.width) || !Number.isFinite(value.height)
        || value.width! <= 0 || value.height! <= 0 || value.width! > 2048 || value.height! > 2048) throw new Error('图片 Tooltip 尺寸无效')
    const url = new URL(value.src, document.baseURI)
    if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol)) throw new Error('Tooltip 图片应使用同源资源')
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const result = new Image()
        result.onload = () => resolve(result)
        result.onerror = () => reject(new Error('Tooltip 图片加载失败'))
        result.src = url.href
    })
    const factor = Math.min(1, maxWidth / value.width!)
    const width = Math.max(1, Math.floor(value.width! * factor)),
        height = Math.max(1, Math.ceil(value.height! * factor))
    return {
        width, height: height + 4, alt, renderText: () => {
        },
        renderImage: (ctx, x, y) => ctx.drawImage(image, x, y, width, height)
    }
})

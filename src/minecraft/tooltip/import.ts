import type {ItemTooltipData, TooltipElement, TooltipStyle} from './types'

function record(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value)
}

/** Validate the shared client-export/manual JSON boundary, without running arbitrary component code. */
export function parseTooltipData(value: unknown): ItemTooltipData {
    if (!record(value) || value.schemaVersion !== 1 || typeof value.locale !== 'string'
        || !['manual', 'client-export'].includes(String(value.source))) throw new Error('不支持的 Tooltip 数据格式')
    const elements = (list: unknown): TooltipElement[] => {
        if (!Array.isArray(list) || list.length > 2048) throw new Error('Tooltip 组件列表无效')
        return list.map((element): TooltipElement => {
            if (!record(element)) throw new Error('Tooltip 组件无效')
            if (element.kind === 'text' && Array.isArray(element.runs)) {
                return {
                    kind: 'text', runs: element.runs.map((run: unknown) => {
                        if (!record(run) || typeof run.text !== 'string' || !record(run.style)) throw new Error('Tooltip 文本无效')
                        const style: TooltipStyle = {}
                        for (const key of ['bold', 'italic', 'underlined', 'strikethrough', 'obfuscated'] as const) {
                            if (run.style[key] !== undefined) {
                                if (typeof run.style[key] !== 'boolean') throw new Error('Tooltip 样式无效')
                                style[key] = run.style[key]
                            }
                        }
                        for (const key of ['color', 'font'] as const) {
                            if (run.style[key] !== undefined) {
                                if (typeof run.style[key] !== 'string') throw new Error('Tooltip 字体或颜色无效')
                                style[key] = run.style[key]
                            }
                        }
                        return {text: run.text, style}
                    })
                }
            }
            if (element.kind === 'custom' && typeof element.type === 'string' && typeof element.alt === 'string') {
                return {kind: 'custom', type: element.type, data: element.data, alt: element.alt}
            }
            throw new Error('不支持的 Tooltip 组件')
        })
    }
    const result: ItemTooltipData = {
        schemaVersion: 1,
        locale: value.locale,
        source: value.source as ItemTooltipData['source'],
        elements: elements(value.elements)
    }
    for (const key of ['advanced', 'shift', 'control'] as const) if (value[key] !== undefined) result[key] = elements(value[key])
    if (value.theme !== undefined) {
        if (!record(value.theme)) throw new Error('Tooltip 主题无效')
        result.theme = {}
        for (const key of ['backgroundStart', 'backgroundEnd', 'borderStart', 'borderEnd'] as const) {
            const color = value.theme[key]
            if (color !== undefined) {
                if (typeof color !== 'number' || !Number.isInteger(color)) throw new Error('Tooltip 主题颜色无效')
                result.theme[key] = color >>> 0
            }
        }
    }
    return result
}

export async function loadTooltipData(url: string, signal?: AbortSignal): Promise<ItemTooltipData> {
    const response = await fetch(url, {signal})
    if (!response.ok) throw new Error('物品说明加载失败')
    return parseTooltipData(await response.json())
}

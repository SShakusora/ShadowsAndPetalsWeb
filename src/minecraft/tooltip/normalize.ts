import type {ItemTooltipData, TooltipContext, TooltipElement, TooltipRun, TooltipStyle} from './types'

export const chatColors: Record<string, string> = {
    black: '#000000', dark_blue: '#0000aa', dark_green: '#00aa00', dark_aqua: '#00aaaa',
    dark_red: '#aa0000', dark_purple: '#aa00aa', gold: '#ffaa00', gray: '#aaaaaa',
    dark_gray: '#555555', blue: '#5555ff', green: '#55ff55', aqua: '#55ffff',
    red: '#ff5555', light_purple: '#ff55ff', yellow: '#ffff55', white: '#ffffff',
}

export type TextComponent = string | number | boolean | TextComponent[] | (TooltipStyle & {
    text?: string
    translate?: string
    fallback?: string
    with?: TextComponent[]
    extra?: TextComponent[]
})

// Component trees stay outside the layout layer. Explicit false overrides inherited true.
export function componentRuns(value: TextComponent, language: Record<string, string> = {}, inherited: TooltipStyle = {}): TooltipRun[] {
    if (Array.isArray(value)) {
        if (!value.length) return []
        const first = value[0]!
        const base = typeof first === 'object' && !Array.isArray(first) ? styleOf(first, inherited) : inherited
        return value.flatMap((part, i) => componentRuns(part, language, i === 0 ? inherited : base))
    }
    if (typeof value !== 'object') return [{text: String(value), style: {...inherited}}]
    const style = styleOf(value, inherited)
    let result: TooltipRun[]
    if (value.translate !== undefined) {
        const template = language[value.translate] ?? value.fallback ?? value.translate
        let offset = 0, sequential = 0
        result = []
        for (const match of template.matchAll(/%(?:(\d+)\$)?([s%])/g)) {
            if (match.index! > offset) result.push({text: template.slice(offset, match.index), style})
            if (match[2] === '%') result.push({text: '%', style})
            else {
                const index = match[1] ? Number(match[1]) - 1 : sequential++
                const arg = value.with?.[index]
                result.push(...(arg === undefined ? [{text: match[0], style}] : componentRuns(arg, language, style)))
            }
            offset = match.index! + match[0].length
        }
        result.push({text: template.slice(offset), style})
    } else if (value.text !== undefined) result = [{text: value.text, style}]
    else throw new Error('此 Component 需要游戏上下文解析；请提供 text 或 translate')
    return result.concat((value.extra ?? []).flatMap(part => componentRuns(part, language, style)))
}

function styleOf(value: TooltipStyle, inherited: TooltipStyle): TooltipStyle {
    const result = {...inherited}
    for (const key of ['color', 'bold', 'italic', 'underlined', 'strikethrough', 'obfuscated', 'font'] as const) {
        if (value[key] !== undefined) Object.assign(result, {[key]: value[key]})
    }
    if (result.color) result.color = chatColors[result.color] ?? result.color
    return result
}

export function textElement(value: TextComponent, language?: Record<string, string>): TooltipElement {
    return {kind: 'text', runs: componentRuns(value, language)}
}

export function tooltipText(elements: TooltipElement[]): string {
    return elements.map(e => e.kind === 'text' ? e.runs.map(r => r.text).join('') : e.alt).join('\n')
}

export function activeElements(data: ItemTooltipData, context: TooltipContext): TooltipElement[] {
    // Empty base is an explicit hidden tooltip, even when optional variants exist.
    if (!data.elements.length) return []
    return [...data.elements, ...(context.shift ? data.shift ?? [] : []),
        ...(context.control ? data.control ?? [] : []), ...(context.advanced ? data.advanced ?? [] : [])]
}

export function nameTooltip(name: string): ItemTooltipData {
    return {schemaVersion: 1, locale: 'zh_cn', source: 'manual', elements: [textElement(name)]}
}

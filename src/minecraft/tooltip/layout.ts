import type {MeasuringFont, PreparedFont} from '../fonts/font'
import type {TooltipComponent, TooltipLayout, TooltipRun} from './types'

/** Preserve styles across lines, wrap at spaces where possible, split long words. */
export function wrapRuns(runs: TooltipRun[], font: MeasuringFont, maxWidth: number): TooltipRun[][] {
    const limit = Math.max(1, maxWidth)
    const chars = runs.flatMap(run => Array.from(run.text.replace(/\r\n?/g, '\n'), char => ({char, style: run.style})))
    const lines: typeof chars[] = []
    let line: typeof chars = [], width = 0
    const measure = (parts: typeof chars) => parts.reduce((sum, p) => sum + font.advance(p.char, p.style), 0)
    for (const part of chars) {
        if (part.char === '\n') {
            lines.push(line);
            line = [];
            width = 0;
            continue
        }
        const advance = font.advance(part.char, part.style)
        if (width + advance > limit && line.length) {
            const space = line.map(p => p.char).lastIndexOf(' ')
            if (part.char === ' ') {
                lines.push(line);
                line = [];
                width = 0;
                continue
            }
            if (space >= 0) {
                lines.push(line.slice(0, space));
                line = line.slice(space + 1);
                width = measure(line)
            } else {
                lines.push(line);
                line = [];
                width = 0
            }
            if (line.length && width + advance > limit) {
                lines.push(line);
                line = [];
                width = 0
            }
        }
        line.push(part);
        width += advance
    }
    lines.push(line)
    return lines.map(parts => {
        const result: TooltipRun[] = []
        for (const part of parts) {
            const previous = result.at(-1)
            if (previous?.style === part.style) previous.text += part.char
            else result.push({text: part.char, style: part.style})
        }
        return result
    })
}

export function textComponent(runs: TooltipRun[], font: PreparedFont): TooltipComponent {
    return {
        width: font.measure(runs), height: 10, alt: runs.map(r => r.text).join(''),
        animated: runs.some(r => r.style.obfuscated),
        renderText: (ctx, x, y, time) => font.draw(ctx, runs, x, y, time),
        renderImage: () => {
        },
    }
}

export function measureComponents(components: TooltipComponent[]): TooltipLayout {
    let y = 0
    return {
        width: Math.max(0, ...components.map(c => c.width)),
        height: Math.max(0, components.reduce((sum, c) => sum + c.height, 0) - (components.length === 1 ? 2 : 0)),
        components: components.map((component, index) => {
            const position = y
            y += component.height + (index === 0 ? 2 : 0)
            return {component, y: position}
        }),
        animated: components.some(c => c.animated),
    }
}

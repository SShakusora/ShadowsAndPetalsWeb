import type {TooltipLayout, TooltipTheme} from './types'

export const defaultTheme: TooltipTheme = {
    backgroundStart: 0xf0100010, backgroundEnd: 0xf0100010,
    borderStart: 0x505000ff, borderEnd: 0x5028007f,
}

export function argb(color: number): string {
    return `rgba(${(color >>> 16) & 255},${(color >>> 8) & 255},${color & 255},${(color >>> 24) / 255})`
}

/** (x,y) is the content origin, not the outside border. */
export function paintBackground(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, theme = defaultTheme): void {
    const i = x - 3, j = y - 3, k = width + 6, l = height + 6
    const gradient = (top: number, bottom: number, sy: number, h: number) => {
        const g = ctx.createLinearGradient(0, sy, 0, sy + h)
        g.addColorStop(0, argb(top));
        g.addColorStop(1, argb(bottom))
        return g
    }
    ctx.fillStyle = argb(theme.backgroundStart);
    ctx.fillRect(i, j - 1, k, 1)
    ctx.fillStyle = argb(theme.backgroundEnd);
    ctx.fillRect(i, j + l, k, 1)
    ctx.fillStyle = gradient(theme.backgroundStart, theme.backgroundEnd, j, l)
    ctx.fillRect(i, j, k, l);
    ctx.fillRect(i - 1, j, 1, l);
    ctx.fillRect(i + k, j, 1, l)
    ctx.fillStyle = gradient(theme.borderStart, theme.borderEnd, j + 1, l - 2)
    ctx.fillRect(i, j + 1, 1, l - 2);
    ctx.fillRect(i + k - 1, j + 1, 1, l - 2)
    ctx.fillStyle = argb(theme.borderStart);
    ctx.fillRect(i, j, k, 1)
    ctx.fillStyle = argb(theme.borderEnd);
    ctx.fillRect(i, j + l - 1, k, 1)
}

export function paintTooltip(ctx: CanvasRenderingContext2D, layout: TooltipLayout, theme: Partial<TooltipTheme> = {}, time = 0,
                             clipStart = 0, clipHeight = Infinity): void {
    ctx.imageSmoothingEnabled = false
    paintBackground(ctx, 4, 4, layout.width, layout.height, {...defaultTheme, ...theme})
    const visible = layout.components.filter(({
                                                  component,
                                                  y
                                              }) => y + component.height + 8 >= clipStart && y <= clipStart + clipHeight)
    for (const {component, y} of visible) component.renderText(ctx, 4, 4 + y, time)
    for (const {component, y} of visible) component.renderImage(ctx, 4, 4 + y)
}

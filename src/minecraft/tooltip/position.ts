export interface TooltipPosition {
    x: number;
    y: number
}

/** NeoForge ClientHooks' text-only width estimate, before the final positioner. */
export function wrapWidth(mouseX: number, screenWidth: number, textWidth: number, maxWidth = 320): number {
    let width = textWidth
    if (mouseX + 12 + width + 4 > screenWidth && mouseX - 16 - width < 4) {
        width = mouseX > screenWidth / 2 ? mouseX - 20 : screenWidth - 16 - mouseX
    }
    return Math.max(1, Math.min(width || maxWidth, maxWidth, screenWidth - 8))
}

export function positionTooltip(mouseX: number, mouseY: number, width: number, height: number,
                                screenWidth: number, screenHeight: number, safe = true): TooltipPosition {
    let x = mouseX + 12, y = mouseY - 12
    if (x + width > screenWidth) x = Math.max(x - 24 - width, 4)
    if (y + height + 3 > screenHeight) y = screenHeight - height - 3
    if (safe) {
        x = Math.max(4, Math.min(x, screenWidth - width - 4))
        y = Math.max(4, Math.min(y, screenHeight - height - 4))
    }
    return {x, y}
}

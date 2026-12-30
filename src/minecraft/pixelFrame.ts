export function buildPixelFrameSvg(
    rows: readonly string[],
    palette: Record<string, string>,
): string {
    const height = rows.length
    const width = rows[0]?.length ?? 0
    const rects: string[] = []

    for (let y = 0; y < height; y++) {
        const row = rows[y]!
        if (row.length !== width) {
            throw new Error(`Pixel frame row ${y} has length ${row.length}, expected ${width}`)
        }
        let x = 0
        while (x < width) {
            const ch = row[x]!
            if (ch === '.') {
                x++
                continue
            }
            const color = palette[ch]
            if (!color) {
                throw new Error(`Missing palette color for "${ch}" at (${x}, ${y})`)
            }
            let end = x + 1
            while (end < width && row[end] === ch) end++
            rects.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${color}"/>`)
            x = end
        }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${rects.join('')}</svg>`
}

export function buildPixelFrameDataUri(
    rows: readonly string[],
    palette: Record<string, string>,
): string {
    const svg = buildPixelFrameSvg(rows, palette)
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/**
 * Vanilla Minecraft 9×9 GUI window frame with 4-unit stepped rounded corners:
 * - B: outer border (1px)
 * - W: top-left bevel highlight (2px)
 * - S: bottom-right bevel shadow (2px)
 * - C: interior fill & corner bevel transitions
 */
export const MC_WINDOW_PATTERN: readonly string[] = [
    '..BBBBB..',
    '.BWWWWCB.',
    'BWWWWWCSB',
    'BWWCCCSSB',
    'BWWCCCSSB',
    'BWWCCCSSB',
    'BWCSSSSSB',
    '.BCSSSSB.',
    '..BBBBB..',
]

/**
 * Vanilla Minecraft 9×6 top Creative Mode tab frame with stepped top corners
 * and an open bottom edge that docks flush onto a window panel.
 */
export const MC_TAB_TOP_PATTERN: readonly string[] = [
    '..BBBBB..',
    '.BWWWWCB.',
    'BWWWWWCSB',
    'BWWCCCSSB',
    'BWWCCCSSB',
    'BWWCCCSSB',
]

export const MC_PANEL_INVENTORY_FRAME = buildPixelFrameDataUri(MC_WINDOW_PATTERN, {
    B: '#000000',
    W: '#ffffff',
    S: '#555555',
    C: '#c6c6c6',
})

export const MC_PANEL_DARK_FRAME = buildPixelFrameDataUri(MC_WINDOW_PATTERN, {
    B: '#1d1215',
    W: '#6e4e56',
    S: '#1a1013',
    C: '#332227',
})

export const MC_TAB_IDLE_FRAME = buildPixelFrameDataUri(MC_TAB_TOP_PATTERN, {
    B: '#000000',
    W: '#8d8d8d',
    S: '#484848',
    C: '#6b6b6b',
})

export const MC_TAB_HOVER_FRAME = buildPixelFrameDataUri(MC_TAB_TOP_PATTERN, {
    B: '#000000',
    W: '#a6a6a6',
    S: '#5a5a5a',
    C: '#848484',
})

export const MC_TAB_ACTIVE_FRAME = buildPixelFrameDataUri(MC_TAB_TOP_PATTERN, {
    B: '#000000',
    W: '#ffffff',
    S: '#555555',
    C: '#c6c6c6',
})

export const MC_PANEL_INVENTORY_DARK_FRAME = buildPixelFrameDataUri(MC_WINDOW_PATTERN, {
    B: '#0a0a0a',
    W: '#555555',
    S: '#1d1d1d',
    C: '#313131',
})

export const MC_TAB_IDLE_DARK_FRAME = buildPixelFrameDataUri(MC_TAB_TOP_PATTERN, {
    B: '#0a0a0a',
    W: '#3b3b3b',
    S: '#161616',
    C: '#242424',
})

export const MC_TAB_HOVER_DARK_FRAME = buildPixelFrameDataUri(MC_TAB_TOP_PATTERN, {
    B: '#0a0a0a',
    W: '#4d4d4d',
    S: '#1e1e1e',
    C: '#2e2e2e',
})

export const MC_TAB_ACTIVE_DARK_FRAME = buildPixelFrameDataUri(MC_TAB_TOP_PATTERN, {
    B: '#0a0a0a',
    W: '#555555',
    S: '#1d1d1d',
    C: '#313131',
})

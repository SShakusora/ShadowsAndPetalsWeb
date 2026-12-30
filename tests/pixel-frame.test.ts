import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
    buildPixelFrameSvg,
    MC_PANEL_DARK_FRAME,
    MC_PANEL_INVENTORY_DARK_FRAME,
    MC_PANEL_INVENTORY_FRAME,
    MC_TAB_ACTIVE_DARK_FRAME,
    MC_TAB_ACTIVE_FRAME,
    MC_TAB_HOVER_DARK_FRAME,
    MC_TAB_HOVER_FRAME,
    MC_TAB_IDLE_DARK_FRAME,
    MC_TAB_IDLE_FRAME,
    MC_WINDOW_PATTERN,
} from '../src/minecraft/pixelFrame.ts'

test('buildPixelFrameSvg renders crisp 9x9 window SVG with transparent stepped corners', () => {
    const svg = buildPixelFrameSvg(MC_WINDOW_PATTERN, {
        B: '#000000',
        W: '#ffffff',
        S: '#555555',
        C: '#c6c6c6',
    })
    assert.ok(svg.includes('width="9" height="9"'))
    assert.ok(svg.includes('shape-rendering="crispEdges"'))
    // Outer corner pixels must be omitted (transparent): (0,0), (1,0), (0,1), (7,0), (8,0), (8,1), etc.
    assert.ok(!svg.includes('x="0" y="0"'))
    assert.ok(!svg.includes('x="1" y="0"'))
    assert.ok(!svg.includes('x="0" y="1"'))
    assert.ok(svg.includes('<rect x="2" y="0" width="5" height="1" fill="#000000"/>'))
    assert.ok(svg.includes('<rect x="2" y="8" width="5" height="1" fill="#000000"/>'))
})

test('all exported Minecraft panel and tab frames are valid SVG data URI url() strings', () => {
    for (const frame of [
        MC_PANEL_INVENTORY_FRAME,
        MC_PANEL_INVENTORY_DARK_FRAME,
        MC_PANEL_DARK_FRAME,
        MC_TAB_IDLE_FRAME,
        MC_TAB_IDLE_DARK_FRAME,
        MC_TAB_HOVER_FRAME,
        MC_TAB_HOVER_DARK_FRAME,
        MC_TAB_ACTIVE_FRAME,
        MC_TAB_ACTIVE_DARK_FRAME,
    ]) {
        assert.ok(frame.startsWith('url("data:image/svg+xml,'))
        assert.ok(frame.endsWith('")'))
        const decoded = decodeURIComponent(frame.slice('url("data:image/svg+xml,'.length, -2))
        assert.ok(decoded.startsWith('<svg '))
        assert.ok(decoded.endsWith('</svg>'))
    }
})

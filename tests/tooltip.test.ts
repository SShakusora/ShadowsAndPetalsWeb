import assert from 'node:assert/strict'
import {test} from 'node:test'
import {componentRuns, activeElements, nameTooltip, textElement} from '../src/minecraft/tooltip/normalize.ts'
import {wrapRuns, measureComponents} from '../src/minecraft/tooltip/layout.ts'
import {positionTooltip, wrapWidth} from '../src/minecraft/tooltip/position.ts'
import {paintBackground} from '../src/minecraft/tooltip/paint.ts'
import {parseTooltipData} from '../src/minecraft/tooltip/import.ts'
import type {TooltipComponent} from '../src/minecraft/tooltip/types.ts'

const font = {advance: (char: string, style: { bold?: boolean }) => (char === ' ' ? 4 : 6) + (style.bold ? 1 : 0)}
const component = (height = 10): TooltipComponent => ({
    width: 30, height, alt: '', renderText() {
    }, renderImage() {
    }
})

test('Component translations preserve inherited styles and explicit false', () => {
    const runs = componentRuns({
        translate: 'test', bold: true, color: 'aqua',
        with: [{text: '中文', bold: false}, 'two'], extra: [{text: '!', italic: true}]
    }, {test: '%2$s / %1$s %% %s'})
    assert.equal(runs.map(r => r.text).join(''), 'two / 中文 % 中文!')
    assert.equal(runs.find(r => r.text === '中文')?.style.bold, false)
    assert.equal(runs[0]?.style.color, '#55ffff')
    assert.equal(runs.at(-1)?.style.italic, true)
    const array = componentRuns([{text: 'A', bold: true}, {text: 'B', bold: false}, 'C'])
    assert.deepEqual(array.map(r => r.style.bold), [true, false, true])
    assert.throws(() => componentRuns({keybind: 'key.jump'} as never), /上下文/)
})

test('explicit hidden tooltips do not expose advanced/shift fallback content', () => {
    const data = {...nameTooltip('hidden'), elements: [], advanced: [textElement('secret')]}
    assert.deepEqual(activeElements(data, {advanced: true, shift: true, control: true}), [])
})

test('client export validation preserves styles and rejects invalid payloads', () => {
    const data = parseTooltipData({
        schemaVersion: 1, locale: 'zh_cn', source: 'client-export',
        elements: [{kind: 'text', runs: [{text: '真实名称', style: {color: '#55ffff', bold: false, italic: true}}]}],
        metadata: {item: 'example:item'}, theme: {backgroundStart: -267386864}
    })
    assert.equal(data.elements[0]?.kind, 'text')
    assert.equal(data.theme?.backgroundStart, 0xf0100010)
    assert.throws(() => parseTooltipData({
        ...data,
        elements: [{kind: 'text', runs: [{text: 'bad', style: {bold: 'yes'}}]}]
    }))
    assert.throws(() => parseTooltipData({schemaVersion: 2}))
})

test('wrapping handles spaces, long words, styled Unicode and explicit blank lines', () => {
    const lines = wrapRuns([{text: 'AB CD\n\n中文😀XYZ', style: {color: '#aaaaaa'}}], font, 18)
    assert.deepEqual(lines.map(l => l.map(r => r.text).join('')), ['AB', 'CD', '', '中文😀', 'XYZ'])
    assert.equal(lines[3]?.[0]?.style.color, '#aaaaaa')
    assert.deepEqual(wrapRuns([{text: '', style: {}}], font, 1), [[]])
    assert.deepEqual(wrapRuns([{
        text: 'ABCD',
        style: {bold: true}
    }], font, 14).map(l => l.map(r => r.text).join('')), ['AB', 'CD'])
})

test('Minecraft height differs from row offsets and handles custom components', () => {
    assert.equal(measureComponents([component()]).height, 8)
    const two = measureComponents([component(), component()])
    assert.equal(two.height, 20)
    assert.deepEqual(two.components.map(c => c.y), [0, 12])
    const mixed = measureComponents([component(), component(24), component()])
    assert.equal(mixed.height, 44)
    assert.deepEqual(mixed.components.map(c => c.y), [0, 12, 36])
    assert.equal(measureComponents([]).height, 0)
})

test('positioning keeps exact vanilla behavior separate from browser-safe bounds', () => {
    assert.deepEqual(positionTooltip(100, 100, 30, 20, 300, 200, false), {x: 112, y: 88})
    assert.deepEqual(positionTooltip(290, 190, 100, 40, 300, 200, false), {x: 178, y: 157})
    assert.equal(positionTooltip(0, 0, 30, 8, 300, 200, false).y, -12)
    assert.equal(positionTooltip(0, 0, 30, 8, 300, 200).y, 4)
    assert.deepEqual(positionTooltip(299, 199, 292, 192, 300, 200), {x: 4, y: 4})
    assert.equal(wrapWidth(150, 300, 400), 134)
    assert.equal(wrapWidth(250, 300, 400), 230)
    assert.equal(wrapWidth(1, 10, 100), 1)
})

test('background geometry leaves outside corners empty and composites frame over fill', () => {
    const rects: number[][] = []
    const ctx = {
        fillStyle: '', fillRect: (...r: number[]) => rects.push(r),
        createLinearGradient: () => ({
            addColorStop() {
            }
        })
    } as unknown as CanvasRenderingContext2D
    paintBackground(ctx, 4, 4, 30, 8)
    assert.deepEqual(rects[0], [1, 0, 36, 1])
    assert.deepEqual(rects[2], [1, 1, 36, 14])
    assert.deepEqual(rects[3], [0, 1, 1, 14])
    assert.equal(rects.length, 9)
    assert.equal(rects.some(([x, y, w, h]) => x! <= 0 && y! <= 0 && x! + w! > 0 && y! + h! > 0), false)
})

import {expect, test} from '@playwright/test'

test('landing homepage navigates to wiki catalog with hero, banners, inspector and tooltips', async ({page}) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto('/')
    await expect(page.locator('.wiki-brand__title')).toContainText('织影落花')
    await expect(page.locator('.hero')).toHaveCount(0)
    await expect(page.locator('#home-core-title')).toHaveText('织影落花 · 本体')
    await expect(page.locator('#catalog')).toHaveCount(0)

    const githubLink = page.getByRole('link', {name: 'GitHub 仓库'})
    await expect(githubLink).toHaveAttribute('href', 'https://github.com/SShakusora/ShadowsAndPetals')
    await expect(githubLink).toHaveAttribute('target', '_blank')

    const wikiLink = page.getByRole('link', {name: 'Wiki'})
    await expect(wikiLink).toHaveAttribute('href', '#/wiki')
    await wikiLink.click()

    await expect(page.locator('#catalog .creative-group')).toHaveCount(5)
    await expect(page.locator('#catalog .mc-banner')).toHaveCount(5)
    expect(await page.locator('#catalog .mc-slot').count()).toBeGreaterThan(0)

    const tooltip = page.locator('#minecraft-item-tooltip')
    const bonsaiSlot = page.locator('#catalog').getByRole('button', {name: '盆栽', exact: true})
    await bonsaiSlot.hover()
    await expect(tooltip.locator('canvas')).toBeVisible()
    await expect(tooltip).toContainText('传统')

    // Clicking a catalog slot selects it in the inspector without pinning a dialog tooltip
    await bonsaiSlot.click()
    await expect(page.locator('.inspector__name')).toHaveText('盆栽')
    await expect(page.locator('.inspector__id')).toContainText('shadowsandpetals:bonsai')
    await expect(page.locator('#minecraft-item-tooltip[role="dialog"]')).toHaveCount(0)

    // Moving the pointer away after clicking must dismiss the tooltip
    await page.mouse.move(0, 0)
    await expect(tooltip).toHaveCount(0)

    // Advanced tooltips are enabled by default and F3+H button is removed
    await expect(page.getByRole('button', {name: 'F3+H'})).toHaveCount(0)
    await bonsaiSlot.hover()
    await expect(tooltip).toContainText('shadowsandpetals:bonsai')

    // Search filters catalog slots
    await page.locator('.mc-search__input').fill('红瓦')
    await expect(page.locator('#catalog .mc-slot')).toHaveCount(1)
    await page.screenshot({path: 'test-results/wiki-homepage.png', fullPage: true})
    expect(errors).toEqual([])
})

test('hover, focus, styles, advanced content, Escape and pinned scrolling', async ({page}) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto('/tests/fixtures/tooltip.html')
    const slots = page.locator('.mc-slot'), tooltip = page.locator('#minecraft-item-tooltip')
    await expect(slots).toHaveCount(4)
    await expect(slots.first()).not.toHaveAttribute('title')
    await slots.first().hover()
    await expect(tooltip).toBeVisible()
    await expect(tooltip.locator('canvas')).toBeVisible()
    await expect(slots.first()).toHaveAttribute('aria-describedby', 'minecraft-item-tooltip')
    await page.mouse.move(0, 0)
    await expect(tooltip).toHaveCount(0)
    await slots.nth(2).focus()
    await expect(tooltip).toBeVisible()
    await expect(tooltip).toContainText('经验修补')
    await page.keyboard.down('Shift')
    await expect(tooltip).toContainText('并非铝锭在游戏中的实际属性')
    await page.keyboard.up('Shift')
    await expect(tooltip).not.toContainText('并非铝锭在游戏中的实际属性')
    await page.keyboard.press('Escape')
    await expect(tooltip).toHaveCount(0)
    await page.getByLabel('高级说明', {exact: true}).check()
    await slots.nth(2).hover()
    await expect(tooltip).toContainText('180 / 250')
    await slots.nth(3).click()
    await expect(tooltip).toHaveAttribute('role', 'dialog')
    await expect(tooltip).toBeFocused()
    await tooltip.evaluate(node => {
        node.scrollTop = 300
    })
    await expect.poll(() => tooltip.evaluate(node => node.scrollTop)).toBeGreaterThan(0)
    await page.keyboard.press('Escape')
    await expect(tooltip).toHaveCount(0)
    await expect(slots.nth(3)).toBeFocused()
    expect(errors).toEqual([])
})

test('pixel font loads real Chinese glyphs, metrics and tint without system fonts', async ({page}) => {
    await page.goto('/tests/fixtures/tooltip.html')
    const result = await page.evaluate(async () => {
        const {prepareFont} = await import('/src/minecraft/fonts/font.ts')
        const font = await prepareFont([{text: 'A枫😀', style: {}}])
        const canvas = document.createElement('canvas');
        canvas.width = 80;
        canvas.height = 40
        const ctx = canvas.getContext('2d')!;
        ctx.scale(2, 2)
        font.draw(ctx, [{text: '枫', style: {color: '#55ffff'}}], 1, 1)
        const pixels = ctx.getImageData(0, 0, 80, 40).data
        return {
            ascii: font.advance('A', {}),
            chinese: font.advance('枫', {}),
            bold: font.advance('枫', {bold: true}),
            pixels: Array.from(pixels).filter((_, i) => i % 4 === 3 && pixels[i]! > 0).length
        }
    })
    expect(result.ascii).toBeCloseTo(5.333333, 4)
    expect(result.chinese).toBe(8)
    expect(result.bold).toBeCloseTo(8.666667, 4)
    expect(result.chinese).toBeGreaterThan(result.ascii)
    expect(result.bold).toBeGreaterThan(result.chinese)
    expect(result.pixels).toBeGreaterThan(50)
})

for (const scale of [1, 2, 3]) test(`viewport bounds and sharp backing store at ${scale}x`, async ({page}) => {
    await page.setViewportSize({width: 400, height: 300})
    await page.goto('/tests/fixtures/tooltip.html')
    await page.getByRole('combobox').selectOption(String(scale))
    const slot = page.locator('.mc-slot').nth(2)
    await slot.evaluate(node => {
        Object.assign((node as HTMLElement).style, {position: 'fixed', right: '0', top: '0'})
    })
    await slot.hover()
    const tooltip = page.locator('#minecraft-item-tooltip')
    await expect(tooltip.locator('canvas')).toBeVisible()
    const bounds = await tooltip.boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.y).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(400.1)
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(300.1)
    await expect(tooltip).toHaveCount(1)
    await page.screenshot({path: `test-results/tooltip-${scale}x.png`})
})

test('rapid transitions and repeated moves reuse font pages', async ({page}) => {
    const requests: string[] = []
    page.on('request', request => {
        if (request.url().includes('/fonts/default/')) requests.push(request.url())
    })
    await page.goto('/tests/fixtures/tooltip.html')
    const slots = page.locator('.mc-slot'), tooltip = page.locator('#minecraft-item-tooltip')
    await slots.first().hover();
    await slots.nth(1).hover();
    await slots.nth(2).hover()
    await expect(tooltip).toContainText('经验修补')
    const before = requests.length
    const box = await slots.nth(2).boundingBox()
    for (let i = 0; i < 12; i++) await page.mouse.move(box!.x + 2 + i, box!.y + 12)
    expect(requests.length).toBe(before)
    await page.mouse.move(0, 0)
    await expect(tooltip).toHaveCount(0)
})

test('client export import, custom image adapter and invalid JSON feedback', async ({page}) => {
    await page.goto('/tests/fixtures/tooltip.html')
    const data = {
        schemaVersion: 1, locale: 'zh_cn', source: 'client-export', elements: [
            {kind: 'text', runs: [{text: '导入的枫叶', style: {color: '#55ffff', italic: true}}]},
            {
                kind: 'custom',
                type: 'image',
                alt: '铝锭图片',
                data: {src: '/mc/assets/shadowsandpetals/textures/item/aluminum_ingot.png', width: 32, height: 32}
            },
            {kind: 'text', runs: [{text: '来自游戏的说明', style: {color: '#aaaaaa'}}]},
        ]
    }
    await page.locator('input[type=file]').setInputFiles({
        name: 'tooltip.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(data))
    })
    const slot = page.getByRole('button', {name: '导入的枫叶', exact: true})
    await slot.hover()
    const tooltip = page.locator('#minecraft-item-tooltip')
    await expect(tooltip.locator('canvas')).toBeVisible()
    await expect(tooltip).toContainText('铝锭图片')
    await expect(tooltip).toContainText('来自游戏的说明')
    expect(await tooltip.locator('canvas').evaluate((c: HTMLCanvasElement) => c.height)).toBeGreaterThan(100)
    await page.locator('input[type=file]').setInputFiles({
        name: 'bad.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{broken')
    })
    await expect(page.getByRole('alert')).toBeVisible()
})

test('a failed font page degrades to readable text and can retry', async ({page}) => {
    await page.route('**/fonts/default/manifest.json', route => route.fulfill({status: 503, body: 'offline'}))
    await page.goto('/tests/fixtures/tooltip.html')
    const slot = page.locator('.mc-slot').nth(2)
    await slot.hover()
    await expect(page.locator('.mc-tooltip--error')).toContainText('经验修补')
    await page.unroute('**/fonts/default/manifest.json')
    await page.mouse.move(0, 0)
    await slot.hover()
    await expect(page.locator('#minecraft-item-tooltip canvas')).toBeVisible()
})

test('slower font requests cannot resurrect a dismissed tooltip', async ({page}) => {
    let release: () => void = () => {
    }
    const gate = new Promise<void>(resolve => {
        release = resolve
    })
    await page.route('**/fonts/default/manifest.json', async route => {
        await gate;
        await route.continue()
    })
    await page.goto('/tests/fixtures/tooltip.html')
    await page.locator('.mc-slot').first().hover()
    await page.mouse.move(0, 0)
    release()
    await expect(page.locator('#minecraft-item-tooltip')).toHaveCount(0)
    await page.locator('.mc-slot').nth(2).hover()
    await expect(page.locator('#minecraft-item-tooltip')).toContainText('经验修补')
})

test('DPR 2 preserves half-pixel metrics and large documents use a viewport-sized canvas', async ({browser}) => {
    const context = await browser.newContext({viewport: {width: 700, height: 500}, deviceScaleFactor: 2})
    const page = await context.newPage()
    await page.goto('/tests/fixtures/tooltip.html')
    await page.locator('.mc-slot').nth(3).click()
    const tooltip = page.locator('#minecraft-item-tooltip')
    await expect(tooltip.locator('canvas')).toBeVisible()
    const info = await tooltip.locator('canvas').evaluate((canvas: HTMLCanvasElement) => ({
        h: canvas.height,
        css: parseFloat(canvas.style.height)
    }))
    expect(info.css).toBeLessThanOrEqual(500)
    expect(info.h).toBe(info.css * 2)
    await tooltip.evaluate(node => {
        node.scrollTop = node.scrollHeight
    })
    await expect(page.getByRole('button', {name: '关闭说明（Esc）'})).toBeVisible()
    await page.screenshot({path: 'test-results/tooltip-dpr2-detail.png'})
    await context.close()
})

test('empty/disabled slots stay silent and host teardown releases global state', async ({page}) => {
    await page.goto('/tests/fixtures/tooltip.html?silent')
    for (const label of ['Empty fixture', 'Disabled fixture', 'Hidden fixture']) {
        await page.getByRole('button', {name: label, exact: true}).hover({force: true})
        await expect(page.locator('#minecraft-item-tooltip')).toHaveCount(0)
    }
    await page.locator('.home .mc-slot').first().hover()
    await expect(page.locator('#minecraft-item-tooltip')).toBeVisible()
    await page.evaluate(async () => {
        const root = document.querySelector('#app') as HTMLElement & { __vue_app__?: { unmount(): void } }
        root.__vue_app__?.unmount()
        const {activeTooltip} = await import('/src/minecraft/tooltip/useItemTooltip.ts')
        if (activeTooltip.value) throw new Error('Tooltip state retained after unmount')
    })
    await expect(page.locator('#minecraft-item-tooltip')).toHaveCount(0)
})

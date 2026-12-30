import {expect, test} from '@playwright/test'

test('defaults to dark theme when system prefers dark and no preference is stored', async ({browser}) => {
    const context = await browser.newContext({colorScheme: 'dark'})
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))

    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('.wiki-shell')).toHaveAttribute('data-theme', 'dark')
    const toggle = page.locator('.wiki-theme-toggle')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(toggle).toHaveAttribute('aria-label', '切换到浅色模式')

    const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    const bodyColor = await page.evaluate(() => getComputedStyle(document.body).color)
    expect(bodyBg).not.toBe(bodyColor)
    // Verify background is dark (luminance well below 128)
    const bgMatch = bodyBg.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/)
    expect(bgMatch).not.toBeNull()
    const [, r, g, b] = bgMatch!.map(Number)
    expect((r! + g! + b!) / 3).toBeLessThan(80)

    expect(errors).toEqual([])
    await context.close()
})

test('toggling dark mode persists across reloads and applies on wiki catalog', async ({browser}) => {
    const context = await browser.newContext({colorScheme: 'light'})
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))

    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    const lightInk = await page.evaluate(() => getComputedStyle(document.body).color)

    const toggle = page.locator('.wiki-theme-toggle')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(toggle).toHaveAttribute('aria-label', '切换到暗色模式')

    // Switch to dark mode
    await toggle.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('.wiki-shell')).toHaveAttribute('data-theme', 'dark')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    const storedDark = await page.evaluate(() => localStorage.getItem('sap-color-mode'))
    expect(storedDark).toBe('dark')

    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    const darkInk = await page.evaluate(() => getComputedStyle(document.body).color)
    expect(darkBg).not.toBe(lightBg)
    expect(darkInk).not.toBe(lightInk)

    // Reload and verify dark mode persists
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('.wiki-shell')).toHaveAttribute('data-theme', 'dark')
    const homeCardFrame = await page.locator('.home-card').evaluate(
        el => getComputedStyle(el).borderImageSource,
    )
    expect(homeCardFrame).toContain('%23313131')
    await page.screenshot({path: 'test-results/home-dark-mode.png', fullPage: true})

    // Navigate to Wiki catalog and verify dark styles apply
    await page.getByRole('link', {name: 'Wiki'}).click()
    await expect(page.locator('#catalog .creative-group')).toHaveCount(5)
    await expect(page.locator('.wiki-shell')).toHaveAttribute('data-theme', 'dark')
    const catalogScrollBg = await page.locator('.creative-window__scroll').evaluate(
        el => getComputedStyle(el).backgroundColor,
    )
    expect(catalogScrollBg).toBe('rgb(28, 28, 28)')
    const darkWindowFrame = await page.locator('.creative-window').evaluate(
        el => getComputedStyle(el).borderImageSource,
    )
    expect(darkWindowFrame).toContain('%23313131')
    const darkActiveTabFrame = await page.locator('.creative-tab--active').evaluate(
        el => getComputedStyle(el).borderImageSource,
    )
    expect(darkActiveTabFrame).toContain('%23313131')
    const darkIdleTabFrame = await page.locator('.creative-tab:not(.creative-tab--active)').first().evaluate(
        el => getComputedStyle(el).borderImageSource,
    )
    expect(darkIdleTabFrame).toContain('%23242424')
    await page.screenshot({path: 'test-results/wiki-dark-mode.png', fullPage: true})

    // Toggle back to light mode
    await page.locator('.wiki-theme-toggle').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.locator('.wiki-shell')).toHaveAttribute('data-theme', 'light')
    const lightWindowFrame = await page.locator('.creative-window').evaluate(
        el => getComputedStyle(el).borderImageSource,
    )
    expect(lightWindowFrame).toContain('%23c6c6c6')
    const storedLight = await page.evaluate(() => localStorage.getItem('sap-color-mode'))
    expect(storedLight).toBe('light')

    expect(errors).toEqual([])
    await context.close()
})

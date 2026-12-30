import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
    applyColorScheme,
    COLOR_MODE_STORAGE_KEY,
    parseColorModePreference,
    readStoredColorScheme,
    resolveColorScheme,
    toggleColorScheme,
    writeStoredColorScheme,
} from '../src/wiki/colorMode.ts'

test('parseColorModePreference returns light, dark, or system fallback', () => {
    assert.equal(parseColorModePreference('light'), 'light')
    assert.equal(parseColorModePreference('dark'), 'dark')
    assert.equal(parseColorModePreference('system'), 'system')
    assert.equal(parseColorModePreference('sepia'), 'system')
    assert.equal(parseColorModePreference(''), 'system')
    assert.equal(parseColorModePreference(null), 'system')
    assert.equal(parseColorModePreference(undefined), 'system')
})

test('resolveColorScheme respects explicit preference and system fallback', () => {
    assert.equal(resolveColorScheme('light', true), 'light')
    assert.equal(resolveColorScheme('light', false), 'light')
    assert.equal(resolveColorScheme('dark', false), 'dark')
    assert.equal(resolveColorScheme('dark', true), 'dark')
    assert.equal(resolveColorScheme('system', true), 'dark')
    assert.equal(resolveColorScheme('system', false), 'light')
})

test('toggleColorScheme flips between light and dark', () => {
    assert.equal(toggleColorScheme('light'), 'dark')
    assert.equal(toggleColorScheme('dark'), 'light')
})

test('readStoredColorScheme and writeStoredColorScheme handle valid, invalid, and throwing storage', () => {
    const map = new Map<string, string>()
    const mockStorage = {
        getItem: (key: string) => map.get(key) ?? null,
        setItem: (key: string, value: string) => {
            map.set(key, value)
        },
    }

    assert.equal(readStoredColorScheme(mockStorage), null)
    writeStoredColorScheme('dark', mockStorage)
    assert.equal(map.get(COLOR_MODE_STORAGE_KEY), 'dark')
    assert.equal(readStoredColorScheme(mockStorage), 'dark')

    writeStoredColorScheme('light', mockStorage)
    assert.equal(readStoredColorScheme(mockStorage), 'light')

    map.set(COLOR_MODE_STORAGE_KEY, 'invalid')
    assert.equal(readStoredColorScheme(mockStorage), null)

    const throwingStorage = {
        getItem: () => {
            throw new Error('blocked')
        },
        setItem: () => {
            throw new Error('quota exceeded')
        },
    }
    assert.equal(readStoredColorScheme(throwingStorage), null)
    assert.doesNotThrow(() => writeStoredColorScheme('dark', throwingStorage))
    assert.equal(readStoredColorScheme(null), null)
    assert.doesNotThrow(() => writeStoredColorScheme('dark', null))
})

test('applyColorScheme writes data-theme attribute on the provided root element', () => {
    const fakeRoot = {dataset: {}} as unknown as HTMLElement
    applyColorScheme('dark', fakeRoot)
    assert.equal(fakeRoot.dataset.theme, 'dark')
    applyColorScheme('light', fakeRoot)
    assert.equal(fakeRoot.dataset.theme, 'light')
    assert.doesNotThrow(() => applyColorScheme('dark', null))
})

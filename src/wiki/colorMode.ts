export type ColorScheme = 'light' | 'dark'
export type ColorModePreference = 'system' | ColorScheme

export const COLOR_MODE_STORAGE_KEY = 'sap-color-mode'

export function parseColorModePreference(value: string | null | undefined): ColorModePreference {
    if (value === 'light' || value === 'dark') return value
    return 'system'
}

export function resolveColorScheme(
    preference: ColorModePreference,
    systemPrefersDark: boolean,
): ColorScheme {
    if (preference === 'light' || preference === 'dark') return preference
    return systemPrefersDark ? 'dark' : 'light'
}

export function toggleColorScheme(current: ColorScheme): ColorScheme {
    return current === 'dark' ? 'light' : 'dark'
}

export function readStoredColorScheme(
    storage?: Pick<Storage, 'getItem'> | null,
): ColorScheme | null {
    if (!storage) return null
    try {
        const value = storage.getItem(COLOR_MODE_STORAGE_KEY)
        return value === 'light' || value === 'dark' ? value : null
    } catch {
        return null
    }
}

export function writeStoredColorScheme(
    scheme: ColorScheme,
    storage?: Pick<Storage, 'setItem'> | null,
): void {
    if (!storage) return
    try {
        storage.setItem(COLOR_MODE_STORAGE_KEY, scheme)
    } catch {
        // Ignore storage write failures (e.g., private browsing or quota errors)
    }
}

export function getSystemPrefersDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return false
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function getInitialColorScheme(): ColorScheme {
    const stored = readStoredColorScheme(
        typeof localStorage !== 'undefined' ? localStorage : null,
    )
    if (stored) return stored
    return resolveColorScheme('system', getSystemPrefersDark())
}

export function applyColorScheme(
    scheme: ColorScheme,
    root?: HTMLElement | null,
): void {
    const target = root !== undefined
        ? root
        : (typeof document !== 'undefined' ? document.documentElement : null)
    if (!target) return
    target.dataset.theme = scheme
}

let disposer: (() => void) | undefined

export function registerIconRendererDisposer(fn: () => void): void {
    disposer = fn
}

export function disposeLoadedIconRenderer(): void {
    disposer?.()
}

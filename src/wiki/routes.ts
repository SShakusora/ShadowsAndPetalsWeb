export type WikiPage = 'home' | 'wiki'

export const PAGE_HASH: Record<WikiPage, string> = {
    home: '#/',
    wiki: '#/wiki',
}

export const CORE_MOD_GITHUB_URL = 'https://github.com/SShakusora/ShadowsAndPetals'

export function parsePageFromHash(hash: string): WikiPage {
    const raw = hash.replace(/^#/, '').trim().toLowerCase()
    const pathPart = (raw.split('?')[0] ?? '').replace(/^\/+|\/+$/g, '')
    if (
        pathPart === 'wiki' ||
        pathPart === 'catalog' ||
        pathPart === 'items' ||
        pathPart.startsWith('wiki/')
    ) {
        return 'wiki'
    }
    return 'home'
}

export function pageTitleFor(page: WikiPage): string {
    return page === 'wiki'
        ? '织影落花 · Wiki'
        : '织影落花 · Shadows and Petals'
}

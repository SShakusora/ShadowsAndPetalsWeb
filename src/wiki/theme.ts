export interface WikiPlankBg {
    id: 'maple' | 'ginkgo' | 'sakura'
    name: string
    src: string
}

const BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) ? import.meta.env.BASE_URL : '/'

function particleFrames(prefix: string, count: number): string[] {
    return Array.from({length: count}, (_, i) => `${BASE_URL}mc/assets/shadowsandpetals/textures/particle/${prefix}_${i}.png`)
}

const PETALS_BY_SPECIES: Record<WikiPlankBg['id'], readonly string[]> = {
    sakura: particleFrames('sakura', 12),
    maple: particleFrames('maple', 7),
    ginkgo: particleFrames('ginkgo', 6),
}

export const MOD_ASSETS = {
    logo: `${BASE_URL}mc/assets/shadowsandpetals/textures/gui/logo.png`,
    natureBanner: `${BASE_URL}mc/assets/shadowsandpetals/textures/gui/creative_tab_sections/nature.png`,
    rockerySizeDigits: `${BASE_URL}mc/assets/shadowsandpetals/textures/gui/rockery_size_digits.png`,
    planks: [
        {
            id: 'maple',
            name: '枫木木板',
            src: `${BASE_URL}mc/assets/shadowsandpetals/textures/block/maple_planks.png`,
        },
        {
            id: 'ginkgo',
            name: '银杏木木板',
            src: `${BASE_URL}mc/assets/shadowsandpetals/textures/block/ginkgo_planks.png`,
        },
        {
            id: 'sakura',
            name: '樱花木木板',
            src: `${BASE_URL}mc/assets/shadowsandpetals/textures/block/sakura_planks.png`,
        },
    ] as readonly WikiPlankBg[],
    petalsBySpecies: PETALS_BY_SPECIES,
    petals: [
        ...PETALS_BY_SPECIES.sakura,
        ...PETALS_BY_SPECIES.maple,
        ...PETALS_BY_SPECIES.ginkgo,
    ],
}

export function getPetalSpritesForPlank(plankId: WikiPlankBg['id']): {
    urls: string[]
    weightedIndices: number[]
} {
    const speciesOrder: WikiPlankBg['id'][] = ['sakura', 'maple', 'ginkgo']
    const urls: string[] = []
    const ranges: Record<WikiPlankBg['id'], number[]> = {sakura: [], maple: [], ginkgo: []}
    for (const species of speciesOrder) {
        for (const url of PETALS_BY_SPECIES[species]) {
            ranges[species].push(urls.length)
            urls.push(url)
        }
    }

    const weightedIndices: number[] = []
    for (const species of speciesOrder) {
        const indices = ranges[species]
        const targetCount = species === plankId ? 180 : 35
        for (let i = 0; i < targetCount; i++) {
            weightedIndices.push(indices[i % indices.length]!)
        }
    }

    return {urls, weightedIndices}
}

export function pickRandomPlank(random: () => number = Math.random): WikiPlankBg {
    const index = Math.floor(Math.min(0.999999, Math.max(0, random())) * MOD_ASSETS.planks.length)
    return MOD_ASSETS.planks[index]!
}

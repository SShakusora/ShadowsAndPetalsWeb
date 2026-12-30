import type {ItemDecorator, SlotItem} from '../minecraft/types'
import type {ItemTooltipData} from '../minecraft/tooltip/types'
import {textElement} from '../minecraft/tooltip/normalize'
import generatedCatalog from './catalog.generated.json' with {type: 'json'}
import {MOD_ASSETS} from './theme'

export {getPetalSpritesForPlank, MOD_ASSETS, pickRandomPlank} from './theme'
export type {WikiPlankBg} from './theme'

export type WikiSectionId = 'nature' | 'architecture' | 'furnishing' | 'tradition' | 'cuisine'

export interface WikiSection {
    id: WikiSectionId
    priority: number
    title: string
    englishTitle: string
    description: string
    accent: string
    banner: {
        fill?: string
        sprite?: string
        color: string
        secondaryColor: string
        background?: string
        shadowColor?: string
    }
}

export interface WikiPropertyOption {
    key: string
    label: string
    values: { value: string; label: string }[]
}

export interface WikiEntry {
    key: string
    id: string
    name: string
    englishName: string
    section: WikiSectionId
    kind: 'block' | 'item'
    summary: string
    obtainHint: string
    tags: string[]
    featured?: boolean
    note?: string
    defaultProperties?: Record<string, string>
    propertyOptions?: WikiPropertyOption[]
    item: SlotItem
}

/** Exact section ordering and banner colors from CreativeTabSectionsProvider.java */
export const WIKI_SECTIONS: WikiSection[] = [
    {
        id: 'nature',
        priority: 0,
        title: '自然',
        englishTitle: 'Nature',
        description: '矾土与铝材、四季落叶林苗木及庭院植被基础。',
        accent: '#607275',
        banner: {
            sprite: MOD_ASSETS.natureBanner,
            color: '#607275',
            secondaryColor: '#374a54',
            shadowColor: '#859593',
        },
    },
    {
        id: 'architecture',
        priority: 1,
        title: '建材',
        englishTitle: 'Architecture',
        description: '屋瓦楼梯、木柱、灰泥墙体与榻榻米等东方庭院建筑构件。',
        accent: '#dcc8a8',
        banner: {
            fill: '#dcc8a8',
            color: '#ffffff',
            secondaryColor: '#ffffff',
            background: 'rgba(89, 71, 40, 0.8)',
            shadowColor: 'transparent',
        },
    },
    {
        id: 'furnishing',
        priority: 2,
        title: '家具',
        englishTitle: 'Furnishing',
        description: '庭院木长椅、锭堆、灯具与各类室内陈设。',
        accent: '#b89a82',
        banner: {
            fill: '#b89a82',
            color: '#ffffff',
            secondaryColor: '#ffffff',
            background: 'rgba(89, 71, 56, 0.8)',
            shadowColor: 'transparent',
        },
    },
    {
        id: 'tradition',
        priority: 3,
        title: '传统',
        englishTitle: 'Tradition',
        description: '锤与凿、盆栽、枯山水假山与添水风铃等雅致工艺。',
        accent: '#8c6b4f',
        banner: {
            fill: '#8c6b4f',
            color: '#ffffff',
            secondaryColor: '#ffe2b8',
            background: 'rgba(74, 46, 29, 0.8)',
            shadowColor: 'transparent',
        },
    },
    {
        id: 'cuisine',
        priority: 4,
        title: '料理',
        englishTitle: 'Cuisine',
        description: '时令果蔬、腌菜与饭团，还原四季风物饮食。',
        accent: '#e3a15f',
        banner: {
            fill: '#e3a15f',
            color: '#ffffff',
            secondaryColor: '#fff3d6',
            background: 'rgba(74, 36, 25, 0.8)',
            shadowColor: 'transparent',
        },
    },
]

function buildTooltip(
    id: string,
    name: string,
    sectionLabel: string,
    kind: 'block' | 'item',
    lore: string,
    detail: string,
    nameColor: string = 'white',
    extra?: string,
    decorators?: ItemDecorator[],
): ItemTooltipData {
    const rockerySize = decorators?.find(d => d.type === 'rockery-size')
    const sizeElement = rockerySize
        ? [
            textElement(
                {
                    translate: 'tooltip.shadowsandpetals.rockery.size',
                    color: 'gray',
                    with: [
                        {text: String(rockerySize.width), color: 'red'},
                        {text: String(rockerySize.height), color: 'green'},
                        {text: String(rockerySize.depth), color: 'blue'},
                    ],
                },
                {'tooltip.shadowsandpetals.rockery.size': '尺寸：%s×%s×%s'},
            ),
        ]
        : []
    const windChimeColorElements = id === 'shadowsandpetals:wind_chime'
        ? [
            textElement(
                {
                    translate: 'tooltip.shadowsandpetals.wind_chime.ribbon_color',
                    color: 'gray',
                    with: [{text: '粉红色', color: 'white'}],
                },
                {'tooltip.shadowsandpetals.wind_chime.ribbon_color': '悬绳：%s'},
            ),
            textElement(
                {
                    translate: 'tooltip.shadowsandpetals.wind_chime.vane_color',
                    color: 'gray',
                    with: [{text: '粉红色', color: 'white'}],
                },
                {'tooltip.shadowsandpetals.wind_chime.vane_color': '短册：%s'},
            ),
        ]
        : []
    return {
        schemaVersion: 1,
        locale: 'zh_cn',
        source: 'manual',
        elements: [
            textElement({text: name, color: nameColor}),
            ...sizeElement,
            ...windChimeColorElements,
            textElement({text: lore, color: 'gray'}),
            ...(extra ? [textElement({text: extra, color: 'dark_aqua'})] : []),
            textElement({text: `分区：${sectionLabel}`, color: 'dark_gray'}),
            textElement({text: '按住 Shift 查看更多', color: 'dark_gray'}),
        ],
        shift: [
            textElement({text: detail, color: 'gold'}),
        ],
        advanced: [
            textElement({text: id, color: 'dark_gray'}),
            textElement({text: kind === 'block' ? '类型：方块模型' : '类型：物品模型', color: 'dark_gray'}),
        ],
    }
}

interface GeneratedCatalogEntry {
    key?: string
    id: string
    name: string
    englishName: string
    section: WikiSectionId
    kind: 'block' | 'item'
    summary: string
    obtainHint: string
    tags: string[]
    featured?: boolean
    note?: string
    defaultProperties?: Record<string, string>
    propertyOptions?: WikiPropertyOption[]
    decorators?: ItemDecorator[]
    tooltip: {
        sectionLabel: string
        lore: string
        detail: string
        nameColor?: string
        extra?: string
    }
}

export const WIKI_ENTRIES: WikiEntry[] = (generatedCatalog as GeneratedCatalogEntry[]).map(raw => ({
    key: raw.key ?? raw.id,
    id: raw.id,
    name: raw.name,
    englishName: raw.englishName,
    section: raw.section,
    kind: raw.kind,
    summary: raw.summary,
    obtainHint: raw.obtainHint,
    tags: raw.tags,
    ...(raw.featured ? {featured: raw.featured} : {}),
    ...(raw.note ? {note: raw.note} : {}),
    ...(raw.defaultProperties ? {defaultProperties: raw.defaultProperties} : {}),
    ...(raw.propertyOptions ? {propertyOptions: raw.propertyOptions} : {}),
    item: {
        name: raw.name,
        count: 1,
        ...(raw.decorators?.length ? {decorators: raw.decorators} : {}),
        tooltip: buildTooltip(
            raw.id,
            raw.name,
            raw.tooltip.sectionLabel,
            raw.kind,
            raw.tooltip.lore,
            raw.tooltip.detail,
            raw.tooltip.nameColor,
            raw.tooltip.extra,
            raw.decorators,
        ),
    },
}))

export interface WikiBlockStateVariant {
    properties: Record<string, string>
    label: string
}

export function buildBlockStates(entry: WikiEntry): WikiBlockStateVariant[] {
    const options = entry.propertyOptions
    if (!options?.length) return []
    let states: { properties: Record<string, string>; parts: string[] }[] = [
        {properties: {...(entry.defaultProperties ?? {})}, parts: []},
    ]
    for (const option of options) {
        const next: typeof states = []
        for (const state of states) {
            for (const value of option.values) {
                next.push({
                    properties: {...state.properties, [option.key]: value.value},
                    parts: [...state.parts, `${option.label}：${value.label}`],
                })
            }
        }
        states = next
    }
    return states.map(state => ({
        properties: state.properties,
        label: state.parts.join(' · '),
    }))
}

export function findDefaultStateIndex(entry: WikiEntry, states: WikiBlockStateVariant[]): number {
    const defaults = entry.defaultProperties
    if (!defaults || !states.length) return 0
    const index = states.findIndex(state =>
        Object.entries(defaults).every(([key, value]) => state.properties[key] === value),
    )
    return index >= 0 ? index : 0
}

export function filterEntries(
    entries: WikiEntry[],
    query: string,
    section: WikiSectionId | 'all',
): WikiEntry[] {
    const normalized = query.trim().toLowerCase()
    return entries.filter(entry => {
        if (section !== 'all' && entry.section !== section) return false
        if (!normalized) return true
        return (
            entry.name.toLowerCase().includes(normalized) ||
            entry.englishName.toLowerCase().includes(normalized) ||
            entry.id.toLowerCase().includes(normalized) ||
            entry.summary.toLowerCase().includes(normalized) ||
            entry.tags.some(tag => tag.toLowerCase().includes(normalized))
        )
    })
}

export function groupEntriesBySection(
    entries: WikiEntry[],
    sections: WikiSection[] = WIKI_SECTIONS,
): { section: WikiSection; entries: WikiEntry[] }[] {
    return [...sections]
        .sort((a, b) => a.priority - b.priority)
        .map(section => ({
            section,
            entries: entries.filter(entry => entry.section === section.id),
        }))
        .filter(group => group.entries.length > 0)
}

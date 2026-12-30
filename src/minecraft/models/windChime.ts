import type {Quad} from './geometry'
import {bakeElements} from './geometry'
import type {ModelResources} from './resources'
import type {ResolvedModel} from './types'

export const WIND_CHIME_COLORS = [
    {id: 'white', label: '白色', hex: '#f9fffe'},
    {id: 'orange', label: '橙色', hex: '#f9801d'},
    {id: 'magenta', label: '品红色', hex: '#c74ebd'},
    {id: 'light_blue', label: '淡蓝色', hex: '#3ab3da'},
    {id: 'yellow', label: '黄色', hex: '#fed83d'},
    {id: 'lime', label: '黄绿色', hex: '#80c71f'},
    {id: 'pink', label: '粉红色', hex: '#f38baa'},
    {id: 'gray', label: '灰色', hex: '#474f52'},
    {id: 'light_gray', label: '淡灰色', hex: '#9d9d97'},
    {id: 'cyan', label: '青色', hex: '#169c9c'},
    {id: 'purple', label: '紫色', hex: '#8932b8'},
    {id: 'blue', label: '蓝色', hex: '#3c44aa'},
    {id: 'brown', label: '棕色', hex: '#835432'},
    {id: 'green', label: '绿色', hex: '#5e7c16'},
    {id: 'red', label: '红色', hex: '#b02e26'},
    {id: 'black', label: '黑色', hex: '#1d1d21'},
] as const

export type WindChimeColor = (typeof WIND_CHIME_COLORS)[number]['id']

export const DEFAULT_WIND_CHIME_COLOR: WindChimeColor = 'pink'
export const WIND_CHIME_VANE_DROP = 4 / 16

const COLOR_SET = new Set<string>(WIND_CHIME_COLORS.map(c => c.id))

export function normalizeWindChimeColor(value?: string): WindChimeColor {
    if (value && COLOR_SET.has(value)) return value as WindChimeColor
    return DEFAULT_WIND_CHIME_COLOR
}

export function resolveWindChimeColors(properties?: Record<string, string>): {
    ribbon: WindChimeColor
    vane: WindChimeColor
} {
    return {
        ribbon: normalizeWindChimeColor(properties?.ribbon),
        vane: normalizeWindChimeColor(properties?.vane),
    }
}

export async function bakeWindChimeItem(
    resources: ModelResources,
    properties?: Record<string, string>,
): Promise<{ quads: Quad[]; renderType: 'cutout' }> {
    const {ribbon, vane} = resolveWindChimeColors(properties)
    const [bodyModel, ribbonModel, vaneModel] = await Promise.all([
        resources.model('shadowsandpetals:item/wind_chime/body'),
        resources.model(`shadowsandpetals:block/wind_chime/main_ribbon_${ribbon}`),
        resources.model(`shadowsandpetals:block/wind_chime/vane_${vane}`),
    ])
    return {
        quads: [
            ...bakeElements(bodyModel),
            ...bakeElements(ribbonModel),
            ...bakeElements(vaneModel),
        ],
        renderType: 'cutout',
    }
}

export async function bakeWindChimeBlockParts(
    resources: ModelResources,
    properties?: Record<string, string>,
): Promise<{
    bodyModel: ResolvedModel
    bodyQuads: Quad[]
    hangingModel: ResolvedModel
    hangingQuads: Quad[]
}> {
    const {ribbon, vane} = resolveWindChimeColors(properties)
    const [bodyModel, ribbonModel, vaneModel] = await Promise.all([
        resources.model(`shadowsandpetals:block/wind_chime/body_${ribbon}`),
        resources.model(`shadowsandpetals:block/wind_chime/main_ribbon_${ribbon}`),
        resources.model(`shadowsandpetals:block/wind_chime/vane_${vane}`),
    ])
    return {
        bodyModel,
        bodyQuads: bakeElements(bodyModel),
        hangingModel: {...ribbonModel, render_type: 'cutout'},
        hangingQuads: [
            ...bakeElements(ribbonModel),
            ...bakeElements(vaneModel),
        ],
    }
}

/**
 * Exact port of WindChimeBlockEntityRenderer.java vane anchor calculation,
 * expressed in centered block coordinates where block top-center is (0, 0.5, 0).
 */
export function computeWindChimeVaneAnchor(
    bodyXDeg: number,
    bodyZDeg: number,
): [number, number, number] {
    const radX = (bodyXDeg * Math.PI) / 180
    const radZ = (bodyZDeg * Math.PI) / 180
    const depth = WIND_CHIME_VANE_DROP * Math.cos(radZ)
    return [
        WIND_CHIME_VANE_DROP * Math.sin(radZ) || 0,
        0.5 - depth * Math.cos(radX),
        -depth * Math.sin(radX) || 0,
    ]
}

export interface WindChimePose {
    bodyX: number
    bodyZ: number
    bodyTwist: number
    vaneX: number
    vaneZ: number
    vaneTwist: number
}

/**
 * Samples a gentle breeze oscillation matching WindChimeMotion.java's natural
 * frequencies (body ~1.5s, vane ~1.15s lagging behind bell, twist ~3.0s).
 * Returns exact zeros at elapsedSeconds <= 0 for deterministic rest bounds.
 */
export function sampleWindChimePose(elapsedSeconds: number): WindChimePose {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) {
        return {bodyX: 0, bodyZ: 0, bodyTwist: 0, vaneX: 0, vaneZ: 0, vaneTwist: 0}
    }
    const t = elapsedSeconds
    const ramp = Math.min(1, t / 0.4)
    const wBody = (Math.PI * 2) / 1.5
    const wVane = (Math.PI * 2) / 1.15
    const wTwist = (Math.PI * 2) / 3.0

    const bodyX = ramp * (4.2 * Math.sin(wBody * t) + 1.8 * Math.sin(wBody * 0.43 * t + 0.7))
    const bodyZ = ramp * (3.5 * Math.sin(wBody * 0.91 * t + 1.1) + 1.4 * Math.sin(wBody * 0.37 * t + 2.2))
    const bodyTwist = ramp * (3.8 * Math.sin(wTwist * t + 0.4) + 1.6 * Math.sin(wTwist * 0.61 * t + 1.7))

    const vaneX = ramp * (8.5 * Math.sin(wVane * t - 0.55) + 3.2 * Math.sin(wBody * 0.43 * t + 0.35))
    const vaneZ = ramp * (7.2 * Math.sin(wVane * 0.89 * t + 0.65) + 2.8 * Math.sin(wBody * 0.37 * t + 1.8))
    const vaneTwist = ramp * (11.5 * Math.sin(wTwist * t - 0.6) + 4.8 * Math.sin(wTwist * 1.37 * t + 0.9))

    return {bodyX, bodyZ, bodyTwist, vaneX, vaneZ, vaneTwist}
}

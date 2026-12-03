import type {BlockstateJson, ModelVariant, StateCondition} from './types'

export function matchesCondition(condition: StateCondition, properties: Record<string, string>): boolean {
    return Object.entries(condition).every(([key, value]) => {
        if (key === 'OR') return (value as StateCondition[]).some(part => matchesCondition(part, properties))
        if (key === 'AND') return (value as StateCondition[]).every(part => matchesCondition(part, properties))
        if (typeof value !== 'string' && typeof value !== 'boolean') throw new Error(`不支持的状态条件：${key}`)
        const text = String(value)
        const inverse = text.startsWith('!')
        const found = (inverse ? text.slice(1) : text).split('|').includes(properties[key] ?? '')
        return inverse ? !found : found
    })
}

// Java's 48-bit LCG and WeightedBakedModel's nextLong -> signed low int selection.
export class ModelRandom {
    private state: bigint

    constructor(seed: number) {
        this.state = (BigInt(Math.trunc(seed)) ^ 0x5deece66dn) & ((1n << 48n) - 1n)
    }

    private next(bits: number): number {
        this.state = (this.state * 0x5deece66dn + 11n) & ((1n << 48n) - 1n)
        return Number(this.state >> BigInt(48 - bits))
    }

    weighted(total: number): number {
        this.next(32)
        const low = this.next(32) | 0
        return Math.abs(low) % total
    }
}

export function chooseVariant(value: ModelVariant | ModelVariant[], seed = 42): ModelVariant {
    const choices = Array.isArray(value) ? value : [value]
    if (!choices.length) throw new Error('模型变体列表为空')
    const total = choices.reduce((sum, v) => sum + (v.weight ?? 1), 0)
    if (choices.some(v => !Number.isInteger(v.weight ?? 1) || (v.weight ?? 1) < 1)) throw new Error('模型 weight 必须为正整数')
    let index = new ModelRandom(seed).weighted(total)
    for (const choice of choices) {
        index -= choice.weight ?? 1
        if (index < 0) return choice
    }
    return choices[0]!
}

export function selectBlockModels(state: BlockstateJson, properties: Record<string, string>, seed = 42): ModelVariant[] {
    if (state.variants) {
        const variant = Object.entries(state.variants).find(([key]) => !key || key.split(',').every(part => {
            const [name = '', value = ''] = part.split('=')
            return value.split('|').includes(properties[name] ?? '')
        }))
        if (!variant) throw new Error(`没有匹配的方块状态：${JSON.stringify(properties)}`)
        return [chooseVariant(variant[1], seed)]
    }
    if (state.multipart) return state.multipart.filter(part => !part.when || matchesCondition(part.when, properties))
        .map(part => chooseVariant(part.apply, seed))
    throw new Error('blockstates 中缺少 variants 或 multipart')
}

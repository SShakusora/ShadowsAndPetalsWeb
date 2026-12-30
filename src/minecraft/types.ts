import type {ItemTooltipData} from './tooltip/types'

export interface RockerySizeDecorator {
    type: 'rockery-size'
    width: number
    height: number
    depth: number
}

export type ItemDecorator = RockerySizeDecorator

export interface SlotItem {
    name: string
    icon?: string
    count?: number
    bar?: { width: number; color: string }
    cooldown?: number
    decorators?: ItemDecorator[]
    tooltip?: ItemTooltipData
}

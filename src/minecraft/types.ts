import type {ItemTooltipData} from './tooltip/types'

export interface SlotItem {
    name: string
    icon?: string
    count?: number
    bar?: { width: number; color: string }
    cooldown?: number
    tooltip?: ItemTooltipData
}

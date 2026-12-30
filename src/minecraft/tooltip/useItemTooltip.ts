import {computed, reactive, shallowRef} from 'vue'
import type {ItemTooltipData} from './types'

interface Trigger {
    owner: HTMLElement
    data: () => ItemTooltipData
    scale: () => number
    x: number
    y: number
}

export const tooltipId = 'minecraft-item-tooltip'
const pointer = shallowRef<Trigger>()
const focus = shallowRef<Trigger>()
const pinned = shallowRef<Trigger>()
export const tooltipContext = reactive({advanced: false, shift: false, control: false})
export const activeTooltip = computed(() => pinned.value ?? pointer.value ?? focus.value)
export const tooltipPinned = computed(() => !!pinned.value)

export function hoverTooltip(owner: HTMLElement, data: Trigger['data'], scale: Trigger['scale'], x: number, y: number): void {
    if (!pinned.value) pointer.value = {owner, data, scale, x, y}
}

export function moveTooltip(owner: HTMLElement, x: number, y: number): void {
    if (pointer.value?.owner === owner && !pinned.value) pointer.value = {...pointer.value, x, y}
}

export function leaveTooltip(owner: HTMLElement): void {
    if (pointer.value?.owner === owner) pointer.value = undefined
}

export function focusTooltip(owner: HTMLElement, data: Trigger['data'], scale: Trigger['scale']): void {
    const rect = owner.getBoundingClientRect()
    focus.value = {owner, data, scale, x: rect.right, y: rect.bottom}
}

export function blurTooltip(owner: HTMLElement): void {
    if (focus.value?.owner === owner) focus.value = undefined
}

export function pinTooltip(owner: HTMLElement, data: Trigger['data'], scale: Trigger['scale']): void {
    if (pinned.value?.owner === owner) {
        dismissTooltip();
        return
    }
    const rect = owner.getBoundingClientRect()
    pinned.value = {owner, data, scale, x: rect.right, y: rect.bottom}
}

export function removeTooltip(owner: HTMLElement): void {
    leaveTooltip(owner);
    blurTooltip(owner)
    if (pinned.value?.owner === owner) pinned.value = undefined
}

export function dismissTooltip(): void {
    pointer.value = undefined;
    focus.value = undefined;
    pinned.value = undefined
}

export function repositionTooltip(): void {
    if (pinned.value) {
        const rect = pinned.value.owner.getBoundingClientRect()
        pinned.value = {...pinned.value, x: rect.right, y: rect.bottom}
    } else if (focus.value && !pointer.value) {
        const rect = focus.value.owner.getBoundingClientRect()
        focus.value = {...focus.value, x: rect.right, y: rect.bottom}
    } else pointer.value = undefined
}

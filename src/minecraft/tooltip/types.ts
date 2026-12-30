export interface TooltipStyle {
    color?: string
    bold?: boolean
    italic?: boolean
    underlined?: boolean
    strikethrough?: boolean
    obfuscated?: boolean
    font?: string
}

export interface TooltipRun {
    text: string;
    style: TooltipStyle
}

export type TooltipElement =
    | { kind: 'text'; runs: TooltipRun[] }
    | { kind: 'custom'; type: string; data: unknown; alt: string }

export interface TooltipTheme {
    backgroundStart: number
    backgroundEnd: number
    borderStart: number
    borderEnd: number
}

export interface ItemTooltipData {
    schemaVersion: 1
    elements: TooltipElement[]
    locale: string
    source: 'manual' | 'client-export'
    theme?: Partial<TooltipTheme>
    advanced?: TooltipElement[] // Appended only in advanced mode.
    shift?: TooltipElement[] // Appended while Shift is held.
    control?: TooltipElement[]
}

export interface TooltipContext {
    advanced: boolean;
    shift: boolean;
    control: boolean
}

export interface TooltipComponent {
    width: number
    height: number
    alt: string
    animated?: boolean

    renderText(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void

    renderImage(ctx: CanvasRenderingContext2D, x: number, y: number): void
}

export interface TooltipLayout {
    width: number
    height: number
    components: { component: TooltipComponent; y: number }[]
    animated: boolean
}

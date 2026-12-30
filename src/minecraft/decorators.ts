export const ROCKERY_DIGIT_WIDTH = 3
export const ROCKERY_DIGIT_HEIGHT = 5
export const ROCKERY_DIGIT_GAP = 1
export const ROCKERY_DIGITS_SHEET_WIDTH = ROCKERY_DIGIT_WIDTH * 9
export const ROCKERY_DIGITS_SHEET_HEIGHT = ROCKERY_DIGIT_HEIGHT * 3
export const ROCKERY_DIGITS_TEXTURE_REL = 'mc/assets/shadowsandpetals/textures/gui/rockery_size_digits.png'

export interface RockeryDigitSprite {
    axis: 'width' | 'height' | 'depth'
    digit: number
    x: number
    y: number
    u: number
    v: number
    width: number
    height: number
}

/**
 * Mirrors RockerySizeItemDecorator.java: blits three 3×5 digits from
 * textures/gui/rockery_size_digits.png (27×15, 3 rows × 9 digits 1..9)
 * at (0, 0), (4, 0), and (8, 0) in 16×16 slot pixel coordinates.
 */
export function computeRockerySizeSprites(
    width: number,
    height: number,
    depth: number,
): RockeryDigitSprite[] {
    const axes: { axis: RockeryDigitSprite['axis']; row: number; digit: number }[] = [
        {axis: 'width', row: 0, digit: width},
        {axis: 'height', row: 1, digit: height},
        {axis: 'depth', row: 2, digit: depth},
    ]
    const sprites: RockeryDigitSprite[] = []
    for (const {axis, row, digit} of axes) {
        if (!Number.isInteger(digit) || digit < 1 || digit > 9) continue
        sprites.push({
            axis,
            digit,
            x: row * (ROCKERY_DIGIT_WIDTH + ROCKERY_DIGIT_GAP),
            y: 0,
            u: (digit - 1) * ROCKERY_DIGIT_WIDTH,
            v: row * ROCKERY_DIGIT_HEIGHT,
            width: ROCKERY_DIGIT_WIDTH,
            height: ROCKERY_DIGIT_HEIGHT,
        })
    }
    return sprites
}

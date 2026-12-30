import type {SlotItem} from '../types'
import type {ItemTooltipData} from './types'
import {textElement} from './normalize'

export const exampleItems: { id: string; item: SlotItem }[] = [
    {
        id: 'shadowsandpetals:maple_sapling', item: {
            name: '枫树树苗', count: 2,
            tooltip: {
                schemaVersion: 1, locale: 'zh_cn', source: 'manual',
                elements: [textElement('枫树树苗')],
                advanced: [textElement({text: 'shadowsandpetals:maple_sapling', color: 'dark_gray'})],
            },
        }
    },
    {
        id: 'shadowsandpetals:red_roof_tile_stairs', item: {
            name: '红瓦楼梯', count: 3,
            tooltip: {
                schemaVersion: 1, locale: 'zh_cn', source: 'manual',
                elements: [textElement('红瓦楼梯'), textElement({text: '一砖一瓦，筑起心中的庭院。', color: 'gray'})],
                advanced: [textElement({text: 'shadowsandpetals:red_roof_tile_stairs', color: 'dark_gray'})],
            },
        }
    },
    {
        id: 'shadowsandpetals:aluminum_ingot', item: {
            name: '至纯铝锭', count: 1, bar: {width: 9, color: '#66dd33'},
            tooltip: {
                schemaVersion: 1, locale: 'zh_cn', source: 'manual',
                elements: [
                    textElement({text: '至纯铝锭', color: 'aqua', italic: true}),
                    textElement({text: '耐久 III', color: 'gray'}),
                    textElement({text: '经验修补', color: 'gray'}),
                    textElement({text: '「发出凌厉的微光。」', color: 'dark_purple', italic: true}),
                    textElement(''),
                    textElement({text: '在主手时：', color: 'gray'}),
                    textElement({text: ' +3 攻击伤害', color: 'dark_green'}),
                    textElement({text: '按住 Shift 查看更多', color: 'dark_gray'}),
                ],
                advanced: [textElement({text: '耐久：180 / 250', color: 'white'}),
                    textElement({text: 'shadowsandpetals:aluminum_ingot', color: 'dark_gray'}),
                    textElement({text: '6 个组件', color: 'dark_gray'})],
                shift: [textElement({
                    text: '这是一份展示富文本样式的固定样例，并非铝锭在游戏中的实际属性。',
                    color: 'gold'
                })],
            },
        }
    },
]

export function longTooltip(): ItemTooltipData {
    return {
        schemaVersion: 1, locale: 'zh_cn', source: 'manual', elements: [textElement('长说明测试'),
            ...Array.from({length: 40}, (_, i) => textElement({
                text: `第 ${i + 1} 行：织影落花 · Shadows and Petals`,
                color: i % 2 ? 'gray' : 'white'
            }))]
    }
}

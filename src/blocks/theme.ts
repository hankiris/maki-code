// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Maki 程式工坊
//
// 積木區外觀：仿 SPIKE／Scratch 的分類選單（彩色圓點＋文字）與明亮配色。

import * as Blockly from 'blockly/core';
import { COLOR } from './definitions';

/** 內建積木（如果、重複、運算、變數）也換成同一套配色。 */
const blockStyles = {
    logic_blocks: { colourPrimary: COLOR.operator },
    math_blocks: { colourPrimary: COLOR.operator },
    text_blocks: { colourPrimary: COLOR.operator },
    loop_blocks: { colourPrimary: COLOR.wait },
    variable_blocks: { colourPrimary: COLOR.variable },
    procedure_blocks: { colourPrimary: COLOR.myblock },
};

export const lightTheme = Blockly.Theme.defineTheme('maki-light', {
    name: 'maki-light',
    base: Blockly.Themes.Classic,
    blockStyles,
    componentStyles: {
        workspaceBackgroundColour: '#F7F8FA',
        toolboxBackgroundColour: '#FFFFFF',
        toolboxForegroundColour: '#575E75',
        flyoutBackgroundColour: '#FFFFFF',
        flyoutForegroundColour: '#575E75',
        flyoutOpacity: 1,
        scrollbarColour: '#CECDCE',
        insertionMarkerColour: '#000000',
        insertionMarkerOpacity: 0.2,
    },
    fontStyle: {
        family: '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", "Helvetica Neue", Arial, sans-serif',
        weight: 'bold',
        size: 12,
    },
});

export const darkTheme = Blockly.Theme.defineTheme('maki-dark', {
    name: 'maki-dark',
    base: lightTheme,
    componentStyles: {
        workspaceBackgroundColour: '#1E1F24',
        toolboxBackgroundColour: '#2A2B31',
        toolboxForegroundColour: '#E6E6E6',
        flyoutBackgroundColour: '#2F3037',
        flyoutForegroundColour: '#E6E6E6',
        flyoutOpacity: 1,
        scrollbarColour: '#5A5B63',
    },
});

/** 分類：上面是彩色圓點，下面是文字，選到時圓點外圈加粗。 */
class MakiCategory extends Blockly.ToolboxCategory {
    protected override addColourBorder_(colour: string): void {
        this.rowDiv_?.style.setProperty('--maki-cat-colour', colour);
    }

    protected override createIconDom_(): Element {
        const dot = document.createElement('div');
        dot.className = 'maki-cat-dot';
        return dot;
    }

    override setSelected(isSelected: boolean): void {
        this.rowDiv_?.classList.toggle('maki-cat-selected', isSelected);
        const ariaSelected = isSelected ? 'true' : 'false';
        this.htmlDiv_?.setAttribute('aria-selected', ariaSelected);
    }
}

let registered = false;

export function registerTheme(): void {
    if (registered) {
        return;
    }
    registered = true;
    Blockly.registry.register(
        Blockly.registry.Type.TOOLBOX_ITEM,
        Blockly.ToolboxCategory.registrationName,
        MakiCategory,
        true,
    );
}

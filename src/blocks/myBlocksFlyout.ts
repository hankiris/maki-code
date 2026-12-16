// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 「我的積木」分類：除了建立、呼叫積木以外，
// 每個我的積木的「輸入」也直接列在這裡，拖出來就能在定義裡使用（像 Scratch 一樣）。

import * as Blockly from 'blockly/core';

const DEF_TYPES = ['procedures_defnoreturn', 'procedures_defreturn'];

export function myBlocksFlyout(workspace: Blockly.WorkspaceSvg): Element[] {
    const items = Blockly.Procedures.flyoutCategory(workspace);

    for (const def of workspace.getTopBlocks(true)) {
        if (!DEF_TYPES.includes(def.type)) {
            continue;
        }
        const vars = (
            def as unknown as { getVarModels: () => Blockly.VariableModel[] }
        ).getVarModels();
        if (vars.length === 0) {
            continue;
        }
        const name = def.getFieldValue('NAME') as string;

        const label = Blockly.utils.xml.createElement('label');
        label.setAttribute('text', `「${name}」的輸入（只能放在它的定義裡）`);
        items.push(label);

        for (const v of vars) {
            const block = Blockly.utils.xml.createElement('block');
            block.setAttribute('type', 'variables_get');
            block.setAttribute('gap', '8');
            const field = Blockly.utils.xml.createElement('field');
            field.setAttribute('name', 'VAR');
            field.setAttribute('id', v.getId());
            field.textContent = v.name;
            block.appendChild(field);
            items.push(block);
        }
    }

    return items;
}

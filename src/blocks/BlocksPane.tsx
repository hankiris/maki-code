// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 積木編輯區。開啟積木檔時顯示在 Python 編輯器左邊，
// 積木一改變就把產生的 Python 寫回編輯器，存檔與執行都沿用原本的流程。

import * as Blockly from 'blockly/core';
import type * as monaco from 'monaco-editor';
import React, { useEffect, useRef, useState } from 'react';
import { useTernaryDarkMode } from 'usehooks-ts';
import {
    isBlocksFile,
    parseBlocksState,
    serializeBlocksFile,
    setupBlocks,
} from './generator';
import { myBlocksFlyout } from './myBlocksFlyout';
import { darkTheme, lightTheme, registerTheme } from './theme';
import { toolbox } from './toolbox';
import './blocks.scss';

type BlocksPaneProps = {
    editor: monaco.editor.IStandaloneCodeEditor | undefined;
    /** 切換積木模式時通知外層調整版面。 */
    onModeChange: (isBlocks: boolean) => void;
    /** 右邊的 Python 是否顯示。 */
    showPython: boolean;
    onTogglePython: () => void;
};

const BlocksPane: React.FunctionComponent<BlocksPaneProps> = ({
    editor,
    onModeChange,
    showPython,
    onTogglePython,
}) => {
    const divRef = useRef<HTMLDivElement>(null);
    const workspaceRef = useRef<Blockly.WorkspaceSvg>();
    // 剛載入積木時要調整捲動位置，但要等積木區真的顯示出來（有寬度）才能算
    const needsPositionRef = useRef(false);
    const [model, setModel] = useState<monaco.editor.ITextModel | null>(null);
    const { isDarkMode } = useTernaryDarkMode();

    // 追蹤目前開啟的檔案是不是積木檔
    useEffect(() => {
        if (!editor) {
            return;
        }
        const check = () => {
            const m = editor.getModel();
            const blocks = !!m && isBlocksFile(m.getValue());
            setModel(blocks ? m : null);
            // 積木模式下 Python 只能看不能改，字也小一點
            editor.updateOptions({ readOnly: blocks, fontSize: blocks ? 14 : 18 });
        };
        check();
        const sub = editor.onDidChangeModel(check);
        return () => sub.dispose();
    }, [editor]);

    useEffect(() => {
        onModeChange(model !== null);
    }, [model, onModeChange]);

    // 建立積木工作區（只建立一次）
    useEffect(() => {
        if (!divRef.current) {
            return;
        }
        setupBlocks();
        registerTheme();
        const ws = Blockly.inject(divRef.current, {
            toolbox,
            theme: lightTheme,
            renderer: 'zelos',
            media: `${process.env.PUBLIC_URL}/blockly-media/`,
            trashcan: true,
            sounds: false,
            zoom: {
                controls: true,
                wheel: true,
                startScale: 0.8,
                maxScale: 2,
                minScale: 0.4,
            },
            move: { scrollbars: true, drag: true, wheel: false },
            grid: { spacing: 40, length: 2, colour: '#D9DCE3', snap: false },
        });
        workspaceRef.current = ws;
        ws.registerToolboxCategoryCallback('PROCEDURE', myBlocksFlyout);
        // 方便除錯：在瀏覽器主控台可用 window.makiWorkspace 查看積木
        (window as unknown as { makiWorkspace: unknown }).makiWorkspace = ws;

        const div = divRef.current;
        const observer = new ResizeObserver(() => {
            Blockly.svgResize(ws);
            if (needsPositionRef.current && div.clientWidth > 0) {
                needsPositionRef.current = false;
                // 積木預設貼著左邊的選單，往右下移一點，拖積木時才不會不小心丟進選單被刪掉
                ws.scroll(ws.scrollX + 80, ws.scrollY + 24);
            }
        });
        observer.observe(divRef.current);

        return () => {
            observer.disconnect();
            ws.dispose();
            workspaceRef.current = undefined;
        };
    }, []);

    useEffect(() => {
        workspaceRef.current?.setTheme(isDarkMode ? darkTheme : lightTheme);
    }, [isDarkMode]);

    // 開啟積木檔：載入積木，之後積木的每次修改都寫回檔案
    useEffect(() => {
        const ws = workspaceRef.current;
        if (!ws || !model) {
            return;
        }

        let loading = true;
        Blockly.Events.disable();
        try {
            ws.clear();
            const state = parseBlocksState(model.getValue());
            if (state) {
                Blockly.serialization.workspaces.load(state, ws);
            }
        } catch (err) {
            console.error('無法載入積木：', err);
        } finally {
            Blockly.Events.enable();
        }
        ws.clearUndo();
        needsPositionRef.current = true;
        if (divRef.current && divRef.current.clientWidth > 0) {
            // 積木區已經顯示（例如在兩個積木檔之間切換），直接調整
            Blockly.svgResize(ws);
            needsPositionRef.current = false;
            ws.scroll(ws.scrollX + 80, ws.scrollY + 24);
        }
        setTimeout(() => {
            loading = false;
        }, 0);

        const listener = (e: Blockly.Events.Abstract) => {
            if (loading || e.isUiEvent) {
                return;
            }
            const text = serializeBlocksFile(ws);
            if (text !== model.getValue()) {
                model.setValue(text);
            }
        };
        ws.addChangeListener(listener);

        return () => {
            ws.removeChangeListener(listener);
        };
    }, [model]);

    return (
        <div
            className="pb-blocks-pane"
            // 積木區用 Blockly 自己的右鍵選單
            onContextMenu={(e) => e.stopPropagation()}
        >
            <div className="pb-blocks-workspace" ref={divRef} />
            <button
                type="button"
                className={
                    showPython
                        ? 'pb-blocks-python-toggle pb-active'
                        : 'pb-blocks-python-toggle'
                }
                onClick={onTogglePython}
                title={showPython ? '隱藏 Python 程式' : '顯示積木對應的 Python 程式'}
            >
                {'</>'} Python
            </button>
        </div>
    );
};

export default BlocksPane;

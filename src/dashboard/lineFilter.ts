// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Maki 程式工坊
//
// 從主機的輸出中挑出監看資料行（@@MK 開頭），交給數值面板，
// 其他文字照常顯示在輸出視窗。

import { MONITOR_PREFIX } from './monitorProgram';

export class MonitorLineFilter {
    private held = '';
    private passthrough = false;

    constructor(
        private readonly write: (text: string) => void,
        private readonly onLine: (line: string) => void,
    ) {}

    feed(chunk: string): void {
        let text = chunk;
        let out = '';
        while (text) {
            const nl = text.indexOf('\n');
            const piece = nl < 0 ? text : text.slice(0, nl + 1);
            text = nl < 0 ? '' : text.slice(nl + 1);

            if (this.passthrough) {
                out += piece;
                if (piece.endsWith('\n')) {
                    this.passthrough = false;
                }
                continue;
            }

            const candidate = this.held + piece;
            if (candidate.endsWith('\n')) {
                this.held = '';
                const line = candidate.replace(/\r?\n$/, '');
                if (line.startsWith(MONITOR_PREFIX)) {
                    this.onLine(line);
                } else {
                    out += candidate;
                }
            } else if (
                MONITOR_PREFIX.startsWith(candidate) ||
                candidate.startsWith(MONITOR_PREFIX)
            ) {
                // 可能是資料行，先留著等換行
                this.held = candidate;
            } else {
                out += candidate;
                this.held = '';
                this.passthrough = true;
            }
        }
        if (out) {
            this.write(out);
        }
    }
}

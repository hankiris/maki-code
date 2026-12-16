// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Maki 程式工坊
//
// 監看輸出視窗的文字，遇到 Python 的 Traceback 時，在後面補上中文說明。

import { describeLocation, explainError, isErrorLine } from './explain';

const YELLOW_BOLD = '\x1b[1;33m';
const YELLOW = '\x1b[33m';
const GRAY = '\x1b[90m';
const RESET = '\x1b[0m';

/** 把說明排成輸出視窗用的文字（含顏色碼）。 */
export function formatForTerminal(lines: readonly string[]): string | undefined {
    const e = explainError(lines);
    if (!e) {
        return undefined;
    }
    if (e.stopped) {
        return `\r\n${GRAY}【已停止】${e.title}${RESET}\r\n`;
    }
    const where = describeLocation(e);
    return (
        `\r\n${YELLOW_BOLD}【錯誤】${where ? `${where}：` : ''}${e.title}${RESET}\r\n` +
        `${YELLOW}【建議】${e.hint}${RESET}\r\n\r\n`
    );
}

/**
 * 逐段接收輸出文字。看到 Traceback 的錯誤種類那一行之後，
 * 等輸出停下來（Pybricks 有時會在錯誤後再印幾行說明），再送出中文說明。
 */
export class TracebackWatcher {
    private partial = '';
    private lines: string[] = [];
    private inTraceback = false;
    private sawError = false;
    private timer: ReturnType<typeof setTimeout> | undefined;

    constructor(
        private readonly write: (text: string) => void,
        private readonly delayMs = 400,
    ) {}

    feed(chunk: string): void {
        this.write(chunk);

        const parts = (this.partial + chunk).split('\n');
        this.partial = parts.pop() ?? '';

        for (const raw of parts) {
            const line = raw.replace(/\r$/, '');
            if (line.startsWith('Traceback (most recent call last)')) {
                this.inTraceback = true;
                this.sawError = false;
                this.lines = [];
            }
            if (!this.inTraceback) {
                continue;
            }
            this.lines.push(line);
            if (isErrorLine(line)) {
                this.sawError = true;
            }
        }

        // 錯誤那一行可能還沒換行就結束了
        if (this.inTraceback && !this.sawError && isErrorLine(this.partial)) {
            this.sawError = true;
        }

        if (this.sawError) {
            if (this.timer) {
                clearTimeout(this.timer);
            }
            this.timer = setTimeout(() => this.flush(), this.delayMs);
        }
    }

    /** 立刻送出說明（測試用，或程式結束時）。 */
    flush(): void {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = undefined;
        }
        if (!this.sawError) {
            return;
        }
        const all = this.partial ? [...this.lines, this.partial] : this.lines;
        const text = formatForTerminal(all);
        this.inTraceback = false;
        this.sawError = false;
        this.lines = [];
        if (text) {
            this.write(text);
        }
    }

    dispose(): void {
        if (this.timer) {
            clearTimeout(this.timer);
        }
    }
}

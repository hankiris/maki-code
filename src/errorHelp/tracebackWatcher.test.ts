// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Maki 程式工坊

import { TracebackWatcher } from './tracebackWatcher';

jest.useFakeTimers();

test('切成好幾段送來的 Traceback 也能補上中文說明', () => {
    const out: string[] = [];
    const w = new TracebackWatcher((t) => out.push(t));
    w.feed('hello\r\nTrace');
    w.feed('back (most recent call last):\r\n  File "main.py", li');
    w.feed('ne 9, in <module>\r\nOSError: [Errno 19] ENODEV:\r\n');
    w.feed('Unable to access device on port A.\r\n');
    expect(out.join('')).not.toContain('【錯誤】');
    jest.advanceTimersByTime(500);
    const all = out.join('');
    expect(all).toContain('【錯誤】main.py 第 9 行：主機在某個埠上找不到你寫的裝置。');
    expect(all.indexOf('【錯誤】')).toBeGreaterThan(all.indexOf('Unable to access'));
});

test('一般輸出不會多出說明', () => {
    const out: string[] = [];
    const w = new TracebackWatcher((t) => out.push(t));
    w.feed('ValueError: 這只是印出來的文字\r\n');
    jest.advanceTimersByTime(500);
    expect(out.join('')).not.toContain('【');
});

test('連續兩次錯誤各自說明', () => {
    const out: string[] = [];
    const w = new TracebackWatcher((t) => out.push(t));
    const tb = (e: string) =>
        `Traceback (most recent call last):\r\n  File "main.py", line 2, in <module>\r\n${e}\r\n`;
    w.feed(tb("NameError: name 'a' isn't defined"));
    jest.advanceTimersByTime(500);
    w.feed(tb('ZeroDivisionError: divide by zero'));
    jest.advanceTimersByTime(500);
    const all = out.join('');
    expect(all).toContain('找不到「a」');
    expect(all).toContain('除以 0');
});

// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Maki 程式工坊

import { describeLocation, explainError, isErrorLine } from './explain';

const tb = (...last: string[]) => [
    'Traceback (most recent call last):',
    '  File "main.py", line 3, in <module>',
    '  File "drive.py", line 12, in go',
    ...last,
];

test('NameError 指出名稱與最內層行號', () => {
    const e = explainError(tb("NameError: name 'moter' isn't defined"));
    expect(e?.kind).toBe('NameError');
    expect(e?.title).toContain('moter');
    expect(e?.file).toBe('drive.py');
    expect(e?.line).toBe(12);
    expect(describeLocation(e!)).toBe('drive.py 第 12 行');
});

test('ENODEV 接線問題（含 Pybricks 附加說明）', () => {
    const e = explainError(
        tb(
            'OSError: [Errno 19] ENODEV:',
            '-------------------------------------',
            'Unable to access device on port A.',
        ),
    );
    expect(e?.title).toContain('找不到');
    expect(e?.hint).toContain('Port');
});

test('文字加數字', () => {
    const e = explainError(
        tb("TypeError: unsupported types for __add__: 'str', 'int'"),
    );
    expect(e?.title).toBe('不能把文字（str）和整數（int）相加（+）。');
    expect(e?.hint).toContain('str(');
});

test('AttributeError 拼錯功能名稱', () => {
    const e = explainError(
        tb("AttributeError: 'Motor' object has no attribute 'runn'"),
    );
    expect(e?.title).toContain('runn');
});

test('編譯時的語法錯誤（沒有 in <module>）', () => {
    const e = explainError([
        'Traceback (most recent call last):',
        '  File "main.py", line 7',
        'SyntaxError: invalid syntax',
    ]);
    expect(e?.line).toBe(7);
    expect(e?.title).toContain('語法錯誤');
});

test('按停止不算錯誤', () => {
    const e = explainError(tb('SystemExit:'));
    expect(e?.stopped).toBe(true);
    expect(explainError(tb('KeyboardInterrupt:'))?.stopped).toBe(true);
});

test('未知錯誤也有通用說明', () => {
    const e = explainError(tb('FooError: something'));
    expect(e?.title).toContain('FooError');
});

test('Windows 換行與一般輸出', () => {
    expect(explainError(['hello\r', 'world'])).toBeUndefined();
    expect(isErrorLine('ValueError: bad')).toBe(true);
    expect(isErrorLine('  ValueError: bad')).toBe(false);
    expect(isErrorLine('Error count: 3')).toBe(false);
});

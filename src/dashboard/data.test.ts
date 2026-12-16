// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW

import { batteryPercent, dashboardStore, parseMonitorLine } from './data';
import { MonitorLineFilter } from './lineFilter';

test('解析數值行', () => {
    const s = parseMonitorLine(
        '@@MK A=m:-123:450;C=c:37:black;D=u:2000;E=f:3.5:1;H=-90:2:-5:8123',
    );
    expect(s?.ports.A).toEqual({ kind: 'motor', angle: -123, speed: 450 });
    expect(s?.ports.C).toEqual({ kind: 'color', reflection: 37, color: 'black' });
    expect(s?.ports.D).toEqual({ kind: 'ultrasonic', distance: 2000 });
    expect(s?.ports.E).toEqual({ kind: 'force', force: 3.5, pressed: true });
    expect(s?.ports.B).toBeUndefined();
    expect(s?.hub).toEqual({ heading: -90, pitch: 2, roll: -5, voltage: 8123 });
    expect(parseMonitorLine('hello')).toBeUndefined();
});

test('資料行不會出現在輸出視窗，其他文字照常顯示', () => {
    const shown: string[] = [];
    const lines: string[] = [];
    const f = new MonitorLineFilter(
        (t) => shown.push(t),
        (l) => lines.push(l),
    );
    f.feed('hi\r\n@@M');
    f.feed('K A=m:1:2\r\n@@MK H=0:0:0:8000\r\nabc');
    f.feed('def\r\n@x\r\n');
    expect(lines).toEqual(['@@MK A=m:1:2', '@@MK H=0:0:0:8000']);
    expect(shown.join('')).toBe('hi\r\nabcdef\r\n@x\r\n');
});

test('換了裝置就清掉舊的折線圖資料', () => {
    dashboardStore.push({ ports: { A: { kind: 'motor', angle: 0, speed: 10 } } });
    dashboardStore.push({ ports: { A: { kind: 'motor', angle: 0, speed: 20 } } });
    expect(dashboardStore.history.get('A:motor')).toEqual([10, 20]);
    dashboardStore.push({
        ports: { A: { kind: 'color', reflection: 50, color: 'red' } },
    });
    expect(dashboardStore.history.get('A:motor')).toBeUndefined();
    expect(dashboardStore.history.get('A:color')).toEqual([50]);
});

test('電池電量百分比', () => {
    expect(batteryPercent(8190)).toBe(100);
    expect(batteryPercent(8400)).toBe(100);
    expect(batteryPercent(6000)).toBe(0);
    expect(batteryPercent(7095)).toBe(50);
});

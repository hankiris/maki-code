// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 數值面板的資料：解析監看程式印出的資料行，並保存最近的歷史給折線圖用。

import { MONITOR_PREFIX } from './monitorProgram';

export type PortName = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export const PORT_NAMES: PortName[] = ['A', 'B', 'C', 'D', 'E', 'F'];

export type PortValue =
    | { kind: 'motor'; angle: number; speed: number }
    | { kind: 'color'; reflection: number; color: string }
    | { kind: 'ultrasonic'; distance: number }
    | { kind: 'force'; force: number; pressed: boolean };

export type HubValue = {
    heading: number;
    pitch: number;
    roll: number;
    voltage: number;
};

export type Snapshot = {
    ports: Partial<Record<PortName, PortValue>>;
    hub?: HubValue;
};

/** 解析一行資料，不是資料行就回傳 undefined。 */
export function parseMonitorLine(line: string): Snapshot | undefined {
    if (!line.startsWith(MONITOR_PREFIX)) {
        return undefined;
    }
    const snap: Snapshot = { ports: {} };
    for (const part of line.slice(MONITOR_PREFIX.length).trim().split(';')) {
        const [name, value] = part.split('=');
        if (!value) {
            continue;
        }
        const f = value.split(':');
        if (name === 'H') {
            snap.hub = {
                heading: Number(f[0]),
                pitch: Number(f[1]),
                roll: Number(f[2]),
                voltage: Number(f[3]),
            };
            continue;
        }
        if (!PORT_NAMES.includes(name as PortName)) {
            continue;
        }
        const port = name as PortName;
        switch (f[0]) {
            case 'm':
                snap.ports[port] = {
                    kind: 'motor',
                    angle: Number(f[1]),
                    speed: Number(f[2]),
                };
                break;
            case 'c':
                snap.ports[port] = {
                    kind: 'color',
                    reflection: Number(f[1]),
                    color: f[2],
                };
                break;
            case 'u':
                snap.ports[port] = { kind: 'ultrasonic', distance: Number(f[1]) };
                break;
            case 'f':
                snap.ports[port] = {
                    kind: 'force',
                    force: Number(f[1]),
                    pressed: f[2] === '1',
                };
                break;
        }
    }
    return snap;
}

/** 每個卡片折線圖要畫的主要數值。 */
export function primaryValue(v: PortValue): number {
    switch (v.kind) {
        case 'motor':
            return v.speed;
        case 'color':
            return v.reflection;
        case 'ultrasonic':
            return v.distance;
        case 'force':
            return v.force;
    }
}

// 電量換算：Pybricks 韌體對 SPIKE 鋰電池的設定是 8190 mV 充飽、6000 mV 關機、6800 mV 以下警告
const BATTERY_FULL_MV = 8190;
const BATTERY_EMPTY_MV = 6000;
export const BATTERY_LOW_MV = 6800;

/** 用電壓估計剩餘電量（直線換算，只是大概的值）。 */
export function batteryPercent(mv: number): number {
    const pct = ((mv - BATTERY_EMPTY_MV) / (BATTERY_FULL_MV - BATTERY_EMPTY_MV)) * 100;
    return Math.round(Math.max(0, Math.min(100, pct)));
}

const HISTORY = 80;

type Listener = () => void;

/** 很小的全域資料庫：輸出視窗收到資料行就放進來，面板訂閱它。 */
class DashboardStore {
    latest: Snapshot = { ports: {} };
    /** 監看或遙控程式剛要開始下載（不是使用者自己的程式）。 */
    helperStarting = false;
    lastUpdate = 0;
    history = new Map<string, number[]>();
    private listeners = new Set<Listener>();

    push(snap: Snapshot, now = Date.now()): void {
        // 埠的種類改變（換了裝置）就清掉舊的歷史
        for (const p of PORT_NAMES) {
            const v = snap.ports[p];
            const key = v ? `${p}:${v.kind}` : undefined;
            for (const k of this.history.keys()) {
                if (k.startsWith(`${p}:`) && k !== key) {
                    this.history.delete(k);
                }
            }
            if (v && key) {
                this.append(key, primaryValue(v));
            }
        }
        if (snap.hub) {
            this.append('H:heading', snap.hub.heading);
        }
        this.latest = snap;
        this.lastUpdate = now;
        this.listeners.forEach((l) => l());
    }

    private append(key: string, value: number): void {
        const arr = this.history.get(key) ?? [];
        arr.push(value);
        if (arr.length > HISTORY) {
            arr.shift();
        }
        this.history.set(key, arr);
    }

    subscribe(l: Listener): () => void {
        this.listeners.add(l);
        return () => {
            this.listeners.delete(l);
        };
    }
}

export const dashboardStore = new DashboardStore();

// 方便除錯：在瀏覽器主控台可用 window.makiDashboard 查看或送入模擬資料
if (typeof window !== 'undefined') {
    (window as unknown as { makiDashboard: unknown }).makiDashboard = {
        store: dashboardStore,
        feed: (line: string) => {
            const snap = parseMonitorLine(line);
            if (snap) {
                dashboardStore.push(snap);
            }
        },
    };
}

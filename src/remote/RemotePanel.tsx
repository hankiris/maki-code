// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 遙控器面板：用滑鼠（按住按鈕）或鍵盤（方向鍵、WASD）遙控車子和其他馬達。

import React, { useCallback, useEffect, useReducer, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useLocalStorage } from 'usehooks-ts';
import { PORT_NAMES, dashboardStore } from '../dashboard/data';
import { downloadAndRun, hubStopUserProgram } from '../hub/actions';
import { HubRuntimeState } from '../hub/reducers';
import { useSelector } from '../reducers';
import { receiveData } from '../terminal/actions';
import { remoteProgram } from './remoteProgram';
import './remote.scss';

/** 按住時每隔多久重送一次指令（主機 0.4 秒沒收到就會自動停）。 */
const REPEAT_MS = 120;
const STALE_MS = 1500;

type Dir = 'up' | 'down' | 'left' | 'right';

const KEY_DIR: Record<string, Dir> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    w: 'up',
    s: 'down',
    a: 'left',
    d: 'right',
    W: 'up',
    S: 'down',
    A: 'left',
    D: 'right',
};

/** 打字的地方（程式編輯器、輸入框）不要被遙控器搶走按鍵。 */
function isTyping(el: Element | null): boolean {
    if (!el) {
        return false;
    }
    const tag = el.tagName;
    return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (el as HTMLElement).isContentEditable ||
        !!el.closest('.monaco-editor, .xterm, .blocklyWidgetDiv')
    );
}

const RemotePanel: React.FunctionComponent<{ active: boolean }> = ({ active }) => {
    const dispatch = useDispatch();
    const [, forceUpdate] = useReducer((x: number) => x + 1, 0);
    const {
        runtime,
        preferredFileFormat,
        useLegacyDownload,
        useLegacyStartUserProgram,
        selectedSlot,
    } = useSelector((s) => s.hub);

    const [left, setLeft] = useLocalStorage('remote.left', 'A');
    const [right, setRight] = useLocalStorage('remote.right', 'B');
    const [wheel, setWheel] = useLocalStorage('remote.wheel', 56);
    const [axle, setAxle] = useLocalStorage('remote.axle', 112);
    const [speed, setSpeed] = useLocalStorage('remote.speed', 50);
    const [turn, setTurn] = useLocalStorage('remote.turn', 40);
    const [motorSpeed, setMotorSpeed] = useLocalStorage('remote.motorSpeed', 50);
    const [, setNeedsReupload] = useLocalStorage('dashboard.needsReupload', false);

    const held = useRef(new Set<Dir>());
    const heldMotor = useRef<{ port: string; dir: 1 | -1 } | null>(null);
    const lastSent = useRef('');
    const startedRef = useRef(false);

    useEffect(() => dashboardStore.subscribe(forceUpdate), []);
    useEffect(() => {
        const t = setInterval(forceUpdate, 500);
        return () => clearInterval(t);
    }, []);

    const running = runtime === HubRuntimeState.Running;
    const idle = runtime === HubRuntimeState.Idle;
    const connected = runtime !== HubRuntimeState.Disconnected;
    const live = Date.now() - dashboardStore.lastUpdate < STALE_MS;
    if (!running && runtime !== HubRuntimeState.Loading) {
        startedRef.current = false;
    }
    const remoteOn = running && startedRef.current;

    const send = useCallback(
        (cmd: string) => {
            dispatch(receiveData(`${cmd}\n`));
        },
        [dispatch],
    );

    // 依照按住的方向算出前進和轉彎
    const driveCommand = useCallback(() => {
        const h = held.current;
        const fwd = (h.has('up') ? 1 : 0) - (h.has('down') ? 1 : 0);
        const side = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
        const s = fwd * speed;
        // 只按左右：原地轉；前進時按左右：邊走邊彎
        const t = side * turn;
        return `D ${Math.round(s)} ${Math.round(t)}`;
    }, [speed, turn]);

    const motorCommand = useCallback(() => {
        const m = heldMotor.current;
        return m ? `M ${m.port} ${m.dir * motorSpeed}` : '';
    }, [motorSpeed]);

    // 按住期間定時重送；放開時送一次停止
    useEffect(() => {
        if (!remoteOn) {
            return;
        }
        const t = setInterval(() => {
            const d = driveCommand();
            if (d !== 'D 0 0' || lastSent.current !== 'D 0 0') {
                send(d);
                lastSent.current = d;
            }
            const m = motorCommand();
            if (m) {
                send(m);
            }
        }, REPEAT_MS);
        return () => clearInterval(t);
    }, [remoteOn, driveCommand, motorCommand, send]);

    const press = useCallback(
        (dir: Dir) => {
            if (!held.current.has(dir)) {
                held.current.add(dir);
                if (remoteOn) {
                    const d = driveCommand();
                    send(d);
                    lastSent.current = d;
                }
                forceUpdate();
            }
        },
        [remoteOn, driveCommand, send],
    );

    const release = useCallback(
        (dir: Dir) => {
            if (held.current.delete(dir)) {
                if (remoteOn) {
                    const d = driveCommand();
                    send(d);
                    lastSent.current = d;
                }
                forceUpdate();
            }
        },
        [remoteOn, driveCommand, send],
    );

    const pressMotor = (port: string, dir: 1 | -1) => {
        heldMotor.current = { port, dir };
        if (remoteOn) {
            send(`M ${port} ${dir * motorSpeed}`);
        }
        forceUpdate();
    };

    const releaseMotor = () => {
        const m = heldMotor.current;
        heldMotor.current = null;
        if (m && remoteOn) {
            send(`M ${m.port} 0`);
        }
        forceUpdate();
    };

    // 鍵盤：方向鍵或 WASD，空白鍵全部停止
    useEffect(() => {
        if (!active || !remoteOn) {
            return;
        }
        const down = (e: KeyboardEvent) => {
            if (isTyping(document.activeElement)) {
                return;
            }
            if (e.key === ' ') {
                held.current.clear();
                send('S');
                lastSent.current = 'D 0 0';
                e.preventDefault();
                forceUpdate();
                return;
            }
            const dir = KEY_DIR[e.key];
            if (dir) {
                e.preventDefault();
                press(dir);
            }
        };
        const up = (e: KeyboardEvent) => {
            const dir = KEY_DIR[e.key];
            if (dir) {
                release(dir);
            }
        };
        const blur = () => {
            // 視窗失去焦點時放開所有按鍵，避免車子一直跑
            held.current.clear();
            heldMotor.current = null;
            send('S');
            forceUpdate();
        };
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', blur);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', blur);
        };
    }, [active, remoteOn, press, release, send]);

    // 關掉遙控器面板時停車
    useEffect(() => {
        if (!active && remoteOn) {
            held.current.clear();
            heldMotor.current = null;
            send('S');
        }
    }, [active, remoteOn, send]);

    const start = () => {
        startedRef.current = true;
        dashboardStore.helperStarting = true;
        setNeedsReupload(true);
        dispatch(
            downloadAndRun(
                preferredFileFormat,
                useLegacyDownload,
                useLegacyStartUserProgram,
                selectedSlot,
                remoteProgram({
                    left,
                    right,
                    wheel: Number(wheel),
                    axle: Number(axle),
                }),
            ),
        );
    };

    const dirButton = (dir: Dir, label: string, className: string) => (
        <button
            type="button"
            className={`pb-remote-dir ${className}${
                held.current.has(dir) ? ' pb-pressed' : ''
            }`}
            disabled={!remoteOn}
            onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                press(dir);
            }}
            onPointerUp={() => release(dir)}
            onPointerCancel={() => release(dir)}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={label}
        >
            {label}
        </button>
    );

    // 車子以外、有接馬達的埠
    const otherMotors = PORT_NAMES.filter(
        (p) =>
            p !== left &&
            p !== right &&
            dashboardStore.latest.ports[p]?.kind === 'motor',
    );

    let status: React.ReactNode;
    if (remoteOn) {
        status = <span className="pb-dash-live">● 遙控中</span>;
    } else if (!connected) {
        status = '請先用藍牙或 USB 連上主機。';
    } else if (running) {
        status = '主機正在執行別的程式，請先按停止。';
    } else {
        status = '設定好車子的馬達，再按「開始遙控」。';
    }

    const portSelect = (
        value: string,
        onChange: (v: string) => void,
        label: string,
    ) => (
        <label className="pb-remote-field">
            {label}
            <select
                value={value}
                disabled={remoteOn}
                onChange={(e) => onChange(e.target.value)}
            >
                {PORT_NAMES.map((p) => (
                    <option key={p} value={p}>
                        {p}
                    </option>
                ))}
            </select>
        </label>
    );

    return (
        <section className="pb-remote pb-dash" aria-label="遙控器">
            <header className="pb-dash-header">
                <h3>遙控器</h3>
                <span className="pb-dash-status">{status}</span>
                {remoteOn ? (
                    <button
                        type="button"
                        className="pb-dash-btn pb-dash-btn-stop"
                        onClick={() => {
                            send('S');
                            dispatch(hubStopUserProgram());
                        }}
                    >
                        ■ 結束遙控
                    </button>
                ) : (
                    <button
                        type="button"
                        className="pb-dash-btn"
                        disabled={!idle || left === right}
                        onClick={start}
                        title="會把遙控程式傳到主機執行，取代主機上原本的程式。"
                    >
                        ▶ 開始遙控
                    </button>
                )}
            </header>

            <div className="pb-remote-body">
                <fieldset className="pb-remote-settings" disabled={remoteOn}>
                    <legend>車子設定</legend>
                    {portSelect(left, setLeft, '左輪')}
                    {portSelect(right, setRight, '右輪')}
                    <label className="pb-remote-field">
                        輪徑
                        <input
                            type="number"
                            min={10}
                            max={200}
                            value={wheel}
                            onChange={(e) => setWheel(Number(e.target.value))}
                        />
                        mm
                    </label>
                    <label className="pb-remote-field">
                        輪距
                        <input
                            type="number"
                            min={20}
                            max={400}
                            value={axle}
                            onChange={(e) => setAxle(Number(e.target.value))}
                        />
                        mm
                    </label>
                    {left === right && (
                        <div className="pb-remote-warn">左輪和右輪不能是同一個埠。</div>
                    )}
                </fieldset>

                <div className="pb-remote-pad">
                    {dirButton('up', '▲', 'pb-up')}
                    {dirButton('left', '◀', 'pb-left')}
                    <button
                        type="button"
                        className="pb-remote-dir pb-stop"
                        disabled={!remoteOn}
                        onClick={() => {
                            held.current.clear();
                            send('S');
                            forceUpdate();
                        }}
                        aria-label="全部停止"
                    >
                        ■
                    </button>
                    {dirButton('right', '▶', 'pb-right')}
                    {dirButton('down', '▼', 'pb-down')}
                </div>
                <div className="pb-remote-hint">
                    按住按鈕，或用鍵盤的方向鍵／W A S D 控制，空白鍵全部停止。
                </div>

                <label className="pb-remote-slider">
                    <span>速度</span>
                    <input
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        value={speed}
                        onChange={(e) => setSpeed(Number(e.target.value))}
                    />
                    <b>{speed}%</b>
                </label>
                <label className="pb-remote-slider">
                    <span>轉彎</span>
                    <input
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        value={turn}
                        onChange={(e) => setTurn(Number(e.target.value))}
                    />
                    <b>{turn}%</b>
                </label>

                <div className="pb-remote-motors">
                    <div className="pb-remote-motors-title">其他馬達（按住轉動）</div>
                    {otherMotors.length === 0 ? (
                        <div className="pb-remote-hint">
                            {remoteOn || live
                                ? '除了車輪以外，沒有偵測到其他馬達。'
                                : '開始遙控後，會自動列出其他接著的馬達。'}
                        </div>
                    ) : (
                        otherMotors.map((p) => (
                            <div className="pb-remote-motor" key={p}>
                                <span className="pb-dash-port">{p}</span>
                                {([-1, 1] as const).map((dir) => (
                                    <button
                                        key={dir}
                                        type="button"
                                        disabled={!remoteOn}
                                        className={
                                            heldMotor.current?.port === p &&
                                            heldMotor.current.dir === dir
                                                ? 'pb-pressed'
                                                : undefined
                                        }
                                        onPointerDown={(e) => {
                                            (e.target as HTMLElement).setPointerCapture(
                                                e.pointerId,
                                            );
                                            pressMotor(p, dir);
                                        }}
                                        onPointerUp={releaseMotor}
                                        onPointerCancel={releaseMotor}
                                        onContextMenu={(e) => e.preventDefault()}
                                    >
                                        {dir < 0 ? '↺ 逆時針' : '順時針 ↻'}
                                    </button>
                                ))}
                            </div>
                        ))
                    )}
                    <label className="pb-remote-slider">
                        <span>馬達速度</span>
                        <input
                            type="range"
                            min={10}
                            max={100}
                            step={5}
                            value={motorSpeed}
                            onChange={(e) => setMotorSpeed(Number(e.target.value))}
                        />
                        <b>{motorSpeed}%</b>
                    </label>
                </div>
            </div>
        </section>
    );
};

export default RemotePanel;

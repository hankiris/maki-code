// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// SPIKE 風格的即時數值面板：每個埠一張卡片，加上主機卡片。

import React, { useEffect, useReducer, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useLocalStorage } from 'usehooks-ts';
import { downloadAndRun, hubStopUserProgram } from '../hub/actions';
import { HubRuntimeState } from '../hub/reducers';
import { useSelector } from '../reducers';
import {
    BATTERY_LOW_MV,
    PORT_NAMES,
    PortName,
    PortValue,
    batteryPercent,
    dashboardStore,
} from './data';
import { monitorProgram } from './monitorProgram';
import './dashboard.scss';

/** 超過這麼久沒收到資料，就當作沒有在監看。 */
const STALE_MS = 1500;

const COLOR_INFO: Record<string, [string, string]> = {
    red: ['紅', '#E53935'],
    orange: ['橘', '#FB8C00'],
    yellow: ['黃', '#FDD835'],
    green: ['綠', '#43A047'],
    cyan: ['青', '#00ACC1'],
    blue: ['藍', '#1E88E5'],
    violet: ['紫', '#8E24AA'],
    magenta: ['洋紅', '#D81B60'],
    white: ['白', '#FFFFFF'],
    black: ['黑', '#212121'],
    none: ['沒有', 'transparent'],
};

const KIND_INFO: Record<PortValue['kind'], { name: string; colour: string }> = {
    motor: { name: '馬達', colour: '#0090F5' },
    color: { name: '顏色感測器', colour: '#3DC1E5' },
    ultrasonic: { name: '超音波感測器', colour: '#3DC1E5' },
    force: { name: '力量感測器', colour: '#3DC1E5' },
};

/** 小折線圖。 */
const Sparkline: React.FunctionComponent<{ values?: number[]; colour: string }> = ({
    values,
    colour,
}) => {
    if (!values || values.length < 2) {
        return <svg className="pb-dash-spark" />;
    }
    const w = 120;
    const h = 28;
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (max - min < 1) {
        max += 0.5;
        min -= 0.5;
    }
    const pts = values
        .map((v, i) => {
            const x = (i / (values.length - 1)) * w;
            const y = h - 2 - ((v - min) / (max - min)) * (h - 4);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
    return (
        <svg
            className="pb-dash-spark"
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="none"
        >
            <polyline points={pts} fill="none" stroke={colour} strokeWidth={2} />
        </svg>
    );
};

const Big: React.FunctionComponent<{ value: string; unit?: string; label: string }> = ({
    value,
    unit,
    label,
}) => (
    <div className="pb-dash-big">
        <div className="pb-dash-big-value">
            {value}
            {unit && <span className="pb-dash-big-unit">{unit}</span>}
        </div>
        <div className="pb-dash-big-label">{label}</div>
    </div>
);

const PortCard: React.FunctionComponent<{
    port: PortName;
    value?: PortValue;
    history?: number[];
}> = ({ port, value, history }) => {
    if (!value) {
        return (
            <div className="pb-dash-card pb-dash-empty">
                <div className="pb-dash-card-head">
                    <span className="pb-dash-port">{port}</span>
                    <span className="pb-dash-kind">沒有接裝置</span>
                </div>
            </div>
        );
    }
    const info = KIND_INFO[value.kind];
    let body: React.ReactNode;
    switch (value.kind) {
        case 'motor':
            body = (
                <>
                    <Big value={`${value.angle}`} unit="°" label="角度" />
                    <Big value={`${value.speed}`} unit="%" label="速度" />
                </>
            );
            break;
        case 'color': {
            const [name, css] = COLOR_INFO[value.color] ?? COLOR_INFO.none;
            body = (
                <>
                    <Big value={`${value.reflection}`} unit="%" label="反射光" />
                    <div className="pb-dash-big">
                        <div className="pb-dash-big-value">
                            <span
                                className="pb-dash-swatch"
                                style={{ background: css }}
                                aria-hidden
                            />
                            {name}
                        </div>
                        <div className="pb-dash-big-label">顏色</div>
                    </div>
                </>
            );
            break;
        }
        case 'ultrasonic':
            body =
                value.distance >= 2000 ? (
                    <Big value="--" label="距離（太遠看不到）" />
                ) : (
                    <Big value={`${value.distance}`} unit="mm" label="距離" />
                );
            break;
        case 'force':
            body = (
                <>
                    <Big value={value.force.toFixed(1)} unit="N" label="力量" />
                    <Big value={value.pressed ? '是' : '否'} label="被按下" />
                </>
            );
            break;
    }
    return (
        <div
            className="pb-dash-card"
            style={{ ['--dash-colour' as string]: info.colour }}
        >
            <div className="pb-dash-card-head">
                <span className="pb-dash-port">{port}</span>
                <span className="pb-dash-kind">{info.name}</span>
            </div>
            <div className="pb-dash-card-body">{body}</div>
            <Sparkline values={history} colour={info.colour} />
        </div>
    );
};

const Dashboard: React.FunctionComponent = () => {
    const dispatch = useDispatch();
    const [, forceUpdate] = useReducer((x: number) => x + 1, 0);
    const {
        runtime,
        preferredFileFormat,
        useLegacyDownload,
        useLegacyStartUserProgram,
        selectedSlot,
    } = useSelector((s) => s.hub);
    const monitoringRef = useRef(false);
    // 監看程式會取代主機上的程式；記住這件事，直到使用者重新傳自己的程式
    const [needsReupload, setNeedsReupload] = useLocalStorage(
        'dashboard.needsReupload',
        false,
    );
    const startingMonitorRef = useRef(false);

    // 收到資料就重畫；另外每 0.5 秒檢查一次資料是不是過期了
    useEffect(() => dashboardStore.subscribe(forceUpdate), []);
    useEffect(() => {
        const t = setInterval(forceUpdate, 500);
        return () => clearInterval(t);
    }, []);

    const live = Date.now() - dashboardStore.lastUpdate < STALE_MS;
    const snap = dashboardStore.latest;
    const connected = runtime !== HubRuntimeState.Disconnected;
    const idle = runtime === HubRuntimeState.Idle;
    const busy =
        runtime === HubRuntimeState.Running || runtime === HubRuntimeState.Loading;

    if (!busy) {
        monitoringRef.current = false;
    }

    // 開始下載程式時，判斷是監看程式還是使用者自己的程式
    useEffect(() => {
        if (runtime !== HubRuntimeState.Loading) {
            return;
        }
        if (startingMonitorRef.current) {
            startingMonitorRef.current = false;
        } else {
            // 使用者按了執行鍵，主機上已經是自己的程式了
            setNeedsReupload(false);
        }
    }, [runtime, setNeedsReupload]);

    const start = () => {
        monitoringRef.current = true;
        startingMonitorRef.current = true;
        setNeedsReupload(true);
        dispatch(
            downloadAndRun(
                preferredFileFormat,
                useLegacyDownload,
                useLegacyStartUserProgram,
                selectedSlot,
                monitorProgram,
            ),
        );
    };

    let status: React.ReactNode;
    if (live) {
        status = <span className="pb-dash-live">● 即時更新中</span>;
    } else if (!connected) {
        status = '請先用藍牙或 USB 連上主機。';
    } else if (busy) {
        status = '主機正在執行程式。要看數值，請先按停止，再按「開始監看」。';
    } else {
        status = '按「開始監看」就能看到每個埠的數值。';
    }

    return (
        <section className="pb-dash" aria-label="即時數值">
            <header className="pb-dash-header">
                <h3>即時數值</h3>
                <span className="pb-dash-status">{status}</span>
                {live || (busy && monitoringRef.current) ? (
                    <button
                        type="button"
                        className="pb-dash-btn pb-dash-btn-stop"
                        onClick={() => dispatch(hubStopUserProgram())}
                    >
                        ■ 停止監看
                    </button>
                ) : (
                    <button
                        type="button"
                        className="pb-dash-btn"
                        disabled={!idle}
                        onClick={start}
                        title="會把監看程式傳到主機執行，取代主機上原本的程式。看完後，請再按一次執行鍵把自己的程式傳回去。"
                    >
                        ▶ 開始監看
                    </button>
                )}
            </header>
            {needsReupload && (
                <div className="pb-dash-reminder" role="status">
                    ⚠️{' '}
                    {live || busy
                        ? '監看結束後，記得按綠色「執行」鍵，把你的程式重新傳到主機！'
                        : '主機上現在是監看程式。請按綠色「執行」鍵，把你的程式重新傳到主機！'}
                </div>
            )}
            <div className={live ? 'pb-dash-grid' : 'pb-dash-grid pb-dash-stale'}>
                {PORT_NAMES.map((p) => {
                    const v = snap.ports[p];
                    return (
                        <PortCard
                            key={p}
                            port={p}
                            value={v}
                            history={
                                v
                                    ? dashboardStore.history.get(`${p}:${v.kind}`)
                                    : undefined
                            }
                        />
                    );
                })}
                <div
                    className="pb-dash-card pb-dash-hub"
                    style={{ ['--dash-colour' as string]: '#FFAB19' }}
                >
                    <div className="pb-dash-card-head">
                        <span className="pb-dash-port pb-dash-port-hub">主機</span>
                        <span className="pb-dash-kind" />
                    </div>
                    {snap.hub ? (
                        <>
                            <div className="pb-dash-card-body">
                                <Big
                                    value={`${snap.hub.heading}`}
                                    unit="°"
                                    label="陀螺儀"
                                />
                                <div
                                    className={
                                        snap.hub.voltage < BATTERY_LOW_MV
                                            ? 'pb-dash-battery-low'
                                            : undefined
                                    }
                                    title="電量是用電壓估計的大概值"
                                >
                                    <Big
                                        value={`${batteryPercent(snap.hub.voltage)}`}
                                        unit="%"
                                        label={`電池 ${(
                                            snap.hub.voltage / 1000
                                        ).toFixed(2)} V`}
                                    />
                                </div>
                                <Big
                                    value={`${snap.hub.pitch} / ${snap.hub.roll}`}
                                    unit="°"
                                    label="傾斜 前後/左右"
                                />
                            </div>
                            <Sparkline
                                values={dashboardStore.history.get('H:heading')}
                                colour="#FFAB19"
                            />
                        </>
                    ) : (
                        <div className="pb-dash-card-body" />
                    )}
                </div>
            </div>
        </section>
    );
};

export default Dashboard;

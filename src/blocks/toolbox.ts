// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW

import { COLOR } from './definitions';

const n = (v: number) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });

/** 積木清單裡的小標題。 */
const label = (text: string) => ({ kind: 'label', text });

const block = (
    type: string,
    inputs?: Record<string, unknown>,
    fields?: Record<string, unknown>,
) => ({
    kind: 'block',
    type,
    ...(inputs ? { inputs } : {}),
    ...(fields ? { fields } : {}),
});

// 分類順序參考 SPIKE：馬達、移動、燈光、聲音、事件、控制、感測器、運算、變數
export const toolbox = {
    kind: 'categoryToolbox',
    contents: [
        {
            kind: 'category',
            name: '馬達',
            colour: COLOR.motor,
            contents: [
                label('設定'),
                block('maki_motor_reset'),
                block('maki_motor_set_stop'),
                block('maki_motor_set_accel', { ACCEL: n(100) }),
                block('maki_motor_set_power', { POWER: n(100) }),
                label('動作'),
                block('maki_motor_run_angle', { SPEED: n(50), ANGLE: n(360) }),
                block('maki_motor_run_target', { SPEED: n(50), TARGET: n(0) }),
                block('maki_motor_run_time', { SPEED: n(50), TIME: n(1000) }),
                block('maki_motor_run', { SPEED: n(50) }),
                block('maki_motor_stop'),
                label('數值'),
                block('maki_motor_angle'),
                block('maki_motor_speed'),
            ],
        },
        {
            kind: 'category',
            name: '移動',
            colour: COLOR.drive,
            contents: [
                label('設定'),
                block('maki_drive_setup', undefined, { LEFT: 'A', RIGHT: 'B' }),
                block('maki_drive_speed', { STRAIGHT: n(50), TURN: n(50) }),
                block('maki_drive_accel', { STRAIGHT: n(100), TURN: n(100) }),
                block('maki_drive_set_stop'),
                block('maki_drive_reset'),
                label('動作'),
                block('maki_drive_straight', { DIST: n(200) }),
                block('maki_drive_turn', { ANGLE: n(90) }),
                block('maki_drive_curve', { RADIUS: n(150), ANGLE: n(90) }),
                block('maki_drive_drive', { SPEED: n(50), TURN: n(0) }),
                block('maki_drive_stop'),
                label('數值'),
                block('maki_drive_distance'),
                block('maki_drive_angle'),
            ],
        },
        {
            kind: 'category',
            name: '燈光',
            colour: COLOR.light,
            contents: [
                block('maki_display_icon'),
                block('maki_display_number', { VALUE: n(7) }),
                block('maki_display_text'),
                block('maki_display_off'),
                block('maki_light_on'),
                block('maki_light_off'),
            ],
        },
        {
            kind: 'category',
            name: '聲音',
            colour: COLOR.sound,
            contents: [
                block('maki_beep', { FREQ: n(440), TIME: n(200) }),
                block('maki_beep_forever', { FREQ: n(440) }),
                block('maki_beep_stop'),
                block('maki_volume'),
            ],
        },
        {
            kind: 'category',
            name: 'Xbox',
            colour: COLOR.xbox,
            contents: [
                label('設定'),
                block('maki_xbox_setup'),
                label('按鈕'),
                block('maki_xbox_pressed'),
                block('maki_xbox_none'),
                label('搖桿和扳機'),
                block('maki_xbox_joystick'),
                block('maki_xbox_trigger'),
                label('震動'),
                block('maki_xbox_rumble', { POWER: n(100), TIME: n(200), COUNT: n(1) }),
            ],
        },
        {
            kind: 'category',
            name: '事件',
            colour: COLOR.start,
            contents: [block('maki_start')],
        },
        {
            kind: 'category',
            name: '控制',
            colour: COLOR.wait,
            contents: [
                block('maki_wait', { TIME: n(1000) }),
                block('maki_forever'),
                block('controls_repeat_ext', { TIMES: n(4) }),
                block('controls_if'),
                { kind: 'block', type: 'controls_if', extraState: { hasElse: true } },
                block('maki_wait_until'),
                block('controls_whileUntil'),
                block('text_print', {
                    TEXT: { shadow: { type: 'text', fields: { TEXT: '你好' } } },
                }),
            ],
        },
        {
            kind: 'category',
            name: '感測器',
            colour: COLOR.sensor,
            contents: [
                block('maki_color_is', undefined, { PORT: 'C' }),
                block('maki_color_reflection', undefined, { PORT: 'C' }),
                block('maki_color_ambient', undefined, { PORT: 'C' }),
                block('maki_distance', undefined, { PORT: 'D' }),
                block('maki_force_pressed', undefined, { PORT: 'E' }),
                block('maki_force_value', undefined, { PORT: 'E' }),
                block('maki_hub_heading'),
                block('maki_hub_heading_reset'),
                block('maki_hub_button'),
                block('maki_timer'),
                block('maki_timer_reset'),
            ],
        },
        {
            kind: 'category',
            name: '運算',
            colour: COLOR.operator,
            contents: [
                block('math_arithmetic', { A: n(1), B: n(1) }),
                block('math_random_int', { FROM: n(1), TO: n(10) }),
                block('logic_compare', { A: n(0), B: n(50) }),
                block('logic_operation'),
                block('logic_negate'),
                block('logic_boolean'),
                block('math_single'),
                block('math_round'),
                block('math_number'),
                block('text'),
            ],
        },
        {
            kind: 'category',
            name: '變數',
            colour: COLOR.variable,
            custom: 'VARIABLE',
        },
        {
            kind: 'category',
            name: '我的積木',
            colour: COLOR.myblock,
            custom: 'PROCEDURE',
        },
    ],
};

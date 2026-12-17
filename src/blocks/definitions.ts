// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 給國小中高年級用的中文積木。每個積木都對應一行 Pybricks Python。

import * as Blockly from 'blockly/core';

/** 仿 SPIKE／Scratch 風格的分類顏色。 */
export const COLOR = {
    motor: '#0090F5',
    drive: '#FF4CCD',
    light: '#9A5CFF',
    sound: '#C94FCB',
    start: '#FFBF00',
    wait: '#FFAB19',
    sensor: '#3DC1E5',
    operator: '#59C059',
    variable: '#FF8C1A',
    myblock: '#FF6680',
    xbox: '#107C10',
};

export const PORTS: [string, string][] = ['A', 'B', 'C', 'D', 'E', 'F'].map((p) => [
    p,
    p,
]);

/** 顏色清單：顯示文字、Python 值。 */
export const COLORS: [string, string][] = [
    ['紅色', 'Color.RED'],
    ['橘色', 'Color.ORANGE'],
    ['黃色', 'Color.YELLOW'],
    ['綠色', 'Color.GREEN'],
    ['青色', 'Color.CYAN'],
    ['藍色', 'Color.BLUE'],
    ['紫色', 'Color.VIOLET'],
    ['洋紅色', 'Color.MAGENTA'],
    ['白色', 'Color.WHITE'],
    ['黑色', 'Color.BLACK'],
];

/** Xbox 控制器的按鈕。 */
const XBOX_BUTTONS: [string, string][] = [
    ['A 鍵', 'Button.A'],
    ['B 鍵', 'Button.B'],
    ['X 鍵', 'Button.X'],
    ['Y 鍵', 'Button.Y'],
    ['LB（左肩鍵）', 'Button.LB'],
    ['RB（右肩鍵）', 'Button.RB'],
    ['十字鍵 上', 'Button.UP'],
    ['十字鍵 下', 'Button.DOWN'],
    ['十字鍵 左', 'Button.LEFT'],
    ['十字鍵 右', 'Button.RIGHT'],
    ['左搖桿按下', 'Button.LJ'],
    ['右搖桿按下', 'Button.RJ'],
    ['檢視鍵（兩個方框）', 'Button.VIEW'],
    ['選單鍵（三條線）', 'Button.MENU'],
    ['分享鍵', 'Button.UPLOAD'],
];

const portField = (name = 'PORT') => ({ type: 'field_dropdown', name, options: PORTS });

const num = (name: string, value: number, min?: number, max?: number) => ({
    type: 'field_number',
    name,
    value,
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
});

const valueIn = (name: string) => ({ type: 'input_value', name, check: 'Number' });

const STOP_OPTIONS = [
    ['煞車', 'Stop.BRAKE'],
    ['鎖住不動', 'Stop.HOLD'],
    ['慢慢停', 'Stop.COAST'],
];

// 「動作完成後」的選項：預設是鎖住不動，放第一個
const STOP_OPTIONS_THEN = [
    ['鎖住不動', 'Stop.HOLD'],
    ['煞車', 'Stop.BRAKE'],
    ['慢慢停', 'Stop.COAST'],
];

const WAIT_OPTIONS = [
    ['等它做完', 'True'],
    ['不等，繼續下一個', 'False'],
];

const definitions = [
    // ===== 開始 =====
    {
        type: 'maki_start',
        message0: '▶ 當程式開始',
        nextStatement: null,
        colour: COLOR.start,
        tooltip: '程式從這裡開始往下執行。沒有接在這個積木下面的積木不會執行。',
    },

    // ===== 馬達 =====
    {
        type: 'maki_motor_run_angle',
        message0: '馬達 %1 以速度 %2 %% 轉 %3 度 %4',
        args0: [
            portField(),
            valueIn('SPEED'),
            valueIn('ANGLE'),
            { type: 'field_dropdown', name: 'WAIT', options: WAIT_OPTIONS },
        ],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip: '讓馬達轉指定的角度，360 度是一圈。速度是 0～100%，100% 是最快。',
    },
    {
        type: 'maki_motor_run_target',
        message0: '馬達 %1 以速度 %2 %% 轉到 %3 度的位置，方向 %4 %5',
        args0: [
            portField(),
            valueIn('SPEED'),
            valueIn('TARGET'),
            {
                type: 'field_dropdown',
                name: 'DIR',
                options: [
                    ['最短距離', 'shortest'],
                    ['順時針', 'cw'],
                    ['逆時針', 'ccw'],
                ],
            },
            { type: 'field_dropdown', name: 'WAIT', options: WAIT_OPTIONS },
        ],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip:
            '讓馬達轉到馬達刻度上的固定位置（0～359 度），像 SPIKE 一樣。0 度是馬達上標記對齊的位置。「最短距離」會自動選比較近的方向；「順時針／逆時針」會固定往那個方向轉（從馬達的正面看）。常用在手臂、夾爪回到固定位置。',
    },
    {
        type: 'maki_motor_run_time',
        message0: '馬達 %1 以速度 %2 %% 轉 %3 毫秒 %4',
        args0: [
            portField(),
            valueIn('SPEED'),
            valueIn('TIME'),
            { type: 'field_dropdown', name: 'WAIT', options: WAIT_OPTIONS },
        ],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip: '讓馬達轉一段時間。1000 毫秒 = 1 秒。速度是 0～100%，負數會反轉。',
    },
    {
        type: 'maki_motor_run',
        message0: '馬達 %1 以速度 %2 %% 一直轉',
        args0: [portField(), valueIn('SPEED')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip:
            '馬達會一直轉，直到用「停止」積木讓它停下來。速度是 0～100%，負數會反轉。',
    },
    {
        type: 'maki_motor_stop',
        message0: '馬達 %1 停止，方式 %2',
        args0: [
            portField(),
            { type: 'field_dropdown', name: 'MODE', options: STOP_OPTIONS },
        ],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip: '讓馬達停下來。',
    },
    {
        type: 'maki_motor_reset',
        message0: '馬達 %1 角度歸零',
        args0: [portField()],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip: '把馬達目前的角度當成 0 度。',
    },
    {
        type: 'maki_motor_set_stop',
        message0: '設定馬達 %1 動作完成後 %2',
        args0: [
            portField(),
            { type: 'field_dropdown', name: 'MODE', options: STOP_OPTIONS_THEN },
        ],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip:
            '設定這顆馬達「轉幾度」「轉到位置」「轉幾毫秒」做完之後怎麼停。鎖住不動（預設）會用力停在原位；煞車會馬上停但可以被轉動；慢慢停會讓馬達自己滑行停下。',
    },
    {
        type: 'maki_motor_set_accel',
        message0: '設定馬達 %1 加速度 %2 %%',
        args0: [portField(), valueIn('ACCEL')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip:
            '設定馬達起步和停下有多快。100% 是原本的設定；數字越小越平穩（例如手臂抬東西才不會甩掉），最大 200%。',
    },
    {
        type: 'maki_motor_set_power',
        message0: '設定馬達 %1 馬力 %2 %%',
        args0: [portField(), valueIn('POWER')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.motor,
        tooltip:
            '設定馬達最大的力氣，1～100%。100% 是全力；調小之後馬達比較溫和，例如夾爪夾東西時不會夾太緊，卡住時也不會硬轉。',
    },
    {
        type: 'maki_motor_angle',
        message0: '馬達 %1 的角度',
        args0: [portField()],
        output: 'Number',
        colour: COLOR.motor,
        tooltip: '馬達從歸零後轉了幾度。',
    },
    {
        type: 'maki_motor_speed',
        message0: '馬達 %1 的速度（%%）',
        args0: [portField()],
        output: 'Number',
        colour: COLOR.motor,
        tooltip:
            '馬達現在的速度，-100～100%。100% 是這顆馬達的最快速度，負數表示反轉。',
    },

    // ===== 移動（DriveBase）=====
    {
        type: 'maki_drive_setup',
        message0:
            '設定車子：左輪 %1 右輪 %2 %3 輪子直徑 %4 mm 兩輪距離 %5 mm %6 用陀螺儀走直線 %7',
        args0: [
            portField('LEFT'),
            portField('RIGHT'),
            { type: 'input_dummy' },
            num('WHEEL', 56, 10, 200),
            num('AXLE', 112, 20, 400),
            { type: 'input_dummy' },
            { type: 'field_checkbox', name: 'GYRO', checked: true },
        ],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip:
            '告訴主機車子長什麼樣子。放在「當程式開始」的第一個。SPIKE 小輪子直徑是 56 mm。沒放這個積木時，會用左輪 A、右輪 B、56、112。',
    },
    {
        type: 'maki_drive_straight',
        message0: '車子直走 %1 mm',
        args0: [valueIn('DIST')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip: '往前走指定的距離，負數會往後退。10 mm = 1 公分。',
    },
    {
        type: 'maki_drive_turn',
        message0: '車子原地轉 %1 度',
        args0: [valueIn('ANGLE')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip: '原地轉彎。正數往右轉，負數往左轉。',
    },
    {
        type: 'maki_drive_curve',
        message0: '車子沿半徑 %1 mm 的弧線轉 %2 度',
        args0: [valueIn('RADIUS'), valueIn('ANGLE')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip: '一邊前進一邊轉彎，走出一段圓弧。半徑是正數往右彎，負數往左彎。',
    },
    {
        type: 'maki_drive_drive',
        message0: '車子以速度 %1 %% 轉向 %2 一直走',
        args0: [valueIn('SPEED'), valueIn('TURN')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip:
            '車子會一直走，直到用「停車」讓它停下來。速度是 0～100%，負數會後退。轉向是 -100～100：0 走直線，正數往右彎，負數往左彎，數字越大彎越急。適合用在循線或「走到看見黑線為止」。',
    },
    {
        type: 'maki_drive_stop',
        message0: '停車，方式 %1',
        args0: [{ type: 'field_dropdown', name: 'MODE', options: STOP_OPTIONS }],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip:
            '讓車子停下來。煞車：馬上停但輪子可以被推動；鎖住不動：停在原地、推也推不動；慢慢停：讓輪子自己滑行停下。',
    },
    {
        type: 'maki_drive_set_stop',
        message0: '設定車子動作完成後 %1',
        args0: [{ type: 'field_dropdown', name: 'MODE', options: STOP_OPTIONS_THEN }],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip:
            '設定「直走」「原地轉」「弧線」做完之後怎麼停。鎖住不動（預設）最準；煞車和慢慢停比較省電、動作銜接比較順，但位置可能會多滑一點。',
    },
    {
        type: 'maki_drive_accel',
        message0: '設定車子加速度 直走 %1 %% 轉彎 %2 %%',
        args0: [valueIn('STRAIGHT'), valueIn('TURN')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip:
            '設定車子起步和停下有多快。100% 是原本的設定；數字越小起步越平穩、比較不會打滑或翻倒，最大 200%。',
    },
    {
        type: 'maki_drive_speed',
        message0: '設定車子 直走速度 %1 %% 轉彎速度 %2 %%',
        args0: [valueIn('STRAIGHT'), valueIn('TURN')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip:
            '設定「直走」「原地轉」「弧線」積木的速度，0～100%。沒設定時大約是 40%。',
    },
    {
        type: 'maki_drive_reset',
        message0: '車子距離和角度歸零',
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.drive,
        tooltip: '把目前走過的距離和轉過的角度都歸零。',
    },
    {
        type: 'maki_drive_distance',
        message0: '車子走了多遠',
        output: 'Number',
        colour: COLOR.drive,
        tooltip: '從歸零之後，車子走了幾 mm。',
    },
    {
        type: 'maki_drive_angle',
        message0: '車子轉了幾度',
        output: 'Number',
        colour: COLOR.drive,
        tooltip: '從歸零之後，車子轉了幾度。',
    },

    // ===== Xbox 控制器 =====
    {
        type: 'maki_xbox_setup',
        message0: '連接 Xbox 控制器',
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.xbox,
        tooltip:
            '連接 Xbox 無線控制器，放在「當程式開始」的最前面（沒放的話，用到控制器時也會自動連接）。第一次使用要配對：打開控制器，按住背面的配對鍵幾秒，Xbox 鍵快速閃爍時執行程式；連上後 Xbox 鍵會一直亮著。之後同一台主機只要打開控制器就會自動連上。',
    },
    {
        type: 'maki_xbox_pressed',
        message0: 'Xbox 控制器的 %1 被按下？',
        args0: [{ type: 'field_dropdown', name: 'BUTTON', options: XBOX_BUTTONS }],
        output: 'Boolean',
        colour: COLOR.xbox,
        tooltip: '控制器上這個按鈕被按住時是「真」。十字鍵最多同時按兩個方向。',
    },
    {
        type: 'maki_xbox_none',
        message0: 'Xbox 控制器沒有按任何按鈕？',
        output: 'Boolean',
        colour: COLOR.xbox,
        tooltip: '控制器上一個按鈕都沒按時是「真」（不包含搖桿和扳機的位置）。',
    },
    {
        type: 'maki_xbox_joystick',
        message0: 'Xbox %1 的 %2 （%%）',
        args0: [
            {
                type: 'field_dropdown',
                name: 'STICK',
                options: [
                    ['左搖桿', 'joystick_left'],
                    ['右搖桿', 'joystick_right'],
                ],
            },
            {
                type: 'field_dropdown',
                name: 'AXIS',
                options: [
                    ['上下', '1'],
                    ['左右', '0'],
                ],
            },
        ],
        output: 'Number',
        colour: COLOR.xbox,
        tooltip:
            '搖桿推多遠，-100～100%，放開是 0。上下：往上推是正數；左右：往右推是正數。',
    },
    {
        type: 'maki_xbox_trigger',
        message0: 'Xbox %1 扳機按多深（%%）',
        args0: [
            {
                type: 'field_dropdown',
                name: 'SIDE',
                options: [
                    ['右（RT）', '1'],
                    ['左（LT）', '0'],
                ],
            },
        ],
        output: 'Number',
        colour: COLOR.xbox,
        tooltip: '扳機按下去多深，0～100%，放開是 0。',
    },
    {
        type: 'maki_xbox_rumble',
        message0: 'Xbox 控制器震動 強度 %1 %% 每次 %2 毫秒 震 %3 次',
        args0: [valueIn('POWER'), valueIn('TIME'), valueIn('COUNT')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.xbox,
        tooltip: '讓控制器震動，例如撞到東西或完成任務時提醒。震完才會做下一個積木。',
    },

    // ===== 感測器 =====
    {
        type: 'maki_color_is',
        message0: '顏色感測器 %1 看到 %2 ？',
        args0: [
            portField(),
            {
                type: 'field_dropdown',
                name: 'COLOR',
                options: [
                    ['紅色', 'Color.RED'],
                    ['黃色', 'Color.YELLOW'],
                    ['綠色', 'Color.GREEN'],
                    ['藍色', 'Color.BLUE'],
                    ['白色', 'Color.WHITE'],
                    ['黑色', 'Color.BLACK'],
                    ['什麼都沒有', 'Color.NONE'],
                ],
            },
        ],
        output: 'Boolean',
        colour: COLOR.sensor,
        tooltip: '顏色感測器看到這個顏色時是「真」。',
    },
    {
        type: 'maki_color_reflection',
        message0: '顏色感測器 %1 的反射光',
        args0: [portField()],
        output: 'Number',
        colour: COLOR.sensor,
        tooltip: '0 到 100。白色地面數值大，黑線數值小，常用來循線。',
    },
    {
        type: 'maki_color_ambient',
        message0: '顏色感測器 %1 的環境亮度',
        args0: [portField()],
        output: 'Number',
        colour: COLOR.sensor,
        tooltip: '周圍有多亮，0 到 100。',
    },
    {
        type: 'maki_distance',
        message0: '超音波感測器 %1 的距離（mm）',
        args0: [portField()],
        output: 'Number',
        colour: COLOR.sensor,
        tooltip: '前方物體有多遠。太遠看不到時是 2000。',
    },
    {
        type: 'maki_force_pressed',
        message0: '力量感測器 %1 被按下？',
        args0: [portField()],
        output: 'Boolean',
        colour: COLOR.sensor,
        tooltip: '按鈕被按下時是「真」。',
    },
    {
        type: 'maki_force_value',
        message0: '力量感測器 %1 的力量（牛頓）',
        args0: [portField()],
        output: 'Number',
        colour: COLOR.sensor,
        tooltip: '按得多用力，0 到 10 牛頓。',
    },
    {
        type: 'maki_hub_heading',
        message0: '陀螺儀角度',
        output: 'Number',
        colour: COLOR.sensor,
        tooltip: '主機從歸零後轉了幾度。往右轉是正數。',
    },
    {
        type: 'maki_hub_heading_reset',
        message0: '陀螺儀角度歸零',
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.sensor,
        tooltip: '把主機目前的方向當成 0 度。',
    },
    {
        type: 'maki_hub_button',
        message0: '主機的 %1 按鈕被按下？',
        args0: [
            {
                type: 'field_dropdown',
                name: 'BUTTON',
                options: [
                    ['左', 'Button.LEFT'],
                    ['右', 'Button.RIGHT'],
                    ['藍牙', 'Button.BLUETOOTH'],
                ],
            },
        ],
        output: 'Boolean',
        colour: COLOR.sensor,
        tooltip: '主機上的按鈕被按下時是「真」。中間的按鈕是停止程式用的。',
    },
    {
        type: 'maki_timer',
        message0: '計時器（毫秒）',
        output: 'Number',
        colour: COLOR.sensor,
        tooltip: '從程式開始或計時器歸零後，過了幾毫秒。',
    },
    {
        type: 'maki_timer_reset',
        message0: '計時器歸零',
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.sensor,
        tooltip: '讓計時器從 0 重新開始。',
    },

    // ===== 燈光與螢幕 =====
    {
        type: 'maki_light_on',
        message0: '主機燈號亮 %1',
        args0: [{ type: 'field_dropdown', name: 'COLOR', options: COLORS }],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.light,
        tooltip: '改變主機按鈕燈的顏色。',
    },
    {
        type: 'maki_light_off',
        message0: '主機燈號關掉',
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.light,
        tooltip: '關掉主機按鈕燈。',
    },
    {
        type: 'maki_display_number',
        message0: '螢幕顯示數字 %1',
        args0: [valueIn('VALUE')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.light,
        tooltip: '在主機的 5×5 燈號螢幕上顯示一個 -99 到 99 的整數。',
    },
    {
        type: 'maki_display_text',
        message0: '螢幕捲動文字 %1',
        args0: [{ type: 'field_input', name: 'TEXT', text: 'Hi' }],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.light,
        tooltip: '在主機螢幕上一個字一個字捲動顯示。只能用英文字母和數字。',
    },
    {
        type: 'maki_display_icon',
        message0: '螢幕顯示圖案 %1',
        args0: [
            {
                type: 'field_dropdown',
                name: 'ICON',
                options: [
                    ['愛心', 'Icon.HEART'],
                    ['笑臉', 'Icon.HAPPY'],
                    ['難過', 'Icon.SAD'],
                    ['打勾', 'Icon.TRUE'],
                    ['打叉', 'Icon.FALSE'],
                    ['上箭頭', 'Icon.ARROW_UP'],
                    ['下箭頭', 'Icon.ARROW_DOWN'],
                    ['左箭頭', 'Icon.ARROW_LEFT'],
                    ['右箭頭', 'Icon.ARROW_RIGHT'],
                    ['圓圈', 'Icon.CIRCLE'],
                    ['正方形', 'Icon.SQUARE'],
                ],
            },
        ],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.light,
        tooltip: '在主機螢幕上顯示圖案。',
    },
    {
        type: 'maki_display_off',
        message0: '螢幕清除',
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.light,
        tooltip: '把主機螢幕關掉。',
    },

    // ===== 聲音 =====
    {
        type: 'maki_beep',
        message0: '嗶 音高 %1 赫茲 長度 %2 毫秒',
        args0: [valueIn('FREQ'), valueIn('TIME')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.sound,
        tooltip: '發出嗶聲，響完才做下一個積木。音高 440 是 La，數字越大聲音越高。',
    },
    {
        type: 'maki_beep_forever',
        message0: '嗶 音高 %1 赫茲 一直響（不停止）',
        args0: [valueIn('FREQ')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.sound,
        tooltip:
            '開始發出聲音後馬上做下一個積木，聲音會一直響，直到用「停止聲音」或再放一個嗶聲。',
    },
    {
        type: 'maki_beep_stop',
        message0: '停止聲音',
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.sound,
        tooltip: '讓正在響的聲音停下來。',
    },
    {
        type: 'maki_volume',
        message0: '音量設為 %1 %%',
        args0: [num('VOLUME', 50, 0, 100)],
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.sound,
        tooltip: '0 是靜音，100 最大聲。',
    },

    // ===== 等待與重複 =====
    {
        type: 'maki_wait',
        message0: '等待 %1 毫秒',
        args0: [valueIn('TIME')],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.wait,
        tooltip: '暫停一下再做下一個積木。1000 毫秒 = 1 秒。',
    },
    {
        type: 'maki_wait_until',
        message0: '等到 %1 為止',
        args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: COLOR.wait,
        tooltip: '一直等，等到條件變成「真」才繼續。例如：等到 力量感測器被按下。',
    },
    {
        type: 'maki_forever',
        message0: '一直重複 %1 %2',
        args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
        previousStatement: null,
        colour: COLOR.wait,
        tooltip: '裡面的積木會一直重複做，直到按停止。',
    },
];

let registered = false;

/** 註冊所有自訂積木（重複呼叫不會出錯）。 */
export function registerBlocks(): void {
    if (registered) {
        return;
    }
    registered = true;
    Blockly.common.defineBlocksWithJsonArray(definitions);
}

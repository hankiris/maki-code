// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW

import * as Blockly from 'blockly/core';
import {
    generateProgram,
    isBlocksFile,
    newBlocksFileContent,
    parseBlocksState,
    serializeBlocksFile,
    setupBlocks,
} from './generator';

setupBlocks();

function ws(state: object): Blockly.Workspace {
    const w = new Blockly.Workspace();
    Blockly.serialization.workspaces.load(state, w);
    return w;
}

const num = (n: number) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });

const program = {
    blocks: {
        languageVersion: 0,
        blocks: [
            {
                type: 'maki_start',
                x: 10,
                y: 10,
                next: {
                    block: {
                        type: 'maki_drive_setup',
                        fields: {
                            LEFT: 'C',
                            RIGHT: 'D',
                            WHEEL: 56,
                            AXLE: 120,
                            GYRO: true,
                        },
                        next: {
                            block: {
                                type: 'maki_drive_straight',
                                inputs: { DIST: num(300) },
                                next: {
                                    block: {
                                        type: 'maki_forever',
                                        inputs: {
                                            DO: {
                                                block: {
                                                    type: 'controls_if',
                                                    inputs: {
                                                        IF0: {
                                                            block: {
                                                                type: 'maki_color_is',
                                                                fields: {
                                                                    PORT: 'E',
                                                                    COLOR: 'Color.BLACK',
                                                                },
                                                            },
                                                        },
                                                        DO0: {
                                                            block: {
                                                                type: 'maki_drive_turn',
                                                                inputs: {
                                                                    ANGLE: num(90),
                                                                },
                                                            },
                                                        },
                                                    },
                                                    next: {
                                                        block: {
                                                            type: 'maki_motor_run_angle',
                                                            fields: {
                                                                PORT: 'A',
                                                                WAIT: 'True',
                                                            },
                                                            inputs: {
                                                                SPEED: num(500),
                                                                ANGLE: num(180),
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
            // 沒接在開始下面的積木不會執行
            { type: 'maki_light_on', x: 400, y: 10, fields: { COLOR: 'Color.RED' } },
        ],
    },
};

test('產生完整的 Pybricks 程式', () => {
    const code = generateProgram(ws(program));
    expect(code).toContain('motor_A = Motor(Port.A)');
    expect(code).toContain('motor_C = Motor(Port.C, Direction.COUNTERCLOCKWISE)');
    expect(code).toContain('motor_D = Motor(Port.D)');
    expect(code).toContain('color_E = ColorSensor(Port.E)');
    expect(code).toContain(
        'robot = DriveBase(motor_C, motor_D, wheel_diameter=56, axle_track=120)',
    );
    expect(code).toContain('robot.use_gyro(True)');
    expect(code).toContain('robot.straight(300)');
    expect(code).toContain(
        'while True:\n    if color_E.color() == Color.BLACK:\n        robot.turn(90)\n    motor_A.run_angle(motor_speed(motor_A, 500), 180, wait=True)\n    wait(1)\n',
    );
    expect(code).not.toContain('hub.light.on');
});

test('沒有設定積木時，用預設的車子', () => {
    const code = generateProgram(
        ws({
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'maki_drive_turn',
                                inputs: { ANGLE: num(-90) },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('motor_A = Motor(Port.A, Direction.COUNTERCLOCKWISE)');
    expect(code).toContain(
        'robot = DriveBase(motor_A, motor_B, wheel_diameter=56, axle_track=112)',
    );
    expect(code).toContain('robot.turn(-90)');
});

test('變數與內建積木', () => {
    const code = generateProgram(
        ws({
            variables: [{ name: '圈數', id: 'v1' }],
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'variables_set',
                                fields: { VAR: { id: 'v1' } },
                                inputs: { VALUE: num(0) },
                                next: {
                                    block: {
                                        type: 'controls_repeat_ext',
                                        inputs: {
                                            TIMES: num(3),
                                            DO: {
                                                block: {
                                                    type: 'maki_wait_until',
                                                    inputs: {
                                                        COND: {
                                                            block: {
                                                                type: 'maki_force_pressed',
                                                                fields: { PORT: 'F' },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain(
        'for count in range(3):\n    while not (force_F.pressed()):\n        wait(10)',
    );
    expect(code).toMatch(/= 0\n/);
});

test('檔案格式可以存回再讀出', () => {
    const w = ws(program);
    const text = serializeBlocksFile(w);
    expect(isBlocksFile(text)).toBe(true);
    expect(isBlocksFile('print(1)\n')).toBe(false);
    const w2 = ws(parseBlocksState(text) as object);
    expect(generateProgram(w2)).toBe(generateProgram(w));
    expect(isBlocksFile(newBlocksFileContent())).toBe(true);
});

test('我的積木（函式）', () => {
    const code = generateProgram(
        ws({
            variables: [{ name: '次數', id: 'v1' }],
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'procedures_defnoreturn',
                        x: 300,
                        fields: { NAME: 'square' },
                        inputs: {
                            STACK: {
                                block: {
                                    type: 'controls_repeat_ext',
                                    inputs: {
                                        TIMES: num(4),
                                        DO: {
                                            block: {
                                                type: 'maki_drive_straight',
                                                inputs: { DIST: num(200) },
                                                next: {
                                                    block: {
                                                        type: 'maki_drive_turn',
                                                        inputs: { ANGLE: num(90) },
                                                        next: {
                                                            block: {
                                                                type: 'math_change',
                                                                fields: {
                                                                    VAR: { id: 'v1' },
                                                                },
                                                                inputs: {
                                                                    DELTA: num(1),
                                                                },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'procedures_callnoreturn',
                                extraState: { name: 'square' },
                                next: {
                                    block: {
                                        type: 'procedures_callnoreturn',
                                        extraState: { name: 'square' },
                                    },
                                },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('robot = DriveBase(');
    expect(code).toMatch(/def square\(\):\n {4}global /);
    expect(code).toContain('        robot.straight(200)');
    expect(code).toMatch(/\nsquare\(\)\nsquare\(\)\n$/);
    expect(code.indexOf('def square')).toBeLessThan(code.indexOf('\nsquare()'));
});

test('中文名稱保持中文，而且不用主機上沒有的模組', () => {
    const code = generateProgram(
        ws({
            variables: [{ name: '圈數', id: 'v' }],
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'procedures_defnoreturn',
                        fields: { NAME: '畫 正方形' },
                        inputs: {
                            STACK: {
                                block: {
                                    type: 'math_change',
                                    fields: { VAR: { id: 'v' } },
                                    inputs: { DELTA: num(1) },
                                },
                            },
                        },
                    },
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'procedures_callnoreturn',
                                extraState: { name: '畫 正方形' },
                                next: {
                                    block: {
                                        type: 'maki_wait',
                                        inputs: {
                                            TIME: {
                                                block: {
                                                    type: 'math_random_int',
                                                    inputs: {
                                                        FROM: num(1),
                                                        TO: num(9),
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('圈數 = 0');
    expect(code).toContain('def 畫_正方形():\n    global 圈數\n    圈數 += 1');
    expect(code).toContain('import urandom as random');
    expect(code).not.toContain('numbers');
    expect(code).toMatch(/\n畫_正方形\(\)\n/);
});

test('馬達轉到固定位置', () => {
    const code = generateProgram(
        ws({
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'maki_motor_run_target',
                                fields: { PORT: 'C', WAIT: 'True', DIR: 'ccw' },
                                inputs: { SPEED: num(300), TARGET: num(-90) },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('motor_C = Motor(Port.C)');
    expect(code).toContain('motor_go_to(motor_C, 300, -90, "ccw", True)');
    expect(code).toContain(
        'def motor_go_to(motor, percent, position, direction, wait_done):',
    );
});

test('速度用百分比', () => {
    const code = generateProgram(
        ws({
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'maki_motor_run',
                                fields: { PORT: 'D' },
                                inputs: { SPEED: num(80) },
                                next: {
                                    block: {
                                        type: 'maki_drive_speed',
                                        inputs: { STRAIGHT: num(60), TURN: num(30) },
                                        next: {
                                            block: {
                                                type: 'maki_drive_drive',
                                                inputs: {
                                                    SPEED: num(50),
                                                    TURN: num(-20),
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('def motor_speed(motor, percent):');
    expect(code).toContain('motor_D.run(motor_speed(motor_D, 80))');
    expect(code).toContain('ROBOT_MAX_SPEED = robot.settings()[0] / 0.4');
    expect(code).toContain(
        'robot.settings(straight_speed=ROBOT_MAX_SPEED * robot_pct(60), turn_rate=ROBOT_MAX_TURN * robot_pct(30))',
    );
    expect(code).toContain(
        'robot.drive(ROBOT_MAX_SPEED * robot_pct(50), ROBOT_MAX_TURN * robot_pct(-20))',
    );
});

test('讀取馬達速度也是百分比', () => {
    const code = generateProgram(
        ws({
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'text_print',
                                inputs: {
                                    TEXT: {
                                        block: {
                                            type: 'maki_motor_speed',
                                            fields: { PORT: 'B' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('def motor_speed_pct(motor):');
    expect(code).toContain('print(motor_speed_pct(motor_B))');
});

test('煞車、加速度、馬力、聲音設定', () => {
    const chain = (types: object[]): object => {
        const [first, ...rest] = types as Record<string, unknown>[];
        return rest.length ? { ...first, next: { block: chain(rest) } } : first;
    };
    const code = generateProgram(
        ws({
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'maki_start',
                        next: {
                            block: chain([
                                {
                                    type: 'maki_motor_set_stop',
                                    fields: { PORT: 'C', MODE: 'Stop.BRAKE' },
                                },
                                {
                                    type: 'maki_motor_set_accel',
                                    fields: { PORT: 'C' },
                                    inputs: { ACCEL: num(30) },
                                },
                                {
                                    type: 'maki_motor_set_power',
                                    fields: { PORT: 'C' },
                                    inputs: { POWER: num(60) },
                                },
                                {
                                    type: 'maki_motor_run_angle',
                                    fields: { PORT: 'C', WAIT: 'True' },
                                    inputs: { SPEED: num(50), ANGLE: num(90) },
                                },
                                {
                                    type: 'maki_drive_set_stop',
                                    fields: { MODE: 'Stop.COAST' },
                                },
                                {
                                    type: 'maki_drive_accel',
                                    inputs: { STRAIGHT: num(50), TURN: num(80) },
                                },
                                {
                                    type: 'maki_drive_straight',
                                    inputs: { DIST: num(100) },
                                },
                                {
                                    type: 'maki_drive_stop',
                                    fields: { MODE: 'Stop.HOLD' },
                                },
                                {
                                    type: 'maki_beep_forever',
                                    inputs: { FREQ: num(440) },
                                },
                                { type: 'maki_wait', inputs: { TIME: num(500) } },
                                { type: 'maki_beep_stop' },
                            ]),
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('motor_then_modes[id(motor_C)] = Stop.BRAKE');
    expect(code).toContain('motor_set_accel(motor_C, 30)');
    expect(code).toContain('motor_set_power(motor_C, 60)');
    expect(code).toContain(
        'motor_C.run_angle(motor_speed(motor_C, 50), 90, then=motor_then(motor_C), wait=True)',
    );
    expect(code).toContain('robot_then = Stop.HOLD');
    expect(code).toContain('\nrobot_then = Stop.COAST');
    expect(code).toContain(
        'robot.settings(straight_acceleration=ROBOT_ACCEL * max(1, min(200, 50)) / 100, turn_acceleration=ROBOT_TURN_ACCEL * max(1, min(200, 80)) / 100)',
    );
    expect(code).toContain('robot.straight(100, then=robot_then)');
    expect(code).toContain('robot.straight(0, then=Stop.HOLD)');
    expect(code).toContain(
        'hub.speaker.beep(440, -1)\nwait(500)\nhub.speaker.beep(500, 0)',
    );
});

test('沒有停止方式設定時，程式保持簡單', () => {
    const code = generateProgram(
        ws({
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'maki_drive_straight',
                                inputs: { DIST: num(100) },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('robot.straight(100)\n');
    expect(code).not.toContain('robot_then');
});

test('Xbox 控制器', () => {
    const code = generateProgram(
        ws({
            blocks: {
                languageVersion: 0,
                blocks: [
                    {
                        type: 'maki_start',
                        next: {
                            block: {
                                type: 'maki_xbox_setup',
                                next: {
                                    block: {
                                        type: 'maki_wait_until',
                                        inputs: {
                                            COND: {
                                                block: {
                                                    type: 'maki_xbox_pressed',
                                                    fields: { BUTTON: 'Button.A' },
                                                },
                                            },
                                        },
                                        next: {
                                            block: {
                                                type: 'maki_motor_run',
                                                fields: { PORT: 'C' },
                                                inputs: {
                                                    SPEED: {
                                                        block: {
                                                            type: 'maki_xbox_joystick',
                                                            fields: {
                                                                STICK: 'joystick_right',
                                                                AXIS: '1',
                                                            },
                                                        },
                                                    },
                                                },
                                                next: {
                                                    block: {
                                                        type: 'text_print',
                                                        inputs: {
                                                            TEXT: {
                                                                block: {
                                                                    type: 'maki_xbox_trigger',
                                                                    fields: {
                                                                        SIDE: '0',
                                                                    },
                                                                },
                                                            },
                                                        },
                                                        next: {
                                                            block: {
                                                                type: 'maki_xbox_rumble',
                                                                inputs: {
                                                                    POWER: num(80),
                                                                    TIME: num(300),
                                                                    COUNT: num(2),
                                                                },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                ],
            },
        }),
    );
    expect(code).toContain('from pybricks.iodevices import XboxController');
    expect(code).toContain('controller = XboxController()');
    expect(code).toContain('while not (Button.A in controller.buttons.pressed()):');
    expect(code).toContain(
        'motor_C.run(motor_speed(motor_C, controller.joystick_right()[1]))',
    );
    expect(code).toContain('print(controller.triggers()[0])');
    expect(code).toContain('controller.rumble(80, 300, 2, 100)');
});

test('沒用到 Xbox 控制器時不會連接', () => {
    const code = generateProgram(
        ws({
            blocks: {
                languageVersion: 0,
                blocks: [{ type: 'maki_start' }],
            },
        }),
    );
    expect(code).not.toContain('XboxController');
});

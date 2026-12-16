// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Maki 程式工坊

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
        'while True:\n    if color_E.color() == Color.BLACK:\n        robot.turn(90)\n    motor_A.run_angle(500, 180, wait=True)\n    wait(1)\n',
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

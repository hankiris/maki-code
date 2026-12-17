// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 把積木轉成 Pybricks Python，以及積木檔案的存取格式。

import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as zhHant from 'blockly/msg/zh-hant';
import { Order, pythonGenerator } from 'blockly/python';
import { registerBlocks } from './definitions';

/** 積木資料存在 Python 檔最後一行的註解裡。 */
export const BLOCKS_MARKER = '# MAKI-BLOCKS:';

const HEADER_COMMENT = '# 這個程式是用 PYB-TW 的積木做的。要修改請回到積木畫面。';

type DriveConfig = {
    left: string;
    right: string;
    wheel: number;
    axle: number;
    gyro: boolean;
};

const DEFAULT_DRIVE: DriveConfig = {
    left: 'A',
    right: 'B',
    wheel: 56,
    axle: 112,
    gyro: true,
};

/** 一次產生程式時要用到的裝置。 */
class DeviceRegistry {
    motors = new Map<string, boolean>(); // port -> 是否反轉
    colorSensors = new Set<string>();
    ultrasonic = new Set<string>();
    force = new Set<string>();
    drive: DriveConfig | undefined;
    driveUsed = false;
    timerUsed = false;
    motorPctUsed = false;
    motorGoToUsed = false;
    /** 有「設定馬達停止方式」積木時，馬達動作都加上 then=。 */
    motorThenUsed = false;
    /** 有加速度或馬力設定時，需要記住馬達原本的設定。 */
    motorLimitsUsed = false;
    /** 有「設定車子停止方式」積木時，車子動作都加上 then=。 */
    robotThenUsed = false;
    /** 遙控器：undefined 表示沒用到；有用到時記下名稱和等待時間。 */
    remote: { name: string; timeout: number } | undefined;

    useRemote(): string {
        if (!this.remote) {
            this.remote = { name: '', timeout: 10 };
        }
        return 'remote';
    }

    motor(port: string): string {
        if (!this.motors.has(port)) {
            this.motors.set(port, false);
        }
        return `motor_${port}`;
    }

    color(port: string): string {
        this.colorSensors.add(port);
        return `color_${port}`;
    }

    sonic(port: string): string {
        this.ultrasonic.add(port);
        return `sonic_${port}`;
    }

    forceSensor(port: string): string {
        this.force.add(port);
        return `force_${port}`;
    }

    robot(): string {
        this.driveUsed = true;
        if (!this.drive) {
            this.setDrive(DEFAULT_DRIVE);
        }
        return 'robot';
    }

    timer(): string {
        this.timerUsed = true;
        return 'timer';
    }

    setDrive(cfg: DriveConfig): void {
        this.drive = cfg;
        this.driveUsed = true;
        // 車子左輪通常要反轉，兩輪才會往同一個方向前進
        this.motors.set(cfg.left, true);
        this.motors.set(cfg.right, false);
    }

    /** 產生檔案開頭：import 與裝置設定。 */
    header(): string {
        const lines = [
            HEADER_COMMENT,
            'from pybricks.hubs import PrimeHub',
            this.remote
                ? 'from pybricks.pupdevices import Motor, ColorSensor, UltrasonicSensor, ForceSensor, Remote'
                : 'from pybricks.pupdevices import Motor, ColorSensor, UltrasonicSensor, ForceSensor',
            'from pybricks.parameters import Button, Color, Direction, Icon, Port, Stop',
            'from pybricks.robotics import DriveBase',
            'from pybricks.tools import wait, StopWatch',
            '',
            'hub = PrimeHub()',
        ];
        for (const port of [...this.motors.keys()].sort()) {
            lines.push(
                this.motors.get(port)
                    ? `motor_${port} = Motor(Port.${port}, Direction.COUNTERCLOCKWISE)`
                    : `motor_${port} = Motor(Port.${port})`,
            );
        }
        for (const port of [...this.colorSensors].sort()) {
            lines.push(`color_${port} = ColorSensor(Port.${port})`);
        }
        for (const port of [...this.ultrasonic].sort()) {
            lines.push(`sonic_${port} = UltrasonicSensor(Port.${port})`);
        }
        for (const port of [...this.force].sort()) {
            lines.push(`force_${port} = ForceSensor(Port.${port})`);
        }
        if (this.driveUsed && this.drive) {
            const d = this.drive;
            lines.push(
                `robot = DriveBase(motor_${d.left}, motor_${d.right}, wheel_diameter=${d.wheel}, axle_track=${d.axle})`,
            );
            if (d.gyro) {
                lines.push('robot.use_gyro(True)');
            }
            lines.push(
                '# 預設速度大約是最快的 40%，用來把百分比換成實際速度',
                'ROBOT_MAX_SPEED = robot.settings()[0] / 0.4',
                'ROBOT_MAX_TURN = robot.settings()[2] / 0.4',
                '# 原本的加速度，加速度設定的 100% 就是這個值',
                'ROBOT_ACCEL = robot.settings()[1]',
                'ROBOT_TURN_ACCEL = robot.settings()[3]',
                '',
                '',
                'def robot_pct(percent):',
                '    return max(-100, min(100, percent)) / 100',
                '',
            );
            if (this.robotThenUsed) {
                lines.push(
                    '# 車子動作結束後怎麼停（可以用積木改）',
                    'robot_then = Stop.HOLD',
                    '',
                );
            }
        }
        if (this.timerUsed) {
            lines.push('timer = StopWatch()');
        }
        if (this.remote) {
            const { name, timeout } = this.remote;
            const nameArg = name ? `${JSON.stringify(name)}, ` : '';
            lines.push(
                '# 連接遙控器：先按遙控器中間的綠色按鈕，讓白燈閃爍',
                `remote = Remote(${nameArg}timeout=${Math.round(timeout * 1000)})`,
            );
        }
        if (this.motorPctUsed) {
            lines.push(
                '',
                '',
                'def motor_speed(motor, percent):',
                '    # 把 0～100% 換成馬達每秒轉幾度（100% 是這顆馬達的最快速度）',
                '    percent = max(-100, min(100, percent))',
                '    return motor.control.limits()[0] * percent / 100',
                '',
                '',
                'def motor_speed_pct(motor):',
                '    # 把馬達現在的速度換成 -100～100%',
                '    return round(motor.speed() * 100 / motor.control.limits()[0])',
                '',
            );
        }
        if (this.motorThenUsed || this.motorGoToUsed) {
            lines.push(
                '',
                '# 每顆馬達動作結束後怎麼停（可以用積木改）',
                'motor_then_modes = {}',
                '',
                '',
                'def motor_then(motor):',
                '    return motor_then_modes.get(id(motor), Stop.HOLD)',
                '',
            );
        }
        if (this.motorLimitsUsed) {
            lines.push(
                '',
                '# 記住每顆馬達原本的最快速度、加速度、馬力',
                'motor_defaults = {}',
                '',
                '',
                'def motor_default(motor):',
                '    if id(motor) not in motor_defaults:',
                '        motor_defaults[id(motor)] = motor.control.limits()',
                '    return motor_defaults[id(motor)]',
                '',
                '',
                'def motor_set_accel(motor, percent):',
                '    # 100% 是原本的加速度；數字越小起步和停下越慢、越平穩',
                '    speed, accel, torque = motor_default(motor)',
                '    percent = max(1, min(200, percent))',
                '    motor.control.limits(motor.control.limits()[0], accel * percent / 100, motor.control.limits()[2])',
                '',
                '',
                'def motor_set_power(motor, percent):',
                '    # 100% 是最大馬力；數字越小越沒力，卡住時比較不會硬轉',
                '    speed, accel, torque = motor_default(motor)',
                '    percent = max(1, min(100, percent))',
                '    motor.control.limits(motor.control.limits()[0], motor.control.limits()[1], torque * percent / 100)',
                '',
            );
        }
        if (this.motorGoToUsed) {
            lines.push(
                '',
                'def motor_go_to(motor, percent, position, direction, wait_done):',
                '    # 轉到馬達刻度上的位置（0～359 度），可以選最短距離、順時針或逆時針',
                '    now = motor.angle()',
                '    forward = (position - now) % 360',
                '    if direction == "cw":',
                '        delta = forward',
                '    elif direction == "ccw":',
                '        delta = forward - 360 if forward else 0',
                '    else:',
                '        delta = forward if forward <= 180 else forward - 360',
                '    motor.run_target(motor_speed(motor, percent), now + delta, then=motor_then(motor), wait=wait_done)',
                '',
            );
        }
        return lines.join('\n') + '\n';
    }
}

let devices = new DeviceRegistry();

type Gen = typeof pythonGenerator;
type Fn = (block: Blockly.Block, g: Gen) => string | [string, Order];

const port = (b: Blockly.Block, name = 'PORT') => b.getFieldValue(name) as string;
const val = (b: Blockly.Block, g: Gen, name: string, fallback = '0') =>
    g.valueToCode(b, name, Order.NONE) || fallback;
const cond = (b: Blockly.Block, g: Gen, name: string) =>
    g.valueToCode(b, name, Order.NONE) || 'False';

/** 馬達速度：0～100% 換成實際速度。 */
const mspeed = (b: Blockly.Block, g: Gen) => {
    devices.motorPctUsed = true;
    return `motor_speed(${devices.motor(port(b))}, ${val(b, g, 'SPEED', '50')})`;
};

/** 馬達動作後面要加的停止方式（有設定積木時才加）。 */
const mthen = (b: Blockly.Block) =>
    devices.motorThenUsed ? `then=motor_then(${devices.motor(port(b))}), ` : '';

/** 車子動作後面要加的停止方式（有設定積木時才加）。 */
const rthen = () => (devices.robotThenUsed ? ', then=robot_then' : '');

const STOP_NAMES: Record<string, string> = {
    'Stop.HOLD': 'Stop.HOLD',
    'Stop.BRAKE': 'Stop.BRAKE',
    'Stop.COAST': 'Stop.COAST',
};

const gens: Record<string, Fn> = {
    maki_start: () => '',

    maki_motor_run_angle: (b, g) =>
        `${devices.motor(port(b))}.run_angle(${mspeed(b, g)}, ${val(
            b,
            g,
            'ANGLE',
            '360',
        )}, ${mthen(b)}wait=${b.getFieldValue('WAIT')})\n`,
    maki_motor_run_target: (b, g) => {
        devices.motorPctUsed = true;
        devices.motorGoToUsed = true;
        const dir = b.getFieldValue('DIR') || 'shortest';
        return `motor_go_to(${devices.motor(port(b))}, ${val(
            b,
            g,
            'SPEED',
            '50',
        )}, ${val(b, g, 'TARGET', '0')}, "${dir}", ${b.getFieldValue('WAIT')})\n`;
    },
    maki_motor_run_time: (b, g) =>
        `${devices.motor(port(b))}.run_time(${mspeed(b, g)}, ${val(
            b,
            g,
            'TIME',
            '1000',
        )}, ${mthen(b)}wait=${b.getFieldValue('WAIT')})\n`,
    maki_motor_run: (b, g) => `${devices.motor(port(b))}.run(${mspeed(b, g)})\n`,
    maki_motor_stop: (b) => {
        const m = devices.motor(port(b));
        switch (b.getFieldValue('MODE')) {
            case 'Stop.HOLD':
                return `${m}.hold()\n`;
            case 'Stop.COAST':
                return `${m}.stop()\n`;
            default:
                return `${m}.brake()\n`;
        }
    },
    maki_motor_reset: (b) => `${devices.motor(port(b))}.reset_angle(0)\n`,
    maki_motor_set_stop: (b) =>
        `motor_then_modes[id(${devices.motor(port(b))})] = ${
            STOP_NAMES[b.getFieldValue('MODE')] ?? 'Stop.HOLD'
        }\n`,
    maki_motor_set_accel: (b, g) => {
        devices.motorLimitsUsed = true;
        return `motor_set_accel(${devices.motor(port(b))}, ${val(
            b,
            g,
            'ACCEL',
            '100',
        )})\n`;
    },
    maki_motor_set_power: (b, g) => {
        devices.motorLimitsUsed = true;
        return `motor_set_power(${devices.motor(port(b))}, ${val(
            b,
            g,
            'POWER',
            '100',
        )})\n`;
    },
    maki_motor_angle: (b) => [`${devices.motor(port(b))}.angle()`, Order.FUNCTION_CALL],
    maki_motor_speed: (b) => {
        devices.motorPctUsed = true;
        return [`motor_speed_pct(${devices.motor(port(b))})`, Order.FUNCTION_CALL];
    },

    // 設定積木在產生前就先讀取（見 generateProgram），這裡不用輸出程式
    maki_drive_setup: () => '',
    maki_drive_straight: (b, g) =>
        `${devices.robot()}.straight(${val(b, g, 'DIST', '100')}${rthen()})\n`,
    maki_drive_turn: (b, g) =>
        `${devices.robot()}.turn(${val(b, g, 'ANGLE', '90')}${rthen()})\n`,
    maki_drive_curve: (b, g) =>
        `${devices.robot()}.arc(${val(b, g, 'RADIUS', '100')}, ${val(
            b,
            g,
            'ANGLE',
            '90',
        )}${rthen()})\n`,
    maki_drive_drive: (b, g) =>
        `${devices.robot()}.drive(ROBOT_MAX_SPEED * robot_pct(${val(
            b,
            g,
            'SPEED',
            '50',
        )}), ROBOT_MAX_TURN * robot_pct(${val(b, g, 'TURN', '0')}))\n`,
    maki_drive_stop: (b) => {
        const r = devices.robot();
        switch (b.getFieldValue('MODE')) {
            case 'Stop.COAST':
                return `${r}.stop()\n`;
            case 'Stop.HOLD':
                // 走 0 mm 並鎖住，車子會停在原地不被推動
                return `${r}.straight(0, then=Stop.HOLD)\n`;
            default:
                return `${r}.brake()\n`;
        }
    },
    maki_drive_set_stop: (b) =>
        `${devices.robot()}_then = ${
            STOP_NAMES[b.getFieldValue('MODE')] ?? 'Stop.HOLD'
        }\n`,
    maki_drive_accel: (b, g) =>
        `${devices.robot()}.settings(straight_acceleration=ROBOT_ACCEL * max(1, min(200, ${val(
            b,
            g,
            'STRAIGHT',
            '100',
        )})) / 100, turn_acceleration=ROBOT_TURN_ACCEL * max(1, min(200, ${val(
            b,
            g,
            'TURN',
            '100',
        )})) / 100)\n`,
    maki_drive_speed: (b, g) =>
        `${devices.robot()}.settings(straight_speed=ROBOT_MAX_SPEED * robot_pct(${val(
            b,
            g,
            'STRAIGHT',
            '50',
        )}), turn_rate=ROBOT_MAX_TURN * robot_pct(${val(b, g, 'TURN', '50')}))\n`,
    maki_drive_reset: () => `${devices.robot()}.reset()\n`,
    maki_drive_distance: () => [`${devices.robot()}.distance()`, Order.FUNCTION_CALL],
    maki_drive_angle: () => [`${devices.robot()}.angle()`, Order.FUNCTION_CALL],

    maki_color_is: (b) => [
        `${devices.color(port(b))}.color() == ${b.getFieldValue('COLOR')}`,
        Order.RELATIONAL,
    ],
    maki_color_reflection: (b) => [
        `${devices.color(port(b))}.reflection()`,
        Order.FUNCTION_CALL,
    ],
    maki_color_ambient: (b) => [
        `${devices.color(port(b))}.ambient()`,
        Order.FUNCTION_CALL,
    ],
    maki_distance: (b) => [`${devices.sonic(port(b))}.distance()`, Order.FUNCTION_CALL],
    maki_force_pressed: (b) => [
        `${devices.forceSensor(port(b))}.pressed()`,
        Order.FUNCTION_CALL,
    ],
    maki_force_value: (b) => [
        `${devices.forceSensor(port(b))}.force()`,
        Order.FUNCTION_CALL,
    ],
    maki_hub_heading: () => ['hub.imu.heading()', Order.FUNCTION_CALL],
    maki_hub_heading_reset: () => 'hub.imu.reset_heading(0)\n',
    maki_hub_button: (b) => [
        `${b.getFieldValue('BUTTON')} in hub.buttons.pressed()`,
        Order.RELATIONAL,
    ],
    maki_timer: () => [`${devices.timer()}.time()`, Order.FUNCTION_CALL],
    maki_timer_reset: () => `${devices.timer()}.reset()\n`,

    maki_remote_setup: () => '',
    maki_remote_pressed: (b) => [
        `${b.getFieldValue('BUTTON')} in ${devices.useRemote()}.buttons.pressed()`,
        Order.RELATIONAL,
    ],
    maki_remote_none: () => [
        `not ${devices.useRemote()}.buttons.pressed()`,
        Order.LOGICAL_NOT,
    ],
    maki_remote_light: (b) =>
        `${devices.useRemote()}.light.on(${b.getFieldValue('COLOR')})\n`,
    maki_remote_drive: (b, g) => {
        const r = devices.useRemote();
        const robot = devices.robot();
        const I = g.INDENT;
        const speed = val(b, g, 'SPEED', '50');
        const turn = val(b, g, 'TURN', '50');
        return (
            `# 左邊 ＋／－：前進後退；右邊 ＋／－：左右轉\n` +
            `while True:\n` +
            `${I}pressed = ${r}.buttons.pressed()\n` +
            `${I}go = (Button.LEFT_PLUS in pressed) - (Button.LEFT_MINUS in pressed)\n` +
            `${I}side = (Button.RIGHT_PLUS in pressed) - (Button.RIGHT_MINUS in pressed)\n` +
            `${I}if go or side:\n` +
            `${I}${I}${robot}.drive(ROBOT_MAX_SPEED * robot_pct(${speed}) * go, ROBOT_MAX_TURN * robot_pct(${turn}) * side)\n` +
            `${I}else:\n` +
            `${I}${I}${robot}.stop()\n` +
            `${I}wait(10)\n`
        );
    },
    maki_light_on: (b) => `hub.light.on(${b.getFieldValue('COLOR')})\n`,
    maki_light_off: () => 'hub.light.off()\n',
    maki_display_number: (b, g) => `hub.display.number(int(${val(b, g, 'VALUE')}))\n`,
    maki_display_text: (b, g) =>
        `hub.display.text(${g.quote_(b.getFieldValue('TEXT'))})\n`,
    maki_display_icon: (b) => `hub.display.icon(${b.getFieldValue('ICON')})\n`,
    maki_display_off: () => 'hub.display.off()\n',

    maki_beep: (b, g) =>
        `hub.speaker.beep(${val(b, g, 'FREQ', '500')}, ${val(b, g, 'TIME', '100')})\n`,
    // 時間給負數：開始響之後馬上繼續下一個積木，聲音一直響到「停止聲音」
    maki_beep_forever: (b, g) => `hub.speaker.beep(${val(b, g, 'FREQ', '500')}, -1)\n`,
    // 時間給 0：馬上停止正在響的聲音
    maki_beep_stop: () => 'hub.speaker.beep(500, 0)\n',
    maki_volume: (b) => `hub.speaker.volume(${b.getFieldValue('VOLUME')})\n`,

    // Blockly 原本會用 numbers 模組檢查型別，但主機上的 MicroPython 沒有這個模組
    math_change: (b, g) => {
        const v = g.getVariableName(b.getFieldValue('VAR'));
        const delta = g.valueToCode(b, 'DELTA', Order.ADDITIVE) || '0';
        return `${v} += ${delta}\n`;
    },

    maki_wait: (b, g) => `wait(${val(b, g, 'TIME', '1000')})\n`,
    maki_wait_until: (b, g) =>
        `while not (${cond(b, g, 'COND')}):\n${g.INDENT}wait(10)\n`,
    maki_forever: (b, g) => {
        const body = g.statementToCode(b, 'DO') || `${g.INDENT}pass\n`;
        // 迴圈裡加一點等待，避免主機忙到不能處理藍牙
        return `while True:\n${body}${g.INDENT}wait(1)\n`;
    },
};

let ready = false;

/** 註冊積木與產生器。 */
export function setupBlocks(): void {
    if (ready) {
        return;
    }
    ready = true;
    // 內建積木（如果、重複、數學）使用 Blockly 官方的繁體中文
    Blockly.setLocale(zhHant as unknown as { [key: string]: string });
    // 「我的積木」用孩子看得懂的說法（仿 SPIKE／Scratch 的「定義」）
    Object.assign(Blockly.Msg, {
        PROCEDURES_DEFNORETURN_TITLE: '定義',
        PROCEDURES_DEFRETURN_TITLE: '定義',
        PROCEDURES_DEFNORETURN_PROCEDURE: '我的積木',
        PROCEDURES_DEFRETURN_PROCEDURE: '我的計算',
        PROCEDURES_DEFRETURN_RETURN: '回傳',
        PROCEDURES_BEFORE_PARAMS: '輸入：',
        PROCEDURES_CALL_BEFORE_PARAMS: '輸入：',
        PROCEDURES_DEFNORETURN_COMMENT: '',
        PROCEDURES_DEFRETURN_COMMENT: '',
        PROCEDURES_MUTATORCONTAINER_TITLE: '輸入',
        PROCEDURES_MUTATORARG_TITLE: '輸入名稱：',
        PROCEDURES_DEFNORETURN_TOOLTIP: '把一串積木包成一個新積木，之後可以重複使用。',
        PROCEDURES_DEFRETURN_TOOLTIP: '做一個會算出結果的新積木。',
        PROCEDURES_CALLNORETURN_TOOLTIP: '執行「%1」裡面的積木。',
        PROCEDURES_CREATE_DO: '建立「%1」積木',
        PROCEDURES_HIGHLIGHT_DEF: '找到這個積木的定義',
    });
    registerBlocks();
    // 像 SPIKE／Scratch 一樣，「如果」屬於控制（橘色），不是運算（綠色）
    const ifBlock = Blockly.Blocks['controls_if'];
    const origInit = ifBlock.init;
    ifBlock.init = function (this: Blockly.Block) {
        origInit.call(this);
        this.setStyle('loop_blocks');
    };
    pythonGenerator.INDENT = '    ';
    // 讓中文的變數和「我的積木」名稱在 Python 裡保持中文（MicroPython 支援中文名稱），
    // 不要變成 _E5_9C_88 這種看不懂的編碼
    (
        Blockly.Names.prototype as unknown as { safeName: (n: string) => string }
    ).safeName = function (name: string): string {
        if (!name) {
            return 'unnamed';
        }
        let safe = name.replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '_');
        if (/^\p{N}/u.test(safe)) {
            safe = `my_${safe}`;
        }
        return safe;
    };
    for (const [type, fn] of Object.entries(gens)) {
        pythonGenerator.forBlock[type] = fn as never;
    }
}

/** 把整個工作區轉成可以在主機上執行的 Python。 */
export function generateProgram(workspace: Blockly.Workspace): string {
    setupBlocks();
    devices = new DeviceRegistry();

    // 先讀取車子設定，讓馬達方向正確
    const setup = workspace
        .getBlocksByType('maki_drive_setup', false)
        .find((b) => b.isEnabled() && b.getRootBlock().type === 'maki_start');
    if (setup) {
        devices.setDrive({
            left: setup.getFieldValue('LEFT'),
            right: setup.getFieldValue('RIGHT'),
            wheel: Number(setup.getFieldValue('WHEEL')),
            axle: Number(setup.getFieldValue('AXLE')),
            gyro: setup.getFieldValue('GYRO') === 'TRUE',
        });
    }

    const remoteSetup = workspace
        .getBlocksByType('maki_remote_setup', false)
        .find((b) => b.isEnabled() && b.getRootBlock().type === 'maki_start');
    if (remoteSetup) {
        devices.remote = {
            name: String(remoteSetup.getFieldValue('NAME') ?? '').trim(),
            timeout: Number(remoteSetup.getFieldValue('TIMEOUT')) || 10,
        };
    }

    // 有沒有停止方式的設定積木（有的話，動作積木才加上 then=）
    const used = (type: string) =>
        workspace.getBlocksByType(type, false).some((b) => b.isEnabled());
    devices.motorThenUsed = used('maki_motor_set_stop');
    devices.robotThenUsed = used('maki_drive_set_stop');

    pythonGenerator.init(workspace);

    // 變數一開始是 0（像 Scratch 一樣），不是 None，孩子直接「改變」變數才不會出錯
    const defs = (
        pythonGenerator as unknown as { definitions_: Record<string, string> }
    ).definitions_;
    if (defs.variables) {
        defs.variables = defs.variables.replace(/ = None$/gm, ' = 0');
    }

    // 先產生「我的積木」的定義（def），finish() 會把它們放在主程式前面
    for (const def of workspace.getTopBlocks(true)) {
        if (
            (def.type === 'procedures_defnoreturn' ||
                def.type === 'procedures_defreturn') &&
            def.isEnabled()
        ) {
            pythonGenerator.blockToCode(def);
        }
    }

    // 只執行接在「當程式開始」下面的積木（像 Scratch 一樣，散落的積木不執行）
    const starts = workspace
        .getTopBlocks(true)
        .filter((b) => b.type === 'maki_start' && b.isEnabled());
    let body = '';
    for (const start of starts) {
        const next = start.getNextBlock();
        if (next) {
            const code = pythonGenerator.blockToCode(next);
            body += Array.isArray(code) ? code[0] : code;
        }
    }

    // finish() 會加上變數宣告和 import（例如 random）
    const finished = pythonGenerator.finish(body);

    const main = finished
        // 主機上的 MicroPython 模組名稱是 urandom、umath
        .replace(/^import random$/m, 'import urandom as random')
        .replace(/^import math$/m, 'import umath as math')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    return main ? `${devices.header()}\n${main}\n` : devices.header();
}

/** 存成檔案：Python 程式 + 最後一行的積木資料。 */
export function serializeBlocksFile(workspace: Blockly.Workspace): string {
    const python = generateProgram(workspace);
    const state = Blockly.serialization.workspaces.save(workspace);
    return `${python}\n${BLOCKS_MARKER}${JSON.stringify(state)}\n`;
}

/** 這個檔案是積木檔嗎？ */
export function isBlocksFile(text: string): boolean {
    return text.includes(`\n${BLOCKS_MARKER}`) || text.startsWith(BLOCKS_MARKER);
}

/** 從檔案取出積木資料。 */
export function parseBlocksState(text: string): object | undefined {
    const idx = text.lastIndexOf(BLOCKS_MARKER);
    if (idx < 0) {
        return undefined;
    }
    const json = text.slice(idx + BLOCKS_MARKER.length).split('\n')[0];
    try {
        return JSON.parse(json);
    } catch {
        return undefined;
    }
}

/** 新積木檔的初始內容：只有一個「當程式開始」。 */
export function newBlocksFileContent(): string {
    setupBlocks();
    const ws = new Blockly.Workspace();
    const start = ws.newBlock('maki_start');
    // 放在積木選單右邊，打開選單時才不會被蓋住
    start.moveBy(320, 40);
    const text = serializeBlocksFile(ws);
    ws.dispose();
    return text;
}

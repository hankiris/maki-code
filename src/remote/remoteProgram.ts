// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 下載到主機執行的「遙控程式」：讀取網頁遙控器送來的指令來控制車子和馬達，
// 同時像監看程式一樣回報各埠的數值，讓右側欄的即時數值也會更新。
//
// 指令（每行一個，以換行結尾）：
//   D <速度%> <轉彎%>   車子前進／轉彎，0 0 是停車
//   M <埠> <速度%>      其他馬達正轉／反轉，0 是停止
//   S                   全部停止
// 超過 0.4 秒沒收到指令就自動停止，避免網頁斷線時車子一直跑。

import { MONITOR_PREFIX } from '../dashboard/monitorProgram';

export type DriveConfig = {
    left: string;
    right: string;
    wheel: number;
    axle: number;
};

const PORT_RE = /^[A-F]$/;

function safeNumber(n: number, fallback: number, min: number, max: number): number {
    return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

export function remoteProgram(cfg: DriveConfig): string {
    const left = PORT_RE.test(cfg.left) ? cfg.left : 'A';
    const right =
        PORT_RE.test(cfg.right) && cfg.right !== left
            ? cfg.right
            : left === 'B'
              ? 'A'
              : 'B';
    const wheel = safeNumber(cfg.wheel, 56, 10, 200);
    const axle = safeNumber(cfg.axle, 112, 20, 400);

    return `# PYB-TW：遙控程式（自動產生）
from pybricks.hubs import PrimeHub
from pybricks.pupdevices import Motor, ColorSensor, UltrasonicSensor, ForceSensor
from pybricks.parameters import Port, Color, Direction
from pybricks.robotics import DriveBase
from pybricks.tools import wait, StopWatch, read_input_byte

hub = PrimeHub()
PORTS = (("A", Port.A), ("B", Port.B), ("C", Port.C), ("D", Port.D), ("E", Port.E), ("F", Port.F))
KINDS = (("m", Motor), ("c", ColorSensor), ("u", UltrasonicSensor), ("f", ForceSensor))
COLORS = (
    (Color.RED, "red"), (Color.ORANGE, "orange"), (Color.YELLOW, "yellow"),
    (Color.GREEN, "green"), (Color.CYAN, "cyan"), (Color.BLUE, "blue"),
    (Color.VIOLET, "violet"), (Color.MAGENTA, "magenta"),
    (Color.WHITE, "white"), (Color.BLACK, "black"),
)
LEFT = "${left}"
RIGHT = "${right}"
devs = {}

# 車子：左輪反轉，兩輪才會往同一個方向前進
robot = None
try:
    left_motor = Motor(Port.${left}, Direction.COUNTERCLOCKWISE)
    right_motor = Motor(Port.${right})
    robot = DriveBase(left_motor, right_motor, wheel_diameter=${wheel}, axle_track=${axle})
    MAX_SPEED = robot.settings()[0] / 0.4
    MAX_TURN = robot.settings()[2] / 0.4
    devs[LEFT] = ("m", left_motor)
    devs[RIGHT] = ("m", right_motor)
except OSError:
    print("找不到車子的馬達，請檢查左輪 ${left}、右輪 ${right} 有沒有接好。其他馬達還是可以遙控。")


def detect(port):
    for kind, cls in KINDS:
        try:
            return (kind, cls(port))
        except OSError:
            pass
    return None


def color_name(c):
    for col, name in COLORS:
        if c == col:
            return name
    return "none"


def read(kind, d):
    if kind == "m":
        return "%d:%d" % (d.angle(), round(d.speed() * 100 / d.control.limits()[0]))
    if kind == "c":
        return "%d:%s" % (d.reflection(), color_name(d.color()))
    if kind == "u":
        return "%d" % d.distance()
    return "%.1f:%d" % (d.force(), 1 if d.pressed() else 0)


def clamp(v):
    return max(-100, min(100, v))


timer = StopWatch()
drive_time = None
motor_time = {}


def stop_all():
    global drive_time
    if robot:
        robot.stop()
    drive_time = None
    for name in motor_time:
        devs[name][1].brake()
    motor_time.clear()


def handle(line):
    global drive_time
    parts = line.split()
    if not parts:
        return
    cmd = parts[0]
    if cmd == "D" and robot and len(parts) == 3:
        speed = clamp(int(parts[1]))
        turn = clamp(int(parts[2]))
        if speed == 0 and turn == 0:
            robot.stop()
            drive_time = None
        else:
            robot.drive(MAX_SPEED * speed / 100, MAX_TURN * turn / 100)
            drive_time = timer.time()
    elif cmd == "M" and len(parts) == 3:
        name = parts[1]
        if name in (LEFT, RIGHT) or name not in devs or devs[name][0] != "m":
            return
        motor = devs[name][1]
        speed = clamp(int(parts[2]))
        if speed == 0:
            motor.brake()
            motor_time.pop(name, None)
        else:
            motor.run(motor.control.limits()[0] * speed / 100)
            motor_time[name] = timer.time()
    elif cmd == "S":
        stop_all()


hub.imu.reset_heading(0)
buf = ""
last_scan = -10000
last_report = 0

while True:
    # 讀取網頁送來的指令
    b = read_input_byte()
    while b is not None:
        if b == 10:
            try:
                handle(buf)
            except (ValueError, OSError):
                pass
            buf = ""
        elif b != 13 and len(buf) < 40:
            buf += chr(b)
        b = read_input_byte()

    now = timer.time()

    # 斷線保護：太久沒收到指令就停下來
    if drive_time is not None and now - drive_time > 400:
        robot.stop()
        drive_time = None
    for name in list(motor_time):
        if now - motor_time[name] > 400:
            devs[name][1].brake()
            del motor_time[name]

    # 找新接上的裝置
    if now - last_scan > 3000:
        last_scan = now
        for name, port in PORTS:
            if name not in devs:
                found = detect(port)
                if found:
                    devs[name] = found

    # 每 0.1 秒回報一次數值
    if now - last_report >= 100:
        last_report = now
        out = []
        for name, port in PORTS:
            if name in devs:
                kind, d = devs[name]
                try:
                    out.append(name + "=" + kind + ":" + read(kind, d))
                except OSError:
                    if name not in (LEFT, RIGHT):
                        del devs[name]
                        motor_time.pop(name, None)
        pitch, roll = hub.imu.tilt()
        out.append("H=%d:%d:%d:%d" % (hub.imu.heading(), pitch, roll, hub.battery.voltage()))
        print("${MONITOR_PREFIX}" + ";".join(out))

    wait(10)
`;
}

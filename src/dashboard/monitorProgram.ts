// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 下載到主機執行的「監看程式」：自動找出 A–F 埠接了什麼，
// 每 0.1 秒印出一行以 @@MK 開頭的數值，網頁收到後顯示在數值面板。

export const MONITOR_PREFIX = '@@MK ';

export const monitorProgram = `# PYB-TW：即時數值監看程式（自動產生）
from pybricks.hubs import PrimeHub
from pybricks.pupdevices import Motor, ColorSensor, UltrasonicSensor, ForceSensor
from pybricks.parameters import Port, Color
from pybricks.tools import wait, StopWatch

hub = PrimeHub()
PORTS = (("A", Port.A), ("B", Port.B), ("C", Port.C), ("D", Port.D), ("E", Port.E), ("F", Port.F))
KINDS = (("m", Motor), ("c", ColorSensor), ("u", UltrasonicSensor), ("f", ForceSensor))
COLORS = (
    (Color.RED, "red"), (Color.ORANGE, "orange"), (Color.YELLOW, "yellow"),
    (Color.GREEN, "green"), (Color.CYAN, "cyan"), (Color.BLUE, "blue"),
    (Color.VIOLET, "violet"), (Color.MAGENTA, "magenta"),
    (Color.WHITE, "white"), (Color.BLACK, "black"),
)
devs = {}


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
        # 速度換成 -100～100%（100% 是這顆馬達的最快速度）
        return "%d:%d" % (d.angle(), round(d.speed() * 100 / d.control.limits()[0]))
    if kind == "c":
        return "%d:%s" % (d.reflection(), color_name(d.color()))
    if kind == "u":
        return "%d" % d.distance()
    return "%.1f:%d" % (d.force(), 1 if d.pressed() else 0)


hub.imu.reset_heading(0)
timer = StopWatch()
last_scan = -10000

while True:
    # 每 3 秒找一次還沒接裝置的埠，可以邊監看邊插拔
    if timer.time() - last_scan > 3000:
        last_scan = timer.time()
        for name, port in PORTS:
            if name not in devs:
                found = detect(port)
                if found:
                    devs[name] = found
    parts = []
    for name, port in PORTS:
        if name in devs:
            kind, d = devs[name]
            try:
                parts.append(name + "=" + kind + ":" + read(kind, d))
            except OSError:
                # 裝置被拔掉了
                del devs[name]
    pitch, roll = hub.imu.tilt()
    parts.append("H=%d:%d:%d:%d" % (hub.imu.heading(), pitch, roll, hub.battery.voltage()))
    print("${MONITOR_PREFIX}" + ";".join(parts))
    wait(100)
`;

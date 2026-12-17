// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW

import { remoteProgram } from './remoteProgram';

test('遙控程式使用設定的車子馬達', () => {
    const code = remoteProgram({ left: 'C', right: 'D', wheel: 62, axle: 120 });
    expect(code).toContain('Motor(Port.C, Direction.COUNTERCLOCKWISE)');
    expect(code).toContain('Motor(Port.D)');
    expect(code).toContain('wheel_diameter=62, axle_track=120');
    expect(code).toContain('print("@@MK " + ";".join(out))');
});

test('不合理的設定會換成安全的值', () => {
    const code = remoteProgram({ left: 'A', right: 'A', wheel: NaN, axle: 9999 });
    expect(code).toContain('LEFT = "A"\nRIGHT = "B"');
    expect(code).toContain('wheel_diameter=56, axle_track=112');
    const evil = remoteProgram({
        left: 'A"); import os #',
        right: 'B',
        wheel: 56,
        axle: 112,
    });
    expect(evil).not.toContain('import os');
});

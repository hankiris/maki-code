// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Maki 程式工坊
//
// 把 MicroPython / Pybricks 的英文錯誤訊息，翻成國小中高年級看得懂的中文說明。

/** 翻譯後的錯誤說明。 */
export type ErrorExplanation = {
    /** 出錯的檔案（不含路徑），可能沒有。 */
    file?: string;
    /** 出錯的行號，可能沒有。 */
    line?: number;
    /** 錯誤種類，例如 NameError。 */
    kind: string;
    /** 一句話說明發生什麼事。 */
    title: string;
    /** 怎麼修正的建議。 */
    hint: string;
    /** 程式是被停止的，不是真的出錯。 */
    stopped?: boolean;
};

type Rule = {
    kind: RegExp;
    message?: RegExp;
    explain: (m: RegExpMatchArray) => {
        title: string;
        hint: string;
        stopped?: boolean;
    };
};

const TYPE_NAMES: Record<string, string> = {
    int: '整數',
    float: '小數',
    str: '文字',
    bool: '真假值',
    list: '清單',
    tuple: '組合',
    dict: '字典',
    NoneType: '空值（None）',
    function: '函式',
};

const typeName = (t: string) => (TYPE_NAMES[t] ? `${TYPE_NAMES[t]}（${t}）` : t);

const OPS: Record<string, string> = {
    __add__: '相加（+）',
    __sub__: '相減（-）',
    __mul__: '相乘（*）',
    __truediv__: '相除（/）',
    __floordiv__: '整除（//）',
    __mod__: '取餘數（%）',
    __lt__: '比大小（<）',
    __gt__: '比大小（>）',
    __le__: '比大小（<=）',
    __ge__: '比大小（>=）',
};

const ERRNO: Record<string, { title: string; hint: string }> = {
    ENODEV: {
        title: '主機在某個埠上找不到你寫的裝置。',
        hint: '檢查程式裡的 Port（例如 Port.A）是不是和實際接線一樣，線有沒有插緊，以及裝置種類對不對（例如程式寫 Motor，但那個埠接的是感測器）。',
    },
    ETIMEDOUT: {
        title: '裝置太久沒有回應。',
        hint: '把連接線拔掉再插緊一次。如果還是不行，換一條線或換一個埠試試看。',
    },
    EBUSY: {
        title: '裝置正在忙，暫時不能用。',
        hint: '同一個馬達可能同時被兩個地方控制（例如已經放進 DriveBase，又單獨叫它轉）。請只用其中一種方式控制它。',
    },
    EPERM: {
        title: '這個動作現在不被允許。',
        hint: '這個馬達可能已經交給 DriveBase 控制了。要單獨控制它，請先停止 DriveBase。',
    },
    EINVAL: {
        title: '給的數值不合理。',
        hint: '檢查這一行括號裡的數字，例如速度、角度、時間有沒有超出範圍或打錯。',
    },
    EIO: {
        title: '和裝置溝通時發生問題。',
        hint: '檢查連接線有沒有插緊，必要時重新啟動主機。',
    },
    EAGAIN: {
        title: '裝置還沒準備好。',
        hint: '在使用前先用 wait() 等一下，例如 wait(100)。',
    },
};

const RULES: Rule[] = [
    {
        kind: /^(KeyboardInterrupt|SystemExit)$/,
        explain: () => ({
            title: '程式被停止了。',
            hint: '這不是錯誤，是你按了停止按鈕，或按了主機上的中間按鈕。',
            stopped: true,
        }),
    },
    {
        kind: /^NameError$/,
        message: /name '(.+?)' (?:isn't|is not) defined/,
        explain: (m) => ({
            title: `找不到「${m[1]}」這個名字。`,
            hint: `檢查「${m[1]}」有沒有打錯字（大小寫也要一模一樣），是不是還沒建立這個變數就先用了，或是忘了在最上面 import 它。`,
        }),
    },
    {
        kind: /^IndentationError$/,
        message: /unexpected indent/,
        explain: () => ({
            title: '這一行前面多了空白（縮排）。',
            hint: '把這一行前面多的空白刪掉，讓它和上一行對齊。',
        }),
    },
    {
        kind: /^IndentationError$/,
        message: /unindent/,
        explain: () => ({
            title: '這一行的縮排和上面對不齊。',
            hint: '同一層的程式前面的空白數量要一樣。建議統一用 4 個空白。',
        }),
    },
    {
        kind: /^IndentationError$/,
        explain: () => ({
            title: '縮排（每行前面的空白）有問題。',
            hint: 'if、while、for、def 那一行的冒號後面，下一行要往右縮排 4 個空白。',
        }),
    },
    {
        kind: /^SyntaxError$/,
        message: /expected an indented block/,
        explain: () => ({
            title: '冒號後面的下一行沒有縮排。',
            hint: 'if、while、for、def 那一行的冒號後面，下一行要往右縮排 4 個空白。',
        }),
    },
    {
        kind: /^SyntaxError$/,
        message: /unterminated string|EOL|unexpected EOF/i,
        explain: () => ({
            title: '有引號或括號沒有成對。',
            hint: '檢查這一行附近的引號（" 或 \'）和括號 ( ) [ ] 是不是都有左右成對。',
        }),
    },
    {
        kind: /^SyntaxError$/,
        explain: () => ({
            title: '這一行的寫法 Python 看不懂（語法錯誤）。',
            hint: '常見原因：if、while、for、def 後面忘了冒號「:」，括號或引號沒有成對，用了中文全形符號（例如「，」「（」），或把 = 和 == 搞混。也要看看上一行。',
        }),
    },
    {
        kind: /^TypeError$/,
        message: /unsupported types for (\w+): '(\w+)', '(\w+)'/,
        explain: (m) => ({
            title: `不能把${typeName(m[2])}和${typeName(m[3])}${
                OPS[m[1]] ?? '一起運算'
            }。`,
            hint:
                m[2] === 'str' || m[3] === 'str'
                    ? '文字和數字不能直接相加。要把數字接在文字後面，請用 str(數字)；要把文字變成數字，請用 int(文字)。'
                    : '檢查參與運算的值是不是你想的那一種，例如某個變數是不是還是空值（None）。',
        }),
    },
    {
        kind: /^TypeError$/,
        message:
            /(?:function|\w+\(\)) takes (\d+) positional arguments? but (\d+) (?:were|was) given/,
        explain: () => ({
            title: '括號裡給的東西數量不對。',
            hint: '檢查這一行括號裡的逗號和數值數量。把滑鼠移到函式名稱上，可以看到它需要哪些參數。',
        }),
    },
    {
        kind: /^TypeError$/,
        message: /function missing (\d+) required positional arguments?/,
        explain: (m) => ({
            title: `括號裡少給了 ${m[1]} 個東西。`,
            hint: '把滑鼠移到函式名稱上，看它需要哪些參數，再把缺少的補上。',
        }),
    },
    {
        kind: /^TypeError$/,
        message: /'(\w+)' object (?:isn't|is not) callable/,
        explain: (m) => ({
            title: `${typeName(m[1])}不能像函式一樣在後面加括號使用。`,
            hint: '可能是變數名稱和函式名稱撞名了，或是多打了一組括號 ( )。',
        }),
    },
    {
        kind: /^TypeError$/,
        message: /can't convert (\w+) to (\w+)/,
        explain: (m) => ({
            title: `不能把${typeName(m[1])}自動轉成${typeName(m[2])}。`,
            hint: '用 int()、float() 或 str() 先轉換成需要的種類。',
        }),
    },
    {
        kind: /^TypeError$/,
        explain: () => ({
            title: '給的資料種類不對。',
            hint: '例如需要數字的地方給了文字，或需要 Port.A 的地方給了別的東西。檢查這一行括號裡的值。',
        }),
    },
    {
        kind: /^AttributeError$/,
        message: /'(\w+)' object has no attribute '(\w+)'/,
        explain: (m) => ({
            title: `${typeName(m[1])}沒有「${m[2]}」這個功能。`,
            hint: `檢查「${m[2]}」有沒有拼錯。在變數名稱後面打一個點「.」，編輯器會列出可以用的功能。`,
        }),
    },
    {
        kind: /^AttributeError$/,
        explain: () => ({
            title: '用了一個不存在的功能或屬性。',
            hint: '檢查點「.」後面的名稱有沒有拼錯，大小寫也要一樣。',
        }),
    },
    {
        kind: /^ImportError$/,
        message: /no module named '(.+?)'/,
        explain: (m) => ({
            title: `找不到「${m[1]}」這個模組。`,
            hint: '檢查模組名稱有沒有打錯。如果是自己寫的檔案，請確認它在檔案總管裡，而且檔名一模一樣。',
        }),
    },
    {
        kind: /^ImportError$/,
        message: /can't import name (\w+)/,
        explain: (m) => ({
            title: `這個模組裡沒有「${m[1]}」。`,
            hint: `檢查「${m[1]}」的拼字，或確認是不是要從另一個模組 import。`,
        }),
    },
    {
        kind: /^ImportError$/,
        explain: () => ({
            title: '載入模組失敗。',
            hint: '檢查 from ... import ... 這一行的名稱有沒有打錯。',
        }),
    },
    {
        kind: /^ZeroDivisionError$/,
        explain: () => ({
            title: '除以 0 了。',
            hint: '任何數都不能除以 0。檢查除號後面的變數，在它是 0 的時候先用 if 跳過。',
        }),
    },
    {
        kind: /^IndexError$/,
        explain: () => ({
            title: '清單的編號超出範圍了。',
            hint: '清單的編號從 0 開始，有 3 個東西的清單，最後一個是 [2]。用 len() 看看清單有幾個東西。',
        }),
    },
    {
        kind: /^KeyError$/,
        message: /^(.*)$/,
        explain: (m) => ({
            title: `字典裡找不到 ${m[1]} 這個鍵。`,
            hint: '檢查鍵的拼字，或先用 in 確認它在字典裡。',
        }),
    },
    {
        kind: /^ValueError$/,
        explain: () => ({
            title: '給的數值不合理。',
            hint: '檢查這一行括號裡的數字或文字，例如速度、角度有沒有超出範圍，或想把不是數字的文字轉成數字。',
        }),
    },
    {
        kind: /^MemoryError$/,
        explain: () => ({
            title: '主機的記憶體不夠用了。',
            hint: '程式或清單太大了。試著刪掉沒用到的程式，或把很長的清單變短。',
        }),
    },
    {
        kind: /^RuntimeError$/,
        message: /recursion/,
        explain: () => ({
            title: '函式一直呼叫自己，停不下來。',
            hint: '檢查函式裡是不是又呼叫了同一個函式，記得要有停止的條件。',
        }),
    },
];

const ERROR_LINE = /^([A-Z]\w*(?:Error|Exception|Interrupt|Exit))(?::\s?(.*))?$/;
const FILE_LINE = /^\s+File "(.+?)", line (\d+)/;

/** 判斷這一行是不是錯誤種類的那一行（例如 "NameError: ..."）。 */
export function isErrorLine(line: string): boolean {
    return ERROR_LINE.test(line.trimEnd());
}

/**
 * 解析錯誤訊息（Traceback 的各行），回傳中文說明。
 * 找不到錯誤行時回傳 undefined。
 */
export function explainError(lines: readonly string[]): ErrorExplanation | undefined {
    let file: string | undefined;
    let line: number | undefined;
    let errorIndex = -1;

    for (let i = 0; i < lines.length; i++) {
        const text = lines[i].replace(/\r$/, '');
        const f = text.match(FILE_LINE);
        if (f) {
            file = f[1].split('/').pop();
            line = Number(f[2]);
            continue;
        }
        if (errorIndex < 0 && ERROR_LINE.test(text.trimEnd())) {
            errorIndex = i;
        }
    }

    if (errorIndex < 0) {
        return undefined;
    }

    const m = lines[errorIndex].trimEnd().match(ERROR_LINE) as RegExpMatchArray;
    const kind = m[1];
    const message = m[2] ?? '';

    // OSError 依 errno 分類（Pybricks 最常見的是接線問題）
    if (kind === 'OSError') {
        const code = Object.keys(ERRNO).find((c) => message.includes(c));
        const e = code
            ? ERRNO[code]
            : {
                  title: '和主機或裝置溝通時發生問題。',
                  hint: '檢查連接線和程式裡的 Port 設定，必要時重新啟動主機。',
              };
        return { file, line, kind, ...e };
    }

    for (const rule of RULES) {
        if (!rule.kind.test(kind)) {
            continue;
        }
        const mm = rule.message
            ? message.match(rule.message)
            : ([] as unknown as RegExpMatchArray);
        if (!mm) {
            continue;
        }
        return { file, line, kind, ...rule.explain(mm) };
    }

    return {
        file,
        line,
        kind,
        title: `程式執行時發生 ${kind} 錯誤。`,
        hint: '看看錯誤發生在哪一行，檢查那一行的寫法和用到的數值。',
    };
}

/** 「test.py 第 5 行」這種位置文字。 */
export function describeLocation(e: ErrorExplanation): string | undefined {
    if (e.line === undefined) {
        return undefined;
    }
    return e.file ? `${e.file} 第 ${e.line} 行` : `第 ${e.line} 行`;
}

(function (global) {
  'use strict';
  const CSLab = global.CSLab;
  if (!CSLab) return;

  const stepLimit = Symbol('stepLimit');
  const numberLimit = 9999;
  const divisorLimit = 999999999;

  function register(id, detail, buildFrames, views) {
    const entry = CSLab.getTopicIndexEntry(id);
    CSLab.registerTopic({ ...entry, ...detail });
    CSLab.registerAlgoVisualizer(id, {
      buildFrames(input, options = {}) {
        const submode = options.submode ?? entry.submodes?.[0].key;
        const limit = Number.isSafeInteger(options.maxSteps) ? Math.max(0, Math.min(2000, options.maxSteps)) : 2000;
        const frames = [];
        const tape = { topicId: id, submode, frames, truncated: false };
        function emit(line, explanation, stageState, auxState) {
          // 第 0 帧是初始快照，步数上限只计算之后的操作。
          if (frames.length > limit) throw stepLimit;
          frames.push({ stepIndex: frames.length, activePseudoLines: [line], explanation, stageState, auxState });
        }
        tape.pseudoCode = buildFrames.pseudoCode[submode ?? 'default'];
        try {
          buildFrames(input, submode, emit);
        } catch (error) {
          if (error !== stepLimit) throw error;
          tape.truncated = true;
        }
        return tape;
      },
      createStage(host, ctx) {
        const stages = Object.entries(views).map(([key, [primitive, label]]) => {
          const panel = document.createElement('section');
          const heading = document.createElement('h4');
          heading.textContent = label;
          panel.appendChild(heading);
          host.appendChild(panel);
          return { key, panel, view: ctx.primitives[primitive](panel, { label }) };
        });
        return {
          render(snapshot) {
            stages.forEach(({ key, panel, view }) => {
              panel.hidden = snapshot[key] === undefined;
              if (!panel.hidden) view.render(snapshot[key]);
            });
          },
          destroy() {
            stages.forEach(({ panel, view }) => {
              view.destroy();
              panel.remove();
            });
          }
        };
      }
    });
  }

  function variables(values, active) {
    return Object.entries(values).map(([name, value]) => ({ name, value: String(value), highlight: name === active }));
  }

  function array(values, pointers = [], stateAt = () => 'default', ranges = []) {
    return { items: values.map((value, i) => ({ value, state: stateAt(i) })), pointers, ranges };
  }

  function integer(value, min, max, label) {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new Error(`${label}须为 ${min} 至 ${max} 的整数。`);
    }
    return value;
  }

  function numberField(key, label, minVal, maxVal, submodes) {
    return { key, label, type: 'number', minVal, maxVal, submodes, hint: `输入 ${minVal} 至 ${maxVal} 的整数` };
  }

  function complexity(best, average, worst, space, note) {
    return {
      best: { text: best, level: 'good' }, average: { text: average, level: 'ok' },
      worst: { text: worst, level: 'warn' }, space: { text: space, level: 'ok' }, note
    };
  }

  function scenario(title, tag, why, example) {
    return { title, tag, why, example };
  }

  function template(underlyingHeaders, tips, templateCode) {
    return {
      noStdlibNotice: 'C++ STL / Python 标准库无直接开箱封装可逐步展示本专题的原理。',
      underlyingHeaders, templateCode, tips
    };
  }

  function buildEnumeration(input, mode, emit) {
    const { values, condition, target } = input;
    if (values.length > 20 || !values.every(value => Number.isFinite(value) && Math.abs(value) <= numberLimit)) {
      throw new Error('数组最多包含 20 个绝对值不超过 9999 的数字。');
    }
    if (!Number.isFinite(target) || Math.abs(target) > numberLimit) throw new Error('目标须在 −9999 至 9999 之间。');
    const tests = { ge: value => value >= target, le: value => value <= target, eq: value => value === target };
    const symbols = { ge: '≥', le: '≤', eq: '=' };
    if (!Object.hasOwn(tests, condition)) throw new Error('请选择有效的目标条件。');
    const visited = Array(values.length).fill('default');
    let count = 0;
    let minimum = null;
    let maximum = null;
    function step(line, explanation, i = -1, current = 'active') {
      emit(line, explanation, {
        sequence: array(values, [{ index: i, label: 'i', colorRole: 'primary' }], index => index === i ? current : visited[index])
      }, { variables: variables({ i: i < 0 ? '—' : i, 条件: `值 ${symbols[condition]} ${target}`,
        计数: count, 最小值: minimum ?? '—', 最大值: maximum ?? '—' }, line === 4 ? '计数' : 'i') });
    }
    step(1, '设定目标条件并初始化计数和最值。');
    values.forEach((value, i) => {
      step(2, `扫描下标 ${i} 的值 ${value} 并检查目标条件。`, i);
      if (!tests[condition](value)) {
        visited[i] = 'muted';
        step(3, `值 ${value} 不满足条件，跳过本项的计数和最值更新。`, i, 'muted');
        return;
      }
      count++;
      minimum = minimum === null ? value : Math.min(minimum, value);
      maximum = maximum === null ? value : Math.max(maximum, value);
      visited[i] = 'found';
      step(4, `值 ${value} 满足条件，计数更新为 ${count}，最值区间为 [${minimum}, ${maximum}]。`, i, 'found');
    });
    step(5, count ? `扫描结束，共找到 ${count} 个符合条件的值。` : '扫描结束，没有符合条件的值。');
  }
  buildEnumeration.pseudoCode = { default: [
    '初始化 count、min、max', '依次检查 a[i] 是否满足条件', '不满足时 continue',
    'count 加一，并更新 min 和 max', '返回计数与最值'
  ] };

  register('linear-enumeration', {
    coreIdea: '界定枚举范围和筛选条件，顺序检查每项，尽早跳过不合格的候选，并把最值与计数合并到同一趟扫描。',
    complexity: complexity('O(n)', 'O(n)', 'O(n)', 'O(1)', '筛选只跳过本项的统计操作，扫描仍遍历整个数组。'),
    presets: [
      { id: 'mixed', label: '混合数值 · 至少为 3', input: { values: [2, 8, 3, -1, 3, 5], condition: 'ge', target: 3 } },
      { id: 'equal', label: '全相等 · 等于 4', input: { values: [4, 4, 4, 4], condition: 'eq', target: 4 } },
      { id: 'none', label: '全跳过 · 至多为 0', input: { values: [3, 2, 1], condition: 'le', target: 0 } },
      { id: 'empty', label: '空数组', input: { values: [], condition: 'ge', target: 0 } }
    ],
    inputSpec: { mode: 'custom-and-preset', fields: [
      { key: 'values', label: '待扫描数组', type: 'number-array', maxLen: 20, minVal: -numberLimit, maxVal: numberLimit,
        allowEmpty: true, placeholder: '2, 8, 3, -1' },
      { key: 'condition', label: '条件', type: 'select', choices: [
        { value: 'ge', label: '大于或等于' }, { value: 'le', label: '小于或等于' }, { value: 'eq', label: '等于' }
      ] },
      { key: 'target', label: '目标值', type: 'number', minVal: -numberLimit, maxVal: numberLimit }
    ] },
    cpp: template(['<vector>', '<optional>', '<algorithm>', '<cassert>'], ['用首个命中值初始化最值。'], `#include <algorithm>
#include <cassert>
#include <optional>
#include <vector>

struct Stats { int count, low, high; };

template<class Predicate>
std::optional<Stats> scan(const std::vector<int>& values, Predicate matches) {
    std::optional<Stats> result;
    for (int value : values) {
        if (!matches(value)) continue;  // 跳过不合格候选
        if (!result) result = Stats{0, value, value};
        ++result->count;
        result->low = std::min(result->low, value);
        result->high = std::max(result->high, value);
    }
    return result;
}

int main() {
    auto result = scan({2, 8, 3, -1, 3}, [](int x) { return x >= 3; });
    assert(result && result->count == 3 && result->low == 3 && result->high == 8);
    assert(!scan({}, [](int) { return true; }));
    return 0;
}`),
    python: template(['typing.Callable', 'typing.Optional'], ['把目标判断作为谓词传入，扫描逻辑可以复用。'], `from typing import Callable, Optional

def scan(values: list[int], matches: Callable[[int], bool]) -> Optional[tuple[int, int, int]]:
    result: Optional[tuple[int, int, int]] = None
    for value in values:
        if not matches(value):  # 失败即跳过统计
            continue
        count, low, high = result if result is not None else (0, value, value)
        result = count + 1, min(low, value), max(high, value)
    return result

if __name__ == "__main__":
    assert scan([2, 8, 3, -1, 3], lambda x: x >= 3) == (3, 3, 8)
    assert scan([], lambda x: True) is None`),
    scenarios: [
      scenario('监控告警统计', '运维', '扫描阈值命中项即可同时统计次数和峰值', '汇总一分钟内超过 200 ms 的请求耗时。'),
      scenario('筛选传感器读数', '数据处理', '先过滤无效值可以避免污染极值', '仅统计非负读数的最小值与最大值。'),
      scenario('盘点缺货商品', '零售', '库存状态可以用一个谓词判定', '在库存数组中清点数量等于零的商品。')
    ],
    keyTakeaway: '先确定是否命中，再更新计数和最值。',
    pitfalls: ['空数组或零命中时，最值应保持未定义。', '只有后续候选可以证明全不合格时，才能用 break 跳出整个循环。']
  }, buildEnumeration, { sequence: ['createArrayBarView', '扫描序列'] });

  const directions = { U: [-1, 0], R: [0, 1], D: [1, 0], L: [0, -1] };

  function buildSimulation(input, emit) {
    const { grid } = input;
    if (!grid.length || !grid[0].length || grid.length > 8 || grid[0].length > 8 ||
        grid.some(row => row.length !== grid[0].length || row.some(cell => cell !== 0 && cell !== 1))) {
      throw new Error('网格须为最多 8 × 8 的矩形，只能填写 0（可走）和 1（障碍）。');
    }
    let row = integer(input.row, 0, grid.length - 1, '起点行');
    let col = integer(input.col, 0, grid[0].length - 1, '起点列');
    if (grid[row][col]) throw new Error('起点必须位于可通行格。');
    const moves = input.moves.toUpperCase();
    if (!/^[URDL]{0,24}$/.test(moves)) throw new Error('指令最多 24 个字符，只能使用 U、R、D、L。');
    const visited = new Set([`${row},${col}`]);
    function step(line, explanation, move = '—', target = '—', from) {
      emit(line, explanation, { grid: {
        rowHeaders: grid.map((_, r) => String(r)), colHeaders: grid[0].map((_, c) => String(c)),
        cells: grid.map((cells, r) => cells.map((cell, c) => ({
          text: cell ? '■' : '0', state: cell ? 'unreachable' : visited.has(`${r},${c}`) ? 'updated' : 'default'
        }))),
        activeCell: [row, col], sourceCells: from ? [from] : []
      } }, { variables: variables({ 指令: move, 位置: `(${row}, ${col})`, 候选: target, 经过格数: visited.size }, '位置') });
    }
    step(1, `从 (${row}, ${col}) 出发，按给定指令逐步移动。`);
    for (const move of moves) {
      const [dr, dc] = directions[move];
      const nextRow = row + dr;
      const nextCol = col + dc;
      const target = `(${nextRow}, ${nextCol})`;
      step(2, `指令 ${move} 的方向增量为 (${dr}, ${dc})，候选位置为 ${target}。`, move, target);
      if (grid[nextRow]?.[nextCol] === undefined || grid[nextRow][nextCol]) {
        step(3, `候选位置 ${target} 越界或有障碍，本次留在原地。`, move, target);
      } else {
        const from = [row, col];
        row = nextRow;
        col = nextCol;
        visited.add(`${row},${col}`);
        step(4, `候选位置 ${target} 可通行，更新坐标并标记经过的格子。`, move, target, from);
      }
    }
    step(5, `全部指令执行完毕，终点为 (${row}, ${col})。`);
  }

  function buildRecurrence(input, emit) {
    const size = integer(input.length, 1, 20, '序列长度');
    const first = integer(input.first, -numberLimit, numberLimit, '种子 1');
    const second = integer(input.second, -numberLimit, numberLimit, '种子 2');
    if (input.direction !== 'forward' && input.direction !== 'backward') throw new Error('请选择递推方向。');
    const forward = input.direction === 'forward';
    const index = offset => forward ? offset : size - 1 - offset;
    const values = Array(size).fill('·');
    function step(line, explanation, i = -1, predecessors = [], formula = '—') {
      const pointers = predecessors.map(p => ({ index: p, label: `F[${p}]`, colorRole: 'accent' }));
      if (i >= 0) pointers.push({ index: i, label: 'i', colorRole: 'primary' });
      emit(line, explanation, { sequence: array(values, pointers, p => {
        if (p === i) return 'active';
        if (predecessors.includes(p)) return 'compare';
        return values[p] === '·' ? 'muted' : 'found';
      }) }, { variables: variables({ 方向: forward ? '从左向右' : '从右向左', i: i < 0 ? '—' : i, 公式: formula }, '公式') });
    }
    step(1, '建立待填数列，每一格对应一个下标。');
    for (let offset = 0; offset < size; offset++) {
      const i = index(offset);
      if (offset < 2) {
        values[i] = offset === 0 ? first : second;
        step(2, `按递推方向把第 ${offset + 1} 个种子 ${values[i]} 填入下标 ${i}。`, i);
        continue;
      }
      const near = index(offset - 1);
      const far = index(offset - 2);
      values[i] = forward ? values[near] + values[far] : values[far] - values[near];
      const equation = forward ? `${values[near]} + ${values[far]}` : `${values[far]} − (${values[near]})`;
      step(3, `用两个已知项填出 F[${i}]，得到 ${values[i]}。`, i, [near, far], `${equation} = ${values[i]}`);
    }
    step(4, '每个下标都已得到数值，递推完成。');
  }

  function buildSimulationRecurrence(input, mode, emit) {
    (mode === 'simulation' ? buildSimulation : buildRecurrence)(input, emit);
  }
  buildSimulationRecurrence.pseudoCode = {
    simulation: ['初始化网格和起点', '读取指令并用方向数组求候选坐标', '越界或碰到障碍时保持原位', '否则更新坐标并记录轨迹', '返回终点'],
    recurrence: ['分配数列状态表', '按填表方向写入种子', '顺推 F[i] = F[i-1] + F[i-2]，逆推 F[i] = F[i+2] − F[i+1]', '返回数列']
  };

  register('simulation-recurrence', {
    coreIdea: '模拟把当前状态按规则推进，递推按依赖顺序从已知项求未知项；两者都需要明确初值和状态转移。',
    complexity: complexity('O(k)', 'O(k)', 'O(k)', 'O(1) / O(n)', '模拟的 k 是指令数，不计输入网格与轨迹；递推的 k 为项数，保留数列需要 O(n) 空间。'),
    presets: [
      { id: 'walls', label: '绕障碍网格', submode: 'simulation', input: { grid: [[0, 0, 1], [1, 0, 0], [0, 0, 0]], row: 0, col: 0, moves: 'RRDDLU' } },
      { id: 'single-cell', label: '单格 · 全部越界', submode: 'simulation', input: { grid: [[0]], row: 0, col: 0, moves: 'URDL' } },
      { id: 'no-moves', label: '空指令', submode: 'simulation', input: { grid: [[0, 0]], row: 0, col: 1, moves: '' } },
      { id: 'fibonacci', label: '斐波那契顺推', submode: 'recurrence', input: { length: 8, first: 0, second: 1, direction: 'forward' } },
      { id: 'reverse', label: '从右端逆推', submode: 'recurrence', input: { length: 7, first: 8, second: 5, direction: 'backward' } },
      { id: 'one-term', label: '只有一项', submode: 'recurrence', input: { length: 1, first: 7, second: 0, direction: 'forward' } }
    ],
    inputSpec: { mode: 'custom-and-preset', fields: [
      { key: 'grid', label: '网格（0 可走，1 障碍）', type: 'matrix', maxRows: 8, maxCols: 8,
        minVal: 0, maxVal: 1, submodes: ['simulation'], placeholder: '0 0 1; 1 0 0' },
      numberField('row', '起点行（从 0 起）', 0, 7, ['simulation']),
      numberField('col', '起点列（从 0 起）', 0, 7, ['simulation']),
      { key: 'moves', label: '方向指令', type: 'string', maxLen: 24, pattern: /^[URDLurdl]*$/,
        submodes: ['simulation'], placeholder: 'URDL', hint: 'U 上、R 右、D 下、L 左，最多 24 步' },
      numberField('length', '序列长度', 1, 20, ['recurrence']),
      numberField('first', '种子 1', -numberLimit, numberLimit, ['recurrence']),
      numberField('second', '种子 2', -numberLimit, numberLimit, ['recurrence']),
      { key: 'direction', label: '递推方向', type: 'select', submodes: ['recurrence'], choices: [
        { value: 'forward', label: '顺推（先填最左端）' }, { value: 'backward', label: '逆推（先填最右端）' }
      ] }
    ] },
    cpp: template(['<cassert>', '<string>', '<utility>', '<vector>'], ['访问网格前先判断候选坐标是否越界。'], `#include <cassert>
#include <string>
#include <utility>
#include <vector>

std::pair<int, int> walk(const std::vector<std::vector<int>>& grid, int r, int c,
                         const std::string& moves) {
    const std::string directions = "URDL";
    const int dr[] = {-1, 0, 1, 0}, dc[] = {0, 1, 0, -1};
    for (char move : moves) {
        auto d = directions.find(move);
        if (d == std::string::npos) continue;
        int nr = r + dr[d], nc = c + dc[d];
        // 坐标合法且可通行才改变位置。
        if (nr >= 0 && nr < static_cast<int>(grid.size()) && nc >= 0 &&
            nc < static_cast<int>(grid[nr].size()) && grid[nr][nc] == 0) {
            r = nr;
            c = nc;
        }
    }
    return {r, c};
}

std::vector<long long> fill(int n, long long first, long long second, bool backward) {
    std::vector<long long> f(n);
    auto index = [=](int k) { return backward ? n - 1 - k : k; };
    if (n > 0) f[index(0)] = first;
    if (n > 1) f[index(1)] = second;
    for (int k = 2; k < n; ++k) {
        auto near = f[index(k - 1)], far = f[index(k - 2)];
        f[index(k)] = backward ? far - near : near + far;
    }
    return f;
}

int main() {
    assert(walk({{0, 0}, {1, 0}}, 0, 0, "RDL") == std::make_pair(1, 1));
    assert((fill(5, 0, 1, false) == std::vector<long long>{0, 1, 1, 2, 3}));
    assert((fill(5, 3, 2, true) == std::vector<long long>{0, 1, 1, 2, 3}));
    return 0;
}`),
    python: template(['内置 list、tuple 与 dict'], ['逆推时用远侧已知项减去近侧已知项。'], `def walk(grid: list[list[int]], row: int, col: int, moves: str) -> tuple[int, int]:
    delta = {"U": (-1, 0), "R": (0, 1), "D": (1, 0), "L": (0, -1)}
    for move in moves:
        dr, dc = delta[move]
        nr, nc = row + dr, col + dc
        # 先查边界，再访问格子。
        if 0 <= nr < len(grid) and 0 <= nc < len(grid[nr]) and grid[nr][nc] == 0:
            row, col = nr, nc
    return row, col

def fill(n: int, first: int, second: int, backward: bool = False) -> list[int]:
    values = [0] * n

    def index(k: int) -> int:
        return n - 1 - k if backward else k

    for k, seed in enumerate((first, second)[:n]):
        values[index(k)] = seed
    for k in range(2, n):
        near, far = values[index(k - 1)], values[index(k - 2)]
        values[index(k)] = far - near if backward else near + far
    return values

if __name__ == "__main__":
    assert walk([[0, 0], [1, 0]], 0, 0, "RDL") == (1, 1)
    assert fill(5, 0, 1) == [0, 1, 1, 2, 3]
    assert fill(5, 3, 2, True) == [0, 1, 1, 2, 3]`),
    scenarios: [
      scenario('机器人指令回放', '机器人', '方向数组统一四种移动的坐标变化', '按 URDL 指令复现仓库机器人的末位置。'),
      scenario('关卡规则验证', '游戏', '逐步快照可定位第一次非法状态转移', '检查角色撞墙时是否停在原格。'),
      scenario('由边界状态恢复数列', '数值计算', '递推式可通过移项还原缺失的早期项', '从两个末项逆推斐波那契式数列。')
    ],
    keyTakeaway: '模拟追踪状态怎样变化，递推先填依赖再填目标。',
    pitfalls: ['先判断边界再取网格单元，Python 的负下标会访问尾部。', '逆推前确认转移式可以由现有状态唯一求出未知项。']
  }, buildSimulationRecurrence, { grid: ['createMatrixTableView', '移动网格'], sequence: ['createArrayBarView', '递推状态表'] });
  function decimalDigits(raw, maxDigits, label) {
    const checked = CSLab.validator.parseBigInt(raw, { maxDigits, allowNegative: false });
    if (!checked.ok) throw new Error(`${label}：${checked.message}`);
    const text = checked.data.replace(/^\+/, '').replace(/^0+(?=\d)/, '');
    return Array.from(text, Number).reverse();
  }

  function normalize(digits) {
    while (digits.length > 1 && digits[digits.length - 1] === 0) digits.pop();
    return digits;
  }

  function magnitudeOrder(a, b) {
    if (a.length !== b.length) return a.length - b.length;
    for (let i = a.length - 1; i >= 0; i--) {
      if (a[i] !== b[i]) return a[i] - b[i];
    }
    return 0;
  }

  function buildBigInteger(input, mode, emit) {
    const a = decimalDigits(input.a, 24, '被运算数 A');
    const b = mode === 'divide' ? decimalDigits(input.divisor, 9, '除数') : decimalDigits(input.b, 24, '运算数 B');
    const width = Math.max(a.length, b.length);
    let output = [];
    let carry = 0;
    let borrow = 0;
    let remainder = 0;
    let negative = false;
    const divisor = mode === 'divide' ? integer(Number(b.slice().reverse().join('')), 1, divisorLimit, '除数') : null;
    const symbols = { add: '+', subtract: '−', multiply: '×', divide: '÷' };
    const mark = index => [{ index, label: `位 ${index}`, colorRole: 'primary' }];
    function digitView(digits, length, active) {
      const padded = Array.from({ length }, (_, i) => digits[i] ?? '·');
      return array(padded, mark(active), i => i === active ? 'active' : digits[i] == null ? 'muted' : 'default');
    }
    function step(line, explanation, i = -1, j = -1, k = -1, result = '—') {
      const state = { 运算: symbols[mode], 结果: result };
      if (mode === 'add' || mode === 'multiply') state.进位 = carry;
      if (mode === 'subtract') Object.assign(state, { 借位: borrow, 结果符号: negative ? '负' : '非负' });
      if (mode === 'divide') Object.assign(state, { 除数: divisor, 余数: remainder });
      emit(line, explanation, {
        a: digitView(a, width, i), b: digitView(b, width, j),
        output: digitView(output, Math.max(width, output.length), k)
      }, { variables: variables(state, { add: '进位', subtract: '借位', multiply: '进位', divide: '余数' }[mode]) });
    }
    step(1, '按个位在前的顺序保存两组数位，相同下标表示相同位权。');

    if (mode === 'add') {
      for (let i = 0; i < width || carry; i++) {
        const sum = (a[i] ?? 0) + (b[i] ?? 0) + carry;
        output.push(sum % 10);
        carry = Math.floor(sum / 10);
        step(2, `第 ${i} 位含低位进位共 ${sum}，写下 ${output[i]} 并向高位进 ${carry}。`, i, i, i);
      }
    } else if (mode === 'subtract') {
      negative = magnitudeOrder(a, b) < 0;
      const [larger, smaller] = negative ? [b, a] : [a, b];
      step(2, negative ? 'B 的绝对值较大，逐位计算 B − A 并记录负号。' : 'A 的绝对值至少与 B 相同，按 A − B 的顺序逐位相减。');
      for (let i = 0; i < width; i++) {
        const difference = (larger[i] ?? 0) - (smaller[i] ?? 0) - borrow;
        borrow = difference < 0 ? 1 : 0;
        output.push(difference + 10 * borrow);
        step(3, `第 ${i} 位扣除原借位后为 ${difference}，写下 ${output[i]} 并向高位借 ${borrow}。`, i, i, i);
      }
    } else if (mode === 'multiply') {
      output = Array(a.length + b.length).fill(0);
      for (let i = 0; i < a.length; i++) {
        for (let j = 0; j < b.length; j++) {
          const product = a[i] * b[j];
          output[i + j] += product;
          step(2, `A[${i}] × B[${j}] 得到 ${product}，使第 ${i + j} 列的累积值变为 ${output[i + j]}。`, i, j, i + j);
        }
      }
      for (let k = 0; k < output.length; k++) {
        const sum = output[k] + carry;
        output[k] = sum % 10;
        carry = Math.floor(sum / 10);
        step(3, `把第 ${k} 列的 ${sum} 拆为数位 ${output[k]} 和向高位传递的进位 ${carry}。`, -1, -1, k);
      }
    } else {
      output = Array(a.length).fill(null);
      for (let i = a.length - 1; i >= 0; i--) {
        const partial = remainder * 10 + a[i];
        output[i] = Math.floor(partial / divisor);
        remainder = partial % divisor;
        step(2, `将上一轮余数乘十并带下 ${a[i]} 得到 ${partial}，本位商为 ${output[i]}，余数为 ${remainder}。`, i, -1, i);
      }
    }
    normalize(output);
    const result = (negative ? '−' : '') + output.slice().reverse().join('');
    const explanation = mode === 'divide' ? `去掉商的前导零，得到商 ${result} 和余数 ${remainder}。` :
      `按最高位在前读出结果 ${result}，并省去前导零。`;
    step(buildBigInteger.pseudoCode[mode].length, explanation, -1, -1, -1, result);
  }
  buildBigInteger.pseudoCode = {
    add: ['按低位在前读取 A、B', '逐位相加，写下个位并传递进位', '返回规范化结果'],
    subtract: ['按低位在前读取 A、B', '比较绝对值，确定符号和相减顺序', '低位到高位相减，必要时向下一位借 1', '返回带符号的结果'],
    multiply: ['按低位在前读取 A、B', '累加 A[i] × B[j] 到第 i+j 列', '从低位向高位逐列统一处理进位', '去除高位零并返回结果'],
    divide: ['按低位在前读取 A，准备正整数除数', '从高位向低位，按余数 × 10 + 当前位求本位商和余数', '去除商的高位零并返回商、余数']
  };

  function arithmeticPresets(mode, examples) {
    return examples.map(([id, label, a, b]) => ({ id, label, submode: mode,
      input: mode === 'divide' ? { a, divisor: b } : { a, b } }));
  }

  register('big-integer', {
    coreIdea: '把十进制整数拆为数位数组，让下标对应位权；加减乘从低位传递进借位，长除法从高位传递余数。',
    complexity: complexity('O(n)', 'O(n) / O(nm)', 'O(nm)', 'O(n+m)', 'n、m 分别为两个操作数的位数；加减为 O(max(n,m))，高精除低精为 O(n)。'),
    presets: [
      ...arithmeticPresets('add', [['carry', '连续进位', '9999', '1'], ['add-zero', '两个零', '0', '0'],
        ['add-limit', '24 位与个位对齐', '999999999999999999999999', '9']]),
      ...arithmeticPresets('subtract', [['borrow', '连续借位', '10000', '1'], ['equal', '相减为零', '123', '123'],
        ['negative', '结果为负', '8', '120']]),
      ...arithmeticPresets('multiply', [['product', '多列累积与进位', '907', '99'], ['multiply-zero', '乘零', '803', '0'],
        ['multiply-one', '乘一', '123456789012345678901234', '1']]),
      ...arithmeticPresets('divide', [['remainder', '有余数的长除法', '1205', '12'], ['short', '被除数小于除数', '3', '17'],
        ['divide-zero', '零被除', '0', '7']])
    ],
    inputSpec: { mode: 'custom-and-preset', fields: [
      { key: 'a', label: '被运算数 A', type: 'bigint', maxDigits: 24, allowNegative: false, placeholder: '999999999999999999999999' },
      { key: 'b', label: '运算数 B', type: 'bigint', maxDigits: 24, allowNegative: false, submodes: ['add', 'subtract', 'multiply'], placeholder: '1' },
      { key: 'divisor', label: '正整数除数', type: 'bigint', maxDigits: 9, allowNegative: false, submodes: ['divide'],
        placeholder: '12', hint: '除数范围为 1 至 999999999' }
    ] },
    cpp: template(['<algorithm>', '<cassert>', '<string>', '<utility>', '<vector>'], ['除数限制为 1 至 999999999，余数乘十使用 long long。'], `#include <algorithm>
#include <cassert>
#include <string>
#include <utility>
#include <vector>

using Digits = std::vector<int>;  // 保持至少一位，低位在前

void trim(Digits& a) {
    while (a.size() > 1 && a.back() == 0) a.pop_back();
}

int digit(const Digits& a, std::size_t i) { return i < a.size() ? a[i] : 0; }

Digits add(const Digits& a, const Digits& b) {
    Digits out;
    int carry = 0;
    for (std::size_t i = 0; i < std::max(a.size(), b.size()) || carry; ++i) {
        int x = digit(a, i) + digit(b, i) + carry;
        out.push_back(x % 10);
        carry = x / 10;
    }
    return out;
}

std::pair<bool, Digits> subtract(const Digits& a, const Digits& b) {
    bool negative = a.size() == b.size() ?
        std::lexicographical_compare(a.rbegin(), a.rend(), b.rbegin(), b.rend()) : a.size() < b.size();
    const auto& large = negative ? b : a;
    const auto& small = negative ? a : b;
    Digits out;
    int borrow = 0;
    for (std::size_t i = 0; i < large.size(); ++i) {
        int x = large[i] - digit(small, i) - borrow;
        borrow = x < 0;
        out.push_back(x + 10 * borrow);
    }
    trim(out);
    return {negative, out};
}

Digits multiply(const Digits& a, const Digits& b) {
    Digits out(a.size() + b.size(), 0);
    for (std::size_t i = 0; i < a.size(); ++i)
        for (std::size_t j = 0; j < b.size(); ++j) out[i + j] += a[i] * b[j];
    for (std::size_t i = 0; i + 1 < out.size(); ++i) {
        out[i + 1] += out[i] / 10;  // 统一进位
        out[i] %= 10;
    }
    trim(out);
    return out;
}

std::pair<Digits, int> divide(const Digits& a, int divisor) {
    assert(divisor > 0);
    Digits out(a.size());
    long long rem = 0;
    for (std::size_t i = a.size(); i > 0; --i) {
        rem = rem * 10 + a[i - 1];
        out[i - 1] = rem / divisor;
        rem %= divisor;
    }
    trim(out);
    return {out, static_cast<int>(rem)};
}

int main() {
    assert((add({9, 9}, {1}) == Digits{0, 0, 1} && subtract({1}, {0, 0, 1}) == std::make_pair(true, Digits{9, 9})));
    assert((multiply({9, 9}, {9}) == Digits{1, 9, 8}));
    assert(divide({5, 0, 2, 1}, 12) == std::make_pair(Digits({0, 0, 1}), 5));
    return 0;
}`),
    python: template(['内置 list、tuple 与 divmod'], ['这里保留数位数组，便于对照进位、借位与长除法。'], `def trim(a: list[int]) -> list[int]:
    while len(a) > 1 and a[-1] == 0:
        a.pop()
    return a

def digit(a: list[int], i: int) -> int:
    return a[i] if i < len(a) else 0

def add(a: list[int], b: list[int]) -> list[int]:
    out, carry = [], 0
    for i in range(max(len(a), len(b))):
        carry, d = divmod(digit(a, i) + digit(b, i) + carry, 10)
        out.append(d)
    if carry:
        out.append(carry)
    return out

def subtract(a: list[int], b: list[int]) -> tuple[bool, list[int]]:
    negative = (len(a), a[::-1]) < (len(b), b[::-1])  # 从高位比较绝对值
    large, small = (b, a) if negative else (a, b)
    out, borrow = [], 0
    for i, d in enumerate(large):
        x = d - digit(small, i) - borrow
        borrow = int(x < 0)
        out.append(x + 10 * borrow)
    return negative, trim(out)

def multiply(a: list[int], b: list[int]) -> list[int]:
    out = [0] * (len(a) + len(b))
    for i, x in enumerate(a):
        for j, y in enumerate(b):
            out[i + j] += x * y
    for i in range(len(out) - 1):
        carry, out[i] = divmod(out[i], 10)
        out[i + 1] += carry
    return trim(out)

def divide(a: list[int], divisor: int) -> tuple[list[int], int]:
    if divisor <= 0:
        raise ValueError("除数必须为正")
    out, rem = [0] * len(a), 0
    for i in range(len(a) - 1, -1, -1):
        out[i], rem = divmod(rem * 10 + a[i], divisor)
    return trim(out), rem

if __name__ == "__main__":
    assert add([9, 9], [1]) == [0, 0, 1] and subtract([1], [0, 0, 1]) == (True, [9, 9])
    assert multiply([9, 9], [9]) == [1, 9, 8]
    assert divide([5, 0, 2, 1], 12) == ([0, 0, 1], 5)`),
    scenarios: [
      scenario('超长十进制累加', '数值计算', '数位数组可以保留整数的每一位', '对超过 64 位范围的积分汇总值补加一笔记录。'),
      scenario('组合计数', '竞赛', '逐列乘法可以计算超过机器字长的结果', '累计阶乘时将当前大整数乘上下一项。'),
      scenario('大整数分批', '数据处理', '长除法可以同时求完整批次和剩余数量', '把超长记录计数按固定批大小分组。')
    ],
    keyTakeaway: '低位下标对齐负责进借位，高到低的长除法逐位传递余数。',
    pitfalls: ['录入与导出时要区分书写顺序和低位在前的存储顺序。', '减法先判断绝对值大小，除法先验证除数为正。']
  }, buildBigInteger, {
    a: ['createArrayBarView', 'A · 个位在左'], b: ['createArrayBarView', 'B / 除数 · 个位在左'],
    output: ['createArrayBarView', '结果 / 累加列 · 个位在左']
  });

  function buildRecursion(input, mode, emit) {
    const divide = mode === 'divide-conquer';
    const values = divide ? input.values.slice(0, integer(input.length, 0, input.values.length, '参与项数')) : [];
    const n = divide ? values.length : integer(input.n, 0, 7, '阶乘参数');
    const stack = [];
    let root;
    function step(line, explanation, node, result = '—') {
      function snapshot(item) {
        return {
          id: item.id, label: item.label, subLabel: item.result === undefined ? '' : `返回 ${item.result}`,
          colorRole: item === node && stack.includes(item) ? 'active' : item.result === undefined ? 'default' : 'highlight',
          children: item.children.map(snapshot)
        };
      }
      const stage = { tree: root ? snapshot(root) : null };
      if (divide) {
        const ranges = node && node.left <= node.right ? [{ start: node.left, end: node.right, label: '当前区间', role: 'partition' }] : [];
        if (node && node.mid !== undefined) {
          ranges.push({ start: node.left, end: node.mid, label: '左子区间', role: 'window' },
            { start: node.mid + 1, end: node.right, label: '右子区间', role: 'window' });
        }
        const pointers = node?.mid === undefined ? [] : [{ index: node.mid, label: 'mid', colorRole: 'accent' }];
        stage.sequence = array(values, pointers, i => node && i >= node.left && i <= node.right ? 'active' : 'default', ranges);
      }
      emit(line, explanation, stage, {
        variables: variables({ 深度: stack.length, 参数: n, 返回值: result }, '返回值'),
        stack: stack.map(item => item.result === undefined ? item.label : `${item.label} → ${item.result}`)
      });
    }
    function enter(label, bounds = {}) {
      const parent = stack[stack.length - 1];
      const node = { id: parent ? `${parent.id}.${parent.children.length}` : 'root', label, children: [], ...bounds };
      if (parent) parent.children.push(node);
      else root = node;
      stack.push(node);
      step(2, `调用 ${label} 并把新栈帧压入栈顶。`, node);
      return node;
    }
    function leave(node, line, explanation, value) {
      node.result = value;
      step(line, explanation, node, value);
      stack.pop();
      step(buildRecursion.pseudoCode[mode].length - 1,
        `${node.label} 返回 ${value} 并弹出栈帧。`, stack[stack.length - 1], value);
      return value;
    }
    function factorial(value) {
      const node = enter(`${value}!`);
      if (value <= 1) return leave(node, 3, `${value}! 命中基例，返回 1。`, 1);
      step(4, `计算 ${value}! 之前需要先求出 ${value - 1}!。`, node);
      const child = factorial(value - 1);
      return leave(node, 5, `用 ${value} 乘子调用返回的 ${child}，得到 ${value * child}。`, value * child);
    }
    function sum(left, right) {
      const node = enter(`[${left},${right}]`, { left, right });
      if (left >= right) {
        const value = left === right ? values[left] : 0;
        return leave(node, 3, `区间 ${node.label} 命中基例，直接返回 ${value}。`, value);
      }
      node.mid = Math.floor((left + right) / 2);
      step(4, `以 ${node.mid} 为分界，将 ${node.label} 拆成左右两个子区间。`, node);
      const a = sum(left, node.mid);
      const b = sum(node.mid + 1, right);
      return leave(node, 5, `合并左右子区间的和 ${a} 与 ${b}，得到 ${a + b}。`, a + b);
    }
    step(1, '准备输入，调用栈为空。');
    const result = divide ? sum(0, values.length - 1) : factorial(n);
    step(7, `根调用完成，最终结果为 ${result}。`, null, result);
  }
  buildRecursion.pseudoCode = {
    recursion: ['准备 n 和空调用栈', '进入 factorial(n)，压入栈帧', '若 n ≤ 1，基例返回 1',
      '递归求 factorial(n−1)', '乘以 n 得到当前结果', '返回结果并弹栈', '显示根调用结果'],
    'divide-conquer': ['准备数组与空调用栈', '进入 sum(l,r)，压入栈帧', '空区间返回 0，单元素返回该元素',
      '按 mid 拆成左右子区间并求和', '相加两个子区间的结果', '返回区间和并弹栈', '显示根调用结果']
  };

  register('recursion-divide-conquer', {
    coreIdea: '递归用较小的同类问题推进到基例，分治把问题分成独立的子区间，再在返回时合并结果。',
    complexity: complexity('O(1)', 'O(n)', 'O(n)', 'O(n) / O(log n)', '阶乘栈深 O(n)，二分区间求和栈深 O(log n)，两者都按深度优先展开。'),
    presets: [
      { id: 'factorial', label: '阶乘展开', submode: 'recursion', input: { n: 5 } },
      { id: 'zero-factorial', label: '零阶乘基例', submode: 'recursion', input: { n: 0 } },
      { id: 'deep-factorial', label: '七层调用', submode: 'recursion', input: { n: 7 } },
      { id: 'halves', label: '八项二分求和', submode: 'divide-conquer', input: { values: [6, 2, 3, -1, 8, 0, 4, 1], length: 8 } },
      { id: 'single', label: '单项区间', submode: 'divide-conquer', input: { values: [9], length: 1 } },
      { id: 'empty-sum', label: '空区间', submode: 'divide-conquer', input: { values: [3, 5, 7, 9], length: 0 } }
    ],
    inputSpec: { mode: 'preset-with-params', fields: [
      numberField('n', '阶乘参数 n', 0, 7, ['recursion']),
      numberField('length', '使用预设的前几项', 0, 8, ['divide-conquer'])
    ] },
    cpp: template(['<cassert>', '<vector>'], ['在递归调用前判断空区间或单元素基例。'], `#include <cassert>
#include <vector>

int factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}

int sum(const std::vector<int>& values, int left, int right) {
    if (left > right) return 0;
    if (left == right) return values[left];
    int mid = left + (right - left) / 2;
    int a = sum(values, left, mid);
    int b = sum(values, mid + 1, right);
    return a + b;  // 回溯时合并
}

int main() {
    assert(factorial(0) == 1 && factorial(5) == 120);
    assert(sum({2, 4, -1}, 0, 2) == 5);
    assert(sum({}, 0, -1) == 0);
    return 0;
}`),
    python: template(['内置 list 与函数调用栈'], ['调用结束后局部状态随栈帧退出。'], `def factorial(n: int) -> int:
    if n <= 1:
        return 1
    return n * factorial(n - 1)

def interval_sum(values: list[int], left: int, right: int) -> int:
    if left > right:
        return 0
    if left == right:
        return values[left]
    mid = left + (right - left) // 2
    a = interval_sum(values, left, mid)
    b = interval_sum(values, mid + 1, right)
    return a + b  # 回溯时合并

if __name__ == "__main__":
    assert factorial(0) == 1 and factorial(5) == 120
    assert interval_sum([2, 4, -1], 0, 2) == 5
    assert interval_sum([], 0, -1) == 0`),
    scenarios: [
      scenario('目录容量统计', '文件系统', '每层可以累加文件大小并合并子目录的结果', '递归统计项目目录及其子目录的占用空间。'),
      scenario('表达式求值', '编译原理', '先求子表达式的值，再应用父节点运算', '计算表达式树中括号嵌套的四则运算。'),
      scenario('划分批次归约', '并行计算', '左右区间可以独立计算，再合并局部统计', '把一批测量值拆半求和并汇总。')
    ],
    keyTakeaway: '每次调用都要缩小问题，子调用返回后才合并结果。',
    pitfalls: ['空区间必须在访问数组之前单独处理。', '闭区间的左右子区间应为 [l, mid] 与 [mid+1, r]，否则可能反复递归到同一段。']
  }, buildRecursion, { tree: ['createTreeSvgView', '调用树'], sequence: ['createArrayBarView', '分治区间'] });
})(window);

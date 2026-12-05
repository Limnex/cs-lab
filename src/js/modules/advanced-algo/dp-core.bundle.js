(function (global) {
  'use strict';

  const CSLab = global.CSLab;
  if (!CSLab) return;

  const maxSteps = 2000;
  const stepLimit = Symbol('stepLimit');
  const blank = '—';
  const unreachable = '−∞';
  const maxCapacity = 15;
  const maxItems = 8;
  const maxMemoN = 5;
  const maxLisLength = 20;
  const maxLcsLength = 12;
  const maxTriangleRows = 8;

  function register(id, detail, builders, views) {
    const entry = CSLab.getTopicIndexEntry(id);
    CSLab.registerTopic({ ...entry, ...detail });
    CSLab.registerAlgoVisualizer(id, {
      buildFrames(input, options = {}) {
        const submode = options.submode ?? entry.submodes[0].key;
        const { run, pseudoCode } = builders[submode];
        const limit = Number.isSafeInteger(options.maxSteps) ? Math.max(0, Math.min(maxSteps, options.maxSteps)) : maxSteps;
        const frames = [];
        const tape = { topicId: id, submode, pseudoCode: pseudoCode.slice(), frames, truncated: false };
        function emit(line, explanation, stageState, auxState = {}, tone = 'info') {
          // 第 0 帧仅展示初始状态，步数上限从第 1 步开始计数。
          if (frames.length > limit) throw stepLimit;
          frames.push({ stepIndex: frames.length, activePseudoLines: [line], explanation, stageState, auxState, tone });
        }
        try {
          run(input, emit);
        } catch (error) {
          if (error !== stepLimit) throw error;
          tape.truncated = true;
        }
        return tape;
      },
      createStage(host, ctx) {
        const formula = document.createElement('p');
        formula.className = 'viz-explanation';
        host.appendChild(formula);
        const stages = Object.entries(views).map(([key, [primitive, label]]) => {
          const section = document.createElement('section');
          const heading = document.createElement('h4');
          heading.textContent = label;
          section.appendChild(heading);
          host.appendChild(section);
          return { key, section, view: ctx.primitives[primitive](section, { label }) };
        });
        return {
          render(snapshot) {
            formula.hidden = !snapshot.formula;
            formula.textContent = snapshot.formula || '';
            stages.forEach(({ key, section, view }) => {
              section.hidden = snapshot[key] == null;
              if (!section.hidden) view.render(snapshot[key]);
            });
          },
          destroy() {
            stages.forEach(({ section, view }) => {
              view.destroy();
              section.remove();
            });
            formula.remove();
          }
        };
      }
    });
  }

  function indices(length) {
    return Array.from({ length }, (_, i) => i);
  }

  function display(value) {
    if (value === undefined) return blank;
    if (value === null) return unreachable;
    if (typeof value === 'bigint') return Number.isSafeInteger(Number(value)) ? Number(value) : String(value);
    return value;
  }

  function matrix(rows, rowHeaders, colHeaders, activeCell, sourceCells = []) {
    return {
      rowHeaders, colHeaders, activeCell, sourceCells,
      cells: rows.map(row => row.map(value => ({
        text: display(value), state: value === null ? 'unreachable' : 'default'
      })))
    };
  }

  function variables(values, current) {
    return Object.entries(values).map(([name, value]) => ({ name, value: String(value), highlight: name === current }));
  }

  function integer(value, min, max, label) {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new Error(`${label}须为 ${min} 至 ${max} 的整数。`);
    }
    return value;
  }

  function preset(submode, id, label, input) {
    return { id, label, submode, input };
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
    return { noStdlibNotice: '标准库未直接封装本专题的动态规划算法。', underlyingHeaders, tips, templateCode };
  }

  function buildMemo({ n, problem }, emit) {
    integer(n, 0, maxMemoN, '目标下标');
    const climbing = problem === 'stairs';
    const name = climbing ? 'W' : 'F';
    const base = climbing ? [1, 1] : [0, 1];
    const cache = Array(n + 1).fill(undefined);
    const columns = indices(n + 1);
    const seen = new Set();
    const stack = [];
    const calls = { naive: 0, memo: 0, hits: 0 };
    let naiveRoot;
    let memoRoot;

    function step(line, explanation, active, formula, activeCell, sources, tone) {
      function snapshot(node) {
        return {
          id: node.id,
          label: `${name}(${node.n})`,
          subLabel: [node.badge, node.value === undefined ? '' : `返回 ${node.value}`].filter(Boolean).join(' · '),
          colorRole: node === active ? 'active' : node.badge ? 'highlight' : 'default',
          children: node.children.map(snapshot)
        };
      }
      emit(line, explanation, {
        naiveTree: naiveRoot && snapshot(naiveRoot),
        memoTree: memoRoot && snapshot(memoRoot),
        table: matrix([cache], ['缓存'], columns, activeCell, sources), formula
      }, {
        stack: stack.map(node => `${name}(${node.n})`),
        variables: variables({ 朴素调用: calls.naive, 记忆化调用: calls.memo, 缓存命中: calls.hits })
      }, tone);
    }

    function visit(k, memoized, parent) {
      const node = { id: parent ? `${parent.id}.${parent.children.length}` : 'root', n: k, children: [] };
      if (parent) parent.children.push(node);
      else if (memoized) memoRoot = node;
      else naiveRoot = node;
      stack.push(node);
      const label = `${name}(${k})`;
      if (memoized) {
        calls.memo += 1;
        if (cache[k] !== undefined) {
          calls.hits += 1;
          node.badge = '缓存命中';
          node.value = cache[k];
          step(5, `${label} 命中缓存，直接返回并剪去子调用。`, node, `${label} = 缓存[${k}] = ${node.value}`,
            undefined, [[0, k]], 'success');
          stack.pop();
          return node.value;
        }
        step(4, `进入 ${label} 并检查对应缓存。`, node, `缓存[${k}] 尚未计算`);
      } else {
        calls.naive += 1;
        if (seen.has(k)) node.badge = '重复计算';
        seen.add(k);
        step(2, node.badge ? `朴素递归再次计算 ${label}。` : `朴素递归进入 ${label}。`, node);
      }

      const left = k > 1 ? visit(k - 1, memoized, node) : undefined;
      const right = k > 1 ? visit(k - 2, memoized, node) : undefined;
      node.value = k <= 1 ? base[k] : left + right;
      const formula = k <= 1 ? `${label} = ${node.value}（基例）` :
        `${label} = ${name}(${k - 1}) + ${name}(${k - 2}) = ${left} + ${right} = ${node.value}`;
      if (memoized) cache[k] = node.value;
      step(memoized ? 6 : 3, memoized ? `将 ${label} 的结果 ${node.value} 写入缓存。` :
        `朴素调用 ${label} 返回 ${node.value}。`, node, formula, memoized ? [0, k] : undefined,
        memoized && k > 1 ? [[0, k - 1], [0, k - 2]] : []);
      stack.pop();
      return node.value;
    }

    step(1, `准备求 ${name}(${n})，调用栈和缓存均为空。`);
    const naive = visit(n, false);
    const result = visit(n, true);
    step(7, calls.hits ? `两种算法均得到 ${result}，记忆化共剪枝 ${calls.hits} 次。` :
      `两种算法均得到 ${result}，本次没有重复子问题可剪枝。`,
      undefined, `朴素结果 ${naive} = 记忆化结果 ${result}`, [0, n], [], 'success');
  }

  function buildBottomUp({ problem, n, grid }, emit) {
    if (problem === 'obstacle') {
      buildObstaclePath(grid, emit);
      return;
    }
    integer(n, 0, 12, '目标下标');
    const climbing = problem === 'stairs';
    const name = climbing ? 'W' : 'F';
    const base = climbing ? [1, 1] : [0, 1];
    const dp = Array(n + 1).fill(undefined);
    const columns = indices(n + 1);
    function step(line, explanation, index, sources, formula, tone) {
      emit(line, explanation, {
        table: matrix([dp], [name], columns, index === undefined ? undefined : [0, index], sources), formula
      }, {}, tone);
    }
    step(1, `准备从下标 0 起递推到 ${n}。`);
    for (let i = 0; i <= n; i += 1) {
      if (i <= 1) {
        dp[i] = base[i];
        step(2, `将基例 ${name}(${i}) 初始化为 ${dp[i]}。`, i, [], `${name}(${i}) = ${dp[i]}`);
      } else {
        dp[i] = dp[i - 1] + dp[i - 2];
        step(3, `读取前两格并更新下标 ${i} 的状态。`, i, [[0, i - 1], [0, i - 2]],
          `${name}(${i}) = ${dp[i - 1]} + ${dp[i - 2]} = ${dp[i]}`);
      }
    }
    step(7, `递推到目标下标 ${n}，结果为 ${dp[n]}。`, n, [], `${name}(${n}) = ${dp[n]}`, 'success');
  }

  function buildObstaclePath(grid, emit) {
    const rows = indices(grid.length);
    const cols = indices(grid[0].length);
    const dp = rows.map(() => cols.map(() => undefined));
    function step(line, explanation, activeCell, sources, formula, tone) {
      emit(line, explanation, {
        grid: {
          ...matrix(grid, rows, cols, activeCell, sources),
          cells: grid.map(row => row.map(value => value === null ? { text: '障碍', state: 'unreachable' } : { text: value }))
        },
        table: {
          ...matrix(dp, rows, cols, activeCell, sources),
          cells: dp.map(row => row.map(value => value === null ? { text: '∞', state: 'unreachable' } : { text: value ?? blank }))
        }, formula
      }, {}, tone);
    }
    step(1, '准备从左上角出发，只允许向右或向下移动。');
    for (const r of rows) {
      for (const c of cols) {
        const active = [r, c];
        if (grid[r][c] === null) {
          dp[r][c] = null;
          step(4, `格 (${r}, ${c}) 是障碍，标记为不可达。`, active, [], `dp[${r}][${c}] = ∞`);
          continue;
        }
        if (r === 0 && c === 0) {
          dp[r][c] = grid[r][c];
          step(5, `将起点代价 ${dp[r][c]} 写入第一格。`, active, [], `dp[0][0] = ${dp[r][c]}`);
          continue;
        }
        const sources = [];
        if (r > 0) sources.push([r - 1, c]);
        if (c > 0) sources.push([r, c - 1]);
        const predecessors = sources.map(([sr, sc]) => dp[sr][sc] ?? Infinity);
        const best = Math.min(...predecessors);
        dp[r][c] = best === Infinity ? null : best + grid[r][c];
        step(6, `根据上方或左方的最小代价更新格 (${r}, ${c})。`, active, sources,
          `dp[${r}][${c}] = min(${predecessors.map(value => value === Infinity ? '∞' : value).join(', ')}) + ${grid[r][c]} = ${dp[r][c] ?? '∞'}`);
      }
    }
    const target = [rows.length - 1, cols.length - 1];
    const result = dp[target[0]][target[1]];
    step(7, result === null ? '终点无法从起点到达。' : `到达终点的最小代价为 ${result}。`, target, [],
      `终点代价 = ${result ?? '∞'}`, result === null ? 'warn' : 'success');
  }

  function buildLis({ values }, emit) {
    if (!Array.isArray(values) || values.length > maxLisLength || !values.every(Number.isFinite)) {
      throw new Error(`序列须包含至多 ${maxLisLength} 个有效数字。`);
    }
    const columns = indices(values.length);
    const dp = columns.map(() => undefined);
    function step(line, explanation, i, j, useSource, formula, tone) {
      emit(line, explanation, {
        sequence: { items: values.map((value, index) => ({
          value, state: index === i ? 'active' : index === j ? 'compare' : 'default'
        })) },
        table: matrix([dp], ['dp'], columns, i === undefined ? undefined : [0, i], useSource ? [[0, j]] : []), formula
      }, {}, tone);
    }
    step(1, '准备依次求出以每个位置结尾的最长严格上升子序列长度。');
    for (const i of columns) {
      dp[i] = 1;
      step(2, `位置 ${i} 的元素可以单独构成一个子序列。`, i, undefined, false, `dp[${i}] = 1`);
      for (let j = 0; j < i; j += 1) {
        if (values[j] >= values[i]) {
          step(3, `位置 ${j} 的值未严格小于位置 ${i} 的值，跳过这次转移。`, i, j, false,
            `a[${j}] = ${values[j]} ≥ a[${i}] = ${values[i]}`);
          continue;
        }
        const before = dp[i];
        dp[i] = Math.max(before, dp[j] + 1);
        step(4, `尝试把位置 ${i} 的元素接在位置 ${j} 结尾的子序列后。`, i, j, true,
          `dp[${i}] = max(${before}, dp[${j}] + 1) = max(${before}, ${dp[j]} + 1) = ${dp[i]}`);
      }
    }
    const result = Math.max(0, ...dp);
    const bestIndex = dp.indexOf(result);
    step(5, `最长严格上升子序列的长度为 ${result}。`, bestIndex < 0 ? undefined : bestIndex, undefined, false,
      `LIS 长度 = ${result}`, 'success');
  }

  function buildLcs({ left, right }, emit) {
    if (typeof left !== 'string' || typeof right !== 'string') throw new Error('请输入两个字符串。');
    const a = Array.from(left);
    const b = Array.from(right);
    if (a.length > maxLcsLength || b.length > maxLcsLength) {
      throw new Error(`每个字符串最多包含 ${maxLcsLength} 个字符。`);
    }
    const rowHeaders = ['∅', ...a];
    const colHeaders = ['∅', ...b];
    const dp = rowHeaders.map(() => colHeaders.map(() => undefined));
    function step(line, explanation, active, sources, formula, tone) {
      emit(line, explanation, { table: matrix(dp, rowHeaders, colHeaders, active, sources), formula }, {}, tone);
    }
    step(1, '准备以两个字符串的前缀长度作为状态坐标。');
    dp[0].fill(0);
    dp.forEach(row => { row[0] = 0; });
    step(2, '空串与任意前缀的最长公共子序列长度为 0。', [0, 0], [], 'dp[0][j] = dp[i][0] = 0');
    for (let i = 1; i <= a.length; i += 1) {
      for (let j = 1; j <= b.length; j += 1) {
        if (a[i - 1] === b[j - 1]) {
          const prior = dp[i - 1][j - 1];
          dp[i][j] = prior + 1;
          step(3, '两个前缀的末字符相同，将它接到左上格对应的公共子序列后。', [i, j], [[i - 1, j - 1]],
            `dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${prior} + 1 = ${dp[i][j]}`);
        } else {
          const up = dp[i - 1][j];
          const previous = dp[i][j - 1];
          dp[i][j] = Math.max(up, previous);
          step(4, '两个前缀的末字符不同，取舍弃任一末字符后的较优长度。', [i, j], [[i - 1, j], [i, j - 1]],
            `dp[${i}][${j}] = max(${up}（上）, ${previous}（左）) = ${dp[i][j]}`);
        }
      }
    }
    const result = dp[a.length][b.length];
    step(5, `两个完整字符串的最长公共子序列长度为 ${result}。`, [a.length, b.length], [], `LCS 长度 = ${result}`, 'success');
  }

  function parseTriangle(value) {
    let rows = value;
    if (typeof rows === 'string') {
      try {
        rows = JSON.parse(rows);
      } catch (error) {
        throw new Error('请输入数字三角形的 JSON 数组，例如 [[2],[3,4]]。');
      }
    }
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > maxTriangleRows) {
      throw new Error(`数字三角形须包含 1 至 ${maxTriangleRows} 行。`);
    }
    rows.forEach((row, i) => {
      if (!Array.isArray(row) || row.length !== i + 1 || !row.every(Number.isFinite)) {
        throw new Error(`数字三角形第 ${i + 1} 行须包含 ${i + 1} 个有效数字。`);
      }
    });
    return rows;
  }

  function buildTriangle({ triangle }, emit) {
    const values = parseTriangle(triangle);
    const rows = indices(values.length);
    const dp = rows.map(() => rows.map(() => undefined));
    function step(line, explanation, active, sources, formula, tone) {
      emit(line, explanation, {
        grid: matrix(values, rows, rows, active, sources),
        table: matrix(dp, rows, rows, active, sources), formula
      }, {}, tone);
    }
    step(1, '准备求从三角形顶部到底部的最小路径和。');
    const last = values.length - 1;
    for (let r = last; r >= 0; r -= 1) {
      for (let c = 0; c <= r; c += 1) {
        const value = values[r][c];
        if (r === last) {
          dp[r][c] = value;
          step(2, `底行格 (${r}, ${c}) 的最小路径和等于其自身。`, [r, c], [], `dp[${r}][${c}] = ${value}`);
        } else {
          const left = dp[r + 1][c];
          const right = dp[r + 1][c + 1];
          dp[r][c] = value + Math.min(left, right);
          if (!Number.isFinite(dp[r][c])) throw new Error('路径和超出数值范围，请缩小三角形元素的绝对值。');
          step(3, `将格 (${r}, ${c}) 的值加到较小的下一行路径和上。`, [r, c], [[r + 1, c], [r + 1, c + 1]],
            `dp[${r}][${c}] = ${value} + min(${left}, ${right}) = ${dp[r][c]}`);
        }
      }
    }
    step(4, `从顶部到底部的最小路径和为 ${dp[0][0]}。`, [0, 0], [], `dp[0][0] = ${dp[0][0]}`, 'success');
  }

  function rollingItems({ items }, emit, complete) {
    const capacity = integer(items.capacity, 0, maxCapacity, '容量');
    const { weights, values } = items;
    if (weights.length !== values.length || weights.length > maxItems) throw new Error(`物品数上限为 ${maxItems}。`);
    const phases = weights.map((weight, i) => {
      integer(weight, 1, Number.MAX_SAFE_INTEGER, '重量');
      const value = BigInt(integer(values[i], 0, Number.MAX_SAFE_INTEGER, '价值'));
      const label = `物品 ${i + 1}`;
      return { label, items: [{ weight, value, label }] };
    });
    buildRolling(capacity, phases, null, complete, emit);
  }

  function buildBounded({ capacity, stock }, emit) {
    integer(capacity, 0, maxCapacity, '容量');
    const phases = [];
    const splits = stock.map(([weight, value, count], i) => {
      const quantities = [];
      let remaining = count;
      for (let power = 1; remaining > 0; power *= 2) {
        const quantity = Math.min(power, remaining);
        remaining -= quantity;
        quantities.push(quantity);
        const label = `物品 ${i + 1} × ${quantity}`;
        phases.push({ label, items: [{ weight: weight * quantity, value: BigInt(value) * BigInt(quantity), label }] });
      }
      return { label: `物品 ${i + 1}`, count, quantities };
    });
    buildRolling(capacity, phases, splits, false, emit);
  }

  function buildGroup({ capacity, groups }, emit) {
    integer(capacity, 0, maxCapacity, '容量');
    const phases = groups.map((items, i) => ({
      label: `第 ${i + 1} 组`,
      items: items.map(([weight, value], j) => ({ weight, value: BigInt(value), label: `组内物品 ${j + 1}` }))
    }));
    buildRolling(capacity, phases, null, false, emit);
  }

  function buildRolling(capacity, phases, splits, complete, emit) {
    const columns = indices(capacity + 1);
    const order = complete ? columns : columns.slice().reverse();
    const dp = columns.map(() => 0n);
    let previous = dp.slice();
    const direction = complete ? `正序 0 → ${capacity}` : `逆序 ${capacity} → 0`;
    const phaseLine = splits === null ? 2 : 3;
    function step(line, explanation, formula, active, sources, phase, tone) {
      emit(line, explanation, {
        table: matrix([previous, dp], ['本轮开始', '滚动数组'], columns, active, sources), formula
      }, { variables: variables({ 总容量: capacity, 遍历方向: direction, 当前轮: phase ?? blank }, '当前轮') }, tone);
    }
    step(1, '空选择可行，将各容量下的最大价值初始化为 0。', 'dp[c] = 0');
    for (const { label, count, quantities } of splits || []) {
      step(2, `将 ${label} 的 ${count} 件库存拆成可以各取一次的包。`,
        quantities.length ? `${count} = ${quantities.join(' + ')} 件` : '库存为 0', undefined, [], label);
    }
    for (const phase of phases) {
      previous = dp.slice();
      const items = phase.items.map(({ label, weight, value }) => `${label}（重量 ${weight}，价值 ${value}）`);
      step(phaseLine, `开始处理${phase.label}，按容量${complete ? '从小到大' : '从大到小'}遍历。`,
        items.join('；'), undefined, [], phase.label);
      for (const c of order) {
        const active = [1, c];
        const skip = [0, c];
        if (phase.items.every(item => item.weight > c)) {
          step(phaseLine + 1, `容量 ${c} 装不下本轮的任何候选，保留本轮开始时的价值。`, `dp[${c}] = ${dp[c]}`,
            active, [skip], phase.label);
          continue;
        }
        for (const { weight, value, label } of phase.items) {
          if (weight > c) continue;
          const before = dp[c];
          const predecessor = dp[c - weight];
          const candidate = predecessor + value;
          if (candidate > before) dp[c] = candidate;
          step(phaseLine + 2, `容量 ${c} 比较加入${label}后的价值与当前最优值。`,
            `dp[${c}] = max(${before}, dp[${c - weight}] + ${value}) = max(${before}, ${predecessor} + ${value}) = ${dp[c]}`,
            active, [skip, [complete ? 1 : 0, c - weight]], phase.label);
        }
      }
    }
    step(phaseLine + 3, `容量不超过 ${capacity} 时，最大价值为 ${dp[capacity]}。`,
      `dp[${capacity}] = ${dp[capacity]}`, [1, capacity], [], undefined, 'success');
  }

  function buildDependency({ capacity, nodes }, emit) {
    integer(capacity, 0, maxCapacity, '容量');
    // 虚根连接所有根物品，选中虚根等价于允许选空集。
    const tree = [{ weight: 0, value: 0n, children: [] }, ...nodes.map(([, weight, value]) => ({ weight, value: BigInt(value), children: [] }))];
    nodes.forEach(([parent], i) => { tree[parent].children.push(i + 1); });
    const columns = indices(capacity + 1);
    const rows = [];
    const headers = [];
    const completed = new Set();
    const name = u => u === 0 ? '虚根' : `物品 ${u}`;

    function step(line, explanation, u, v, active, sources, formula, tone) {
      function snapshot(id) {
        const { weight, value, children } = tree[id];
        const current = id === u;
        const child = id === v;
        return {
          id: String(id), label: id === 0 ? '根' : String(id), subLabel: `重 ${weight} · 值 ${value}`,
          colorRole: current ? 'active' : child || completed.has(id) ? 'highlight' : 'default',
          a11yBadge: child ? '合并子树' : completed.has(id) ? '子树完成' : undefined,
          children: children.map(snapshot)
        };
      }
      emit(line, explanation, {
        tree: snapshot(0), table: matrix(rows, headers.slice(), columns, active, sources), formula
      }, { variables: variables({ 总容量: capacity, 当前节点: u === undefined ? blank : name(u) }, '当前节点') }, tone);
    }

    function solve(u) {
      const { weight, value, children } = tree[u];
      const childRows = children.map(solve);
      let row = rows.length;
      headers.push(`${name(u)} · 初值`);
      rows.push(columns.map(c => c >= weight ? value : null));
      step(2, `初始化${name(u)}的状态，容量至少为 ${weight} 才能选中该节点。`, u, undefined,
        [row, Math.min(weight, capacity)], [], `选中${name(u)}时，c ≥ ${weight} 得 ${value}，否则为 ${unreachable}`);
      for (const [i, v] of children.entries()) {
        const childRow = childRows[i];
        const priorRow = row;
        row = rows.length;
        headers.push(`${name(u)} + ${name(v)}`);
        const merged = columns.map(() => undefined);
        rows.push(merged);
        for (const c of columns) {
          const active = [row, c];
          const skip = rows[priorRow][c];
          let best = skip;
          let bestSplit;
          for (let k = tree[v].weight; k <= c - weight; k += 1) {
            const parentCapacity = c - k;
            const parentValue = rows[priorRow][parentCapacity];
            const childValue = rows[childRow][k];
            if (parentValue === null || childValue === null) continue;
            const candidate = parentValue + childValue;
            if (candidate > best) {
              best = candidate;
              bestSplit = { sources: [[priorRow, parentCapacity], [childRow, k]], sum: `${parentValue} + ${childValue}` };
            }
            step(3, `将容量 ${c} 拆为 ${parentCapacity} 和 ${k}，尝试把${name(v)}接入${name(u)}。`, u, v, active,
              [[priorRow, parentCapacity], [childRow, k]], `候选 = ${parentValue} + ${childValue} = ${candidate}`);
          }
          merged[c] = best;
          const formula = bestSplit ? `max(跳过 ${skip}, 最优拆分 ${bestSplit.sum}) = ${best}` :
            `沿用未合并状态 = ${display(skip)}`;
          step(4, bestSplit ? `容量 ${c} 采用价值最高的容量拆分。` : `容量 ${c} 保留跳过该子树的状态。`, u, v,
            active, bestSplit ? [[priorRow, c], ...bestSplit.sources] : [[priorRow, c]], formula);
        }
      }
      completed.add(u);
      return row;
    }

    step(1, '建立依赖树，准备回溯合并各子树的容量状态。');
    const rootRow = solve(0);
    const result = rows[rootRow][capacity];
    step(5, `虚根汇总各分支，容量 ${capacity} 内的最大价值为 ${result}。`, 0, undefined,
      [rootRow, capacity], [], `最大价值 = ${result}`, 'success');
  }

  register('dp-basics', {
    coreIdea: '先确定状态、基例和依赖关系，再按需缓存或按依赖顺序填表，让重叠子问题只计算一次。',
    complexity: complexity('O(1)', 'O(n) / O(RC)', 'O(n) / O(RC)', 'O(n) / O(RC)',
      '序列记忆化和递推均为 O(n)，网格递推为 O(RC)，对照用的朴素递归耗时随 n 指数增长。'),
    presets: [
      preset('memo', 'memo-fib', '斐波那契：重叠子问题', { problem: 'fib', n: 5 }),
      preset('memo', 'memo-stairs', '爬楼梯：两种最后一步', { problem: 'stairs', n: 5 }),
      preset('memo', 'memo-zero', '斐波那契：零值基例', { problem: 'fib', n: 0 }),
      preset('bottom-up', 'table-fib', '斐波那契：从边界填表', { problem: 'fib', n: 5 }),
      preset('bottom-up', 'table-stairs', '爬楼梯：累加两种走法', { problem: 'stairs', n: 5 }),
      preset('bottom-up', 'table-zero-stairs', '爬楼梯：零阶有一种走法', { problem: 'stairs', n: 0 }),
      preset('bottom-up', 'obstacle-path', '最小路径：绕开障碍', { problem: 'obstacle', grid: [[1, 2, 6], [1, null, 2], [3, 1, 1]] }),
      preset('bottom-up', 'blocked-path', '最小路径：终点不可达', { problem: 'obstacle', grid: [[1, null], [null, 2]] })
    ],
    inputSpec: { mode: 'preset-with-params', fields: [
      { key: 'n', label: '目标下标 n', type: 'number', submodes: ['memo'], minVal: 0, maxVal: maxMemoN,
        hint: `输入 0 至 ${maxMemoN} 的整数` }
    ] },
    cpp: template(['<algorithm>', '<cassert>', '<cstddef>', '<limits>', '<vector>'], ['缓存以 −1 标记未求值的非负计数。'], `#include <algorithm>
#include <cassert>
#include <cstddef>
#include <limits>
#include <vector>

long long memo_count(int n, int first, std::vector<long long>& memo) {
    if (memo[n] >= 0) return memo[n];  // 缓存命中时不再递归
    if (n == 0) return memo[n] = first;
    if (n == 1) return memo[n] = 1;
    long long left = memo_count(n - 1, first, memo);
    long long right = memo_count(n - 2, first, memo);
    return memo[n] = left + right;
}

long long bottom_up_count(int n, int first) {
    std::vector<long long> dp(n + 1);
    dp[0] = first;  // 斐波那契为 0，爬楼梯为 1
    if (n >= 1) dp[1] = 1;
    for (int i = 2; i <= n; ++i) dp[i] = dp[i - 1] + dp[i - 2];
    return dp[n];
}

// grid 用 -1 表示障碍，其余格子为非负代价。
long long min_path(const std::vector<std::vector<int>>& grid) {
    constexpr long long inf = std::numeric_limits<long long>::max();
    std::vector<long long> dp(grid.front().size(), inf);
    for (std::size_t r = 0; r < grid.size(); ++r) {
        for (std::size_t c = 0; c < dp.size(); ++c) {
            int cost = grid[r][c];
            long long prior = r == 0 && c == 0 ? 0 : std::min(dp[c], c > 0 ? dp[c - 1] : inf);
            dp[c] = cost < 0 || prior == inf ? inf : prior + cost;
        }
    }
    return dp.back() == inf ? -1 : dp.back();
}

int main() {
    std::vector<long long> memo(6, -1);
    assert(memo_count(5, 0, memo) == 5 && bottom_up_count(5, 0) == 5);
    assert(bottom_up_count(0, 1) == 1 && bottom_up_count(5, 1) == 8);
    assert(min_path({{1, 2}, {-1, 3}}) == 6 && min_path({{1, -1}, {-1, 2}}) == -1);
    return 0;
}`),
    python: template(['functools.cache', '内置 list'], ['每次求解创建新的缓存，避免混用不同基例。'], `from functools import cache

def memo_count(n: int, first: int) -> int:
    @cache
    def solve(k: int) -> int:
        if k <= 1:
            return first if k == 0 else 1
        return solve(k - 1) + solve(k - 2)

    return solve(n)

def bottom_up_count(n: int, first: int) -> int:
    dp = [first] + [0] * n
    if n >= 1:
        dp[1] = 1
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]
    return dp[n]

def min_path(grid: list[list[int]]) -> int:
    # -1 表示障碍，None 表示状态不可达。
    dp = [None] * len(grid[0])
    for r, row in enumerate(grid):
        for c, cost in enumerate(row):
            up = dp[c]
            left = dp[c - 1] if c > 0 else None
            sources = [v for v in (up, left) if v is not None]
            if r == c == 0:
                sources = [0]
            dp[c] = cost + min(sources) if cost >= 0 and sources else None
    return dp[-1] if dp[-1] is not None else -1

if __name__ == "__main__":
    assert memo_count(5, 0) == bottom_up_count(5, 0) == 5
    assert bottom_up_count(0, 1) == 1 and memo_count(5, 1) == 8
    assert min_path([[1, 2], [-1, 3]]) == 6 and min_path([[1, -1], [-1, 2]]) == -1`),
    scenarios: [
      scenario('有向无环图上的重复查询', '图算法', '不同路径可以共享同一节点的后续计算结果', '缓存每个节点到汇点的路径数量。'),
      scenario('步长组合计数', '竞赛', '按最后一步划分走法可以得到互斥的子问题', '统计每次走一阶或两阶的上楼方案。'),
      scenario('避开道路阻断', '路径规划', '仅向右或下移动时可按行列顺序处理状态', '在带障碍的费用网格上求最小到达代价。')
    ],
    keyTakeaway: '同一个状态只需求一次，记忆化按需展开，递推按依赖顺序填表。',
    pitfalls: ['结果为 0 时仍应认定缓存有效。', '先判断状态是否可达，避免把障碍当成具有零代价的格子。']
  }, {
    memo: { run: buildMemo, pseudoCode: [
      '准备目标 n、空调用栈与缓存', '朴素递归进入状态 k，标出再次出现的状态',
      '朴素递归返回基例或两个子结果的和', '进入记忆化状态 k，检查缓存',
      '缓存命中时返回结果并剪去子调用', '求基例或子问题的和，写入缓存', '对比两种调用树和最终结果'
    ] },
    'bottom-up': { run: buildBottomUp, pseudoCode: [
      '建立空状态表并确定依赖顺序', '序列：写入下标 0、1 的基例', '序列：dp[i] ← dp[i−1] + dp[i−2]',
      '网格：障碍格标记为不可达', '网格：起点状态等于起点代价', '网格：dp[r][c] ← 格子代价 + min(上, 左)', '读取目标状态'
    ] }
  }, {
    naiveTree: ['createTreeSvgView', '朴素递归调用树'], memoTree: ['createTreeSvgView', '记忆化递归调用树'],
    grid: ['createMatrixTableView', '网格代价'], table: ['createMatrixTableView', '状态表']
  });

  register('linear-dp', {
    coreIdea: '用结尾位置、两个前缀长度或三角形坐标定义阶段，让每个新状态依赖先前已求出的状态。',
    complexity: complexity('O(1)', 'O(n²) / O(mn) / O(R²)', 'O(n²) / O(mn) / O(R²)', 'O(n) / O(mn) / O(R²)',
      '复杂度依次对应二次 LIS、二维 LCS 和 R 行数字三角形填表，三角形可进一步压缩至 O(R) 空间。'),
    presets: [
      preset('lis', 'lis-mixed', '长短分支交错', { values: [3, 1, 5, 2, 6, 4, 9] }),
      preset('lis', 'lis-repeats', '相等元素不能接续', { values: [2, 2, 2, 2] }),
      preset('lis', 'lis-descending', '全降序与负数', { values: [5, 3, 0, -2] }),
      preset('lis', 'lis-empty', '空序列', { values: [] }),
      preset('lcs', 'lcs-common', '保留跨位置的公共字符', { left: 'ABCBDAB', right: 'BDCABA' }),
      preset('lcs', 'lcs-empty', '一侧为空', { left: '', right: 'ABC' }),
      preset('lcs', 'lcs-disjoint', '两串没有公共字符', { left: 'ABC', right: 'XYZ' }),
      preset('triangle', 'triangle-mixed', '四行路径与前驱比较', { triangle: [[2], [3, 4], [6, 5, 7], [4, 1, 8, 3]] }),
      preset('triangle', 'triangle-single', '单格三角形', { triangle: [[-4]] }),
      preset('triangle', 'triangle-negative', '含负数与相同最优值', { triangle: [[1], [-2, -2], [4, -1, 4]] })
    ],
    inputSpec: { mode: 'custom-and-preset', fields: [
      { key: 'values', label: '数字序列', type: 'number-array', submodes: ['lis'], maxLen: maxLisLength,
        allowEmpty: true, placeholder: '3, 1, 5, 2' },
      { key: 'left', label: '第一个字符串', type: 'string', submodes: ['lcs'], maxLen: maxLcsLength, placeholder: 'ABCBDAB' },
      { key: 'right', label: '第二个字符串', type: 'string', submodes: ['lcs'], maxLen: maxLcsLength, placeholder: 'BDCABA' },
      // 通用矩阵解析器要求每行等宽，三角形由本专题校验行长。
      { key: 'triangle', label: '数字三角形', type: 'string', submodes: ['triangle'], maxLen: 4096,
        placeholder: '[[2],[3,4],[6,5,7]]', hint: `填写 JSON，最多 ${maxTriangleRows} 行，第 k 行恰有 k 项` }
    ] },
    cpp: template(['<algorithm>', '<cassert>', '<cstddef>', '<string>', '<vector>'], ['LCS 使用 UTF-32 码点，与画布的索引单位一致。'], `#include <algorithm>
#include <cassert>
#include <cstddef>
#include <string>
#include <vector>

int lis(const std::vector<int>& a) {
    std::vector<int> dp(a.size(), 1);
    int best = 0;
    for (std::size_t i = 0; i < a.size(); ++i) {
        for (std::size_t j = 0; j < i; ++j) {
            if (a[j] < a[i]) dp[i] = std::max(dp[i], dp[j] + 1);
        }
        best = std::max(best, dp[i]);
    }
    return best;
}

int lcs(const std::u32string& a, const std::u32string& b) {
    std::vector<std::vector<int>> dp(a.size() + 1, std::vector<int>(b.size() + 1));
    for (std::size_t i = 1; i <= a.size(); ++i) {
        for (std::size_t j = 1; j <= b.size(); ++j) {
            dp[i][j] = a[i - 1] == b[j - 1] ? dp[i - 1][j - 1] + 1 : std::max(dp[i - 1][j], dp[i][j - 1]);
        }
    }
    return dp.back().back();
}

long long triangle_min(const std::vector<std::vector<long long>>& rows) {
    auto dp = rows.back();
    // 从底行向上压缩，正序更新以保留下一行右邻格。
    for (int r = static_cast<int>(rows.size()) - 2; r >= 0; --r) {
        for (int c = 0; c <= r; ++c) dp[c] = rows[r][c] + std::min(dp[c], dp[c + 1]);
    }
    return dp[0];
}

int main() {
    assert(lis({3, 1, 5, 2, 6, 4, 9}) == 4 && lis({2, 2}) == 1);
    assert(lcs(U"ABCBDAB", U"BDCABA") == 4 && lcs(U"", U"ABC") == 0);
    assert(triangle_min({{2}, {3, 4}, {6, 5, 7}, {4, 1, 8, 3}}) == 11);
    return 0;
}`),
    python: template(['内置 list 与 str'], ['LIS 用严格小于判断前驱，LCS 的零行和零列表示空前缀。'], `def lis(a: list[int]) -> int:
    dp = [1] * len(a)
    for i, x in enumerate(a):
        for j in range(i):
            if a[j] < x:
                dp[i] = max(dp[i], dp[j] + 1)
    return max(dp, default=0)

def lcs(a: str, b: str) -> int:
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i, x in enumerate(a, 1):
        for j, y in enumerate(b, 1):
            dp[i][j] = dp[i - 1][j - 1] + 1 if x == y else max(dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]

def triangle_min(rows: list[list[int]]) -> int:
    dp = rows[-1].copy()  # 当前行仅依赖下一行
    for r in range(len(rows) - 2, -1, -1):
        for c, x in enumerate(rows[r]):
            dp[c] = x + min(dp[c], dp[c + 1])
    return dp[0]

if __name__ == "__main__":
    assert lis([3, 1, 5, 2, 6, 4, 9]) == 4 and lis([2, 2]) == 1
    assert lcs("ABCBDAB", "BDCABA") == 4 and lcs("", "ABC") == 0
    assert triangle_min([[2], [3, 4], [6, 5, 7], [4, 1, 8, 3]]) == 11`),
    scenarios: [
      scenario('递增记录筛选', '序列分析', '按原顺序保留最长严格上升链', '从每日读数中选出最长的逐次升高记录。'),
      scenario('对齐文本版本', '文本比较', '公共子序列允许在各版本中跳过不同内容', '按行比较修改前后的两个文件。'),
      scenario('分层路径选择', '最优化', '每行位置只需参考下一行的两个可达位置', '求相邻列之间移动的最小累计代价。')
    ],
    keyTakeaway: '先说清状态覆盖的范围，再用已知前驱完成当前状态的计算。',
    pitfalls: ['LIS 允许跳过元素，相等值无法组成严格上升的一步。', 'LCS 表下标表示前缀长度，比较的字符索引分别是 i−1、j−1。', '数字三角形的两个下方相邻格分别位于列 c 和 c+1。']
  }, {
    lis: { run: buildLis, pseudoCode: [
      '准备序列与结尾状态表', '对每个位置 i，初始化 dp[i] ← 1', '枚举 j < i，若 a[j] ≥ a[i] 则跳过',
      'dp[i] ← max(dp[i], dp[j] + 1)', '取所有结尾状态的最大值，空序列返回 0'
    ] },
    lcs: { run: buildLcs, pseudoCode: [
      '建立前缀长度状态表', 'dp[0][j] ← 0，dp[i][0] ← 0', '末字符相等时 dp[i][j] ← dp[i−1][j−1] + 1',
      '否则 dp[i][j] ← max(dp[i−1][j], dp[i][j−1])', '返回 dp[m][n]'
    ] },
    triangle: { run: buildTriangle, pseudoCode: [
      '建立三角形路径状态表', '将底行复制为初值', '从倒数第二行向上令 dp[r][c] ← a[r][c] + min(dp[r+1][c], dp[r+1][c+1])',
      '返回 dp[0][0]'
    ] }
  }, {
    sequence: ['createArrayBarView', '输入序列'], grid: ['createMatrixTableView', '三角形原值'],
    table: ['createMatrixTableView', '线性 DP 状态表']
  });

  function itemPreset(mode, id, label, capacity, pairs) {
    return preset(mode, id, label, {
      items: { capacity, weights: pairs.map(([weight]) => weight), values: pairs.map(([, value]) => value) }
    });
  }

  function rollingPseudoCode(phase, transition, split) {
    return [
      '初始化 dp[0..C] ← 0', ...(split ? [split] : []), phase,
      '装不下任何候选时保留 dp[c]', transition, '返回 dp[C]'
    ];
  }

  register('knapsack-dp', {
    coreIdea: '用容量表示可用资源，依据每件物品的使用次数、组内互斥或父子依赖约束选择合法前驱。',
    complexity: complexity('O(1)', 'O(nC) / O(C Σ log(mᵢ+1))', '依赖背包 O(nC²)', 'O(C) / O(nC)',
      '01 与完全背包为 O(nC)，多重背包按拆包数计算，分组背包按候选总数计算；依赖背包的直接子树合并用 O(nC) 空间。'),
    presets: [
      itemPreset('01', 'once', '同一物品只取一次', 6, [[2, 3]]),
      itemPreset('01', 'once-zero', '容量为零', 0, [[1, 7]]),
      itemPreset('01', 'once-all', '容量恰好装下全部物品', 6, [[1, 3], [2, 4], [3, 5]]),
      itemPreset('01', 'once-heavy', '重物超出容量', 4, [[6, 10], [3, 5]]),
      itemPreset('complete', 'repeat', '同一种物品可重复取', 6, [[2, 3]]),
      itemPreset('complete', 'repeat-heavy', '物品都超重', 3, [[4, 7], [5, 9]]),
      itemPreset('complete', 'repeat-worthless', '所有物品价值为零', 5, [[1, 0], [3, 0]]),
      preset('bounded', 'bounded-split', '有限库存拆成可选包', { capacity: 8, stock: [[1, 2, 5], [4, 7, 1]] }),
      preset('bounded', 'bounded-empty', '缺货与超重物品', { capacity: 3, stock: [[1, 2, 0], [4, 9, 2]] }),
      preset('bounded', 'bounded-all', '可用库存全部装下', { capacity: 7, stock: [[1, 2, 3], [2, 4, 2]] }),
      preset('group', 'group-exclusive', '高价值候选同组互斥', { capacity: 3, groups: [[[1, 4], [2, 5]], [[1, 3]]] }),
      preset('group', 'group-skip', '过重的组可以跳过', { capacity: 3, groups: [[[5, 20], [4, 15]], [[2, 6]]] }),
      preset('group', 'group-zero', '零容量下跳过全部组', { capacity: 0, groups: [[[1, 2]], [[2, 3]]] }),
      preset('dependency', 'dependency-branches', '多分支竞争同一容量', {
        capacity: 7, nodes: [[0, 2, 3], [1, 2, 5], [1, 1, 2], [0, 3, 6], [4, 1, 4]]
      }),
      preset('dependency', 'dependency-heavy', '父节点过重使子节点不可选', { capacity: 3, nodes: [[0, 4, 1], [1, 1, 20]] }),
      preset('dependency', 'dependency-zero', '零容量只保留虚根', { capacity: 0, nodes: [[0, 2, 0], [1, 1, 5]] })
    ],
    inputSpec: { mode: 'custom-and-preset', fields: [
      { key: 'items', label: '物品（重量、价值）', type: 'knapsack', submodes: ['01', 'complete'], capacityKey: 'capacity',
        maxItems, maxCapacity, placeholder: '2 3; 3 5', hint: `最多 ${maxItems} 件，重量为正整数，价值为非负整数` },
      { key: 'capacity', label: '背包容量 C', type: 'number', submodes: ['01', 'complete', 'bounded', 'group', 'dependency'],
        minVal: 0, maxVal: maxCapacity, hint: `输入 0 至 ${maxCapacity} 的整数`,
        format: (value, input) => input.items?.capacity ?? value }
    ] },
    cpp: template(['<algorithm>', '<cassert>', '<cstddef>', '<functional>', '<utility>', '<vector>'],
      ['模板假设物品重量为正整数且价值非负，树形合并用 −1 标记不可达。'], `#include <algorithm>
#include <cassert>
#include <cstddef>
#include <functional>
#include <utility>
#include <vector>

using Item = std::pair<int, long long>;  // 重量、价值
using Items = std::vector<Item>;

long long rolling(int capacity, const Items& items, bool complete) {
    std::vector<long long> dp(capacity + 1);
    for (const auto& [weight, value] : items) {
        if (complete) {
            for (int c = weight; c <= capacity; ++c) dp[c] = std::max(dp[c], dp[c - weight] + value);
        } else {
            for (int c = capacity; c >= weight; --c) dp[c] = std::max(dp[c], dp[c - weight] + value);
        }
    }
    return dp[capacity];
}

struct Stock { int weight; long long value; int count; };

long long bounded(int capacity, const std::vector<Stock>& stock) {
    Items bundles;
    for (const auto& [weight, value, count] : stock) {
        int remaining = std::min(count, capacity / weight);
        for (long long power = 1; remaining > 0; power *= 2) {
            int take = static_cast<int>(std::min<long long>(power, remaining));
            bundles.emplace_back(weight * take, value * take);
            remaining -= take;
        }
    }
    return rolling(capacity, bundles, false);
}

long long grouped(int capacity, const std::vector<Items>& groups) {
    std::vector<long long> dp(capacity + 1);
    for (const auto& group : groups) {
        for (int c = capacity; c >= 0; --c) {
            for (const auto& [weight, value] : group) {
                // c-weight 尚未更新，仍是处理本组之前的最优值。
                if (weight <= c) dp[c] = std::max(dp[c], dp[c - weight] + value);
            }
        }
    }
    return dp[capacity];
}

struct Node { int parent, weight; long long value; };

// nodes[0] 为重量、价值均为 0 的虚根。
long long dependent(int capacity, const std::vector<Node>& nodes) {
    std::vector<std::vector<int>> children(nodes.size());
    for (std::size_t u = 1; u < nodes.size(); ++u) children[nodes[u].parent].push_back(static_cast<int>(u));
    std::function<std::vector<long long>(int)> solve = [&](int u) {
        std::vector<long long> dp(capacity + 1, -1);
        for (int c = nodes[u].weight; c <= capacity; ++c) dp[c] = nodes[u].value;
        for (int v : children[u]) {
            auto child = solve(v);
            auto merged = dp;  // 可以跳过整棵子树
            for (int c = nodes[u].weight; c <= capacity; ++c) {
                for (int k = nodes[v].weight; k <= c - nodes[u].weight; ++k) {
                    if (dp[c - k] >= 0 && child[k] >= 0) merged[c] = std::max(merged[c], dp[c - k] + child[k]);
                }
            }
            dp.swap(merged);
        }
        return dp;
    };
    return solve(0)[capacity];
}

int main() {
    assert(rolling(6, {{2, 3}}, false) == 3 && rolling(6, {{2, 3}}, true) == 9);
    assert(bounded(8, {{1, 2, 5}, {4, 7, 1}}) == 15 && grouped(3, {{{1, 4}, {2, 5}}, {{1, 3}}}) == 8);
    assert(dependent(3, {{0, 0, 0}, {0, 4, 1}, {1, 1, 20}}) == 0);
    return 0;
}`),
    python: template(['内置 list 与 tuple'], ['正序、逆序和子树合并使用相同的容量上限语义。'], `Item = tuple[int, int]
Stock = tuple[int, int, int]  # 重量、价值、库存
Node = tuple[int, int, int]  # 父节点、重量、价值

def rolling(capacity: int, items: list[Item], complete: bool) -> int:
    dp = [0] * (capacity + 1)
    for weight, value in items:
        order = range(weight, capacity + 1) if complete else range(capacity, weight - 1, -1)
        for c in order:
            dp[c] = max(dp[c], dp[c - weight] + value)
    return dp[capacity]

def bounded(capacity: int, stock: list[Stock]) -> int:
    bundles = []
    for weight, value, count in stock:
        remaining = min(count, capacity // weight)
        power = 1
        while remaining:
            take = min(power, remaining)
            bundles.append((weight * take, value * take))
            remaining -= take
            power *= 2
    return rolling(capacity, bundles, False)

def grouped(capacity: int, groups: list[list[Item]]) -> int:
    dp = [0] * (capacity + 1)
    for group in groups:
        for c in range(capacity, -1, -1):
            for weight, value in group:
                if weight <= c:
                    dp[c] = max(dp[c], dp[c - weight] + value)
    return dp[capacity]

def dependent(capacity: int, nodes: list[Node]) -> int:
    children: list[list[int]] = [[] for _ in nodes]
    for u in range(1, len(nodes)):
        children[nodes[u][0]].append(u)

    def solve(u: int) -> list[int]:
        _, weight, value = nodes[u]
        dp = [value if c >= weight else -1 for c in range(capacity + 1)]
        for v in children[u]:
            child = solve(v)
            merged = dp.copy()  # 跳过子树时保留原值
            for c in range(weight, capacity + 1):
                for k in range(nodes[v][1], c - weight + 1):
                    if dp[c - k] >= 0 and child[k] >= 0:
                        merged[c] = max(merged[c], dp[c - k] + child[k])
            dp = merged
        return dp

    return solve(0)[capacity]

if __name__ == "__main__":
    assert rolling(6, [(2, 3)], False) == 3 and rolling(6, [(2, 3)], True) == 9
    assert bounded(8, [(1, 2, 5), (4, 7, 1)]) == 15 and grouped(3, [[(1, 4), (2, 5)], [(1, 3)]]) == 8
    assert dependent(3, [(0, 0, 0), (0, 4, 1), (1, 1, 20)]) == 0`),
    scenarios: [
      scenario('固定预算中的项目选择', '资源分配', '每个候选项目只能执行一次', '在给定工时内选择价值最高的一批独立任务。'),
      scenario('有限库存采购', '库存管理', '二进制拆包可以在库存上限内组合采购数量', '按预算从多种限量材料中优先选取收益较高的组合。'),
      scenario('互斥配置选择', '产品配置', '每组候选最多选一项', '限制每个组件类别只能选一种配置。'),
      scenario('含先修关系的资源分配', '依赖调度', '子树状态在选中其父节点后才可合并', '在开发预算内挑选有父功能前置要求的扩展功能。')
    ],
    keyTakeaway: '每次转移都要确认来源在哪一轮，以及它已经承担了哪些选择约束。',
    pitfalls: ['01 背包正序更新会在同一轮重复使用物品。', '分组背包须用上一组的来源比较组内候选，否则可能同时选择同组的多件物品。',
      '依赖背包中选中节点的状态须先预留自身重量，容量不足时应标为不可达。']
  }, {
    '01': {
      run: (input, emit) => rollingItems(input, emit, false),
      pseudoCode: rollingPseudoCode('逐件处理物品，按容量逆序扫描', '从上一轮 dp[c−w] 转移，比较取与不取')
    },
    complete: {
      run: (input, emit) => rollingItems(input, emit, true),
      pseudoCode: rollingPseudoCode('逐种处理物品，按容量正序扫描', '从本轮 dp[c−w] 转移，允许重复取同一种物品')
    },
    bounded: {
      run: buildBounded,
      pseudoCode: rollingPseudoCode('对每个包按容量逆序扫描', '从上一包之前的 dp[c−包重] 转移，比较取与不取',
        '将库存拆成 1、2、4、… 与余数组成的独立包')
    },
    group: {
      run: buildGroup,
      pseudoCode: rollingPseudoCode('逐组处理候选，对容量逆序扫描', '依次从上一组 dp[c−w] 转移，最多选本组一件')
    },
    dependency: { run: buildDependency, pseudoCode: [
      '建立依赖树，在各根物品之上添加虚根', '后序处理节点 u，初始化必须选中 u 的容量状态',
      '合并子树 v，枚举 c = (c−k) + k 并计算可达分配的价值', '比较跳过子树和容量分配方案，记录最优值',
      '读取虚根容量 C 的最大价值'
    ] }
  }, {
    tree: ['createTreeSvgView', '物品依赖树'], table: ['createMatrixTableView', '容量状态与转移来源']
  });
})(window);

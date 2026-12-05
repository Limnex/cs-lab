(function (global) {
  'use strict';

  const CSLab = global.CSLab;
  if (!CSLab) return;

  const maxSteps = 2000;
  const stepLimit = Symbol('stepLimit');
  const maxPileWeight = 20;
  const maxTreeNodes = 15;
  const maxCities = 5;
  const maxUpperBound = 99999;

  function variables(values, active) {
    return Object.entries(values).map(([name, value]) => ({ name, value: String(value ?? '—'), highlight: name === active }));
  }

  function matrix(values, rowHeaders, colHeaders, activeCell, sourceCells) {
    return {
      rowHeaders, colHeaders, activeCell, sourceCells,
      cells: values.map(row => row.map(value => ({
        text: value === Infinity ? '∞' : value ?? '—',
        state: value === Infinity ? 'unreachable' : 'default'
      })))
    };
  }

  function createStage(host, ctx, primitive, labels) {
    const main = ctx.primitives[primitive](host, { label: labels[0] });
    const formula = document.createElement('p');
    formula.className = 'viz-explanation';
    host.appendChild(formula);
    const table = ctx.primitives.createMatrixTableView(host, { label: labels[1] });
    const scroll = host.lastElementChild;
    scroll.style.maxHeight = '18rem';
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', labels[1]);
    return {
      render(snapshot) {
        main.render(snapshot.main);
        formula.textContent = snapshot.formula;
        formula.hidden = !snapshot.formula;
        table.render(snapshot.table);
        const cell = scroll.querySelector('td[data-state="active"]');
        if (cell) {
          const cellBox = cell.getBoundingClientRect();
          const viewBox = scroll.getBoundingClientRect();
          const right = viewBox.left + scroll.clientWidth;
          const bottom = viewBox.top + scroll.clientHeight;
          if (cellBox.top < viewBox.top) scroll.scrollTop -= viewBox.top - cellBox.top;
          else if (cellBox.bottom > bottom) scroll.scrollTop += cellBox.bottom - bottom;
          if (cellBox.left < viewBox.left) scroll.scrollLeft -= viewBox.left - cellBox.left;
          else if (cellBox.right > right) scroll.scrollLeft += cellBox.right - right;
        } else {
          scroll.scrollTop = 0;
          scroll.scrollLeft = 0;
        }
      },
      destroy() {
        main.destroy();
        table.destroy();
        formula.remove();
      }
    };
  }

  function register(id, detail, pseudoCode, build, primitive, labels) {
    CSLab.registerTopic({ ...CSLab.getTopicIndexEntry(id), ...detail });
    CSLab.registerAlgoVisualizer(id, {
      buildFrames(input, options = {}) {
        const limit = Number.isSafeInteger(options.maxSteps) ? Math.max(0, Math.min(maxSteps, options.maxSteps)) : maxSteps;
        const tape = { topicId: id, pseudoCode: pseudoCode.slice(), frames: [], truncated: false };
        function emit(line, explanation, stageState, auxState, tone = 'info') {
          // 初始帧为第 0 帧，步数上限从第一步开始计数。
          if (tape.frames.length > limit) throw stepLimit;
          tape.frames.push({
            stepIndex: tape.frames.length, activePseudoLines: [line], explanation, stageState, auxState, tone
          });
        }
        try {
          build(input, emit);
        } catch (error) {
          if (error !== stepLimit) throw error;
          tape.truncated = true;
        }
        return tape;
      },
      createStage(host, ctx) {
        return createStage(host, ctx, primitive, labels);
      }
    });
  }

  function integer(value, min, max, label) {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new Error(`${label}须为 ${min} 至 ${max} 的整数。`);
    }
    return value;
  }

  function endpoint(value, size, label) {
    if (value === 'first') return 0;
    if (value === 'last') return size - 1;
    throw new Error(label + '须选择首项或末项。');
  }

  const intervalPseudo = [
    '建立前缀和 S 与区间费用表 dp',
    '令所有单堆费用 dp[i][i] = 0',
    '按 len = 2…n 枚举区间 [l, r]，用 S[r + 1] − S[l] 求总重量',
    '枚举断点 k = l…r − 1，计算 dp[l][k] + dp[k + 1][r] + 区间重量',
    '用候选费用更新 dp[l][r] 的最小值',
    '返回 dp[0][n − 1]'
  ];

  function buildInterval({ piles, firstWeight = piles?.[0] }, emit) {
    if (!Array.isArray(piles)) throw new Error('预设须包含石堆序列。');
    const parsed = CSLab.validator.parseNumberArray(JSON.stringify(piles), { maxLen: 8, minVal: 1, maxVal: maxPileWeight });
    if (!parsed.ok) throw new Error(parsed.message);
    const weights = parsed.data;
    if (!weights.every(Number.isSafeInteger)) throw new Error('石堆重量须为整数。');
    weights[0] = integer(firstWeight, 1, maxPileWeight, '首堆重量');
    const n = weights.length;
    const labels = weights.map((_, i) => String(i));
    const prefix = [0];
    weights.forEach(weight => prefix.push(prefix[prefix.length - 1] + weight));
    const dp = weights.map(() => Array(n).fill(null));
    const tallest = Math.max(...weights);

    function show(line, explanation, { l, r, k, sum, formula = '', tone } = {}) {
      const marked = l !== undefined;
      const split = k !== undefined;
      const ranges = split ? [
        { start: l, end: k, label: '左半', role: 'window' },
        { start: k + 1, end: r, label: '右半', role: 'partition' }
      ] : marked ? [{ start: l, end: r, label: '当前区间', role: 'window' }] : [];
      const pointers = [];
      if (marked) pointers.push({ index: l, label: l === r ? 'l = r' : 'l', colorRole: 'primary' });
      if (marked && l !== r) pointers.push({ index: r, label: 'r', colorRole: 'primary' });
      if (split) pointers.push({ index: k, label: 'k', colorRole: 'warn' });
      emit(line, explanation, {
        main: {
          items: weights.map((value, i) => ({
            value, barHeightRatio: value / tallest,
            state: !marked ? 'default' : i < l || i > r ? 'muted' : !split || i <= k ? 'active' : 'compare'
          })),
          pointers, ranges
        },
        table: matrix(dp, labels, labels, marked ? [l, r] : undefined, split ? [[l, k], [k + 1, r]] : []),
        formula
      }, { variables: variables({ len: marked ? r - l + 1 : undefined, l, r, k, '区间重量': sum }, split ? 'k' : 'len') }, tone);
    }

    show(1, '先计算石堆重量的前缀和，区间费用表等待填入。', { formula: `S = [${prefix.join(', ')}]` });
    for (let i = 0; i < n; i++) {
      dp[i][i] = 0;
      show(2, `第 ${i} 堆已经是单堆，合并费用为 0。`, { l: i, r: i, formula: `dp[${i}][${i}] = 0` });
    }
    for (let len = 2; len <= n; len++) {
      for (let l = 0; l + len <= n; l++) {
        const r = l + len - 1;
        const sum = prefix[r + 1] - prefix[l];
        const target = `dp[${l}][${r}]`;
        dp[l][r] = Infinity;
        show(3, `开始处理长度为 ${len} 的区间 [${l}, ${r}]，更短的区间已算完。`, {
          l, r, sum, formula: `S[${r + 1}] − S[${l}] = ${prefix[r + 1]} − ${prefix[l]} = ${sum}`
        });
        for (let k = l; k < r; k++) {
          const a = dp[l][k];
          const b = dp[k + 1][r];
          const candidate = a + b + sum;
          const previous = dp[l][r];
          const addition = `${a} + ${b} + ${sum} = ${candidate}`;
          show(4, `在 ${k} 处切分，先合并左右两段，再支付合并整段的费用。`, {
            l, r, k, sum, formula: `dp[${l}][${k}] + dp[${k + 1}][${r}] + ${sum} = ${addition}`
          });
          dp[l][r] = Math.min(previous, candidate);
          show(5, candidate < previous ? `用费用 ${candidate} 更新当前区间的最小值。` : `候选费用 ${candidate} 未降低当前最小费用。`, {
            l, r, k, sum, tone: candidate < previous ? 'success' : 'info',
            formula: `${target} = min(${previous === Infinity ? '∞' : previous}, ${candidate}) = ${dp[l][r]}`
          });
        }
      }
    }
    show(6, `把所有石堆合并为一堆的最小费用为 ${dp[0][n - 1]}。`, {
      l: 0, r: n - 1, sum: prefix[n], formula: `dp[0][${n - 1}] = ${dp[0][n - 1]}`, tone: 'success'
    });
  }

  const treePseudo = [
    '选择根，状态表与 DFS 栈置空',
    '进入 DFS(u)，依次递归访问每个子节点 v',
    '子树返回后，初始化 dp[u][0] = 0、dp[u][1] = 1',
    '不选 u：dp[u][0] += max(dp[v][0], dp[v][1])',
    '选 u：dp[u][1] += dp[v][0]',
    '完成 u 的两项状态并回溯',
    '返回 max(dp[root][0], dp[root][1])'
  ];

  function buildTree({ size, edges, rootPosition = 'first' }, emit) {
    const n = integer(size, 1, maxTreeNodes, '树节点数');
    if (!Array.isArray(edges) || edges.length !== n - 1) throw new Error('树须有 n − 1 条边。');
    const root = endpoint(rootPosition, n, '根节点');
    const adjacency = Array.from({ length: n }, () => []);
    edges.forEach(edge => {
      if (!Array.isArray(edge) || edge.length !== 2) throw new Error('树边须包含两个节点。');
      const u = integer(edge[0], 0, n - 1, '树边端点');
      const v = integer(edge[1], 0, n - 1, '树边端点');
      if (u === v || adjacency[u].includes(v)) throw new Error('树边须连接不同节点且不可重复。');
      adjacency[u].push(v);
      adjacency[v].push(u);
    });

    const labels = adjacency.map((_, u) => String(u));
    const children = adjacency.map(() => []);
    const visited = new Set();
    function orient(u, parent) {
      if (visited.has(u)) throw new Error('预设中的树边形成了环。');
      visited.add(u);
      children[u] = adjacency[u].filter(v => v !== parent);
      children[u].forEach(v => orient(v, u));
    }
    orient(root, -1);
    if (visited.size !== n) throw new Error('树的所有节点须彼此连通。');

    const completed = new Set();
    const dp = adjacency.map(() => [null, null]);
    const stack = [];
    function show(line, explanation, { u, v, active, sources = [], formula = '', answer, tone } = {}) {
      function snapshot(id) {
        const [skip, take] = dp[id];
        return {
          id: labels[id], label: labels[id], subLabel: skip === null ? '' : `[${skip}, ${take}]`,
          colorRole: id === u ? 'active' : completed.has(id) ? 'highlight' : 'default',
          a11yBadge: id === v ? '前驱' : completed.has(id) ? '已汇总' : id === root ? '根' : undefined,
          children: children[id].map(snapshot)
        };
      }
      emit(line, explanation, {
        main: snapshot(root), table: matrix(dp, labels, ['0 · 不选', '1 · 选取'], active, sources), formula
      }, {
        stack: stack.slice(), variables: variables({ '根节点': root, u, '子节点 v': v, '最大选取数': answer }, 'u')
      }, tone);
    }

    show(1, `将 ${root} 设为根，准备后序汇总各节点的两个状态。`);
    function visit(u) {
      stack.push(u);
      show(2, `进入节点 ${u}，先递归处理它的子节点。`, { u });
      children[u].forEach(visit);
      dp[u] = [0, 1];
      show(3, `节点 ${u} 先记录自身的贡献，选取时计 1，跳过时计 0。`, {
        u, active: [u, 0], formula: `dp[${u}] = [0, 1]`
      });
      for (const v of children[u]) {
        const [skip, take] = dp[v];
        const oldSkip = dp[u][0];
        dp[u][0] += Math.max(skip, take);
        show(4, `不选节点 ${u} 时，可采用子节点 ${v} 的较优状态。`, {
          u, v, active: [u, 0], sources: [[v, 0], [v, 1]],
          formula: `dp[${u}][0] = ${oldSkip} + max(${skip}, ${take}) = ${dp[u][0]}`
        });
        const oldTake = dp[u][1];
        dp[u][1] += skip;
        show(5, `选取节点 ${u} 时，子节点 ${v} 只能取不选状态。`, {
          u, v, active: [u, 1], sources: [[v, 0]], formula: `dp[${u}][1] = ${oldTake} + ${skip} = ${dp[u][1]}`
        });
      }
      completed.add(u);
      stack.pop();
      show(6, `节点 ${u} 的两个状态均已算出，结束本层调用。`, {
        u, formula: `dp[${u}] = [${dp[u].join(', ')}]`, tone: 'success'
      });
    }
    visit(root);
    const [skip, take] = dp[root];
    const answer = Math.max(skip, take);
    show(7, `比较根节点的两个状态，最多选取 ${answer} 个互不相邻的节点。`, {
      u: root, active: [root, Number(take > skip)], sources: [[root, Number(take <= skip)]], answer,
      formula: `max(${skip}, ${take}) = ${answer}`, tone: 'success'
    });
  }

  const bitmaskPseudo = [
    '初始化 dp[mask][u] 为 ∞，mask 记录已访问城市',
    '令 dp[1 << start][start] = 0',
    '从小到大处理掩码，仅从已可达的状态扩展',
    '若 mask & (1 << v) 非零或 u → v 缺边，则跳过',
    'next = mask | (1 << v)，用 dp[mask][u] + w[u][v] 更新 dp[next][v]',
    '从访问全部城市的末点检查回起点的边，取最小总费用',
    '返回最小巡回费用，若仍为 ∞ 则无解'
  ];

  function buildBitmask({ costs, startPosition = 'first' }, emit) {
    if (!Array.isArray(costs)) throw new Error('预设须包含城市费用矩阵。');
    const n = integer(costs.length, 1, maxCities, '城市数');
    if (!costs.every(row => Array.isArray(row) && row.length === n)) throw new Error('城市费用须为方阵。');
    for (let u = 0; u < n; u++) {
      for (let v = 0; v < n; v++) {
        const weight = costs[u][v];
        if (u === v ? weight !== 0 : weight !== costs[v][u] ||
          (weight !== null && (!Number.isSafeInteger(weight) || weight < 1 || weight > 99))) {
          throw new Error('费用矩阵须对称，主对角线为 0，边权为 1 至 99 的整数，缺边填 null。');
        }
      }
    }
    const start = endpoint(startPosition, n, '起点');
    const startBit = 1 << start;
    const full = (1 << n) - 1;
    const labels = costs.map((_, u) => String.fromCharCode(65 + u));
    const position = labels.map((label, u) => {
      const angle = 2 * Math.PI * u / n - Math.PI / 2;
      return { id: String(u), label, x: n === 1 ? 0.5 : 0.5 + 0.44 * Math.cos(angle), y: n === 1 ? 0.5 : 0.5 + 0.44 * Math.sin(angle) };
    });
    const edges = [];
    costs.forEach((row, u) => row.forEach((weight, v) => {
      if (u < v && weight !== null) edges.push({ id: `${u}-${v}`, u: String(u), v: String(v), weight });
    }));
    const bits = mask => mask.toString(2).padStart(n, '0');
    const masks = Array.from({ length: full + 1 }, (_, mask) => mask).filter(mask => mask & startBit);
    const maskRows = new Map(masks.map((mask, row) => [mask, row]));
    const rows = masks.map(bits).concat('回起点');
    const cols = labels.map((label, u) => `${label} · 位${u}`);
    const dp = Array.from({ length: full + 1 }, () => Array(n).fill(Infinity));
    const returnRow = labels.map((_, u) => u === start ? Infinity : null);
    const close = [masks.length, start];
    const key = (u, v) => `${Math.min(u, v)}-${Math.max(u, v)}`;
    const display = value => value === Infinity ? '∞' : value;

    function show(line, explanation, {
      from, to, u, v, active, sources = [], formula = '', edgeState, tour = [], answer, tone
    } = {}) {
      const edgeKey = u !== undefined && v !== undefined ? key(u, v) : undefined;
      emit(line, explanation, {
        main: {
          directed: false, weighted: true,
          nodes: position.map((node, city) => ({
            ...node, badge: city === start ? '起点' : city === v && city !== u ? '候选' : undefined,
            state: city === u || city === v ? 'active' : from & (1 << city) ? 'visited' : 'default'
          })),
          edges: edges.map(edge => ({
            ...edge, state: edge.id === edgeKey ? edgeState : tour.includes(edge.id) ? 'tree' : 'default'
          }))
        },
        table: matrix(masks.map(mask => dp[mask].map((value, city) => mask & (1 << city) ? value : null)).concat([returnRow]),
          rows, cols, active, sources),
        formula
      }, { variables: variables({
        '起点': labels[start], '已访问 mask': from === undefined ? undefined : bits(from),
        '目标 mask': to === undefined ? undefined : bits(to), u: labels[u], v: labels[v], '最小费用': answer
      }, '目标 mask') }, tone);
    }

    show(1, '每个城市对应一个二进制位，表中仅列出包含起点的集合。', {
      formula: '掩码从右到左对应 ' + labels.join('、') + '，∞ 表示尚无可行路径。'
    });
    dp[startBit][start] = 0;
    show(2, `只访问起点 ${labels[start]} 时，路径费用为 0。`, {
      from: startBit, u: start, active: [maskRows.get(startBit), start], formula: `dp[${bits(startBit)}][${labels[start]}] = 0`
    });
    const predecessor = dp.map(row => row.map(() => -1));
    for (const mask of masks) {
      if (mask === full) break;
      for (let u = 0; u < n; u++) {
        const cost = dp[mask][u];
        if (cost === Infinity) continue;
        const source = [maskRows.get(mask), u];
        show(3, `从费用为 ${cost} 的状态尝试扩展末点 ${labels[u]}。`, {
          from: mask, u, active: source, formula: `dp[${bits(mask)}][${labels[u]}] = ${cost}`
        });
        for (let v = 0; v < n; v++) {
          const bit = 1 << v;
          const hasCity = mask & bit;
          const weight = costs[u][v];
          if (hasCity || weight === null) {
            show(4, hasCity ? `城市 ${labels[v]} 已在集合中，跳过重复访问。` : `城市 ${labels[u]} 与 ${labels[v]} 之间缺边，本次扩展不可达。`, {
              from: mask, u, v, active: source, edgeState: 'rejected', tone: 'warn',
              formula: `${bits(mask)} & ${bits(bit)} = ${bits(hasCity)}` +
                (weight === null && !hasCity ? `，但 w[${labels[u]}][${labels[v]}] = ∞` : ' ≠ 0')
            });
            continue;
          }
          const next = mask | bit;
          const candidate = cost + weight;
          const previous = dp[next][v];
          if (candidate < previous) {
            dp[next][v] = candidate;
            predecessor[next][v] = u;
          }
          show(5, candidate < previous ? `沿边到达 ${labels[v]} 后，将目标状态的费用更新为 ${candidate}。` :
            `沿边到达 ${labels[v]} 的候选费用 ${candidate} 未降低目标状态的费用。`, {
            from: mask, to: next, u, v, active: [maskRows.get(next), v], sources: [source], edgeState: 'relaxing',
            formula: `${bits(mask)} | ${bits(bit)} = ${bits(next)}，dp[${bits(next)}][${labels[v]}] = min(${display(previous)}, ${cost} + ${weight}) = ${dp[next][v]}`
          });
        }
      }
    }

    let last = -1;
    for (let u = 0; u < n; u++) {
      if (n > 1 && u === start) continue;
      const path = dp[full][u];
      const weight = costs[u][start];
      const candidate = weight === null ? Infinity : path + weight;
      const previous = returnRow[start];
      if (candidate < previous) {
        returnRow[start] = candidate;
        last = u;
      }
      show(6, n === 1 ? '只有起点，访问全部城市并返回的费用为 0。' :
        path === Infinity ? `访问全部城市后无法停在 ${labels[u]}，因此跳过该末点。` :
        weight === null ? `末点 ${labels[u]} 缺少回起点的边，无法形成巡回。` :
        `用末点 ${labels[u]} 的路径费用加上返程边费用，比较巡回总价。`, {
        from: full, u, v: start, active: close, sources: [[maskRows.get(full), u]],
        edgeState: candidate === Infinity ? 'rejected' : 'relaxing',
        formula: `min(${display(previous)}, ${display(path)} + ${display(weight ?? Infinity)}) = ${display(returnRow[start])}`
      });
    }
    const route = [];
    const tour = [];
    if (last >= 0) {
      let mask = full;
      for (let u = last; u !== -1;) {
        route.push(labels[u]);
        const previous = predecessor[mask][u];
        if (previous !== -1) tour.push(key(previous, u));
        mask ^= 1 << u;
        u = previous;
      }
      route.reverse();
      if (n > 1) {
        tour.push(key(last, start));
        route.push(labels[start]);
      }
    }
    const best = returnRow[start];
    show(7, best === Infinity ? '找不到访问全部城市并回到起点的巡回。' : `最小巡回费用为 ${best}。`, {
      from: full, active: close, tour, tone: best === Infinity ? 'warn' : 'success',
      answer: display(best), formula: route.length ? `${route.join(' → ')}，总费用 = ${best}` : '巡回费用 = ∞'
    });
  }

  const digitPseudo = [
    '拆出上界的各位，清空缓存',
    '进入 dfs(pos, limit, lead)，为当前位确定可选上界',
    '若 pos 到达末尾，已开始构造正整数则返回 1，否则返回 0',
    '若 limit = 0 且缓存命中，直接返回',
    '枚举当前位 d，跳过实际数位上的 0',
    '递归求子状态，用返回值累加本状态的方案数',
    '若 limit = 0，写入缓存 memo[pos][lead]',
    '返回 dfs(0, 1, 1) 得到的总数'
  ];

  function buildDigit({ upper }, emit) {
    const bound = integer(upper, 0, maxUpperBound, '上界');
    const digits = Array.from(String(bound), Number);
    const memo = digits.map(() => [null, null]);
    const rows = digits.map((_, pos) => String(pos));
    const cols = ['lead = 0', 'lead = 1'];
    const stack = [];
    const prefix = [];
    const status = (limit, lead) => `limit = ${Number(limit)}，lead = ${Number(lead)}`;
    function show(line, explanation, {
      pos, limit, lead, cap, d, total, active, formula = '', tone, reject = false
    } = {}) {
      emit(line, explanation, {
        main: {
          items: digits.map((value, i) => ({
            value: i < prefix.length ? prefix[i] : i === pos && d !== undefined ? d : '—',
            indexLabel: `${i} · 上界 ${value}`,
            state: i === pos ? (reject ? 'danger' : 'active') : i < prefix.length ? 'sorted' : 'default'
          })),
          pointers: pos < digits.length ? [{ index: pos, label: 'pos', colorRole: 'primary' }] : []
        },
        table: matrix(memo, rows, cols, active, []), formula
      }, {
        stack: stack.slice(),
        variables: variables({
          '上界 N': bound, pos, limit: limit === undefined ? undefined : Number(limit),
          lead: lead === undefined ? undefined : Number(lead), '本位上限': cap, d,
          '已选前缀': prefix.join('') || '—', '累计方案数': total
        }, 'pos')
      }, tone);
    }

    show(1, `将上界 ${bound} 拆成从高位到低位的数字，缓存初始为空。`, {
      formula: `上界各位 = [${digits.join(', ')}]，仅缓存 limit = 0 的状态。`
    });
    function dfs(pos, limit, lead) {
      const col = Number(lead);
      const state = { pos, limit, lead };
      stack.push(`dfs(${pos}, ${Number(limit)}, ${col})`);
      if (pos === digits.length) {
        const count = lead ? 0 : 1;
        show(3, lead ? '各位都是前导零，数值 0 不计入正整数。' : '已完成一个合法的正整数，返回 1。', {
          ...state, total: count, formula: `pos = ${digits.length}，返回 ${count}`
        });
        stack.pop();
        return count;
      }
      const cap = limit ? digits[pos] : 9;
      show(2, limit ? `当前前缀仍贴上界，本位最多选 ${cap}。` : '当前前缀已经小于上界，本位最多选 9。', {
        ...state, cap, formula: status(limit, lead)
      });
      if (!limit && memo[pos][col] !== null) {
        const count = memo[pos][col];
        show(4, `命中第 ${pos} 位的自由状态缓存，直接返回 ${count}。`, {
          ...state, cap, total: count, active: [pos, col], formula: `读 memo[${pos}][${col}] = ${count}`, tone: 'success'
        });
        stack.pop();
        return count;
      }
      let total = 0;
      for (let d = 0; d <= cap; d++) {
        if (d === 0 && !lead) {
          show(5, '正整数已经开始构造，当前位填 0 会违反约束。', {
            ...state, cap, d, total, formula: 'lead = 0 且 d = 0，跳过此分支。', tone: 'warn', reject: true
          });
          continue;
        }
        const nextLimit = limit && d === digits[pos];
        const nextLead = lead && d === 0;
        show(5, nextLead ? '当前位的 0 是占位用的前导零，继续搜索下一位。' :
          `尝试在当前位填 ${d}，并计算下一层的贴界与前导零标记。`, {
          ...state, cap, d, total, formula: `dfs(${pos + 1}, ${Number(nextLimit)}, ${Number(nextLead)})`
        });
        prefix.push(d);
        const count = dfs(pos + 1, nextLimit, nextLead);
        prefix.pop();
        const previous = total;
        total += count;
        show(6, `本位选 ${d} 的分支返回 ${count} 种方案，累加到当前状态。`, {
          ...state, cap, d, total, formula: `${previous} + ${count} = ${total}`
        });
      }
      if (!limit) {
        memo[pos][col] = total;
        show(7, `将第 ${pos} 位的自由状态结果 ${total} 写入缓存。`, {
          ...state, cap, total, active: [pos, col], formula: `写 memo[${pos}][${col}] = ${total}`, tone: 'success'
        });
      }
      stack.pop();
      return total;
    }
    const total = dfs(0, true, true);
    show(8, `从 1 到 ${bound} 共有 ${total} 个实际数位不含 0 的整数。`, {
      total, formula: `dfs(0, 1, 1) = ${total}`, tone: 'success'
    });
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
      noStdlibNotice: 'C++ STL / Python 标准库无直接开箱封装，使用下列手写模板。',
      underlyingHeaders, templateCode, tips
    };
  }

  function numberField(key, label, minVal, maxVal) {
    return { key, label, type: 'number', minVal, maxVal, hint: `输入 ${minVal} 至 ${maxVal} 的整数` };
  }

  function endpointField(key, label, item) {
    return { key, label, type: 'select', choices: [
      { value: 'first', label: '首' + item }, { value: 'last', label: '末' + item }
    ] };
  }

  register('interval-dp', {
    coreIdea: '相邻石堆合并一次的费用是两堆的总重量，枚举最后一次合并的断点可以把最小费用拆成两个更短区间的最优解与本次合并费用。',
    complexity: complexity('O(n³)', 'O(n³)', 'O(n³)', 'O(n²)',
      '每条对角线对应一个固定区间长度，前缀和让每次区间求和只需 O(1)。'),
    presets: [
      { id: 'merge-boundary', label: '典型 · 中间两堆最轻', input: { piles: [4, 1, 1, 4], firstWeight: 4 } },
      { id: 'single-pile', label: '边界 · 单堆', input: { piles: [7], firstWeight: 7 } },
      { id: 'equal-piles', label: '边界 · 三堆等重', input: { piles: [3, 3, 3], firstWeight: 3 } }
    ],
    inputSpec: { mode: 'preset-with-params', fields: [numberField('firstWeight', '首堆重量', 1, maxPileWeight)] },
    cpp: template(['<algorithm>', '<cassert>', '<limits>', '<vector>'],
      ['dp[l][r] 包含两端，前缀和的右界使用 r + 1。'], `#include <algorithm>
#include <cassert>
#include <limits>
#include <vector>

long long min_merge_cost(const std::vector<int>& piles) {
    const int n = static_cast<int>(piles.size());
    if (n <= 1) return 0;
    std::vector<long long> prefix(n + 1, 0);
    for (int i = 0; i < n; ++i) prefix[i + 1] = prefix[i] + piles[i];
    std::vector<std::vector<long long>> dp(n, std::vector<long long>(n, 0));
    for (int len = 2; len <= n; ++len) {
        for (int l = 0; l + len <= n; ++l) {
            const int r = l + len - 1;
            const long long weight = prefix[r + 1] - prefix[l];
            dp[l][r] = std::numeric_limits<long long>::max();
            for (int k = l; k < r; ++k) {
                const long long cost = dp[l][k] + dp[k + 1][r] + weight;
                dp[l][r] = std::min(dp[l][r], cost);
            }
        }
    }
    return dp[0][n - 1];
}

int main() {
    assert(min_merge_cost({7}) == 0);
    assert(min_merge_cost({3, 3, 3}) == 15);
    assert(min_merge_cost({4, 1, 1, 4}) == 18);
    return 0;
}`),
    python: template(['内置 list', 'range'], ['用列表推导式创建彼此独立的矩阵行。'], `def min_merge_cost(piles: list[int]) -> int:
    n = len(piles)
    if n <= 1:
        return 0
    prefix = [0]
    for pile in piles:
        prefix.append(prefix[-1] + pile)
    dp = [[0] * n for _ in range(n)]
    for length in range(2, n + 1):
        for left in range(n - length + 1):
            right = left + length - 1
            weight = prefix[right + 1] - prefix[left]
            dp[left][right] = weight + min(
                dp[left][k] + dp[k + 1][right] for k in range(left, right)
            )
    return dp[0][n - 1]

if __name__ == "__main__":
    assert min_merge_cost([7]) == 0
    assert min_merge_cost([3, 3, 3]) == 15
    assert min_merge_cost([4, 1, 1, 4]) == 18`),
    scenarios: [
      scenario('相邻批次合并', '最小费用', '合并次序影响后续处理量', '按原顺序归并若干批带有处理量的物料。'),
      scenario('矩阵链乘法', '运算顺序', '最外层的乘法把连续矩阵链拆成左右两段', '给三个维度各异的矩阵选择乘法括号以减少乘法次数。'),
      scenario('凸多边形三角剖分', '几何优化', '选出与区间两端同属三角形的顶点后可独立求解两边', '按给定的三角形费用划分凸多边形。')
    ],
    keyTakeaway: '先确定区间的最后一次操作，再按区间长度安排计算顺序。',
    pitfalls: [
      '单堆的合并费用是 0，石堆重量要计入前缀和。',
      '断点必须满足 l ≤ k < r，才能保证两个子区间都更短。'
    ]
  }, intervalPseudo, buildInterval, 'createArrayBarView', ['石堆与当前合并区间', '区间费用 dp[l][r]']);

  register('tree-dp', {
    coreIdea: '把无根树选根后，每个子树分别算出根节点选取与不选取时的最大独立集大小，父节点根据相邻点不能同时选取的限制逐一汇总。',
    complexity: complexity('O(n)', 'O(n)', 'O(n)', 'O(n)',
      '两项状态沿每条树边汇总一次，递归栈深度取决于根的位置和树高。'),
    presets: [
      { id: 'branches', label: '典型 · 七节点多分支树', input: {
        size: 7, edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]], rootPosition: 'first'
      } },
      { id: 'single-node', label: '边界 · 单节点树', input: { size: 1, edges: [], rootPosition: 'first' } },
      { id: 'chain', label: '边界 · 六节点链', input: {
        size: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], rootPosition: 'first'
      } }
    ],
    inputSpec: { mode: 'preset-with-params', fields: [endpointField('rootPosition', '根节点', '节点')] },
    cpp: template(['<algorithm>', '<array>', '<cassert>', '<vector>'],
      ['无向邻接表记录两个方向，递归时跳过父节点。'], `#include <algorithm>
#include <array>
#include <cassert>
#include <vector>

int max_independent_set(const std::vector<std::vector<int>>& tree, int root = 0) {
    auto dfs = [&](auto&& self, int u, int parent) -> std::array<int, 2> {
        int skip = 0, take = 1;
        for (int v : tree[u]) {
            if (v == parent) continue;
            const auto [child_skip, child_take] = self(self, v, u);
            skip += std::max(child_skip, child_take);
            take += child_skip;
        }
        return {skip, take};
    };
    const auto [skip, take] = dfs(dfs, root, -1);
    return std::max(skip, take);
}

int main() {
    assert(max_independent_set({{}}) == 1);
    assert(max_independent_set({{1}, {0, 2}, {1, 3}, {2, 4}, {3, 5}, {4}}, 5) == 3);
    assert(max_independent_set({{1, 2}, {0, 3, 4}, {0, 5, 6}, {1}, {1}, {2}, {2}}) == 5);
    return 0;
}`),
    python: template(['内置 list', 'tuple'], ['以 (不选, 选取) 的固定顺序返回每个子树的两个状态。'],
      `def max_independent_set(tree: list[list[int]], root: int = 0) -> int:
    def dfs(u: int, parent: int) -> tuple[int, int]:
        skip, take = 0, 1
        for v in tree[u]:
            if v == parent:
                continue
            child_skip, child_take = dfs(v, u)
            skip += max(child_skip, child_take)
            take += child_skip
        return skip, take

    return max(dfs(root, -1))

if __name__ == "__main__":
    assert max_independent_set([[]]) == 1
    assert max_independent_set([[1], [0, 2], [1, 3], [2, 4], [3, 5], [4]], 5) == 3
    assert max_independent_set([[1, 2], [0, 3, 4], [0, 5, 6], [1], [1], [2], [2]]) == 5`),
    scenarios: [
      scenario('树上站点布设', '冲突约束', '沿树边直接相连的两个站点不可同时启用', '在树状道路网络中选出最多互不相邻的观测点。'),
      scenario('组织架构邀请', '加权树形 DP', '直属上下级不得同时参加，各人有不同贡献', '把选中节点的初值改成个人贡献，最大化参与者贡献之和。'),
      scenario('树的直径', '子树汇总', '经过某节点的最长路径至多使用两条来自子树的向下路径', '后序更新每个节点向下的最长距离及全树直径。')
    ],
    keyTakeaway: '先算完子树，再根据父节点当前的约束选择子树可以贡献的状态。',
    pitfalls: [
      '遍历无向树时要跳过父边，以免递归回到父节点。',
      '选取父节点时，子节点只能贡献不选状态，子节点的后代仍可按规则选取。'
    ]
  }, treePseudo, buildTree, 'createTreeSvgView', ['树与子树状态 [不选, 选取]', '树形状态 dp[u][0/1]']);

  register('bitmask-dp', {
    coreIdea: '用掩码记录从起点已经访问的城市集合，用末点记录下一段路从何处出发，只向集合外且有边可达的城市转移。',
    complexity: complexity('O(n·2ⁿ)', 'O(n²·2ⁿ)', 'O(n²·2ⁿ)', 'O(n·2ⁿ)',
      '掩码和末点共同定义状态，每个可达状态至多检查 n 个下一站。'),
    microTips: [{
      id: 'bitwise', title: '前置微提示 · 二进制位运算',
      summary: '最低位是第 0 位，掩码中的每一位对应一座城市。',
      bullets: [
        '1 << v 生成仅城市 v 对应位为 1 的单元素集合。',
        'mask & (1 << v) 非零表示 v 已访问，结果无需等于 1。',
        'mask | (1 << v) 把 v 加入集合，其余位保持不变。'
      ],
      codeHint: 'mask = 00101，v = 1：00101 & 00010 = 00000，00101 | 00010 = 00111'
    }],
    presets: [
      { id: 'five-cities', label: '典型 · 五城市巡回', input: { startPosition: 'first', costs: [
        [0, 2, 15, 15, 6], [2, 0, 3, 15, 15], [15, 3, 0, 4, 15], [15, 15, 4, 0, 5], [6, 15, 15, 5, 0]
      ] } },
      { id: 'missing-return', label: '边界 · 链状道路无法闭环', input: {
        costs: [[0, 2, null], [2, 0, 3], [null, 3, 0]], startPosition: 'first'
      } },
      { id: 'single-city', label: '边界 · 单城市', input: { costs: [[0]], startPosition: 'first' } }
    ],
    inputSpec: { mode: 'preset-with-params', fields: [endpointField('startPosition', '起点', '城市')] },
    cpp: template(['<algorithm>', '<cassert>', '<limits>', '<vector>'],
      ['示例矩阵用 −1 表示缺边，结果为 −1 表示没有巡回。'], `#include <algorithm>
#include <cassert>
#include <limits>
#include <vector>

long long min_tour(const std::vector<std::vector<int>>& weight, int start = 0) {
    const int n = static_cast<int>(weight.size());
    if (n == 1) return 0;
    const int origin = 1 << start;
    const int full = (1 << n) - 1;
    const long long inf = std::numeric_limits<long long>::max();
    std::vector<std::vector<long long>> dp(full + 1, std::vector<long long>(n, inf));
    dp[origin][start] = 0;
    for (int mask = origin; mask < full; ++mask) {
        if ((mask & origin) == 0) continue;
        for (int u = 0; u < n; ++u) {
            if (dp[mask][u] == inf) continue;
            for (int v = 0; v < n; ++v) {
                const int bit = 1 << v;
                if ((mask & bit) != 0 || weight[u][v] < 0) continue;
                long long& next = dp[mask | bit][v];
                next = std::min(next, dp[mask][u] + weight[u][v]);
            }
        }
    }
    long long best = inf;
    for (int u = 0; u < n; ++u) {
        if (u != start && dp[full][u] != inf && weight[u][start] >= 0) {
            best = std::min(best, dp[full][u] + weight[u][start]);
        }
    }
    return best == inf ? -1 : best;
}

int main() {
    assert(min_tour({{0}}) == 0);
    assert(min_tour({{0, 2, -1}, {2, 0, 3}, {-1, 3, 0}}) == -1);
    assert(min_tour({{0, 2, 6}, {2, 0, 3}, {6, 3, 0}}, 2) == 11);
    return 0;
}`),
    python: template(['内置 list', 'float'], ['保留无穷大的不可达标记，只有合法候选才参与比较。'],
      `def min_tour(weight: list[list[int]], start: int = 0) -> int:
    n = len(weight)
    if n == 1:
        return 0
    origin, full = 1 << start, (1 << n) - 1
    inf = float("inf")
    dp = [[inf] * n for _ in range(full + 1)]
    dp[origin][start] = 0
    for mask in range(origin, full):
        if mask & origin == 0:
            continue
        for u in range(n):
            if dp[mask][u] == inf:
                continue
            for v in range(n):
                bit = 1 << v
                if mask & bit or weight[u][v] < 0:
                    continue
                nxt = mask | bit
                dp[nxt][v] = min(dp[nxt][v], dp[mask][u] + weight[u][v])
    best = min(
        (dp[full][u] + weight[u][start] for u in range(n)
         if u != start and weight[u][start] >= 0),
        default=inf,
    )
    return -1 if best == inf else int(best)

if __name__ == "__main__":
    assert min_tour([[0]]) == 0
    assert min_tour([[0, 2, -1], [2, 0, 3], [-1, 3, 0]]) == -1
    assert min_tour([[0, 2, 6], [2, 0, 3], [6, 3, 0]], 2) == 11`),
    scenarios: [
      scenario('小规模巡检路线', '最短巡回', '下一段路的费用由当前末点和待访问点决定', '从仓库出发巡查少量站点，逐一到访后回仓。'),
      scenario('任务分配', '子集状态', '已分配的任务集合决定当前可选择哪些任务', '按固定人员顺序为每人选一件尚未分配的任务。'),
      scenario('小棋盘覆盖', '轮廓状态', '每列的占用可由一个二进制位记录', '逐行铺设骨牌，用掩码表示跨到下一行的占用。')
    ],
    keyTakeaway: '先用按位与验证集合约束，再用按位或建立新集合，并保留影响后续决策的末点。',
    pitfalls: [
      '掩码相同的路径若末点不同，下一条可用边与费用也可能不同。',
      '访问全部城市之后还须有回起点的边，否则该路径无法闭合。'
    ]
  }, bitmaskPseudo, buildBitmask, 'createGraphSvgView', ['城市与候选道路', '巡回状态 dp[mask][u]']);

  register('digit-dp', {
    coreIdea: '把上界拆成高位到低位的十进制序列，按贴界标记确定每一位的候选范围，用前导零标记区分占位零和实际数位，并缓存后续候选范围相同的自由状态。',
    complexity: complexity('O(d)', 'O(10d)', 'O(10d)', 'O(d)',
      'd 为十进制位数，脱离上界后每个位置至多缓存两种前导零状态。'),
    presets: [
      { id: 'leading-zero', label: '典型 · 上界 105', input: { upper: 105 } },
      { id: 'all-nines', label: '边界 · 全 9 上界 999', input: { upper: 999 } },
      { id: 'single-digit', label: '边界 · 个位数上界 7', input: { upper: 7 } },
      { id: 'zero-upper', label: '边界 · 上界 0 无正整数', input: { upper: 0 } }
    ],
    inputSpec: { mode: 'preset-with-params', fields: [numberField('upper', '上界 N', 0, maxUpperBound)] },
    cpp: template(['<array>', '<cassert>', '<string>', '<vector>'],
      ['0 是合法的缓存值，用 −1 标记尚无结果的自由状态。'], `#include <array>
#include <cassert>
#include <string>
#include <vector>

int count_without_zero(int upper) {
    const std::string digits = std::to_string(upper);
    const int n = static_cast<int>(digits.size());
    std::vector<std::array<int, 2>> memo(n, std::array<int, 2>{-1, -1});
    auto dfs = [&](auto&& self, int pos, bool limit, bool lead) -> int {
        if (pos == n) return lead ? 0 : 1;
        if (!limit && memo[pos][lead] != -1) return memo[pos][lead];
        const int current = digits[pos] - '0';
        const int cap = limit ? current : 9;
        int total = 0;
        for (int d = 0; d <= cap; ++d) {
            if (d == 0 && !lead) continue;
            total += self(self, pos + 1, limit && d == current, lead && d == 0);
        }
        if (!limit) memo[pos][lead] = total;
        return total;
    };
    return dfs(dfs, 0, true, true);
}

int main() {
    assert(count_without_zero(0) == 0 && count_without_zero(7) == 7);
    assert(count_without_zero(105) == 90);
    assert(count_without_zero(999) == 819);
    return 0;
}`),
    python: template(['内置 dict', 'tuple'], ['按 (pos, lead) 缓存自由状态，贴界状态继续沿上界搜索。'],
      `def count_without_zero(upper: int) -> int:
    digits = [int(d) for d in str(upper)]
    memo: dict[tuple[int, bool], int] = {}

    def dfs(pos: int, limit: bool, lead: bool) -> int:
        if pos == len(digits):
            return 0 if lead else 1
        key = (pos, lead)
        if not limit and key in memo:
            return memo[key]
        cap = digits[pos] if limit else 9
        total = 0
        for d in range(cap + 1):
            if d == 0 and not lead:
                continue
            total += dfs(pos + 1, limit and d == digits[pos], lead and d == 0)
        if not limit:
            memo[key] = total
        return total

    return dfs(0, True, True)

if __name__ == "__main__":
    assert count_without_zero(0) == 0 and count_without_zero(7) == 7
    assert count_without_zero(105) == 90
    assert count_without_zero(999) == 819`),
    scenarios: [
      scenario('禁用数位统计', '区间计数', '每一位的候选可依据禁用集合直接筛选', '统计指定编号范围内实际数位不含 0 的正整数。'),
      scenario('相邻数位限制', '扩展状态', '后一位是否合法取决于上一位实际数位', '增加上一位状态，统计上界内所有相邻数字不同的数。'),
      scenario('数位和取模', '余数状态', '每添加一位只需增量更新当前余数', '统计数位和是 3 的倍数且位于给定区间的正整数。')
    ],
    keyTakeaway: '贴界决定当前位上限，前导零决定当前位是否已经进入实际数字，两者独立更新。',
    pitfalls: [
      '一旦脱离上界，后续状态不能因某一位碰巧等于上界对应位而重新贴界。',
      '占位用的前导零可以通过，所有位都是占位零时要按题意排除数值 0。',
      '缓存键省略 limit 的前提是只读写 limit = 0 的状态。'
    ]
  }, digitPseudo, buildDigit, 'createArrayBarView', ['上界各位与当前前缀', '自由状态缓存 memo[pos][lead]']);
})(window);

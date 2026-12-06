(function (global) {
  'use strict';

  const CSLab = global.CSLab;
  if (!CSLab) return;

  const maxSteps = 2000;
  const stepLimit = Symbol('stepLimit');
  const maxStringLength = 24;
  const maxTreeNodes = 15;
  const maxGraphNodes = 10;

  function register(id, detail, pseudoCode, build, views) {
    CSLab.registerTopic({ ...CSLab.getTopicIndexEntry(id), ...detail });
    CSLab.registerAlgoVisualizer(id, {
      buildFrames(input, options = {}) {
        const limit = Number.isSafeInteger(options.maxSteps) ?
          Math.max(0, Math.min(maxSteps, options.maxSteps)) : maxSteps;
        const tape = { topicId: id, pseudoCode: pseudoCode.slice(), frames: [], truncated: false };
        function emit(line, explanation, stageState, auxState, tone = 'info') {
          // 第 0 帧是初始态，熔断从第一次状态推进开始计数。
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
        return createStage(host, ctx.primitives, views);
      }
    });
  }

  function createStage(host, primitives, views) {
    const panels = views.map(({ key, view, label, options }) => {
      const section = document.createElement('section');
      const heading = document.createElement('h4');
      heading.textContent = label;
      section.appendChild(heading);
      host.appendChild(section);
      const diagram = view === 'TreeSvg' || view === 'GraphSvg';
      const plot = diagram ? document.createElement('div') : section;
      if (diagram) {
        section.appendChild(plot);
        plot.style.minWidth = '26rem';
        section.style.overflowX = 'auto';
      }
      const primitive = primitives['create' + view + 'View'](plot, { label, ...options });
      const scroll = diagram ? section : plot.lastElementChild;
      if (view === 'MatrixTable') scroll.style.maxHeight = '18rem';
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', label);
      return { key, primitive, section, scroll };
    });
    return {
      render(snapshot) {
        panels.forEach(({ key, primitive, scroll }) => {
          const state = snapshot[key];
          primitive.render(state);
          const current = state.activeCell ? scroll.querySelector('td[data-state="active"]') :
            state.items ? scroll.querySelector('li[data-state="active"]') : null;
          if (current) reveal(scroll, current);
        });
      },
      destroy() {
        panels.forEach(({ primitive, section }) => {
          primitive.destroy();
          section.remove();
        });
      }
    };
  }

  function reveal(scroll, current) {
    const outer = scroll.getBoundingClientRect();
    const inner = current.getBoundingClientRect();
    const right = outer.left + scroll.clientWidth;
    const bottom = outer.top + scroll.clientHeight;
    if (inner.left < outer.left) scroll.scrollLeft -= outer.left - inner.left;
    else if (inner.right > right) scroll.scrollLeft += inner.right - right;
    if (inner.top < outer.top) scroll.scrollTop -= outer.top - inner.top;
    else if (inner.bottom > bottom) scroll.scrollTop += inner.bottom - bottom;
  }

  function variables(values, active) {
    return Object.entries(values).map(([name, value]) => ({
      name, value: String(value ?? '—'), highlight: name === active
    }));
  }

  function matrix(values, rowHeaders, colHeaders, activeCell, sourceCells) {
    return {
      rowHeaders, colHeaders, activeCell, sourceCells,
      cells: values.map(row => row.map(value => ({ text: value ?? '—' })))
    };
  }

  function indices(length) {
    return Array.from({ length }, (_, i) => i);
  }

  function sequence(chars, active, markers = {}, ranges = []) {
    return {
      items: chars.map((char, i) => ({ value: char === ' ' ? '␠' : char, state: i === active ? 'active' : 'default' })),
      pointers: Object.entries(markers).filter(([, i]) => i >= 0 && i < chars.length)
        .map(([label, index]) => ({ label, index })),
      ranges
    };
  }

  function range(start, end, label, role = 'window') {
    return { start, end, label, role };
  }

  function graphNode(id, label, x, y) {
    return { id: String(id), label, x, y };
  }

  function graphEdge(index, u, v) {
    return { id: String(index), u: String(u), v: String(v) };
  }

  function readEdges(pairs, n, split = 0) {
    if (!Array.isArray(pairs) || pairs.length > n * n) throw new Error('边列表的规模无效。');
    const seen = new Set();
    return pairs.map((pair, index) => {
      if (!Array.isArray(pair) || pair.length !== 2) throw new Error('每条边须包含两个端点。');
      const u = integer(pair[0], 0, split ? split - 1 : n - 1, '起点');
      const v = integer(pair[1], split, n - 1, '终点');
      const edge = graphEdge(index, u, v);
      const key = u + ',' + v;
      if (seen.has(key)) throw new Error('边列表不可包含重复边。');
      seen.add(key);
      return edge;
    });
  }

  function integer(value, min, max, label) {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new Error(`${label}须为 ${min} 至 ${max} 的整数。`);
    }
    return value;
  }

  function oneOf(value, choices, label) {
    if (!choices.includes(value)) throw new Error(label + '须选择有效选项。');
    return value;
  }

  function stringChars(value, label, min = 1) {
    if (typeof value !== 'string') throw new Error(label + '须为字符串。');
    const chars = Array.from(value);
    integer(chars.length, min, maxStringLength, label + '长度');
    return chars;
  }

  function stringField(key, label, minLen) {
    return { key, label, type: 'string', minLen, maxLen: maxStringLength, hint: '按 Unicode 码点计数' };
  }

  function numberField(key, label, minVal, maxVal) {
    return { key, label, type: 'number', minVal, maxVal };
  }

  function selectField(key, label, choices) {
    return { key, label, type: 'select', choices };
  }

  function preset(id, label, input) {
    return { id, label, input };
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

  const kmpPseudo = [
    '准备主串 text、模式串 pattern 和前缀函数 pi',
    '令 pi[0] ← 0，准备计算其余模式位置',
    '比较 pattern[k] 与 pattern[j]',
    '模式串内部失配且 j > 0 时，令 j ← pi[j − 1]',
    '若相等则令 j ← j + 1，记录 pi[k] ← j',
    '从左向右扫描主串，比较 text[i] 与 pattern[j]',
    '失配且 j > 0 时，固定 i 并令 j ← pi[j − 1]',
    '相等则令 j ← j + 1，扫描继续向右',
    '若 j == m，记录 i − m + 1 并退回 pi[m − 1]',
    '输出所有匹配起点'
  ];

  function buildKmp({ text, pattern }, emit) {
    const haystack = stringChars(text, '主串', 0);
    const needle = stringChars(pattern, '模式串');
    const m = needle.length;
    const pi = Array(m).fill(null);
    const hits = [];
    let j = 0;

    function show(line, explanation, { i, k, source, matching = false, tone } = {}) {
      const lastHit = hits[hits.length - 1];
      const shownHits = lastHit === undefined ? [] : [range(lastHit, lastHit + m - 1, '最近命中', 'sorted')];
      emit(line, explanation, {
        text: sequence(haystack, i, { i }, shownHits),
        pattern: sequence(needle, matching ? j : k, matching ? { j } : { k, j }),
        pi: matrix([needle, pi], ['pattern[k]', 'next / pi[k]'], indices(m),
          k !== undefined ? [1, k] : source !== undefined ? [1, source] : undefined,
          k !== undefined && source !== undefined ? [[1, source]] : [])
      }, {
        variables: variables({ i, k, j, '匹配起点': hits.join('、') || '—' }, matching ? 'i' : 'j')
      }, tone);
    }

    show(1, '先计算模式串的前缀函数，再用它指导主串扫描。');
    pi[0] = 0;
    show(2, '单字符前缀没有非空真前后缀，因此 pi[0] 为 0。', { k: 0 });
    for (let k = 1; k < m; k += 1) {
      show(3, `比较模式串下标 ${k} 与 ${j} 的字符以尝试延长已知前后缀。`, { k });
      while (j > 0 && needle[k] !== needle[j]) {
        const source = j - 1;
        j = pi[source];
        show(4, `前后缀无法延长，候选长度从 ${source + 1} 缩为 pi[${source}] = ${j} 后继续比较。`, { k, source });
      }
      if (needle[k] === needle[j]) j += 1;
      pi[k] = j;
      show(5, `记录 pi[${k}] = ${j} 作为当前前缀的最长公共真前后缀长度。`, { k });
    }

    j = 0;
    for (let i = 0; i < haystack.length; i += 1) {
      show(6, `比较主串下标 ${i} 和模式串下标 ${j} 的字符。`, { i, matching: true });
      while (j > 0 && haystack[i] !== needle[j]) {
        const source = j - 1;
        j = pi[source];
        show(7, `失配时主串停在 i = ${i}，模式串从 ${source + 1} 跳到 pi[${source}] = ${j}。`,
          { i, source, matching: true });
      }
      if (haystack[i] === needle[j]) {
        j += 1;
        show(8, `字符相等，已匹配的模式前缀长度增长到 ${j}。`, { i, matching: true });
      } else {
        show(6, `模式首字符失配，从主串下标 ${i + 1} 继续扫描。`, { i, matching: true });
      }
      if (j === m) {
        const start = i - m + 1;
        hits.push(start);
        j = pi[m - 1];
        show(9, `记录匹配起点 ${start}，并把 j 设为 ${j} 以继续寻找重叠匹配。`,
          { i, source: m - 1, matching: true, tone: 'success' });
      }
    }
    show(10, hits.length ? `扫描完成，共找到 ${hits.length} 个匹配起点。` : '扫描完成，主串中没有完整匹配。',
      { i: haystack.length, matching: true, tone: hits.length ? 'success' : 'info' });
  }

  const hashBase = 1114113n;
  const hashMods = [1000000007n, 1000000009n];
  const hashPseudo = [
    '取进制 B 与双模 M₁、M₂，初始化 p⁰ = 1、h[0] = 0',
    '逐字符计算 pᵏ ← pᵏ⁻¹ × B mod M',
    '令 h[k] ← (h[k − 1] × B + 编码(s[k − 1])) mod M',
    '闭区间 [l, r] 的长度 len ← r − l + 1',
    'H(l, r) ← (h[r + 1] − h[l] × pˡᵉⁿ) mod M',
    '对比长度和两份哈希，报告指纹比较结果'
  ];

  function buildHash({ text, l1, r1, l2, r2 }, emit) {
    const chars = stringChars(text, '字符串');
    const n = chars.length;
    function interval(left, right, label) {
      const l = integer(left, 0, n - 1, label + '左端点');
      const r = integer(right, 0, n - 1, label + '右端点');
      if (l > r) throw new Error(label + '左端点须小于或等于右端点。');
      return { l, r, length: r - l + 1, label };
    }

    const a = interval(l1, r1, '区间 A');
    const b = interval(l2, r2, '区间 B');
    const powers = hashMods.map(() => [1n]);
    const hashes = hashMods.map(() => [0n]);
    let hashA;
    let hashB;

    function show(line, explanation, { k, row, sourceCells, selected, formula, result, tone } = {}) {
      emit(line, explanation, {
        text: sequence(chars, k === undefined ? undefined : k - 1, k === undefined ? {} : { 'k − 1': k - 1 },
          [a, b].filter(item => !selected || selected === item).map(item =>
            range(item.l, item.r, item.label, item === a ? 'window' : 'partition'))),
        table: matrix([powers[0], hashes[0], powers[1], hashes[1]].map(values =>
          indices(n + 1).map(index => values[index]?.toString())),
        ['pᵏ mod M₁', 'h₁[k]', 'pᵏ mod M₂', 'h₂[k]'], indices(n + 1),
        row === undefined ? undefined : [row, k], sourceCells)
      }, {
        variables: variables({
          '进制 B': hashBase, 'M₁': hashMods[0], 'M₂': hashMods[1], k,
          '区间 A': `[${a.l}, ${a.r}] · 长度 ${a.length}`,
          '区间 B': `[${b.l}, ${b.r}] · 长度 ${b.length}`,
          '公式代入': formula, 'A 的双哈希': hashA?.join('、'), 'B 的双哈希': hashB?.join('、'), '比较结果': result
        }, formula ? '公式代入' : '比较结果')
      }, tone);
    }

    show(1, '按两组模数分别从幂 p⁰ = 1 和空前缀 h[0] = 0 开始。');
    for (let k = 1; k <= n; k += 1) {
      const code = BigInt(chars[k - 1].codePointAt(0) + 1);
      hashMods.forEach((mod, j) => {
        powers[j][k] = powers[j][k - 1] * hashBase % mod;
      });
      show(2, `用前一项乘以进制 B，算出 p 的第 ${k} 次幂在两组模数下的余数。`,
        { k, row: 0, sourceCells: [[0, k - 1], [2, k - 1]] });
      hashMods.forEach((mod, j) => {
        hashes[j][k] = (hashes[j][k - 1] * hashBase + code) % mod;
      });
      show(3, `把编码 ${code} 接在前缀末尾，得到长度为 ${k} 的两组前缀哈希。`,
        { k, row: 1, sourceCells: [[1, k - 1], [3, k - 1]] });
    }

    function query(selected) {
      const { l, r, length, label } = selected;
      show(4, `${label}包含左右端点，其长度为 ${r} − ${l} + 1 = ${length}。`, { selected });
      const result = [];
      for (const [j, mod] of hashMods.entries()) {
        const prefix = hashes[j];
        const power = powers[j][length];
        const value = ((prefix[r + 1] - prefix[l] * power) % mod + mod) % mod;
        result.push(value.toString());
        const row = 2 * j + 1;
        show(5, `从 ${label}的右侧前缀中扣除移位后的左侧前缀，得到第 ${j + 1} 个模数下的指纹。`, {
          selected, k: r + 1, row, sourceCells: [[row, l], [row - 1, length]],
          formula: `(${prefix[r + 1]} − ${prefix[l]} × ${power}) mod ${mod} = ${value}`
        });
      }
      return result;
    }

    hashA = query(a);
    hashB = query(b);
    const equal = a.length === b.length && hashA.every((value, j) => value === hashB[j]);
    const result = equal ? '双哈希相同，仍有碰撞可能' :
      a.length !== b.length ? '子串不等长' : '子串指纹不同';
    show(6, equal ? '长度与两组指纹均相同，要求严格相等时还需逐字符核对。' :
      a.length !== b.length ? '两个区间长度不同，因此子串不相等。' : '两个区间的指纹不同，因此子串不相等。',
    { result, tone: equal ? 'success' : 'info' });
  }

  const manacherPseudo = [
    '在字符之间和两端插入分隔符，初始化 p、C、R',
    '若 i < R，取 mirror ← 2C − i 与初值 p[i] ← min(p[mirror], R − i)',
    '若 i ≥ R，从半径 0 开始',
    '向两侧比较字符，匹配时令 p[i] ← p[i] + 1',
    '若 i + p[i] > R，更新 C ← i、R ← i + p[i]',
    '按半径和并列策略维护最佳中心',
    '将最佳中心与半径映射为原串的回文区间'
  ];

  function buildManacher({ text, tie = 'left' }, emit) {
    const chars = stringChars(text, '预设字符串');
    oneOf(tie, ['left', 'right'], '并列策略');
    const separator = Symbol('separator');
    const transformed = [separator];
    chars.forEach(char => transformed.push(char, separator));
    const display = transformed.map(char => char === separator ? '＃' : char);
    const p = Array(transformed.length).fill(null);
    let C = 0;
    let R = 0;
    let bestCenter = 0;
    let bestRadius = 0;

    function show(line, explanation, { i, mirror, probe, tone } = {}) {
      const start = (bestCenter - bestRadius) / 2;
      const ranges = bestRadius ? [range(start, start + bestRadius - 1, '最长回文', 'sorted')] : [];
      const known = i !== undefined && p[i] > 0 ? [range(i - p[i], i + p[i], '当前回文')] : [];
      emit(line, explanation, {
        original: sequence(chars, undefined, {}, ranges),
        transformed: sequence(display, i, { i, mirror, C, R, 左: probe?.[0], 右: probe?.[1] }, known),
        radii: matrix([display, p], ['变换字符', 'p[i]'], indices(display.length),
          i === undefined ? undefined : [1, i], mirror === undefined ? [] : [[1, mirror]])
      }, {
        variables: variables({
          i, C, R, mirror, 'p[i]': p[i], '左右探针': probe?.join('、'),
          '最佳中心': bestCenter, '最长长度': bestRadius, '最长回文': chars.slice(start, start + bestRadius).join('')
        }, i === undefined ? '最长回文' : 'p[i]')
      }, tone);
    }

    show(1, '在原串的两端与相邻字符之间插入分隔符，使奇偶回文都能绕一个中心扩展。');
    for (let i = 0; i < transformed.length; i += 1) {
      const mirror = i < R ? 2 * C - i : undefined;
      p[i] = mirror === undefined ? 0 : Math.min(p[mirror], R - i);
      if (mirror === undefined) {
        show(3, `位置 ${i} 已到达或越过右边界 R = ${R}，从半径 0 开始。`, { i });
      } else {
        show(2, `镜像位置 ${mirror} 给出半径 ${p[mirror]}，在右边界内先复用 ${p[i]} 格。`, { i, mirror });
      }
      let left = i - p[i] - 1;
      let right = i + p[i] + 1;
      while (left >= 0 && right < transformed.length && transformed[left] === transformed[right]) {
        p[i] += 1;
        show(4, `两侧位置 ${left} 和 ${right} 的字符相同，半径扩展至 ${p[i]}。`,
          { i, probe: [left, right] });
        left -= 1;
        right += 1;
      }
      show(4, left < 0 || right >= transformed.length ? '下一次扩展将越界，当前半径已经确定。' :
        `两侧位置 ${left} 和 ${right} 的字符不同，停止扩展。`, { i, probe: [left, right] });
      if (i + p[i] > R) {
        C = i;
        R = i + p[i];
        show(5, `当前回文延伸得更远，将中心和右边界更新为 C = ${C} 与 R = ${R}。`, { i });
      }
      if (p[i] > bestRadius || (p[i] === bestRadius && tie === 'right')) {
        bestCenter = i;
        bestRadius = p[i];
        show(6, `按并列策略保留中心 ${bestCenter}，当前最长长度为 ${bestRadius}。`, { i });
      }
    }
    const start = (bestCenter - bestRadius) / 2;
    show(7, `最长回文从原串下标 ${start} 开始，共 ${bestRadius} 个字符。`, { i: bestCenter, tone: 'success' });
  }

  const lcaPseudo = [
    '确定带根树、查询点 u 和 v，准备深度与倍增表',
    '记录 depth[x] 和 up[x][0]，根的父节点设为根',
    '依次填入 up[x][k] ← up[up[x][k − 1]][k − 1]',
    '计算深度差，把差值拆成若干个 2 的幂',
    '按深度差中的置位把较深节点上移至同一深度',
    '若 u == v，当前节点即为 LCA',
    '从大到小检查 k，仅当两个 2ᵏ 级祖先不同时一起上跳',
    '两点的共同父节点就是 LCA'
  ];

  function buildLca({ parents, u, v }, emit) {
    if (!Array.isArray(parents)) throw new Error('预设须包含每个节点的父节点。');
    const n = integer(parents.length, 1, maxTreeNodes, '树节点数');
    function queryNode(value, label) {
      const node = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
      return integer(node, 0, n - 1, label);
    }

    const query = [queryNode(u, '查询点 u'), queryNode(v, '查询点 v')];
    const treeId = parents.join(',');
    const labels = indices(n);
    const children = labels.map(() => []);
    if (parents[0] !== -1) throw new Error('根节点 0 的父节点须标为 −1。');
    for (let x = 1; x < n; x += 1) {
      const parent = integer(parents[x], 0, n - 1, '父节点');
      if (x === parent) throw new Error('非根节点不能指向自身。');
      children[parent].push(x);
    }

    const order = [];
    function visit(x) {
      order.push(x);
      children[x].forEach(visit);
    }
    visit(0);
    if (order.length !== n) throw new Error('每个节点都须能沿父链到达根节点。');

    const depth = Array(n).fill(null);
    const columns = indices(Math.floor(Math.log2(n)) + 1);
    const up = labels.map(() => columns.map(() => null));
    const trails = [new Set(), new Set()];
    let answer;

    function show(line, explanation, { active, sources, k, diff, formula, tone } = {}) {
      function node(x) {
        const marks = [];
        if (x === query[0]) marks.push('u');
        if (x === query[1]) marks.push('v');
        if (x === answer) marks.push('LCA');
        const path = [trails[0].has(x) && '↑u', trails[1].has(x) && '↑v'].filter(Boolean).join('/');
        return {
          id: treeId + ':' + x, label: String(x), subLabel: `depth=${depth[x] ?? '—'}`,
          colorRole: x === answer ? 'highlight' : marks.length || active?.[0] === x ? 'active' : path ? 'highlight' : 'default',
          a11yBadge: marks.join('/') || undefined, edgeLabel: path || undefined,
          children: children[x].map(node)
        };
      }
      emit(line, explanation, {
        tree: node(0),
        up: matrix(up, labels, columns.map(column => `k=${column} · ${2 ** column} 步`), active, sources)
      }, {
        variables: variables({
          u: query[0], v: query[1], 'depth[u]': depth[query[0]], 'depth[v]': depth[query[1]],
          '初始深度差': diff, '深度差二进制': diff?.toString(2), k, '本步依据': formula, LCA: answer
        }, answer === undefined ? '本步依据' : 'LCA')
      }, tone);
    }

    function jump(side, to) {
      for (let x = query[side]; x !== to; x = up[x][0]) trails[side].add(x);
      query[side] = to;
    }

    show(1, `已选查询点 u = ${query[0]} 与 v = ${query[1]}，准备从根节点 0 建表。`);
    for (const x of order) {
      const parent = x === 0 ? 0 : parents[x];
      depth[x] = x === 0 ? 0 : depth[parent] + 1;
      up[x][0] = parent;
      show(2, `为节点 ${x} 记录深度 ${depth[x]} 与一步祖先 ${parent}。`, { active: [x, 0] });
    }
    for (const k of columns.slice(1)) {
      for (const x of labels) {
        const half = up[x][k - 1];
        up[x][k] = up[half][k - 1];
        show(3, `节点 ${x} 先跳到 ${half}，再走同样的步数到达 ${up[x][k]}。`, {
          active: [x, k], sources: [[x, k - 1], [half, k - 1]], k,
          formula: `up[${x}][${k}] = up[${half}][${k - 1}] = ${up[x][k]}`
        });
      }
    }

    const diff = Math.abs(depth[query[0]] - depth[query[1]]);
    const deeper = depth[query[0]] >= depth[query[1]] ? 0 : 1;
    const powers = columns.slice().reverse();
    show(4, `查询点的深度差为 ${diff}，对应二进制 ${diff.toString(2)}。`, { diff });
    for (const k of powers) {
      if ((diff & (1 << k)) === 0) continue;
      const from = query[deeper];
      const to = up[from][k];
      jump(deeper, to);
      show(5, `深度差的第 ${k} 位为 1，将较深一侧从 ${from} 上跳 ${2 ** k} 步至 ${to}。`,
        { diff, k, active: [from, k], formula: `up[${from}][${k}] = ${to}` });
    }

    if (query[0] === query[1]) {
      answer = query[0];
      show(6, `对齐后两个查询点在节点 ${answer} 相遇，因此该节点就是最近公共祖先。`, { diff, tone: 'success' });
      return;
    }
    for (const k of powers) {
      const [a, b] = query;
      const nextA = up[a][k];
      const nextB = up[b][k];
      const formula = `up[${a}][${k}] = ${nextA}，up[${b}][${k}] = ${nextB}`;
      if (nextA === nextB) {
        show(7, `两个 ${2 ** k} 步祖先同为 ${nextA}，保留当前位置以免越过答案。`,
          { k, diff, active: [a, k], sources: [[b, k]], formula });
      } else {
        jump(0, nextA);
        jump(1, nextB);
        show(7, `两个 ${2 ** k} 步祖先不同，查询点同步上跳至 ${nextA} 和 ${nextB}。`,
          { k, diff, active: [a, k], sources: [[b, k]], formula });
      }
    }
    const [a, b] = query;
    answer = up[a][0];
    jump(0, answer);
    jump(1, answer);
    show(8, `两侧再向上一步相遇于 ${answer}，即最近公共祖先。`,
      { diff, active: [a, 0], sources: [[b, 0]], tone: 'success' });
  }

  const sccPseudo = [
    '初始化时间戳、low 表、DFS 调用栈和 Tarjan 栈',
    '进入 DFS(u)，令 dfn[u] ← low[u] ← ++time 并将 u 入栈',
    '若 v 尚未访问，沿树边 u → v 递归',
    '树边递归返回后，令 low[u] ← min(low[u], low[v])',
    '若 v 已访问且在 Tarjan 栈中，令 low[u] ← min(low[u], dfn[v])',
    '若 v 已出 Tarjan 栈，跳过这条通向已确定分量的边',
    '若 dfn[u] == low[u]，从 Tarjan 栈弹出直到 u',
    '退出 DFS(u)，从下一个未访问顶点继续',
    '输出全部强连通分量'
  ];

  function buildScc({ size, edges: pairs, start = 'first' }, emit) {
    const n = integer(size, 1, maxGraphNodes, '图节点数');
    oneOf(start, ['first', 'last'], 'DFS 起始顺序');
    const ids = indices(n);
    const labels = ids.map(i => String.fromCharCode(65 + i));
    const edges = readEdges(pairs, n);
    const adjacency = ids.map(() => []);
    edges.forEach(edge => adjacency[edge.u].push(edge));
    const positions = ids.map(i => {
      const angle = 2 * Math.PI * i / n - Math.PI / 2;
      return graphNode(i, labels[i], n === 1 ? 0.5 : 0.5 + 0.42 * Math.cos(angle),
        n === 1 ? 0.5 : 0.48 + 0.41 * Math.sin(angle));
    });

    const dfn = Array(n).fill(null);
    const low = Array(n).fill(null);
    const group = Array(n).fill(null);
    const returned = Array(n).fill(false);
    const treeEdges = new Set();
    const calls = [];
    const stack = [];
    const inStack = new Set();
    const components = [];
    let time = 0;

    function show(line, explanation, { u, v, edge, kind, formula, tone } = {}) {
      const current = u === undefined ? undefined : [1, u];
      const source = v === undefined || v === u ? [] : [[line === 4 ? 1 : 0, v]];
      emit(line, explanation, {
        graph: {
          directed: true, weighted: false,
          nodes: positions.map((node, i) => ({
            ...node,
            state: group[i] !== null ? 'scc' : i === u ? 'active' : inStack.has(i) ? 'visiting' : 'default',
            badge: group[i] !== null ? `C${group[i]}` : dfn[i] === null ? undefined : `d${dfn[i]}/l${low[i]}`,
            sccGroup: group[i] ?? undefined
          })),
          edges: edges.map(item => ({
            ...item,
            state: treeEdges.has(item.id) ? 'tree' :
              item !== edge ? 'default' : line === 6 ? 'rejected' : 'relaxing',
            dashed: item === edge && !treeEdges.has(item.id)
          }))
        },
        table: matrix([dfn, low, group], ['dfn', 'low', '分量'], labels, current, source)
      }, {
        stack: stack.map(i => labels[i]),
        variables: variables({
          '当前点': labels[u], '当前边': edge && `${labels[u]} → ${labels[v]}`,
          '边类型': kind, '更新式': formula,
          'DFS 调用栈': calls.map(i => labels[i]).join(' → ') || '空',
          'Tarjan 在栈集合': ids.filter(i => inStack.has(i)).map(i => labels[i]).join('、') || '空',
          '分量数': components.length,
          '强连通分量': components.map((part, i) => `C${i + 1}{${part.map(x => labels[x]).join('、')}}`).join(' ')
        }, kind ? '边类型' : '当前点')
      }, tone);
    }

    function dfs(u) {
      dfn[u] = low[u] = ++time;
      calls.push(u);
      stack.push(u);
      inStack.add(u);
      show(2, `访问 ${labels[u]}，记录时间戳 ${time} 并压入 Tarjan 栈。`, { u });
      for (const edge of adjacency[u]) {
        const v = Number(edge.v);
        if (dfn[v] === null) {
          treeEdges.add(edge.id);
          show(3, `沿树边 ${labels[u]} → ${labels[v]} 进入尚未访问的顶点。`, { u, v, edge, kind: '树边' });
          dfs(v);
          const previous = low[u];
          low[u] = Math.min(previous, low[v]);
          show(4, `树边回溯时用子节点 ${labels[v]} 的 low 更新 ${labels[u]} 的 low。`,
            { u, v, edge, kind: '树边', formula: `min(${previous}, ${low[v]}) = ${low[u]}` });
        } else {
          const kind = !returned[v] ? '返祖边' : dfn[u] < dfn[v] ? '前向边' : '横叉边';
          if (inStack.has(v)) {
            const previous = low[u];
            low[u] = Math.min(previous, dfn[v]);
            show(5, `沿${kind}到达仍在 Tarjan 栈的 ${labels[v]}，用它的 dfn 更新 low。`,
              { u, v, edge, kind, formula: `min(${previous}, ${dfn[v]}) = ${low[u]}` });
          } else {
            show(6, `沿${kind}到达已出栈的 ${labels[v]}，保留当前 low。`, { u, v, edge, kind });
          }
        }
      }
      if (low[u] === dfn[u]) {
        const part = [];
        components.push(part);
        const id = components.length;
        show(7, `${labels[u]} 的 dfn 与 low 相等，从栈顶开始提取分量 C${id}。`, { u });
        let v;
        do {
          v = stack.pop();
          inStack.delete(v);
          group[v] = id;
          part.push(v);
          show(7, `将 ${labels[v]} 弹出并标为 C${id} 的成员。`, { u: v, tone: 'success' });
        } while (v !== u);
      }
      calls.pop();
      returned[u] = true;
      show(8, `${labels[u]} 的 DFS 调用结束，返回上一层。`, { u: calls[calls.length - 1] });
    }

    show(1, '所有顶点尚未访问，依次从未访问的顶点启动 DFS。');
    for (const u of start === 'first' ? ids : ids.slice().reverse()) {
      if (dfn[u] === null) dfs(u);
    }
    show(9, `搜索完成，共划分出 ${components.length} 个强连通分量。`, { tone: 'success' });
  }

  const matchingPseudo = [
    '按预设区分左右部，初始化空匹配',
    '选一个尚未匹配的左部点，清空本轮右部访问标记',
    '沿未匹配边从左部考察右部点',
    '跳过本轮已考察的右部点，否则标记该点',
    '若右部点空闲，已找到一条增广路',
    '若右部点已匹配，沿匹配边回到原搭档递归腾位',
    '当前分支无空位时回退并继续尝试',
    '沿增广路同时翻转配对，匹配数加一',
    '若本轮找不到增广路，保留已有匹配',
    '输出最大匹配对数'
  ];

  function buildMatching({ left, right, edges: pairs, order = 'forward' }, emit) {
    const leftCount = integer(left, 1, maxGraphNodes - 1, '左部节点数');
    const rightCount = integer(right, 1, maxGraphNodes - leftCount, '右部节点数');
    oneOf(order, ['forward', 'reverse'], '左部扫描顺序');
    const total = leftCount + rightCount;
    const leftIds = indices(leftCount);
    const rightIds = indices(rightCount).map(i => i + leftCount);
    const edges = readEdges(pairs, total, leftCount);
    const adjacency = leftIds.map(() => []);
    edges.forEach((edge, i) => adjacency[edge.u].push(i));

    const positions = [
      ...leftIds.map((u, i) => graphNode(u, `L${i + 1}`, 0.12, leftCount === 1 ? 0.5 : i / (leftCount - 1))),
      ...rightIds.map((v, i) => graphNode(v, `R${i + 1}`, 0.88, rightCount === 1 ? 0.5 : 0.17 + 0.66 * i / (rightCount - 1)))
    ];
    const label = index => positions[index].label;
    const matchedEdge = Array(total).fill(null);
    const seen = new Set();
    const path = [];
    let count = 0;

    function show(line, explanation, { u, v, attempt, tone } = {}) {
      const pathEdges = new Set(path.map(step => step.edge));
      const pathText = path.length ? label(path[0].from) +
        path.map(step => (step.matched ? ' → ' : ' ⇢ ') + label(step.to)).join('') : '—';
      emit(line, explanation, {
        graph: {
          directed: false, weighted: false,
          nodes: positions.map((node, i) => ({
            ...node,
            state: i < leftCount ? 'group-a' : 'group-b',
            badge: [i === u || i === v ? '当前' : '', i >= leftCount && seen.has(i) ? '已查' : ''].filter(Boolean).join(' · ')
          })),
          edges: edges.map((edge, i) => ({
            ...edge,
            state: matchedEdge[edge.v] === i ? 'matched' : i === attempt || pathEdges.has(i) ? 'candidate' : 'default',
            dashed: matchedEdge[edge.v] !== i
          }))
        }
      }, {
        variables: variables({
          '当前左点': u === undefined ? undefined : label(u),
          '当前右点': v === undefined ? undefined : label(v),
          '已考察右点': [...seen].map(label).join('、') || '空',
          '交替路径': pathText,
          '匹配对数': count,
          '匹配列表': rightIds.filter(x => matchedEdge[x] !== null)
            .map(x => `${label(edges[matchedEdge[x]].u)} ↔ ${label(x)}`).join('、') || '空'
        }, path.length ? '交替路径' : '匹配对数')
      }, tone);
    }

    function dfs(u) {
      for (const edgeIndex of adjacency[u]) {
        const v = Number(edges[edgeIndex].v);
        if (matchedEdge[v] === edgeIndex) continue;
        show(3, `从 ${label(u)} 沿未匹配边试探 ${label(v)}。`, { u, v, attempt: edgeIndex });
        if (seen.has(v)) {
          show(4, `${label(v)} 在本轮已经考察过，跳过该右部点。`, { u, v, attempt: edgeIndex });
          continue;
        }
        seen.add(v);
        path.push({ edge: edgeIndex, from: u, to: v, matched: false });
        show(4, `将 ${label(v)} 加入本轮已考察的右部点集合。`, { u, v });
        if (matchedEdge[v] === null) {
          show(5, `${label(v)} 当前空闲，从左部起点到这里形成一条增广路。`, { u, v });
          return true;
        }

        const oldEdge = matchedEdge[v];
        const owner = Number(edges[oldEdge].u);
        path.push({ edge: oldEdge, from: v, to: owner, matched: true });
        show(6, `${label(v)} 已与 ${label(owner)} 配对，沿匹配边返回请它尝试腾位。`, { u: owner, v });
        if (dfs(owner)) return true;
        path.pop();
        path.pop();
        show(7, `${label(owner)} 未能腾出位置，退回 ${label(u)} 检查其他邻点。`, { u, v });
      }
      return false;
    }

    show(1, '左部点和右部点已分开，初始所有边都未匹配。');
    for (const u of order === 'forward' ? leftIds : leftIds.slice().reverse()) {
      seen.clear();
      path.length = 0;
      show(2, `从尚未匹配的 ${label(u)} 开始新一轮搜索。`, { u });
      if (dfs(u)) {
        // 每个右点的新搭档一次确定，再为整个匹配生成快照。
        for (const step of path) {
          if (!step.matched) matchedEdge[step.to] = step.edge;
        }
        count += 1;
        show(8, `翻转整条增广路上的配对，匹配对数增长到 ${count}。`, { u, tone: 'success' });
      } else {
        show(9, `从 ${label(u)} 找不到增广路，保留已有的 ${count} 对匹配。`, { u, tone: 'warn' });
      }
    }
    seen.clear();
    path.length = 0;
    show(10, `全部左部点都已处理，最大匹配共有 ${count} 对。`, { tone: 'success' });
  }

  register('kmp', {
    coreIdea: 'pi[k] 记录以 k 结尾的模式前缀的最长公共真前后缀长度，失配时沿这条前后缀链重用已经比较过的字符。',
    complexity: complexity('O(n + m)', 'O(n + m)', 'O(n + m)', 'O(m)',
      'n 和 m 分别为主串和模式串的长度，空间不计输出的匹配位置。'),
    presets: [
      preset('fallback', '重叠前后缀 · 多级回退', { text: 'ababaxababababaca', pattern: 'ababaca' }),
      preset('no-match', '无匹配 · 末字符不同', { text: 'abcabc', pattern: 'abd' }),
      preset('single', '边界 · 单字符', { text: '界', pattern: '界' }),
      preset('equal', '边界 · 全相等与重叠命中', { text: 'aaaaa', pattern: 'aaa' })
    ],
    inputSpec: { mode: 'custom-and-preset', fields: [
      stringField('text', '主串 text', 0), stringField('pattern', '模式串 pattern', 1)
    ] },
    cpp: template(['<cassert>', '<string>', '<vector>'],
      ['std::u32string 的索引按 Unicode 码点计算。'], `#include <cassert>
#include <string>
#include <vector>

std::vector<int> kmp(const std::u32string& text, const std::u32string& pattern) {
    if (pattern.empty()) return {};
    const int m = static_cast<int>(pattern.size());
    std::vector<int> pi(m, 0);
    // 失配时沿已经求出的前后缀链缩短候选。
    for (int i = 1, j = 0; i < m; ++i) {
        while (j > 0 && pattern[i] != pattern[j]) j = pi[j - 1];
        if (pattern[i] == pattern[j]) ++j;
        pi[i] = j;
    }

    std::vector<int> hits;
    for (int i = 0, j = 0; i < static_cast<int>(text.size()); ++i) {
        while (j > 0 && text[i] != pattern[j]) j = pi[j - 1];
        if (text[i] == pattern[j]) ++j;
        if (j == m) {
            hits.push_back(i - m + 1);
            j = pi[m - 1];  // 保留后缀以继续寻找重叠匹配。
        }
    }
    return hits;
}

int main() {
    assert(kmp(U"ababaxababababaca", U"ababaca") == std::vector<int>({10}));
    assert(kmp(U"abcabc", U"abd").empty());
    assert(kmp(U"aaaaa", U"aaa") == std::vector<int>({0, 1, 2}));
    return 0;
}`),
    python: template(['内置 str', 'list[int]'],
      ['长度大于主串的模式也可以直接扫描，返回空列表。'], `def kmp(text: str, pattern: str) -> list[int]:
    if not pattern:
        return []
    pi = [0] * len(pattern)
    j = 0
    for i in range(1, len(pattern)):
        while j > 0 and pattern[i] != pattern[j]:
            j = pi[j - 1]
        if pattern[i] == pattern[j]:
            j += 1
        pi[i] = j

    # 主串下标始终向右推进，失配只调整 j。
    hits: list[int] = []
    j = 0
    for i, char in enumerate(text):
        while j > 0 and char != pattern[j]:
            j = pi[j - 1]
        if char == pattern[j]:
            j += 1
        if j == len(pattern):
            hits.append(i - len(pattern) + 1)
            j = pi[j - 1]
    return hits


if __name__ == "__main__":
    assert kmp("ababaxababababaca", "ababaca") == [10]
    assert kmp("abcabc", "abd") == []
    assert kmp("aaaaa", "aaa") == [0, 1, 2]`),
    scenarios: [
      scenario('日志关键字定位', '文本检索', '扫描时主串位置单调递增。', '定位长日志中每一次 ERROR 的起始位置。'),
      scenario('保留重叠的模式计数', '序列分析', '命中后仍可利用模式串的真后缀。', '在 aaaaa 中找到三处 aaa。'),
      scenario('单模式分块扫描', '流式处理', '同一模式的前缀表可复用，只需跨块保留匹配长度。', '检查分块读入的文本中是否有跨块分隔符。')
    ],
    keyTakeaway: '失配时保留已匹配的最长可复用后缀，主串下标始终向右走。',
    pitfalls: ['这里的 next 就是 pi，按照 0 起点定义回退至 pi[j − 1]。', '找全匹配时，命中后的 j 仍须沿前缀表回退以处理重叠。']
  }, kmpPseudo, buildKmp, [
    { key: 'text', view: 'ArrayBar', label: '主串 text' },
    { key: 'pattern', view: 'ArrayBar', label: '模式串 pattern' },
    { key: 'pi', view: 'MatrixTable', label: 'next（前缀函数 pi）' }
  ]);

  register('string-hash', {
    coreIdea: '把字符编码视为进制数的各位并保存模下前缀，查询时用对应的幂对齐后扣除区间之前的前缀。',
    complexity: complexity('预处理 O(n)，查询 O(1)', '预处理 O(n)，查询 O(1)',
      '预处理 O(n)，查询 O(1)', 'O(n)',
      '以固定基数和两个固定质数取模，区间比较只读取常数个前缀值和幂。'),
    presets: [
      preset('equal', '相等 · 两处 abra', { text: 'abracadabra', l1: 0, r1: 3, l2: 7, r2: 10 }),
      preset('unequal', '同长度 · 指纹不同', { text: 'banana', l1: 0, r1: 2, l2: 2, r2: 4 }),
      preset('sizes', '不同长度 · 前缀与整串', { text: 'level', l1: 0, r1: 2, l2: 0, r2: 4 }),
      preset('boundary', '边界 · 比较首尾单字符', { text: '汉字串汉', l1: 0, r1: 0, l2: 3, r2: 3 })
    ],
    inputSpec: { mode: 'custom-and-preset', fields: [
      stringField('text', '字符串', 1),
      numberField('l1', 'A 左端点（从 0 起）', 0, maxStringLength - 1),
      numberField('r1', 'A 右端点（含）', 0, maxStringLength - 1),
      numberField('l2', 'B 左端点（从 0 起）', 0, maxStringLength - 1),
      numberField('r2', 'B 右端点（含）', 0, maxStringLength - 1)
    ] },
    cpp: template(['<array>', '<cassert>', '<string>', '<vector>'],
      ['两个模数都在 10⁹ 量级，余数相乘可用 long long 精确计算。'], `#include <array>
#include <cassert>
#include <string>
#include <vector>

class RollingHash {
    using Digest = std::array<long long, 2>;
    static constexpr long long base = 1114113;
    static constexpr Digest mods{1000000007, 1000000009};
    std::vector<Digest> powers, prefix;

public:
    explicit RollingHash(const std::u32string& text)
        : powers(text.size() + 1), prefix(text.size() + 1) {
        powers[0] = {1, 1};
        for (int k = 1; k <= static_cast<int>(text.size()); ++k) {
            const long long code = static_cast<long long>(text[k - 1]) + 1;
            for (int j = 0; j < 2; ++j) {
                powers[k][j] = powers[k - 1][j] * base % mods[j];
                prefix[k][j] = (prefix[k - 1][j] * base + code) % mods[j];
            }
        }
    }

    // 约定区间从 0 起算且包含两端，调用前确认端点合法。
    Digest hash(int left, int right) const {
        const int len = right - left + 1;
        Digest value{};
        for (int j = 0; j < 2; ++j) {
            const long long removed = prefix[left][j] * powers[len][j] % mods[j];
            value[j] = (prefix[right + 1][j] - removed + mods[j]) % mods[j];
        }
        return value;
    }
};

int main() {
    const RollingHash word(U"abracadabra");
    assert(word.hash(0, 3) == word.hash(7, 10));
    assert(word.hash(0, 2) != word.hash(3, 5));
    assert(word.hash(0, 0) == word.hash(10, 10));
    return 0;
}`),
    python: template(['内置 int', 'list', 'tuple'],
      ['Python 的正模运算会把负差值归一化为非负余数。'], `class RollingHash:
    base = 1114113
    mods = (1000000007, 1000000009)

    def __init__(self, text: str) -> None:
        self.powers = [[1] for _ in self.mods]
        self.prefix = [[0] for _ in self.mods]
        for char in text:
            code = ord(char) + 1
            for j, mod in enumerate(self.mods):
                self.powers[j].append(self.powers[j][-1] * self.base % mod)
                self.prefix[j].append((self.prefix[j][-1] * self.base + code) % mod)

    def hash(self, left: int, right: int) -> tuple[int, int]:
        # 扣除左前缀时先乘以子串长度对应的幂。
        length = right - left + 1
        first, second = (
            (h[right + 1] - h[left] * p[length]) % mod
            for h, p, mod in zip(self.prefix, self.powers, self.mods)
        )
        return first, second


if __name__ == "__main__":
    word = RollingHash("abracadabra")
    assert word.hash(0, 3) == word.hash(7, 10)
    assert word.hash(0, 2) != word.hash(3, 5)
    assert word.hash(0, 0) == word.hash(10, 10)`),
    scenarios: [
      scenario('批量子串比较', '文本算法', '一次预处理后可以用常数次运算比较区间。', '比较同一份长文档中多组固定长度的片段。'),
      scenario('重复片段筛查', '序列分析', '用双哈希在逐字符复核前筛掉不同片段。', '把定长窗口按指纹归入候选组再去重。'),
      scenario('最长公共前缀查询', '索引', '等长前缀可快速比较，适合与二分结合。', '在给定两个后缀起点后定位首次不同的位置。')
    ],
    keyTakeaway: '用幂对齐并扣除区间前的前缀，便能以 O(1) 得到子串指纹。',
    pitfalls: ['闭区间查询应取 h[r + 1]，并把负差值归一化到模数范围。', '双哈希可以降低碰撞风险，严格相等还需比较长度与原字符。']
  }, hashPseudo, buildHash, [
    { key: 'text', view: 'ArrayBar', label: '字符串与查询区间' },
    { key: 'table', view: 'MatrixTable', label: '幂表与前缀哈希' }
  ]);

  register('manacher', {
    coreIdea: '插入分隔符统一奇偶中心，借助当前最右回文中心的镜像位置，复用已经验证的半径。',
    complexity: complexity('O(n)', 'O(n)', 'O(n)', 'O(n)',
      '回文右边界只向右推进，每个位置的镜像初始化和失败比较都只花常数时间。'),
    presets: [
      preset('same', '边界 · 全相同字符', { text: 'aaaaaa', tie: 'left' }),
      preset('even', '偶数回文 · abba', { text: 'zabbax', tie: 'left' }),
      preset('mixed', '奇偶混合 · bacab 与 abba', { text: 'abacabbad', tie: 'left' }),
      preset('tie', '并列最长 · bab 与 aba', { text: 'babad', tie: 'left' })
    ],
    inputSpec: { mode: 'preset-with-params', fields: [
      selectField('tie', '并列最长时取', [{ value: 'left', label: '最左' }, { value: 'right', label: '最右' }])
    ] },
    cpp: template(['<algorithm>', '<cassert>', '<string>', '<utility>', '<vector>'],
      ['使用 −1 作为分隔符，规避与原字符混淆。'], `#include <algorithm>
#include <cassert>
#include <string>
#include <utility>
#include <vector>

std::pair<int, int> longest_palindrome(const std::u32string& text, bool rightmost = false) {
    std::vector<int> expanded{-1};
    for (char32_t ch : text) {
        expanded.push_back(static_cast<int>(ch));
        expanded.push_back(-1);
    }
    const int n = static_cast<int>(expanded.size());
    std::vector<int> p(n, 0);
    int center = 0, right = 0, best = 0;
    for (int i = 0; i < n; ++i) {
        // 镜像只保证已知右边界内的部分。
        if (i < right) p[i] = std::min(p[2 * center - i], right - i);
        while (i - p[i] - 1 >= 0 && i + p[i] + 1 < n
               && expanded[i - p[i] - 1] == expanded[i + p[i] + 1]) {
            ++p[i];
        }
        if (i + p[i] > right) {
            center = i;
            right = i + p[i];
        }
        if (p[i] > p[best] || (rightmost && p[i] == p[best])) best = i;
    }
    return {(best - p[best]) / 2, p[best]};
}

int main() {
    assert(longest_palindrome(U"aaaaaa") == std::make_pair(0, 6));
    assert(longest_palindrome(U"zabbax") == std::make_pair(1, 4));
    assert(longest_palindrome(U"babad", true) == std::make_pair(1, 3));
    return 0;
}`),
    python: template(['内置 list[int]', 'min'],
      ['返回值依次是原串起点和字符数，可直接生成切片。'], `def longest_palindrome(text: str, rightmost: bool = False) -> tuple[int, int]:
    expanded = [-1]
    for ch in text:
        expanded.extend((ord(ch), -1))
    p = [0] * len(expanded)
    center = right = best = 0
    for i in range(len(expanded)):
        if i < right:
            p[i] = min(p[2 * center - i], right - i)
        while (i - p[i] - 1 >= 0 and i + p[i] + 1 < len(expanded)
               and expanded[i - p[i] - 1] == expanded[i + p[i] + 1]):
            p[i] += 1
        if i + p[i] > right:
            center, right = i, i + p[i]
        if p[i] > p[best] or (rightmost and p[i] == p[best]):
            best = i
    # 半径等于原串长度，左侧分隔符位置折半得到起点。
    return (best - p[best]) // 2, p[best]


if __name__ == "__main__":
    assert longest_palindrome("aaaaaa") == (0, 6)
    assert longest_palindrome("zabbax") == (1, 4)
    assert longest_palindrome("babad", True) == (1, 3)`),
    scenarios: [
      scenario('找最长镜像片段', '文本分析', '同时扫描奇数与偶数长度的回文。', '在输入串中定位最长连续回文的起止位置。'),
      scenario('统计回文子串', '字符串计数', '每个中心的最大半径还包含同中心的较短回文。', '由所有中心的半径统计字符串中回文区间的数量。'),
      scenario('批量区间回文判定', '区间查询', '预处理后可用区间中心和半径直接判断。', '反复判断同一文本中给出的字符区间是否对称。')
    ],
    keyTakeaway: '右边界内先借用镜像半径，随后只比较还需要验证的字符。',
    pitfalls: ['镜像初值至多为 R − i，超过右边界的部分须重新比较。', '变换串的起点要折半映射，原串回文长度等于最终半径。']
  }, manacherPseudo, buildManacher, [
    { key: 'original', view: 'ArrayBar', label: '原串与当前最长回文' },
    { key: 'transformed', view: 'ArrayBar', label: '插入分隔符后的字符序列' },
    { key: 'radii', view: 'MatrixTable', label: '回文半径 p[i]' }
  ]);

  const lcaNodes = indices(9);
  register('lca', {
    coreIdea: '预存每个节点距离为 2 的幂的祖先，先消除深度差，再在相同深度同步上跳直到 LCA 的下一层。',
    complexity: complexity('建表 O(n log n)，同点查询 O(1)', '建表 O(n log n)，查询 O(log n)',
      '建表 O(n log n)，查询 O(log n)', 'O(n log n)',
      '同点查询在进入倍增比较前即可结束，建表后可重复查询。'),
    microTips: [{
      id: 'binary-lifting',
      title: '前置微提示 · 二进制倍增',
      summary: '预先把若干次向父节点上移合并成 2 的幂次跳跃。',
      bullets: [
        'up[u][0] 是父节点，up[u][k] 由两次 2ᵏ⁻¹ 步跳跃合成。',
        '深度差 13 的二进制为 1101，可以分三次向上跳 8、4、1 步。'
      ],
      codeHint: '(diff & (1 << k)) != 0'
    }],
    presets: [
      preset('same-depth', '同深度 · 同一子树的两点', { parents: [-1, 0, 0, 1, 1, 2, 2, 3, 5], u: 3, v: 4 }),
      preset('ancestor', '祖先关系 · 深度对齐后重合', { parents: [-1, 0, 1, 2, 2, 0, 5, 3, 7], u: 2, v: 8 }),
      preset('deep-branches', '跨深分支 · 对齐后同步跳跃', { parents: [-1, 0, 0, 1, 3, 4, 2, 6, 5], u: 8, v: 7 })
    ],
    inputSpec: { mode: 'preset-with-params', fields: [
      selectField('u', '查询点 u', lcaNodes), selectField('v', '查询点 v', lcaNodes)
    ] },
    cpp: template(['<cassert>', '<utility>', '<vector>'],
      ['节点从 0 起编号，建表时用根作为自己的祖先。'], `#include <cassert>
#include <utility>
#include <vector>

class Lca {
    std::vector<int> depth;
    std::vector<std::vector<int>> up;

    static int columns(int n) {
        int levels = 1;
        while ((1LL << levels) <= n) ++levels;
        return levels;
    }

public:
    explicit Lca(const std::vector<int>& parents)
        : depth(parents.size()), up(parents.size(), std::vector<int>(columns(static_cast<int>(parents.size())))) {
        const int n = static_cast<int>(parents.size());
        std::vector<std::vector<int>> children(n);
        for (int v = 1; v < n; ++v) children[parents[v]].push_back(v);
        std::vector<int> stack{0};
        while (!stack.empty()) {
            const int u = stack.back();
            stack.pop_back();
            for (int v : children[u]) {
                depth[v] = depth[u] + 1;
                up[v][0] = u;
                stack.push_back(v);
            }
        }
        // 走两次长度相同的跳跃，得到翻倍后的祖先。
        for (int k = 1; k < static_cast<int>(up[0].size()); ++k) {
            for (int u = 0; u < n; ++u) up[u][k] = up[up[u][k - 1]][k - 1];
        }
    }

    int query(int u, int v) const {
        if (u == v) return u;
        if (depth[u] < depth[v]) std::swap(u, v);
        const int diff = depth[u] - depth[v];
        const int last = static_cast<int>(up[0].size()) - 1;
        for (int k = last; k >= 0; --k) {
            if (diff & (1LL << k)) u = up[u][k];
        }
        if (u == v) return u;
        for (int k = last; k >= 0; --k) {
            if (up[u][k] != up[v][k]) {
                u = up[u][k];
                v = up[v][k];
            }
        }
        return up[u][0];
    }
};

int main() {
    const Lca tree({-1, 0, 0, 1, 3, 4, 2, 6, 5});
    assert(tree.query(8, 7) == 0);
    assert(tree.query(8, 3) == 3);
    assert(tree.query(2, 2) == 2);
    return 0;
}`),
    python: template(['内置 int.bit_length', 'list[int]'],
      ['bit_length 给出覆盖深度差所需的倍增列数。'], `class Lca:
    def __init__(self, parents: list[int]) -> None:
        n = len(parents)
        self.levels = n.bit_length()
        self.depth = [0] * n
        self.up = [[0] * self.levels for _ in parents]
        children: list[list[int]] = [[] for _ in parents]
        for node in range(1, n):
            children[parents[node]].append(node)

        stack = [0]
        while stack:
            u = stack.pop()
            for v in children[u]:
                self.depth[v] = self.depth[u] + 1
                self.up[v][0] = u
                stack.append(v)

        for k in range(1, self.levels):
            for u in range(n):
                self.up[u][k] = self.up[self.up[u][k - 1]][k - 1]

    def query(self, u: int, v: int) -> int:
        if u == v:
            return u
        if self.depth[u] < self.depth[v]:
            u, v = v, u
        diff = self.depth[u] - self.depth[v]
        for k in range(self.levels - 1, -1, -1):
            if diff & (1 << k):
                u = self.up[u][k]
        if u == v:
            return u
        # 只有两个祖先仍不同时才同时上跳。
        for k in range(self.levels - 1, -1, -1):
            if self.up[u][k] != self.up[v][k]:
                u, v = self.up[u][k], self.up[v][k]
        return self.up[u][0]


if __name__ == "__main__":
    tree = Lca([-1, 0, 0, 1, 3, 4, 2, 6, 5])
    assert tree.query(8, 7) == 0
    assert tree.query(8, 3) == 3
    assert tree.query(2, 2) == 2`),
    scenarios: [
      scenario('树上距离查询', '树算法', '两点到 LCA 的深度差之和给出树路径的边数。', '查询树网中两个站点之间最短要经过几条边。'),
      scenario('目录共同上级', '层级结构', '带根树中最近公共祖先是两条根路径的最后交点。', '定位两个文件所在目录的最近公共上级目录。'),
      scenario('批量路径拆解', '树上查询', '可把一条树路径拆成两段向上路径来累计信息。', '维护根路径权值和并频繁查询任意两点之间的路径权值。')
    ],
    keyTakeaway: '先让两点处于同一深度，再同步跳到最近公共祖先的下一层。',
    pitfalls: ['需要先消除深度差才能同步上跳。', '两个候选祖先相同时应保留当前位置，避免跳过最近公共祖先。']
  }, lcaPseudo, buildLca, [
    { key: 'tree', view: 'TreeSvg', label: '根树、深度与查询路径' },
    { key: 'up', view: 'MatrixTable', label: '倍增表 up[u][k]' }
  ]);

  register('scc', {
    coreIdea: '在 DFS 中维护时间戳和可追溯的最早时间戳，结合 Tarjan 栈一次取出一个极大互达顶点集合。',
    complexity: complexity('O(V + E)', 'O(V + E)', 'O(V + E)', 'O(V)',
      '每条有向边扫描一次，额外空间不计邻接表及输出分量。'),
    presets: [
      preset('cross-edges', '多分量 · 含返祖、横叉与前向边', {
        size: 7, start: 'first',
        edges: [[0, 1], [1, 0], [0, 2], [2, 1], [2, 5], [5, 6], [6, 5], [0, 3], [3, 4], [4, 3], [4, 5], [0, 6]]
      }),
      preset('dag', '无环图 · 每点独立成分量', {
        size: 5, start: 'first', edges: [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4]]
      }),
      preset('cycle', '有向大环 · 整图一个分量', {
        size: 5, start: 'first', edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]
      })
    ],
    inputSpec: { mode: 'preset-with-params', fields: [
      selectField('start', 'DFS 起始顺序', [{ value: 'first', label: '从 A 向后' }, { value: 'last', label: '从末点向前' }])
    ] },
    cpp: template(['<algorithm>', '<cassert>', '<functional>', '<vector>'],
      ['用布尔数组记录 Tarjan 栈成员，已归组的顶点不参与非树边的 low 更新。'], `#include <algorithm>
#include <cassert>
#include <functional>
#include <vector>

std::vector<int> tarjan(const std::vector<std::vector<int>>& graph) {
    const int n = static_cast<int>(graph.size());
    std::vector<int> dfn(n, 0), low(n), component(n), stack;
    std::vector<bool> in_stack(n, false);
    int clock = 0, groups = 0;

    std::function<void(int)> dfs = [&](int u) {
        dfn[u] = low[u] = ++clock;
        stack.push_back(u);
        in_stack[u] = true;
        for (int v : graph[u]) {
            if (dfn[v] == 0) {
                dfs(v);
                low[u] = std::min(low[u], low[v]);
            } else if (in_stack[v]) {
                low[u] = std::min(low[u], dfn[v]);
            }
        }
        // 分量根出现时，一次弹出到根为止。
        if (low[u] == dfn[u]) {
            ++groups;
            int v;
            do {
                v = stack.back();
                stack.pop_back();
                in_stack[v] = false;
                component[v] = groups;
            } while (v != u);
        }
    };
    for (int u = 0; u < n; ++u) {
        if (dfn[u] == 0) dfs(u);
    }
    return component;
}

int main() {
    const auto split = tarjan({{1}, {0, 2}, {3}, {2}});
    assert(split[0] == split[1] && split[2] == split[3] && split[0] != split[2]);
    assert(tarjan({{1}, {2}, {}}) == std::vector<int>({3, 2, 1}));
    assert(tarjan({{1}, {2}, {0}}) == std::vector<int>({1, 1, 1}));
    return 0;
}`),
    python: template(['内置 list', 'min'],
      ['邻接表很深时可用显式调用栈改写递归。'], `def tarjan(graph: list[list[int]]) -> list[int]:
    n = len(graph)
    dfn, low, component = [0] * n, [0] * n, [0] * n
    in_stack = [False] * n
    stack: list[int] = []
    clock = groups = 0

    def dfs(u: int) -> None:
        nonlocal clock, groups
        clock += 1
        dfn[u] = low[u] = clock
        stack.append(u)
        in_stack[u] = True
        for v in graph[u]:
            if dfn[v] == 0:
                dfs(v)
                low[u] = min(low[u], low[v])
            elif in_stack[v]:
                # 非树边取目标时间戳，已出栈点不参与。
                low[u] = min(low[u], dfn[v])
        if low[u] == dfn[u]:
            groups += 1
            while True:
                v = stack.pop()
                in_stack[v] = False
                component[v] = groups
                if v == u:
                    break

    for u in range(n):
        if dfn[u] == 0:
            dfs(u)
    return component


if __name__ == "__main__":
    split = tarjan([[1], [0, 2], [3], [2]])
    assert split[0] == split[1] and split[2] == split[3] and split[0] != split[2]
    assert tarjan([[1], [2], []]) == [3, 2, 1]
    assert tarjan([[1], [2], [0]]) == [1, 1, 1]`),
    scenarios: [
      scenario('循环依赖诊断', '构建系统', '同一分量内的任务彼此可达。', '把互相导入的模块归在一个循环依赖组里。'),
      scenario('缩点后做拓扑分析', '图算法', '每个强连通分量缩成一点后，分量之间构成 DAG。', '先折叠互相链接的页面群，再计算跨群可达关系。'),
      scenario('互相可达的状态识别', '状态机', '互达状态可由线性遍历集中找出。', '识别流程图里可反复往返的状态集合。')
    ],
    keyTakeaway: '用在栈状态筛选可追溯边，在 dfn 等于 low 的分量根处弹栈收组。',
    pitfalls: ['Tarjan 栈保留尚未归组的顶点，DFS 调用返回后它们仍可能留在栈里。', '树边回溯使用 low[v]，指向在栈顶点的非树边使用 dfn[v]。']
  }, sccPseudo, buildScc, [
    { key: 'graph', view: 'GraphSvg', label: '有向图与 DFS 搜索树', options: { width: 620, height: 370 } },
    { key: 'table', view: 'MatrixTable', label: '时间戳 dfn、追溯值 low 与分量编号' }
  ]);

  register('bipartite-matching', {
    coreIdea: '从未匹配的左部点出发，交替经过未匹配边和匹配边，找到空闲右点后翻转整条路径以多匹配一对。',
    complexity: complexity('O(L + R + E)，每轮直接匹配', '取决于访问的交替路径',
      'O(L(E + R))', 'O(L + R)',
      'L、R 为两侧顶点数，E 为连接边数，每轮 DFS 至多扫描所有边并维护一份右部访问标记。'),
    presets: [
      preset('perfect', '完美匹配 · 两部点均能配对', {
        left: 3, right: 3, order: 'forward', edges: [[0, 3], [0, 4], [1, 4], [1, 5], [2, 5]]
      }),
      preset('rematch', '腾位置 · 沿交替路径重匹配', {
        left: 3, right: 3, order: 'forward', edges: [[0, 3], [0, 4], [1, 3], [2, 5]]
      }),
      preset('blocked', '边界 · 一个左点无法增广', {
        left: 3, right: 2, order: 'forward', edges: [[0, 3], [1, 4], [2, 3]]
      })
    ],
    inputSpec: { mode: 'preset-with-params', fields: [
      selectField('order', '左部扫描顺序', [{ value: 'forward', label: '从上往下' }, { value: 'reverse', label: '从下往上' }])
    ] },
    cpp: template(['<cassert>', '<functional>', '<vector>'],
      ['左右部各自从 0 编号，邻接表只存左点的可达右点。'], `#include <cassert>
#include <functional>
#include <vector>

int maximum_matching(const std::vector<std::vector<int>>& neighbors, int right_count) {
    std::vector<int> mate(right_count, -1);
    std::vector<bool> seen(right_count, false);
    std::function<bool(int)> augment = [&](int u) {
        for (int v : neighbors[u]) {
            if (mate[v] == u || seen[v]) continue;
            seen[v] = true;
            // 找到空位，或者先让旧搭档换到另一个位置。
            if (mate[v] == -1 || augment(mate[v])) {
                mate[v] = u;
                return true;
            }
        }
        return false;
    };

    int count = 0;
    for (int u = 0; u < static_cast<int>(neighbors.size()); ++u) {
        seen.assign(right_count, false);
        if (augment(u)) ++count;
    }
    return count;
}

int main() {
    assert(maximum_matching({{0, 1}, {1, 2}, {2}}, 3) == 3);
    assert(maximum_matching({{0, 1}, {0}, {2}}, 3) == 3);
    assert(maximum_matching({{0}, {1}, {0}}, 2) == 2);
    return 0;
}`),
    python: template(['内置 list[int]', 'set[int]'],
      ['递归返回成功时逐层改配，每轮起点使用一份新的访问集合。'], `def maximum_matching(neighbors: list[list[int]], right_count: int) -> int:
    mate = [-1] * right_count

    def augment(u: int, seen: set[int]) -> bool:
        for v in neighbors[u]:
            if mate[v] == u or v in seen:
                continue
            seen.add(v)
            if mate[v] == -1 or augment(mate[v], seen):
                mate[v] = u
                return True
        return False

    count = 0
    for u in range(len(neighbors)):
        if augment(u, set()):
            count += 1
    return count


if __name__ == "__main__":
    assert maximum_matching([[0, 1], [1, 2], [2]], 3) == 3
    assert maximum_matching([[0, 1], [0], [2]], 3) == 3
    assert maximum_matching([[0], [1], [0]], 2) == 2`),
    scenarios: [
      scenario('任务与人员分配', '调度', '只沿具备资格的配对边分配，最大化任务覆盖数。', '按资质安排志愿者，每人和每项任务各占一个名额。'),
      scenario('可用时段选择', '资源分配', '交替路径可重新调配已有安排以容纳新请求。', '把学生安排到各自有空的面试时段。'),
      scenario('兼容设备配对', '组合优化', '二分约束允许用增广路求最多配对。', '给传感器分配各自支持的独占接收端。')
    ],
    keyTakeaway: '沿未匹配边找空位，遇占位时沿匹配边递归腾位，成功后整条路径翻转。',
    pitfalls: ['每次换未匹配起点时须重新初始化本轮的右部访问标记。', '增广失败时保留已有配对，且该模板适用于无权二分图的最大基数匹配。']
  }, matchingPseudo, buildMatching, [
    { key: 'graph', view: 'GraphSvg', label: '二分图 · 实线已匹配，虚线未匹配', options: { width: 560, height: 330 } }
  ]);
})(window);

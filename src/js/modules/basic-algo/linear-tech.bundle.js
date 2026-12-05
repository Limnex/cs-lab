
(function (global) {
  'use strict';

  const CSLab = global.CSLab;
  if (!CSLab) return;

  const maxSteps = 2000;
  const valueLimit = 1000000000;

  function record(topicId, submode, pseudoCode, options) {
    const limit = Math.max(1, Math.min(maxSteps, Math.trunc(options.maxSteps ?? maxSteps) || 1));
    const tape = { topicId, submode, pseudoCode, frames: [], truncated: false };
    return {
      tape,
      add(line, explanation, stageState, variables, tone = 'info') {
        if (tape.frames.length >= limit) {
          tape.truncated = true;
          return false;
        }
        tape.frames.push({
          stepIndex: tape.frames.length, activePseudoLines: [line], explanation, tone, stageState,
          auxState: { variables: Object.entries(variables).map(([name, value]) => ({ name, value: String(value) })) }
        });
        return true;
      }
    };
  }

  function array(label, values, state = () => 'default', marks = {}, ranges = []) {
    return {
      label, type: 'array',
      data: {
        items: values.map((value, i) => ({ value: value ?? '·', state: state(i) })),
        pointers: Object.entries(marks).map(([name, index]) => ({
          label: name, index, colorRole: name === 'mid' ? 'warn' : 'primary'
        })),
        ranges
      }
    };
  }

  function table(label, values, activeCell, sourceCells, selected = () => false) {
    return {
      label, type: 'matrix',
      data: {
        rowHeaders: values.map((_, i) => i), colHeaders: values[0].map((_, i) => i),
        cells: values.map((row, r) => row.map((value, c) => ({
          text: value ?? '·', state: selected(r, c) ? 'updated' : 'default'
        }))),
        activeCell, sourceCells
      }
    };
  }

  function createStage(host, ctx) {
    const views = [];
    const factories = { array: ctx.primitives.createArrayBarView, matrix: ctx.primitives.createMatrixTableView };
    function destroy() {
      views.splice(0).forEach(({ view, section }) => {
        view.destroy();
        section.remove();
      });
    }
    return {
      render(sections) {
        if (sections.length !== views.length ||
            sections.some(({ label, type }, i) => label !== views[i].label || type !== views[i].type)) {
          destroy();
          for (const { label, type } of sections) {
            const section = document.createElement('section');
            const heading = document.createElement('h3');
            heading.textContent = label;
            section.appendChild(heading);
            host.appendChild(section);
            views.push({ label, type, section, view: factories[type](section, { label }) });
          }
        }
        sections.forEach(({ data }, i) => views[i].view.render(data));
      },
      destroy
    };
  }

  function integers(values, label) {
    if (!values.every(Number.isSafeInteger)) throw new Error(label + '须使用整数。');
  }

  function sorted(values) {
    if (values.some((value, i) => i > 0 && value < values[i - 1])) throw new Error('请按非递减顺序输入数组。');
  }

  function queryBounds(left, right, size, label) {
    integers([left, right], label + '的下标');
    if (left < 0 || right < left || right >= size) throw new Error(label + '须满足 0 ≤ 起点 ≤ 终点 < 长度。');
  }

  function range(start, end, label, role = 'window') {
    return [{ start, end, label, role }];
  }

  function prefix1d({ values, left, right }, options) {
    integers(values, '原数组');
    queryBounds(left, right, values.length, '查询区间');
    const run = record('prefix-sum', '1d', [
      '令 P[0] ← 0', '逐项计算 P[i + 1] ← P[i] + A[i]', '返回 P[r + 1] − P[l]'
    ], options);
    const prefix = [0, ...values.map(() => null)];
    function stage(i = -1, query = false) {
      return [
        array('原数组 A', values, j => j === i ? 'active' : 'default',
          query ? { l: left, r: right } : { i }, query ? range(left, right, '查询区间') : []),
        array('前缀和 P', prefix, j => {
          if (query && (j === left || j === right + 1)) return 'found';
          if (i >= 0 && j === i + 1) return 'active';
          return prefix[j] === null ? 'default' : 'sorted';
        }, query ? { 'P[l]': left, 'P[r + 1]': right + 1 } : {})
      ];
    }
    run.add(1, '将空前缀初始化为 0，准备逐项累加。', stage(), { l: left, r: right });
    for (let i = 0; i < values.length; i += 1) {
      prefix[i + 1] = prefix[i] + values[i];
      if (!run.add(2, '将当前元素加到前一个前缀，得到 ' + prefix[i + 1] + '。',
        stage(i), { i, 'P[i]': prefix[i], 'A[i]': values[i], 'P[i + 1]': prefix[i + 1] })) return run.tape;
    }
    const sum = prefix[right + 1] - prefix[left];
    run.add(3, '用右端前缀减去左端之前的前缀，在 O(1) 时间得到区间和 ' + sum + '。',
      stage(-1, true), { 'P[r + 1]': prefix[right + 1], 'P[l]': prefix[left], '区间和': sum }, 'success');
    return run.tape;
  }

  function prefix2d({ matrix, top, bottom, columnStart, columnEnd }, options) {
    for (const row of matrix) integers(row, '矩阵元素');
    queryBounds(top, bottom, matrix.length, '查询行范围');
    queryBounds(columnStart, columnEnd, matrix[0].length, '查询列范围');
    const run = record('prefix-sum', '2d', [
      '将 P 的第 0 行和第 0 列置零',
      'P[r+1][c+1] ← A[r][c] + 上方 + 左方 − 左上方',
      '返回右下前缀 − 上方前缀 − 左方前缀 + 左上前缀'
    ], options);
    const width = matrix[0].length;
    const prefix = [Array(width + 1).fill(0), ...matrix.map(() => [0, ...Array(width).fill(null)])];
    run.add(1, '用全零的第 0 行和第 0 列表示空矩形前缀。', [
      table('原矩阵 A', matrix), table('二维前缀和 P', prefix)
    ], { '查询行': '[' + top + ', ' + bottom + ']', '查询列': '[' + columnStart + ', ' + columnEnd + ']' });
    for (let r = 0; r < matrix.length; r += 1) {
      for (let c = 0; c < width; c += 1) {
        const up = prefix[r][c + 1];
        const left = prefix[r + 1][c];
        const corner = prefix[r][c];
        const value = matrix[r][c] + up + left - corner;
        prefix[r + 1][c + 1] = value;
        if (!run.add(2, '将原格、上方和左方前缀相加，再减去重复计入的左上前缀。', [
          table('原矩阵 A', matrix, [r, c]),
          table('二维前缀和 P', prefix, [r + 1, c + 1], [[r, c + 1], [r + 1, c], [r, c]])
        ], { r, c, '公式': matrix[r][c] + ' + (' + up + ') + (' + left + ') − (' + corner + ') = ' + value })) {
          return run.tape;
        }
      }
    }
    const corners = [[bottom + 1, columnEnd + 1], [top, columnEnd + 1], [bottom + 1, columnStart], [top, columnStart]];
    const [whole, above, left, overlap] = corners.map(([r, c]) => prefix[r][c]);
    const sum = whole - above - left + overlap;
    run.add(3, '对四个高亮前缀执行容斥，在 O(1) 时间得到子矩阵和 ' + sum + '。', [
      table('原矩阵 A', matrix, undefined, undefined,
        (r, c) => r >= top && r <= bottom && c >= columnStart && c <= columnEnd),
      table('二维前缀和 P', prefix, undefined, corners)
    ], { '公式': whole + ' − (' + above + ') − (' + left + ') + (' + overlap + ')', '子矩阵和': sum }, 'success');
    return run.tape;
  }

  function opposite({ values, operation, target }, options) {
    const reverse = operation === 'reverse';
    if (!reverse) {
      integers(values, '两数之和的数组元素');
      integers([target], '目标和');
      sorted(values);
    }
    const run = record('two-pointers', 'opposite', reverse ? [
      '令 l ← 0，r ← n − 1', '当 l < r，交换 A[l] 与 A[r]', '将 l 右移、r 左移', '返回反转后的数组'
    ] : [
      '令 l ← 0，r ← n − 1', '当 l < r，比较 A[l] + A[r] 与 target',
      '若和偏小，右移 l，否则左移 r', '返回命中的下标，或报告无解'
    ], options);
    const data = values.slice();
    let l = 0;
    let r = data.length - 1;
    const vars = () => reverse ? { l, r } : { l, r, target };
    function stage(hit = false, done = false) {
      return [array(reverse ? '原地反转' : '有序数组 A', data, i => {
        if (done && reverse) return 'sorted';
        if (hit && (i === l || i === r)) return 'found';
        if (i < l || i > r) return reverse ? 'sorted' : 'muted';
        return i === l || i === r ? 'compare' : 'default';
      }, done ? {} : { l, r })];
    }
    run.add(1, '把左右指针分别放在序列两端。', stage(), vars());
    while (l < r) {
      let movement;
      if (reverse) {
        [data[l], data[r]] = [data[r], data[l]];
        if (!run.add(2, '交换两端元素后，这一对位置已经就位。', stage(), vars())) return run.tape;
        l += 1;
        r -= 1;
        movement = '将两个指针向中间各移动一格。';
      } else {
        const sum = data[l] + data[r];
        if (!run.add(2, '比较两端元素之和 ' + sum + ' 与目标值 ' + target + '。',
          stage(), { ...vars(), '当前和': sum })) return run.tape;
        if (sum === target) {
          run.add(4, '两端元素的和等于目标值，返回这两个不同下标。', stage(true),
            { ...vars(), '当前和': sum }, 'success');
          return run.tape;
        }
        if (sum < target) {
          l += 1;
          movement = '当前和偏小，右移左指针以排除旧左端。';
        } else {
          r -= 1;
          movement = '当前和偏大，左移右指针以排除旧右端。';
        }
      }
      if (!run.add(3, movement, stage(), vars())) return run.tape;
    }
    run.add(4, reverse ? '左右指针相遇或交错，数组反转完成。' : '剩余候选不足两个，未找到满足目标和的一对。',
      stage(false, true), vars(), reverse ? 'success' : 'warn');
    return run.tape;
  }

  function dedup({ values }, options) {
    sorted(values);
    const run = record('two-pointers', 'fast-slow', [
      '令 slow ← 0，作为下一个写入位置', '快指针 fast 逐项读取 A',
      '若当前值与最后保留值不同，则写入 A[slow] 并递增 slow',
      '返回长度 slow，A[0:slow] 为有效前缀'
    ], options);
    const data = values.slice();
    let slow = 0;
    function stage(fast, done = false) {
      return [array('原地去重', data, i => {
        if (i === fast) return 'active';
        if (i < slow) return 'sorted';
        return done ? 'muted' : 'default';
      }, done ? {} : { slow, fast }, range(0, slow - 1, '有效前缀', 'sorted'))];
    }
    run.add(1, '将慢指针设为 0，表示有效前缀当前为空。', stage(-1), { slow });
    for (let fast = 0; fast < data.length; fast += 1) {
      const value = data[fast];
      if (!run.add(2, '快指针读取值 ' + value + '，并检查是否应保留。', stage(fast), { slow, fast })) return run.tape;
      const keep = slow === 0 || value !== data[slow - 1];
      const writeAt = slow;
      if (keep) data[slow++] = value;
      if (!run.add(3, keep ? '将新值写到下标 ' + writeAt + ' 并延长有效前缀。' :
        '当前值与最后保留值相同，保留原有前缀。', stage(fast), { slow, fast })) return run.tape;
    }
    run.add(4, '扫描完成，前 ' + slow + ' 项构成去重结果。', stage(-1, true), { '有效长度': slow }, 'success');
    return run.tape;
  }

  function buildWindow({ values, target }, options = {}) {
    integers(values, '窗口元素');
    integers([target], '目标和');
    if (target <= 0 || values.some(value => value < 0)) throw new Error('窗口元素须非负，目标和须为正。');
    const run = record('sliding-window', undefined, [
      '令 l ← 0，sum ← 0，best ← ∞', '右移 r 并将 A[r] 加入 sum',
      '当 sum ≥ target，用当前长度更新 best', '减去 A[l] 后右移 l，继续缩窗',
      '返回最短长度，或报告无解'
    ], options);
    let l = 0;
    let sum = 0;
    let best = null;
    function stage(r, done = false) {
      const start = done ? best.start : l;
      const end = done ? best.end : r;
      return [array('连续子数组', values, i => i >= start && i <= end ? (done ? 'found' : 'active') : 'default',
        { l: start, r: end }, range(start, end, done ? '最短窗口' : '当前窗口'))];
    }
    function vars(r) {
      return { l, r, sum, target, '当前长度': Math.max(0, r - l + 1), '最短长度': best ? best.end - best.start + 1 : '∞' };
    }
    run.add(1, '从空窗口开始，寻找和至少达到目标的最短非空连续子数组。', stage(-1), vars(-1));
    for (let r = 0; r < values.length; r += 1) {
      sum += values[r];
      if (!run.add(2, '右扩纳入 ' + values[r] + '，窗口和为 ' + sum + '，' +
        (sum >= target ? '可以尝试左缩。' : '仍需继续右扩。'), stage(r), vars(r))) return run.tape;
      while (sum >= target) {
        const improved = !best || r - l < best.end - best.start;
        if (improved) best = { start: l, end: r };
        if (!run.add(3, improved ? '当前窗口满足阈值且更短，记录为新的最优窗口。' :
          '当前窗口满足阈值，保留此前更短或等长的窗口。', stage(r), vars(r))) return run.tape;
        const removed = values[l++];
        sum -= removed;
        if (!run.add(4, '移出左端的 ' + removed + '，窗口和为 ' + sum + '，' +
          (sum >= target ? '可以继续左缩。' : '需要继续右扩。'), stage(r), vars(r))) return run.tape;
      }
    }
    run.add(5, best ? '扫描完成，高亮的窗口是一个最短解。' : '扫描完成，所有连续子数组的和都未达到目标。',
      best ? stage(values.length - 1, true) : [array('连续子数组', values)],
      { target, '最短长度': best ? best.end - best.start + 1 : '无解' }, best ? 'success' : 'warn');
    return run.tape;
  }


  function buildSearch({ values, target }, options, mode) {
    sorted(values);
    const exact = mode === 'exact';
    const upper = mode === 'upper-bound';
    const run = record('binary-search', mode, [
      '初始化半开候选区间 [l, r) = [0, n)',
      '当 l < r，计算 mid ← l + ⌊(r − l) / 2⌋',
      exact ? '若 A[mid] = target，则返回 mid' : '判断 A[mid] ' + (upper ? '≤' : '<') + ' target 是否成立',
      '右移 l 至 mid + 1，或左移 r 至 mid',
      exact ? '区间为空则报告未找到' : '返回 l，允许 l = n'
    ], options);
    let l = 0;
    let r = values.length;
    function stage(mid = -1, found = -1, label = '候选区间') {
      return [array('有序数组 A', [...values, '末端'], i => {
        if (i === found) return 'found';
        if (i === mid) return 'compare';
        return i < l || i >= r ? 'muted' : 'default';
      }, { l, r, mid }, range(l, r - 1, label, 'partition'))];
    }
    const vars = () => ({ l, 'r（排除）': r, target });
    run.add(1, '将整个有序数组纳入初始候选区间。', stage(), vars());
    while (l < r) {
      const mid = l + Math.floor((r - l) / 2);
      const value = values[mid];
      if (!run.add(2, '选取中点下标 ' + mid + '，其值为 ' + value + '。', stage(mid), { ...vars(), mid })) return run.tape;
      if (exact && value === target) {
        run.add(3, '中点值等于目标值，返回下标 ' + mid + '。', stage(-1, mid),
          { ...vars(), '命中下标': mid }, 'success');
        return run.tape;
      }
      const moveRight = upper ? value <= target : value < target;
      if (!exact && !run.add(3, '判定 A[mid] ' + (upper ? '≤' : '<') + ' target ' +
        (moveRight ? '成立。' : '不成立。'), stage(mid), { ...vars(), mid })) return run.tape;
      if (moveRight) l = mid + 1;
      else r = mid;
      if (!run.add(4, moveRight ? '根据有序性排除中点及其左侧，更新左端。' :
        '根据有序性收紧右端，边界候选最多保留到中点。', stage(), vars())) return run.tape;
    }
    const hit = !exact && l < values.length;
    const explanation = exact ? '候选区间已空，数组中没有目标值。' :
      hit ? '找到' + (upper ? '首个严格大于' : '首个大于等于') + '目标值的位置 ' + l + '。' :
        '没有满足条件的元素，边界位置为数组长度 ' + l + '。';
    run.add(5, explanation, stage(-1, hit ? l : -1), { ...vars(), '结果': exact ? '未找到' : l }, exact ? 'warn' : 'success');
    return run.tape;
  }

  function daysNeeded(weights, capacity) {
    let days = 1;
    let load = 0;
    for (const weight of weights) {
      if (load + weight > capacity) {
        days += 1;
        load = 0;
      }
      load += weight;
    }
    return days;
  }

  function buildAnswer({ weights, days }, options) {
    integers(weights, '包裹重量');
    integers([days], '天数');
    if (!weights.length || weights.some(weight => weight <= 0) || days <= 0) {
      throw new Error('请输入至少一个正整数重量和正整数天数。');
    }
    const run = record('binary-search', 'answer', [
      '令 l ← 最重包裹，r ← 总重量',
      '取 mid 并按原顺序模拟装运，统计所需天数',
      '若所需天数 ≤ 限定天数，令 r ← mid',
      '否则令 l ← mid + 1',
      '当 l = r，返回最小可行运力'
    ], options);
    let l = Math.max(...weights);
    let r = weights.reduce((sum, weight) => sum + weight, 0);
    function stage(mid, done = false) {
      return [
        array('当前候选运力', done ? [l] : mid === undefined ? [l, r] : [l, mid, r],
          i => done ? 'found' : mid !== undefined && i === 1 ? 'compare' : 'default',
          done ? { '最小值': 0 } : mid === undefined ? { l: 0, r: 1 } : { l: 0, mid: 1, r: 2 }),
        array('固定装运顺序', weights)
      ];
    }
    run.add(1, '以最重包裹和总重量为边界，搜索按期运完的最小运力。', stage(), { l, r, days });
    while (l < r) {
      const mid = l + Math.floor((r - l) / 2);
      const needed = daysNeeded(weights, mid);
      const feasible = needed <= days;
      if (!run.add(2, '运力为 ' + mid + ' 时需要 ' + needed + ' 天，' + (feasible ? '可以按期运完。' : '会超期。'),
        stage(mid), { l, r, mid, '所需天数': needed, '限定天数': days, '可行': feasible ? '是' : '否' })) return run.tape;
      if (feasible) r = mid;
      else l = mid + 1;
      if (!run.add(feasible ? 3 : 4, feasible ? '中点可行，保留中点及更小的候选运力。' :
        '中点不可行，排除中点与所有更小的运力。', stage(), { l, r, days })) return run.tape;
    }
    run.add(5, '候选区间收敛，最小可行运力为 ' + l + '。', stage(l, true), { '最小运力': l, days }, 'success');
    return run.tape;
  }

  function buildCompression({ values }, options = {}) {
    const run = record('coordinate-compression', undefined, [
      '保留原值及原下标', '将原值副本按升序排序', '扫描有序副本并去掉相邻重复值',
      '对每个原值在去重表上二分，取首个不小于它的位置', '按原顺序返回从 0 开始的排名'
    ], options);
    const mapped = values.map(() => null);
    let ordered = [];
    const distinct = [];
    function stage(i = -1, mid = -1, hit = -1, duplicate = -1) {
      return [
        array('原值', values, j => j === i ? 'active' : 'default', { i }),
        array('排序副本', ordered, j => j === duplicate ? 'muted' : 'sorted'),
        array('去重后的值域', distinct, j => j === hit ? 'found' : j === mid ? 'compare' : 'default', { mid }),
        array('压缩结果', mapped, j => j === i ? 'active' : mapped[j] === null ? 'default' : 'sorted')
      ];
    }
    run.add(1, '保留输入顺序，预留每个原下标对应的排名。', stage(), { n: values.length });
    ordered = values.slice().sort((a, b) => a - b);
    if (!run.add(2, '将原值副本升序排列，使相同值彼此相邻。', stage(), { n: values.length })) return run.tape;
    for (let i = 0; i < ordered.length; i += 1) {
      const value = ordered[i];
      const keep = value !== distinct[distinct.length - 1];
      if (keep) distinct.push(value);
      if (!run.add(3, keep ? '保留新值 ' + value + '，它获得一个独立排名。' :
        '跳过重复值 ' + value + '，其排名与前一项相同。', stage(-1, -1, distinct.length - 1, keep ? -1 : i),
        { '不同值数': distinct.length })) return run.tape;
    }
    for (let i = 0; i < values.length; i += 1) {
      let l = 0;
      let r = distinct.length;
      while (l < r) {
        const mid = l + Math.floor((r - l) / 2);
        const smaller = distinct[mid] < values[i];
        if (!run.add(4, smaller ? '中点值偏小，在其右侧继续找排名。' :
          '中点值达到目标，保留中点作为排名候选。', stage(i, mid), { i, l, r, mid, '原值': values[i] })) return run.tape;
        if (smaller) l = mid + 1;
        else r = mid;
      }
      mapped[i] = l;
      if (!run.add(4, '原值 ' + values[i] + ' 映射为排名 ' + l + '。', stage(i, -1, l),
        { i, '排名': l })) return run.tape;
    }
    run.add(5, '原值和排名逐项对齐，大小关系与相等关系均得到保留。', stage(),
      { '不同值数': distinct.length }, 'success');
    return run.tape;
  }

  function buildGreedy({ intervals }, options = {}) {
    if (intervals.some(row => row.length !== 2 || row[0] >= row[1])) {
      throw new Error('每个活动须恰好有两个端点，且起点须小于终点。');
    }
    const run = record('greedy', undefined, [
      '读入半开活动区间 [start, end)', '按结束时间从小到大排序',
      '依次比较当前活动起点与上次结束时间',
      '若 start ≥ lastEnd，则选择活动并更新 lastEnd',
      '否则跳过冲突活动', '返回选中的活动集合'
    ], options);
    const input = intervals.map(([start, end], id) => ({ start, end, id }));
    let ordered = [];
    const choices = [];
    const states = new Map();
    let lastEnd = -Infinity;
    function label({ start, end, id }) { return '#' + (id + 1) + ' [' + start + ', ' + end + ')'; }
    function stage(i = -1) {
      return [
        array('原活动', input.map(label)),
        array('按结束时间排序', ordered.map(label), j => states.get(j) ?? (j === i ? 'compare' : 'default'), { i }),
        array('已选活动', choices.map(label), () => 'found')
      ];
    }
    const vars = () => ({ lastEnd: lastEnd === -Infinity ? '−∞' : lastEnd, '已选数量': choices.length });
    run.add(1, '给每个活动保留输入编号，相接的半开区间允许同时选择。', stage(), vars());
    ordered = input.slice().sort((a, b) => a.end - b.end || a.start - b.start || a.id - b.id);
    if (!run.add(2, '将结束更早的活动排在前面，以便为后续活动留下更多时间。', stage(), vars())) return run.tape;
    for (let i = 0; i < ordered.length; i += 1) {
      const activity = ordered[i];
      const compatible = activity.start >= lastEnd;
      if (!run.add(3, '比较活动起点 ' + activity.start + ' 和上次活动的结束时间。',
        stage(i), { ...vars(), '起点': activity.start, '终点': activity.end })) return run.tape;
      if (compatible) {
        choices.push(activity);
        lastEnd = activity.end;
      }
      states.set(i, compatible ? 'found' : 'muted');
      if (!run.add(compatible ? 4 : 5, compatible ? '该活动与已选活动兼容，选中并更新结束时间。' :
        '该活动开始过早，与上一个已选活动冲突。', stage(i), vars())) return run.tape;
    }
    run.add(6, '扫描结束，得到数量最多的一组互不重叠活动。', stage(), vars(), 'success');
    return run.tape;
  }

  function numberField(key, label, minVal, maxVal, submodes) {
    return { key, label, type: 'number', minVal, maxVal, submodes };
  }

  function arrayField(key, label, options = {}) {
    return { key, label, type: 'number-array', maxLen: 20, minVal: -valueLimit, maxVal: valueLimit,
      placeholder: '逗号或空格分隔，或填写 JSON 数组', ...options };
  }

  function preset(id, label, input, submode) {
    return submode ? { id, label, input, submode } : { id, label, input };
  }

  function scenario(title, tag, why, example) {
    return { title, tag, why, example };
  }

  function complexity(best, average, worst, space, note) {
    return {
      best: { text: best, level: 'good' }, average: { text: average, level: 'ok' },
      worst: { text: worst, level: 'ok' }, space: { text: space, level: 'ok' }, note
    };
  }

  function template(underlyingHeaders, templateCode, tips, ecosystemRef) {
    const spec = {
      noStdlibNotice: 'C++ STL 与 Python 标准库均无直接封装此算法。',
      underlyingHeaders, templateCode, tips
    };
    if (ecosystemRef) spec.ecosystemRef = ecosystemRef;
    return spec;
  }

  function register(id, details, buildFrames) {
    CSLab.registerTopic({ ...CSLab.getTopicIndexEntry(id), ...details });
    CSLab.registerAlgoVisualizer(id, { buildFrames, createStage });
  }


  const oneDimensional = ['1d'];
  const twoDimensional = ['2d'];
  register('prefix-sum', {
    coreIdea: '用前缀表记录从起点到当前位置之前的累计量，查询时消去目标区间之外的部分。',
    complexity: complexity('O(n) / O(rc)', 'O(n) / O(rc)', 'O(n) / O(rc)', 'O(n) / O(rc)',
      '时间和空间分别对应一维与二维预处理；每次查询为 O(1)。'),
    inputSpec: { mode: 'custom-and-preset', fields: [
      arrayField('values', '整数数组 A', { submodes: oneDimensional }),
      numberField('left', '左端（含）', 0, 19, oneDimensional),
      numberField('right', '右端（含）', 0, 19, oneDimensional),
      { key: 'matrix', label: '整数矩阵 A', type: 'matrix', submodes: twoDimensional,
        maxRows: 8, maxCols: 8, minVal: -valueLimit, maxVal: valueLimit, placeholder: '每行一组，或填写 JSON 矩阵' },
      numberField('top', '起始行', 0, 7, twoDimensional),
      numberField('bottom', '结束行', 0, 7, twoDimensional),
      numberField('columnStart', '起始列', 0, 7, twoDimensional),
      numberField('columnEnd', '结束列', 0, 7, twoDimensional)
    ] },
    presets: [
      preset('prefix-mixed', '含负数的中间区间', { values: [3, -2, 5, 0, 4], left: 1, right: 3 }, '1d'),
      preset('prefix-single', '单元素查询', { values: [-7], left: 0, right: 0 }, '1d'),
      preset('prefix-full', '覆盖整个数组', { values: [3, -3, 0], left: 0, right: 2 }, '1d'),
      preset('matrix-inner', '矩形内部查询', { matrix: [[2, 3, 1], [-2, 4, 2], [0, 5, -1]],
        top: 1, bottom: 2, columnStart: 1, columnEnd: 2 }, '2d'),
      preset('matrix-row', '单行矩阵', { matrix: [[0, -2, 6, 1]], top: 0, bottom: 0, columnStart: 1, columnEnd: 3 }, '2d'),
      preset('matrix-single', '单格矩阵', { matrix: [[-3]], top: 0, bottom: 0, columnStart: 0, columnEnd: 0 }, '2d')
    ],
    cpp: {
      header: '#include <numeric>',
      container: 'std::partial_sum / std::accumulate',
      apis: [['partial_sum(first, last, out)', '将每个非空前缀的和写到输出范围', 'O(n)'],
        ['accumulate(first, last, init)', '计算一个迭代器区间的总和', 'O(n)']],
      tips: ['给输出开 n + 1 个槽位并从第二格写入，保留空前缀。', 'partial_sum 的中间累加类型取自输入元素类型。'],
      builtinCode: `#include <cassert>
#include <numeric>
#include <vector>

int main() {
    const std::vector<long long> a{3, -2, 5, 0, 4};
    std::vector<long long> p(a.size() + 1);
    // 从第二格写入非空前缀。
    std::partial_sum(a.begin(), a.end(), p.begin() + 1);
    assert(p[4] - p[1] == 3);
    assert(p.back() == std::accumulate(a.begin(), a.end(), 0LL));
    return 0;
}`,
      customCode: `#include <cassert>
#include <cstddef>
#include <vector>

using Row = std::vector<long long>;
using Matrix = std::vector<Row>;

Row prefix(const Row& a) {
    Row p(a.size() + 1);
    for (std::size_t i = 0; i < a.size(); ++i) p[i + 1] = p[i] + a[i];
    return p;
}

Matrix prefix2d(const Matrix& a) {
    // 给上方和左侧各补一条零边界。
    Matrix p(a.size() + 1, Row(a.front().size() + 1));
    for (std::size_t r = 0; r < a.size(); ++r)
        for (std::size_t c = 0; c < a[r].size(); ++c)
            p[r + 1][c + 1] = a[r][c] + p[r][c + 1] + p[r + 1][c] - p[r][c];
    return p;
}

long long rectangle(const Matrix& p, int r1, int c1, int r2, int c2) {
    return p[r2 + 1][c2 + 1] - p[r1][c2 + 1] - p[r2 + 1][c1] + p[r1][c1];
}

int main() {
    const auto p = prefix({3, -2, 5});
    assert(p[3] - p[1] == 3);
    assert(rectangle(prefix2d({{2, 3, 1}, {-2, 4, 2}}), 1, 1, 1, 2) == 6);
    return 0;
}`
    },
    python: {
      header: 'from itertools import accumulate',
      container: 'itertools.accumulate',
      apis: [['accumulate(iterable, initial=0)', '依次产生空前缀与后续前缀', 'O(n)'],
        ['list(iterator)', '物化前缀表，支持按下标查询', 'O(n)']],
      tips: ['将迭代器物化一次即可反复查询。', 'initial=0 会在结果前面多产生一个 0。'],
      builtinCode: `from itertools import accumulate

def prefix(a: list[int]) -> list[int]:
    # 将迭代器物化为可随机访问的表。
    return list(accumulate(a, initial=0))

if __name__ == "__main__":
    p = prefix([3, -2, 5, 0, 4])
    assert p[4] - p[1] == 3
    assert prefix([]) == [0]`,
      customCode: `def prefix(a: list[int]) -> list[int]:
    p = [0]
    for value in a:
        p.append(p[-1] + value)
    return p

def prefix2d(a: list[list[int]]) -> list[list[int]]:
    # 每行独立，避免列表重复引用。
    p = [[0] * (len(a[0]) + 1) for _ in range(len(a) + 1)]
    for r, row in enumerate(a):
        for c, value in enumerate(row):
            p[r + 1][c + 1] = value + p[r][c + 1] + p[r + 1][c] - p[r][c]
    return p

def rectangle(p: list[list[int]], r1: int, c1: int, r2: int, c2: int) -> int:
    return p[r2 + 1][c2 + 1] - p[r1][c2 + 1] - p[r2 + 1][c1] + p[r1][c1]

if __name__ == "__main__":
    p = prefix([3, -2, 5])
    assert p[3] - p[1] == 3
    assert rectangle(prefix2d([[2, 3, 1], [-2, 4, 2]]), 1, 1, 1, 2) == 6`
    },
    scenarios: [
      scenario('按区间统计销量', '数据统计', '预处理每日销量后，任意日期区间都只需两次查询。', '分别统计本月前十天与最后十天销量。'),
      scenario('积分图', '图像处理', '矩形内的像素和由四个前缀值确定。', '快速计算灰度图中任意矩形的平均亮度。'),
      scenario('平衡子数组', '竞赛', '相同前缀和之间的区间和为零。', '把 0 转为 −1，统计 0 和 1 数量相等的连续段。')
    ],
    keyTakeaway: '前缀表在边界补零，区间查询用相减，矩形查询用四角容斥。',
    pitfalls: ['闭区间 [l, r] 的右端使用 P[r + 1]。', '二维建表要减掉重复计算的左上区域，查询时要加回这块区域。']
  }, (input, options = {}) => options.submode === '2d' ? prefix2d(input, options) : prefix1d(input, options));

  register('two-pointers', {
    coreIdea: '利用有序性缩小两端候选，或让读取与写入指针各自维护扫描进度。',
    complexity: complexity('O(1)', 'O(n)', 'O(n)', 'O(1)', '空间按原地模板计，精确两数之和可提前返回。'),
    inputSpec: { mode: 'custom-and-preset', fields: [
      arrayField('values', '数组 A', { allowEmpty: true, hint: '求和与去重要求非递减，反转允许任意顺序' }),
      { key: 'operation', label: '对撞任务', type: 'select', submodes: ['opposite'],
        choices: [{ value: 'sum', label: '两数之和' }, { value: 'reverse', label: '原地反转' }] },
      { ...numberField('target', '目标和', -2 * valueLimit, 2 * valueLimit, ['opposite']), hint: '仅两数之和使用' }
    ] },
    presets: [
      preset('pair-found', '有序数组命中', { values: [-4, 1, 2, 6, 10], operation: 'sum', target: 8 }, 'opposite'),
      preset('pair-miss', '只有一项，无法配对', { values: [4], operation: 'sum', target: 8 }, 'opposite'),
      preset('reverse-odd', '反转奇数长度数组', { values: [5, 1, 2, 9, 3], operation: 'reverse', target: 0 }, 'opposite'),
      preset('dedup-runs', '多个重复段', { values: [-1, -1, 2, 2, 4, 7, 7] }, 'fast-slow'),
      preset('dedup-equal', '全部相同', { values: [3, 3, 3, 3] }, 'fast-slow'),
      preset('dedup-empty', '空数组', { values: [] }, 'fast-slow')
    ],
    cpp: template(['<cstddef>', '<utility>', '<vector>'], `#include <cassert>
#include <cstddef>
#include <utility>
#include <vector>

std::pair<int, int> two_sum(const std::vector<long long>& a, long long target) {
    int l = 0, r = static_cast<int>(a.size()) - 1;
    while (l < r) {
        const auto sum = a[l] + a[r];
        if (sum == target) return {l, r};
        // 利用有序性排除偏小或偏大的端点。
        if (sum < target) ++l;
        else --r;
    }
    return {-1, -1};
}

void reverse_in_place(std::vector<long long>& a) {
    for (int l = 0, r = static_cast<int>(a.size()) - 1; l < r; ++l, --r)
        std::swap(a[l], a[r]);
}

std::size_t dedup(std::vector<long long>& a) {
    std::size_t slow = 0;
    for (const auto value : a)
        if (slow == 0 || value != a[slow - 1]) a[slow++] = value;
    return slow;
}

int main() {
    assert((two_sum({-4, 1, 2, 6, 10}, 8) == std::pair<int, int>{2, 3}));
    std::vector<long long> a{5, 1, 2};
    reverse_in_place(a);
    assert((a == std::vector<long long>{2, 1, 5}));
    std::vector<long long> b{1, 1, 2};
    assert(dedup(b) == 2 && b[1] == 2);
    return 0;
}`, ['只在 l < r 时尝试配对，以保证使用不同下标。']),
    python: template(['内置 list / tuple'], `def two_sum(a: list[int], target: int) -> tuple[int, int]:
    l, r = 0, len(a) - 1
    while l < r:
        total = a[l] + a[r]
        if total == target:
            return l, r
        if total < target:
            l += 1
        else:
            r -= 1
    return -1, -1

def reverse_in_place(a: list[int]) -> None:
    l, r = 0, len(a) - 1
    while l < r:
        a[l], a[r] = a[r], a[l]
        l, r = l + 1, r - 1

def dedup(a: list[int]) -> int:
    slow = 0
    for value in a:
        # 保留值只会写入已读位置。
        if slow == 0 or value != a[slow - 1]:
            a[slow] = value
            slow += 1
    return slow

if __name__ == "__main__":
    assert two_sum([-4, 1, 2, 6, 10], 8) == (2, 3)
    a = [5, 1, 2]
    reverse_in_place(a)
    assert a == [2, 1, 5]
    b = [1, 1, 2]
    size = dedup(b)
    assert b[:size] == [1, 2]`, ['去重返回有效长度，数组尾部仍可能含旧值。']),
    scenarios: [
      scenario('预算配对', '搜索', '报价已排序时一次移动可淘汰一批不可能的组合。', '查找两个不同商品，使价格和恰好等于预算。'),
      scenario('原地反转序列', '序列处理', '首尾交换只需要常数额外空间。', '反转一个可变数组中的采样顺序。'),
      scenario('压缩相邻重复项', '数据清洗', '读写指针可以共用原数组。', '有序订单编号只需保留每个编号首次出现的位置。')
    ],
    keyTakeaway: '先说清每个指针代表什么，再用不变量证明移动时可以排除或覆盖哪些位置。',
    pitfalls: ['两数之和用两端扫描时需要有序数组。', '原地去重后只读取有效前缀。']
  }, (input, options = {}) => options.submode === 'fast-slow' ? dedup(input, options) : opposite(input, options));

  register('sliding-window', {
    coreIdea: '对非负数组维护连续区间的和，右扩收集元素，满足阈值后不断左缩寻找最短窗口。',
    complexity: complexity('O(n)', 'O(n)', 'O(n)', 'O(1)', '每个元素最多进入窗口、离开窗口各一次。'),
    inputSpec: { mode: 'custom-and-preset', fields: [
      arrayField('values', '非负整数数组', { minVal: 0, allowEmpty: true }),
      numberField('target', '目标和（正整数）', 1, 20 * valueLimit)
    ] },
    presets: [
      preset('window-shrink', '反复右扩与左缩', { values: [2, 3, 1, 2, 4, 3], target: 7 }),
      preset('window-zero', '零元素与单项命中', { values: [0, 0, 5, 0], target: 5 }),
      preset('window-miss', '总和也不足', { values: [1, 0, 2], target: 4 }),
      preset('window-empty', '空数组', { values: [], target: 1 })
    ],
    cpp: template(['<algorithm>', '<vector>'], `#include <algorithm>
#include <cassert>
#include <vector>

int shortest(const std::vector<long long>& a, long long target) {
    const int n = static_cast<int>(a.size());
    int l = 0, best = n + 1;
    long long sum = 0;
    for (int r = 0; r < n; ++r) {
        sum += a[r];
        // 先记录当前合法窗口，再移出左端。
        while (sum >= target) {
            best = std::min(best, r - l + 1);
            sum -= a[l++];
        }
    }
    return best <= n ? best : 0;
}

int main() {
    assert(shortest({2, 3, 1, 2, 4, 3}, 7) == 2);
    assert(shortest({0, 0, 5, 0}, 5) == 1);
    assert(shortest({1, 0, 2}, 4) == 0);
    return 0;
}`, ['模板假定所有元素非负、阈值为正。']),
    python: template(['内置 list'], `def shortest(a: list[int], target: int) -> int:
    l = total = 0
    best = len(a) + 1
    for r, value in enumerate(a):
        total += value
        # 右扩后可能连续缩窗多次。
        while total >= target:
            best = min(best, r - l + 1)
            total -= a[l]
            l += 1
    return best if best <= len(a) else 0

if __name__ == "__main__":
    assert shortest([2, 3, 1, 2, 4, 3], 7) == 2
    assert shortest([0, 0, 5, 0], 5) == 1
    assert shortest([1, 0, 2], 4) == 0`, ['返回 0 表示不存在合法的非空窗口。']),
    scenarios: [
      scenario('最短达标时段', '数据统计', '非负计数使扩窗累计、缩窗扣减各自保持单调。', '查找至少收到一百个请求的最短连续采样段。'),
      scenario('覆盖目标销量', '运营分析', '逐天维护连续窗口可免去重复求和。', '找出至少售出五十件商品的最短连续天数。'),
      scenario('滑动统计', '流式处理', '窗口移动时只更新进入和离开的数据。', '固定过去十分钟的范围，维护采样均值。')
    ],
    keyTakeaway: '用增量更新维护窗口状态，满足条件时先记录当前窗口，再左缩。',
    pitfalls: ['存在负数时，移走左端可能使和变大，本模板的单调性失效。', '满足条件后要持续左缩，一次右扩可能对应多次左缩。']
  }, buildWindow);


  const lookupModes = ['exact', 'lower-bound', 'upper-bound'];
  const searchPresets = [
    ['exact', [
      ['hit', '重复值中命中', { values: [-4, 0, 2, 2, 2, 7, 11], target: 2 }],
      ['miss', '目标落在两个值之间', { values: [1, 4, 8], target: 6 }],
      ['empty', '空数组', { values: [], target: 0 }]
    ]],
    ['lower-bound', [
      ['repeat', '重复值的左边界', { values: [0, 2, 2, 2, 5], target: 2 }],
      ['before', '边界在数组首位', { values: [1, 3, 5], target: 0 }],
      ['after', '边界等于数组长度', { values: [1, 3, 5], target: 9 }]
    ]],
    ['upper-bound', [
      ['repeat', '越过整段重复值', { values: [0, 2, 2, 2, 5], target: 2 }],
      ['all', '全部元素等于目标', { values: [3, 3, 3], target: 3 }],
      ['empty', '空数组', { values: [], target: 2 }]
    ]],
    ['answer', [
      ['typical', '多天按序装运', { weights: [3, 2, 2, 4, 1, 4], days: 3 }],
      ['one-day', '一天运完', { weights: [3, 2, 2], days: 1 }],
      ['single', '单件包裹', { weights: [8], days: 4 }]
    ]]
  ];

  register('binary-search', {
    coreIdea: '依赖有序数组或单调判定，每次用中点将待查区间折半。',
    complexity: complexity('O(1)', 'O(log n)', 'O(log n)', 'O(1)',
      '按数组查找计；运力判定单次 O(n)，答案搜索为 O(n log W)，W 为总重量。'),
    inputSpec: { mode: 'custom-and-preset', fields: [
      arrayField('values', '非递减数组 A', { allowEmpty: true, requireSorted: true, submodes: lookupModes }),
      numberField('target', '目标值', -valueLimit, valueLimit, lookupModes),
      arrayField('weights', '包裹重量（正整数）', { minVal: 1, submodes: ['answer'] }),
      numberField('days', '限定天数（正整数）', 1, valueLimit, ['answer'])
    ] },
    presets: searchPresets.flatMap(([mode, cases]) =>
      cases.map(([id, label, input]) => preset(mode + '-' + id, label, input, mode))),
    cpp: {
      header: '#include <algorithm>',
      container: 'std::binary_search / std::lower_bound / std::upper_bound',
      apis: [['binary_search(first, last, x)', '判断是否存在 x', 'O(log n) 次比较'],
        ['lower_bound(first, last, x)', '返回第一个 ≥ x 的位置', 'O(log n) 次比较'],
        ['upper_bound(first, last, x)', '返回第一个 > x 的位置', 'O(log n) 次比较']],
      tips: ['查找的范围须满足相应有序性。', '解引用边界迭代器之前应先检查它是否到达 end()。'],
      builtinCode: `#include <algorithm>
#include <cassert>
#include <vector>

int main() {
    const std::vector<int> a{0, 2, 2, 2, 5};
    // 两个边界围出全部等于目标的元素。
    const auto lo = std::lower_bound(a.begin(), a.end(), 2);
    const auto hi = std::upper_bound(a.begin(), a.end(), 2);
    assert(std::binary_search(a.begin(), a.end(), 2));
    assert(lo - a.begin() == 1 && hi - a.begin() == 4);
    assert(std::lower_bound(a.begin(), a.end(), 8) == a.end());
    return 0;
}`,
      customCode: `#include <algorithm>
#include <cassert>
#include <numeric>
#include <vector>

int bound(const std::vector<int>& a, int x, bool upper) {
    int l = 0, r = static_cast<int>(a.size());
    while (l < r) {
        const int mid = l + (r - l) / 2;
        if (a[mid] < x || (upper && a[mid] == x)) l = mid + 1;
        else r = mid;
    }
    return l;
}

int exact(const std::vector<int>& a, int x) {
    const int i = bound(a, x, false);
    return i < static_cast<int>(a.size()) && a[i] == x ? i : -1;
}

long long min_capacity(const std::vector<int>& weights, int days) {
    long long l = *std::max_element(weights.begin(), weights.end());
    long long r = std::accumulate(weights.begin(), weights.end(), 0LL);
    while (l < r) {
        const long long mid = l + (r - l) / 2;
        long long load = 0;
        int used = 1;
        // 固定装运顺序，每天尽量装满。
        for (const int weight : weights) {
            if (load + weight > mid) {
                ++used;
                load = 0;
            }
            load += weight;
        }
        if (used <= days) r = mid;
        else l = mid + 1;
    }
    return l;
}

int main() {
    const std::vector<int> a{0, 2, 2, 2, 5};
    assert(exact(a, 2) == 1 && exact(a, 6) == -1);
    assert(bound(a, 2, false) == 1 && bound(a, 2, true) == 4);
    assert(min_capacity({3, 2, 2, 4, 1, 4}, 3) == 6);
    return 0;
}`
    },
    python: {
      header: 'from bisect import bisect_left, bisect_right',
      container: 'bisect.bisect_left / bisect.bisect_right',
      apis: [['bisect_left(a, x)', '给出第一个 ≥ x 的插入下标', 'O(log n)'],
        ['bisect_right(a, x)', '给出第一个 > x 的插入下标', 'O(log n)']],
      tips: ['精确匹配需要同时检查下标有效和值相等。', 'bisect 只查询位置，向列表中插入仍需要移动后缀。'],
      builtinCode: `from bisect import bisect_left, bisect_right

def bounds(a: list[int], x: int) -> tuple[int, int]:
    # 相同元素落在半开区间 [lo, hi)。
    return bisect_left(a, x), bisect_right(a, x)

if __name__ == "__main__":
    a = [0, 2, 2, 2, 5]
    assert bounds(a, 2) == (1, 4)
    assert bounds(a, 9) == (len(a), len(a))`,
      customCode: `def bound(a: list[int], x: int, upper: bool = False) -> int:
    l, r = 0, len(a)
    while l < r:
        mid = l + (r - l) // 2
        if a[mid] < x or (upper and a[mid] == x):
            l = mid + 1
        else:
            r = mid
    return l

def exact(a: list[int], x: int) -> int:
    i = bound(a, x)
    return i if i < len(a) and a[i] == x else -1

def min_capacity(weights: list[int], days: int) -> int:
    l, r = max(weights), sum(weights)
    while l < r:
        mid = l + (r - l) // 2
        used, load = 1, 0
        # 容量越大，按原顺序装运的天数不会增加。
        for weight in weights:
            if load + weight > mid:
                used, load = used + 1, 0
            load += weight
        if used <= days:
            r = mid
        else:
            l = mid + 1
    return l

if __name__ == "__main__":
    a = [0, 2, 2, 2, 5]
    assert exact(a, 2) == 1 and exact(a, 6) == -1
    assert bound(a, 2) == 1 and bound(a, 2, upper=True) == 4
    assert min_capacity([3, 2, 2, 4, 1, 4], 3) == 6`
    },
    scenarios: [
      scenario('按记录号查找', '索引', '索引已经有序，每次比较可淘汰约一半候选。', '在有序本地记录号表中定位一条记录。'),
      scenario('定位重复项范围', '数据统计', '两个边界可以直接得到匹配项数量。', '统计活动开始当天的所有日志条目。'),
      scenario('运力规划', '物流', '若当前运力可按期送达，更大运力也可行。', '估计在三天内按序运完一组包裹所需的最小容量。')
    ],
    keyTakeaway: '定义好区间与判定条件，确保每次更新缩小区间，并在收敛后按模式解释边界。',
    pitfalls: ['lower_bound 表示首个 ≥ 目标的位置，upper_bound 表示首个 > 目标的位置。',
      '边界等于数组长度时不能读取该下标，二分答案还需要先验证判定的单调性。']
  }, (input, options = {}) => options.submode === 'answer' ?
    buildAnswer(input, options) : buildSearch(input, options, options.submode ?? 'exact'));

  register('coordinate-compression', {
    coreIdea: '把原值映射为有序去重表中的下标，使稀疏值域变成连续编号。',
    complexity: complexity('O(n log n)', 'O(n log n)', 'O(n log n)', 'O(n)', '总体上界包含排序与逐项查排名。'),
    inputSpec: { mode: 'custom-and-preset', fields: [arrayField('values', '原值数组', { allowEmpty: true })] },
    presets: [
      preset('compress-sparse', '稀疏大值与负数', { values: [900000000, -5000, 12, 900000000, 0] }),
      preset('compress-equal', '全部相等', { values: [42, 42, 42] }),
      preset('compress-reversed', '逆序与重复小数', { values: [5, 3.5, 3.5, -1, -2] }),
      preset('compress-empty', '空数组', { values: [] })
    ],
    cpp: template(['<algorithm>', '<vector>'], `#include <algorithm>
#include <cassert>
#include <vector>

std::vector<int> compress(const std::vector<double>& a) {
    auto keys = a;
    std::sort(keys.begin(), keys.end());
    keys.erase(std::unique(keys.begin(), keys.end()), keys.end());
    std::vector<int> ranks;
    ranks.reserve(a.size());
    // 回到输入顺序逐项查排名。
    for (double value : a)
        ranks.push_back(static_cast<int>(std::lower_bound(keys.begin(), keys.end(), value) - keys.begin()));
    return ranks;
}

int main() {
    assert((compress({9, -5, 1, 9}) == std::vector<int>{2, 0, 1, 2}));
    assert((compress({5, 5}) == std::vector<int>{0, 0}));
    assert(compress({}).empty());
    return 0;
}`, ['保留去重表可通过排名反查原值。']),
    python: template(['bisect'], `from bisect import bisect_left

def compress(a: list[float]) -> list[int]:
    keys: list[float] = []
    # 排序后只需比较相邻值。
    for value in sorted(a):
        if not keys or keys[-1] != value:
            keys.append(value)
    return [bisect_left(keys, value) for value in a]

if __name__ == "__main__":
    assert compress([9, -5, 1, 9]) == [2, 0, 1, 2]
    assert compress([5, 5]) == [0, 0]
    assert compress([]) == []`, ['相等元素必须得到同一排名。']),
    scenarios: [
      scenario('逆序对统计', '竞赛', '树状数组可以按排名分配空间并统计前缀频次。', '统计含十亿级整数的数组中有多少逆序对。'),
      scenario('坐标扫描线', '计算几何', '只把实际出现的端点纳入工作索引。', '维护覆盖线段的端点，同时保留原坐标计算长度。'),
      scenario('有序值编码', '数据处理', '稀疏值可转为连续索引并保留大小关系。', '将只出现数种的价格值编码为有序编号。')
    ],
    keyTakeaway: '排序去重得到值域，按原顺序二分取排名。',
    pitfalls: ['排名之差不代表原值之差。', '二分时必须查去重表，输出则按原数组顺序排列。']
  }, buildCompression);

  register('greedy', {
    coreIdea: '无权区间调度每次选择最早结束的兼容活动；将任一最优解的首项换成它，后续活动仍可安排。',
    complexity: complexity('O(n log n)', 'O(n log n)', 'O(n log n)', 'O(n)', '排序为 O(n log n) 上界，扫描为 O(n)，空间计入副本与输出。'),
    inputSpec: { mode: 'custom-and-preset', fields: [
      { key: 'intervals', label: '活动区间（起点、终点）', type: 'matrix', maxRows: 8, maxCols: 2,
        minVal: -valueLimit, maxVal: valueLimit, placeholder: '每行一个活动，例如 1 3', hint: '按半开区间处理，起点须小于终点' }
    ] },
    presets: [
      preset('greedy-conflicts', '长活动挡住多个短活动', { intervals: [[0, 10], [3, 5], [1, 3], [5, 7], [4, 8]] }),
      preset('greedy-ties', '相同终点与首尾相接', { intervals: [[-4, -1], [-2, -1], [-1, 2], [2, 4]] }),
      preset('greedy-contained', '所有活动两两冲突', { intervals: [[0, 5], [1, 4], [2, 3]] }),
      preset('greedy-single', '只有一个活动', { intervals: [[2, 3]] })
    ],
    cpp: template(['<algorithm>', '<limits>', '<utility>', '<vector>'], `#include <algorithm>
#include <cassert>
#include <limits>
#include <utility>
#include <vector>

using Interval = std::pair<double, double>;

std::vector<Interval> choose(std::vector<Interval> activities) {
    std::sort(activities.begin(), activities.end(), [](auto a, auto b) {
        if (a.second != b.second) return a.second < b.second;
        return a.first < b.first;
    });
    double last_end = -std::numeric_limits<double>::infinity();
    std::vector<Interval> selected;
    for (const auto& activity : activities) {
        // 半开区间允许在同一时刻结束与开始。
        if (activity.first >= last_end) {
            selected.push_back(activity);
            last_end = activity.second;
        }
    }
    return selected;
}

int main() {
    assert((choose({{0, 10}, {3, 5}, {1, 3}, {5, 7}}) ==
            std::vector<Interval>{{1, 3}, {3, 5}, {5, 7}}));
    assert(choose({{0, 4}, {1, 3}, {2, 3}}).size() == 1);
    return 0;
}`, ['有收益权重时，最早结束策略通常不能保证收益最大。']),
    python: template(['内置 list / tuple'], `def choose(activities: list[tuple[float, float]]) -> list[tuple[float, float]]:
    selected: list[tuple[float, float]] = []
    last_end = float("-inf")
    # 按结束时间排序，给后续活动留下尽量多的时间。
    for start, end in sorted(activities, key=lambda interval: (interval[1], interval[0])):
        if start >= last_end:
            selected.append((start, end))
            last_end = end
    return selected

if __name__ == "__main__":
    assert choose([(0, 10), (3, 5), (1, 3), (5, 7)]) == [(1, 3), (3, 5), (5, 7)]
    assert len(choose([(0, 4), (1, 3), (2, 3)])) == 1`, ['比较条件与区间的开闭约定要一致。']),
    scenarios: [
      scenario('单间会议室排程', '排班', '选结束最早的可用会议可为后续会议保留时间。', '从有固定起止时间的预约中接待最多场会议。'),
      scenario('独占设备安排', '生产管理', '可用性只取决于上一次设备释放时间。', '在测试台上运行尽量多项互不重叠的测试。'),
      scenario('选择最多节目', '活动组织', '每项贡献一次计数，可用交换论证保证总数。', '在单个舞台上安排最多场有固定演出时段的节目。')
    ],
    keyTakeaway: '活动数量最大化时，选择最早结束且兼容的活动，并维护它的结束时间。',
    pitfalls: ['最早开始可能先选中一个长活动，挡住多个短活动。', '有权区间调度需要考虑累计收益，不能沿用无权策略。']
  }, buildGreedy);
})(window);

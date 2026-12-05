(function (global) {
  'use strict';
  const CSLab = global.CSLab;
  if (!CSLab) return;

  const stepLimit = Symbol('stepLimit');
  const maxValue = 9999;
  const maxCountRange = 64;

  function register(id, detail, algorithms, secondaryLabel) {
    const entry = CSLab.getTopicIndexEntry(id);
    CSLab.registerTopic({ ...entry, ...detail });
    CSLab.registerAlgoVisualizer(id, {
      buildFrames(input, options = {}) {
        const submode = options.submode ?? entry.submodes?.[0].key;
        const { pseudoCode, run } = algorithms[submode ?? 'default'];
        const limit = Number.isSafeInteger(options.maxSteps) ? Math.max(0, Math.min(2000, options.maxSteps)) : 2000;
        const values = input.values;
        if (!Array.isArray(values) || values.length > 20 ||
            !values.every(value => Number.isFinite(value) && Math.abs(value) <= maxValue)) {
          throw new Error('数组最多包含 20 个绝对值不超过 9999 的数字。');
        }
        const items = values.map((value, origin) => ({ value, origin }));
        const min = Math.min(0, ...values);
        const max = Math.max(0, ...values);
        const frames = [];
        const tape = { topicId: id, submode, pseudoCode, frames, truncated: false };
        function bars(list, pointers = [], stateAt = () => 'default', ranges = []) {
          return { pointers, ranges, items: list.map((item, i) => item ? {
            value: item.value, indexLabel: `原 ${item.origin}`, state: stateAt(i),
            barHeightRatio: max === min ? 0.5 : 0.12 + 0.88 * (item.value - min) / (max - min)
          } : { value: '·', indexLabel: i, state: 'muted' }) };
        }
        function emit(line, explanation, settings = {}) {
          if (frames.length > limit) throw stepLimit;
          const { pointers = [], states = {}, ranges = [], extra, counts, buckets,
            variables = {}, active, stack } = settings;
          const stageState = { main: bars(items, pointers, i => states[i], ranges) };
          if (extra) stageState.extra = bars(extra.items, extra.pointers, i => extra.states?.[i]);
          if (buckets) stageState.buckets = { items: buckets.labels.map((label, i) => ({
            indexLabel: label, value: counts ? counts[i] : buckets.values[i].map(item => item.value).join(' · ') || '∅',
            state: buckets.active === i ? 'active' : 'default'
          })) };
          const auxState = { variables: Object.entries(variables).map(([name, value]) => ({
            name, value: String(value), highlight: name === active
          })) };
          if (stack) auxState.stack = stack.slice();
          frames.push({ stepIndex: frames.length, activePseudoLines: [line], explanation, stageState, auxState });
        }
        try {
          run(items, emit);
        } catch (error) {
          if (error !== stepLimit) throw error;
          tape.truncated = true;
        }
        return tape;
      },
      createStage(host, ctx) {
        const views = new Map();
        const labels = { main: '排序数组 · 下方标记原始下标', extra: secondaryLabel, buckets: '桶 · 下方标记桶编号或键' };
        return {
          render(snapshot) {
            for (const [key, view] of views) view.panel.hidden = !snapshot[key];
            for (const [key, data] of Object.entries(snapshot)) {
              if (!views.has(key)) {
                const panel = document.createElement('section');
                const heading = document.createElement('h4');
                heading.textContent = labels[key];
                panel.appendChild(heading);
                host.appendChild(panel);
                views.set(key, { panel, view: ctx.primitives.createArrayBarView(panel, { label: labels[key] }) });
              }
              views.get(key).view.render(data);
            }
          },
          destroy() {
            for (const { panel, view } of views.values()) {
              view.destroy();
              panel.remove();
            }
          }
        };
      }
    });
  }

  function pointer(index, label, colorRole = 'primary') { return { index, label, colorRole }; }
  function range(start, end, label, role = 'partition') { return { start, end, label, role }; }
  function swap(items, i, j) { [items[i], items[j]] = [items[j], items[i]]; }

  function complexity(best, average, worst, space, details) {
    return {
      best: { text: best, level: 'good' }, average: { text: average, level: 'ok' },
      worst: { text: worst, level: 'warn' }, space: { text: space, level: 'ok' }, ...details
    };
  }

  function scenario(title, tag, why, example) { return { title, tag, why, example }; }

  function presets(label, values) {
    return [
      { id: 'mixed', label, input: { values } },
      { id: 'reverse', label: '完全逆序', input: { values: [8, 6, 5, 3, 1, 0] } },
      { id: 'equal', label: '全部相等', input: { values: [4, 4, 4, 4] } },
      { id: 'empty', label: '空数组', input: { values: [] } },
      { id: 'single', label: '仅有一项', input: { values: [0] } }
    ];
  }

  function inputSpec(hint = '最多 20 项，支持逗号或空格分隔') {
    return { mode: 'custom-and-preset', fields: [{
      key: 'values', label: '排序数组', type: 'number-array', maxLen: 20,
      minVal: -maxValue, maxVal: maxValue, allowEmpty: true, placeholder: '4, 1, 3, 1, 0', hint
    }] };
  }

  function cppSort(builtinCode, customCode, tips, stable = true) {
    const name = stable ? 'std::stable_sort' : 'std::sort';
    return { header: '#include <algorithm>', container: name, builtinCode, customCode, tips,
      apis: [[`${name}(first, last)`, stable ? '就地稳定排序半开区间' : '就地排序半开区间',
        stable ? '缓冲充足时 O(n log n)，否则 O(n log² n)' : 'O(n log n) 次比较'],
      [`${name}(first, last, comp)`, '按严格弱序比较器排序', '同默认比较版本']] };
  }

  function pythonSort(builtinCode, customCode, tips) {
    return { header: '内置函数与 list 方法', container: 'sorted / list.sort', builtinCode, customCode, tips,
      apis: [['sorted(iterable, key=...)', '返回稳定排序后的新列表', '最坏 O(n log n)'],
        ['values.sort(key=...)', '就地稳定排序列表', '最坏 O(n log n)']] };
  }

  const cppStableBuiltin = `#include <algorithm>
#include <cassert>
#include <utility>
#include <vector>

int main() {
    std::vector<std::pair<int, char>> records{{2, 'A'}, {1, 'B'}, {2, 'C'}};
    // 只比较键，等键记录保留进入顺序。
    std::stable_sort(records.begin(), records.end(), [](const auto& a, const auto& b) {
        return a.first < b.first;
    });
    assert(records[0].second == 'B' && records[1].second == 'A' && records[2].second == 'C');
    return 0;
}`;

  const pythonStableBuiltin = `if __name__ == "__main__":
    records: list[tuple[int, str]] = [(2, "A"), (1, "B"), (2, "C")]
    # 只按键比较，观察等键记录的原顺序。
    ordered = sorted(records, key=lambda record: record[0])
    assert ordered == [(1, "B"), (2, "A"), (2, "C")]`;

  function simpleRecorder(items, emit, stable) {
    let comparisons = 0;
    let swaps = 0;
    function show(line, explanation, indices = {}, left = 0, right = items.length - 1, finished = false) {
      const pointers = Object.entries(indices).map(([name, index]) => pointer(index, name, name === 'min' ? 'accent' : 'primary'));
      const states = {};
      for (let i = 0; i < items.length; i++) if (finished || i < left || i > right) states[i] = 'sorted';
      pointers.forEach(p => { states[p.index] = line === 2 ? 'compare' : 'active'; });
      emit(line, explanation, {
        pointers, states, variables: { 比较次数: comparisons, 交换次数: swaps, 稳定性: stable ? '稳定' : '不稳定', ...indices },
        active: line === 2 ? '比较次数' : line === 3 ? '交换次数' : '稳定性'
      });
    }
    show(1, '读入待排序数组，比较和交换次数都从零开始。');
    return {
      compare(i, j, indices, left, right) {
        comparisons++;
        show(2, `比较原下标 ${items[i].origin} 的 ${items[i].value} 和原下标 ${items[j].origin} 的 ${items[j].value}。`, indices, left, right);
        return items[i].value > items[j].value;
      },
      exchange(i, j, indices, left, right) {
        swap(items, i, j);
        swaps++;
        show(3, `交换当前位置 ${i} 与 ${j} 的元素，累计交换 ${swaps} 次。`, indices, left, right);
      },
      progress(explanation, left, right, indices) { show(4, explanation, indices, left, right); },
      finish() { show(5, `排序结束，共比较 ${comparisons} 次、交换 ${swaps} 次。`, {}, 0, -1, true); }
    };
  }

  function bubble(items, emit) {
    const log = simpleRecorder(items, emit, true);
    for (let end = items.length - 1; end > 0; end--) {
      let changed = false;
      for (let i = 0; i < end; i++) {
        const indices = { i, j: i + 1 };
        if (log.compare(i, i + 1, indices, 0, end)) {
          log.exchange(i, i + 1, indices, 0, end);
          changed = true;
        }
      }
      log.progress(changed ? `本趟最大值已固定在下标 ${end}，缩小待比较区间。` : '本趟没有交换，剩余区间已经有序。',
        0, changed ? end - 1 : -1);
      if (!changed) break;
    }
    log.finish();
  }

  function selection(items, emit) {
    const log = simpleRecorder(items, emit, false);
    for (let i = 0; i + 1 < items.length; i++) {
      let min = i;
      for (let j = i + 1; j < items.length; j++) {
        if (log.compare(min, j, { i, j, min }, i, items.length - 1)) {
          min = j;
          log.progress(`下标 ${min} 的值更小，更新本趟最小值候选。`, i, items.length - 1, { i, min });
        }
      }
      if (min !== i) log.exchange(i, min, { i, min }, i, items.length - 1);
      log.progress(`将下标 ${i} 纳入有序前缀。`, i + 1, items.length - 1);
    }
    log.finish();
  }

  function insertion(items, emit) {
    const log = simpleRecorder(items, emit, true);
    for (let i = 1; i < items.length; i++) {
      let j = i;
      while (j > 0 && log.compare(j - 1, j, { i, j, 前项: j - 1 }, 0, items.length - 1)) {
        log.exchange(j - 1, j, { i, j: j - 1 }, 0, items.length - 1);
        j--;
      }
      log.progress(`当前元素插入下标 ${j}，前 ${i + 1} 项已恢复有序。`, i + 1, items.length - 1);
    }
    log.finish();
  }

  register('simple-sorting', {
    coreIdea: '冒泡每趟把最大值推向尾部，选择每趟固定最小值，插入则将新元素放进已排序前缀。',
    complexity: complexity('O(n) / O(n²)', 'O(n²)', 'O(n²)', 'O(1)', {
      inPlace: true, note: '冒泡提前退出与插入的最佳情况为 O(n)，选择仍需 O(n²)；冒泡与插入在严格大于时交换，保持稳定。'
    }),
    presets: [...presets('观察等键相对顺序', [2, 2, 1, 5, 3, 3]),
      { id: 'ordered', label: '已经有序', input: { values: [1, 2, 3, 4, 5] } }],
    inputSpec: inputSpec(),
    cpp: cppSort(cppStableBuiltin, `#include <cassert>
#include <utility>
#include <vector>

void bubble(std::vector<int>& a) {
    for (int end = static_cast<int>(a.size()) - 1; end > 0; --end) {
        bool changed = false;
        for (int i = 0; i < end; ++i) {
            if (a[i] <= a[i + 1]) continue;  // 等值项保留顺序
            std::swap(a[i], a[i + 1]);
            changed = true;
        }
        if (!changed) break;
    }
}

void selection(std::vector<int>& a) {
    for (std::size_t i = 0; i + 1 < a.size(); ++i) {
        std::size_t min = i;
        for (std::size_t j = i + 1; j < a.size(); ++j)
            if (a[j] < a[min]) min = j;
        if (min != i) std::swap(a[i], a[min]);
    }
}

void insertion(std::vector<int>& a) {
    for (std::size_t i = 1; i < a.size(); ++i)
        for (std::size_t j = i; j > 0 && a[j - 1] > a[j]; --j)
            std::swap(a[j - 1], a[j]);  // 向左插入有序前缀
}

int main() {
    const std::vector<int> expected{1, 2, 2, 5};
    for (auto sort : {bubble, selection, insertion}) {
        std::vector<int> a{2, 5, 2, 1};
        sort(a);
        assert(a == expected);
    }
    return 0;
}`, ['比较器使用严格小于；等值时返回 false。']),
    python: pythonSort(pythonStableBuiltin, `def bubble(a: list[int]) -> None:
    for end in range(len(a) - 1, 0, -1):
        changed = False
        for i in range(end):
            if a[i] > a[i + 1]:  # 等值项无需交换
                a[i], a[i + 1] = a[i + 1], a[i]
                changed = True
        if not changed:
            break

def selection(a: list[int]) -> None:
    for i in range(len(a) - 1):
        minimum = i
        for j in range(i + 1, len(a)):
            if a[j] < a[minimum]:
                minimum = j
        if minimum != i:
            a[i], a[minimum] = a[minimum], a[i]

def insertion(a: list[int]) -> None:
    for i in range(1, len(a)):
        j = i
        while j > 0 and a[j - 1] > a[j]:
            a[j - 1], a[j] = a[j], a[j - 1]
            j -= 1

if __name__ == "__main__":
    for sort in (bubble, selection, insertion):
        data = [2, 5, 2, 1]
        sort(data)
        assert data == [1, 2, 2, 5]`, ['使用带原始下标的记录观察稳定性。']),
    scenarios: [
      scenario('增量维护短列表', '交互应用', '插入排序可利用已有的有序前缀', '将最新支付金额插入本地的短排名。'),
      scenario('控制写入次数', '存储', '选择排序每趟至多交换一次', '整理少量记录时减少写入较慢的存储介质。'),
      scenario('识别已有序数据', '教学', '带提前退出的冒泡排序用一趟比较即可确认有序', '用已排序列表对照冒泡的最佳情况。')
    ],
    keyTakeaway: '比较次数和交换次数刻画不同成本，等键的原始次序体现稳定性。',
    pitfalls: ['跨位置交换可能改变等键顺序，即使比较时使用严格小于。', '统计交换时应排除没有改变位置的自交换。']
  }, {
    bubble: { run: bubble, pseudoCode: ['读取数组并清空计数器', '比较相邻两项', '前项较大时交换', '固定尾部，整趟无交换则结束', '返回有序数组'] },
    selection: { run: selection, pseudoCode: ['读取数组并清空计数器', '扫描未排序后缀并比较最小值候选', '将最小值与后缀首项交换', '更新候选或扩展有序前缀', '返回有序数组'] },
    insertion: { run: insertion, pseudoCode: ['读取数组并清空计数器', '从当前位置向左比较', '将比前项小的元素交换到左边', '确认插入位置并扩展有序前缀', '返回有序数组'] }
  });
  function mergeSort(items, emit) {
    const temp = Array(items.length).fill(null);
    const stack = [];
    let inversions = 0;
    function step(line, explanation, left, right, indices = {}, write = -1, finished = false) {
      const { mid, i, j, k } = indices;
      const pointers = [];
      const states = {};
      if (i !== undefined && i <= mid) pointers.push(pointer(i, 'i'));
      if (j !== undefined && j <= right) pointers.push(pointer(j, 'j', 'accent'));
      pointers.forEach(p => { states[p.index] = 'compare'; });
      if (write !== -1 && line === 6) {
        pointers.push(pointer(write, '写回'));
        states[write] = 'active';
      }
      if (finished) for (let index = left; index <= right; index++) states[index] = 'sorted';
      const ranges = [range(left, right, finished ? '有序区间' : '当前区间', finished ? 'sorted' : 'partition')];
      if (mid !== undefined && !finished) {
        ranges.push(range(left, mid, '左半段', 'window'), range(mid + 1, right, '右半段', 'window'));
      }
      emit(line, explanation, {
        pointers, states, ranges, stack, variables: { l: left, r: right, ...indices, 逆序对: inversions }, active: '逆序对',
        extra: { items: temp, pointers: k === undefined ? [] : [pointer(k, 'k')], states: { [write]: 'active' } }
      });
    }
    function sort(left, right) {
      if (left >= right) return;
      const mid = Math.floor((left + right) / 2);
      stack.push(`[${left}, ${right}]`);
      step(2, `在下标 ${mid} 处二分区间 [${left}, ${right}]。`, left, right, { mid });
      sort(left, mid);
      sort(mid + 1, right);
      temp.fill(null);
      let i = left;
      let j = mid + 1;
      for (let k = left; k <= right; k++) {
        const indices = { mid, i, j, k };
        if (i <= mid && j <= right) {
          step(3, `比较左右首项 ${items[i].value} 和 ${items[j].value}，相等时优先取左项。`, left, right, indices);
        }
        if (j > right || (i <= mid && items[i].value <= items[j].value)) {
          temp[k] = items[i++];
          step(4, `将左侧的 ${temp[k].value} 写入辅助数组下标 ${k}。`, left, right, indices, k);
        } else {
          const added = mid - i + 1;
          inversions += added;
          temp[k] = items[j++];
          step(5, added ? `右侧的 ${temp[k].value} 小于剩余 ${added} 个左项，追加这些跨区间逆序对。` :
            `左半段已取空，将右侧的 ${temp[k].value} 写入辅助数组。`, left, right, indices, k);
        }
      }
      for (let k = left; k <= right; k++) {
        items[k] = temp[k];
        step(6, `将辅助数组的 ${temp[k].value} 写回原数组下标 ${k}。`, left, right, { mid, k }, k);
      }
      step(7, `区间 [${left}, ${right}] 完成归并。`, left, right, {}, -1, true);
      stack.pop();
    }
    step(1, '准备从原数组划分区间，辅助数组尚为空。', 0, items.length - 1);
    sort(0, items.length - 1);
    step(8, `排序结束，原数组共有 ${inversions} 个逆序对。`, 0, items.length - 1, {}, -1, true);
  }

  register('merge-sort', {
    coreIdea: '先将两个半段分别排序，再用双指针合并并回写；从右半段取较小元素时可批量计算跨区间逆序对。',
    complexity: complexity('O(n log n)', 'O(n log n)', 'O(n log n)', 'O(n)', { stable: true, inPlace: false }),
    presets: presets('重复键与跨区间逆序对', [5, 2, 4, 2, 1]),
    inputSpec: inputSpec(),
    cpp: cppSort(cppStableBuiltin, `#include <cassert>
#include <vector>

long long merge_sort(std::vector<int>& a, std::vector<int>& tmp, int left, int right) {
    if (left >= right) return 0;
    int mid = left + (right - left) / 2;
    long long inversions = merge_sort(a, tmp, left, mid);
    inversions += merge_sort(a, tmp, mid + 1, right);
    int i = left, j = mid + 1;
    for (int k = left; k <= right; ++k) {
        if (j > right || (i <= mid && a[i] <= a[j])) {
            tmp[k] = a[i++];  // 等值时优先取左半段
        } else {
            tmp[k] = a[j++];
            inversions += mid - i + 1;
        }
    }
    for (int k = left; k <= right; ++k) a[k] = tmp[k];
    return inversions;
}

int main() {
    std::vector<int> values{3, 1, 2, 1}, tmp(values.size());
    assert(merge_sort(values, tmp, 0, static_cast<int>(values.size()) - 1) == 4);
    assert((values == std::vector<int>{1, 1, 2, 3}));
    return 0;
}`, ['std::stable_sort 能保证稳定排序，库接口不返回逆序对数。']),
    python: pythonSort(pythonStableBuiltin, `def merge_sort(a: list[int]) -> int:
    tmp = [0] * len(a)

    def sort(left: int, right: int) -> int:
        if left >= right:
            return 0
        mid = (left + right) // 2
        inversions = sort(left, mid) + sort(mid + 1, right)
        i, j = left, mid + 1
        for k in range(left, right + 1):
            if j > right or (i <= mid and a[i] <= a[j]):
                tmp[k] = a[i]  # 保留相等元素的次序
                i += 1
            else:
                tmp[k] = a[j]
                j += 1
                inversions += mid - i + 1
        for k in range(left, right + 1):
            a[k] = tmp[k]
        return inversions

    return sort(0, len(a) - 1)

if __name__ == "__main__":
    values = [3, 1, 2, 1]
    assert merge_sort(values) == 4
    assert values == [1, 1, 2, 3]`, ['辅助数组可在递归调用之间复用。']),
    scenarios: [
      scenario('分块文件排序', '外部排序', '有序块能顺序读入并归并', '将两个已按时间排列的日志块合成一条时间线。'),
      scenario('衡量排名变动', '统计', '逆序对数统计相对次序颠倒的成对元素', '把前一期排名映射为编号后统计新排名的逆序对。'),
      scenario('多关键字排序', '数据处理', '稳定合并能保留等键记录的次级顺序', '先按工号排序，再归并排序到同部门。')
    ],
    keyTakeaway: '先分后合，左半段优先处理等键，右小于左时批量累加逆序对。',
    pitfalls: ['等值项不能计入逆序对，优先取左项还可保证稳定。', '两个子区间都排序完成后，才能用双指针归并。']
  }, { default: { run: mergeSort, pseudoCode: [
    '准备输入与辅助数组', '区间 [l,r] 在 mid 处分割并先排序两半', '比较左右指针所指的值',
    '左侧较小或等值时取左项', '取右项并累加尚未合并的左项数', '逐个写回原数组', '当前区间归并完成', '返回有序数组与逆序对数'
  ] } }, '归并辅助数组');

  function quickSort(items, emit, scheme) {
    const stack = [];
    const fixed = new Set();
    function step(line, explanation, left, right, pivot, pointers = [], splitAt, parts = []) {
      const states = {};
      for (const i of fixed) states[i] = 'sorted';
      pointers.forEach(p => { states[p.index] = line === 3 || line === 4 ? 'compare' : 'active'; });
      const pivotIndex = pivot === undefined ? -1 : items.indexOf(pivot);
      const indices = Object.fromEntries(pointers.map(p => [p.label, p.index]));
      if (pivotIndex !== -1) {
        states[pivotIndex] = 'pivot';
        pointers = [...pointers, pointer(pivotIndex, 'pivot', 'warn')];
      }
      emit(line, explanation, {
        pointers, states, stack, ranges: [range(left, right, '当前区间'), ...parts],
        variables: { l: left, r: right, pivot: pivot?.value ?? '—', ...indices, 分界: splitAt ?? '—' },
        active: splitAt === undefined ? 'pivot' : '分界'
      });
    }
    function lomuto(left, right, pivot) {
      let i = left;
      for (let j = left; j < right; j++) {
        const pointers = [pointer(i, 'i'), pointer(j, 'j', 'accent')];
        step(3, `比较 a[${j}] = ${items[j].value} 与基准值 ${pivot.value}，i 指向左侧下一个可写位置。`, left, right, pivot, pointers);
        if (items[j].value <= pivot.value) {
          if (i !== j) swap(items, i, j);
          step(4, i === j ? `下标 ${j} 的元素已在左区，向右移动 i。` : `将下标 ${j} 的元素换入左区下标 ${i}。`, left, right, pivot, pointers);
          i++;
        }
      }
      if (i !== right) swap(items, i, right);
      fixed.add(i);
      step(5, `将基准值放在最终下标 ${i}，后续递归跳过该位置。`, left, right, pivot, [], i,
        [range(left, i - 1, '≤ pivot', 'window'), range(i + 1, right, '> pivot', 'window')]);
      return i;
    }
    function hoare(left, right, pivot) {
      let i = left - 1;
      let j = right + 1;
      while (true) {
        do {
          i++;
          step(3, `左指针检查 a[${i}] = ${items[i].value} 是否已经达到基准值 ${pivot.value}。`,
            left, right, pivot, [pointer(i, 'i'), pointer(j, 'j', 'accent')]);
        } while (items[i].value < pivot.value);
        do {
          j--;
          step(4, `右指针检查 a[${j}] = ${items[j].value} 是否已经降到基准值 ${pivot.value}。`,
            left, right, pivot, [pointer(i, 'i'), pointer(j, 'j', 'accent')]);
        } while (items[j].value > pivot.value);
        const pointers = [pointer(i, 'i'), pointer(j, 'j', 'accent')];
        if (i >= j) {
          step(6, `指针相遇或交错，以下标 ${j} 为分界保留两个子区间。`, left, right, pivot, pointers, j,
            [range(left, j, '≤ pivot', 'window'), range(j + 1, right, '≥ pivot', 'window')]);
          return j;
        }
        swap(items, i, j);
        step(5, `交换停下的两项，下轮从下标 ${i} 和 ${j} 继续向内搜索。`, left, right, pivot, pointers);
      }
    }
    function sort(left, right) {
      if (left >= right) {
        if (left === right) fixed.add(left);
        return;
      }
      stack.push(`[${left}, ${right}]`);
      const useLomuto = scheme === 'lomuto';
      const pivot = items[useLomuto ? right : Math.floor((left + right) / 2)];
      step(2, `从区间 [${left}, ${right}] 的${useLomuto ? '末' : '中间'}位置选择基准值 ${pivot.value}。`, left, right, pivot);
      const splitAt = useLomuto ? lomuto(left, right, pivot) : hoare(left, right, pivot);
      const leftEnd = useLomuto ? splitAt - 1 : splitAt;
      sort(left, leftEnd);
      sort(splitAt + 1, right);
      stack.pop();
    }
    step(1, '读取原数组，等待划分首个区间。', 0, items.length - 1);
    sort(0, items.length - 1);
    step(scheme === 'lomuto' ? 6 : 7, '所有递归区间已处理完成，数组整体有序。', 0, items.length - 1);
  }

  register('quick-sort', {
    coreIdea: '用基准值把区间分为两个较小区间，递归完成排序；Lomuto 固定基准位置，Hoare 返回两个子区间的分界。',
    complexity: complexity('O(n log n)', 'O(n log n)', 'O(n²)', 'O(log n) / O(n)', {
      stable: false, inPlace: true, note: '分区就地交换；不平衡的递归会使栈深由平均 O(log n) 增至最坏 O(n)。'
    }),
    presets: presets('混合数值与重复基准', [4, 2, 4, 1, 7, 3, 4]),
    inputSpec: inputSpec(),
    cpp: cppSort(`#include <algorithm>
#include <cassert>
#include <vector>

int main() {
    std::vector<int> values{4, 2, 4, 1};
    std::sort(values.begin(), values.end());  // 标准库排序接口
    assert((values == std::vector<int>{1, 2, 4, 4}));
    return 0;
}`, `#include <cassert>
#include <utility>
#include <vector>

int lomuto(std::vector<int>& a, int left, int right) {
    const int pivot = a[right];
    int i = left;
    for (int j = left; j < right; ++j)
        if (a[j] <= pivot) std::swap(a[i++], a[j]);
    std::swap(a[i], a[right]);
    return i;  // 基准已就位
}

int hoare(std::vector<int>& a, int left, int right) {
    const int pivot = a[left + (right - left) / 2];
    int i = left - 1, j = right + 1;
    for (;;) {
        do { ++i; } while (a[i] < pivot);
        do { --j; } while (a[j] > pivot);
        if (i >= j) return j;  // 这是分界下标
        std::swap(a[i], a[j]);
    }
}

void quick_sort(std::vector<int>& a, int left, int right, bool use_hoare) {
    if (left >= right) return;
    int split = use_hoare ? hoare(a, left, right) : lomuto(a, left, right);
    quick_sort(a, left, use_hoare ? split : split - 1, use_hoare);
    quick_sort(a, split + 1, right, use_hoare);
}

int main() {
    for (bool use_hoare : {false, true}) {
        std::vector<int> a{4, 2, 4, 1, 4};
        quick_sort(a, 0, static_cast<int>(a.size()) - 1, use_hoare);
        assert((a == std::vector<int>{1, 2, 4, 4, 4}));
    }
    return 0;
}`, ['std::sort 的标准接口保证比较次数上界，不规定内部采用哪种分区。'], false),
    python: pythonSort(pythonStableBuiltin, `def lomuto(a: list[int], left: int, right: int) -> int:
    pivot = a[right]
    i = left
    for j in range(left, right):
        if a[j] <= pivot:
            a[i], a[j] = a[j], a[i]
            i += 1
    a[i], a[right] = a[right], a[i]
    return i

def hoare(a: list[int], left: int, right: int) -> int:
    pivot = a[(left + right) // 2]
    i, j = left - 1, right + 1
    while True:
        i += 1
        while a[i] < pivot:
            i += 1
        j -= 1
        while a[j] > pivot:
            j -= 1
        if i >= j:
            return j  # 递归左区间时保留分界下标
        a[i], a[j] = a[j], a[i]

def quick_sort(a: list[int], left: int, right: int, use_hoare: bool = False) -> None:
    if left >= right:
        return
    split = hoare(a, left, right) if use_hoare else lomuto(a, left, right)
    quick_sort(a, left, split if use_hoare else split - 1, use_hoare)
    quick_sort(a, split + 1, right, use_hoare)

if __name__ == "__main__":
    for use_hoare in (False, True):
        data = [4, 2, 4, 1, 4]
        quick_sort(data, 0, len(data) - 1, use_hoare)
        assert data == [1, 2, 4, 4, 4]`, ['Python 排序 API 保证稳定，手写快排用于观察就地分区。']),
    scenarios: [
      scenario('原地重排数值', '计算', '分区通过交换实现，额外空间主要来自递归栈', '整理一批等尺寸的内存记录。'),
      scenario('第 k 小选择', '统计', '分区后可只继续处理与所求名次有关的区间', '利用 Lomuto 分区寻找第 75 百分位所在的记录。'),
      scenario('分区策略对比', '性能分析', '两种分区对大量重复键的行为不同', '在全相等数据上观察递归深度和指针停靠。')
    ],
    keyTakeaway: '分区的返回含义决定递归边界，基准值相同也要让指针和区间继续缩小。',
    pitfalls: ['Lomuto 递归时跳过基准位置，Hoare 左子区间则需要保留分界下标。', 'Hoare 的扫描在等于基准时停止，每轮交换后两个指针都须继续移动。']
  }, {
    lomuto: { run: (items, emit) => quickSort(items, emit, 'lomuto'), pseudoCode: [
      '读取数组', '取末项作 pivot，i 从左端开始', 'j 逐项扫描并比较 pivot',
      '若 a[j] ≤ pivot，交换 a[i]、a[j] 并推进 i', '将 pivot 放到 i，递归处理 [l,i−1] 和 [i+1,r]', '返回有序数组'
    ] },
    hoare: { run: (items, emit) => quickSort(items, emit, 'hoare'), pseudoCode: [
      '读取数组', '取中间项的值作 pivot，指针从两端之外开始', '推进 i，直到 a[i] ≥ pivot', '回退 j，直到 a[j] ≤ pivot',
      '若 i < j，交换两项并继续', '若 i ≥ j，递归处理 [l,j] 和 [j+1,r]', '返回有序数组'
    ] }
  });
  function linearRecorder(items, emit) {
    if (!items.every(item => Number.isSafeInteger(item.value))) throw new Error('线性时间排序只接受整数。');
    const values = items.map(item => item.value);
    const min = values.length ? Math.min(...values) : 0;
    const max = values.length ? Math.max(...values) : 0;
    function done(line, variables) {
      emit(line, '收集完成，数组已按键值从小到大排列。', {
        states: Object.fromEntries(items.map((_, i) => [i, 'sorted'])), variables
      });
    }
    return { min, max, done };
  }

  function countingSort(items, emit) {
    const { min, max, done } = linearRecorder(items, emit);
    const span = max - min + 1;
    if (span > maxCountRange) throw new Error(`计数模式的值域宽度（最大值 − 最小值 + 1）超出上限 ${maxCountRange}。`);
    const counts = Array(span).fill(0);
    const labels = counts.map((_, i) => min + i);
    const output = Array(items.length).fill(null);
    function step(line, explanation, phase, inputIndex = -1, bucket = -1, outputIndex = -1) {
      emit(line, explanation, {
        pointers: [pointer(inputIndex, 'i')], states: { [inputIndex]: 'active' },
        buckets: { labels, active: bucket }, counts,
        extra: { items: output, pointers: [pointer(outputIndex, '位置')], states: { [outputIndex]: 'active' } },
        variables: { 阶段: phase, 最小键: min, 值域宽度: span, 键: labels[bucket] ?? '—', 位置: outputIndex < 0 ? '—' : outputIndex }, active: '阶段'
      });
    }
    step(1, `按键值偏移分配 ${span} 个计数槽，输出数组尚为空。`, '初始化');
    items.forEach((item, i) => {
      const bucket = item.value - min;
      counts[bucket]++;
      step(2, `键 ${item.value} 的频次增加为 ${counts[bucket]}。`, '频次', i, bucket);
    });
    for (let i = 1; i < span && items.length; i++) {
      counts[i] += counts[i - 1];
      step(3, `累加前一个槽，得到不大于 ${labels[i]} 的元素共 ${counts[i]} 个。`, '前缀计数', -1, i);
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const bucket = item.value - min;
      const position = --counts[bucket];
      output[position] = item;
      step(4, `从右向左读取键 ${item.value}，递减其计数并放入输出位置 ${position}。`, '稳定放置', i, bucket, position);
    }
    output.forEach((item, i) => { items[i] = item; });
    done(5, { 阶段: '完成', 值域宽度: span, 稳定性: '稳定' });
  }

  function bucketSort(items, emit) {
    const { min, max, done } = linearRecorder(items, emit);
    const span = max - min + 1;
    const width = Math.ceil(span / Math.min(span, items.length || 1));
    const lists = Array.from({ length: Math.ceil(span / width) }, () => []);
    const labels = lists.map((_, i) => `${min + i * width}…${Math.min(max, min + (i + 1) * width - 1)}`);
    const output = Array(items.length).fill(null);
    function step(line, explanation, bucket = -1, i = -1, position = -1) {
      emit(line, explanation, {
        pointers: [pointer(i, 'i')], states: { [i]: 'active' }, buckets: { labels, values: lists, active: bucket },
        extra: { items: output, pointers: [pointer(position, '位置')], states: { [position]: 'active' } },
        variables: { 最小键: min, 桶宽: width, 桶编号: bucket < 0 ? '—' : bucket, 键范围: labels[bucket] ?? '—' }, active: '桶编号'
      });
    }
    step(1, `将值域拆为 ${lists.length} 个连续的整数区间。`);
    items.forEach((item, i) => {
      const bucket = Math.floor((item.value - min) / width);
      lists[bucket].push(item);
      step(2, `键 ${item.value} 映射到 ${bucket} 号桶，并追加到桶尾。`, bucket, i);
    });
    lists.forEach((list, bucket) => {
      if (list.length < 2) return;
      step(3, `开始对 ${bucket} 号桶内的 ${list.length} 项进行插入排序。`, bucket);
      for (let i = 1; i < list.length; i++) {
        for (let j = i; j > 0 && list[j - 1].value > list[j].value; j--) {
          swap(list, j - 1, j);
          step(3, `交换 ${bucket} 号桶内逆序的相邻项，逐步恢复桶内有序。`, bucket);
        }
      }
    });
    let position = 0;
    lists.forEach((list, bucket) => {
      list.forEach(item => {
        output[position] = item;
        step(4, `依桶编号收集键 ${item.value}，写入输出下标 ${position}。`, bucket, -1, position);
        position++;
      });
    });
    output.forEach((item, i) => { items[i] = item; });
    done(5, { 桶宽: width, 桶数: lists.length, 稳定性: '稳定（桶内用插入排序）' });
  }

  function radixSort(items, emit) {
    const { min, max, done } = linearRecorder(items, emit);
    const offset = Math.max(0, -min);
    const labels = Array.from({ length: 10 }, (_, digit) => digit);
    let place = 1;
    let lists = labels.map(() => []);
    let output = Array(items.length).fill(null);
    function step(line, explanation, bucket = -1, inputIndex = -1, outputIndex = -1) {
      emit(line, explanation, {
        pointers: [pointer(inputIndex, 'i')], states: { [inputIndex]: 'active' },
        buckets: { labels, values: lists, active: bucket },
        extra: { items: output, pointers: [pointer(outputIndex, '位置')], states: { [outputIndex]: 'active' } },
        variables: { 位权: place, 键偏移: offset, 当前数字: bucket < 0 ? '—' : bucket }, active: '位权'
      });
    }
    step(1, `准备十个数字桶，按原键加 ${offset} 得到用于分桶的非负键。`);
    if (items.length) {
      do {
        lists = labels.map(() => []);
        output = Array(items.length).fill(null);
        step(2, `清空数字桶，准备处理位权 ${place}。`);
        items.forEach((item, i) => {
          const digit = Math.floor((item.value + offset) / place) % 10;
          lists[digit].push(item);
          step(3, `键 ${item.value} 在当前位的数字为 ${digit}，保持扫描顺序追加到对应桶。`, digit, i);
        });
        let position = 0;
        lists.forEach((list, bucket) => {
          list.forEach(item => {
            output[position] = item;
            step(4, `按桶编号和桶内先后读出键 ${item.value}，写到下标 ${position}。`, bucket, -1, position);
            position++;
          });
        });
        output.forEach((item, i) => { items[i] = item; });
        step(5, `位权 ${place} 的分配完成，回写后准备处理更高位。`);
        place *= 10;
      } while (place <= max + offset);
    }
    done(6, { 键偏移: offset, 稳定性: '稳定' });
  }

  function linearTemplate(headers, code, tips) {
    return {
      noStdlibNotice: 'C++ STL / Python 标准库无计数、桶或基数排序的直接开箱封装。',
      underlyingHeaders: headers, templateCode: code, tips
    };
  }

  register('linear-sorting', {
    coreIdea: '利用整数键的值域或数位直接决定放置位置；计数排序累积频次，桶排序分区后排序，基数排序按位稳定分配。',
    complexity: complexity('O(n + k)', 'O(n + k) / O(d(n + b))', 'O(n²)（桶内集中）', 'O(n + k + b)', {
      stable: true, inPlace: false,
      note: '计数为 O(n+k)，k 为值域宽度；桶排在桶数接近 n 且分布均匀时可达平均 O(n)，偏斜时桶内插入最坏 O(n²)；基数为 O(d(n+b))，十进制 b=10。'
    }),
    presets: [...presets('重复键与正负整数', [12, 3, -6, 9, -6, 0, 18]),
      { id: 'zeroes', label: '全为零', input: { values: [0, 0, 0, 0] } },
      ...['bucket', 'radix'].map(mode => ({ id: `${mode}-wide`, label: '跨数量级的整数', submode: mode,
        input: { values: [900, -9999, 10, -2, 0, 9999, 100, -2] } }))],
    inputSpec: inputSpec('最多 20 个 −9999 至 9999 的整数；计数模式另要求值域宽度不超过 64'),
    cpp: linearTemplate(['<algorithm>', '<cassert>', '<stdexcept>', '<utility>', '<vector>'], `#include <algorithm>
#include <cassert>
#include <stdexcept>
#include <utility>
#include <vector>

using Values = std::vector<int>;  // 演示键限于 [-9999, 9999]

Values counting(const Values& a) {
    if (a.empty()) return {};
    auto [lo, hi] = std::minmax_element(a.begin(), a.end());
    const int span = *hi - *lo + 1;
    if (span > 64) throw std::invalid_argument("值域过宽");
    Values counts(span), out(a.size());
    for (int x : a) ++counts[x - *lo];
    for (int i = 1; i < span; ++i) counts[i] += counts[i - 1];
    for (auto it = a.rbegin(); it != a.rend(); ++it) {
        out[--counts[*it - *lo]] = *it;  // 逆向放置维持等键次序
    }
    return out;
}

Values bucket(const Values& a) {
    if (a.empty()) return {};
    auto [lo, hi] = std::minmax_element(a.begin(), a.end());
    const int span = *hi - *lo + 1;
    const int wanted = std::min(span, static_cast<int>(a.size()));
    const int width = (span + wanted - 1) / wanted;
    std::vector<Values> buckets((span + width - 1) / width);
    for (int x : a) buckets[(x - *lo) / width].push_back(x);
    Values out;
    for (auto& list : buckets) {
        for (std::size_t i = 1; i < list.size(); ++i)
            for (std::size_t j = i; j > 0 && list[j - 1] > list[j]; --j)
                std::swap(list[j - 1], list[j]);
        out.insert(out.end(), list.begin(), list.end());
    }
    return out;
}

Values radix(Values a) {
    if (a.empty()) return a;
    auto [lo, hi] = std::minmax_element(a.begin(), a.end());
    const int offset = std::max(0, -*lo), largest = *hi + offset;
    for (int place = 1; place <= largest; place *= 10) {
        Values bins[10];
        for (int x : a) bins[(x + offset) / place % 10].push_back(x);
        a.clear();
        for (const auto& bin : bins) a.insert(a.end(), bin.begin(), bin.end());
    }
    return a;
}

int main() {
    assert((counting({3, -1, 3, 0}) == Values{-1, 0, 3, 3}));
    assert((bucket({95, -4, 0, -4}) == Values{-4, -4, 0, 95}));
    assert((radix({107, -24, 5, -24}) == Values{-24, -24, 5, 107}));
    return 0;
}`, ['为频次表分配内存前，先计算并检查整个值域宽度。']),
    python: linearTemplate(['内置 list、min、max 与 reversed'], `def counting(a: list[int]) -> list[int]:
    if not a:
        return []
    lo = min(a)
    span = max(a) - lo + 1
    if span > 64:
        raise ValueError("值域过宽")
    counts = [0] * span
    out = [0] * len(a)
    for x in a:
        counts[x - lo] += 1
    for i in range(1, span):
        counts[i] += counts[i - 1]
    for x in reversed(a):  # 早出现的等键项会放在更靠前的位置
        counts[x - lo] -= 1
        out[counts[x - lo]] = x
    return out

def bucket(a: list[int]) -> list[int]:
    if not a:
        return []
    lo = min(a)
    span = max(a) - lo + 1
    wanted = min(span, len(a))
    width = (span + wanted - 1) // wanted
    buckets: list[list[int]] = [[] for _ in range((span + width - 1) // width)]
    for x in a:
        buckets[(x - lo) // width].append(x)
    out: list[int] = []
    for group in buckets:
        for i in range(1, len(group)):
            j = i
            while j > 0 and group[j - 1] > group[j]:
                group[j - 1], group[j] = group[j], group[j - 1]
                j -= 1
        out.extend(group)
    return out

def radix(a: list[int]) -> list[int]:
    if not a:
        return []
    data = a.copy()
    offset = max(0, -min(data))
    largest = max(data) + offset
    place = 1
    while place <= largest:
        bins: list[list[int]] = [[] for _ in range(10)]
        for x in data:
            bins[(x + offset) // place % 10].append(x)
        data = [x for group in bins for x in group]
        place *= 10
    return data

if __name__ == "__main__":
    assert counting([3, -1, 3, 0]) == [-1, 0, 3, 3]
    assert bucket([95, -4, 0, -4]) == [-4, -4, 0, 95]
    assert radix([107, -24, 5, -24]) == [-24, -24, 5, 107]`, ['初始化桶时用列表推导式，为每个桶创建独立列表。']),
    scenarios: [
      scenario('有限等级排序', '统计', '等级数量远小于记录数时可直接累计频次', '把整数评分 0 至 5 的记录按等级排列。'),
      scenario('分段处理连续键', '数据处理', '较均匀的键可分散到独立小桶内', '按整数化后的传感器温度分桶再排序。'),
      scenario('逐位整理数字编号', '批处理', '低位到高位的稳定分配保留已处理的数位顺序', '按固定长度的数字编号归并批量数据。')
    ],
    keyTakeaway: '键值决定放置位置，值域、分布和位数决定哪种线性排序合适。',
    pitfalls: ['计数表的长度由最大键与最小键之间的距离决定，稀疏大值域会浪费空间。', '从低位开始的基数排序每趟都要稳定，否则高位分桶会破坏低位次序。']
  }, {
    counting: { run: countingSort, pseudoCode: ['按键值范围分配计数槽', '统计各键的频次', '将频次转换为前缀计数',
      '逆向遍历输入并递减前缀计数以放置元素', '返回输出数组'] },
    bucket: { run: bucketSort, pseudoCode: ['计算整数区间和桶宽', '按键偏移将元素分配到桶', '各桶独立执行稳定插入排序',
      '按桶编号顺序收集记录', '返回输出数组'] },
    radix: { run: radixSort, pseudoCode: ['计算非负键偏移，准备十个桶', '清空桶并选择当前十进制位权',
      '从左到右将元素放入该位对应的桶', '保持桶内顺序，从小到大收集各桶', '回写数组并将位权乘十', '处理完最高位后返回'] }
  }, '稳定分配输出');

  function heapSort(items, emit) {
    let size = items.length;
    let phase = '准备';
    function show(line, explanation, root = -1, child = -1, end = -1) {
      const pointers = [];
      const states = {};
      for (let i = size; i < items.length; i++) states[i] = 'sorted';
      if (root >= 0) {
        pointers.push(pointer(root, '根 ' + root));
        states[root] = 'active';
      }
      if (child >= 0) {
        pointers.push(pointer(child, '子 ' + child, 'compare'));
        states[child] = 'compare';
      }
      if (end >= 0) pointers.push(pointer(end, '归位 ' + end, 'compare'));
      emit(line, explanation, {
        pointers, states, ranges: [
          range(0, size - 1, '堆区间'),
          range(size, items.length - 1, '已排序后缀', 'sorted')
        ],
        variables: { 阶段: phase, '堆大小 size': size, 堆右端下标: size ? size - 1 : '—' },
        active: '堆大小 size'
      });
    }

    function siftDown(root) {
      while (2 * root + 1 < size) {
        const left = 2 * root + 1;
        const right = left + 1;
        const child = right < size && items[right].value > items[left].value ? right : left;
        show(3, right < size ?
          `比较左右孩子下标 ${left} 和 ${right}，选中较大者 ${child}。` :
          `当前根只有左孩子，比较下标 ${root} 和 ${child} 的键值。`, root, child);
        if (items[root].value >= items[child].value) {
          show(4, `下标 ${root} 的值已不小于最大孩子，下沉结束。`, root, child);
          break;
        }
        swap(items, root, child);
        show(4, `交换下标 ${root} 和 ${child} 的元素，继续向下修复堆。`, root, child);
        root = child;
      }
    }

    show(1, '保留原数组的次序，准备在数组前缀中原地建立最大堆。');
    phase = '建堆';
    for (let root = Math.floor(size / 2) - 1; root >= 0; root--) {
      show(2, `从非叶节点下标 ${root} 开始下沉，两个子树已满足堆条件。`, root);
      siftDown(root);
    }
    if (size) show(5, '最大堆已就绪，堆顶保存当前区间的最大值。', 0);
    phase = '排序';
    while (size > 1) {
      const end = size - 1;
      swap(items, 0, end);
      size--;
      show(6, `将最大值交换到下标 ${end}，堆的右端缩至下标 ${size - 1}。`, 0, -1, end);
      siftDown(0);
    }
    size = 0;
    phase = '完成';
    show(7, '堆排序结束，整个数组已按升序排列。');
  }

  register('heap-sort', {
    coreIdea: '将连续数组视为完全二叉树，自底向上下沉得到最大堆，再把堆顶逐个交换到有序后缀。',
    complexity: complexity('O(n)', 'O(n log n)', 'O(n log n)', 'O(1)', {
      stable: false, inPlace: true, note: '自底向上建堆为 O(n)，全部键相等时每次下沉都能提前停止。'
    }),
    presets: presets('包含负数与重复键', [4, -1, 7, 4, 2, 0, 6]),
    inputSpec: inputSpec(),
    cpp: {
      header: '#include <algorithm>',
      container: 'std::make_heap / std::sort_heap',
      apis: [
        ['std::make_heap(first, last)', '将半开区间原地建成最大堆', 'O(n)'],
        ['std::pop_heap(first, last)', '把堆顶移到末尾并修复前缀堆', 'O(log n)'],
        ['std::sort_heap(first, last)', '将已建堆的区间转为升序序列', 'O(n log n)']
      ],
      tips: ['std::sort_heap 要求输入区间已经满足堆条件。', 'std::pop_heap 只重排元素，容器长度由调用者管理。'],
      builtinCode: `#include <algorithm>
#include <cassert>
#include <vector>

int main() {
    std::vector<int> values{4, -1, 7, 4, 2};
    std::make_heap(values.begin(), values.end());
    assert(values.front() == 7);
    std::sort_heap(values.begin(), values.end());
    assert((values == std::vector<int>{-1, 2, 4, 4, 7}));
    return 0;
}`,
      customCode: `#include <cassert>
#include <utility>
#include <vector>

void sift_down(std::vector<int>& a, int root, int size) {
    while (2 * root + 1 < size) {
        int child = 2 * root + 1;
        if (child + 1 < size && a[child + 1] > a[child]) ++child;
        if (a[root] >= a[child]) return;
        std::swap(a[root], a[child]);
        root = child;
    }
}

void heap_sort(std::vector<int>& a) {
    const int n = static_cast<int>(a.size());
    // 从最后一个非叶节点开始建堆。
    for (int root = n / 2 - 1; root >= 0; --root) sift_down(a, root, n);
    for (int end = n - 1; end > 0; --end) {
        std::swap(a[0], a[end]);
        sift_down(a, 0, end);
    }
}

int main() {
    std::vector<int> values{4, -1, 7, 4, 2};
    heap_sort(values);
    assert((values == std::vector<int>{-1, 2, 4, 4, 7}));
    std::vector<int> empty;
    heap_sort(empty);
    assert(empty.empty());
    return 0;
}`
    },
    python: {
      header: 'import heapq',
      container: 'heapq（最小堆）',
      apis: [
        ['heapq.heapify(values)', '原地建立最小堆', 'O(n)'],
        ['heapq.heappop(values)', '弹出当前最小值', 'O(log n)'],
        ['heapq.heappush(values, x)', '插入元素并维护堆', 'O(log n)']
      ],
      tips: ['Python 3.9 的 heapq 默认提供最小堆。', '逐次弹出可生成升序结果，另存结果需要 O(n) 空间。'],
      builtinCode: `import heapq

def heap_order(values: list[int]) -> list[int]:
    heap = values.copy()
    heapq.heapify(heap)
    return [heapq.heappop(heap) for _ in range(len(heap))]

if __name__ == "__main__":
    assert heap_order([4, -1, 7, 4, 2]) == [-1, 2, 4, 4, 7]
    assert heap_order([]) == []`,
      customCode: `def sift_down(a: list[int], root: int, size: int) -> None:
    while 2 * root + 1 < size:
        child = 2 * root + 1
        if child + 1 < size and a[child + 1] > a[child]:
            child += 1
        if a[root] >= a[child]:
            return
        a[root], a[child] = a[child], a[root]
        root = child

def heap_sort(a: list[int]) -> None:
    # 先修复子堆，再修复父节点。
    for root in range(len(a) // 2 - 1, -1, -1):
        sift_down(a, root, len(a))
    for end in range(len(a) - 1, 0, -1):
        a[0], a[end] = a[end], a[0]
        sift_down(a, 0, end)

if __name__ == "__main__":
    values = [4, -1, 7, 4, 2]
    heap_sort(values)
    assert values == [-1, 2, 4, 4, 7]`
    },
    scenarios: [
      scenario('有限内存排序', '原地排序', '堆区间和有序后缀共享同一数组', '在内存受限设备上按大小排序采样整数。'),
      scenario('控制最坏用时', '比较排序', '每次下沉只沿完全二叉树的一条路径', '对来源未知的数据按数值排序并给出最坏时间上界。'),
      scenario('提取最大若干项', '部分排序', '建最大堆后可以只进行所需次数的堆顶交换', '从一批评分中按降序取前三项。')
    ],
    keyTakeaway: '先用线性时间建最大堆，再逐次归位最大值并只在缩小后的前缀内下沉。',
    pitfalls: ['下沉时应选较大的孩子，并先验证右孩子仍位于堆区间。', '堆顶交换可能改变等键元素的相对次序，堆排序不稳定。']
  }, { default: { run: heapSort, pseudoCode: [
    '初始化堆区间 [0, n)', '从最后一个非叶节点向左逐个下沉',
    '只在堆区间内选择较大的孩子', '根小于孩子时交换并继续下沉', '最大堆建成',
    '交换堆顶与堆尾，将堆大小减一并下沉新堆顶', '返回升序数组'
  ] } });
})(window);

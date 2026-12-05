(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  [
    {
      ...CSLab.getTopicIndexEntry('fenwick-tree'),
      memoryModel: 'a[] 和 tree[] 均使用 1-based 下标，0 号位不用。tree[x] 汇总闭区间 [x - lowbit(x) + 1, x]，不额外存边或指针。',
      complexity: {
        access: { text: 'a[i] O(1)', level: 'good' },
        search: { text: '前缀和 / 区间和 O(log n)', level: 'good' },
        insert: { text: '单点加量 O(log n)', level: 'good' },
        delete: { text: '固定长度', level: 'warn' },
        space: { text: 'O(n)', level: 'good' },
        note: '向上找所有覆盖该点的节点，向下拆出不重叠的前缀块。线性建表可以把每个节点的块和累加给其父节点。'
      },
      microTips: [{
        id: 'bitwise',
        title: '前置微提示：二进制位运算与 lowbit',
        summary: 'lowbit(x) = x & -x，保留 x 的最低位 1，其余位归零。',
        bullets: [
          '例如 x = 12（二进制 1100），lowbit(12) = 4（二进制 0100），tree[12] 覆盖 [9, 12]。',
          'x + lowbit(x) 通过进位跳到更大的覆盖块。x - lowbit(x) 清除最低位的 1，继续查前一块。',
          'lowbit(0) = 0，因此更新从下标 1 开始。前缀查询到达 0 时结束。'
        ],
        codeHint: 'int lowbit(int x) { return x & -x; }'
      }],
      cpp: {
        noStdlibNotice: 'C++ 标准库没有树状数组，用 vector 存储各 lowbit 区间的部分和。',
        underlyingHeaders: ['<vector>', '<stdexcept>', '<cassert>'],
        templateCode:
`#include <cassert>
#include <stdexcept>
#include <vector>

class Fenwick {
    std::vector<long long> tree_;
    static int lowbit(int x) { return x & -x; }

public:
    explicit Fenwick(const std::vector<int>& a) : tree_(a.size() + 1) {
        const int n = static_cast<int>(a.size());
        for (int x = 1; x <= n; ++x) {
            tree_[x] += a[x - 1];
            const int parent = x + lowbit(x);
            if (parent <= n) tree_[parent] += tree_[x];
        }
    }

    void add(int x, int delta) {
        if (x < 1 || x >= static_cast<int>(tree_.size())) throw std::out_of_range("index");
        for (; x < static_cast<int>(tree_.size()); x += lowbit(x))
            tree_[x] += delta;
    }

    long long prefix(int x) const {
        if (x < 0 || x >= static_cast<int>(tree_.size())) throw std::out_of_range("index");
        long long sum = 0;
        for (; x > 0; x -= lowbit(x)) sum += tree_[x];
        return sum;
    }

    long long rangeSum(int l, int r) const {
        if (l < 1 || l > r) throw std::out_of_range("range");
        return prefix(r) - prefix(l - 1);
    }
};

int main() {
    Fenwick bit({2, 1, 4, 3, 5});
    assert(bit.prefix(4) == 10);
    bit.add(3, -2);
    assert(bit.rangeSum(2, 5) == 11);
    assert(bit.prefix(0) == 0);
    return 0;
}`,
        tips: ['更新的起点不能为 0，避免 x += lowbit(x) 原地循环。', '区间和通过两个前缀作差。']
      },
      python: {
        noStdlibNotice: 'Python 标准库没有树状数组，使用 list 保存 1-based 部分和。',
        underlyingHeaders: ['list'],
        templateCode:
`class Fenwick:
    def __init__(self, a: list[int]) -> None:
        self.tree = [0] * (len(a) + 1)
        for x, value in enumerate(a, start=1):
            self.tree[x] += value
            parent = x + (x & -x)
            if parent < len(self.tree):
                self.tree[parent] += self.tree[x]

    def add(self, x: int, delta: int) -> None:
        if not 1 <= x < len(self.tree):
            raise IndexError(x)
        while x < len(self.tree):
            self.tree[x] += delta
            x += x & -x

    def prefix(self, x: int) -> int:
        if not 0 <= x < len(self.tree):
            raise IndexError(x)
        result = 0
        while x > 0:
            result += self.tree[x]
            x -= x & -x
        return result

    def range_sum(self, left: int, right: int) -> int:
        if not 1 <= left <= right < len(self.tree):
            raise IndexError((left, right))
        return self.prefix(right) - self.prefix(left - 1)


if __name__ == "__main__":
    bit = Fenwick([2, 1, 4, 3, 5])
    assert bit.prefix(4) == 10
    bit.add(3, -2)
    assert bit.range_sum(2, 5) == 11
    assert bit.prefix(0) == 0`,
        tips: ['树数组长度为 n + 1，和 Python 的 0-based 原始列表分开。', '查询到 0 时停止，空前缀返回 0。']
      },
      scenarios: [
        { title: '动态账目汇总', tag: '区间求和', why: '单条账目修订后仍能快速查询任意区间的金额。', example: '更正某天销售额后查询任意周的合计。' },
        { title: '逆序对计数', tag: '离散化', why: '把值离散成秩，用前缀频数统计一侧比当前值小的元素数。', example: '扫描队列并统计顺序颠倒的编号对。' },
        { title: '动态频数统计', tag: '排名', why: '每次分类计数变化只需更新一个频数桶，按桶查询前缀可得到排名。', example: '持续更新分数分布并回答低于某个分数的人数。' }
      ],
      keyTakeaway: 'tree[x] 管辖右端点为 x、长度为 lowbit(x) 的一块。更新沿覆盖链上跳，查询沿不重叠块下跳。',
      pitfalls: ['add 从 1 开始，prefix(0) 合法且等于 0。', '闭区间 [l, r] 的和是 prefix(r) − prefix(l − 1)。']
    },
    {
      ...CSLab.getTopicIndexEntry('segment-tree'),
      memoryModel: '节点 p 保存区间 [L, R] 的和，左右孩子位于 2p 和 2p + 1。使用 1..4n 的一维槽位保存 sum[] 和 lazy[]。lazy[p] 表示已经计入本节点和、尚待传递到孩子的每元素增量。',
      complexity: {
        access: { text: '点值 O(log n)', level: 'good' },
        search: { text: '区间和 O(log n)', level: 'good' },
        insert: { text: '点赋值 / 区间加法 O(log n)', level: 'good' },
        delete: { text: '固定长度', level: 'warn' },
        space: { text: 'O(n)', level: 'good' },
        note: '建树 O(n)。全覆盖时在当前节点累积标记，部分覆盖需要下传，再访问下层节点。'
      },
      cpp: {
        noStdlibNotice: 'C++ 标准库没有线段树容器，用 vector 保存区间和与懒标记。',
        underlyingHeaders: ['<vector>', '<stdexcept>', '<cassert>'],
        templateCode:
`#include <cassert>
#include <stdexcept>
#include <vector>

class SegmentTree {
    int n_;
    std::vector<long long> sum_, lazy_;

    void build(int p, int l, int r, const std::vector<int>& a) {
        if (l == r) {
            sum_[p] = a[l - 1];
            return;
        }
        const int mid = l + (r - l) / 2;
        build(2 * p, l, mid, a);
        build(2 * p + 1, mid + 1, r, a);
        sum_[p] = sum_[2 * p] + sum_[2 * p + 1];
    }

    void apply(int p, int l, int r, long long delta) {
        sum_[p] += delta * (r - l + 1);
        if (l < r) lazy_[p] += delta;
    }

    void push(int p, int l, int r) {
        if (l == r || lazy_[p] == 0) return;
        const int mid = l + (r - l) / 2;
        apply(2 * p, l, mid, lazy_[p]);
        apply(2 * p + 1, mid + 1, r, lazy_[p]);
        lazy_[p] = 0;
    }

    void add(int p, int l, int r, int from, int to, long long delta) {
        if (r < from || to < l) return;
        if (from <= l && r <= to) {
            apply(p, l, r, delta);
            return;
        }
        push(p, l, r);
        const int mid = l + (r - l) / 2;
        add(2 * p, l, mid, from, to, delta);
        add(2 * p + 1, mid + 1, r, from, to, delta);
        sum_[p] = sum_[2 * p] + sum_[2 * p + 1];
    }

    long long query(int p, int l, int r, int from, int to) {
        if (r < from || to < l) return 0;
        if (from <= l && r <= to) return sum_[p];
        push(p, l, r);
        const int mid = l + (r - l) / 2;
        return query(2 * p, l, mid, from, to) + query(2 * p + 1, mid + 1, r, from, to);
    }

    void checkRange(int l, int r) const {
        if (l < 1 || l > r || r > n_) throw std::out_of_range("range");
    }

public:
    explicit SegmentTree(const std::vector<int>& a)
        : n_(static_cast<int>(a.size())), sum_(4 * a.size() + 1), lazy_(sum_.size()) {
        if (a.empty()) throw std::invalid_argument("empty array");
        build(1, 1, n_, a);
    }

    void add(int l, int r, long long delta) {
        checkRange(l, r);
        add(1, 1, n_, l, r, delta);
    }
    long long query(int l, int r) {
        checkRange(l, r);
        return query(1, 1, n_, l, r);
    }
    void set(int i, int value) { add(i, i, value - query(i, i)); }
};

int main() {
    SegmentTree tree({2, 1, 4, 3});
    assert(tree.query(1, 4) == 10);
    tree.add(1, 4, 2);
    assert(tree.query(2, 3) == 9);
    tree.set(2, -1);
    assert(tree.query(1, 2) == 3);
    return 0;
}`,
        tips: ['模板接收非空数组与有效的 1-based 区间。', '区间和增加 delta × 区间长度，懒标记只累加 delta。']
      },
      python: {
        noStdlibNotice: 'Python 标准库没有线段树，使用两条 list 实现堆式存储。',
        underlyingHeaders: ['list'],
        templateCode:
`class SegmentTree:
    def __init__(self, a: list[int]) -> None:
        if not a:
            raise ValueError("empty array")
        self.n = len(a)
        self.sums = [0] * (4 * self.n + 1)
        self.lazy = [0] * len(self.sums)
        self._build(1, 1, self.n, a)

    def _build(self, p: int, l: int, r: int, a: list[int]) -> None:
        if l == r:
            self.sums[p] = a[l - 1]
            return
        mid = (l + r) // 2
        self._build(2 * p, l, mid, a)
        self._build(2 * p + 1, mid + 1, r, a)
        self.sums[p] = self.sums[2 * p] + self.sums[2 * p + 1]

    def _apply(self, p: int, l: int, r: int, delta: int) -> None:
        self.sums[p] += delta * (r - l + 1)
        if l < r:
            self.lazy[p] += delta

    def _push(self, p: int, l: int, r: int) -> None:
        if l == r or self.lazy[p] == 0:
            return
        mid = (l + r) // 2
        self._apply(2 * p, l, mid, self.lazy[p])
        self._apply(2 * p + 1, mid + 1, r, self.lazy[p])
        self.lazy[p] = 0

    def _add(self, p: int, l: int, r: int, left: int, right: int, delta: int) -> None:
        if r < left or right < l:
            return
        if left <= l and r <= right:
            self._apply(p, l, r, delta)
            return
        self._push(p, l, r)
        mid = (l + r) // 2
        self._add(2 * p, l, mid, left, right, delta)
        self._add(2 * p + 1, mid + 1, r, left, right, delta)
        self.sums[p] = self.sums[2 * p] + self.sums[2 * p + 1]

    def _query(self, p: int, l: int, r: int, left: int, right: int) -> int:
        if r < left or right < l:
            return 0
        if left <= l and r <= right:
            return self.sums[p]
        self._push(p, l, r)
        mid = (l + r) // 2
        return (self._query(2 * p, l, mid, left, right)
                + self._query(2 * p + 1, mid + 1, r, left, right))

    def add(self, left: int, right: int, delta: int) -> None:
        self._check_range(left, right)
        self._add(1, 1, self.n, left, right, delta)

    def query(self, left: int, right: int) -> int:
        self._check_range(left, right)
        return self._query(1, 1, self.n, left, right)

    def set(self, i: int, value: int) -> None:
        self.add(i, i, value - self.query(i, i))

    def _check_range(self, left: int, right: int) -> None:
        if not 1 <= left <= right <= self.n:
            raise IndexError((left, right))


if __name__ == "__main__":
    tree = SegmentTree([2, 1, 4, 3])
    assert tree.query(1, 4) == 10
    tree.add(1, 4, 2)
    assert tree.query(2, 3) == 9
    tree.set(2, -1)
    assert tree.query(1, 2) == 3`,
        tips: ['先为非空序列建树，查询和更新使用有效的 1-based 区间。', '部分覆盖时先下传，否则孩子的和缺少祖先的累计增量。']
      },
      scenarios: [
        { title: '批量价格调整', tag: '区间加法', why: '对连续商品加减同一金额，可暂存在若干完全覆盖的节点。', example: '给一段编号内的商品统一优惠，再查某个子区间的总价。' },
        { title: '赛程积分查询', tag: '单点修改', why: '只重算从更新叶子到根的区间和。', example: '更正一场比赛的积分后查询连续几轮合计。' },
        { title: '离散时段负载统计', tag: '监控', why: '每次请求占用一段连续时隙，可以用区间加法累积各时段负载。', example: '叠加预约时段后查询一段时间的总占用量。' }
      ],
      keyTakeaway: '区间全覆盖时直接取和或暂存增量，部分覆盖时下传标记并递归处理子区间。',
      pitfalls: ['懒标记按单个元素记录，节点和按区间长度放大。', '下传后清零父标记，避免重复累加。']
    }
  ].forEach(function (topic) { CSLab.registerTopic(topic); });
  var esc = CSLab.escapeHtml;
  var maxValue = 999;

  class InputError extends Error {}

  function rangeField(name, label, value, type) {
    return '<label>' + esc(label) + ' <input class="input-sm" type="' + esc(type || 'number') +
      '" data-range-field="' + esc(name) + '" value="' + esc(value) + '"' +
      (type === 'text' ? '' : ' style="width:76px"') + '></label>';
  }

  function rangeButton(action, label) {
    return '<button class="btn btn-sm' + (action === 'build' ? ' btn-primary' : '') +
      '" data-range-action="' + esc(action) + '" type="button">' + esc(label) + '</button>';
  }

  function memoryCells(values, describe) {
    return values.map(function (value, i) {
      var cell = describe(i, value);
      return '<div class="mem-cell ' + esc(cell.state || '') + '">' +
        '<div class="mem-idx">[' + esc(i + 1) + ']</div><div class="mem-val">' + esc(value ?? '—') +
        '</div><div class="mem-addr">' + esc(cell.note || '') + '</div></div>';
    }).join('');
  }

  function mountRangeLab(host, helpers, toolbar, stage) {
    host.innerHTML = '<div class="viz-toolbar" data-range-toolbar>' + toolbar + '</div>' +
      '<div class="viz-step-log warn hidden" data-range-error role="alert"></div>' +
      '<div class="viz-stage">' + stage + '</div><div class="viz-step-log" data-range-log role="status"></div>' +
      '<div class="viz-subpanel-title hidden" data-range-progress>到达最后一帧后可继续执行查询或更新。</div>';
    var controls = host.querySelector('[data-range-toolbar]');
    var error = host.querySelector('[data-range-error]');
    var log = host.querySelector('[data-range-log]');
    var progress = host.querySelector('[data-range-progress]');
    var operations = controls.querySelectorAll('button:not([data-range-action="build"])');
    var render;
    var player = helpers.createTimelinePlayer({
      onFrame: function (frame, cursor, tape) {
        render(frame);
        log.textContent = frame.message;
        var inProgress = cursor < tape.frames.length - 1;
        operations.forEach(function (button) { button.disabled = inProgress; });
        progress.classList.toggle('hidden', !inProgress);
      }
    });

    function field(name) { return controls.querySelector('[data-range-field="' + name + '"]'); }
    function integer(name, label, min, max) {
      var value = field(name).valueAsNumber;
      if (!Number.isInteger(value) || value < min || value > max) {
        throw new InputError(label + '须为 ' + min + ' 至 ' + max + ' 之间的整数。');
      }
      return value;
    }
    return {
      integer: integer,
      interval: function (n) {
        var l = integer('left', '左端点 l', 1, n);
        var r = integer('right', '右端点 r', 1, n);
        if (l > r) throw new InputError('区间无效：左端点 l 不能大于右端点 r。');
        return { l: l, r: r };
      },
      values: function (capacity) {
        var parsed = helpers.validator.parseNumberArray(field('values').value, {
          maxLen: capacity, minVal: -maxValue, maxVal: maxValue
        });
        if (!parsed.ok) throw new InputError(parsed.message);
        if (!parsed.data.every(Number.isInteger)) throw new InputError('建树序列中的元素须为整数。');
        return parsed.data;
      },
      init: function (renderFrame, onAction) {
        render = renderFrame;
        controls.onclick = function (event) {
          var button = event.target.closest('[data-range-action]');
          if (!button || button.disabled) return;
          try {
            onAction(button.dataset.rangeAction);
            error.textContent = '';
            error.classList.add('hidden');
          } catch (issue) {
            if (!(issue instanceof InputError)) throw issue;
            error.textContent = issue.message;
            error.classList.remove('hidden');
          }
        };
      },
      play: function (frames, instant) {
        player.loadTape({ frames: frames });
        if (instant) player.seekTo(frames.length - 1);
        else if (player.getState().playMode === 'auto') player.play();
      },
      destroy: function () {
        controls.onclick = null;
        player.destroy();
        host.replaceChildren();
      }
    };
  }

  function lowbit(x) { return x & -x; }

  function fenwickBlock(x) { return '[' + (x - lowbit(x) + 1) + ', ' + x + ']'; }

  function fenwickTape(model, action, first, second) {
    var a = model.a.slice();
    var tree = model.tree.slice();
    var n = a.length - 1;
    var frames = [];
    var visited = [];

    function record(message, current, jump, source) {
      if (current > 0) visited.push(current);
      frames.push({ a: a.slice(), tree: tree.slice(), visited: visited.slice(), message: message,
        current: current, jump: jump, source: source });
    }

    function prefix(index) {
      var total = 0;
      visited = [];
      record(index ? '查询前缀 [1, ' + index + ']，初始累加值为 0。' : 'query(0) 是空前缀，返回 0。', 0);
      for (var x = index; x > 0;) {
        var next = x - lowbit(x);
        total += tree[x];
        record('加入 tree[' + x + '] 的区间 ' + fenwickBlock(x) + '，累加值为 ' + total + '。',
          x, { next: next, operator: '−' });
        x = next;
      }
      return total;
    }

    if (action === 'add') {
      record('准备给 a[' + first + '] 增加 ' + second + '。', 0, null, first);
      a[first] += second;
      record('a[' + first + '] 更新为 ' + a[first] + '。依次更新覆盖该下标的区间。', 0, null, first);
      for (var x = first; x <= n;) {
        var next = x + lowbit(x);
        tree[x] += second;
        record('更新覆盖块 ' + fenwickBlock(x) + '，tree[' + x + '] = ' + tree[x] + '。',
          x, { next: next, operator: '+' }, first);
        x = next;
      }
      record('单点修改完成。超出 n 的节点不在 tree[] 中。', 0, null, first);
    } else if (action === 'prefix') {
      var total = prefix(first);
      record('query(' + first + ') = ' + total + '。', 0);
    } else {
      var right = prefix(second);
      record('右端前缀 query(' + second + ') = ' + right + '。接下来查左端点之前的前缀。', 0);
      var left = prefix(first - 1);
      record('区间 [' + first + ', ' + second + '] 的和 = ' + right + ' − (' + left + ') = ' + (right - left) + '。', 0);
    }
    return { model: { a: a, tree: tree }, frames: frames };
  }

  function makeFenwick(values) {
    var a = [0].concat(values);
    var tree = a.slice();
    for (var x = 1; x < tree.length; x++) {
      var parent = x + lowbit(x);
      if (parent < tree.length) tree[parent] += tree[x];
    }
    return { a: a, tree: tree };
  }

  function renderBits(container, frame) {
    var jump = frame.jump;
    if (!jump) {
      container.textContent = '每个条带表示 tree[x] 管辖的区间 [x − lowbit(x) + 1, x]。';
      return;
    }
    var current = frame.current;
    var bit = lowbit(current);
    var before = current.toString(2).padStart(5, '0');
    var after = jump.next.toString(2).padStart(5, '0');
    function highlight(bits) {
      return bits.split('').map(function (digit, i) {
        var text = esc(digit);
        return before[i] === after[i] ? text :
          '<strong style="color:var(--viz-active);text-decoration:underline">' + text + '</strong>';
      }).join('');
    }
    container.innerHTML = '<code>' + esc(current + ' ' + jump.operator + ' lowbit(' + current + ') = ' + jump.next) +
      '</code> · 二进制 <code>' + highlight(before) + ' → ' + highlight(after) + '</code> · <code>lowbit = ' +
      esc(bit.toString(2).padStart(5, '0')) + '</code>' + (jump.next === 0 ? ' · 到达空前缀' :
        jump.next >= frame.a.length ? ' · 越过数组末尾，结束跳转' : '');
  }

  CSLab.registerVisualizer('fenwick-tree', function (host, helpers) {
    var initial = [2, 1, 4, 3, 5, -2, 6, 2];
    var model = makeFenwick(initial);
    var lab = mountRangeLab(host, helpers,
      '<div class="viz-toolbar-group">' + rangeField('values', '序列（最多 12 项）', initial.join(', '), 'text') + rangeButton('build', '建表') + '</div>' +
      '<div class="viz-toolbar-group">' + rangeField('index', '下标 idx', 3) + rangeField('delta', '增量 Δ', 2) +
      rangeButton('add', '单点修改 add') + rangeButton('prefix', '前缀查询 query') + '</div>' +
      '<div class="viz-toolbar-group">' + rangeField('left', '左端点 l', 2) + rangeField('right', '右端点 r', 6) +
      rangeButton('range', '区间查询') + '</div>',
      '<div class="viz-subpanel-title">lowbit 管辖区间（1-based）</div><div class="hash-calc-bar" data-bit-jump></div>' +
      '<div class="svg-wrap" data-bit-bands></div><div class="viz-subpanel-title">原数组 a[]</div><div class="mem-grid" data-bit-values></div>' +
      '<div class="viz-subpanel-title">部分和 tree[]</div><div class="mem-grid" data-bit-tree></div>');
    var jump = host.querySelector('[data-bit-jump]');
    var bands = host.querySelector('[data-bit-bands]');
    var values = host.querySelector('[data-bit-values]');
    var tree = host.querySelector('[data-bit-tree]');
    var make = CSLab.createSvgEl;

    function render(frame) {
      renderBits(jump, frame);
      var n = frame.a.length - 1;
      var width = 126 + n * 34;
      var height = 36 + n * 23;
      var svg = make('svg', { class: 'svg-stage', width: width, height: height, viewBox: '0 0 ' + width + ' ' + height,
        role: 'img', 'aria-label': '各 tree 节点的 lowbit 区间' });
      function label(text, x, y, attrs) {
        var item = make('text', Object.assign({ x: x, y: y, fill: 'var(--text-main)', 'font-size': 12 }, attrs));
        item.textContent = text;
        svg.appendChild(item);
      }
      for (var i = 1; i <= n; i++) {
        var col = 120 + (i - 1) * 34;
        label(i, col + 17, 18, { 'text-anchor': 'middle' });
        svg.appendChild(make('line', { x1: col, y1: 24, x2: col, y2: height - 6, stroke: 'var(--border)' }));
      }
      for (var x = 1; x <= n; x++) {
        var bit = lowbit(x);
        var y = 26 + (x - 1) * 23;
        var color = x === frame.current ? 'var(--viz-active)' : frame.visited.includes(x) ? 'var(--viz-success)' : 'var(--viz-muted)';
        label('tree[' + x + '] ' + fenwickBlock(x), 8, y + 13);
        svg.appendChild(make('rect', { x: 120 + (x - bit) * 34 + 2, y: y, width: bit * 34 - 4, height: 17,
          rx: 4, fill: color, 'fill-opacity': x === frame.current ? 0.32 : 0.13, stroke: color }));
      }
      bands.replaceChildren(svg);
      values.innerHTML = memoryCells(frame.a.slice(1), function (i) {
        return { state: i + 1 === frame.source ? 'active' : '' };
      });
      tree.innerHTML = memoryCells(frame.tree.slice(1), function (i) {
        var x = i + 1;
        return { state: x === frame.current ? 'active' : frame.visited.includes(x) ? 'found' : '', note: fenwickBlock(x) };
      });
    }

    function showTable() {
      lab.play([{ a: model.a, tree: model.tree, visited: [], message: '建表完成。请选择一次单点修改或查询。' }], true);
    }

    lab.init(render, function (action) {
      if (action === 'build') {
        model = makeFenwick(lab.values(12));
        showTable();
        return;
      }
      var n = model.a.length - 1;
      var first;
      var second;
      if (action === 'range') {
        var interval = lab.interval(n);
        first = interval.l;
        second = interval.r;
      } else {
        first = lab.integer('index', '下标 idx', action === 'prefix' ? 0 : 1, n);
        if (action === 'add') second = lab.integer('delta', '增量 Δ', -maxValue, maxValue);
      }
      var tape = fenwickTape(model, action, first, second);
      model = tape.model;
      lab.play(tape.frames);
    });
    showTable();
    return { destroy: lab.destroy };
  });
  function segmentShape(values) {
    var capacity = 4 * values.length + 1;
    var nodes = Array(capacity).fill(null);
    function split(p, l, r) {
      nodes[p] = { l: l, r: r };
      if (l === r) return;
      var mid = Math.floor((l + r) / 2);
      split(2 * p, l, mid);
      split(2 * p + 1, mid + 1, r);
    }
    split(1, 1, values.length);
    return { nodes: nodes, sum: Array(capacity).fill(null), lazy: Array(capacity).fill(0) };
  }

  function segmentTape(model, action, options) {
    var nodes = model.nodes;
    var sum = model.sum.slice();
    var lazy = model.lazy.slice();
    var frames = [];

    function record(message, active, marked) {
      frames.push({ nodes: nodes, sum: sum.slice(), lazy: lazy.slice(), message: message,
        active: active, marked: marked || [] });
    }

    function interval(p) { return '[' + nodes[p].l + ', ' + nodes[p].r + ']'; }

    function pull(p) { sum[p] = sum[2 * p] + sum[2 * p + 1]; }

    function build(p) {
      var node = nodes[p];
      if (node.l === node.r) {
        sum[p] = options.values[node.l - 1];
        record('叶子 #' + p + ' ' + interval(p) + ' 读入 a[' + node.l + '] = ' + sum[p] + '。', p);
        return;
      }
      record('把节点 #' + p + ' ' + interval(p) + ' 二分为 ' + interval(2 * p) + ' 和 ' + interval(2 * p + 1) + '。', p);
      build(2 * p);
      build(2 * p + 1);
      pull(p);
      record('合并两个孩子，节点 #' + p + ' 的区间和为 ' + sum[p] + '。', p, [2 * p, 2 * p + 1]);
    }

    function apply(p, delta) {
      var node = nodes[p];
      sum[p] += delta * (node.r - node.l + 1);
      if (node.l < node.r) lazy[p] += delta;
    }

    function push(p) {
      var delta = lazy[p];
      if (!delta) return;
      record('Push Down：节点 #' + p + ' 的 lazy = ' + delta + '，将分配给左右孩子。', p, [2 * p, 2 * p + 1]);
      apply(2 * p, delta);
      apply(2 * p + 1, delta);
      lazy[p] = 0;
      record('Push Down 完成：两个孩子按各自区间长度更新和，父节点的 lazy 清零。', p, [2 * p, 2 * p + 1]);
    }

    function visit(p) {
      var node = nodes[p];
      if (node.r < options.l || options.r < node.l) return 0;
      if (options.l <= node.l && node.r <= options.r) {
        if (action === 'query') {
          record('完整覆盖节点 #' + p + ' ' + interval(p) + '，直接取区间和 ' + sum[p] + '。', p);
          return sum[p];
        }
        if (action === 'point') {
          sum[p] = options.value;
          record('单点赋值：将叶子 #' + p + ' ' + interval(p) + ' 改为 ' + options.value + '。', p);
        } else {
          apply(p, options.value);
          record('完整覆盖节点 #' + p + ' ' + interval(p) + '，区间和更新为 ' + sum[p] + '。' +
            (node.l < node.r ? ' 暂存 lazy = ' + lazy[p] + '。' : ' 叶子已更新。'), p);
        }
        return 0;
      }
      record('部分覆盖节点 #' + p + ' ' + interval(p) + '，继续处理相交的子区间。', p);
      push(p);
      var left = visit(2 * p);
      var right = visit(2 * p + 1);
      if (action === 'query') {
        record('节点 #' + p + ' 的查询结果为 ' + left + ' + (' + right + ') = ' + (left + right) + '。', p);
        return left + right;
      }
      pull(p);
      record('回溯到节点 #' + p + '，由左右孩子重新计算区间和 ' + sum[p] + '。', p, [2 * p, 2 * p + 1]);
      return 0;
    }

    if (action === 'build') {
      record('从根区间 ' + interval(1) + ' 开始递归建树。');
      build(1);
      record('建树完成，根区间和为 ' + sum[1] + '。', 1);
    } else {
      var target = '[' + options.l + ', ' + options.r + ']';
      var operation = { point: '单点赋值', add: '区间加法', query: '区间查询' }[action];
      record('开始' + operation + ' ' + target + '。', 1);
      var result = visit(1);
      record(action === 'query' ? '区间 ' + target + ' 的和 = ' + result + '。' :
        operation + '完成，根区间和为 ' + sum[1] + '。', 1);
    }
    return { model: { nodes: nodes, sum: sum, lazy: lazy }, frames: frames };
  }

  CSLab.registerVisualizer('segment-tree', function (host, helpers) {
    var lazyMode = helpers.initialSubmode === 'lazy';
    var initial = [2, 1, 4, 3, 5, -2, 6, 2];
    var model;
    var lab = mountRangeLab(host, helpers,
      '<div class="viz-toolbar-group">' + rangeField('values', '序列（最多 8 项）', initial.join(', '), 'text') + rangeButton('build', '建树') + '</div>' +
      '<div class="viz-toolbar-group">' + rangeField('index', '单点下标 idx', 3) + rangeField('value', '新值', 7) +
      rangeButton('point', '单点赋值') + '</div>' +
      '<div class="viz-toolbar-group">' + rangeField('left', '左端点 l', lazyMode ? 1 : 2) + rangeField('right', '右端点 r', lazyMode ? 8 : 5) +
      (lazyMode ? rangeField('delta', '增量 Δ', 2) + rangeButton('add', '区间加法') : '') +
      rangeButton('query', '区间查询') + '</div>',
      '<div class="viz-subpanel-title">逻辑视图（节点值为区间和）</div><div class="svg-wrap" data-segment-tree></div>' +
      '<div class="viz-subpanel-title" data-segment-heading></div><div class="mem-grid" data-segment-storage></div>');
    var treeHost = host.querySelector('[data-segment-tree]');
    var heading = host.querySelector('[data-segment-heading]');
    var storage = host.querySelector('[data-segment-storage]');
    var treeView = helpers.primitives.createTreeSvgView(treeHost, { label: '线段树区间和', nodeGap: 98, levelGap: 86 });

    function render(frame) {
      function interval(node) { return '[' + node.l + ', ' + node.r + ']'; }
      function nodeAt(p) {
        var node = frame.nodes[p];
        var children = node.l === node.r ? [] : [nodeAt(2 * p), nodeAt(2 * p + 1)];
        return {
          id: p, label: frame.sum[p] ?? '待建', subLabel: '#' + p + ' ' + interval(node),
          colorRole: p === frame.active ? 'active' : frame.marked.includes(p) ? 'highlight' : 'default',
          a11yBadge: frame.lazy[p] ? 'lazy = ' + frame.lazy[p] : '',
          children: children
        };
      }
      treeView.render(nodeAt(1));
      treeHost.querySelector('svg').style.minWidth = Math.max(320, frame.nodes[1].r * 90) + 'px';
      heading.textContent = '堆式物理存储（节点编号 1..' + (frame.sum.length - 1) + '，槽位显示 sum / lazy）';
      var cells = frame.sum.slice(1).map(function (value, i) {
        return value === null ? null : value + ' / ' + frame.lazy[i + 1];
      });
      storage.innerHTML = memoryCells(cells, function (i) {
        var p = i + 1;
        var node = frame.nodes[p];
        if (!node) return { note: '未使用', state: 'empty' };
        return { note: interval(node) + (frame.sum[p] === null ? ' 待建' : ''),
          state: p === frame.active ? 'active' : frame.marked.includes(p) ? 'found' : frame.lazy[p] ? 'moving' : '' };
      });
    }

    function build(values, instant) {
      var tape = segmentTape(segmentShape(values), 'build', { values: values });
      model = tape.model;
      lab.play(tape.frames, instant);
    }

    lab.init(render, function (action) {
      if (action === 'build') {
        build(lab.values(8), false);
        return;
      }
      var n = model.nodes[1].r;
      var options;
      if (action === 'point') {
        var index = lab.integer('index', '单点下标 idx', 1, n);
        options = { l: index, r: index, value: lab.integer('value', '新值', -maxValue, maxValue) };
      } else {
        options = lab.interval(n);
        if (action === 'add') options.value = lab.integer('delta', '增量 Δ', -maxValue, maxValue);
      }
      var tape = segmentTape(model, action, options);
      model = tape.model;
      lab.play(tape.frames);
    });
    build(initial, true);
    return { destroy: function () { treeView.destroy(); lab.destroy(); } };
  });
})(window);

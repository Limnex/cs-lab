(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  [
    {
      ...CSLab.getTopicIndexEntry('min-heap'),
      id: 'min-heap',
      code: 'T34',
      domainId: 'advanced-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'adv-ds-heap-mono',
      pendingSubmodes: ['max'],
      memoryModel: '堆在逻辑上是完全二叉树，但物理上根本不需要指针！直接紧凑存放在一维动态数组里，节点下标 i 的亲属直接用算术算出：父节点 parent = (i - 1) // 2，左孩子 left = 2*i + 1，右孩子 right = 2*i + 2。插入时先放数组末尾再“上浮（Sift-Up）”到合适层；弹出堆顶时把末尾元素补到 0 号位再“下沉（Sift-Down）”。',
      complexity: {
        access: { text: '仅堆顶 O(1)', level: 'good' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: 'O(log n)', level: 'good' },
        delete: { text: '弹出堆顶 O(log n)', level: 'good' },
        space: { text: 'O(n)', level: 'good' },
        note: '对任意已有无序数组原地建堆（Heapify）只需要 O(n) 线性时间，而非 O(n log n)！'
      },
      cpp: {
        header: '#include <queue>',
        container: 'std::priority_queue<T, std::vector<T>, std::greater<T>>',
        apis: [
          ['pq.push(x)', '压入元素并上浮维护堆序', 'O(log n)'],
          ['pq.pop()', '弹出堆顶极值并下沉调整（无返回值）', 'O(log n)'],
          ['pq.top()', '查看堆顶极值（不移除）', 'O(1)'],
          ['std::make_heap / push_heap', '<algorithm> 中的原地建堆算法', 'O(n) / O(log n)']
        ],
        builtinCode:
`#include <cassert>
#include <initializer_list>
#include <functional>
#include <iostream>
#include <queue>
#include <vector>

int main() {
    // 注意！C++ priority_queue 默认是大顶堆；传 std::greater<int> 才是小顶堆
    std::priority_queue<int, std::vector<int>, std::greater<int>> minHeap;
    for (int x : {35, 12, 48, 7, 23}) minHeap.push(x);

    std::vector<int> popped;
    while (!minHeap.empty()) {
        popped.push_back(minHeap.top());
        std::cout << minHeap.top() << " "; // 依次输出: 7 12 23 35 48
        minHeap.pop();
    }
    assert((popped == std::vector<int>{7, 12, 23, 35, 48}));
    return 0;
}`,
        tips: [
          'C++ 初学者头号坑：std::priority_queue<int> 默认是【大顶堆】（最大元素在 top）！做最小堆必须完整写出三个模板参数 std::priority_queue<int, std::vector<int>, std::greater<int>>。',
          '堆只能保证第 0 号位是最小（或最大），数组其余元素并不是完全有序的！千万别把堆数组直接当升序数组遍历。'
        ],
        customCode:
`#include <cassert>
#include <utility>
#include <algorithm>
#include <stdexcept>
#include <vector>

class MinHeap {
    std::vector<int> a_;

    void siftUp(int i) {
        while (i > 0) {
            int p = (i - 1) / 2;
            if (a_[i] >= a_[p]) break;
            std::swap(a_[i], a_[p]);
            i = p;
        }
    }

    void siftDown(int i) {
        int n = static_cast<int>(a_.size());
        while (2 * i + 1 < n) {
            int best = 2 * i + 1;
            if (best + 1 < n && a_[best + 1] < a_[best]) best += 1;
            if (a_[i] <= a_[best]) break;
            std::swap(a_[i], a_[best]);
            i = best;
        }
    }

public:
    void push(int x) { a_.push_back(x); siftUp((int)a_.size() - 1); }

    int pop() {
        if (a_.empty()) throw std::runtime_error("empty heap");
        int res = a_[0];
        a_[0] = a_.back();
        a_.pop_back();
        if (!a_.empty()) siftDown(0);
        return res;
    }
};

int main() {
    MinHeap heap;
    heap.push(35);
    heap.push(12);
    heap.push(7);
    const int first = heap.pop();

    heap.push(4);
    const int second = heap.pop();
    const int third = heap.pop();
    const int fourth = heap.pop();

    assert(first == 7 && second == 4);
    assert(third == 12 && fourth == 35);
    return 0;
}`
      },
      python: {
        header: 'import heapq',
        container: 'heapq（直接操作普通 list，默认小顶堆）',
        apis: [
          ['heapq.heappush(h, x)', '向堆中压入元素', 'O(log n)'],
          ['heapq.heappop(h)', '弹出并返回堆顶最小元素', 'O(log n)'],
          ['h[0]', '查看当前堆顶最小值', 'O(1)'],
          ['heapq.heapify(arr)', '原地将普通列表转为最小堆', 'O(n)'],
          ['heapq.nlargest(k, arr)', '直接提取最大的 k 个元素', 'O(n log k)']
        ],
        builtinCode:
`import heapq

nums = [35, 12, 48, 7, 23]
heapq.heapify(nums)     # 原地 O(n) 建小顶堆 -> nums[0] 必为 7
heapq.heappush(nums, 4) # 插入 4 后上浮到堆顶

print("当前最小:", nums[0])
ordered = [heapq.heappop(nums) for _ in range(len(nums))]
print("逐个弹出:", ordered)

# 技巧：Python 做大顶堆通常把数字取负号存入 (-val)
max_heap = []
for v in [10, 50, 20]:
    heapq.heappush(max_heap, -v)
largest = -heapq.heappop(max_heap)
print("大顶堆最大值:", largest)

assert ordered == [4, 7, 12, 23, 35, 48]
assert largest == 50`,
        tips: [
          '正好与 C++ 相反：Python heapq 原生【只支持小顶堆】！需要大顶堆时把数值取反（-x）入堆，弹出时再取反即可。',
          '当需要按优先级对复杂对象排序时，把元组 (priority, id, obj) 推入 heapq；加一个递增序号 id 能避免 priority 相同时比较 obj 报错。'
        ],
        customCode:
`class MinHeap:
    def __init__(self) -> None:
        self._a = []

    def push(self, val: int) -> None:
        self._a.append(val)
        self._sift_up(len(self._a) - 1)

    def pop(self) -> int:
        if not self._a:
            raise IndexError("空堆无法弹出")
        top = self._a[0]
        last = self._a.pop()
        if self._a:
            self._a[0] = last
            self._sift_down(0)
        return top

    def _sift_up(self, i: int) -> None:
        while i > 0:
            p = (i - 1) // 2
            if self._a[i] >= self._a[p]:
                break
            self._a[i], self._a[p] = self._a[p], self._a[i]
            i = p

    def _sift_down(self, i: int) -> None:
        n = len(self._a)
        while 2 * i + 1 < n:
            child = 2 * i + 1
            if child + 1 < n and self._a[child + 1] < self._a[child]:
                child += 1
            if self._a[i] <= self._a[child]:
                break
            self._a[i], self._a[child] = self._a[child], self._a[i]
            i = child

if __name__ == "__main__":
    heap = MinHeap()
    for value in (35, 12, 7):
        heap.push(value)
    first = heap.pop()

    heap.push(4)
    remaining = [heap.pop(), heap.pop(), heap.pop()]
    assert first == 7
    assert remaining == [4, 12, 35]`
      },
      scenarios: [
        { title: '海量数据 Top-K 问题', tag: '大数据', why: '10 亿个数里找前 100 大，只需维持容量为 100 的小顶堆，空间 O(K) 无需全排序。', example: '热搜榜前 50 名、高频关键词统计、性能慢查询 Top 10。' },
        { title: 'Dijkstra 最短路与 A* 寻路', tag: '图论/游戏', why: '每轮都要快速选出当前已知距离终点代价最小的待扩展节点。', example: '地图导航、游戏 NPC 自动寻路引擎。' },
        { title: '操作系统优先级调度与定时器', tag: '系统开发', why: '高优先级/最先到期的定时任务永远处于堆顶，O(1) 检测是否超时。', example: '医院急诊分诊系统、游戏技能冷却定时器（Timing Heap）。' },
        { title: '多路有序文件归并排序', tag: '外部排序', why: '将 K 个有序小文件当前头部放入大小为 K 的最小堆，每次 O(log K) 选出最小写回。', example: '数据库大表排序、分布式日志按时间戳合并。' }
      ],
      keyTakeaway: '形状是完全二叉树，身体是一维数组；父比子小（大）管局部，每次只保证堆顶是老大。',
      pitfalls: [
        '记反默认方向：C++ priority_queue 默认是大顶堆，Python heapq 默认是小顶堆。',
        '手写 Sift-Down 时只跟左孩子比较，忘记左右孩子要先选出更小的那一个再去和父节点交换。'
      ]
    }
  ].forEach(function (topic) {
    CSLab.registerTopic(topic);
  });

  function makeStepBar(logEl, text, complexity, tone) {
    if (!logEl) return;
    logEl.className = 'viz-step-log' + (tone ? ' ' + tone : '');
    var compHtml = complexity ? '<span class="comp-badge comp-ok">' + CSLab.escapeHtml(complexity) + '</span>' : '';
    logEl.innerHTML = '<span>' + CSLab.escapeHtml(text) + '</span>' + compHtml;
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // ==================== 10. 最小堆 / 优先队列 ====================
  CSLab.registerVisualizer('min-heap', function (host, helpers) {
    var heap = [8, 15, 21, 30, 27, 42, 35];
    var activeIdxs = {}; // idx -> 'active'|'found'|'warn'|'danger'
    var hoverIdx = -1;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="hpVal" class="input-sm" type="number" value="10" style="width:74px;" />' +
          '<button id="hpPushBtn" class="btn btn-primary btn-sm" type="button">插入并上浮 push</button>' +
          '<button id="hpPopBtn" class="btn btn-danger btn-sm" type="button">弹出堆顶并下沉 pop</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="hpRandBtn" class="btn btn-sm" type="button">随机建堆</button>' +
          '<button id="hpResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="hpStage"></div>' +
      '<div class="viz-step-log" id="hpLog"></div>'
    );

    var stage = host.querySelector('#hpStage');
    var logEl = host.querySelector('#hpLog');
    var valIn = host.querySelector('#hpVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function getRelationText() {
      if (hoverIdx < 0 || hoverIdx >= heap.length) {
        return '提示：鼠标悬停下方数组格子或上方树节点，实时查看 parent / left / right 下标映射联动！';
      }
      var p = hoverIdx === 0 ? '无(我是堆顶)' : Math.floor((hoverIdx - 1) / 2) + ' (值 ' + heap[Math.floor((hoverIdx - 1) / 2)] + ')';
      var lIdx = 2 * hoverIdx + 1;
      var rIdx = 2 * hoverIdx + 2;
      var l = lIdx < heap.length ? lIdx + ' (值 ' + heap[lIdx] + ')' : '无';
      var r = rIdx < heap.length ? rIdx + ' (值 ' + heap[rIdx] + ')' : '无';
      return '选中下标 [' + hoverIdx + '] (值 ' + heap[hoverIdx] + ') → 父节点 parent=(i-1)//2=' + p + ' | 左子 2i+1=' + l + ' | 右子 2i+2=' + r;
    }

    function render() {
      var n = heap.length;
      var depthCount = n ? Math.floor(Math.log2(n)) + 1 : 1;
      var width = Math.max(460, Math.pow(2, Math.max(2, depthCount - 1)) * 74);
      var height = Math.max(190, depthCount * 62 + 24);

      var coords = [];
      for (var i = 0; i < n; i++) {
        var lvl = Math.floor(Math.log2(i + 1));
        var posInLvl = i - (Math.pow(2, lvl) - 1);
        var slotsInLvl = Math.pow(2, lvl);
        var x = (posInLvl + 0.5) * (width / slotsInLvl);
        var y = 34 + lvl * 58;
        coords.push({ x: x, y: y });
      }

      var edgesSvg = '';
      for (var e = 1; e < n; e++) {
        var p = Math.floor((e - 1) / 2);
        edgesSvg += '<line class="svg-edge" x1="' + coords[p].x.toFixed(1) + '" y1="' + coords[p].y.toFixed(1) + '" x2="' + coords[e].x.toFixed(1) + '" y2="' + coords[e].y.toFixed(1) + '" />';
      }

      var nodesSvg = coords.map(function (c, idx) {
        var st = activeIdxs[idx] || (hoverIdx === idx ? 'selected' : '');
        var cls = 'svg-node' + (st ? ' ' + st : '');
        return (
          '<g class="' + cls + '" data-hp-idx="' + idx + '" style="cursor:pointer;">' +
            '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="20" />' +
            '<text class="node-label" x="' + c.x.toFixed(1) + '" y="' + c.y.toFixed(1) + '">' + heap[idx] + '</text>' +
            '<text class="node-sub" x="' + c.x.toFixed(1) + '" y="' + (c.y + 29).toFixed(1) + '">[' + idx + ']</text>' +
          '</g>'
        );
      }).join('');

      var arrCells = heap.map(function (v, idx) {
        var st = activeIdxs[idx] || (hoverIdx === idx ? 'active' : '');
        return (
          '<div class="mem-cell ' + st + '" data-hp-idx="' + idx + '" style="cursor:pointer;">' +
            '<div class="mem-idx">[' + idx + ']</div>' +
            '<div class="mem-val">' + v + '</div>' +
            '<div class="mem-addr">' + (idx === 0 ? '<span class="mem-ptr-tag">MIN</span>' : 'L:' + (2 * idx + 1)) + '</div>' +
          '</div>'
        );
      }).join('');

      stage.innerHTML = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">堆大小: <strong>' + n + '</strong></span>' +
          '<span class="metric-chip">堆顶最小值 [0]: <strong>' + (n ? heap[0] : '空') + '</strong></span>' +
          '<span class="metric-chip">物理存储: <strong>紧凑一维数组（无需指针！）</strong></span>' +
        '</div>' +
        '<div class="svg-wrap"><svg class="svg-stage" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">' +
          (n ? edgesSvg + nodesSvg : '<text x="230" y="95" text-anchor="middle" fill="var(--text-muted)">空堆</text>') +
        '</svg></div>' +
        '<div class="hash-calc-bar" id="hpRelBar" style="margin-top:10px;">' + CSLab.escapeHtml(getRelationText()) + '</div>' +
        '<div class="viz-subpanel-title"><span>底层一维数组视图（与上方完全二叉树双向联动）</span></div>' +
        '<div class="mem-grid">' + (arrCells || '<span style="color:var(--text-muted);">数组为空</span>') + '</div>'
      );

      stage.querySelectorAll('[data-hp-idx]').forEach(function (el) {
        el.addEventListener('mouseenter', function () {
          hoverIdx = parseInt(el.getAttribute('data-hp-idx'), 10);
          var bar = stage.querySelector('#hpRelBar');
          if (bar) bar.textContent = getRelationText();
          stage.querySelectorAll('[data-hp-idx]').forEach(function (item) {
            var k = parseInt(item.getAttribute('data-hp-idx'), 10);
            if (item.tagName.toLowerCase() === 'g') {
              item.classList.toggle('selected', k === hoverIdx);
            } else {
              item.classList.toggle('active', k === hoverIdx);
            }
          });
        });
      });
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          heap: heap,
          activeIdxs: activeIdxs,
          hoverIdx: hoverIdx,
          logState: logState
        };
      },
      restore: function (s) {
        heap = s.heap;
        activeIdxs = s.activeIdxs || {};
        hoverIdx = typeof s.hoverIdx === 'number' ? s.hoverIdx : -1;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#hpPushBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(1, 50);
      if (heap.length >= 15) {
        setLog('演示堆上限 15 个节点（4 层完全二叉树），请先弹出部分元素。', '上限', 'warn');
        return;
      }
      runner.run(async function (tok) {
        activeIdxs = {};
        hoverIdx = -1;
        heap.push(val);
        var i = heap.length - 1;
        activeIdxs[i] = 'found';
        setLog('将新元素 ' + val + ' 先放在数组末尾下标 [' + i + ']，准备上浮 (Sift-Up)...', '步骤 1');
        render();
        if (!(await runner.sleep(500, tok))) return;

        while (i > 0) {
          var p = Math.floor((i - 1) / 2);
          activeIdxs = {};
          activeIdxs[i] = 'warn';
          activeIdxs[p] = 'active';
          if (heap[i] < heap[p]) {
            setLog('子节点 [' + i + ']=' + heap[i] + ' < 父节点 [' + p + ']=' + heap[p] + '，交换上浮！', 'Sift-Up', 'warn');
            render();
            if (!(await runner.sleep(520, tok))) return;
            var tmp = heap[i]; heap[i] = heap[p]; heap[p] = tmp;
            i = p;
          } else {
            setLog('子节点 [' + i + ']=' + heap[i] + ' >= 父节点 [' + p + ']=' + heap[p] + '，满足最小堆序，停止上浮！', '完成', 'success');
            break;
          }
        }
        activeIdxs = {};
        activeIdxs[i] = 'found';
        if (i === 0) setLog(val + ' 已上浮成为新的堆顶最小值！', 'O(log n)', 'success');
        render();
      });
    });

    host.querySelector('#hpPopBtn').addEventListener('click', function () {
      if (!heap.length) { setLog('堆为空！', '空堆', 'warn'); return; }
      runner.run(async function (tok) {
        hoverIdx = -1;
        var minVal = heap[0];
        activeIdxs = { 0: 'danger' };
        setLog('弹出堆顶最小值 ' + minVal + '...', '出堆');
        render();
        if (!(await runner.sleep(450, tok))) return;

        var last = heap.pop();
        if (!heap.length) {
          activeIdxs = {};
          setLog('已弹出最后一个元素 ' + minVal + '，堆现为空。', '完成', 'success');
          render();
          return;
        }
        heap[0] = last;
        activeIdxs = { 0: 'warn' };
        setLog('将原末尾元素 ' + last + ' 填补到 [0] 号堆顶，开始下沉 (Sift-Down)...', '填补堆顶');
        render();
        if (!(await runner.sleep(520, tok))) return;

        var i = 0;
        var n = heap.length;
        while (2 * i + 1 < n) {
          var child = 2 * i + 1;
          if (child + 1 < n && heap[child + 1] < heap[child]) child += 1;
          activeIdxs = {};
          activeIdxs[i] = 'warn';
          activeIdxs[child] = 'active';
          if (heap[i] > heap[child]) {
            setLog('父 [' + i + ']=' + heap[i] + ' > 较小子 [' + child + ']=' + heap[child] + '，交换下沉！', 'Sift-Down', 'warn');
            render();
            if (!(await runner.sleep(520, tok))) return;
            var tmp = heap[i]; heap[i] = heap[child]; heap[child] = tmp;
            i = child;
          } else {
            break;
          }
        }
        activeIdxs = {};
        activeIdxs[0] = 'found';
        setLog('弹出 ' + minVal + ' 完成，新堆顶最小值为 ' + heap[0] + '！', 'O(log n)', 'success');
        render();
      });
    });

    host.querySelector('#hpRandBtn').addEventListener('click', function () {
      runner.recordInstant(function () {
        activeIdxs = {}; hoverIdx = -1;
        var arr = [];
        for (var k = 0; k < 9; k++) arr.push(randInt(5, 90));
        for (var i = Math.floor(arr.length / 2) - 1; i >= 0; i--) {
          var cur = i;
          while (2 * cur + 1 < arr.length) {
            var c = 2 * cur + 1;
            if (c + 1 < arr.length && arr[c + 1] < arr[c]) c += 1;
            if (arr[cur] <= arr[c]) break;
            var tmp = arr[cur]; arr[cur] = arr[c]; arr[c] = tmp;
            cur = c;
          }
        }
        heap = arr;
        setLog('已通过 Floyd 自底向上 O(n) 建堆生成 9 个元素，堆顶最小值=' + heap[0] + '。', 'O(n) 建堆', 'success');
        render();
      });
    });

    host.querySelector('#hpResetBtn').addEventListener('click', function () {
      runner.start();
      heap = [8, 15, 21, 30, 27, 42, 35];
      activeIdxs = {}; hoverIdx = -1; valIn.value = '10';
      setLog('已重置最小堆。', '就绪');
      render();
    });

    setLog('试试插入一个很小的数（如 5）观察上浮，或悬停下方数组体验下标映射联动！', 'Min-Heap');
    render();
    return { destroy: function () { runner.destroy(); } };
  });
})(window);

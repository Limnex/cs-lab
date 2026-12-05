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
    std::priority_queue<int> maxHeap;
    for (int x : {35, 12, 48, 7, 23}) maxHeap.push(x);
    assert(maxHeap.top() == 48);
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

class BinaryHeap {
    std::vector<int> a_;
    bool maxHeap_;

    bool higherPriority(int a, int b) const { return maxHeap_ ? a > b : a < b; }

    void siftUp(int i) {
        while (i > 0) {
            int p = (i - 1) / 2;
            if (!higherPriority(a_[i], a_[p])) break;
            std::swap(a_[i], a_[p]);
            i = p;
        }
    }

    void siftDown(int i) {
        int n = static_cast<int>(a_.size());
        while (2 * i + 1 < n) {
            int best = 2 * i + 1;
            if (best + 1 < n && higherPriority(a_[best + 1], a_[best])) best += 1;
            if (!higherPriority(a_[best], a_[i])) break;
            std::swap(a_[i], a_[best]);
            i = best;
        }
    }

public:
    explicit BinaryHeap(bool maxHeap = false) : maxHeap_(maxHeap) {}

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
    BinaryHeap heap;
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
    BinaryHeap maxHeap(true);
    maxHeap.push(12);
    maxHeap.push(35);
    assert(maxHeap.pop() == 35);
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

if __name__ == "__main__":
    nums = [35, 12, 48, 7, 23]
    heapq.heapify(nums)     # 原地 O(n) 建小顶堆
    heapq.heappush(nums, 4)
    ordered = [heapq.heappop(nums) for _ in range(len(nums))]

    # 数值取反可在 Python 3.9+ 中用小顶堆实现大顶堆
    max_heap: list[int] = []
    for value in [10, 50, 20]:
        heapq.heappush(max_heap, -value)
    largest = -heapq.heappop(max_heap)
    print("升序弹出:", ordered, "大顶堆最大值:", largest)

    assert ordered == [4, 7, 12, 23, 35, 48]
    assert largest == 50`,
        tips: [
          'heapq.heapify、heappush 和 heappop 按小顶堆工作。用这些接口实现数值大顶堆时，入堆和出堆各取反一次。',
          '当需要按优先级对复杂对象排序时，把元组 (priority, id, obj) 推入 heapq；加一个递增序号 id 能避免 priority 相同时比较 obj 报错。'
        ],
        customCode:
`class BinaryHeap:
    def __init__(self, max_heap: bool = False) -> None:
        self._a: list[int] = []
        self._max_heap = max_heap

    def _higher_priority(self, a: int, b: int) -> bool:
        return a > b if self._max_heap else a < b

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
            if not self._higher_priority(self._a[i], self._a[p]):
                break
            self._a[i], self._a[p] = self._a[p], self._a[i]
            i = p

    def _sift_down(self, i: int) -> None:
        n = len(self._a)
        while 2 * i + 1 < n:
            child = 2 * i + 1
            if child + 1 < n and self._higher_priority(self._a[child + 1], self._a[child]):
                child += 1
            if not self._higher_priority(self._a[child], self._a[i]):
                break
            self._a[i], self._a[child] = self._a[child], self._a[i]
            i = child

if __name__ == "__main__":
    heap = BinaryHeap()
    for value in (35, 12, 7):
        heap.push(value)
    first = heap.pop()

    heap.push(4)
    remaining = [heap.pop(), heap.pop(), heap.pop()]
    assert first == 7
    assert remaining == [4, 12, 35]

    max_heap = BinaryHeap(max_heap=True)
    for value in (35, 12, 7):
        max_heap.push(value)
    assert max_heap.pop() == 35`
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
        '下沉时先在左右孩子中选优先级更高的一项。小顶堆选值较小者，大顶堆选值较大者。'
      ]
    },
    {
      ...CSLab.getTopicIndexEntry('monotonic-stack'),
      memoryModel: '原序列 a[] 保持原位。顺序栈 stack[] 从栈底到栈顶保存候选下标，比较时通过 a[stack[top]] 访问值。答案数组保存每个位置最近的合格下标，-1 表示这一侧没有答案。',
      complexity: {
        access: { text: '查栈顶 O(1)', level: 'good' },
        search: { text: '全部答案 O(n)', level: 'good' },
        insert: { text: '每元素均摊 O(1)', level: 'good' },
        delete: { text: '单次弹栈 O(1)', level: 'good' },
        space: { text: 'O(n)', level: 'good' },
        note: '遇到一个元素时可能连续弹栈。整个扫描中，每个下标最多入栈、出栈各一次。'
      },
      cpp: {
        noStdlibNotice: 'C++ 标准库没有单调栈容器，使用 vector 保存下标并维护单调性。',
        underlyingHeaders: ['<vector>', '<cassert>'],
        templateCode:
`#include <cassert>
#include <vector>

std::vector<int> nearest(const std::vector<int>& a, bool smaller, bool left) {
    const int n = static_cast<int>(a.size());
    std::vector<int> stack, answer(n, -1);
    for (int step = 0; step < n; ++step) {
        const int i = left ? step : n - 1 - step;
        while (!stack.empty()) {
            const int value = a[stack.back()];
            if (smaller ? value < a[i] : value > a[i]) break;
            stack.pop_back();
        }
        if (!stack.empty()) answer[i] = stack.back();
        stack.push_back(i);
    }
    return answer;
}

int main() {
    const std::vector<int> a{3, 1, 2, 2, 4};
    assert((nearest(a, true, true) == std::vector<int>{-1, -1, 1, 1, 3}));
    assert((nearest(a, false, false) == std::vector<int>{4, 2, 4, 4, -1}));
    return 0;
}`,
        tips: ['用 back() 取栈顶前先用 empty() 判空。', '求严格更小值时弹掉大于或等于当前值的候选。']
      },
      python: {
        noStdlibNotice: 'Python 标准库没有单调栈类型，用 list 的 append 和 pop 操作栈顶。',
        underlyingHeaders: ['list', 'range'],
        templateCode:
`def nearest(a: list[int], smaller: bool, left: bool) -> list[int]:
    stack: list[int] = []
    answer = [-1] * len(a)
    order = range(len(a)) if left else range(len(a) - 1, -1, -1)
    for i in order:
        while stack:
            value = a[stack[-1]]
            qualifies = value < a[i] if smaller else value > a[i]
            if qualifies:
                break
            stack.pop()
        if stack:
            answer[i] = stack[-1]
        stack.append(i)
    return answer


if __name__ == "__main__":
    a = [3, 1, 2, 2, 4]
    assert nearest(a, True, True) == [-1, -1, 1, 1, 3]
    assert nearest(a, False, False) == [4, 2, 4, 4, -1]`,
        tips: ['stack[-1] 表示栈顶。', '保存下标才能区分相同值所在的不同位置。']
      },
      scenarios: [
        { title: '每日温度', tag: '序列', why: '从右往左找最近更暖的一天，下标差即等待天数。', example: '将逐日最高温转换成升温等待天数。' },
        { title: '柱状图最大矩形', tag: '区间边界', why: '左右最近的更矮柱子限制每根柱子能扩展的宽度。', example: '在连续高度条中计算最大的水平矩形面积。' },
        { title: '股票价格跨度', tag: '在线数据', why: '左侧最近的更高价格划定连续不高于今日价格的区间。', example: '每天新报价到达后计算当日跨度。' }
      ],
      keyTakeaway: '把当前元素放入栈前，先淘汰挡在栈顶的不合格候选，剩余栈顶就是扫描过的一侧最近的答案。',
      pitfalls: [
        '严格更大或更小时，必须弹出相等项。',
        '本例在当前下标入栈前读取答案。求右侧答案时从右往左扫描。'
      ]
    },
    {
      ...CSLab.getTopicIndexEntry('monotonic-queue'),
      memoryModel: '双端队列按原序列的下标顺序保存候选。演示用容量 k 的循环数组保存下标，通过 a[] 取得对应值，队头指针与长度共同确定队尾和下一个写入槽位。',
      complexity: {
        access: { text: '读窗口最值 O(1)', level: 'good' },
        search: { text: '全部窗口 O(n)', level: 'good' },
        insert: { text: '每元素均摊 O(1)', level: 'good' },
        delete: { text: '单次出队 O(1)', level: 'good' },
        space: { text: '辅助 O(k)', level: 'good' },
        note: '每个下标最多入队一次，也最多从队头或队尾出队一次。'
      },
      cpp: {
        noStdlibNotice: 'C++ 标准库的 deque 提供双端操作，窗口边界和单调性需要自行维护。',
        underlyingHeaders: ['<deque>', '<vector>', '<stdexcept>', '<cassert>'],
        templateCode:
`#include <cassert>
#include <deque>
#include <stdexcept>
#include <vector>

std::vector<int> windowExtrema(const std::vector<int>& a, int k, bool maximum) {
    const int n = static_cast<int>(a.size());
    if (k < 1 || k > n) throw std::invalid_argument("window size out of range");
    std::deque<int> candidates;
    std::vector<int> answer;
    for (int i = 0; i < n; ++i) {
        while (!candidates.empty() && candidates.front() <= i - k)
            candidates.pop_front();
        while (!candidates.empty()) {
            const int value = a[candidates.back()];
            if (maximum ? value > a[i] : value < a[i]) break;
            candidates.pop_back();
        }
        candidates.push_back(i);
        if (i >= k - 1) answer.push_back(a[candidates.front()]);
    }
    return answer;
}

int main() {
    const std::vector<int> a{3, 3, 1, 2, 5};
    assert((windowExtrema(a, 2, true) == std::vector<int>{3, 3, 2, 5}));
    assert((windowExtrema(a, 2, false) == std::vector<int>{3, 1, 1, 2}));
    assert(windowExtrema(a, 1, true) == a);
    return 0;
}`,
        tips: ['从队头删除过期下标，从队尾删除被新元素支配的候选。', '窗口首次填满后才输出第一项答案。']
      },
      python: {
        noStdlibNotice: 'Python 标准库的 collections.deque 提供双端操作，需手写单调队列规则。',
        underlyingHeaders: ['collections.deque', 'list'],
        templateCode:
`from collections import deque


def window_extrema(a: list[int], k: int, maximum: bool) -> list[int]:
    if not 1 <= k <= len(a):
        raise ValueError("window size out of range")
    candidates: deque[int] = deque()
    answer: list[int] = []
    for i, value in enumerate(a):
        while candidates and candidates[0] <= i - k:
            candidates.popleft()
        while candidates:
            tail = a[candidates[-1]]
            if (maximum and tail > value) or (not maximum and tail < value):
                break
            candidates.pop()
        candidates.append(i)
        if i >= k - 1:
            answer.append(a[candidates[0]])
    return answer


if __name__ == "__main__":
    a = [3, 3, 1, 2, 5]
    assert window_extrema(a, 2, True) == [3, 3, 2, 5]
    assert window_extrema(a, 2, False) == [3, 1, 1, 2]
    assert window_extrema(a, len(a), True) == [5]`,
        tips: ['deque.popleft() 适用于常数时间的队头淘汰。', '相等时保留下标更靠后的一项，它的过期时间更晚。']
      },
      scenarios: [
        { title: '滚动最高温', tag: '时间序列', why: '只维护仍可能成为未来窗口最大值的观测点。', example: '更新最近七天的最高温。' },
        { title: '图像形态学滤波', tag: '图像处理', why: '把矩形邻域的最小值或最大值拆成横向及纵向的滑动窗口。', example: '对灰度图执行矩形结构元素的腐蚀或膨胀。' },
        { title: '有界转移的动态规划', tag: 'DP 优化', why: '上一段连续下标中的最优转移值可以随窗口移动维护。', example: '求相邻选点距离受限的最大得分。' }
      ],
      keyTakeaway: '队头保存当前窗口最值。队头出队处理时间边界，队尾出队维护候选值的单调性。',
      pitfalls: [
        '左端下标为 i - k + 1，应淘汰下标 ≤ i - k 的候选。',
        '队列只保存有希望成为最值的候选，队列长度不等于窗口内元素个数。'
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

  // ==================== 二叉堆 / 优先队列 ====================
  CSLab.registerVisualizer('min-heap', function (host, helpers) {
    var maxHeap = helpers.initialSubmode === 'max';
    var heapName = maxHeap ? '大顶堆' : '小顶堆';
    var extreme = maxHeap ? '最大值' : '最小值';
    var preferredChild = maxHeap ? '较大子' : '较小子';
    var higher = maxHeap ? ' > ' : ' < ';
    var lower = maxHeap ? ' < ' : ' > ';
    var stops = maxHeap ? ' <= ' : ' >= ';
    var initial = [8, 15, 21, 30, 27, 42, 35];
    var heap = initial.slice();
    var activeIdxs = {}; // idx -> 'active'|'found'|'warn'|'danger'
    var hoverIdx = -1;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="hpVal" class="input-sm" type="number" value="10" min="-9999" max="9999" aria-label="入堆整数" style="width:88px;" />' +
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
      '<div class="viz-step-log" id="hpLog" role="status"></div>'
    );

    var stage = host.querySelector('#hpStage');
    var logEl = host.querySelector('#hpLog');
    var valIn = host.querySelector('#hpVal');
    var pushButton = host.querySelector('#hpPushBtn');
    var popButton = host.querySelector('#hpPopBtn');
    var randomButton = host.querySelector('#hpRandBtn');

    function preferred(a, b) { return maxHeap ? a > b : a < b; }

    function childOf(values, index) {
      var left = 2 * index + 1;
      var right = left + 1;
      return right < values.length && preferred(values[right], values[left]) ? right : left;
    }

    function heapify(values) {
      for (var i = Math.floor(values.length / 2) - 1; i >= 0; i--) {
        var parent = i;
        while (2 * parent + 1 < values.length) {
          var child = childOf(values, parent);
          if (!preferred(values[child], values[parent])) break;
          [values[parent], values[child]] = [values[child], values[parent]];
          parent = child;
        }
      }
      return values;
    }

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

      var make = CSLab.createSvgEl;
      var svg = make('svg', { class: 'svg-stage', width: width, height: height, viewBox: '0 0 ' + width + ' ' + height,
        role: 'img', 'aria-label': heapName + '完全二叉树' });
      for (var e = 1; e < n; e++) {
        var p = Math.floor((e - 1) / 2);
        svg.appendChild(make('line', { class: 'svg-edge', x1: coords[p].x, y1: coords[p].y, x2: coords[e].x, y2: coords[e].y }));
      }

      coords.forEach(function (c, idx) {
        var st = activeIdxs[idx] || (hoverIdx === idx ? 'selected' : '');
        var node = make('g', { class: 'svg-node ' + st, 'data-hp-idx': idx, style: 'cursor:pointer' });
        var value = make('text', { class: 'node-label', x: c.x, y: c.y });
        var index = make('text', { class: 'node-sub', x: c.x, y: c.y + 29 });
        value.textContent = heap[idx];
        index.textContent = '[' + idx + ']';
        node.append(make('circle', { cx: c.x, cy: c.y, r: 23 }), value, index);
        svg.appendChild(node);
      });
      if (!n) {
        var empty = make('text', { x: width / 2, y: height / 2, 'text-anchor': 'middle', fill: 'var(--text-muted)' });
        empty.textContent = '空堆';
        svg.appendChild(empty);
      }

      var arrCells = heap.map(function (v, idx) {
        var st = activeIdxs[idx] || (hoverIdx === idx ? 'active' : '');
        return (
          '<div class="mem-cell ' + CSLab.escapeHtml(st === 'warn' ? 'moving' : st) + '" data-hp-idx="' + CSLab.escapeHtml(idx) + '" style="cursor:pointer;">' +
            '<div class="mem-idx">[' + CSLab.escapeHtml(idx) + ']</div>' +
            '<div class="mem-val">' + CSLab.escapeHtml(v) + '</div>' +
            '<div class="mem-addr">' + (idx === 0 ? '<span class="mem-ptr-tag">' + (maxHeap ? 'MAX' : 'MIN') + '</span>' : 'L:' + CSLab.escapeHtml(2 * idx + 1)) + '</div>' +
          '</div>'
        );
      }).join('');

      stage.innerHTML = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">堆大小: <strong>' + CSLab.escapeHtml(n) + '</strong></span>' +
          '<span class="metric-chip">堆顶' + CSLab.escapeHtml(extreme) + ' [0]: <strong>' + CSLab.escapeHtml(n ? heap[0] : '空') + '</strong></span>' +
          '<span class="metric-chip">物理存储: <strong>紧凑一维数组（无需指针！）</strong></span>' +
        '</div>' +
        '<div class="svg-wrap"></div>' +
        '<div class="hash-calc-bar" id="hpRelBar" style="margin-top:10px;">' + CSLab.escapeHtml(getRelationText()) + '</div>' +
        '<div class="viz-subpanel-title"><span>底层一维数组视图（与上方完全二叉树双向联动）</span></div>' +
        '<div class="mem-grid">' + (arrCells || '<span style="color:var(--text-muted);">数组为空</span>') + '</div>'
      );
      stage.querySelector('.svg-wrap').appendChild(svg);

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
              item.classList.toggle('active', k === hoverIdx || activeIdxs[k] === 'active');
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

    var unsubscribe = CSLab.onRunnerStateChange(function (state) {
      var editingHistory = state.running || state.canNext;
      pushButton.disabled = popButton.disabled = randomButton.disabled = editingHistory;
    });

    pushButton.onclick = function () {
      var val = valIn.valueAsNumber;
      if (!valIn.value && !valIn.validity.badInput) val = randInt(1, 50);
      if (!Number.isInteger(val) || val < -9999 || val > 9999) {
        setLog('请输入 −9999 至 9999 之间的整数。', '输入错误', 'warn');
        return;
      }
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
          if (preferred(heap[i], heap[p])) {
            setLog('子节点 [' + i + ']=' + heap[i] + higher + '父节点 [' + p + ']=' + heap[p] + '，交换上浮！', 'Sift-Up', 'warn');
            render();
            if (!(await runner.sleep(520, tok))) return;
            var tmp = heap[i]; heap[i] = heap[p]; heap[p] = tmp;
            i = p;
          } else {
            setLog('子节点 [' + i + ']=' + heap[i] + stops + '父节点 [' + p + ']=' + heap[p] + '，满足' + heapName + '堆序，停止上浮！', '完成', 'success');
            break;
          }
        }
        activeIdxs = {};
        activeIdxs[i] = 'found';
        if (i === 0) setLog(val + ' 已成为新的堆顶' + extreme + '！', 'O(log n)', 'success');
        render();
      });
    };

    popButton.onclick = function () {
      if (!heap.length) { setLog('堆为空！', '空堆', 'warn'); return; }
      runner.run(async function (tok) {
        hoverIdx = -1;
        var top = heap[0];
        activeIdxs = { 0: 'danger' };
        setLog('弹出堆顶' + extreme + ' ' + top + '...', '出堆');
        render();
        if (!(await runner.sleep(450, tok))) return;

        var last = heap.pop();
        if (!heap.length) {
          activeIdxs = {};
          setLog('已弹出最后一个元素 ' + top + '，堆现为空。', '完成', 'success');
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
          var child = childOf(heap, i);
          activeIdxs = {};
          activeIdxs[i] = 'warn';
          activeIdxs[child] = 'active';
          if (preferred(heap[child], heap[i])) {
            setLog('父 [' + i + ']=' + heap[i] + lower + preferredChild + ' [' + child + ']=' + heap[child] + '，交换下沉！', 'Sift-Down', 'warn');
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
        setLog('弹出 ' + top + ' 完成，新堆顶' + extreme + '为 ' + heap[0] + '！', 'O(log n)', 'success');
        render();
      });
    };

    randomButton.onclick = function () {
      runner.recordInstant(function () {
        activeIdxs = {}; hoverIdx = -1;
        var arr = [];
        for (var k = 0; k < 9; k++) arr.push(randInt(5, 90));
        heap = heapify(arr);
        setLog('已通过 Floyd 自底向上 O(n) 建堆生成 9 个元素，堆顶' + extreme + '=' + heap[0] + '。', 'O(n) 建堆', 'success');
        render();
      });
    };

    var resetButton = host.querySelector('#hpResetBtn');
    resetButton.onclick = function () {
      runner.start();
      heap = heapify(initial.slice());
      activeIdxs = {}; hoverIdx = -1; valIn.value = '10';
      setLog('已重置' + heapName + '。', '就绪');
      render();
    };

    heapify(heap);
    setLog('插入 ' + (maxHeap ? '50' : '5') + ' 观察上浮，或悬停查看树节点与数组下标的对应关系。', heapName);
    render();
    return {
      destroy: function () {
        unsubscribe();
        runner.destroy();
        pushButton.onclick = popButton.onclick = randomButton.onclick = resetButton.onclick = null;
        host.replaceChildren();
      }
    };
  });
  function stackTape(values, increasing, toLeft) {
    var stack = [];
    var answer = Array(values.length).fill(null);
    var frames = [];
    var direction = toLeft ? '左侧' : '右侧';
    var target = increasing ? '更小' : '更大';
    function record(message, current, candidate, state, done) {
      var snapshot = stack.slice();
      frames.push({ message: message, current: current, candidate: candidate, state: state,
        slots: snapshot, candidates: snapshot, answer: answer.slice(), done: done });
    }
    record('从' + (toLeft ? '左向右' : '右向左') + '扫描，寻找' + direction + '第一个严格' + target + '的值。', -1, -1, '', true);
    for (var step = 0; step < values.length; step++) {
      var i = toLeft ? step : values.length - 1 - step;
      record('准备处理 a[' + i + '] = ' + values[i] + '。', i, -1, '');
      while (stack.length) {
        var top = stack[stack.length - 1];
        var qualifies = increasing ? values[top] < values[i] : values[top] > values[i];
        record('比较栈顶 a[' + top + '] = ' + values[top] + ' 和当前值 ' + values[i] + '。', i, top, 'compare');
        if (qualifies) break;
        stack.pop();
        record('a[' + top + '] 未严格' + target + '，弹出该下标。', i, top, 'danger');
      }
      var match = stack.length ? stack[stack.length - 1] : -1;
      answer[i] = match;
      record(match < 0 ? direction + '没有严格' + target + '的值，答案为 -1。' :
        '栈顶下标 ' + match + ' 是' + direction + '最近的答案，对应值为 ' + values[match] + '。', i, match, 'found');
      stack.push(i);
      record('将下标 ' + i + ' 入栈。' + (step === values.length - 1 ? ' 全部答案已求出。' : ''), i, -1, '', true);
    }
    return { frames: frames };
  }

  function queueTape(values, k, maximum) {
    var slots = Array(k).fill(null);
    var head = 0;
    var size = 0;
    var answer = Array(values.length - k + 1).fill(null);
    var frames = [];
    function record(message, current, candidate, state, done) {
      var candidates = Array.from({ length: size }, function (_, offset) { return slots[(head + offset) % k]; });
      frames.push({ message: message, current: current, candidate: candidate, state: state, head: head,
        tail: size ? (head + size - 1) % k : -1, slots: slots.slice(), candidates: candidates, answer: answer.slice(), done: done });
    }
    var target = maximum ? '最大值' : '最小值';
    record('从左向右推进窗口，队头保存候选' + target + '。', -1, -1, '', true);
    for (var i = 0; i < values.length; i++) {
      var left = Math.max(0, i - k + 1);
      record('窗口左端为 ' + left + '，当前处理 a[' + i + '] = ' + values[i] + '。', i, -1, '');
      while (size && slots[head] < left) {
        var expired = slots[head];
        slots[head] = null;
        head = (head + 1) % k;
        size--;
        record('下标 ' + expired + ' 已滑出窗口，从队头出队。', i, expired, 'danger');
      }
      while (size) {
        var slot = (head + size - 1) % k;
        var tail = slots[slot];
        var better = maximum ? values[tail] > values[i] : values[tail] < values[i];
        record('比较队尾 a[' + tail + '] = ' + values[tail] + ' 和当前值 ' + values[i] + '。', i, tail, 'compare');
        if (better) break;
        slots[slot] = null;
        size--;
        record('下标 ' + tail + ' 的值被更晚过期的 a[' + i + '] 支配，从队尾淘汰。', i, tail, 'danger');
      }
      var writeAt = (head + size) % k;
      slots[writeAt] = i;
      size++;
      record('将下标 ' + i + ' 写入队尾槽位 ' + writeAt + '。', i, -1, '');
      var winner = i >= k - 1 ? slots[head] : -1;
      if (winner >= 0) answer[left] = winner;
      var message = winner < 0 ? '窗口尚未填满，继续推进。' :
        '窗口 [' + left + ', ' + i + '] 的' + target + '为 ' + values[winner] + '，下标为 ' + winner + '。';
      record(message, i, winner, 'found', true);
    }
    return { frames: frames };
  }

  var sequencePresets = [
    { label: '混合升降', values: [4, 2, 5, 3, 1, 6, 2, 4], k: 3 },
    { label: '相等值与负数', values: [3, 3, -1, -1, 4, 2], k: 2 },
    { label: '单元素边界', values: [7], k: 1 }
  ];

  function memoryCell(index, value, note, state) {
    var esc = CSLab.escapeHtml;
    return '<div class="mem-cell ' + esc(state || '') + '"><div class="mem-idx">[' + esc(index) + ']</div>' +
      '<div class="mem-val">' + esc(value) + '</div><div class="mem-addr">' + esc(note) + '</div></div>';
  }

  function mountMonotonic(host, helpers, queue) {
    var esc = CSLab.escapeHtml;
    var increasing = helpers.initialSubmode !== 'decreasing';
    var capacity = 16;
    var values = [];
    var k = 0;
    var tape;
    var cursor = 0;
    host.innerHTML =
      '<form class="viz-toolbar" data-mono-form><div class="viz-toolbar-group">' +
      '<label>预设 <select class="input-sm" data-mono-preset>' + sequencePresets.map(function (preset, index) {
        return '<option value="' + esc(index) + '">' + esc(preset.label) + '</option>';
      }).join('') + '</select></label>' +
      '<label>序列 <input class="input-sm" data-mono-values type="text" placeholder="例如 4, 2, 5, 3" ' +
      'title="逗号或空格分隔，最多 16 项"></label>' +
      (queue ?
        '<label>窗口 k <input class="input-sm" data-mono-k type="number" value="3" min="1" max="16" style="width:64px"></label>' +
        '<label>目标 <select class="input-sm" data-mono-goal><option value="max">窗口最大值</option><option value="min">窗口最小值</option></select></label>' :
        '<label>查找方向 <select class="input-sm" data-mono-goal><option value="left">左侧首个</option><option value="right">右侧首个</option></select></label>') +
      '<button class="btn btn-primary btn-sm" type="submit">装载序列</button>' +
      '<button class="btn btn-sm" type="button" data-mono-next>推进一个元素</button></div></form>' +
      '<div class="viz-step-log warn hidden" data-mono-error role="alert"></div>' +
      '<div class="viz-stage"><div data-mono-sequence></div><div class="viz-metrics" data-mono-order></div>' +
      '<div class="viz-subpanel-title">' + (queue ? '双端队列循环数组（下标 / 值）' : '顺序栈 stack[]（栈底 → 栈顶）') + '</div>' +
      '<div class="mem-grid" data-mono-storage></div><div class="viz-subpanel-title" data-mono-answer-title></div>' +
      '<div class="mem-grid" data-mono-answer></div></div><div class="viz-step-log" data-mono-log role="status"></div>';

    var form = host.querySelector('[data-mono-form]');
    form.noValidate = true;
    var presetInput = form.querySelector('[data-mono-preset]');
    var sequenceInput = form.querySelector('[data-mono-values]');
    var windowInput = form.querySelector('[data-mono-k]');
    var goal = form.querySelector('[data-mono-goal]');
    var next = form.querySelector('[data-mono-next]');
    var error = host.querySelector('[data-mono-error]');
    var order = host.querySelector('[data-mono-order]');
    var storage = host.querySelector('[data-mono-storage]');
    var answerTitle = host.querySelector('[data-mono-answer-title]');
    var answer = host.querySelector('[data-mono-answer]');
    var log = host.querySelector('[data-mono-log]');
    var sequence = helpers.primitives.createArrayBarView(host.querySelector('[data-mono-sequence]'), { label: '输入序列' });
    var player = helpers.createTimelinePlayer({ onFrame: render });

    function render(frame, index) {
      cursor = index;
      next.disabled = cursor === tape.frames.length - 1;
      var candidates = frame.candidates;
      var current = frame.current;
      var ranges = queue && current >= 0 ? [{ start: Math.max(0, current - k + 1), end: current, role: 'window' }] : [];
      var pointers = [];
      if (current >= 0) pointers.push({ index: current, label: '当前', colorRole: 'primary' });
      if (candidates.length) {
        pointers.push({ index: candidates[candidates.length - 1], label: queue ? '队尾' : '栈顶', colorRole: 'accent' });
        if (queue) pointers.push({ index: candidates[0], label: '队头', colorRole: 'accent' });
      }
      sequence.render({
        items: values.map(function (value, i) {
          var state = i === current ? 'active' : i === frame.candidate ? frame.state : candidates.includes(i) ? 'found' : 'default';
          return { value: value, state: state };
        }),
        pointers: pointers,
        ranges: ranges
      });
      order.textContent = (queue ? '队头 → 队尾' : '栈底 → 栈顶') + '：' +
        (candidates.length ? candidates.map(function (i) { return 'a[' + i + '] = ' + values[i]; }).join(' → ') : '空');
      var slots = queue ? frame.slots : Array.from({ length: values.length }, function (_, i) { return frame.slots[i] ?? null; });
      storage.innerHTML = slots.map(function (i, slot) {
        if (i === null) return memoryCell(slot, '—', '空槽', 'empty');
        var marker = queue ? [slot === frame.head ? '队头' : '', slot === frame.tail ? '队尾' : ''].filter(Boolean).join(' / ') :
          (slot === 0 ? '栈底 ' : '') + (slot === candidates.length - 1 ? '栈顶' : '');
        return memoryCell(slot, queue ? i + ' / ' + values[i] : i, queue ? marker : '值 ' + values[i] + ' ' + marker,
          i === frame.candidate ? 'moving' : i === current ? 'active' : '');
      }).join('');
      answerTitle.textContent = queue ? '答案数组（按窗口起点存最值）' : '答案数组（最近的合格下标，−1 表示无答案）';
      answer.innerHTML = frame.answer.map(function (i, slot) {
        var state = queue ? current >= k - 1 && slot === current - k + 1 : slot === current;
        return memoryCell(slot, i === null ? '—' : queue ? values[i] : i,
          i === null ? '待求' : i < 0 ? '无答案' : queue ? '下标 ' + i : '值 ' + values[i], state ? 'found' : '');
      }).join('');
      log.textContent = frame.message;
    }

    function applySequence() {
      var parsed = helpers.validator.parseNumberArray(sequenceInput.value, { maxLen: capacity, minVal: -999, maxVal: 999 });
      var windowSize = queue ? windowInput.valueAsNumber : 0;
      var message = parsed.ok ? '' : parsed.message;
      if (!message && queue && (!Number.isInteger(windowSize) || windowSize < 1 || windowSize > parsed.data.length)) {
        message = '窗口 k 必须是 1 至 ' + parsed.data.length + ' 之间的整数。';
      }
      error.textContent = message;
      error.classList.toggle('hidden', !message);
      if (message) return;
      values = parsed.data;
      k = windowSize;
      tape = queue ? queueTape(values, k, goal.value === 'max') : stackTape(values, increasing, goal.value === 'left');
      player.loadTape(tape);
    }

    function applyPreset() {
      var preset = sequencePresets[Number(presetInput.value)];
      sequenceInput.value = preset.values.join(', ');
      if (queue) windowInput.value = preset.k;
      applySequence();
    }

    form.onsubmit = function (event) { event.preventDefault(); applySequence(); };
    presetInput.onchange = applyPreset;
    goal.onchange = applySequence;
    next.onclick = function () {
      var index = cursor + 1;
      while (index < tape.frames.length && !tape.frames[index].done) index++;
      if (index < tape.frames.length) player.seekTo(index);
    };
    applyPreset();
    return {
      destroy: function () {
        player.destroy();
        sequence.destroy();
        form.onsubmit = presetInput.onchange = goal.onchange = next.onclick = null;
        host.replaceChildren();
      }
    };
  }

  CSLab.registerVisualizer('monotonic-stack', function (host, helpers) {
    return mountMonotonic(host, helpers, false);
  });
  CSLab.registerVisualizer('monotonic-queue', function (host, helpers) {
    return mountMonotonic(host, helpers, true);
  });
})(window);

(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  [
    {
      ...CSLab.getTopicIndexEntry('array'),
      id: 'array',
      code: 'T01',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-linear',
      memoryModel: '底层是一块连续内存（地址按元素字节大小等步长递增，如 0x1000, 0x1004, 0x1008...）。维护两个核心整数：当前长度 size 与已分配容量 capacity。因为地址连续，任意第 i 个元素的位置都能用公式 base + i * sizeof(T) 一步算出来；当 size == capacity 再追加元素时，通常会申请 2 倍（或 1.5 倍）的新连续内存，把旧数据全部复制过去并释放旧块。',
      complexity: {
        access: { text: 'O(1)', level: 'good' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: '尾 O(1)* / 中 O(n)', level: 'warn' },
        delete: { text: '尾 O(1) / 中 O(n)', level: 'warn' },
        space: { text: 'O(n)', level: 'ok' },
        note: '* 末尾插入偶发扩容搬迁为 O(n)，但均摊到每次操作仍为 O(1)；在头部或中间增删需要搬移后续元素。'
      },
      cpp: {
        header: '#include <vector>',
        container: 'std::vector<T>',
        apis: [
          ['vec.push_back(x)', '在末尾追加元素（容量不足自动扩容）', '均摊 O(1)'],
          ['vec.pop_back()', '删除末尾元素（不立即缩容）', 'O(1)'],
          ['vec[i] / vec.at(i)', '按下标访问元素（at 带越界检查）', 'O(1)'],
          ['vec.insert(it, x)', '在迭代器位置前插入元素', 'O(n)'],
          ['vec.erase(it)', '删除迭代器指向的元素', 'O(n)'],
          ['vec.reserve(cap)', '预先申请至少 cap 的容量避免频繁扩容', 'O(n)']
        ],
        builtinCode:
`#include <cassert>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> nums = {10, 20, 30};
    nums.reserve(8); // 预留容量，减少后续扩容拷贝

    nums.push_back(40);               // 尾插 -> [10, 20, 30, 40]
    nums.insert(nums.begin() + 1, 15); // 下标1插入 -> [10, 15, 20, 30, 40]
    nums.erase(nums.begin() + 2);      // 删除下标2 -> [10, 15, 30, 40]

    std::cout << "下标2元素: " << nums.at(2) << "\\n";
    std::cout << "size=" << nums.size() << ", capacity=" << nums.capacity() << "\\n";
    assert((nums == std::vector<int>{10, 15, 30, 40}));
    return 0;
}`,
        tips: [
          '已知大概要存多少元素时，提前调用 vec.reserve(n) 可以直接避免多次扩容搬迁。',
          '发生扩容后，旧的迭代器、指针和引用会全部失效（因为底层内存搬家了），切勿继续使用旧迭代器。',
          'nums[i] 不做越界检查（速度快但越界危险），调试阶段或不确定下标时优先用 nums.at(i)。'
        ],
        customCode:
`#include <cassert>
#include <iostream>
#include <stdexcept>

class DynamicArray {
    int* data_;
    int size_;
    int cap_;

    void resize(int newCap) {
        int* next = new int[newCap];
        for (int i = 0; i < size_; ++i) next[i] = data_[i];
        delete[] data_;
        data_ = next;
        cap_ = newCap;
    }

public:
    explicit DynamicArray(int initCap = 4)
        : data_(new int[initCap]), size_(0), cap_(initCap) {}

    ~DynamicArray() { delete[] data_; }

    void pushBack(int val) {
        if (size_ == cap_) resize(cap_ * 2); // 满容则2倍扩容
        data_[size_++] = val;
    }

    void insertAt(int idx, int val) {
        if (idx < 0 || idx > size_) throw std::out_of_range("index out of range");
        if (size_ == cap_) resize(cap_ * 2);
        for (int i = size_; i > idx; --i) data_[i] = data_[i - 1]; // 整体后移
        data_[idx] = val;
        ++size_;
    }

    int get(int idx) const {
        if (idx < 0 || idx >= size_) throw std::out_of_range("index out of range");
        return data_[idx];
    }

    int size() const { return size_; }
};

int main() {
    DynamicArray nums(2);
    nums.pushBack(10);
    nums.pushBack(30);
    nums.insertAt(1, 20);  // 插入时触发扩容

    assert(nums.size() == 3);
    assert(nums.get(0) == 10 && nums.get(1) == 20 && nums.get(2) == 30);
    return 0;
}`
      },
      python: {
        header: '内置类型（无需 import）',
        container: 'list',
        apis: [
          ['arr.append(x)', '在列表末尾追加元素', '均摊 O(1)'],
          ['arr.pop()', '弹出并返回末尾元素', 'O(1)'],
          ['arr[i]', '按正/负下标访问元素（如 arr[-1]）', 'O(1)'],
          ['arr.insert(i, x)', '在下标 i 处插入元素（后续元素右移）', 'O(n)'],
          ['arr.pop(i)', '删除下标 i 元素（若 i=0 也是 O(n)！）', 'O(n)'],
          ['x in arr', '线性扫描判断元素是否存在', 'O(n)']
        ],
        builtinCode:
`# Python 内置 list 本质上就是动态数组（底层存对象指针数组）
nums = [10, 20, 30]

nums.append(40)      # 尾插 -> [10, 20, 30, 40]
nums.insert(1, 15)   # 下标1插入 -> [10, 15, 20, 30, 40]
removed = nums.pop(2) # 删除下标2元素 20 -> [10, 15, 30, 40]

print(f"下标2元素: {nums[2]}, 倒数第一: {nums[-1]}")
print(f"当前长度: {len(nums)}, 已删除: {removed}")

assert removed == 20
assert nums == [10, 15, 30, 40]`,
        tips: [
          'Python 的 list 底层在 CPython 中是连续的 PyObject* 指针数组，因此可以混合存放不同类型，依然保持 O(1) 下标访问。',
          '千万别把 list 当队列频繁执行 list.pop(0) 或 list.insert(0, x)，头部操作会触发全体元素搬移，数据量大时极慢，请改用 collections.deque。',
          '需要存海量纯数值并做向量化计算时，使用标准库 array.array 或第三方 NumPy ndarray 内存占用更低。'
        ],
        customCode:
`class DynamicArray:
    def __init__(self, init_cap: int = 4) -> None:
        self._cap = max(1, init_cap)
        self._size = 0
        self._data = [None] * self._cap

    def _resize(self, new_cap: int) -> None:
        new_buf = [None] * new_cap
        for i in range(self._size):
            new_buf[i] = self._data[i]
        self._data = new_buf
        self._cap = new_cap

    def append(self, val: int) -> None:
        if self._size == self._cap:
            self._resize(self._cap * 2)  # 容量满时翻倍扩容
        self._data[self._size] = val
        self._size += 1

    def insert(self, idx: int, val: int) -> None:
        if idx < 0 or idx > self._size:
            raise IndexError("下标越界")
        if self._size == self._cap:
            self._resize(self._cap * 2)
        for i in range(self._size, idx, -1):
            self._data[i] = self._data[i - 1]
        self._data[idx] = val
        self._size += 1

    def __getitem__(self, idx: int) -> int:
        if idx < 0 or idx >= self._size:
            raise IndexError("下标越界")
        return self._data[idx]

if __name__ == "__main__":
    nums = DynamicArray(2)
    nums.append(10)
    nums.append(30)
    nums.insert(1, 20)  # 插入时触发扩容

    assert [nums[i] for i in range(3)] == [10, 20, 30]`
      },
      scenarios: [
        { title: '图像像素矩阵与音频帧缓冲', tag: '多媒体', why: '连续内存布局让 CPU 缓存预取命中率极高，逐像素/采样点遍历速度最快。', example: 'OpenCV 图像帧缓冲、Web Audio 音频采样数组。' },
        { title: '动态列表与分页结果缓存', tag: '业务开发', why: '大多数业务数据主要在尾部追加并按索引渲染，随机读取 O(1)。', example: '商品列表缓存、聊天消息本地列表存储。' },
        { title: '构建其它高级结构的基础底座', tag: '底层基石', why: '连续数组适合按下标维护环形缓冲区和二叉堆，也适合实现顺序栈。', example: 'C++ std::stack 默认用 std::deque；也可显式选择 std::vector。二叉堆常用数组。' },
        { title: '二分查找与排序算法载体', tag: '算法竞赛', why: '二分查找要求 O(1) 跳跃到中点 mid，链表无法做到 O(1) 随机访问。', example: 'C++ std::sort 需要随机访问迭代器，例如 vector 或 deque。Python sorted() 接收可迭代对象，返回新的列表。' }
      ],
      keyTakeaway: '连续内存换来 O(1) 下标秒查和超高缓存性能，代价是中间增删要“集体挪窝”。',
      pitfalls: [
        '在循环遍历数组的同时执行删除/插入操作，容易导致下标错位跳过元素或越界崩溃。',
        '以为动态数组每次 append 都要重新分配内存——实际上按倍数扩容把单次搬迁成本均摊成了 O(1)。'
      ]
    },

    {
      ...CSLab.getTopicIndexEntry('singly-linked-list'),
      id: 'singly-linked-list',
      code: 'T02',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-linear',
      memoryModel: '节点在堆内存中分散存储（如 0x20A -> 0x0F4 -> 0x4C0），彼此地址不连续。每个节点至少包含两部分：[数据域 val | 后继指针 next]。整条链只需要记住头指针 head（末尾节点的 next 指向 nullptr / None）。由于不需要连续大块内存，插入或删除节点只需改写相邻节点的 next 指向。',
      complexity: {
        access: { text: 'O(n)', level: 'bad' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: '已知前驱 O(1) / 寻位 O(n)', level: 'good' },
        delete: { text: '已知前驱 O(1) / 寻位 O(n)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: '每个节点额外消耗一个指针内存（64位系统为 8 字节），且缓存局部性低于数组。'
      },
      cpp: {
        header: '#include <forward_list>',
        container: 'std::forward_list<T>',
        apis: [
          ['fl.push_front(x)', '在链表头部插入元素', 'O(1)'],
          ['fl.pop_front()', '删除链表头部元素', 'O(1)'],
          ['fl.insert_after(it, x)', '在指定迭代器节点之后插入', 'O(1)'],
          ['fl.erase_after(it)', '删除指定迭代器节点的下一个节点', 'O(1)'],
          ['fl.empty()', '判断链表是否为空', 'O(1)']
        ],
        builtinCode:
`#include <cassert>
#include <forward_list>
#include <iostream>

int main() {
    std::forward_list<int> fl = {20, 30, 40};
    fl.push_front(10);                  // 头插 -> [10, 20, 30, 40]
    fl.insert_after(fl.begin(), 15);    // 在10之后插入15 -> [10, 15, 20, 30, 40]
    fl.erase_after(fl.begin());         // 删除10之后的15 -> [10, 20, 30, 40]

    for (int x : fl) std::cout << x << " -> ";
    std::cout << "NULL\\n";
    assert((fl == std::forward_list<int>{10, 20, 30, 40}));
    return 0;
}`,
        tips: [
          'std::forward_list 为了极致省内存，甚至刻意不提供 size() 成员函数，也不支持 push_back()。',
          '所有修改操作都是 *_after（在某节点之后操作），因为单链表节点无法 O(1) 回头找前驱节点。'
        ],
        customCode:
`#include <cassert>
#include <iostream>

struct ListNode {
    int val;
    ListNode* next;
    ListNode(int v, ListNode* n = nullptr) : val(v), next(n) {}
};

class SinglyLinkedList {
    ListNode* head_ = nullptr;

public:
    ~SinglyLinkedList() {
        while (head_) {
            ListNode* tmp = head_;
            head_ = head_->next;
            delete tmp;
        }
    }

    void pushFront(int val) {
        head_ = new ListNode(val, head_);
    }

    void pushBack(int val) {
        ListNode dummy(0, head_); // 哨兵节点统一处理空链表
        ListNode* cur = &dummy;
        while (cur->next) cur = cur->next;
        cur->next = new ListNode(val);
        head_ = dummy.next;
    }

    bool removeVal(int val) {
        ListNode dummy(0, head_);
        ListNode* prev = &dummy;
        while (prev->next && prev->next->val != val) prev = prev->next;
        if (!prev->next) return false;
        ListNode* victim = prev->next;
        prev->next = victim->next;
        delete victim;
        head_ = dummy.next;
        return true;
    }
};

int main() {
    SinglyLinkedList list;
    list.pushFront(20);
    list.pushFront(10);
    list.pushBack(30);

    const bool removedHead = list.removeVal(10);
    const bool removedTail = list.removeVal(30);
    const bool foundAgain = list.removeVal(30);
    assert(removedHead && removedTail);
    assert(!foundAgain);
    return 0;
}`
      },
      python: {
        header: '无独立内置单链表（通常手写 Node 类）',
        container: '自定义 Node + head',
        apis: [
          ['push_front(x)', '创建新节点并令新节点 next 指向旧 head', 'O(1)'],
          ['pop_front()', 'head 移动至 head.next', 'O(1)'],
          ['insert_after(node, x)', 'new.next = node.next; node.next = new', 'O(1)'],
          ['search(x)', '从 head 沿 next 指针逐一比对', 'O(n)']
        ],
        builtinCode:
`# Python 标准库没有单独的单链表容器，算法与工程中通常直接定义节点类
class Node:
    def __init__(self, val: int, next_node=None):
        self.val = val
        self.next = next_node

head = Node(10, Node(20, Node(30)))
# 头插 5
head = Node(5, head)

# 遍历输出
cur = head
path = []
while cur:
    path.append(str(cur.val))
    cur = cur.next
print(" -> ".join(path) + " -> None")

assert path == ["5", "10", "20", "30"]`,
        tips: [
          '刷题或手写链表增删时，强烈建议使用虚拟头节点 dummy = Node(0, head)，避免单独写“头节点特殊分支”。',
          '修改指针顺序极重要：插入节点时必须先把 new_node.next 接好，再改 prev.next，否则链表后半段直接丢失。'
        ],
        customCode:
`class ListNode:
    def __init__(self, val: int, next_node=None) -> None:
        self.val = val
        self.next = next_node

class SinglyLinkedList:
    def __init__(self) -> None:
        self.head = None

    def push_front(self, val: int) -> None:
        self.head = ListNode(val, self.head)

    def push_back(self, val: int) -> None:
        dummy = ListNode(0, self.head)
        cur = dummy
        while cur.next:
            cur = cur.next
        cur.next = ListNode(val)
        self.head = dummy.next

    def delete_value(self, target: int) -> bool:
        dummy = ListNode(0, self.head)
        prev = dummy
        while prev.next and prev.next.val != target:
            prev = prev.next
        if not prev.next:
            return False
        prev.next = prev.next.next
        self.head = dummy.next
        return True

if __name__ == "__main__":
    nodes = SinglyLinkedList()
    nodes.push_front(20)
    nodes.push_front(10)
    nodes.push_back(30)
    removed = nodes.delete_value(20)
    missing = nodes.delete_value(99)

    assert removed and not missing
    assert nodes.head.val == 10 and nodes.head.next.val == 30
    assert nodes.head.next.next is None`
      },
      scenarios: [
        { title: '哈希表拉链法冲突桶', tag: '底层结构', why: '每个桶内冲突元素数量动态变化且多在头部插入，单链表轻量省内存。', example: 'Java HashMap（短链阶段）、C++ unordered_map 底层桶链。' },
        { title: '邻接表存图（链式前向星）', tag: '图论', why: '只需顺着节点遍历所有邻接边，无需随机访问下标。', example: '社交关注列表、稀疏图存储。' },
        { title: '操作系统内存空闲块链表', tag: '系统内核', why: '把碎片化的空闲内存页直接串在一起管理，无需额外连续空间。', example: '内存池 Free List、内核调度队列。' },
        { title: '轻量级函数式不可变序列', tag: '编程语言', why: '新版本只需新增头部节点指向旧链头部，实现结构共享。', example: 'Lisp / Haskell 不可变列表、撤销历史共享尾链。' }
      ],
      keyTakeaway: '内存不用挨着住，一根 next 绳子串起来；找人要从头走，但改绳结只需 O(1)。',
      pitfalls: [
        '插入新节点时先写 prev.next = newNode 再写 newNode.next = ...，导致原后续节点永久丢失。',
        '忘记判空访问 cur->next->val，触发空指针解引用崩溃（NullPointer / Segfault）。'
      ]
    },

    {
      ...CSLab.getTopicIndexEntry('doubly-linked-list'),
      id: 'doubly-linked-list',
      code: 'T03',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-linear',
      memoryModel: '每个节点结构为 [prev | val | next]，同时容器维护 head 和 tail 两个边界指针。相比单链表，每节点多占一个指针空间（64 位下多 8 字节），但换来了两个质变能力：1) 能从尾部反向遍历；2) 只要手握某节点的指针（比如哈希表里存着它），不需要再从头找它的前驱就能直接把该节点摘除。',
      complexity: {
        access: { text: 'O(n)', level: 'bad' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: '已知节点 O(1)', level: 'good' },
        delete: { text: '已知节点 O(1)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: '配合哈希表记录节点地址，可组成经典的 O(1) LRU 缓存结构。'
      },
      cpp: {
        header: '#include <list>',
        container: 'std::list<T>',
        apis: [
          ['lst.push_front(x) / push_back(x)', '头插 / 尾插', 'O(1)'],
          ['lst.pop_front() / pop_back()', '头删 / 尾删', 'O(1)'],
          ['lst.insert(it, x)', '在迭代器 it 前插入元素', 'O(1)'],
          ['lst.erase(it)', '直接删除迭代器指向的节点（核心优势）', 'O(1)'],
          ['lst.splice(pos, other, it)', 'O(1) 将另一个链表的节点直接剪切过来', 'O(1)']
        ],
        builtinCode:
`#include <cassert>
#include <iterator>
#include <iostream>
#include <list>

int main() {
    std::list<int> lst = {10, 20, 30};
    lst.push_front(5);              // [5, 10, 20, 30]
    lst.push_back(40);              // [5, 10, 20, 30, 40]

    auto it = std::next(lst.begin(), 2); // 指向 20
    lst.erase(it);                  // O(1) 原地摘除 20 -> [5, 10, 30, 40]

    for (auto rit = lst.rbegin(); rit != lst.rend(); ++rit) {
        std::cout << *rit << " ";   // 反向遍历: 40 30 10 5
    }
    assert((lst == std::list<int>{5, 10, 30, 40}));
    return 0;
}`,
        tips: [
          'std::list 插入和删除其他节点时，未删节点的迭代器永远不会失效（与 std::vector 截然不同）。',
          'std::list::splice 可以零拷贝把节点从一个位置“瞬移”到链表头部，是手写 C++ LRU 缓存的神器。'
        ],
        customCode:
`#include <cassert>
struct DNode {
    int val;
    DNode* prev;
    DNode* next;
    DNode(int v = 0) : val(v), prev(nullptr), next(nullptr) {}
};

class DoublyLinkedList {
    DNode* head; // 虚拟头哨兵
    DNode* tail; // 虚拟尾哨兵

public:
    DoublyLinkedList() {
        head = new DNode();
        tail = new DNode();
        head->next = tail;
        tail->prev = head;
    }

    ~DoublyLinkedList() {
        DNode* cur = head;
        while (cur) {
            DNode* nxt = cur->next;
            delete cur;
            cur = nxt;
        }
    }

    void pushFront(int val) { insertAfter(head, val); }
    void pushBack(int val)  { insertAfter(tail->prev, val); }

    void insertAfter(DNode* node, int val) {
        DNode* cur = new DNode(val);
        cur->prev = node;
        cur->next = node->next;
        node->next->prev = cur;
        node->next = cur;
    }

    void removeNode(DNode* node) {
        if (node == head || node == tail) return;
        node->prev->next = node->next;
        node->next->prev = node->prev;
        delete node;
    }
};

int main() {
    DoublyLinkedList list;
    list.pushFront(10);
    list.pushBack(30);

    // 直接观察 insertAfter 与 removeNode 如何维护一对已知相邻节点。
    DNode left(10), right(30);
    left.next = &right;
    right.prev = &left;
    list.insertAfter(&left, 20);
    DNode* middle = left.next;
    assert(middle->val == 20 && middle->prev == &left && right.prev == middle);

    list.removeNode(middle);
    assert(left.next == &right && right.prev == &left);
    return 0;
}`
      },
      python: {
        header: 'collections.deque（块状双链表）/ OrderedDict',
        container: 'collections.OrderedDict / 自定义 DNode',
        apis: [
          ['od.move_to_end(k, last=False)', '把已存在的键 O(1) 移至表头/表尾', 'O(1)'],
          ['od.popitem(last=True)', 'O(1) 弹出首或尾元素', 'O(1)'],
          ['deque.append / appendleft', '双端 O(1) 插入', 'O(1)'],
          ['remove_node(node)', '自定义双向链表：已知节点 O(1) 摘除', 'O(1)']
        ],
        builtinCode:
`from collections import OrderedDict

# Python 标准库 OrderedDict 底层就是“哈希表 + 双向链表”
cache = OrderedDict()
cache["a"] = 1
cache["b"] = 2
cache["c"] = 3

# 访问 "a" 后将其 O(1) 移动到链表末尾（代表最近使用）
cache.move_to_end("a")
# 淘汰最久未使用的头部元素 ("b", 2)
oldest = cache.popitem(last=False)
print("淘汰:", oldest, "剩余顺序:", list(cache.keys()))

assert oldest == ("b", 2)
assert list(cache) == ["c", "a"]`,
        tips: [
          '如果需要双向链表来做双端队列，直接用 collections.deque 即可；如果需要 O(1) 把中间元素挪到两端（如 LRU 缓存），Python 标准库可直接用 OrderedDict。',
          '手写双向链表时，放两个哨兵节点 head 和 tail（dummy），可以省掉 90% 的空指针边界判断。'
        ],
        customCode:
`class DNode:
    def __init__(self, val: int = 0) -> None:
        self.val = val
        self.prev = None
        self.next = None

class DoublyLinkedList:
    def __init__(self) -> None:
        self.head = DNode()  # 虚拟头哨兵
        self.tail = DNode()  # 虚拟尾哨兵
        self.head.next = self.tail
        self.tail.prev = self.head

    def push_front(self, val: int) -> DNode:
        return self._insert_between(self.head, self.head.next, val)

    def push_back(self, val: int) -> DNode:
        return self._insert_between(self.tail.prev, self.tail, val)

    def _insert_between(self, left: DNode, right: DNode, val: int) -> DNode:
        node = DNode(val)
        node.prev = left
        node.next = right
        left.next = node
        right.prev = node
        return node

    def remove_node(self, node: DNode) -> None:
        if node is self.head or node is self.tail:
            return
        node.prev.next = node.next
        node.next.prev = node.prev

if __name__ == "__main__":
    nodes = DoublyLinkedList()
    left = nodes.push_front(10)
    right = nodes.push_back(30)
    assert left.next is right and right.prev is left

    nodes.remove_node(left)
    assert nodes.head.next is right and right.prev is nodes.head
    assert right.next is nodes.tail and nodes.tail.prev is right`
      },
      scenarios: [
        { title: 'LRU 最近最少使用缓存淘汰', tag: '高频面试', why: '哈希表定位节点 + 双向链表 O(1) 摘除并挪到表头，淘汰尾节点也是 O(1)。', example: 'Redis LRU 缓存、Python @lru_cache、浏览器页面缓存。' },
        { title: '浏览器前进 / 后退历史栈', tag: '桌面/Web', why: '当前页面节点既有上一页指针也有下一页指针，往返切换自然顺滑。', example: 'Chrome / Edge 标签页历史记录导航。' },
        { title: '文本编辑器行缓冲与播放列表', tag: '交互应用', why: '歌曲循环播放（上一曲/下一曲）或大文档中间插入新行无需整体移动内存。', example: '音乐播放器“上一首/下一首”、多级撤回链表。' },
        { title: '红黑树/跳跃表等复合结构辅助链', tag: '数据库', why: '在节点间维护有序双向指针方便双向范围扫描。', example: 'B+ 树叶子层双向链表、Java LinkedHashMap。' }
      ],
      keyTakeaway: '手里拿着谁的地址就能直接请谁离队（O(1) 删除），代价是每个节点多带一根 prev 指针。',
      pitfalls: [
        '修改双向连接时一共要改 4 个指针引用，漏改任何一个（比如忘了更新 right.prev）都会让正向和反向遍历结果不一致。',
        '不要在需要随机按索引取数、高频顺序遍历的场景滥用 std::list，它每步跳转都会触发 CPU Cache Miss，往往比 vector 慢很多倍。'
      ]
    },

    {
      ...CSLab.getTopicIndexEntry('stack'),
      id: 'stack',
      code: 'T04',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-linear',
      memoryModel: '栈是一种逻辑受限容器（适配器），底层通常使用动态数组（顺序栈）或链表（链栈）存储。顺序栈只需维护一个栈顶索引 top（初始为 -1 或指向下一空位）：入栈时写入栈顶并递增 top；出栈时递减 top。固定数组未满时入栈 O(1)；动态数组尾部入栈均摊 O(1)，扩容时要搬移已有元素。出栈和查看栈顶只操作末端。',
      complexity: {
        access: { text: '仅栈顶 O(1)', level: 'ok' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: 'O(1)', level: 'good' },
        delete: { text: 'O(1)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: '不提供按中间下标访问的接口（实现所用的容器可能支持下标访问，但栈的操作接口不暴露它）。'
      },
      cpp: {
        header: '#include <stack>',
        container: 'std::stack<T>',
        apis: [
          ['st.push(x)', '将元素 x 压入栈顶', 'O(1)'],
          ['st.pop()', '弹出栈顶元素（注意：无返回值！）', 'O(1)'],
          ['st.top()', '查看但不弹出栈顶元素', 'O(1)'],
          ['st.empty()', '判断栈是否为空', 'O(1)'],
          ['st.size()', '返回栈内元素个数', 'O(1)']
        ],
        builtinCode:
`#include <cassert>
#include <iostream>
#include <stack>
#include <string>

bool isValidParentheses(const std::string& s) {
    std::stack<char> st;
    for (char ch : s) {
        if (ch == '(' || ch == '[' || ch == '{') {
            st.push(ch);
        } else {
            if (st.empty()) return false;
            char top = st.top();
            st.pop(); // C++ 的 pop() 不返回元素，需先 top() 再 pop()
            if ((ch == ')' && top != '(') ||
                (ch == ']' && top != '[') ||
                (ch == '}' && top != '{')) return false;
        }
    }
    return st.empty();
}

int main() {
    std::cout << std::boolalpha << isValidParentheses("({[]})") << "\\n";
    assert(isValidParentheses("({[]})"));
    assert(!isValidParentheses("([)]"));
    return 0;
}`,
        tips: [
          '极易踩坑：C++ 的 st.pop() 返回值是 void！要取出栈顶必须先调用 st.top() 读取，再调用 st.pop() 移除。',
          '对空栈调用 st.top() 或 st.pop() 会导致未定义行为（直接崩溃），务必先检查 !st.empty()。',
          '如果偶尔需要遍历栈中所有历史元素，直接用 std::vector 当栈（push_back/pop_back/back）比 std::stack 更灵活。'
        ],
        customCode:
`#include <cassert>
#include <stdexcept>
#include <vector>

class ArrayStack {
    std::vector<int> data_;

public:
    void push(int val) {
        data_.push_back(val);
    }

    int pop() {
        if (data_.empty()) throw std::runtime_error("Stack Underflow");
        int topVal = data_.back();
        data_.pop_back();
        return topVal;
    }

    int peek() const {
        if (data_.empty()) throw std::runtime_error("Stack is empty");
        return data_.back();
    }

    bool empty() const { return data_.empty(); }
};

int main() {
    ArrayStack stack;
    stack.push(10);
    stack.push(20);
    assert(stack.peek() == 20);

    const int first = stack.pop();
    const int second = stack.pop();
    assert(first == 20 && second == 10);
    assert(stack.empty());
    return 0;
}`
      },
      python: {
        header: '内置 list / collections.deque',
        container: 'list（append + pop）',
        apis: [
          ['st.append(x)', '压入栈顶（列表尾部）', '均摊 O(1)'],
          ['st.pop()', '弹出并返回栈顶元素', 'O(1)'],
          ['st[-1]', '查看当前栈顶元素（peek）', 'O(1)'],
          ['len(st) == 0 / not st', '判断是否为空栈', 'O(1)']
        ],
        builtinCode:
`def is_valid_brackets(s: str) -> bool:
    pair = {")": "(", "]": "[", "}": "{"}
    stack = []  # Python 直接用 list 尾部充当栈顶
    for ch in s:
        if ch in "([{":
            stack.append(ch)
        elif ch in pair:
            if not stack or stack.pop() != pair[ch]:
                return False
    return len(stack) == 0

print("({[]}) 是否有效:", is_valid_brackets("({[]})"))
print("([)] 是否有效:", is_valid_brackets("([)]"))

assert is_valid_brackets("({[]})")
assert not is_valid_brackets("([)]")`,
        tips: [
          'Python 没有独立的标准库栈类（queue.LifoQueue 是给多线程加锁用的，单线程慢很多），平时直接用 list 的 append() 和 pop() 即可。',
          '切记不要在 list 的头部（下标 0）执行 insert(0) 和 pop(0) 来模拟栈，那会退化成 O(n)。'
        ],
        customCode:
`class ArrayStack:
    def __init__(self) -> None:
        self._items = []

    def push(self, val: int) -> None:
        self._items.append(val)

    def pop(self) -> int:
        if not self._items:
            raise IndexError("空栈无法弹出")
        return self._items.pop()

    def peek(self) -> int:
        if not self._items:
            raise IndexError("空栈无栈顶")
        return self._items[-1]

    def is_empty(self) -> bool:
        return len(self._items) == 0

if __name__ == "__main__":
    stack = ArrayStack()
    stack.push(10)
    stack.push(20)
    assert stack.peek() == 20

    first = stack.pop()
    second = stack.pop()
    assert (first, second) == (20, 10)
    assert stack.is_empty()`
      },
      scenarios: [
        { title: '程序函数调用栈（Call Stack）', tag: '操作系统', why: '后被调用的子函数必须先返回，才能恢复外层函数的局部变量和返回地址。', example: '递归函数执行栈、报错时打印的 Stack Trace 调用栈。' },
        { title: '编辑器撤销（Undo）功能', tag: '交互应用', why: '用户按 Ctrl+Z 总是要撤回最近一次刚做出的修改操作。', example: 'Word / VS Code / Photoshop 历史操作记录栈。' },
        { title: '括号匹配与表达式求值', tag: '编译原理', why: '内层括号先闭合、逆波兰表达式（后缀表达式）天然按栈顺序求值。', example: '代码编辑器语法高亮校验、计算器解析 (3 + 4) * 5。' },
        { title: '深度优先搜索（DFS）与回溯', tag: '核心算法', why: '沿着一条路走到底，走不通就原路退回上一个岔路口。', example: '迷宫寻路、二叉树非递归遍历。' }
      ],
      keyTakeaway: '像一摞盘子或羽毛球筒：最后放进去的，永远第一个拿出来（LIFO）。',
      pitfalls: [
        '递归太深（如超过几万层）会把系统的函数调用栈撑爆，报 StackOverflow / RecursionError，此时需改成显式手动栈循环。',
        '在 C++ 中忘记 pop() 不返回元素，写错成 int x = st.pop() 导致编译不过。'
      ]
    },

    {
      ...CSLab.getTopicIndexEntry('queue'),
      id: 'queue',
      code: 'T05',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-linear',
      memoryModel: '这里用固定大小的连续数组，front 是队头下标，rear 是下次写入下标。出队后 front 加 1，入队后 rear 加 1，元素不搬家。如果 rear 到达数组末尾，即使左边有空位也无法入队。这是该实现的假溢出，不是 FIFO 的限制。',
      lesson: {
        concept: '队列是线性逻辑结构，约定从队尾入队、从队头出队，先入先出（FIFO）。查看队头不删除元素。FIFO 规定出队顺序，不规定元素必须连续存放。',
        implementations: [
          { name: '顺序数组（下标只向前）', cost: 'O(1) / O(1)', tradeoff: '固定容量，出队不搬移；rear 到数组末尾后无法复用左侧空槽。适合观察假溢出。' },
          { name: '循环数组（固定容量）', cost: 'O(1) / O(1)', tradeoff: '预分配数组，取模复用空槽；达到真实容量仍须拒绝或等待，不能悄悄丢弃任务。' },
          { name: '单链表（保留头尾）', cost: 'O(1) / O(1) 指针操作', tradeoff: '按需增加节点，没有固定数组槽位；每个节点要另存 next，通常还需要分配内存。' }
        ],
        exercise: {
          title: '例题：用 3 个槽位处理打印任务',
          prompt: '任务 A、B、C 依次入队，A 打完后 D 到达。要求按到达顺序处理剩下的任务，不丢任务。哪种实现能接收 D？例题单独用容量 3，下面实验的预设容量可能不同。',
          steps: [
            '与实现无关的逻辑状态：出队前是 [A, B, C]，A 出队后是 [B, C]。若 D 入队成功，处理顺序必须是 B、C、D。',
            '顺序数组：槽位从 [A, B, C] 变成 [空, B, C]，front = 1、rear = 3。rear 停在数组外，D 入队失败，虽然下标 0 空着。',
            '循环数组：填满时 rear 已绕回下标 0。A 出队后写入 D，槽位变为 [D, B, C]，front = 1、rear = 1、size = 3。物理顺序和逻辑顺序不同。',
            '链式队列：把头节点从 A 移到 B，再把 D 节点接到 C 后面，尾指针改为 D。无需搬移 B、C，也不需要空数组槽位。'
          ]
        },
        checks: [
          { question: '1. 数组内容是 [D, B, C]、front = 1 时，下一项是谁？', answer: 'B。front 指向下标 1。物理上排在第 0 格的 D 是最后入队的，所以最后取出。' },
          { question: '2. 循环数组中 front == rear 一定为空吗？', answer: '不一定。用计数法时，size == 0 是空，size == capacity 是满；两种情况都可能头尾下标相等。' },
          { question: '3. 链式队列出队后变空，两个指针该怎么更新？', answer: 'front 和 rear 都应置空。下次入队同时设置头、尾指针；不要把节点接在刚删除的尾节点后。' }
        ]
      },
      complexity: {
        access: { text: '仅队头 O(1)', level: 'ok' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: 'O(1)', level: 'good' },
        delete: { text: 'O(1)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: '复杂度对应这里的头尾下标操作。Python 的 list.pop(0) 会移动剩余元素，通常用 collections.deque.popleft()。'
      },
      cpp: {
        header: '#include <queue>',
        container: 'std::queue<T>',
        apis: [
          ['q.push(x)', '在队尾入队', 'O(1)'],
          ['q.pop()', '弹出队头元素（无返回值！）', 'O(1)'],
          ['q.front()', '查看队头元素', 'O(1)'],
          ['q.back()', '查看队尾元素', 'O(1)'],
          ['q.empty()', '判断队列是否为空', 'O(1)']
        ],
        builtinCode:
`#include <cassert>
#include <iostream>
#include <queue>
#include <string>

int main() {
    std::queue<std::string> q;
    q.push("任务A");
    q.push("任务B");
    q.push("任务C");

    assert(q.size() == 3 && q.front() == "任务A" && q.back() == "任务C");

    while (!q.empty()) {
        std::cout << "正在处理: " << q.front() << "\\n";
        q.pop(); // 记得先 front() 再 pop()
    }
    assert(q.empty());
    return 0;
}`,
        tips: [
          '和 std::stack 一样，std::queue 的 pop() 返回 void，需要用 q.front() 读取后再 q.pop()。',
          'std::queue 底层默认基于 std::deque 实现，不会出现定长顺序数组的“假溢出”问题。'
        ],
        customCode:
`#include <cassert>
#include <stdexcept>
#include <vector>

class LinearArrayQueue {
    std::vector<int> buf_;
    int capacity_;
    int front_ = 0; // 队头下标
    int rear_ = 0;  // 下次写入的下标

public:
    explicit LinearArrayQueue(int capacity) : capacity_(capacity) {
        if (capacity <= 0) throw std::invalid_argument("capacity must be positive");
        buf_.resize(capacity);
    }

    void enqueue(int value) {
        if (rear_ == capacity_) throw std::overflow_error("rear reached array end");
        buf_[rear_] = value;
        ++rear_; // 下标只向前走，不绕回
    }

    int dequeue() {
        if (front_ == rear_) throw std::out_of_range("queue is empty");
        const int value = buf_[front_];
        ++front_; // 出队不搬移后面的元素
        return value;
    }
};

int main() {
    LinearArrayQueue q(3);
    q.enqueue(10);
    q.enqueue(20);
    q.enqueue(30);
    const int first = q.dequeue();
    assert(first == 10);

    // 此时左端空出一个槽位，但 rear_ 仍等于容量。
    bool falseOverflow = false;
    try {
        q.enqueue(40);
    } catch (const std::overflow_error&) {
        falseOverflow = true;
    }
    assert(falseOverflow);

    const int second = q.dequeue();
    const int third = q.dequeue();
    assert(second == 20 && third == 30);
    bool emptyRejected = false;
    try {
        q.dequeue();
    } catch (const std::out_of_range&) {
        emptyRejected = true;
    }
    assert(emptyRejected);
}`
      },
      python: {
        header: 'from collections import deque',
        container: 'collections.deque',
        apis: [
          ['q.append(x)', '从队尾入队', 'O(1)'],
          ['q.popleft()', '从队头出队并返回', 'O(1)'],
          ['q[0]', '查看队头元素', 'O(1)'],
          ['len(q) == 0', '判断队空', 'O(1)']
        ],
        builtinCode:
`from collections import deque

q = deque()
q.append("客户1")
q.append("客户2")
q.append("客户3")

served = []
while q:
    cur = q.popleft()  # 务必用 popleft()，O(1)
    served.append(cur)
    print(f"叫号办理: {cur}，剩余人数: {len(q)}")

assert served == ["客户1", "客户2", "客户3"]`,
        tips: [
          '初学者最常见错误：用普通 list 的 pop(0) 做队列！pop(0) 是 O(n)，10 万条数据能卡死程序，永远使用 collections.deque 的 popleft()。',
          '标准库还有 queue.Queue，但它是带线程锁的并发安全队列，单线程算法题请用 collections.deque。'
        ],
        customCode:
`class NaiveArrayQueue:
    """演示朴素顺序数组队列为何会产生【假溢出】"""
    def __init__(self, cap: int = 6) -> None:
        self.cap = cap
        self.buf = [None] * cap
        self.front = 0
        self.rear = 0

    def enqueue(self, val: int) -> None:
        if self.rear == self.cap:
            raise OverflowError("发生假溢出：rear 已到尾部，即使 front 前面有空位也无法再插入！")
        self.buf[self.rear] = val
        self.rear += 1

    def dequeue(self) -> int:
        if self.front == self.rear:
            raise IndexError("队列为空")
        val = self.buf[self.front]
        self.front += 1
        return val

if __name__ == "__main__":
    queue = NaiveArrayQueue(2)
    queue.enqueue(10)
    queue.enqueue(20)
    first = queue.dequeue()
    assert first == 10

    try:
        queue.enqueue(30)
    except OverflowError:
        pass
    else:
        raise AssertionError("rear 到尾后应发生假溢出")
    second = queue.dequeue()
    assert second == 20`
      },
      scenarios: [
        { title: '广度优先搜索（BFS）', tag: '核心算法', why: '按距离由近及远逐层扩张节点，先发现的节点必须先展开邻居。', example: '无权图最短路径、二叉树层序遍历。' },
        { title: '异步消息队列与任务排队', tag: '后端架构', why: '削峰填谷，把突发请求按到达顺序排队交由后台 Worker 依次消费。', example: '订单异步下单、邮件/短信发送队列、打印机任务池。' },
        { title: '操作系统进程就绪队列', tag: '操作系统', why: '先来先服务（FCFS）及时间片轮转调度的核心排队结构。', example: 'CPU 调度队列、网络数据包接收缓冲。' },
        { title: '限流与滑动请求统计', tag: '高并发', why: '只关心最近 N 秒内的请求时间戳，过期的从队头直接踢掉。', example: 'API 接口滑动窗口限流器（每秒最多 100 次请求）。' }
      ],
      keyTakeaway: 'FIFO 是操作规则。顺序数组只移动下标会假溢出，循环数组可复用槽位，链表可以按需增加节点。',
      pitfalls: [
        'Python 里直接写 q = [] 然后 q.pop(0)，数据上万后性能暴跌。',
        '链式队列当最后一个元素出队时，忘记同时把 rear 指针置空，导致悬空野指针。'
      ],
      submodeDetails: {
        linked: {
          summary: '维护头指针和尾指针，头部出队、尾部入队。链表中各节点不必连续存放。',
          memoryModel: 'front 指向队头节点，rear 指向最后一个节点（不是下一个空位）。非空时给旧尾节点的 next 接上新节点，再更新 rear；出队时让 front 指向下一个节点。',
          complexity: {
            access: { text: '仅队头 O(1)', level: 'ok' },
            search: { text: 'O(n)', level: 'warn' },
            insert: { text: 'O(1)', level: 'good' },
            delete: { text: 'O(1)', level: 'good' },
            space: { text: 'O(n)', level: 'ok' },
            note: '入队、出队操作只改常数个链接，不计内存分配器的耗时。'
          }
        },
        circular: {
          summary: '把固定长度的数组在逻辑上首尾相接成圆环，通过取模运算 (index + 1) % capacity 复用出队后腾出的前端空间，彻底解决假溢出。',
          memoryModel: '底层仍是一段固定大小的连续数组（容量为 cap）。通过取模公式让 front 和 rear 指针走到末尾后自动绕回下标 0。为区分“队空”与“队满”（两种情况如果不处理都会满足 front == rear），工程上最经典有两种做法：1) 预留 1 个空位不存数据，以 (rear + 1) % cap == front 判定队满；2) 额外维护一个整数计数器 size（size == 0 为空，size == cap 为满），所有 cap 个槽位全可利用。',
          complexity: {
            access: { text: '仅队头 O(1)', level: 'ok' },
            search: { text: 'O(n)', level: 'warn' },
            insert: { text: 'O(1)', level: 'good' },
            delete: { text: 'O(1)', level: 'good' },
            space: { text: 'O(k) 固定', level: 'good' },
            note: '零动态内存分配与释放开销，内存空间固定且缓存极友好，是高性能网络/音视频首选。'
          },
          cpp: {
            header: '#include <vector>（定容循环缓冲区）',
            container: 'std::vector<T> + front/rear/size',
            apis: [
              ['enqueue(x)', '写入 buf[rear]，rear = (rear + 1) % cap', 'O(1)'],
              ['dequeue()', '读取 buf[front]，front = (front + 1) % cap', 'O(1)'],
              ['isFull()', 'size == cap（或 (rear + 1) % cap == front）', 'O(1)'],
              ['isEmpty()', 'size == 0', 'O(1)']
            ],
            builtinCode:
`#include <cassert>
#include <iostream>
#include <vector>

// C++ 标准库未单独提供定容循环队列，但用 vector 只需十几行即可封装 RingBuffer
class CircularQueue {
    std::vector<int> buf_;
    int head_ = 0, tail_ = 0, count_ = 0, cap_;

public:
    explicit CircularQueue(int k) : buf_(k, 0), cap_(k) {}

    bool enQueue(int value) {
        if (isFull()) return false;
        buf_[tail_] = value;
        tail_ = (tail_ + 1) % cap_;
        ++count_;
        return true;
    }

    bool deQueue() {
        if (isEmpty()) return false;
        head_ = (head_ + 1) % cap_;
        --count_;
        return true;
    }

    int Front() const { return isEmpty() ? -1 : buf_[head_]; }
    int Rear() const  { return isEmpty() ? -1 : buf_[(tail_ - 1 + cap_) % cap_]; }
    bool isEmpty() const { return count_ == 0; }
    bool isFull() const  { return count_ == cap_; }
};

int main() {
    CircularQueue cq(4);
    cq.enQueue(10); cq.enQueue(20); cq.enQueue(30);
    cq.deQueue();
    cq.enQueue(40); cq.enQueue(50); // tail 取模绕回下标 0 复用空间
    std::cout << "Front=" << cq.Front() << ", Rear=" << cq.Rear() << "\\n";
    assert(cq.Front() == 20 && cq.Rear() == 50);
    assert(cq.isFull());
    return 0;
}`,
            tips: [
              '计算队尾最后一个有效元素下标时，千万别直接写 tail - 1！当 tail == 0 时会得到 -1 越界，正确写法是 (tail - 1 + cap) % cap。',
              '当容量 cap 选为 2 的幂（如 1024）时，工程上常用位运算 idx & (cap - 1) 替代 % cap，速度更快。'
            ],
            customCode:
`#include <cassert>
// 预留1个空位法（无需维护 count 变量）：实际可用容量为 cap - 1
class RingBufferReserveOne {
    int* buf_;
    int cap_;
    int front_ = 0;
    int rear_ = 0;

public:
    explicit RingBufferReserveOne(int maxItems)
        : buf_(new int[maxItems + 1]), cap_(maxItems + 1) {}

    ~RingBufferReserveOne() { delete[] buf_; }

    bool isEmpty() const { return front_ == rear_; }
    bool isFull() const  { return (rear_ + 1) % cap_ == front_; }

    bool push(int x) {
        if (isFull()) return false;
        buf_[rear_] = x;
        rear_ = (rear_ + 1) % cap_;
        return true;
    }

    bool pop(int& out) {
        if (isEmpty()) return false;
        out = buf_[front_];
        front_ = (front_ + 1) % cap_;
        return true;
    }
};

int main() {
    RingBufferReserveOne queue(2);
    const bool addedFirst = queue.push(10);
    const bool addedSecond = queue.push(20);
    const bool addedWhenFull = queue.push(99);
    assert(addedFirst && addedSecond && !addedWhenFull && queue.isFull());

    int first = 0;
    const bool poppedFirst = queue.pop(first);
    const bool addedAfterPop = queue.push(30);
    assert(poppedFirst && first == 10 && addedAfterPop);

    int second = 0, third = 0;
    const bool poppedSecond = queue.pop(second);
    const bool poppedThird = queue.pop(third);
    assert(poppedSecond && poppedThird && second == 20 && third == 30 && queue.isEmpty());
    return 0;
}`
          },
          python: {
            header: 'from collections import deque（maxlen）或定长 list',
            container: 'deque(maxlen=k) / 手写取模环形数组',
            apis: [
              ['deque(maxlen=k)', '定长环形语义（注意满时 append 会覆盖队头）', 'O(1)'],
              ['tail = (tail + 1) % cap', '队尾指针顺时针环形前进', 'O(1)'],
              ['head = (head + 1) % cap', '队头指针顺时针环形前进', 'O(1)'],
              ['(tail - 1) % cap', 'Python 负数取模总为正，回溯前一格也很安全', 'O(1)']
            ],
            builtinCode:
`from collections import deque

# 若业务需要“固定容量，满了自动覆盖最旧数据”（如日志/监控滑动窗口）
ring = deque(maxlen=3)
ring.append(10)
ring.append(20)
ring.append(30)
ring.append(40)  # 自动挤掉最旧的 10 -> deque([20, 30, 40])
print("覆盖式环形缓冲:", list(ring))

assert list(ring) == [20, 30, 40]`,
            tips: [
              '注意区分语义：collections.deque(maxlen=k) 在队列满后继续 append 会静默覆盖最老元素；如果需要“满时拒绝插入”，请使用下方的取模循环队列类。',
              'Python 中 (-1) % 8 等于 7（不同于 C++ 的 -1），但写 (tail - 1 + cap) % cap 依然是更易移植的好习惯。'
            ],
            customCode:
`class CircularQueue:
    """严格容量限制的循环队列（count 计数法，不浪费槽位）"""
    def __init__(self, k: int) -> None:
        self.cap = k
        self.buf = [None] * k
        self.front = 0
        self.rear = 0
        self.size = 0

    def enqueue(self, val: int) -> bool:
        if self.size == self.cap:
            return False
        self.buf[self.rear] = val
        self.rear = (self.rear + 1) % self.cap
        self.size += 1
        return True

    def dequeue(self) -> int:
        if self.size == 0:
            raise IndexError("循环队列为空")
        val = self.buf[self.front]
        self.buf[self.front] = None
        self.front = (self.front + 1) % self.cap
        self.size -= 1
        return val

    def peek_front(self) -> int:
        if self.size == 0:
            raise IndexError("循环队列为空")
        return self.buf[self.front]

if __name__ == "__main__":
    queue = CircularQueue(2)
    added = [queue.enqueue(value) for value in (10, 20, 99)]
    assert added == [True, True, False]

    first = queue.dequeue()
    wrapped = queue.enqueue(30)
    assert first == 10 and wrapped and queue.peek_front() == 20

    rest = [queue.dequeue(), queue.dequeue()]
    assert rest == [20, 30]`
          },
          scenarios: [
            { title: '高性能网络与串口收发缓冲区', tag: '嵌入式/网络', why: '中断/网卡不断写入字节流，业务线程不断消费，零动态 malloc 分配极稳定。', example: 'Linux 内核 kfifo、网卡 DMA Ring Buffer、串口 UART 缓冲。' },
            { title: '音视频流媒体播放缓冲', tag: '多媒体', why: '解码器写入帧、渲染器按帧率消费，固定内存防止播放久了内存泄漏。', example: '音频采样环形队列、直播推流帧缓冲区。' },
            { title: '高频并发无锁队列（Disruptor）', tag: '金融/高并发', why: '预分配环形数组配合原子序号，消除 GC 垃圾回收停顿与伪共享。', example: 'LMAX Disruptor 高频交易撮合队列。' },
            { title: '最近 N 条日志或指标保留', tag: '监控运维', why: '只需记录最新固定条数历史，老旧记录直接被环形覆盖。', example: '系统 dmesg 环形日志缓冲、FPS 帧率统计面板。' }
          ],
          keyTakeaway: '把直排数组掰弯成圆环，(index + 1) % cap 让前头腾出的位子立刻循环再用。',
          pitfalls: [
            '没有额外记录 size 且也没预留一个空位，导致根本分不清 front == rear 到底是“空”还是“满”。',
            'C++ 中做减法回退下标 (idx - 1) % cap 时忘记先 + cap，产生负数下标越界崩溃。'
          ]
        }
      }
    },

    {
      ...CSLab.getTopicIndexEntry('deque'),
      id: 'deque',
      code: 'T06',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-linear',
      memoryModel: '工程实现主要有两种：1) 循环数组法：向头部插入时 front = (front - 1 + cap) % cap，向尾部插入时 rear = (rear + 1) % cap；2) 分段连续缓冲区（Chunked Array，C++ std::deque 与 Python collections.deque 均采用）：由一个中控索引数组管理多块固定大小的连续小数组（如每块 64 个元素），既避免大数组扩容整体拷贝，又做到双端 O(1) 增删。',
      complexity: {
        access: { text: 'C++ O(1) / Py O(n)', level: 'ok' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: '两端 O(1)', level: 'good' },
        delete: { text: '两端 O(1)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: 'Python deque 中间下标访问 d[i] 为 O(n)（需跳块），但两端 d[0] 和 d[-1] 均为 O(1)。'
      },
      cpp: {
        header: '#include <deque>',
        container: 'std::deque<T>',
        apis: [
          ['dq.push_front(x) / push_back(x)', '队头入队 / 队尾入队', 'O(1)'],
          ['dq.pop_front() / pop_back()', '队头出队 / 队尾出队', 'O(1)'],
          ['dq.front() / dq.back()', '读取队头 / 队尾元素', 'O(1)'],
          ['dq[i]', '支持随机下标访问（一次指针数组查表）', 'O(1)']
        ],
        builtinCode:
`#include <cassert>
#include <deque>
#include <iostream>
#include <vector>

// 经典应用：滑动窗口最大值（单调双端队列），时间复杂度 O(n)
std::vector<int> maxSlidingWindow(const std::vector<int>& nums, int k) {
    std::deque<int> dq; // 存下标，对应数值从队头到队尾严格递减
    std::vector<int> res;
    for (int i = 0; i < (int)nums.size(); ++i) {
        if (!dq.empty() && dq.front() <= i - k) dq.pop_front(); // 窗口左端过期
        while (!dq.empty() && nums[dq.back()] <= nums[i]) dq.pop_back(); // 淘汰尾部较小数
        dq.push_back(i);
        if (i >= k - 1) res.push_back(nums[dq.front()]);
    }
    return res;
}

int main() {
    auto ans = maxSlidingWindow({1, 3, -1, -3, 5, 3, 6, 7}, 3);
    for (int x : ans) std::cout << x << " ";
    assert((ans == std::vector<int>{3, 3, 5, 5, 6, 7}));
    return 0;
}`,
        tips: [
          'C++ 的 std::stack 和 std::queue 默认底层容器就是 std::deque，因为它不用整体扩容搬迁。',
          '虽然 std::deque 支持 dq[i]，但它的内存并不完全连续（分块连续），所以绝对不能用 &dq[0] 当作 C 风格连续数组传参。'
        ],
        customCode:
`#include <cassert>
#include <stdexcept>
#include <vector>

// 基于环形数组实现的双向队列
class CircularDeque {
    std::vector<int> buf_;
    int head_ = 0, tail_ = 0, size_ = 0, cap_;

public:
    explicit CircularDeque(int cap = 16) : buf_(cap, 0), cap_(cap) {}

    bool pushFront(int x) {
        if (size_ == cap_) return false;
        head_ = (head_ - 1 + cap_) % cap_; // 头部先退一格再写入
        buf_[head_] = x;
        ++size_;
        return true;
    }

    bool pushBack(int x) {
        if (size_ == cap_) return false;
        buf_[tail_] = x; // 尾部先写入再进一格
        tail_ = (tail_ + 1) % cap_;
        ++size_;
        return true;
    }

    int popFront() {
        if (size_ == 0) throw std::runtime_error("empty");
        int v = buf_[head_];
        head_ = (head_ + 1) % cap_;
        --size_;
        return v;
    }

    int popBack() {
        if (size_ == 0) throw std::runtime_error("empty");
        tail_ = (tail_ - 1 + cap_) % cap_;
        --size_;
        return buf_[tail_];
    }
};

int main() {
    CircularDeque queue(3);
    const bool addedLeft = queue.pushFront(10);
    const bool addedRight = queue.pushBack(30);
    const bool addedNewLeft = queue.pushFront(5);
    assert(addedLeft && addedRight && addedNewLeft);

    const int first = queue.popFront();
    const int last = queue.popBack();
    assert(first == 5 && last == 30);

    const int remaining = queue.popFront();
    assert(remaining == 10);
    return 0;
}`
      },
      python: {
        header: 'from collections import deque',
        container: 'collections.deque',
        apis: [
          ['dq.appendleft(x) / append(x)', '左端入队 / 右端入队', 'O(1)'],
          ['dq.popleft() / pop()', '左端出队 / 右端出队', 'O(1)'],
          ['dq[0] / dq[-1]', '查看左端 / 右端元素', 'O(1)'],
          ['dq.rotate(k)', '整体向右（或负向左）循环旋转 k 步', 'O(k)']
        ],
        builtinCode:
`from collections import deque

dq = deque([20, 30])
dq.appendleft(10)   # 左端入 -> [10, 20, 30]
dq.append(40)       # 右端入 -> [10, 20, 30, 40]
print("当前双端队列:", list(dq))

left = dq.popleft() # 左端出 -> 10
right = dq.pop()    # 右端出 -> 40
print(f"弹出左端={left}, 右端={right}, 剩余={list(dq)}")

assert (left, right) == (10, 40)
assert list(dq) == [20, 30]`,
        tips: [
          '在 Python 中，collections.deque 是写栈、队列、BFS 和单调队列的万能标准库，速度极快（底层是 C 语言实现的双向块链表）。',
          '切勿在 deque 上频繁做切片或中间索引查找（如 dq[5000]），如果需要频繁中间随机访问请改用 list。'
        ],
        customCode:
`class CircularDeque:
    def __init__(self, cap: int = 8) -> None:
        self.cap = cap
        self.buf = [None] * cap
        self.front = 0
        self.rear = 0
        self.size = 0

    def push_front(self, val: int) -> bool:
        if self.size == self.cap:
            return False
        self.front = (self.front - 1 + self.cap) % self.cap
        self.buf[self.front] = val
        self.size += 1
        return True

    def push_back(self, val: int) -> bool:
        if self.size == self.cap:
            return False
        self.buf[self.rear] = val
        self.rear = (self.rear + 1) % self.cap
        self.size += 1
        return True

    def pop_front(self) -> int:
        if self.size == 0:
            raise IndexError("空队列")
        val = self.buf[self.front]
        self.front = (self.front + 1) % self.cap
        self.size -= 1
        return val

    def pop_back(self) -> int:
        if self.size == 0:
            raise IndexError("空队列")
        self.rear = (self.rear - 1 + self.cap) % self.cap
        self.size -= 1
        return self.buf[self.rear]

if __name__ == "__main__":
    queue = CircularDeque(3)
    added_left = queue.push_front(10)
    added_right = queue.push_back(30)
    added_new_left = queue.push_front(5)
    assert added_left and added_right and added_new_left

    first = queue.pop_front()
    last = queue.pop_back()
    assert (first, last) == (5, 30)

    remaining = queue.pop_front()
    assert remaining == 10 and queue.size == 0`
      },
      scenarios: [
        { title: '单调队列求滑动窗口极值', tag: '高频算法', why: '队头需要淘汰过期窗口元素，队尾需要弹出破坏单调性的元素，双端都要 O(1) 操作。', example: '股票滑动窗口最高价、限流窗口峰值统计。' },
        { title: '0-1 BFS 最短路算法', tag: '图论', why: '边权为 0 走起来不花代价应放队头优先扩展，边权为 1 放队尾排队，只需 O(V+E)。', example: '迷宫破墙最少次数、网络零跳直连路由。' },
        { title: '多线程工作窃取调度（Work Stealing）', tag: '并发调度', why: '线程自己从队列一端取任务（LIFO 缓存局部性好），空闲线程从别的队列另一端偷任务减少竞争。', example: 'Go Goroutine 调度器、Java ForkJoinPool、Tokio 运行时。' },
        { title: '回文串判定与限制长度的撤销栈', tag: '交互应用', why: '既能同时从首尾取出比较，也能在超过上限时从最老端丢弃记录。', example: '回文检查、保留最近 50 步的历史操作面板。' }
      ],
      keyTakeaway: '两头都能进、两头都能出：只用同端是栈，一进一出是队列，全用就是双向队列。',
      pitfalls: [
        '环形数组实现时，push_front 是“先减指针再写数据”，而 push_back 是“先写数据再加指针”，顺序写反会覆盖已有元素。',
        '以为 Python 的 deque 也像 list 一样支持切片 dq[1:3]——会直接报 TypeError，需先转 list 或用 itertools.islice。'
      ]
    }
  ].forEach(function (topic) {
    if (topic.id === 'stack') {
      topic.submodeDetails = {
        linked: {
          summary: '把链表头当作栈顶，从链表头入栈和出栈。逻辑上仍然是 LIFO。',
          memoryModel: 'top 指向最后入栈的节点。入栈时新节点的 next 指向原 top；出栈时先取值，再让 top 指向下一个节点。',
          cpp: Object.assign({}, topic.cpp, { customCode: `#include <cassert>
#include <stdexcept>

class LinkedStack {
    struct Node {
        int value;
        Node* next;
    };
    Node* top_ = nullptr;

public:
    LinkedStack() = default;
    LinkedStack(const LinkedStack&) = delete;
    LinkedStack& operator=(const LinkedStack&) = delete;

    ~LinkedStack() {
        while (top_) pop();
    }

    void push(int value) {
        top_ = new Node{value, top_};
    }

    int peek() const {
        if (!top_) throw std::out_of_range("stack is empty");
        return top_->value;
    }

    int pop() {
        const int value = peek();
        Node* oldTop = top_;
        top_ = top_->next;
        delete oldTop;
        return value;
    }

    bool empty() const { return top_ == nullptr; }
};

int main() {
    LinkedStack stack;
    stack.push(10);
    stack.push(20);
    assert(stack.peek() == 20);
    const int first = stack.pop();
    const int second = stack.pop();
    assert(first == 20 && second == 10 && stack.empty());

    bool rejected = false;
    try {
        stack.pop();
    } catch (const std::out_of_range&) {
        rejected = true;
    }
    assert(rejected);
    stack.push(30);
    assert(stack.peek() == 30);
}` }),
          python: Object.assign({}, topic.python, { customCode: `class Node:
    def __init__(self, value, next_node):
        self.value = value
        self.next = next_node


class LinkedStack:
    def __init__(self):
        self._top = None

    def push(self, value):
        self._top = Node(value, self._top)

    def peek(self):
        if self._top is None:
            raise IndexError("stack is empty")
        return self._top.value

    def pop(self):
        value = self.peek()
        self._top = self._top.next
        return value

    def is_empty(self):
        return self._top is None


if __name__ == "__main__":
    stack = LinkedStack()
    stack.push(10)
    stack.push(20)
    assert stack.peek() == 20
    # 优化模式会移除 assert，改变栈状态的操作必须单独执行。
    first = stack.pop()
    second = stack.pop()
    assert (first, second) == (20, 10) and stack.is_empty()

    try:
        stack.pop()
    except IndexError:
        pass
    else:
        raise AssertionError("空栈应拒绝出栈")
    stack.push(30)
    assert stack.peek() == 30` })
        }
      };
    }
    if (topic.id === 'queue') {
      var linked = topic.submodeDetails.linked;
      linked.cpp = Object.assign({}, topic.cpp, {
        customCode:
`#include <cassert>
#include <stdexcept>

struct QNode {
    int val;
    QNode* next;
    QNode(int v) : val(v), next(nullptr) {}
};

// 链式队列：不会产生假溢出
class LinkedQueue {
    QNode* front_ = nullptr;
    QNode* rear_ = nullptr;

public:
    LinkedQueue() = default;
    // 每条队列独占自己的节点，浅拷贝会导致重复释放。
    LinkedQueue(const LinkedQueue&) = delete;
    LinkedQueue& operator=(const LinkedQueue&) = delete;

    ~LinkedQueue() {
        while (front_) {
            QNode* tmp = front_;
            front_ = front_->next;
            delete tmp;
        }
    }

    void enqueue(int val) {
        QNode* node = new QNode(val);
        if (!rear_) {
            front_ = rear_ = node;
        } else {
            rear_->next = node;
            rear_ = node;
        }
    }

    int dequeue() {
        if (!front_) throw std::runtime_error("Queue is empty");
        QNode* tmp = front_;
        int v = tmp->val;
        front_ = front_->next;
        if (!front_) rear_ = nullptr; // 最后一个元素出队时重置 rear
        delete tmp;
        return v;
    }
};

int main() {
    LinkedQueue queue;
    queue.enqueue(10);
    queue.enqueue(20);
    const int first = queue.dequeue();
    const int second = queue.dequeue();
    assert(first == 10 && second == 20);

    queue.enqueue(30);  // 清空后重新入队，检验尾指针重置。
    const int afterRefill = queue.dequeue();
    assert(afterRefill == 30);
    return 0;
}`
      });
      linked.python = Object.assign({}, topic.python, {
        customCode: `class Node:
    def __init__(self, value):
        self.value = value
        self.next = None


class LinkedQueue:
    def __init__(self):
        self.front = None
        self.rear = None

    def enqueue(self, value):
        node = Node(value)
        if self.rear is None:
            self.front = node
        else:
            self.rear.next = node
        self.rear = node

    def dequeue(self):
        if self.front is None:
            raise IndexError("queue is empty")
        value = self.front.value
        self.front = self.front.next
        if self.front is None:
            self.rear = None
        return value


if __name__ == "__main__":
    queue = LinkedQueue()
    for task in ("A", "B", "C"):
        queue.enqueue(task)
    first = queue.dequeue()
    queue.enqueue("D")
    remaining = [queue.dequeue() for _ in range(3)]
    assert first == "A" and remaining == ["B", "C", "D"]
    assert queue.front is None and queue.rear is None
    try:
        queue.dequeue()
    except IndexError:
        pass
    else:
        raise AssertionError("空队列应拒绝出队")
    queue.enqueue("E")
    single_node = queue.front is queue.rear
    after_refill = queue.dequeue()
    assert single_node and after_refill == "E"`
      });
    }
    CSLab.registerTopic(topic);
  });

  function toHex(num) {
    return '0x' + num.toString(16).toUpperCase().padStart(4, '0');
  }

  function makeStepBar(logEl, text, complexity, tone) {
    if (!logEl) return;
    logEl.className = 'viz-step-log' + (tone ? ' ' + tone : '');
    var compHtml = complexity ? '<span class="comp-badge comp-ok">' + CSLab.escapeHtml(complexity) + '</span>' : '';
    logEl.innerHTML = '<span>' + CSLab.escapeHtml(text) + '</span>' + compHtml;
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // ==================== 1. 动态数组 ====================
  CSLab.registerVisualizer('array', function (host, helpers) {
    var arr = [12, 27, 45, 63];
    var cap = 4;
    var baseAddr = 0x1000;
    var cellStates = {}; // idx -> 'active'|'moving'|'found'|'danger'
    var newBlock = null; // 扩容动画期间的临时新内存区
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="arrVal" class="input-sm" type="number" value="88" style="width:76px;" placeholder="数值" />' +
          '<input id="arrIdx" class="input-sm" type="number" value="1" min="0" style="width:66px;" placeholder="下标" />' +
          '<button id="arrPushBtn" class="btn btn-primary btn-sm" type="button">末尾追加 push</button>' +
          '<button id="arrInsBtn" class="btn btn-sm" type="button">指定下标插入</button>' +
          '<button id="arrDelBtn" class="btn btn-danger btn-sm" type="button">删除下标</button>' +
          '<button id="arrAccBtn" class="btn btn-accent btn-sm" type="button">下标访问 O(1)</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="arrRandBtn" class="btn btn-sm" type="button">随机数据</button>' +
          '<button id="arrResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="arrStage"></div>' +
      '<div class="viz-step-log" id="arrLog"></div>'
    );

    var stage = host.querySelector('#arrStage');
    var logEl = host.querySelector('#arrLog');
    var valInput = host.querySelector('#arrVal');
    var idxInput = host.querySelector('#arrIdx');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">size: <strong>' + arr.length + '</strong></span>' +
          '<span class="metric-chip">capacity: <strong>' + cap + '</strong></span>' +
          '<span class="metric-chip">基址 base: <strong>' + toHex(baseAddr) + '</strong></span>' +
          '<span class="metric-chip">元素大小: <strong>4 Bytes (int32)</strong></span>' +
        '</div>'
      );

      var cells = [];
      for (var i = 0; i < cap; i++) {
        var isEmpty = i >= arr.length;
        var st = cellStates[i] ? ' ' + cellStates[i] : '';
        cells.push(
          '<div class="mem-cell' + (isEmpty ? ' empty' : '') + st + '">' +
            '<div class="mem-idx">[' + i + ']</div>' +
            '<div class="mem-val">' + (isEmpty ? '空' : CSLab.escapeHtml(arr[i])) + '</div>' +
            '<div class="mem-addr">' + toHex(baseAddr + i * 4) + '</div>' +
          '</div>'
        );
      }

      var newBlockHtml = '';
      if (newBlock) {
        var nbCells = [];
        for (var j = 0; j < newBlock.cap; j++) {
          var v = j < newBlock.items.length ? newBlock.items[j] : null;
          var cls = v === null ? ' empty' : (newBlock.activeIdx === j ? ' active' : ' found');
          nbCells.push(
            '<div class="mem-cell' + cls + '">' +
              '<div class="mem-idx">[' + j + ']</div>' +
              '<div class="mem-val">' + (v === null ? '空' : CSLab.escapeHtml(v)) + '</div>' +
              '<div class="mem-addr">' + toHex(newBlock.baseAddr + j * 4) + '</div>' +
            '</div>'
          );
        }
        newBlockHtml = (
          '<div class="viz-subpanel-title"><span>📦 申请 2 倍新连续内存块（' + toHex(newBlock.baseAddr) + '，capacity = ' + newBlock.cap + '）并搬迁旧元素：</span></div>' +
          '<div class="mem-grid">' + nbCells.join('') + '</div>'
        );
      }

      stage.innerHTML = metrics + '<div class="mem-grid">' + cells.join('') + '</div>' + newBlockHtml;
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          arr: arr,
          cap: cap,
          baseAddr: baseAddr,
          cellStates: cellStates,
          newBlock: newBlock,
          logState: logState
        };
      },
      restore: function (s) {
        arr = s.arr;
        cap = s.cap;
        baseAddr = s.baseAddr;
        cellStates = s.cellStates || {};
        newBlock = s.newBlock || null;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    function clearHighlights() {
      cellStates = {};
      newBlock = null;
    }

    function sanitizeArr() {
      arr = arr.filter(function (v) { return v !== null && v !== undefined; });
    }

    async function growIfNeeded(tok) {
      if (arr.length < cap) return true;
      var newCap = Math.min(cap * 2, 16);
      if (cap >= 16) {
        setLog('演示上限为 16 槽位，请先删除元素或重置。', '上限提示', 'warn');
        return false;
      }
      var nextBase = baseAddr === 0x1000 ? 0x2000 : 0x1000;
      newBlock = { cap: newCap, baseAddr: nextBase, items: [], activeIdx: -1 };
      setLog('容量已满 (size == capacity == ' + cap + ')！向操作系统申请 2 倍连续内存 (' + newCap + ' 格) 并准备搬迁...', '扩容 O(n)', 'warn');
      render();
      if (!(await runner.sleep(550, tok))) return false;

      for (var i = 0; i < arr.length; i++) {
        cellStates = {};
        cellStates[i] = 'moving';
        newBlock.items[i] = arr[i];
        newBlock.activeIdx = i;
        setLog('搬迁元素 ' + arr[i] + '：从旧地址 ' + toHex(baseAddr + i * 4) + ' 复制到新地址 ' + toHex(nextBase + i * 4), '搬迁中 ' + (i + 1) + '/' + arr.length, 'warn');
        render();
        if (!(await runner.sleep(360, tok))) return false;
      }

      cap = newCap;
      baseAddr = nextBase;
      newBlock = null;
      cellStates = {};
      setLog('释放旧内存块完成，当前 capacity 扩容为 ' + cap + '。', '扩容完成', 'success');
      render();
      return await runner.sleep(320, tok);
    }

    host.querySelector('#arrPushBtn').addEventListener('click', function () {
      var val = parseInt(valInput.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.run(async function (tok) {
        sanitizeArr();
        clearHighlights();

        if (arr.length >= cap) {
          var ok = await growIfNeeded(tok);
          if (!ok || !runner.isAlive(tok)) return;
        }

        var targetIdx = arr.length;
        arr.push(val);
        cellStates[targetIdx] = 'found';
        setLog('在末尾下标 [' + targetIdx + ']（地址 ' + toHex(baseAddr + targetIdx * 4) + '）写入 ' + val + '。', '均摊 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#arrInsBtn').addEventListener('click', function () {
      sanitizeArr();
      var val = parseInt(valInput.value, 10);
      var idx = parseInt(idxInput.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      if (isNaN(idx) || idx < 0 || idx > arr.length) {
        setLog('插入下标必须在 0 ~ ' + arr.length + ' 之间！', '参数校验', 'danger');
        return;
      }
      runner.run(async function (tok) {
        clearHighlights();

        if (arr.length >= cap) {
          var ok = await growIfNeeded(tok);
          if (!ok || !runner.isAlive(tok)) return;
        }

        arr.push(null);
        for (var i = arr.length - 1; i > idx; i--) {
          arr[i] = arr[i - 1];
          arr[i - 1] = null;
          cellStates = {};
          cellStates[i] = 'moving';
          setLog('腾出空位：将下标 [' + (i - 1) + '] 的元素 ' + arr[i] + ' 右移到 [' + i + ']', '搬移元素 O(n)', 'warn');
          render();
          if (!(await runner.sleep(360, tok))) return;
        }
        arr[idx] = val;
        cellStates = {};
        cellStates[idx] = 'found';
        setLog('空位已就绪，在下标 [' + idx + '] 写入新值 ' + val + '。', '中间插入 O(n)', 'success');
        render();
      });
    });

    host.querySelector('#arrDelBtn').addEventListener('click', function () {
      sanitizeArr();
      var idx = parseInt(idxInput.value, 10);
      if (arr.length === 0) {
        setLog('数组为空，无法删除！', '提示', 'warn');
        return;
      }
      if (isNaN(idx) || idx < 0 || idx >= arr.length) {
        setLog('删除下标必须在 0 ~ ' + (arr.length - 1) + ' 之间！', '参数校验', 'danger');
        return;
      }
      runner.run(async function (tok) {
        clearHighlights();
        var victim = arr[idx];
        cellStates[idx] = 'danger';
        setLog('准备删除下标 [' + idx + '] 的元素 ' + victim + '...', '删除 O(n)', 'warn');
        render();
        if (!(await runner.sleep(420, tok))) return;

        for (var i = idx; i < arr.length - 1; i++) {
          arr[i] = arr[i + 1];
          cellStates = {};
          cellStates[i] = 'moving';
          setLog('填补空洞：将 [' + (i + 1) + '] 的元素 ' + arr[i] + ' 左移到 [' + i + ']', '左移搬迁', 'warn');
          render();
          if (!(await runner.sleep(360, tok))) return;
        }
        arr.pop();
        cellStates = {};
        setLog('已删除 ' + victim + '，注意 capacity (' + cap + ') 不会立刻缩容。', '完成', 'success');
        render();
      });
    });

    host.querySelector('#arrAccBtn').addEventListener('click', function () {
      sanitizeArr();
      var idx = parseInt(idxInput.value, 10);
      if (isNaN(idx) || idx < 0 || idx >= arr.length) {
        setLog('访问下标越界！有效范围 0 ~ ' + (arr.length - 1), '越界错误', 'danger');
        render();
        return;
      }
      runner.recordInstant(function () {
        clearHighlights();
        cellStates[idx] = 'found';
        var addr = baseAddr + idx * 4;
        setLog('直接寻址计算：' + toHex(baseAddr) + ' + ' + idx + ' × 4 = ' + toHex(addr) + '，一步读取到值 ' + arr[idx] + '！', '随机访问 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#arrRandBtn').addEventListener('click', function () {
      runner.recordInstant(function () {
        clearHighlights();
        cap = 8;
        var len = randInt(4, 6);
        arr = [];
        for (var i = 0; i < len; i++) arr.push(randInt(10, 95));
        setLog('已随机生成长度为 ' + len + ' 的动态数组（capacity = 8）。', '就绪');
        render();
      });
    });

    host.querySelector('#arrResetBtn').addEventListener('click', function () {
      runner.start();
      clearHighlights();
      arr = [12, 27, 45, 63];
      cap = 4;
      baseAddr = 0x1000;
      setLog('已重置为初始状态（size=4, capacity=4）。再追加 1 个元素就会触发 2 倍扩容！', '就绪');
      render();
    });

    setLog('提示：当前 size=4 且 capacity=4，点击【末尾追加 push】可直观观察 2 倍扩容与地址搬迁！', 'O(1) 均摊');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 2. 单向链表 ====================
  CSLab.registerVisualizer('singly-linked-list', function (host, helpers) {
    var addrCounter = 0x120;
    var nodes = [];
    var highlightIdx = -1;
    var highlightTone = 'active';
    var logState = { text: '', comp: '', tone: '' };

    function allocAddr() {
      addrCounter += randInt(2, 6) * 16 + 4;
      return toHex(addrCounter);
    }

    function initDefault() {
      addrCounter = 0x120;
      nodes = [
        { val: 10, addr: '0x0140' },
        { val: 25, addr: '0x03A4' },
        { val: 40, addr: '0x01F8' },
        { val: 58, addr: '0x04C0' }
      ];
      highlightIdx = -1;
    }
    initDefault();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="sllVal" class="input-sm" type="number" value="33" style="width:74px;" placeholder="数值" />' +
          '<input id="sllIdx" class="input-sm" type="number" value="2" min="0" style="width:64px;" placeholder="位置" />' +
          '<button id="sllHeadBtn" class="btn btn-primary btn-sm" type="button">头插 O(1)</button>' +
          '<button id="sllTailBtn" class="btn btn-sm" type="button">尾插</button>' +
          '<button id="sllInsBtn" class="btn btn-sm" type="button">按位置插入</button>' +
          '<button id="sllDelBtn" class="btn btn-danger btn-sm" type="button">按值删除</button>' +
          '<button id="sllFindBtn" class="btn btn-accent btn-sm" type="button">查找遍历</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<button id="sllResetBtn" class="btn btn-sm" type="button">重置</button>' +
      '</div>' +
      '<div class="viz-stage" id="sllStage"></div>' +
      '<div class="viz-step-log" id="sllLog"></div>'
    );

    var stage = host.querySelector('#sllStage');
    var logEl = host.querySelector('#sllLog');
    var valIn = host.querySelector('#sllVal');
    var idxIn = host.querySelector('#sllIdx');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var headAddr = nodes.length ? nodes[0].addr : 'NULL';
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">节点总数: <strong>' + nodes.length + '</strong></span>' +
          '<span class="metric-chip">HEAD 指针: <strong>' + headAddr + '</strong></span>' +
          '<span class="metric-chip">存储特征: <strong>离散堆内存 + next 指针串联</strong></span>' +
        '</div>'
      );

      var chain = '<div class="ll-chain">';
      chain += '<span class="mem-ptr-tag">HEAD</span><span class="ll-arrow">→</span>';
      nodes.forEach(function (n, idx) {
        var nextAddr = idx + 1 < nodes.length ? nodes[idx + 1].addr : 'NULL';
        var cls = highlightIdx === idx ? ' ' + highlightTone : '';
        chain += (
          '<div class="ll-node' + cls + '">' +
            '<div class="ll-node-top"><span>#' + idx + '</span><span>' + n.addr + '</span></div>' +
            '<div class="ll-node-body">' +
              '<div class="ll-part"><span class="ll-part-label">val</span><span class="ll-part-val">' + CSLab.escapeHtml(n.val) + '</span></div>' +
              '<div class="ll-part"><span class="ll-part-label">next</span><span class="ll-part-val" style="font-size:11px;color:var(--primary);">' + nextAddr + '</span></div>' +
            '</div>' +
          '</div>' +
          '<span class="ll-arrow">→</span>'
        );
      });
      chain += '<span class="ll-null">NULL</span></div>';
      stage.innerHTML = metrics + chain;
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          addrCounter: addrCounter,
          nodes: nodes,
          highlightIdx: highlightIdx,
          highlightTone: highlightTone,
          logState: logState
        };
      },
      restore: function (s) {
        addrCounter = s.addrCounter;
        nodes = s.nodes;
        highlightIdx = s.highlightIdx;
        highlightTone = s.highlightTone;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#sllHeadBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        var node = { val: val, addr: allocAddr() };
        nodes.unshift(node);
        highlightIdx = 0;
        highlightTone = 'found';
        setLog('申请新节点 (' + node.addr + ', val=' + val + ')，令 newNode.next 指向原 HEAD，再更新 HEAD 指向新节点。', '头插 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#sllTailBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.run(async function (tok) {
        for (var i = 0; i < nodes.length; i++) {
          highlightIdx = i;
          highlightTone = 'active';
          setLog('单向链表只有 HEAD，从节点 #' + i + ' (' + nodes[i].addr + ') 顺着 next 寻找表尾...', '寻尾 O(n)');
          render();
          if (!(await runner.sleep(280, tok))) return;
        }
        var node = { val: val, addr: allocAddr() };
        nodes.push(node);
        highlightIdx = nodes.length - 1;
        highlightTone = 'found';
        setLog('找到表尾，将尾节点的 next 指向新节点 (' + node.addr + ', val=' + val + ')。', '尾插 O(n)', 'success');
        render();
      });
    });

    host.querySelector('#sllInsBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      var idx = parseInt(idxIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      if (isNaN(idx) || idx < 0 || idx > nodes.length) {
        setLog('插入位置范围：0 ~ ' + nodes.length, '越界', 'danger');
        return;
      }
      runner.run(async function (tok) {
        for (var i = 0; i < idx; i++) {
          highlightIdx = i;
          highlightTone = 'active';
          setLog('寻找第 ' + idx + ' 位的前驱节点，当前经过 #' + i + ' (' + nodes[i].val + ')...', '寻位 O(n)');
          render();
          if (!(await runner.sleep(300, tok))) return;
        }
        var node = { val: val, addr: allocAddr() };
        nodes.splice(idx, 0, node);
        highlightIdx = idx;
        highlightTone = 'found';
        setLog('先让新节点 next 接住后续节点，再把前驱 next 改为 ' + node.addr + '（无需搬移其他节点内存！）。', '断链重接 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#sllDelBtn').addEventListener('click', function () {
      var target = parseInt(valIn.value, 10);
      if (isNaN(target) || !nodes.length) return;
      runner.run(async function (tok) {
        var foundAt = -1;
        for (var i = 0; i < nodes.length; i++) {
          highlightIdx = i;
          highlightTone = nodes[i].val === target ? 'danger' : 'active';
          setLog('遍历比对节点 #' + i + ' 的值 ' + nodes[i].val + ' 是否等于 ' + target + '...', '查找中');
          render();
          if (!(await runner.sleep(320, tok))) return;
          if (nodes[i].val === target) {
            foundAt = i;
            break;
          }
        }
        if (foundAt < 0) {
          highlightIdx = -1;
          setLog('遍历到 NULL，未找到值为 ' + target + ' 的节点。', '未找到', 'warn');
          render();
          return;
        }
        nodes.splice(foundAt, 1);
        highlightIdx = -1;
        setLog('令前驱节点跳过目标并直接连向 target.next，释放该节点内存。', '删除完成', 'success');
        render();
      });
    });

    host.querySelector('#sllFindBtn').addEventListener('click', function () {
      var target = parseInt(valIn.value, 10);
      if (isNaN(target)) return;
      runner.run(async function (tok) {
        for (var i = 0; i < nodes.length; i++) {
          highlightIdx = i;
          if (nodes[i].val === target) {
            highlightTone = 'found';
            setLog('在位置 #' + i + '（地址 ' + nodes[i].addr + '）命中目标值 ' + target + '！', '查找 O(n)', 'success');
            render();
            return;
          }
          highlightTone = 'active';
          setLog('经过 #' + i + ' (val=' + nodes[i].val + ') ≠ ' + target + '，继续沿 next 指针前进...', '遍历 O(n)');
          render();
          if (!(await runner.sleep(320, tok))) return;
        }
        highlightIdx = -1;
        setLog('走到 NULL 仍未找到 ' + target + '。', '未命中', 'warn');
        render();
      });
    });

    host.querySelector('#sllResetBtn').addEventListener('click', function () {
      runner.start();
      initDefault();
      setLog('已重置单向链表，观察各节点离散且不连续的内存地址。', '就绪');
      render();
    });

    setLog('观察：每个节点的物理地址（如 0x0140 → 0x03A4 → 0x01F8）并不连续，靠 next 指针连成一线。', '指针串联');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 3. 双向链表 ====================
  CSLab.registerVisualizer('doubly-linked-list', function (host, helpers) {
    var addrSeq = 0x200;
    var nodes = [];
    var activeIdx = -1;
    var activeTone = 'active';
    var logState = { text: '', comp: '', tone: '' };

    function nextAddr() {
      addrSeq += randInt(2, 5) * 16 + 8;
      return toHex(addrSeq);
    }

    function resetData() {
      addrSeq = 0x200;
      nodes = [
        { val: 15, addr: '0x0210' },
        { val: 30, addr: '0x0488' },
        { val: 45, addr: '0x02D4' }
      ];
      activeIdx = -1;
    }
    resetData();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="dllVal" class="input-sm" type="number" value="60" style="width:74px;" />' +
          '<button id="dllHeadBtn" class="btn btn-primary btn-sm" type="button">头插 O(1)</button>' +
          '<button id="dllTailBtn" class="btn btn-primary btn-sm" type="button">尾插 O(1)</button>' +
          '<button id="dllDelBtn" class="btn btn-danger btn-sm" type="button">按值删除</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="dllFwdBtn" class="btn btn-accent btn-sm" type="button">正向遍历 →</button>' +
          '<button id="dllBwdBtn" class="btn btn-accent btn-sm" type="button">← 反向遍历</button>' +
          '<button id="dllResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="dllStage"></div>' +
      '<div class="viz-step-log" id="dllLog"></div>'
    );

    var stage = host.querySelector('#dllStage');
    var logEl = host.querySelector('#dllLog');
    var valIn = host.querySelector('#dllVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var headAddr = nodes.length ? nodes[0].addr : 'NULL';
      var tailAddr = nodes.length ? nodes[nodes.length - 1].addr : 'NULL';
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">节点数: <strong>' + nodes.length + '</strong></span>' +
          '<span class="metric-chip">HEAD: <strong>' + headAddr + '</strong></span>' +
          '<span class="metric-chip">TAIL: <strong>' + tailAddr + '</strong></span>' +
        '</div>'
      );

      var html = '<div class="ll-chain"><span class="ll-null">NULL</span><span class="ll-arrow">⇄</span>';
      nodes.forEach(function (n, idx) {
        var prevAddr = idx > 0 ? nodes[idx - 1].addr : 'NULL';
        var nxtAddr = idx + 1 < nodes.length ? nodes[idx + 1].addr : 'NULL';
        var cls = activeIdx === idx ? ' ' + activeTone : '';
        var ptrBadges = '';
        if (idx === 0) ptrBadges += '<span class="mem-ptr-tag">HEAD</span>';
        if (idx === nodes.length - 1) ptrBadges += '<span class="mem-ptr-tag rear">TAIL</span>';

        html += (
          '<div class="ll-node' + cls + '">' +
            '<div class="ll-node-top"><span>' + n.addr + '</span><span>' + ptrBadges + '</span></div>' +
            '<div class="ll-node-body">' +
              '<div class="ll-part"><span class="ll-part-label">prev</span><span style="font-size:10px;color:var(--accent);">' + prevAddr + '</span></div>' +
              '<div class="ll-part"><span class="ll-part-label">val</span><span class="ll-part-val">' + CSLab.escapeHtml(n.val) + '</span></div>' +
              '<div class="ll-part"><span class="ll-part-label">next</span><span style="font-size:10px;color:var(--primary);">' + nxtAddr + '</span></div>' +
            '</div>' +
          '</div>' +
          '<span class="ll-arrow">⇄</span>'
        );
      });
      html += '<span class="ll-null">NULL</span></div>';
      stage.innerHTML = metrics + html;
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          addrSeq: addrSeq,
          nodes: nodes,
          activeIdx: activeIdx,
          activeTone: activeTone,
          logState: logState
        };
      },
      restore: function (s) {
        addrSeq = s.addrSeq;
        nodes = s.nodes;
        activeIdx = s.activeIdx;
        activeTone = s.activeTone;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#dllHeadBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        nodes.unshift({ val: val, addr: nextAddr() });
        activeIdx = 0;
        activeTone = 'found';
        setLog('头插 ' + val + '：新节点 next 连向旧 HEAD，旧 HEAD.prev 连回新节点，更新 HEAD。', 'O(1)', 'success');
        render();
      });
    });

    host.querySelector('#dllTailBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        nodes.push({ val: val, addr: nextAddr() });
        activeIdx = nodes.length - 1;
        activeTone = 'found';
        setLog('因为有 TAIL 指针直达尾部，无需像单链表那样从头遍历，直接 O(1) 完成尾插！', '尾插 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#dllDelBtn').addEventListener('click', function () {
      var target = parseInt(valIn.value, 10);
      if (isNaN(target) || !nodes.length) return;
      runner.run(async function (tok) {
        var found = -1;
        for (var i = 0; i < nodes.length; i++) {
          activeIdx = i;
          activeTone = nodes[i].val === target ? 'danger' : 'active';
          setLog('比对节点 ' + nodes[i].addr + ' (val=' + nodes[i].val + ')...', '定位节点');
          render();
          if (!(await runner.sleep(280, tok))) return;
          if (nodes[i].val === target) { found = i; break; }
        }
        if (found < 0) {
          activeIdx = -1;
          setLog('未找到值为 ' + target + ' 的节点。', '未命中', 'warn');
          render();
          return;
        }
        nodes.splice(found, 1);
        activeIdx = -1;
        setLog('摘除节点时同时改写前驱的 next 与后继的 prev；若已知该节点指针可直接 O(1) 删除！', '删除完成', 'success');
        render();
      });
    });

    host.querySelector('#dllFwdBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        var path = [];
        for (var i = 0; i < nodes.length; i++) {
          activeIdx = i;
          activeTone = 'active';
          path.push(nodes[i].val);
          setLog('沿 next 正向遍历：' + path.join(' → '), '正向 O(n)');
          render();
          if (!(await runner.sleep(340, tok))) return;
        }
        activeIdx = -1;
        render();
      });
    });

    host.querySelector('#dllBwdBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        var path = [];
        for (var i = nodes.length - 1; i >= 0; i--) {
          activeIdx = i;
          activeTone = 'found';
          path.push(nodes[i].val);
          setLog('从 TAIL 出发沿 prev 反向穿梭：' + path.join(' → '), '反向 O(n)', 'success');
          render();
          if (!(await runner.sleep(340, tok))) return;
        }
        activeIdx = -1;
        render();
      });
    });

    host.querySelector('#dllResetBtn').addEventListener('click', function () {
      runner.start();
      resetData();
      setLog('已重置双向链表。', '就绪');
      render();
    });

    setLog('提示：双向链表同时维护 prev 和 next，尾插和反向遍历都能直奔 TAIL 出发。', '双向连接');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 4. 栈 ====================
  function mountLinkedStack(host, helpers) {
    var top = null;
    var log = '';
    host.innerHTML = '<div class="viz-toolbar"><div class="viz-toolbar-group">' +
      '<label for="linkedStackValue">入栈值</label><input id="linkedStackValue" class="input-sm" type="text" value="77" maxlength="12" />' +
      '<button id="linkedStackPush" class="btn btn-primary btn-sm" type="button">入栈 push</button>' +
      '<button id="linkedStackPop" class="btn btn-danger btn-sm" type="button">出栈 pop</button>' +
      '<button id="linkedStackPeek" class="btn btn-sm" type="button">查看栈顶 peek</button>' +
      '<button id="linkedStackReset" class="btn btn-sm" type="button">重置</button></div></div>' +
      '<div id="linkedStackStage" class="viz-stage"></div><p id="linkedStackLog" class="viz-step-log" role="status"></p>';
    var input = host.querySelector('#linkedStackValue');
    var stage = host.querySelector('#linkedStackStage');
    var output = host.querySelector('#linkedStackLog');

    function valuesFromTop() {
      var values = [];
      for (var node = top; node; node = node.next) values.push(node.value);
      return values;
    }

    function restoreValues(values) {
      top = null;
      for (var i = values.length - 1; i >= 0; i--) top = { value: values[i], next: top };
    }

    function render() {
      var values = valuesFromTop();
      stage.innerHTML = '<div class="viz-subpanel-title">出栈顺序（栈顶 → 栈底）</div><p>' +
        (values.length ? CSLab.escapeHtml(values.join(' → ')) : '空栈') +
        '</p><div class="viz-subpanel-title">底层链接（节点不要求连续存放）</div>' +
        (values.length ? '<div class="mem-grid">' + values.map(function (value, i) {
          return '<div class="mem-cell"><div class="mem-idx">' + (i === 0 ? 'top' : '节点') + '</div>' +
            '<div class="mem-val">' + CSLab.escapeHtml(value) + '</div>' +
            '<div class="mem-addr">' + (i === values.length - 1 ? 'next → null' : 'next →') + '</div></div>';
        }).join('') + '</div>' : '<p><code>top = null</code></p>');
      output.textContent = log;
    }

    var runner = helpers.createRunner({
      capture: function () { return { values: valuesFromTop(), log: log }; },
      restore: function (snapshot) { restoreValues(snapshot.values); log = snapshot.log; render(); }
    });

    function reset() {
      runner.start();
      restoreValues([42, 25, 10]);
      input.value = '77';
      log = '两种存储从相同的逻辑状态开始：栈顶是 42。';
      render();
    }

    host.querySelector('#linkedStackPush').addEventListener('click', function () {
      var value = input.value.trim();
      if (!value || valuesFromTop().length >= 8) {
        log = value ? '演示最多显示 8 个节点。' : '先输入一个值。';
        render();
        return;
      }
      runner.recordInstant(function () {
        top = { value: value, next: top };
        log = '让新节点 ' + value + ' 指向旧栈顶，再让 top 指向新节点。';
        render();
      });
    });

    host.querySelector('#linkedStackPop').addEventListener('click', function () {
      if (!top) { log = '空栈，无法出栈。'; render(); return; }
      runner.recordInstant(function () {
        var value = top.value;
        top = top.next;
        log = '弹出 ' + value + '，top 移到' + (top ? '下一个节点。' : ' null，栈已清空。');
        render();
      });
    });

    host.querySelector('#linkedStackPeek').addEventListener('click', function () {
      log = top ? '栈顶是 ' + top.value + '，查看不会删除节点。' : '空栈，没有栈顶。';
      render();
    });
    host.querySelector('#linkedStackReset').addEventListener('click', reset);
    reset();
    return { destroy: function () { runner.destroy(); } };
  }

  CSLab.registerVisualizer('stack', function (host, helpers) {
    if (helpers.initialSubmode === 'linked') return mountLinkedStack(host, helpers);
    var stack = [10, 25, 42];
    var highlightTop = false;
    var matchPresetInfo = '';
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="stkVal" class="input-sm" type="text" value="77" style="width:78px;" placeholder="入栈值" />' +
          '<button id="stkPushBtn" class="btn btn-primary btn-sm" type="button">入栈 push</button>' +
          '<button id="stkPopBtn" class="btn btn-danger btn-sm" type="button">出栈 pop</button>' +
          '<button id="stkPeekBtn" class="btn btn-sm" type="button">查看栈顶 peek</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="stkBracketBtn" class="btn btn-accent btn-sm" type="button">括号匹配演示 ({[]})</button>' +
          '<button id="stkResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="stkStage"></div>' +
      '<div class="viz-step-log" id="stkLog"></div>'
    );

    var stage = host.querySelector('#stkStage');
    var logEl = host.querySelector('#stkLog');
    var valIn = host.querySelector('#stkVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var topIdx = stack.length - 1;
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">size: <strong>' + stack.length + '</strong></span>' +
          '<span class="metric-chip">top 下标: <strong>' + topIdx + '</strong></span>' +
          '<span class="metric-chip">栈顶元素: <strong>' + (stack.length ? CSLab.escapeHtml(stack[topIdx]) : '空') + '</strong></span>' +
        '</div>'
      );

      var wellItems = stack.map(function (v, idx) {
        var isTop = idx === topIdx;
        var cls = isTop ? (highlightTop ? ' highlight' : ' top') : '';
        return (
          '<div class="stack-item' + cls + '">' +
            '<span>' + CSLab.escapeHtml(v) + '</span>' +
            '<span style="font-size:11px;opacity:0.85;">' + (isTop ? '← TOP [' + idx + ']' : '[' + idx + ']') + '</span>' +
          '</div>'
        );
      }).join('');
      if (!stack.length) {
        wellItems = '<div style="margin:auto;color:var(--text-muted);font-size:12px;">空栈 (top = -1)</div>';
      }

      var cap = Math.max(6, stack.length);
      var arrCells = [];
      for (var i = 0; i < cap; i++) {
        var empty = i >= stack.length;
        var activeCls = i === topIdx ? ' active' : '';
        arrCells.push(
          '<div class="mem-cell' + (empty ? ' empty' : '') + activeCls + '">' +
            '<div class="mem-idx">[' + i + ']</div>' +
            '<div class="mem-val">' + (empty ? '空' : CSLab.escapeHtml(stack[i])) + '</div>' +
            '<div class="mem-addr">' + (i === topIdx ? '<span class="mem-ptr-tag">TOP</span>' : toHex(0x1000 + i * 4)) + '</div>' +
          '</div>'
        );
      }

      stage.innerHTML = (
        metrics +
        (matchPresetInfo ? '<div class="hash-calc-bar">' + matchPresetInfo + '</div>' : '') +
        '<div class="stack-layout">' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>逻辑视图：闭底栈筒 (LIFO)</span></div>' +
            '<div class="stack-well">' + wellItems + '</div>' +
          '</div>' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>底层存储：顺序数组尾部作为栈顶</span></div>' +
            '<div class="mem-grid">' + arrCells.join('') + '</div>' +
          '</div>' +
        '</div>'
      );
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          stack: stack,
          highlightTop: highlightTop,
          matchPresetInfo: matchPresetInfo,
          logState: logState
        };
      },
      restore: function (s) {
        stack = s.stack;
        highlightTop = s.highlightTop;
        matchPresetInfo = s.matchPresetInfo;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#stkPushBtn').addEventListener('click', function () {
      var v = valIn.value.trim() || String(randInt(10, 99));
      if (stack.length >= 8) {
        setLog('演示栈上限为 8 个元素，请先弹出部分元素。', '上限', 'warn');
        return;
      }
      runner.recordInstant(function () {
        matchPresetInfo = '';
        stack.push(v);
        highlightTop = true;
        setLog('push(' + v + ')：top 指针加 1，在数组尾部写入 ' + v + '。', '入栈均摊 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#stkPopBtn').addEventListener('click', function () {
      if (!stack.length) {
        setLog('栈已空（Stack Underflow），无法继续出栈！', '空栈错误', 'danger');
        return;
      }
      runner.recordInstant(function () {
        matchPresetInfo = '';
        var v = stack.pop();
        highlightTop = false;
        setLog('pop()：弹出最后进入的栈顶元素 ' + v + '，top 指针减 1。', '出栈 O(1)', 'warn');
        render();
      });
    });

    host.querySelector('#stkPeekBtn').addEventListener('click', function () {
      if (!stack.length) {
        setLog('栈为空，无栈顶元素可查看。', '空栈', 'warn');
        return;
      }
      runner.recordInstant(function () {
        highlightTop = true;
        setLog('peek / top()：只看不取，当前栈顶元素为 ' + stack[stack.length - 1] + '。', 'O(1)', 'success');
        render();
      });
    });

    host.querySelector('#stkBracketBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        var expr = '({[]})';
        var pairs = { ')': '(', ']': '[', '}': '{' };
        stack = [];
        highlightTop = false;

        for (var i = 0; i < expr.length; i++) {
          var ch = expr[i];
          var prefix = expr.slice(0, i);
          var rest = expr.slice(i + 1);
          matchPresetInfo = '扫描字符串：' + CSLab.escapeHtml(prefix) + ' <strong style="color:var(--primary);font-size:15px;">[' + ch + ']</strong> ' + CSLab.escapeHtml(rest);

          if ('([{'.indexOf(ch) >= 0) {
            stack.push(ch);
            highlightTop = true;
            setLog('遇到左括号 "' + ch + '"，直接压入栈顶等待后续匹配。', '步 ' + (i + 1) + '/' + expr.length);
          } else {
            var top = stack[stack.length - 1];
            if (top === pairs[ch]) {
              stack.pop();
              highlightTop = false;
              setLog('遇到右括号 "' + ch + '"，恰好与栈顶 "' + top + '" 抵消弹出！', '匹配成功', 'success');
            } else {
              setLog('括号不匹配！', '失败', 'danger');
              render();
              return;
            }
          }
          render();
          if (!(await runner.sleep(520, tok))) return;
        }
        matchPresetInfo = '扫描结束：表达式 <strong>' + expr + '</strong> 全部配对完成，栈为空 → 有效！';
        setLog('括号匹配演示完成：最后栈刚好清空，说明所有嵌套结构合法关闭。', '全部匹配 ✓', 'success');
        render();
      });
    });

    host.querySelector('#stkResetBtn').addEventListener('click', function () {
      runner.start();
      stack = [10, 25, 42];
      highlightTop = false;
      matchPresetInfo = '';
      setLog('已重置栈，只允许在 TOP 端操作。', '就绪');
      render();
    });

    setLog('点击【括号匹配演示 ({[]})】可观看栈在编译器语法检查中的经典工作流程。', 'LIFO');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 5. 普通队列（展示假溢出） ====================
  function mountLinearQueue(host, helpers) {
    var CAP = 6;
    var buf = ['A', 'B', 'C', null, null, null];
    var front = 0;
    var rear = 3; // 指向下一个入队空位
    var nextLetterCode = 68; // 'D'
    var isFalseOverflow = false;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="qVal" class="input-sm" type="text" value="D" style="width:72px;" />' +
          '<button id="qEnqBtn" class="btn btn-primary btn-sm" type="button">入队 enqueue</button>' +
          '<button id="qDeqBtn" class="btn btn-danger btn-sm" type="button">出队 dequeue</button>' +
          '<button id="qPeekBtn" class="btn btn-sm" type="button">查看队头</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="qFalseOvBtn" class="btn btn-accent btn-sm" type="button">一键演示【假溢出】</button>' +
          '<button id="qResetBtn" class="btn btn-sm" type="button">重置</button>' +
          '<button id="qGotoCqBtn" class="btn btn-sm" type="button" style="display:none;border-color:var(--primary);color:var(--primary);">查看循环队列解法 →</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="qStage"></div>' +
      '<div class="viz-step-log" id="qLog"></div>'
    );

    var stage = host.querySelector('#qStage');
    var logEl = host.querySelector('#qLog');
    var valIn = host.querySelector('#qVal');
    var gotoBtn = host.querySelector('#qGotoCqBtn');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render(flag) {
      if (typeof flag === 'boolean') isFalseOverflow = flag;
      var size = rear - front;
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">当前元素数: <strong>' + size + '</strong> / 容量 ' + CAP + '</span>' +
          '<span class="metric-chip">front: <strong>' + front + '</strong></span>' +
          '<span class="metric-chip">rear: <strong>' + rear + '</strong></span>' +
          '<span class="metric-chip">前端浪费空位: <strong>' + front + ' 格</strong></span>' +
        '</div>'
      );

      var activeItems = [];
      for (var k = front; k < rear; k++) {
        var cls = 'queue-item';
        if (k === front) cls += ' front';
        else if (k === rear - 1) cls += ' rear';
        activeItems.push('<div class="' + cls + '">' + CSLab.escapeHtml(buf[k]) + '</div>');
      }
      var logicView = (
        '<div class="viz-subpanel-title"><span>逻辑队列通道（先进先出 FIFO）</span></div>' +
        '<div class="queue-track">' +
          '<span class="queue-end-tag">队头出队 ←</span>' +
          (activeItems.length ? activeItems.join('') : '<span style="color:var(--text-muted);font-size:12px;">队列为空</span>') +
          '<span class="queue-end-tag" style="margin-left:auto;">← 队尾入队</span>' +
        '</div>'
      );

      var arrCells = [];
      for (var i = 0; i < CAP; i++) {
        var val = buf[i];
        var wasted = i < front;
        var cellCls = 'mem-cell';
        if (val === null) cellCls += ' empty';
        if (isFalseOverflow && wasted) cellCls += ' danger';
        var tags = '';
        if (i === front) tags += '<span class="mem-ptr-tag">front</span>';
        if (i === rear) tags += '<span class="mem-ptr-tag rear">rear</span>';

        arrCells.push(
          '<div class="' + cellCls + '">' +
            '<div class="mem-idx">[' + i + ']</div>' +
            '<div class="mem-val">' + (val === null ? (wasted ? '废弃' : '空') : CSLab.escapeHtml(val)) + '</div>' +
            '<div class="mem-addr">' + (tags || (wasted ? '已出队闲置' : toHex(0x1000 + i * 4))) + '</div>' +
          '</div>'
        );
      }

      var rearEndNote = rear === CAP ? ' <span class="mem-ptr-tag rear">rear=' + CAP + ' 已到顶!</span>' : '';
      stage.innerHTML = (
        metrics +
        logicView +
        '<div class="viz-subpanel-title"><span>底层顺序数组（front / rear 只增不减导致前端空位无法复用）' + rearEndNote + '</span></div>' +
        '<div class="mem-grid">' + arrCells.join('') + '</div>'
      );
      if (gotoBtn) {
        gotoBtn.style.display = isFalseOverflow ? 'inline-flex' : 'none';
      }
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          buf: buf,
          front: front,
          rear: rear,
          nextLetterCode: nextLetterCode,
          isFalseOverflow: isFalseOverflow,
          logState: logState
        };
      },
      restore: function (s) {
        buf = s.buf;
        front = s.front;
        rear = s.rear;
        nextLetterCode = s.nextLetterCode;
        isFalseOverflow = Boolean(s.isFalseOverflow);
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    function nextValSuggestion() {
      var ch = String.fromCharCode(nextLetterCode);
      nextLetterCode = nextLetterCode >= 90 ? 65 : nextLetterCode + 1;
      valIn.value = ch;
    }

    host.querySelector('#qEnqBtn').addEventListener('click', function () {
      var val = valIn.value.trim() || 'X';
      runner.recordInstant(function () {
        if (rear >= CAP) {
          if (front > 0) {
            setLog('发生【假溢出】！数组前面明明还有 ' + front + ' 个空位，但 rear 已达数组右边界 ' + CAP + ' 无法继续入队！', '假溢出缺陷', 'danger');
            render(true);
          } else {
            setLog('队列已真满（容量 6 全部占用）。', '队满', 'warn');
            render(false);
          }
          return;
        }
        buf[rear] = val;
        rear += 1;
        nextValSuggestion();
        setLog('enqueue(' + val + ')：写入 buf[' + (rear - 1) + ']，rear 指针右移至 ' + rear + '。', '入队 O(1)', 'success');
        render(false);
      });
    });

    host.querySelector('#qDeqBtn').addEventListener('click', function () {
      if (front === rear) {
        setLog('队列为空，无法出队。', '空队', 'warn');
        render(false);
        return;
      }
      runner.recordInstant(function () {
        var v = buf[front];
        buf[front] = null;
        front += 1;
        setLog('dequeue()：队头元素 ' + v + ' 出队，front 右移至 ' + front + '（左侧空位已闲置）。', '出队 O(1)', 'warn');
        render(false);
      });
    });

    host.querySelector('#qPeekBtn').addEventListener('click', function () {
      runner.recordInstant(function () {
        if (front === rear) {
          setLog('队列为空。', '空队', 'warn');
        } else {
          setLog('当前队头元素为 ' + buf[front] + '（下标 front=' + front + '）。', 'O(1)', 'success');
        }
      });
    });

    host.querySelector('#qFalseOvBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        buf = ['A', 'B', 'C', 'D', 'E', null];
        front = 0; rear = 5; isFalseOverflow = false;
        setLog('先连续出队 3 个元素，腾出前端 3 个空位...', '步骤 1/3');
        render(false);
        if (!(await runner.sleep(480, tok))) return;

        for (var i = 0; i < 3; i++) {
          var v = buf[front];
          buf[front] = null;
          front += 1;
          setLog('出队 ' + v + '，front 移动至 ' + front + '（已腾出 ' + front + ' 个前端空位）', '出队中 ' + (i + 1) + '/3');
          render(false);
          if (!(await runner.sleep(360, tok))) return;
        }

        setLog('接着再入队 F，rear 走到数组尽头 ' + CAP + '...', '步骤 2/3', 'warn');
        buf[5] = 'F';
        rear = 6;
        render(false);
        if (!(await runner.sleep(480, tok))) return;

        setLog('此时再想入队 G → 发生【假溢出】！只存了 3 个元素却满了，前端 3 格全浪费。请点击“查看循环队列解法”！', '假溢出发生!', 'danger');
        render(true);
      });
    });

    host.querySelector('#qResetBtn').addEventListener('click', function () {
      runner.start();
      buf = ['A', 'B', 'C', null, null, null];
      front = 0; rear = 3; nextLetterCode = 68; valIn.value = 'D';
      setLog('已重置顺序队列。提示：连续出队后再入队到下标 6 即可看到“假溢出”。', '就绪');
      render(false);
    });

    gotoBtn.addEventListener('click', function () {
      helpers.navigateToTopic('queue', 'circular');
    });

    setLog('对比重点：普通顺序数组 front/rear 只往右走不回头，点击【一键演示假溢出】查看痛点！', 'FIFO');
    render(false);
    return { destroy: function () { runner.destroy(); } };
  }

  // ==================== 6. 循环队列 ====================
  function mountCircularQueue(host, helpers) {
    var CAP = 8;
    var buf = [10, 20, 30, 40, null, null, null, null];
    var front = 0;
    var rear = 4;
    var size = 4;
    var activeSlot = -1;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="cqVal" class="input-sm" type="number" value="50" style="width:74px;" />' +
          '<button id="cqEnqBtn" class="btn btn-primary btn-sm" type="button">入队 enqueue</button>' +
          '<button id="cqDeqBtn" class="btn btn-danger btn-sm" type="button">出队 dequeue</button>' +
          '<button id="cqPeekBtn" class="btn btn-sm" type="button">查看队头</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="cqWrapDemoBtn" class="btn btn-accent btn-sm" type="button">演示指针取模绕回</button>' +
          '<button id="cqResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="cqStage"></div>' +
      '<div class="viz-step-log" id="cqLog"></div>'
    );

    var stage = host.querySelector('#cqStage');
    var logEl = host.querySelector('#cqLog');
    var valIn = host.querySelector('#cqVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">size: <strong>' + size + ' / ' + CAP + '</strong></span>' +
          '<span class="metric-chip">front: <strong>' + front + '</strong></span>' +
          '<span class="metric-chip">rear: <strong>' + rear + '</strong></span>' +
          '<span class="metric-chip">绕回公式: <strong>(idx + 1) % ' + CAP + '</strong></span>' +
        '</div>'
      );

      var cx = 160, cy = 148, rRing = 96;
      var svgParts = [];
      svgParts.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + rRing + '" fill="none" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="5 4" />');
      svgParts.push('<text x="' + cx + '" y="' + (cy - 6) + '" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-family="var(--font-mono)">Ring Buffer</text>');
      svgParts.push('<text x="' + cx + '" y="' + (cy + 12) + '" text-anchor="middle" fill="var(--primary)" font-size="12" font-weight="700" font-family="var(--font-mono)">size = ' + size + '/' + CAP + '</text>');

      for (var i = 0; i < CAP; i++) {
        var angle = (-90 + i * (360 / CAP)) * Math.PI / 180;
        var sx = cx + rRing * Math.cos(angle);
        var sy = cy + rRing * Math.sin(angle);
        var hasVal = buf[i] !== null;
        var isFront = i === front;
        var isRear = i === rear;
        var isAct = i === activeSlot;

        var fill = hasVal ? 'var(--primary-soft)' : 'var(--bg-surface)';
        var stroke = isAct ? 'var(--good-text)' : (hasVal ? 'var(--primary)' : 'var(--border-strong)');
        var sw = isAct || isFront || isRear ? '2.8' : '1.8';

        svgParts.push('<circle cx="' + sx.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="24" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '" />');
        svgParts.push('<text x="' + sx.toFixed(1) + '" y="' + (sy - 4).toFixed(1) + '" text-anchor="middle" fill="var(--text-main)" font-size="13" font-weight="700" font-family="var(--font-mono)">' + (hasVal ? CSLab.escapeHtml(buf[i]) : '-') + '</text>');
        svgParts.push('<text x="' + sx.toFixed(1) + '" y="' + (sy + 12).toFixed(1) + '" text-anchor="middle" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">[' + i + ']</text>');

        if (isFront || isRear) {
          var lx = cx + (rRing + 38) * Math.cos(angle);
          var ly = cy + (rRing + 38) * Math.sin(angle);
          var labelTxt = isFront && isRear ? 'F & R' : (isFront ? 'FRONT' : 'REAR');
          var labelCol = isFront ? 'var(--good-text)' : 'var(--accent)';
          svgParts.push('<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" dominant-baseline="central" fill="' + labelCol + '" font-size="10.5" font-weight="700" font-family="var(--font-mono)">' + labelTxt + '</text>');
        }
      }

      var arrCells = [];
      for (var j = 0; j < CAP; j++) {
        var empty = buf[j] === null;
        var cls = 'mem-cell' + (empty ? ' empty' : '') + (j === activeSlot ? ' found' : '');
        var pTags = '';
        if (j === front) pTags += '<span class="mem-ptr-tag">F</span>';
        if (j === rear) pTags += '<span class="mem-ptr-tag rear">R</span>';
        arrCells.push(
          '<div class="' + cls + '" style="width:66px;">' +
            '<div class="mem-idx">[' + j + ']</div>' +
            '<div class="mem-val">' + (empty ? '空' : CSLab.escapeHtml(buf[j])) + '</div>' +
            '<div class="mem-addr">' + (pTags || toHex(0x1000 + j * 4)) + '</div>' +
          '</div>'
        );
      }

      stage.innerHTML = (
        metrics +
        '<div class="viz-split">' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>逻辑环形视图（顺时针取模）</span></div>' +
            '<svg class="svg-stage" width="320" height="296" viewBox="0 0 320 296">' + svgParts.join('') + '</svg>' +
          '</div>' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>物理底层一维数组（与左侧环形槽位实时同步）</span></div>' +
            '<div class="mem-grid">' + arrCells.join('') + '</div>' +
            '<div class="memory-callout" style="margin-top:14px;"><strong>提示：</strong>物理上依然是一块连续一维数组！只是下标加 1 时执行 <code>% 8</code>，走到 <code>[7]</code> 的下一格会自动绕回到 <code>[0]</code>。</div>' +
          '</div>' +
        '</div>'
      );
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          buf: buf,
          front: front,
          rear: rear,
          size: size,
          activeSlot: activeSlot,
          logState: logState
        };
      },
      restore: function (s) {
        buf = s.buf;
        front = s.front;
        rear = s.rear;
        size = s.size;
        activeSlot = s.activeSlot;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#cqEnqBtn').addEventListener('click', function () {
      if (size === CAP) {
        setLog('循环队列已真满（size == 8）！请先出队腾出空间。', '队满', 'danger');
        return;
      }
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        var writeIdx = rear;
        buf[writeIdx] = val;
        rear = (rear + 1) % CAP;
        size += 1;
        activeSlot = writeIdx;
        valIn.value = String(val + 10);
        setLog('写入 buf[' + writeIdx + '] = ' + val + '，rear 更新为 (' + writeIdx + ' + 1) % ' + CAP + ' = ' + rear + '。', '入队 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#cqDeqBtn').addEventListener('click', function () {
      if (size === 0) {
        setLog('循环队列为空，无法出队。', '空队', 'warn');
        return;
      }
      runner.recordInstant(function () {
        var readIdx = front;
        var val = buf[readIdx];
        buf[readIdx] = null;
        front = (front + 1) % CAP;
        size -= 1;
        activeSlot = readIdx;
        setLog('取出 buf[' + readIdx + '] = ' + val + '，front 更新为 (' + readIdx + ' + 1) % ' + CAP + ' = ' + front + '（槽位 [' + readIdx + '] 可立即复用）。', '出队 O(1)', 'warn');
        render();
      });
    });

    host.querySelector('#cqPeekBtn').addEventListener('click', function () {
      if (size === 0) {
        setLog('循环队列为空。', '空队', 'warn');
        return;
      }
      runner.recordInstant(function () {
        activeSlot = front;
        setLog('队头元素位于 buf[' + front + '] = ' + buf[front] + '。', 'O(1)', 'success');
        render();
      });
    });

    host.querySelector('#cqWrapDemoBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        buf = [null, null, null, 40, 50, 60, 70, null];
        front = 3; rear = 7; size = 4; activeSlot = -1;
        setLog('初始 front=3, rear=7，槽位 [0][1][2] 均为已释放的空位...', '准备演示');
        render();
        if (!(await runner.sleep(520, tok))) return;

        var inserts = [80, 90, 100];
        for (var i = 0; i < inserts.length; i++) {
          var idx = rear;
          buf[idx] = inserts[i];
          rear = (rear + 1) % CAP;
          size += 1;
          activeSlot = idx;
          var msg = idx === 7
            ? '写入 buf[7] = ' + inserts[i] + ' → rear = (7 + 1) % 8 = 0，成功绕回数组开头！'
            : '复用前端空槽 buf[' + idx + '] = ' + inserts[i] + '，rear = ' + rear + '。';
          setLog(msg, '环形绕回', 'success');
          render();
          if (i < inserts.length - 1) {
            if (!(await runner.sleep(520, tok))) return;
          }
        }
      });
    });

    host.querySelector('#cqResetBtn').addEventListener('click', function () {
      runner.start();
      buf = [10, 20, 30, 40, null, null, null, null];
      front = 0; rear = 4; size = 4; activeSlot = -1; valIn.value = '50';
      setLog('已重置循环队列。', '就绪');
      render();
    });

    setLog('点击【演示指针取模绕回】可观察 rear 如何从 [7] 顺利绕回 [0] 复用前端空间。', 'Ring Buffer');
    render();
    return { destroy: function () { runner.destroy(); } };
  }

  function mountLinkedQueue(host, helpers) {
    var front = null;
    var rear = null;
    var log = '试着清空队列，再重新入队。观察两个指针如何变化。';
    host.innerHTML =
      '<div class="viz-toolbar"><div class="viz-toolbar-group">' +
      '<input id="linkedQueueValue" class="input-sm" type="text" value="D" maxlength="12" aria-label="入队值" style="width:84px;" />' +
      '<button id="linkedQueueEnq" class="btn btn-primary btn-sm" type="button">入队 enqueue</button>' +
      '<button id="linkedQueueDeq" class="btn btn-danger btn-sm" type="button">出队 dequeue</button>' +
      '<button id="linkedQueuePeek" class="btn btn-sm" type="button">查看队头</button>' +
      '<button id="linkedQueueReset" class="btn btn-sm" type="button">重置</button></div></div>' +
      '<div id="linkedQueueStage" class="viz-stage"></div><p id="linkedQueueLog" class="viz-step-log" role="status"></p>';
    var input = host.querySelector('#linkedQueueValue');
    var stage = host.querySelector('#linkedQueueStage');
    var output = host.querySelector('#linkedQueueLog');

    function append(value) {
      var node = { value: value, next: null };
      if (rear) rear.next = node;
      else front = node;
      rear = node;
    }

    function items() {
      var list = [];
      for (var node = front; node; node = node.next) list.push(node.value);
      return list;
    }

    function refill(values) {
      front = rear = null;
      values.forEach(append);
    }

    function render() {
      var values = items();
      stage.innerHTML = '<div class="viz-subpanel-title">逻辑出队顺序（队头 → 队尾）</div><p>' +
        (values.length ? CSLab.escapeHtml(values.join(' → ')) : '空队列') + '</p>' +
        '<div class="viz-subpanel-title">节点链接（展示链接关系，不代表连续内存）</div>' +
        (values.length ? '<div class="mem-grid">' + values.map(function (value, i) {
          var tag = i === 0 ? 'front' : '';
          if (i === values.length - 1) tag += tag ? ' / rear' : 'rear';
          return '<div class="mem-cell"><div class="mem-idx">' + tag + '</div><div class="mem-val">' +
            CSLab.escapeHtml(value) + '</div><div class="mem-addr">' + (i === values.length - 1 ? 'next → null' : 'next →') + '</div></div>';
        }).join('') + '</div>' : '<p><code>front = null</code>，<code>rear = null</code>。</p>');
      output.textContent = log;
    }

    var runner = helpers.createRunner({
      capture: function () { return { values: items(), log: log }; },
      restore: function (s) { refill(s.values); log = s.log; render(); }
    });

    host.querySelector('#linkedQueueEnq').addEventListener('click', function () {
      var value = input.value.trim();
      if (!value) { log = '先输入一个值。'; render(); return; }
      runner.recordInstant(function () {
        var wasEmpty = !front;
        append(value);
        log = wasEmpty ? '原队列为空，front 和 rear 都指向新节点 ' + value + '。' :
          '让旧尾节点的 next 指向 ' + value + '，再更新 rear。';
        render();
      });
    });
    host.querySelector('#linkedQueueDeq').addEventListener('click', function () {
      if (!front) { log = '队列为空，不能出队。'; render(); return; }
      runner.recordInstant(function () {
        var value = front.value;
        front = front.next;
        if (!front) rear = null;
        log = '出队：' + value + '。' + (front ? 'front 移到 ' + front.value + '。' : '队列已清空，front 和 rear 都置空。');
        render();
      });
    });
    host.querySelector('#linkedQueuePeek').addEventListener('click', function () {
      log = front ? '队头是 ' + front.value + '，查看不会删除节点。' : '队列为空，没有队头。';
      render();
    });
    host.querySelector('#linkedQueueReset').addEventListener('click', function () {
      runner.start();
      refill(['A', 'B', 'C']);
      input.value = 'D';
      log = '已重置；试着清空队列，再重新入队。';
      render();
    });

    refill(['A', 'B', 'C']);
    render();
    return { destroy: function () { runner.destroy(); } };
  }

  CSLab.registerVisualizer('queue', function (host, helpers) {
    if (helpers.initialSubmode === 'circular') return mountCircularQueue(host, helpers);
    if (helpers.initialSubmode === 'linked') return mountLinkedQueue(host, helpers);
    return mountLinearQueue(host, helpers);
  });

  // ==================== 7. 双向队列 ====================
  CSLab.registerVisualizer('deque', function (host, helpers) {
    var CAP = 8;
    var buf = [null, null, 20, 30, 40, null, null, null];
    var front = 2;
    var rear = 5;
    var size = 3;
    var activeSlot = -1;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="dqVal" class="input-sm" type="number" value="10" style="width:72px;" />' +
          '<button id="dqPushFrontBtn" class="btn btn-primary btn-sm" type="button">← 左端入队 pushFront</button>' +
          '<button id="dqPushBackBtn" class="btn btn-primary btn-sm" type="button">右端入队 pushBack →</button>' +
          '<button id="dqPopFrontBtn" class="btn btn-danger btn-sm" type="button">左端出队 popFront</button>' +
          '<button id="dqPopBackBtn" class="btn btn-danger btn-sm" type="button">右端出队 popBack</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<button id="dqResetBtn" class="btn btn-sm" type="button">重置</button>' +
      '</div>' +
      '<div class="viz-stage" id="dqStage"></div>' +
      '<div class="viz-step-log" id="dqLog"></div>'
    );

    var stage = host.querySelector('#dqStage');
    var logEl = host.querySelector('#dqLog');
    var valIn = host.querySelector('#dqVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function getLogicalItems() {
      var list = [];
      for (var k = 0; k < size; k++) {
        list.push(buf[(front + k) % CAP]);
      }
      return list;
    }

    function render() {
      var items = getLogicalItems();
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">size: <strong>' + size + ' / ' + CAP + '</strong></span>' +
          '<span class="metric-chip">front: <strong>' + front + '</strong></span>' +
          '<span class="metric-chip">rear (下一尾空位): <strong>' + rear + '</strong></span>' +
        '</div>'
      );

      var trackHtml = items.map(function (v, idx) {
        var cls = 'queue-item';
        if (idx === 0) cls += ' front';
        else if (idx === items.length - 1) cls += ' rear';
        return '<div class="' + cls + '">' + CSLab.escapeHtml(v) + '</div>';
      }).join('');

      var arrCells = [];
      for (var i = 0; i < CAP; i++) {
        var empty = buf[i] === null;
        var cls = 'mem-cell' + (empty ? ' empty' : '') + (i === activeSlot ? ' found' : '');
        var tags = '';
        if (i === front) tags += '<span class="mem-ptr-tag">front</span>';
        if (i === rear) tags += '<span class="mem-ptr-tag rear">rear</span>';
        arrCells.push(
          '<div class="' + cls + '" style="width:72px;">' +
            '<div class="mem-idx">[' + i + ']</div>' +
            '<div class="mem-val">' + (empty ? '空' : CSLab.escapeHtml(buf[i])) + '</div>' +
            '<div class="mem-addr">' + (tags || toHex(0x1000 + i * 4)) + '</div>' +
          '</div>'
        );
      }

      stage.innerHTML = (
        metrics +
        '<div class="viz-subpanel-title"><span>逻辑双向通道（左端 FRONT 与右端 REAR 均可 O(1) 进出）</span></div>' +
        '<div class="queue-track">' +
          '<span class="queue-end-tag">⇄ 左端 FRONT</span>' +
          (trackHtml || '<span style="color:var(--text-muted);font-size:12px;">双端队列为空</span>') +
          '<span class="queue-end-tag" style="margin-left:auto;">右端 REAR ⇄</span>' +
        '</div>' +
        '<div class="viz-subpanel-title"><span>底层环形数组映射（pushFront 先退格再写：(front - 1 + 8) % 8）</span></div>' +
        '<div class="mem-grid">' + arrCells.join('') + '</div>'
      );
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          buf: buf,
          front: front,
          rear: rear,
          size: size,
          activeSlot: activeSlot,
          logState: logState
        };
      },
      restore: function (s) {
        buf = s.buf;
        front = s.front;
        rear = s.rear;
        size = s.size;
        activeSlot = s.activeSlot;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#dqPushFrontBtn').addEventListener('click', function () {
      if (size === CAP) { setLog('双端队列已满 (capacity=8)！', '队满', 'danger'); return; }
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        var oldF = front;
        front = (front - 1 + CAP) % CAP;
        buf[front] = val;
        size += 1;
        activeSlot = front;
        setLog('pushFront(' + val + ')：front 先逆时针退一格 (' + oldF + ' - 1 + 8) % 8 = ' + front + '，再写入值。', '左端入队 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#dqPushBackBtn').addEventListener('click', function () {
      if (size === CAP) { setLog('双端队列已满 (capacity=8)！', '队满', 'danger'); return; }
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        var writeIdx = rear;
        buf[writeIdx] = val;
        rear = (rear + 1) % CAP;
        size += 1;
        activeSlot = writeIdx;
        setLog('pushBack(' + val + ')：先写入 buf[' + writeIdx + ']，再令 rear 顺时针进一格至 ' + rear + '。', '右端入队 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#dqPopFrontBtn').addEventListener('click', function () {
      if (size === 0) { setLog('双端队列为空！', '空队', 'warn'); return; }
      runner.recordInstant(function () {
        var oldF = front;
        var val = buf[oldF];
        buf[oldF] = null;
        front = (front + 1) % CAP;
        size -= 1;
        activeSlot = oldF;
        setLog('popFront()：弹出 buf[' + oldF + '] = ' + val + '，front 顺时针进至 ' + front + '。', '左端出队 O(1)', 'warn');
        render();
      });
    });

    host.querySelector('#dqPopBackBtn').addEventListener('click', function () {
      if (size === 0) { setLog('双端队列为空！', '空队', 'warn'); return; }
      runner.recordInstant(function () {
        rear = (rear - 1 + CAP) % CAP;
        var val = buf[rear];
        buf[rear] = null;
        size -= 1;
        activeSlot = rear;
        setLog('popBack()：rear 先回退到最后元素位 [' + rear + ']，弹出值 ' + val + '。', '右端出队 O(1)', 'warn');
        render();
      });
    });

    host.querySelector('#dqResetBtn').addEventListener('click', function () {
      runner.start();
      buf = [null, null, 20, 30, 40, null, null, null];
      front = 2; rear = 5; size = 3; activeSlot = -1; valIn.value = '10';
      setLog('已重置双向队列。', '就绪');
      render();
    });

    setLog('两端均可 O(1) 增删，观察 pushFront 与 pushBack 操作底层指针时的对称规律。', 'Deque');
    render();
    return { destroy: function () { runner.destroy(); } };
  });
})(window);

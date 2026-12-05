(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  var linearTopics = [
    {
      domainId: 'data-structures',
      category: '线性结构',
      id: 'array',
      name: '动态数组',
      enName: 'Dynamic Array / Vector',
      badge: 'O(1) 访问',
      summary: '在连续内存块中依次存放同类型元素，支持按数字下标瞬间定位，并在容量不足时自动向系统申请更大空间并整体搬迁。',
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
        { title: '构建其它高级结构的基础底座', tag: '底层基石', why: '栈、循环队列、二叉堆、哈希表桶数组底层都优先依赖连续数组。', example: 'C++ std::stack 默认底层封装的是 deque/vector，堆几乎全用一维数组。' },
        { title: '二分查找与排序算法载体', tag: '算法竞赛', why: '二分查找要求 O(1) 跳跃到中点 mid，链表无法做到 O(1) 随机访问。', example: 'std::sort 与 sorted() 均要求随机访问或连续序列。' }
      ],
      keyTakeaway: '连续内存换来 O(1) 下标秒查和超高缓存性能，代价是中间增删要“集体挪窝”。',
      pitfalls: [
        '在循环遍历数组的同时执行删除/插入操作，容易导致下标错位跳过元素或越界崩溃。',
        '以为动态数组每次 append 都要重新分配内存——实际上按倍数扩容把单次搬迁成本均摊成了 O(1)。'
      ]
    },

    {
      domainId: 'data-structures',
      category: '线性结构',
      id: 'singly-linked-list',
      name: '单向链表',
      enName: 'Singly Linked List',
      badge: '指针串联',
      summary: '每个节点独立申请离散内存，通过节点内部的 next 指针把分散的数据串联成一条单向链条。',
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
      domainId: 'data-structures',
      category: '线性结构',
      id: 'doubly-linked-list',
      name: '双向链表',
      enName: 'Doubly Linked List',
      badge: '双向穿梭',
      summary: '每个节点同时持有前驱 prev 和后继 next 两个指针，支持双向遍历以及拿到节点引用后的 O(1) 原地删除。',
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
      domainId: 'data-structures',
      category: '线性结构',
      id: 'stack',
      name: '栈',
      enName: 'Stack (LIFO)',
      badge: '后进先出',
      summary: '只允许在一端（栈顶 Top）进行插入和删除操作的受限线性表，遵循“后进先出（Last-In, First-Out）”原则。',
      memoryModel: '栈是一种逻辑受限容器（适配器），底层通常使用动态数组（顺序栈）或链表（链栈）存储。顺序栈只需维护一个栈顶索引 top（初始为 -1 或指向下一空位）：入栈时写入栈顶并递增 top；出栈时递减 top。因为只操作最末端，push/pop/peek 全部严格 O(1)。',
      complexity: {
        access: { text: '仅栈顶 O(1)', level: 'ok' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: 'O(1)', level: 'good' },
        delete: { text: 'O(1)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: '不提供按中间下标访问的接口（如果允许任意访问就退化成普通数组了）。'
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
      domainId: 'data-structures',
      category: '线性结构',
      id: 'queue',
      name: '普通队列',
      enName: 'Queue (FIFO)',
      badge: '先进先出',
      summary: '只允许在一端（队尾 Rear）插入、另一端（队头 Front）删除的线性表，遵循“先进先出（First-In, First-Out）”。',
      memoryModel: '逻辑上像单行排队通道。如果直接用固定长度的一维顺序数组实现普通队列：front 指向队头，rear 指向下一个空位。每次出队 front++、入队 rear++，两个指针只增不减。很快就会发生“假溢出”——数组前面明明空出了大量位置，但 rear 已经顶到数组右边界无法再入队！这正是工程中必须引入“循环队列”或链式队列的原因。',
      complexity: {
        access: { text: '仅队头 O(1)', level: 'ok' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: 'O(1)', level: 'good' },
        delete: { text: 'O(1)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: '若使用 Python 普通 list.pop(0) 出队会变成 O(n)，必须用 collections.deque。'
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
      keyTakeaway: '先来先办（FIFO），但用定长普通数组实现会遇“假溢出”，实战务必用循环队列或 deque。',
      pitfalls: [
        'Python 里直接写 q = [] 然后 q.pop(0)，数据上万后性能暴跌。',
        '链式队列当最后一个元素出队时，忘记同时把 rear 指针置空，导致悬空野指针。'
      ]
    },

    {
      domainId: 'data-structures',
      category: '线性结构',
      id: 'circular-queue',
      name: '循环队列',
      enName: 'Circular Queue / Ring Buffer',
      badge: '取模复用',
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
        header: '手写 / 固定数组 RingBuffer',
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
    },

    {
      domainId: 'data-structures',
      category: '线性结构',
      id: 'deque',
      name: '双向队列',
      enName: 'Deque (Double-Ended Queue)',
      badge: '双端 O(1)',
      summary: '两端都是开口的线性容器，既可以在队头也可以在队尾以 O(1) 时间执行入队与出队，是栈和队列的超集。',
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
  ];

  linearTopics.forEach(function (topic) {
    CSLab.registerTopic(topic);
  });
})(window);

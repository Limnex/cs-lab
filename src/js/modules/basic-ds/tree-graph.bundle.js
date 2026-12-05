(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  [
    {
      ...CSLab.getTopicIndexEntry('general-tree'),
      id: 'general-tree',
      code: 'T09',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'template-only',
      bundleId: 'basic-ds-tree-graph',
      memoryModel: '由于普通树每个节点的孩子数量不固定，工程中有两种经典底层存法：1) 孩子表示法：每个节点存一个动态数组 vector<Node*> children 指向全部直接下属；2) 左孩子右兄弟表示法（LCRS, Left-Child Right-Sibling）：每个节点固定只带两个指针 [firstChild | nextSibling]，巧妙地把任意多叉树等价转换成一棵二叉树来统一存储。',
      complexity: {
        access: { text: 'O(n)', level: 'warn' },
        search: { text: 'O(n)', level: 'warn' },
        insert: { text: '挂接已知父节点 O(1)', level: 'good' },
        delete: { text: '删子树 O(k)', level: 'ok' },
        space: { text: 'O(n)', level: 'ok' },
        note: '主要概念：根节点(Root)、叶节点(Leaf，度为0)、节点的度(直接子节点数)、树高度(最大层深)。'
      },
      cpp: {
        noStdlibNotice: 'C++ STL 没有直接可用的通用多叉树封装。',
        underlyingHeaders: ['<cassert>', '<iostream>', '<vector>'],
        templateCode:
`#include <cassert>
#include <iostream>
#include <vector>

// 技巧：左孩子右兄弟表示法（LCRS），将任意多叉树统一存为固定两指针的二叉树结构
struct LCRSNode {
    int val;
    LCRSNode* firstChild = nullptr;  // 指向我的大儿子
    LCRSNode* nextSibling = nullptr; // 指向我的下一个亲兄弟
    explicit LCRSNode(int v) : val(v) {}
};

void addChild(LCRSNode* parent, LCRSNode* child) {
    if (!parent->firstChild) {
        parent->firstChild = child;
    } else {
        LCRSNode* cur = parent->firstChild;
        while (cur->nextSibling) cur = cur->nextSibling;
        cur->nextSibling = child;
    }
}

void traverseLCRS(LCRSNode* node) {
    if (!node) return;
    std::cout << node->val << " ";
    traverseLCRS(node->firstChild);  // 先走孩子
    traverseLCRS(node->nextSibling); // 再走兄弟
}

int main() {
    LCRSNode root(1), first(2), second(3), grandchild(4);
    addChild(&root, &first);
    addChild(&root, &second);
    addChild(&first, &grandchild);

    assert(root.firstChild == &first && first.nextSibling == &second);
    assert(first.firstChild == &grandchild && second.nextSibling == nullptr);
    traverseLCRS(&root);  // 先根遍历: 1 2 4 3
    return 0;
}`,
        tips: [
          '多叉树没有“中序遍历”！因为孩子数量不固定，无法定义“左完再根再右”，所以普通树只有先根、后根和层序遍历。',
          '释放动态 new 出来的多叉树节点时，必须使用“后根遍历”（先递归 delete 所有孩子，最后 delete 自己）。'
        ]
      },
      python: {
        noStdlibNotice: 'Python 标准库没有直接可用的通用多叉树封装。',
        underlyingHeaders: ['list（内置类型）'],
        templateCode:
`class LCRSNode:
    """左孩子右兄弟表示法（Left-Child Right-Sibling）"""
    def __init__(self, val: int) -> None:
        self.val = val
        self.first_child = None
        self.next_sibling = None

    def add_child(self, child: "LCRSNode") -> None:
        if self.first_child is None:
            self.first_child = child
        else:
            cur = self.first_child
            while cur.next_sibling:
                cur = cur.next_sibling
            cur.next_sibling = child

    def to_children_list(self) -> list:
        res = []
        cur = self.first_child
        while cur:
            res.append(cur.val)
            cur = cur.next_sibling
        return res

if __name__ == "__main__":
    root = LCRSNode(1)
    first = LCRSNode(2)
    second = LCRSNode(3)
    root.add_child(first)
    root.add_child(second)
    first.add_child(LCRSNode(4))

    assert root.to_children_list() == [2, 3]
    assert first.to_children_list() == [4]
    assert second.to_children_list() == []`,
        tips: [
          '千万别把默认参数写成 def __init__(self, children=[])！Python 可变默认参数会让所有树节点共享同一个列表，务必在函数体里写 self.children = []。',
          '计算目录总大小、表达式求值等“先子后父”汇聚结果的问题，首选后根遍历（Post-order）。'
        ]
      },
      scenarios: [
        { title: '操作系统文件系统与目录树', tag: '系统设计', why: '文件夹套文件夹或文件，天生是深度不限的层级多叉树。', example: 'Windows Explorer 文件夹树、Linux /etc/usr 目录树。' },
        { title: '浏览器网页 DOM 树与 UI 组件树', tag: '前端开发', why: 'HTML 标签嵌套形成严格父子关系，样式继承与事件冒泡沿树路径传递。', example: '<html> -> <body> -> <div> -> <button>、React 虚拟 DOM。' },
        { title: '编译器抽象语法树（AST）', tag: '编译原理', why: '函数体包含多条语句，语句包含多层子表达式，呈树状层级展开。', example: 'Babel / Clang / Python ast 模块解析源码。' },
        { title: '企业组织架构与后台权限菜单树', tag: '企业应用', why: '部门与子部门、一级菜单与多级子菜单一一对应。', example: '公司部门架构图、JSON/XML 解析树、游戏技能树。' }
      ],
      keyTakeaway: '一对多的家谱树：可按“每人手里记一串娃（孩子表示法）”，也可“长子拉着弟妹手（左孩子右兄弟）”。',
      pitfalls: [
        '硬给多叉树写“中序遍历”，或把普通树当成二叉搜索树以为默认自带大小排序。',
        '不小心把子节点的指针指回祖先节点，树就变成了带环图，导致递归遍历无限死循环。'
      ]
    },

    {
      ...CSLab.getTopicIndexEntry('binary-tree'),
      memoryModel: '链式节点保存值、left 和 right 两个子指针，空指针表示缺失孩子。顺序存储将根放在下标 1，节点 i 的左右孩子放在 2i 与 2i+1。完全二叉树占满 1..n，稀疏树对应的数组会留下空洞。',
      complexity: {
        access: { text: '数组 O(1) / 链式沿路径 O(h)', level: 'ok' },
        search: { text: '无序树查值 O(n)', level: 'warn' },
        insert: { text: '已定位父节点 O(1)', level: 'good' },
        delete: { text: '释放子树 O(k)', level: 'ok' },
        space: { text: '链式 O(n) / 顺序 O(最大下标)', level: 'ok' },
        note: 'h 是树高，k 是待删除子树的大小。完整遍历需 O(n) 时间。DFS 的调用栈或显式栈为 O(h)，BFS 队列为 O(最大层宽)。'
      },
      cpp: {
        noStdlibNotice: 'C++ STL 无直接开箱可用的普通二叉树封装。',
        underlyingHeaders: ['<vector>', '<queue>', '<utility>', '<cassert>'],
        templateCode:
`#include <cassert>
#include <queue>
#include <utility>
#include <vector>

struct Node {
    int value;
    const Node* left = nullptr;
    const Node* right = nullptr;
};

enum Order { PRE, IN, POST };

void recursive(const Node* node, Order order, std::vector<int>& out) {
    if (!node) return;
    if (order == PRE) out.push_back(node->value);
    recursive(node->left, order, out);
    if (order == IN) out.push_back(node->value);
    recursive(node->right, order, out);
    if (order == POST) out.push_back(node->value);
}

std::vector<int> iterative(const Node* root, Order order) {
    // phase 0/1/2 对应处理两个孩子之前、之间和之后。
    std::vector<std::pair<const Node*, int>> stack{{root, 0}};
    std::vector<int> out;
    while (!stack.empty()) {
        auto [node, phase] = stack.back();
        stack.pop_back();
        if (!node) continue;
        if (phase == order) out.push_back(node->value);
        if (phase < 2) {
            stack.emplace_back(node, phase + 1);
            stack.emplace_back(phase == 0 ? node->left : node->right, 0);
        }
    }
    return out;
}

std::vector<int> level_order(const Node* root) {
    std::queue<const Node*> queue;
    std::vector<int> out;
    if (root) queue.push(root);
    while (!queue.empty()) {
        const Node* node = queue.front();
        queue.pop();
        out.push_back(node->value);
        if (node->left) queue.push(node->left);
        if (node->right) queue.push(node->right);
    }
    return out;
}

int main() {
    const Node left{8}, right{2}, root{5, &left, &right};
    bool same = true;
    for (Order order : {PRE, IN, POST}) {
        std::vector<int> out;
        recursive(&root, order, out);
        same = same && out == iterative(&root, order);
    }
    assert(same);
    assert((iterative(&root, IN) == std::vector<int>{8, 5, 2}));
    assert((level_order(&root) == std::vector<int>{5, 8, 2}));
    return 0;
}`,
        tips: ['链式实现里先判空再解引用。当前示例使用局部节点，须保证它们比指针的使用时间更长。', '从 1 开始的顺序表保留 0 号槽。根从 0 开始时，孩子公式应改为 2i+1、2i+2。']
      },
      python: {
        noStdlibNotice: 'Python 标准库无直接开箱可用的普通二叉树封装。',
        underlyingHeaders: ['dataclasses.dataclass', 'collections.deque', 'list'],
        templateCode:
`from collections import deque
from dataclasses import dataclass
from typing import Optional

@dataclass
class Node:
    value: int
    left: Optional["Node"] = None
    right: Optional["Node"] = None

def recursive(root: Optional[Node], order: int) -> list[int]:
    out = []
    def walk(node: Optional[Node]) -> None:
        if node is None:
            return
        if order == 0:
            out.append(node.value)
        walk(node.left)
        if order == 1:
            out.append(node.value)
        walk(node.right)
        if order == 2:
            out.append(node.value)
    walk(root)
    return out

def iterative(root: Optional[Node], order: int) -> list[int]:
    out, stack = [], [(root, 0)]
    while stack:
        node, phase = stack.pop()
        if node is None:
            continue
        if phase == order:
            out.append(node.value)
        if phase < 2:
            # 先压回当前帧，再压入孩子，孩子会先处理。
            stack.append((node, phase + 1))
            stack.append((node.left if phase == 0 else node.right, 0))
    return out

def level_order(root: Optional[Node]) -> list[int]:
    out = []
    queue = deque([root] if root else [])
    while queue:
        node = queue.popleft()
        out.append(node.value)
        if node.left:
            queue.append(node.left)
        if node.right:
            queue.append(node.right)
    return out

if __name__ == "__main__":
    root = Node(5, Node(8), Node(2))
    assert all(recursive(root, order) == iterative(root, order) for order in range(3))
    assert recursive(root, 2) == [8, 2, 5]
    assert level_order(root) == [5, 8, 2]`,
        tips: ['深度很大的树可能超过 Python 递归限制，可改用显式栈。', '层序遍历用 deque.popleft()，逐层取出队头节点。']
      },
      scenarios: [
        { title: '表达式求值', tag: '编译原理', why: '二元运算天然有左、右两个操作数，后序遍历先得到操作数。', example: '计算 (2 + 3) × 4 时先求左子树，再执行乘法。' },
        { title: '二叉堆的数组布局', tag: '优先队列', why: '完全二叉树可以连续占满下标，并通过公式直接定位父子节点。', example: '任务调度的最小堆进行下沉时访问 2i 与 2i+1。' },
        { title: '二分类规则推理', tag: '机器学习', why: '每个内部节点根据条件选择一个分支，叶子给出决策结果。', example: '根据阈值依次判断多个指标的二叉决策树。' }
      ],
      keyTakeaway: '前中后序由访问根的位置决定，层序靠队列，完全二叉树可用连续数组表示。',
      pitfalls: ['普通二叉树的中序结果没有排序保证。', '只有右孩子时必须保留左侧空槽，否则顺序下标映射会错位。', '显式栈后进先出，处理孩子前要先保存当前节点的返回阶段。']
    },

    {
      ...CSLab.getTopicIndexEntry('bst'),
      id: 'bst',
      code: 'T11',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-tree-graph',
      memoryModel: '每个节点结构为 [left | val | right]。插入或查找时从根节点出发，小就往左走、大就往右走，理想平衡状态下每步排除一半节点（树高 h = log n）。但若按严格递增序列连续插入，BST 会退化成一条单向斜链（树高退化为 n），因此实际工程库通常使用 AVL 树或红黑树自动旋转保持平衡。',
      complexity: {
        access: { text: '平均 O(log n)', level: 'ok' },
        search: { text: '均 O(log n) / 坏 O(n)', level: 'ok' },
        insert: { text: '均 O(log n) / 坏 O(n)', level: 'ok' },
        delete: { text: '均 O(log n) / 坏 O(n)', level: 'ok' },
        space: { text: 'O(n)', level: 'ok' },
        note: '经 AVL 或红黑树自平衡后，最坏时间复杂度可严格锁死在 O(log n)。'
      },
      cpp: {
        header: '#include <set> / <map>',
        container: 'std::set<T> / std::map<K, V>（底层红黑树）',
        apis: [
          ['s.insert(x)', '有序插入元素（自动去重）', 'O(log n)'],
          ['s.erase(x)', '按值删除元素', 'O(log n)'],
          ['s.find(x)', '查找元素（返回迭代器）', 'O(log n)'],
          ['s.lower_bound(x)', '查找第一个 >= x 的元素（核心范围查）', 'O(log n)'],
          ['s.upper_bound(x)', '查找第一个 > x 的元素', 'O(log n)']
        ],
        builtinCode:
`#include <cassert>
#include <iostream>
#include <set>

int main() {
    // C++ std::set 底层是自平衡二叉搜索树（红黑树）
    std::set<int> bst = {50, 30, 70, 20, 40};
    bst.insert(60);
    bst.erase(30);

    // 天然支持范围二分查询：找第一个 >= 45 的元素
    auto it = bst.lower_bound(45);
    if (it != bst.end()) std::cout << "第一个 >= 45 的值: " << *it << "\\n";

    std::cout << "中序有序遍历: ";
    for (int x : bst) std::cout << x << " ";
    assert(it != bst.end() && *it == 50);
    assert(bst.count(30) == 0 && bst.count(60) == 1);
    return 0;
}`,
        tips: [
          '当既要动态增删又要支持“找比 x 大的最小数 / 区间范围统计”时，哈希表做不到，必须选 std::set / std::map。',
          '若需允许重复元素，使用 std::multiset / std::multimap；注意 multiset.erase(x) 会删掉所有值为 x 的元素，只删一个要用 erase(s.find(x))。'
        ],
        customCode:
`#include <cassert>
struct TreeNode {
    int val;
    TreeNode* left = nullptr;
    TreeNode* right = nullptr;
    explicit TreeNode(int v) : val(v) {}
};

TreeNode* insertBST(TreeNode* root, int val) {
    if (!root) return new TreeNode(val);
    if (val < root->val) root->left = insertBST(root->left, val);
    else if (val > root->val) root->right = insertBST(root->right, val);
    return root;
}

TreeNode* deleteBST(TreeNode* root, int key) {
    if (!root) return nullptr;
    if (key < root->val) root->left = deleteBST(root->left, key);
    else if (key > root->val) root->right = deleteBST(root->right, key);
    else {
        if (!root->left)  { TreeNode* r = root->right; delete root; return r; }
        if (!root->right) { TreeNode* l = root->left;  delete root; return l; }
        // 左右子树均存在：找右子树最小后继顶替位置
        TreeNode* succ = root->right;
        while (succ->left) succ = succ->left;
        root->val = succ->val;
        root->right = deleteBST(root->right, succ->val);
    }
    return root;
}

int main() {
    TreeNode* root = insertBST(nullptr, 50);
    root = insertBST(root, 30);
    root = insertBST(root, 70);
    root = insertBST(root, 60);

    root = deleteBST(root, 50);  // 用右子树中的最小后继 60 替换根。
    assert(root->val == 60 && root->left->val == 30 && root->right->val == 70);
    assert(root->right->left == nullptr);

    root = deleteBST(root, 30);
    root = deleteBST(root, 70);
    root = deleteBST(root, 60);
    assert(root == nullptr);
    return 0;
}`
      },
      python: {
        header: '标准库无内置平衡 BST（常用 bisect + list 或 sortedcontainers）',
        container: 'bisect（静态/小规模）或手写 BSTNode',
        apis: [
          ['bisect.bisect_left(arr, x)', '在有序列表二分查找插入位', 'O(log n)'],
          ['bisect.insort(arr, x)', '二分定位并插入（移动元素为 O(n)）', 'O(n)'],
          ['手写 insert / delete', '教学与面试手写节点递归', '均 O(log n)'],
          ['中序遍历 inorder', '左 -> 根 -> 右，输出严格升序', 'O(n)']
        ],
        builtinCode:
`import bisect

# Python 标准库没有内建红黑树（set 是哈希集合）；小规模或静态有序常用 bisect
ordered = [20, 40, 50, 70]
bisect.insort(ordered, 60)  # 保持有序插入 60 -> [20, 40, 50, 60, 70]

idx = bisect.bisect_left(ordered, 45)
if idx < len(ordered):
    print("第一个 >= 45 的值:", ordered[idx])
print("当前有序序列:", ordered)

assert ordered == [20, 40, 50, 60, 70]
assert idx == 2 and ordered[idx] == 50`,
        tips: [
          'Python 很多人容易混淆：Python 的 set{} 是哈希表（无序 O(1)），不是 C++ 里基于红黑树的 std::set（有序 O(log n)）！',
          '工程上若需要 Python 版高性能有序树集合，常用第三方库 sortedcontainers.SortedList 或手动封装平衡树。'
        ],
        customCode:
`class BSTNode:
    def __init__(self, val: int) -> None:
        self.val = val
        self.left = None
        self.right = None

def insert_bst(root: BSTNode, val: int) -> BSTNode:
    if root is None:
        return BSTNode(val)
    if val < root.val:
        root.left = insert_bst(root.left, val)
    elif val > root.val:
        root.right = insert_bst(root.right, val)
    return root

def delete_bst(root: BSTNode, key: int) -> BSTNode:
    if root is None:
        return None
    if key < root.val:
        root.left = delete_bst(root.left, key)
    elif key > root.val:
        root.right = delete_bst(root.right, key)
    else:
        if root.left is None:
            return root.right
        if root.right is None:
            return root.left
        succ = root.right
        while succ.left:
            succ = succ.left
        root.val = succ.val
        root.right = delete_bst(root.right, succ.val)
    return root

if __name__ == "__main__":
    root = insert_bst(None, 50)
    for value in (30, 70, 60):
        root = insert_bst(root, value)

    root = delete_bst(root, 50)  # 用后继 60 替换根，并从原位置移除 60。
    assert (root.val, root.left.val, root.right.val) == (60, 30, 70)
    assert root.right.left is None

    root = delete_bst(root, 30)
    assert root.left is None`
      },
      scenarios: [
        { title: '动态有序集合与区间范围查询', tag: '核心应用', why: '既允许随时增删元素，又能 O(log n) 查区间 [L, R] 内的所有值。', example: '日程冲突检测（查最近空档）、商品价格区间筛选。' },
        { title: '数据库索引底座（演进为 B+ 树）', tag: '数据库', why: 'BST 是理解平衡多路搜索树（B 树 / B+ 树）的必修基础。', example: 'MySQL InnoDB 主键索引原理、SQLite 索引。' },
        { title: '内存字典与内核虚拟内存管理', tag: '系统内核', why: '以红黑树形式维护有序内存区间，增删极快且无需哈希扩容抖动。', example: 'Linux 进程调度 CFS 红黑树、C++ std::map。' },
        { title: '动态排名与前驱/后继查询', tag: '算法竞赛', why: '稍微记录子树 size 即可瞬间算出某数值在全集排第几名。', example: '实时排行榜名次查询、求最接近目标值的元素。' }
      ],
      keyTakeaway: '左小右大定规矩，中序遍历直接排好队；删双孩节点找“右子树最小后继”来顶班。',
      pitfalls: [
        '只检查“左孩子 < 根 < 右孩子”是不够的！必须保证“整个左子树全部节点 < 根 < 整个右子树全部节点”。',
        '按 1, 2, 3, 4, 5 升序依次插入普通 BST 会退化成单链表，查找直接变成 O(n)。'
      ]
    },

    {
      ...CSLab.getTopicIndexEntry('graph'),
      id: 'graph',
      code: 'T12',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'template-only',
      bundleId: 'basic-ds-tree-graph',
      memoryModel: '邻接表按源点存放邻居与权重，适合按点枚举出边。邻接矩阵用 V×V 数组直接查询一对顶点，空格表示无边，可存权重 0。链式前向星用 head[u] 定位第一条出边，沿 nxt[e] 遍历，to[e]、w[e] 分别存终点和权重。无向图对每条边保存两个方向的记录。',
      complexity: {
        access: { text: '判边 矩阵 O(1) / 表和前向星 O(deg)', level: 'ok' },
        search: { text: '遍历 O(V+E) / 矩阵 O(V²)', level: 'ok' },
        insert: { text: '已知合法弧 O(1) 均摊', level: 'good' },
        delete: { text: '矩阵 O(1) / 查链 O(deg)', level: 'ok' },
        space: { text: '表或前向星 O(V+E) / 矩阵 O(V²)', level: 'ok' },
        note: '复杂度分别针对独立实现。实验的增删操作从同一边集重建三种存储视图，便于核对结果。'
      },
      cpp: {
        noStdlibNotice: 'C++ STL 无通用图结构封装，可用 vector 与 optional 组织底层存储。',
        underlyingHeaders: ['<vector>', '<optional>', '<utility>', '<cassert>'],
        templateCode:
`#include <cassert>
#include <optional>
#include <utility>
#include <vector>

struct Graph {
    bool directed;
    std::vector<std::vector<std::optional<int>>> matrix;
    std::vector<std::vector<std::pair<int, int>>> adj;
    std::vector<int> head, to, nxt, w;

    Graph(int vertices, bool directed)
        : directed(directed),
          matrix(vertices, std::vector<std::optional<int>>(vertices)),
          adj(vertices), head(vertices, -1) {}

    bool add_edge(int u, int v, int weight = 1) {
        const int n = static_cast<int>(head.size());
        if (u < 0 || u >= n || v < 0 || v >= n || u == v || matrix[u][v].has_value()) return false;
        add_arc(u, v, weight);
        if (!directed) add_arc(v, u, weight);
        return true;
    }

    std::vector<std::pair<int, int>> star_neighbors(int u) const {
        std::vector<std::pair<int, int>> result;
        for (int e = head[u]; e != -1; e = nxt[e]) result.emplace_back(to[e], w[e]);
        return result;
    }

private:
    void add_arc(int u, int v, int weight) {
        matrix[u][v] = weight;
        adj[u].emplace_back(v, weight);
        // 新弧作为链头，nxt 保存添加前的链头下标。
        to.push_back(v);
        w.push_back(weight);
        nxt.push_back(head[u]);
        head[u] = static_cast<int>(to.size()) - 1;
    }
};

int main() {
    Graph graph(4, false);
    graph.add_edge(0, 1, 0);
    graph.add_edge(0, 2, -3);
    assert(graph.matrix[1][0] == 0 && !graph.matrix[0][3].has_value());
    assert((graph.adj[0] == std::vector<std::pair<int, int>>{{1, 0}, {2, -3}}));
    assert((graph.star_neighbors(0) == std::vector<std::pair<int, int>>{{2, -3}, {1, 0}} &&
            graph.star_neighbors(3).empty()));
    return 0;
}`,
        tips: ['空矩阵格用 std::nullopt，权重 0 仍表示一条边。', '前向星头插后，同一顶点的出边按逆插入顺序遍历。']
      },
      python: {
        noStdlibNotice: 'Python 标准库无通用图结构封装，可用 list 构造三种存储。',
        underlyingHeaders: ['list', 'typing.Optional'],
        templateCode:
`from typing import Optional

class Graph:
    def __init__(self, n: int, directed: bool) -> None:
        self.directed = directed
        self.matrix: list[list[Optional[int]]] = [[None] * n for _ in range(n)]
        self.adj: list[list[tuple[int, int]]] = [[] for _ in range(n)]
        self.head = [-1] * n
        self.to: list[int] = []
        self.nxt: list[int] = []
        self.w: list[int] = []

    def add_edge(self, u: int, v: int, weight: int = 1) -> bool:
        n = len(self.head)
        if not (0 <= u < n and 0 <= v < n) or u == v or self.matrix[u][v] is not None:
            return False
        self._add_arc(u, v, weight)
        if not self.directed:
            self._add_arc(v, u, weight)
        return True

    def _add_arc(self, u: int, v: int, weight: int) -> None:
        self.matrix[u][v] = weight
        self.adj[u].append((v, weight))
        self.to.append(v)
        self.nxt.append(self.head[u])
        self.w.append(weight)
        self.head[u] = len(self.to) - 1

    def star_neighbors(self, u: int) -> list[tuple[int, int]]:
        result = []
        edge = self.head[u]
        # -1 为链尾，必须先判断，避免访问 Python 的负下标。
        while edge != -1:
            result.append((self.to[edge], self.w[edge]))
            edge = self.nxt[edge]
        return result

if __name__ == "__main__":
    graph = Graph(4, directed=True)
    graph.add_edge(0, 1, 0)
    graph.add_edge(0, 2, -3)
    assert graph.matrix[0][1] == 0 and graph.matrix[1][0] is None
    assert graph.adj[0] == [(1, 0), (2, -3)]
    assert graph.star_neighbors(0) == [(2, -3), (1, 0)] and graph.star_neighbors(3) == []`,
        tips: ['为邻接矩阵逐行创建新列表，避免所有行共享同一个对象。', '无向边要加入两条方向相反的弧，带权时两弧使用相同权重。'],
        ecosystemRef: { library: 'NetworkX', apiHint: 'Graph / DiGraph', note: '可用于工程中的图建模和算法分析。' }
      },
      scenarios: [
        { title: '高德/谷歌地图导航与城市路网', tag: '地理信息', why: '路口是顶点，道路是带权重（距离/拥堵）的有向边。', example: 'Dijkstra / A* 最短路径规划、物流配送调度。' },
        { title: '社交网络关系与好友推荐', tag: '社交平台', why: '用户间互相关注构成复杂网状拓扑，“二度好友”就是 BFS 走两步。', example: '微博关注图谱、LinkedIn 人脉度数、知识图谱。' },
        { title: '任务依赖与课程先修（拓扑排序）', tag: '工程构建', why: '有向无环图（DAG）精准描述“必须先做 A 才能做 B”的依赖顺序。', example: 'Webpack/Vite 模块打包依赖图、Airflow 任务调度。' },
        { title: '互联网网页链接与 PageRank 权重', tag: '搜索引擎', why: '网页通过超链接互相指向，构成万亿级有向巨图。', example: '网页爬虫遍历、推荐系统协同过滤二部图。' }
      ],
      keyTakeaway: '矩阵直接判边，邻接表按顶点枚举，链式前向星以 head 定位出边并沿 nxt 串起同源弧。',
      pitfalls: [
        '无向边在三种存储中对应两条弧，两条弧的权重应一致。',
        '矩阵的无边标记应区别于权重 0。Python 还需为每一行创建独立列表。',
        '遍历前向星要在访问数组之前判定边下标是否为 -1，Python 中 -1 本身也是合法数组下标。',
        'BFS 在入队时标记顶点可以避免多个邻点重复将其入队。'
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

  // ==================== 8. 普通树 / 多叉树 ====================
  CSLab.registerVisualizer('general-tree', function (host, helpers) {
    var nextId = 10;
    var root = null;
    var selectedId = '1';
    var activeNodes = {}; // id -> 'active'|'found'|'warn'
    var storageView = 'children'; // 'children' | 'lcrs'
    var travSeq = [];
    var logState = { text: '', comp: '', tone: '' };

    function initDefault() {
      nextId = 10;
      root = {
        id: '1', label: 'Root',
        children: [
          {
            id: '2', label: 'A',
            children: [
              { id: '5', label: 'D', children: [] },
              { id: '6', label: 'E', children: [] }
            ]
          },
          { id: '3', label: 'B', children: [] },
          {
            id: '4', label: 'C',
            children: [
              { id: '7', label: 'F', children: [] }
            ]
          }
        ]
      };
      selectedId = '2';
      activeNodes = {};
      travSeq = [];
    }
    initDefault();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="gtLabel" class="input-sm" type="text" value="G" maxlength="6" style="width:74px;" placeholder="节点名" />' +
          '<button id="gtAddBtn" class="btn btn-primary btn-sm" type="button">添加子节点</button>' +
          '<button id="gtDelBtn" class="btn btn-danger btn-sm" type="button">删除选中子树</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="gtPreBtn" class="btn btn-accent btn-sm" type="button">先根遍历</button>' +
          '<button id="gtPostBtn" class="btn btn-accent btn-sm" type="button">后根遍历</button>' +
          '<button id="gtLvlBtn" class="btn btn-accent btn-sm" type="button">层序遍历</button>' +
          '<button id="gtResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="gtStage"></div>' +
      '<div class="viz-step-log" id="gtLog"></div>'
    );

    var stage = host.querySelector('#gtStage');
    var logEl = host.querySelector('#gtLog');
    var labelIn = host.querySelector('#gtLabel');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function analyzeTree(node, depth, parent) {
      var list = [];
      var maxDepth = depth;
      function walk(n, d, p) {
        if (d > maxDepth) maxDepth = d;
        list.push({ node: n, depth: d, parent: p });
        n.children.forEach(function (c) { walk(c, d + 1, n); });
      }
      walk(node, depth, parent);
      return { items: list, height: maxDepth + 1 };
    }

    function findEntry(node, id) {
      var info = analyzeTree(node, 0, null);
      return info.items.find(function (it) { return it.node.id === id; }) || info.items[0];
    }

    function layoutNary(node) {
      var xGap = 78;
      var yGap = 68;
      function measure(n) {
        if (!n.children.length) {
          n._w = 1;
          return 1;
        }
        var sum = 0;
        n.children.forEach(function (c) { sum += measure(c); });
        n._w = sum;
        return sum;
      }
      measure(node);

      var positions = [];
      var edges = [];
      function assign(n, leftX, depth) {
        var cx = (leftX + n._w / 2) * xGap;
        var cy = 36 + depth * yGap;
        positions.push({ node: n, x: cx, y: cy });
        var curLeft = leftX;
        n.children.forEach(function (c) {
          var childPos = assign(c, curLeft, depth + 1);
          edges.push({ x1: cx, y1: cy, x2: childPos.x, y2: childPos.y });
          curLeft += c._w;
        });
        return { x: cx, y: cy };
      }
      assign(node, 0, 0);
      var maxX = Math.max(420, node._w * xGap + 20);
      var info = analyzeTree(node, 0, null);
      var maxY = Math.max(210, info.height * yGap + 30);
      return { positions: positions, edges: edges, width: maxX, height: maxY };
    }

    function buildLCRS(naryNode) {
      if (!naryNode) return null;
      var bin = { id: naryNode.id, label: naryNode.label, firstChild: null, nextSibling: null };
      if (naryNode.children.length > 0) {
        bin.firstChild = buildLCRS(naryNode.children[0]);
        var cur = bin.firstChild;
        for (var i = 1; i < naryNode.children.length; i++) {
          cur.nextSibling = buildLCRS(naryNode.children[i]);
          cur = cur.nextSibling;
        }
      }
      return bin;
    }

    function layoutLCRS(lcrsRoot) {
      var idx = 0;
      var maxD = 0;
      var nodesPos = [];
      var edges = [];

      function assign(node, depth) {
        if (!node) return null;
        if (depth > maxD) maxD = depth;
        var leftRes = assign(node.firstChild, depth + 1);
        var myX = 36 + idx * 54;
        var myY = 34 + depth * 56;
        idx += 1;
        var rightRes = assign(node.nextSibling, depth + 1);

        nodesPos.push({ id: node.id, label: node.label, x: myX, y: myY });
        if (leftRes) edges.push({ x1: myX, y1: myY, x2: leftRes.x, y2: leftRes.y, kind: 'child' });
        if (rightRes) edges.push({ x1: myX, y1: myY, x2: rightRes.x, y2: rightRes.y, kind: 'sibling' });
        return { x: myX, y: myY };
      }
      assign(lcrsRoot, 0);
      return {
        nodes: nodesPos,
        edges: edges,
        width: Math.max(360, idx * 54 + 40),
        height: Math.max(190, (maxD + 1) * 56 + 24)
      };
    }

    function render() {
      var info = analyzeTree(root, 0, null);
      var selEntry = findEntry(root, selectedId);
      selectedId = selEntry.node.id;
      var selNode = selEntry.node;

      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">总节点数: <strong>' + info.items.length + '</strong></span>' +
          '<span class="metric-chip">树高: <strong>' + info.height + '</strong></span>' +
          '<span class="metric-chip">当前选中: <strong>' + CSLab.escapeHtml(selNode.label) + '</strong></span>' +
          '<span class="metric-chip">选中深度: <strong>' + selEntry.depth + '</strong></span>' +
          '<span class="metric-chip">度数(直接子数): <strong>' + selNode.children.length + '</strong></span>' +
          '<span class="metric-chip">类型: <strong>' + (selEntry.depth === 0 ? '根节点' : (selNode.children.length === 0 ? '叶节点' : '内部节点')) + '</strong></span>' +
        '</div>'
      );

      var layout = layoutNary(root);
      var edgesSvg = layout.edges.map(function (e) {
        return '<line class="svg-edge" x1="' + e.x1 + '" y1="' + e.y1 + '" x2="' + e.x2 + '" y2="' + e.y2 + '" />';
      }).join('');
      var nodesSvg = layout.positions.map(function (p) {
        var cls = 'svg-node';
        if (p.node.id === selectedId) cls += ' selected';
        if (activeNodes[p.node.id]) cls += ' ' + activeNodes[p.node.id];
        return (
          '<g class="' + cls + '" data-gt-node="' + CSLab.escapeHtml(p.node.id) + '" style="cursor:pointer;">' +
            '<circle cx="' + p.x + '" cy="' + p.y + '" r="20" />' +
            '<text class="node-label" x="' + p.x + '" y="' + p.y + '">' + CSLab.escapeHtml(p.node.label) + '</text>' +
          '</g>'
        );
      }).join('');

      var travHtml = travSeq.length
        ? '<div class="seq-strip"><strong>遍历顺序：</strong>' + travSeq.map(function (l) { return '<span class="seq-chip">' + CSLab.escapeHtml(l) + '</span>'; }).join('<span>→</span>') + '</div>'
        : '';

      var storageHtml = '';
      if (storageView === 'children') {
        var rows = info.items.map(function (it) {
          var ch = it.node.children.length
            ? it.node.children.map(function (c) { return '<span class="seq-chip">' + CSLab.escapeHtml(c.label) + '</span>'; }).join(' ')
            : '<span style="color:var(--text-muted);font-size:11px;">[] (叶节点)</span>';
          return '<tr' + (it.node.id === selectedId ? ' class="active"' : '') + '><td><strong>' + CSLab.escapeHtml(it.node.label) + '</strong></td><td>' + it.depth + '</td><td>' + it.node.children.length + '</td><td style="text-align:left;">' + ch + '</td></tr>';
        }).join('');
        storageHtml = (
          '<table class="adj-table">' +
            '<thead><tr><th>节点</th><th>深度</th><th>度</th><th style="text-align:left;">children[] 列表</th></tr></thead>' +
            '<tbody>' + rows + '</tbody>' +
          '</table>'
        );
      } else {
        var lcrsTree = buildLCRS(root);
        var lLayout = layoutLCRS(lcrsTree);
        var lEdges = lLayout.edges.map(function (e) {
          var col = e.kind === 'child' ? 'var(--primary)' : 'var(--accent)';
          var dash = e.kind === 'sibling' ? ' stroke-dasharray="5 3"' : '';
          return '<line x1="' + e.x1 + '" y1="' + e.y1 + '" x2="' + e.x2 + '" y2="' + e.y2 + '" stroke="' + col + '" stroke-width="2.2"' + dash + ' />';
        }).join('');
        var lNodes = lLayout.nodes.map(function (p) {
          var cls = 'svg-node' + (p.id === selectedId ? ' selected' : '');
          return (
            '<g class="' + cls + '">' +
              '<circle cx="' + p.x + '" cy="' + p.y + '" r="17" />' +
              '<text class="node-label" x="' + p.x + '" y="' + p.y + '" style="font-size:11.5px;">' + CSLab.escapeHtml(p.label) + '</text>' +
            '</g>'
          );
        }).join('');
        storageHtml = (
          '<div style="font-size:12px;margin-bottom:8px;color:var(--text-secondary);">' +
            '<span style="color:var(--primary);font-weight:700;">━ 左斜实线 = firstChild（长子）</span> &nbsp;&nbsp; ' +
            '<span style="color:var(--accent);font-weight:700;">┅ 右斜虚线 = nextSibling（右兄弟）</span>' +
          '</div>' +
          '<div class="svg-wrap"><svg class="svg-stage" width="' + lLayout.width + '" height="' + lLayout.height + '" viewBox="0 0 ' + lLayout.width + ' ' + lLayout.height + '">' + lEdges + lNodes + '</svg></div>'
        );
      }

      stage.innerHTML = (
        metrics +
        '<div class="svg-wrap"><svg class="svg-stage" width="' + layout.width + '" height="' + layout.height + '" viewBox="0 0 ' + layout.width + ' ' + layout.height + '">' + edgesSvg + nodesSvg + '</svg></div>' +
        travHtml +
        '<div class="viz-subpanel-title" style="margin-top:14px;">' +
          '<span>底层存储表示切换（点击任意树节点可选中它）</span>' +
          '<div class="segmented" id="gtStorageSeg">' +
            '<button type="button" class="seg-btn' + (storageView === 'children' ? ' active' : '') + '" data-st="children">孩子表示法</button>' +
            '<button type="button" class="seg-btn' + (storageView === 'lcrs' ? ' active' : '') + '" data-st="lcrs">左孩子右兄弟表示法 (LCRS)</button>' +
          '</div>' +
        '</div>' +
        '<div class="viz-panel">' + storageHtml + '</div>'
      );

      stage.querySelectorAll('[data-gt-node]').forEach(function (g) {
        g.addEventListener('click', function () {
          selectedId = g.getAttribute('data-gt-node');
          setLog('已选中节点 "' + findEntry(root, selectedId).node.label + '"，现在可为它添加子节点或删除该子树。', '节点选择');
          render();
        });
      });

      var seg = stage.querySelector('#gtStorageSeg');
      if (seg) {
        seg.querySelectorAll('.seg-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            storageView = btn.getAttribute('data-st');
            render();
          });
        });
      }
    }

    function stripTree(node) {
      return {
        id: node.id,
        label: node.label,
        children: node.children.map(stripTree)
      };
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          nextId: nextId,
          root: stripTree(root),
          selectedId: selectedId,
          activeNodes: activeNodes,
          travSeq: travSeq,
          logState: logState
        };
      },
      restore: function (s) {
        nextId = s.nextId;
        root = s.root;
        selectedId = s.selectedId;
        activeNodes = s.activeNodes || {};
        travSeq = s.travSeq || [];
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#gtAddBtn').addEventListener('click', function () {
      var info = analyzeTree(root, 0, null);
      if (info.items.length >= 16) {
        setLog('演示树节点上限为 16 个，请删除部分节点或重置。', '上限', 'warn');
        return;
      }
      runner.recordInstant(function () {
        activeNodes = {}; travSeq = [];
        var sel = findEntry(root, selectedId).node;
        var lbl = (labelIn.value || '').trim() || ('N' + nextId);
        var newNode = { id: String(nextId++), label: lbl, children: [] };
        sel.children.push(newNode);
        activeNodes[newNode.id] = 'found';
        labelIn.value = String.fromCharCode(65 + (nextId % 26));
        setLog('已为父节点 "' + sel.label + '" 挂载子节点 "' + lbl + '"。', '挂载 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#gtDelBtn').addEventListener('click', function () {
      var entry = findEntry(root, selectedId);
      if (!entry.parent) {
        setLog('不能删除根节点 Root，请选择其他子节点删除。', '保护根节点', 'warn');
        return;
      }
      runner.recordInstant(function () {
        activeNodes = {}; travSeq = [];
        var e = findEntry(root, selectedId);
        var victimLabel = e.node.label;
        e.parent.children = e.parent.children.filter(function (c) { return c.id !== e.node.id; });
        selectedId = e.parent.id;
        setLog('已删除以 "' + victimLabel + '" 为根的子树。', '子树移除', 'warn');
        render();
      });
    });

    function runTraversal(mode) {
      runner.run(async function (tok) {
        activeNodes = {};
        travSeq = [];
        var order = [];

        function pre(n) { order.push(n); n.children.forEach(pre); }
        function post(n) { n.children.forEach(post); order.push(n); }
        function lvl(n) {
          var q = [n];
          while (q.length) {
            var cur = q.shift();
            order.push(cur);
            cur.children.forEach(function (c) { q.push(c); });
          }
        }

        if (mode === 'pre') pre(root);
        else if (mode === 'post') post(root);
        else lvl(root);

        var modeTitle = mode === 'pre' ? '先根遍历 (根→孩子)' : (mode === 'post' ? '后根遍历 (孩子→根)' : '层序遍历 (BFS逐层)');
        for (var i = 0; i < order.length; i++) {
          var cur = order[i];
          activeNodes = {};
          for (var j = 0; j < i; j++) activeNodes[order[j].id] = 'found';
          activeNodes[cur.id] = 'active';
          travSeq.push(cur.label);
          setLog(modeTitle + '：访问节点 "' + cur.label + '"', '步骤 ' + (i + 1) + '/' + order.length);
          render();
          if (!(await runner.sleep(450, tok))) return;
        }
        activeNodes = {};
        order.forEach(function (n) { activeNodes[n.id] = 'found'; });
        setLog(modeTitle + ' 完成：' + travSeq.join(' → '), 'O(n)', 'success');
        render();
      });
    }

    host.querySelector('#gtPreBtn').addEventListener('click', function () { runTraversal('pre'); });
    host.querySelector('#gtPostBtn').addEventListener('click', function () { runTraversal('post'); });
    host.querySelector('#gtLvlBtn').addEventListener('click', function () { runTraversal('lvl'); });
    host.querySelector('#gtResetBtn').addEventListener('click', function () {
      runner.start();
      initDefault();
      setLog('已重置多叉树。点击树上任意节点可选中，并在下方切换“孩子表示法”与“LCRS 二叉树化”。', '就绪');
      render();
    });

    setLog('点击任意节点选中它，可自由挂载子节点，并在底部切换查看【左孩子右兄弟表示法】如何把多叉树变二叉树！', '多叉树');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 9. 二叉搜索树 (BST) ====================
  CSLab.registerVisualizer('bst', function (host, helpers) {
    var root = null;
    var nodeStates = {}; // val -> 'active'|'found'|'warn'|'danger'
    var travSeq = [];
    var logState = { text: '', comp: '', tone: '' };

    function insertSync(node, val) {
      if (!node) return { val: val, left: null, right: null };
      if (val < node.val) node.left = insertSync(node.left, val);
      else if (val > node.val) node.right = insertSync(node.right, val);
      return node;
    }

    function initDefault() {
      root = null;
      [50, 30, 70, 20, 40, 60, 80].forEach(function (v) { root = insertSync(root, v); });
      nodeStates = {};
      travSeq = [];
    }
    initDefault();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="bstVal" class="input-sm" type="number" value="45" style="width:74px;" />' +
          '<button id="bstInsBtn" class="btn btn-primary btn-sm" type="button">插入</button>' +
          '<button id="bstFindBtn" class="btn btn-sm" type="button">查找</button>' +
          '<button id="bstDelBtn" class="btn btn-danger btn-sm" type="button">删除</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="bstPreBtn" class="btn btn-accent btn-sm" type="button">前序</button>' +
          '<button id="bstInBtn" class="btn btn-accent btn-sm" type="button">中序(有序)</button>' +
          '<button id="bstPostBtn" class="btn btn-accent btn-sm" type="button">后序</button>' +
          '<button id="bstLvlBtn" class="btn btn-accent btn-sm" type="button">层序</button>' +
          '<button id="bstRandBtn" class="btn btn-sm" type="button">随机</button>' +
          '<button id="bstResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="bstStage"></div>' +
      '<div class="viz-step-log" id="bstLog"></div>'
    );

    var stage = host.querySelector('#bstStage');
    var logEl = host.querySelector('#bstLog');
    var valIn = host.querySelector('#bstVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function layoutBST(treeRoot) {
      if (!treeRoot) return { nodes: [], edges: [], width: 420, height: 180 };
      var idx = 0;
      var maxD = 0;
      var nodes = [];
      var edges = [];

      function walk(node, depth) {
        if (!node) return null;
        if (depth > maxD) maxD = depth;
        var l = walk(node.left, depth + 1);
        var x = 40 + idx * 54;
        var y = 34 + depth * 58;
        idx += 1;
        var r = walk(node.right, depth + 1);
        nodes.push({ val: node.val, x: x, y: y });
        if (l) edges.push({ x1: x, y1: y, x2: l.x, y2: l.y });
        if (r) edges.push({ x1: x, y1: y, x2: r.x, y2: r.y });
        return { x: x, y: y };
      }
      walk(treeRoot, 0);
      return {
        nodes: nodes,
        edges: edges,
        width: Math.max(420, idx * 54 + 40),
        height: Math.max(200, (maxD + 1) * 58 + 26)
      };
    }

    function countNodes(n) {
      return n ? 1 + countNodes(n.left) + countNodes(n.right) : 0;
    }

    function render() {
      var l = layoutBST(root);
      var edgesSvg = l.edges.map(function (e) {
        return '<line class="svg-edge" x1="' + e.x1 + '" y1="' + e.y1 + '" x2="' + e.x2 + '" y2="' + e.y2 + '" />';
      }).join('');
      var nodesSvg = l.nodes.map(function (p) {
        var cls = 'svg-node' + (nodeStates[p.val] ? ' ' + nodeStates[p.val] : '');
        return (
          '<g class="' + cls + '">' +
            '<circle cx="' + p.x + '" cy="' + p.y + '" r="19" />' +
            '<text class="node-label" x="' + p.x + '" y="' + p.y + '">' + p.val + '</text>' +
          '</g>'
        );
      }).join('');

      var travHtml = travSeq.length
        ? '<div class="seq-strip"><strong>遍历输出：</strong>' + travSeq.map(function (v) { return '<span class="seq-chip">' + v + '</span>'; }).join('<span>→</span>') + '</div>'
        : '';

      stage.innerHTML = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">节点数: <strong>' + countNodes(root) + '</strong></span>' +
          '<span class="metric-chip">性质: <strong>任意节点 左子树 < 根 < 右子树</strong></span>' +
        '</div>' +
        '<div class="svg-wrap"><svg class="svg-stage" width="' + l.width + '" height="' + l.height + '" viewBox="0 0 ' + l.width + ' ' + l.height + '">' +
          (l.nodes.length ? edgesSvg + nodesSvg : '<text x="210" y="90" text-anchor="middle" fill="var(--text-muted)">空树</text>') +
        '</svg></div>' +
        travHtml
      );
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          root: root,
          nodeStates: nodeStates,
          travSeq: travSeq,
          logState: logState
        };
      },
      restore: function (s) {
        root = s.root;
        nodeStates = s.nodeStates || {};
        travSeq = s.travSeq || [];
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#bstInsBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) return;
      runner.run(async function (tok) {
        nodeStates = {}; travSeq = [];

        if (!root) {
          root = { val: val, left: null, right: null };
          nodeStates[val] = 'found';
          setLog('树为空，' + val + ' 直接成为根节点。', '插入 O(1)', 'success');
          render();
          return;
        }

        var cur = root;
        while (cur) {
          nodeStates[cur.val] = 'active';
          if (val === cur.val) {
            nodeStates[cur.val] = 'warn';
            setLog('值 ' + val + ' 已存在于 BST 中，跳过重复插入。', '已存在', 'warn');
            render();
            return;
          }
          var dir = val < cur.val ? '左' : '右';
          setLog('比较 ' + val + (val < cur.val ? ' < ' : ' > ') + cur.val + '，向' + dir + '子树前进...', '比较中');
          render();
          if (!(await runner.sleep(420, tok))) return;

          if (val < cur.val) {
            if (!cur.left) {
              cur.left = { val: val, left: null, right: null };
              nodeStates[val] = 'found';
              setLog('找到空左位，将 ' + val + ' 插入为 ' + cur.val + ' 的左孩子。', '插入完成', 'success');
              render();
              return;
            }
            cur = cur.left;
          } else {
            if (!cur.right) {
              cur.right = { val: val, left: null, right: null };
              nodeStates[val] = 'found';
              setLog('找到空右位，将 ' + val + ' 插入为 ' + cur.val + ' 的右孩子。', '插入完成', 'success');
              render();
              return;
            }
            cur = cur.right;
          }
        }
      });
    });

    host.querySelector('#bstFindBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) return;
      runner.run(async function (tok) {
        nodeStates = {}; travSeq = [];
        var cur = root;
        while (cur) {
          nodeStates[cur.val] = 'active';
          if (cur.val === val) {
            nodeStates[cur.val] = 'found';
            setLog('成功命中目标节点 ' + val + '！', '查找成功', 'success');
            render();
            return;
          }
          setLog('当前节点 ' + cur.val + (val < cur.val ? ' > ' + val + ' → 往左走' : ' < ' + val + ' → 往右走'), '搜索路径');
          render();
          if (!(await runner.sleep(400, tok))) return;
          cur = val < cur.val ? cur.left : cur.right;
        }
        setLog('走到空子树，未在 BST 中找到 ' + val + '。', '未找到', 'warn');
        render();
      });
    });

    host.querySelector('#bstDelBtn').addEventListener('click', function () {
      var key = parseInt(valIn.value, 10);
      if (isNaN(key) || !root) return;
      runner.run(async function (tok) {
        nodeStates = {}; travSeq = [];

        var cur = root;
        var parent = null;
        while (cur && cur.val !== key) {
          nodeStates[cur.val] = 'active';
          setLog('寻找待删节点 ' + key + '，经过 ' + cur.val + '...', '定位中');
          render();
          if (!(await runner.sleep(360, tok))) return;
          parent = cur;
          cur = key < cur.val ? cur.left : cur.right;
        }
        if (!cur) {
          setLog('未找到节点 ' + key + '，无需删除。', '未找到', 'warn');
          render();
          return;
        }

        nodeStates[cur.val] = 'danger';
        if (!cur.left && !cur.right) {
          setLog('情况1：' + key + ' 是叶节点，直接摘除即可！', '叶节点删除', 'warn');
          render();
          if (!(await runner.sleep(480, tok))) return;
          if (!parent) root = null;
          else if (parent.left === cur) parent.left = null;
          else parent.right = null;
        } else if (!cur.left || !cur.right) {
          var child = cur.left || cur.right;
          setLog('情况2：' + key + ' 只有一个子节点 ' + child.val + '，让该子节点直接顶替它的位置。', '单子顶替', 'warn');
          render();
          if (!(await runner.sleep(500, tok))) return;
          if (!parent) root = child;
          else if (parent.left === cur) parent.left = child;
          else parent.right = child;
        } else {
          setLog('情况3：' + key + ' 有两个孩子！正在向右子树的最左下角寻找【最小后继】顶替...', '双子删除', 'warn');
          render();
          if (!(await runner.sleep(500, tok))) return;
          var succParent = cur;
          var succ = cur.right;
          while (succ.left) {
            nodeStates[succ.val] = 'active';
            setLog('沿着右子树继续向左下行寻找最小后继，经过 ' + succ.val + '...', '寻找后继');
            render();
            if (!(await runner.sleep(360, tok))) return;
            succParent = succ;
            succ = succ.left;
          }
          nodeStates[succ.val] = 'found';
          setLog('找到右子树最小后继 ' + succ.val + '！将其值赋给原节点并删除后继原位。', '后继替换', 'success');
          render();
          if (!(await runner.sleep(540, tok))) return;
          cur.val = succ.val;
          if (succParent.left === succ) succParent.left = succ.right;
          else succParent.right = succ.right;
        }
        nodeStates = {};
        setLog('已完成节点 ' + key + ' 的删除，BST 有序性质依然保持！', '删除完成', 'success');
        render();
      });
    });

    function runTrav(mode) {
      if (!root) return;
      runner.run(async function (tok) {
        nodeStates = {};
        travSeq = [];
        var order = [];

        function pre(n) { if (!n) return; order.push(n.val); pre(n.left); pre(n.right); }
        function ino(n) { if (!n) return; ino(n.left); order.push(n.val); ino(n.right); }
        function pos(n) { if (!n) return; pos(n.left); pos(n.right); order.push(n.val); }
        function lvl(n) {
          var q = [n];
          while (q.length) {
            var c = q.shift();
            order.push(c.val);
            if (c.left) q.push(c.left);
            if (c.right) q.push(c.right);
          }
        }

        if (mode === 'pre') pre(root);
        else if (mode === 'in') ino(root);
        else if (mode === 'post') pos(root);
        else lvl(root);

        var title = mode === 'pre' ? '前序 (根左右)' : (mode === 'in' ? '中序 (左根右 → 严格升序!)' : (mode === 'post' ? '后序 (左右根)' : '层序 (BFS)'));
        for (var i = 0; i < order.length; i++) {
          nodeStates = {};
          for (var j = 0; j < i; j++) nodeStates[order[j]] = 'found';
          nodeStates[order[i]] = 'active';
          travSeq.push(order[i]);
          setLog(title + '：访问 ' + order[i], (i + 1) + '/' + order.length);
          render();
          if (!(await runner.sleep(380, tok))) return;
        }
        nodeStates = {};
        order.forEach(function (v) { nodeStates[v] = 'found'; });
        setLog(title + ' 完成：' + travSeq.join(' → '), 'O(n)', 'success');
        render();
      });
    }

    host.querySelector('#bstPreBtn').addEventListener('click', function () { runTrav('pre'); });
    host.querySelector('#bstInBtn').addEventListener('click', function () { runTrav('in'); });
    host.querySelector('#bstPostBtn').addEventListener('click', function () { runTrav('post'); });
    host.querySelector('#bstLvlBtn').addEventListener('click', function () { runTrav('lvl'); });

    host.querySelector('#bstRandBtn').addEventListener('click', function () {
      runner.recordInstant(function () {
        root = null; nodeStates = {}; travSeq = [];
        var set = new Set();
        while (set.size < 8) set.add(randInt(10, 95));
        set.forEach(function (v) { root = insertSync(root, v); });
        setLog('已随机生成包含 8 个节点的 BST。试试【中序遍历】验证升序特性！', '就绪');
        render();
      });
    });

    host.querySelector('#bstResetBtn').addEventListener('click', function () {
      runner.start();
      initDefault();
      setLog('已重置平衡示范 BST。可尝试删除 50 观察“双子节点后继替换”过程。', '就绪');
      render();
    });

    setLog('试试输入 50 点击【删除】，观察拥有两个子节点的根节点如何寻找右子树最小后继顶替！', 'BST');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  CSLab.registerVisualizer('binary-tree', function (host, helpers) {
    const esc = helpers.escapeHtml;
    const make = helpers.createSvgEl;
    const limit = 15;
    const orderNames = { pre: '前序', in: '中序', post: '后序', level: '层序' };
    let state;

    host.innerHTML = `
      <div class="viz-toolbar">
        <label>顺序下标 <input id="btIndex" class="input-sm" type="number" value="6" min="1" max="15" style="width:4.5rem"></label>
        <label>节点值 <input id="btValue" class="input-sm" type="number" value="9" style="width:5rem"></label>
        <button id="btInsert" class="btn btn-primary btn-sm" type="button">插入节点</button>
        <button id="btDelete" class="btn btn-danger btn-sm" type="button">删除节点及子树</button>
        <button id="btReset" class="btn btn-sm" type="button">重置</button>
      </div>
      <div class="viz-toolbar" id="btOrder">
        <button data-order="pre" class="btn btn-sm" type="button">前序</button>
        <button data-order="in" class="btn btn-sm" type="button">中序</button>
        <button data-order="post" class="btn btn-sm" type="button">后序</button>
        <button data-order="level" class="btn btn-sm" type="button">层序</button>
      </div>
      <div class="viz-stage">
        <div class="viz-subpanel-title">逻辑二叉树（括号内为顺序下标）</div>
        <div id="btTree" style="max-width:44rem;margin:auto"></div>
        <div id="btTrace" class="seq-strip" hidden></div>
        <div class="viz-subpanel-title">顺序数组：根为 1，孩子为 2i、2i+1</div>
        <div id="btArrayInfo" class="seq-strip"></div>
        <div id="btArray"></div>
        <div class="viz-subpanel-title">链式节点表</div>
        <div id="btPointers"></div>
      </div>
      <div class="viz-step-log" id="btLog" role="status"></div>`;

    const at = (id) => host.querySelector('#bt' + id);
    const svg = make('svg', { class: 'viz-svg viz-tree', role: 'img', 'aria-label': '逻辑二叉树' });
    at('Tree').appendChild(svg);
    const arrayView = helpers.primitives.createArrayBarView(at('Array'), { label: '顺序存储数组' });
    const pointerView = helpers.primitives.createMatrixTableView(at('Pointers'), { label: '链式节点指针表' });

    function initialState() {
      return {
        root: 'N1', nextId: 6,
        nodes: {
          N1: { value: 8, left: 'N2', right: 'N3' },
          N2: { value: 3, left: 'N4', right: 'N5' },
          N3: { value: 12, left: null, right: null },
          N4: { value: 5, left: null, right: null },
          N5: { value: 1, left: null, right: null }
        },
        selected: null, traces: [], message: '选择顺序下标插入节点，或播放任一遍历并对照辅助容器。'
      };
    }

    function getSlots() {
      const slots = [null];
      function collect(id, i) {
        if (id === null) return;
        slots[i] = id;
        collect(state.nodes[id].left, 2 * i);
        collect(state.nodes[id].right, 2 * i + 1);
      }
      collect(state.root, 1);
      return slots;
    }

    function point(index) {
      const depth = Math.floor(Math.log2(index));
      const width = 2 ** depth;
      return { x: (index - width + 0.5) * 640 / width, y: 29 + 72 * depth };
    }

    function nodeState(id) {
      if (!id) return 'muted';
      if (state.selected === id || state.traces[0]?.current === id) return 'active';
      if (state.traces[1]?.current === id) return 'compare';
      if (state.traces.some((trace) => trace.order.includes(id))) return 'found';
      return 'default';
    }

    function renderTree(slots) {
      const depth = Math.floor(Math.log2(Math.max(1, slots.length - 1)));
      svg.setAttribute('viewBox', '0 0 640 ' + (70 + 72 * depth));
      const edges = make('g', { class: 'viz-edges' });
      const nodes = make('g', { class: 'viz-nodes' });
      slots.forEach((id, index) => {
        if (!id) return;
        const pos = point(index);
        if (index > 1) {
          const parent = point(Math.floor(index / 2));
          edges.appendChild(make('line', { x1: parent.x, y1: parent.y, x2: pos.x, y2: pos.y }));
        }
        const role = nodeState(id);
        const visualState = { compare: 'group-b', found: 'highlight' }[role] || role;
        const group = make('g', {
          class: 'viz-tree-node', 'data-index': index, 'data-state': visualState,
          transform: 'translate(' + pos.x + ' ' + pos.y + ')'
        });
        const title = make('title');
        title.textContent = id + '，值 ' + state.nodes[id].value + '，下标 ' + index;
        const value = make('text', { y: 4 });
        value.textContent = state.nodes[id].value;
        const label = make('text', { y: 34, class: 'viz-svg-detail' });
        label.textContent = '[' + index + ']';
        group.append(title, make('circle', { r: 18 }), value, label);
        nodes.appendChild(group);
      });
      if (!state.root) {
        const empty = make('text', { x: 320, y: 36 });
        empty.textContent = '空树';
        nodes.appendChild(empty);
      }
      svg.replaceChildren(edges, nodes);
    }

    function render() {
      const slots = getSlots();
      const rows = Object.entries(state.nodes);
      const gap = slots.length - 1 - rows.length;
      renderTree(slots);
      at('ArrayInfo').textContent = !state.root ? '空树' :
        (gap ? '顺序数组含 ' + gap + ' 个空槽。' : '完全二叉树连续占用 1..' + rows.length + '。');
      arrayView.render({ items: Array.from({ length: slots.length - 1 }, (_, index) => {
        const id = slots[index + 1];
        return { value: id ? state.nodes[id].value : '空', indexLabel: index + 1, state: nodeState(id) };
      }) });
      pointerView.render({
        colHeaders: ['值', 'left', 'right'],
        rowHeaders: rows.map(([id]) => id),
        cells: rows.map(([id, node]) => {
          const mark = { active: 'active', compare: 'source', found: 'updated' }[nodeState(id)];
          return [node.value, node.left ?? 'null', node.right ?? 'null'].map((value) => ({ text: value, state: mark }));
        })
      });

      at('Trace').hidden = !state.traces.length;
      const values = (ids) => ids.map((id) => state.nodes[id].value + ' (' + id + ')').join(' → ') || '空';
      at('Trace').innerHTML = state.traces.map((trace) => '<div><strong style="color:var(--viz-' +
        (trace.label === '显式栈' ? 'compare' : 'active') + ')">' + esc(trace.label) + '</strong> · ' +
        esc(trace.action) + '<br>容器：' + esc(trace.container.join(' → ') || '空') + '<br>访问顺序：' + esc(values(trace.order)) + '</div>').join('');
      makeStepBar(at('Log'), state.message, state.complexity, state.tone);
    }

    state = initialState();
    const runner = helpers.createRunner({
      capture: () => state,
      restore: (frame) => { state = frame; render(); }
    });

    function report(message, complexity, tone) {
      Object.assign(state, { message: message, complexity: complexity, tone: tone });
      render();
    }

    function readIndex() {
      const i = at('Index').valueAsNumber;
      if (Number.isInteger(i) && i >= 1 && i <= limit) return i;
      report('顺序下标越界，请输入 1 至 ' + limit + ' 的整数。', '输入校验', 'danger');
      return null;
    }

    function linkAt(slots, index, id) {
      if (index === 1) state.root = id;
      else state.nodes[slots[Math.floor(index / 2)]][index % 2 === 0 ? 'left' : 'right'] = id;
    }

    at('Insert').onclick = function () {
      runner.start();
      const i = readIndex();
      if (i === null) return;
      const value = at('Value').valueAsNumber;
      const slots = getSlots();
      if (!Number.isInteger(value) || Math.abs(value) > 999) {
        report('节点值必须是 -999 至 999 的整数。', '输入校验', 'danger');
        return;
      }
      if (slots[i] || (i > 1 && !slots[Math.floor(i / 2)])) {
        report(slots[i] ? '该下标已有节点。' : '父节点不存在，无法连接该节点。', '位置校验', 'danger');
        return;
      }
      runner.recordInstant(() => {
        const id = 'N' + state.nextId++;
        state.nodes[id] = { value: value, left: null, right: null };
        linkAt(slots, i, id);
        Object.assign(state, { selected: id, traces: [] });
        report('已在 [' + i + '] 插入节点 ' + id + '。', '插入完成', 'success');
      });
    };

    at('Delete').onclick = function () {
      runner.start();
      const i = readIndex();
      if (i === null) return;
      const slots = getSlots();
      if (!slots[i]) {
        report(state.root ? '该下标没有节点。' : '空树无法删除节点。', '位置校验', 'danger');
        return;
      }
      runner.recordInstant(() => {
        function remove(id) {
          if (id === null) return 0;
          const node = state.nodes[id];
          const count = 1 + remove(node.left) + remove(node.right);
          delete state.nodes[id];
          return count;
        }
        linkAt(slots, i, null);
        const count = remove(slots[i]);
        Object.assign(state, { selected: null, traces: [] });
        report('已删除 [' + i + '] 的子树，共 ' + count + ' 个节点。', '删除完成', 'success');
      });
    };

    function recursiveFrames(root, visitAt) {
      const frames = [];
      const stack = [];
      const order = [];
      const record = (id, action) => frames.push({
        label: '递归调用栈', current: id, action: action, container: stack.slice(), order: order.slice()
      });
      function walk(id) {
        if (!id) return;
        const node = state.nodes[id];
        stack.push(id);
        record(id, '进入 ' + id);
        for (let phase = 0; phase < 3; phase++) {
          if (phase === visitAt) {
            order.push(id);
            record(id, '访问 ' + id);
          }
          if (phase < 2) walk(phase === 0 ? node.left : node.right);
        }
        stack.pop();
        record(stack[stack.length - 1] ?? null, '从 ' + id + ' 返回');
      }
      walk(root);
      return frames;
    }

    function stackFrames(root, visitAt) {
      const frames = [];
      const stack = [{ id: root, phase: 0 }];
      const order = [];
      while (stack.length) {
        const { id, phase } = stack.pop();
        const node = state.nodes[id];
        const visit = phase === visitAt;
        if (visit) order.push(id);
        if (phase < 2) {
          stack.push({ id: id, phase: phase + 1 });
          const child = phase === 0 ? node.left : node.right;
          if (child) stack.push({ id: child, phase: 0 });
        }
        frames.push({
          label: '显式栈', current: id,
          action: visit ? '访问 ' + id : '弹出 ' + id + ' 的阶段 ' + phase,
          container: stack.map((entry) => entry.id + ' / 阶段 ' + entry.phase), order: order.slice()
        });
      }
      return frames;
    }

    function queueFrames(root) {
      const queue = [root];
      const order = [];
      const frames = [{ label: '队列', current: root, action: '根节点入队', container: [root], order: [] }];
      for (let front = 0; front < queue.length; front++) {
        const id = queue[front];
        const node = state.nodes[id];
        order.push(id);
        if (node.left) queue.push(node.left);
        if (node.right) queue.push(node.right);
        frames.push({ label: '队列', current: id, action: '出队并访问 ' + id + '，将非空孩子入队',
          container: queue.slice(front + 1), order: order.slice() });
      }
      return frames;
    }

    function traverse(mode) {
      runner.start();
      if (!state.root) {
        report('空树无法遍历，请先插入根节点。', '空树', 'danger');
        return;
      }
      const visitAt = ['pre', 'in', 'post'].indexOf(mode);
      const tracks = mode === 'level' ? [queueFrames(state.root)] :
        [recursiveFrames(state.root, visitAt), stackFrames(state.root, visitAt)];
      const length = Math.max(...tracks.map((track) => track.length));
      runner.run(async function (token) {
        state.selected = null;
        for (let i = 0; i < length; i++) {
          state.traces = tracks.map((track) => track[Math.min(i, track.length - 1)]);
          report(orderNames[mode] + '遍历，第 ' + (i + 1) + ' / ' + length + ' 步。', 'O(n)');
          if (!(await runner.sleep(260, token))) return;
        }
        state.traces = state.traces.map((trace) => ({ ...trace, current: null, action: '完成' }));
        report(orderNames[mode] + '遍历完成。' + (mode === 'level' ? '' : '递归与显式栈访问顺序一致。'), 'O(n)', 'success');
      });
    }

    at('Order').onclick = function (event) {
      const button = event.target.closest('[data-order]');
      if (button) traverse(button.dataset.order);
    };
    at('Reset').onclick = () => runner.recordInstant(() => { state = initialState(); render(); });
    render();

    return {
      destroy: function () {
        runner.destroy();
        arrayView.destroy();
        pointerView.destroy();
        host.replaceChildren();
      }
    };
  });

  CSLab.registerVisualizer('graph', function (host, helpers) {
    const esc = helpers.escapeHtml;
    const positions = {
      A: [100, 65], B: [245, 45], C: [105, 211], D: [251, 180],
      E: [404, 73], F: [403, 216], G: [42, 139], H: [321, 113]
    };
    const modes = ['adjacency-list', 'adjacency-matrix', 'forward-star'];
    let state;
    let vertexOptions;

    host.innerHTML = `
      <div class="viz-toolbar">
        <label>方向 <select class="input-sm" id="grDirection"><option value="undirected">无向</option><option value="directed">有向</option></select></label>
        <label>权重 <select class="input-sm" id="grWeighted"><option value="unweighted">无权</option><option value="weighted">带权</option></select></label>
        <label>顶点 <select class="input-sm" id="grVertex"></select></label>
        <button class="btn btn-sm" id="grAddVBtn" type="button">添加顶点</button>
        <button class="btn btn-danger btn-sm" id="grDeleteVertex" type="button">删除顶点</button>
        <button class="btn btn-sm" id="grResetBtn" type="button">重置</button>
      </div>
      <div class="viz-toolbar">
        <label>起点 <select class="input-sm" id="grU"></select></label>
        <label>终点 <select class="input-sm" id="grV"></select></label>
        <label id="grWeightLabel" hidden>边权 <input class="input-sm" id="grWeight" type="number" value="1" style="width:5rem"></label>
        <button class="btn btn-primary btn-sm" id="grAddEBtn" type="button">添加边</button>
        <button class="btn btn-danger btn-sm" id="grDeleteEdge" type="button">删除边</button>
        <button class="btn btn-sm" id="grBfsBtn" type="button">BFS</button>
        <button class="btn btn-sm" id="grDfsBtn" type="button">DFS</button>
      </div>
      <div class="viz-stage">
        <div class="viz-subpanel-title">图拓扑 <output id="grMetrics"></output></div>
        <div id="grCanvas" style="max-width:34rem;margin:auto"></div>
        <div class="seq-strip" id="grSelection"></div>
        <div class="seq-strip" id="grTraversal" hidden></div>
        <div class="viz-toolbar">
          <label>优先显示 <select class="input-sm" id="grFocus">
            <option value="adjacency-list">邻接表</option>
            <option value="adjacency-matrix">邻接矩阵</option>
            <option value="forward-star">链式前向星</option>
          </select></label>
        </div>
        <div id="grViews" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem">
          <section data-store="adjacency-list" style="min-width:0">
            <h3 class="viz-subpanel-title">邻接表</h3>
            <div class="viz-matrix" id="grList"></div>
          </section>
          <section data-store="adjacency-matrix" style="min-width:0">
            <h3 class="viz-subpanel-title">邻接矩阵（· 表示无边）</h3>
            <div id="grMatrix"></div>
          </section>
          <section data-store="forward-star" style="min-width:0">
            <h3 class="viz-subpanel-title">链式前向星（−1 表示链尾）</h3>
            <div class="viz-matrix" id="grHeads"></div>
            <div class="viz-matrix" id="grArcs"></div>
          </section>
        </div>
      </div>
      <div class="viz-step-log" id="grLog" role="status"></div>`;

    const at = (id) => host.querySelector('#gr' + id);
    const canvas = helpers.primitives.createGraphSvgView(at('Canvas'), { width: 460, height: 255 });
    const matrixView = helpers.primitives.createMatrixTableView(at('Matrix'), { label: '邻接矩阵' });
    const panels = new Map(modes.map((mode) => [mode, host.querySelector('[data-store="' + mode + '"]')]));

    function makeEdge(u, v, weight) {
      return { id: u + '-' + v, u: u, v: v, weight: weight };
    }

    function initialState() {
      return {
        directed: false, weighted: false, vertices: Object.keys(positions).slice(0, 6),
        edges: [
          makeEdge('A', 'B', 4), makeEdge('A', 'C', 0), makeEdge('B', 'D', 3),
          makeEdge('B', 'E', 2), makeEdge('C', 'D', 6), makeEdge('D', 'F', 5), makeEdge('E', 'F', 1)
        ],
        selection: null, traversal: null,
        message: '选择画布中的顶点或边，观察三种存储表示的对应高亮。'
      };
    }

    function storage() {
      const list = new Map(state.vertices.map((id) => [id, []]));
      const head = new Map(state.vertices.map((id) => [id, -1]));
      const matrix = new Map();
      const arcs = [];
      function addArc(edge, from, to) {
        const arc = { index: arcs.length, edgeId: edge.id, from: from, to: to,
          next: head.get(from), weight: state.weighted ? edge.weight : 1 };
        list.get(from).push(arc);
        matrix.set(from + to, arc);
        arcs.push(arc);
        head.set(from, arc.index);
      }
      for (const edge of state.edges) {
        addArc(edge, edge.u, edge.v);
        if (!state.directed) addArc(edge, edge.v, edge.u);
      }
      return { list: list, head: head, matrix: matrix, arcs: arcs };
    }

    function syncSelectors() {
      at('Direction').value = state.directed ? 'directed' : 'undirected';
      at('Weighted').value = state.weighted ? 'weighted' : 'unweighted';
      at('WeightLabel').hidden = !state.weighted;
      const signature = state.vertices.join('');
      if (signature === vertexOptions) return;
      vertexOptions = signature;
      const options = state.vertices.map((id) => '<option>' + esc(id) + '</option>').join('');
      for (const key of ['Vertex', 'U', 'V']) {
        const select = at(key);
        const previous = select.value;
        select.innerHTML = options;
        if (state.vertices.includes(previous)) select.value = previous;
        else select.selectedIndex = key === 'V' && state.vertices.length > 1 ? 1 : 0;
      }
    }

    function setFocus(mode, notify) {
      at('Focus').value = mode;
      for (const key of [mode, ...modes.filter((item) => item !== mode)]) {
        const panel = panels.get(key);
        panel.querySelector('h3').style.color = key === mode ? 'var(--viz-active)' : '';
        at('Views').appendChild(panel);
      }
      if (notify) helpers.onSubmodeChange(mode);
    }

    function choose(kind, id) {
      state.selection = { kind: kind, id: id };
      if (kind === 'vertex') at('Vertex').value = id;
      else {
        const edge = state.edges.find((item) => item.id === id);
        at('U').value = edge.u;
        at('V').value = edge.v;
      }
      render();
    }

    function selectedVertex() {
      return state.selection?.kind === 'vertex' ? state.selection.id : null;
    }

    function selectedEdge() {
      return state.selection?.kind === 'edge' ? state.selection.id : null;
    }

    function arcSelected(arc) {
      return arc.edgeId === selectedEdge() || arc.from === selectedVertex() || arc.to === selectedVertex();
    }

    function rowTable(label, columns, rows) {
      return '<table aria-label="' + esc(label) + '"><thead><tr>' + columns.map((column) =>
        '<th scope="col">' + esc(column) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table>';
    }

    function cell(value, active) {
      return '<td data-state="' + (active ? 'active' : 'default') + '">' + esc(value) + '</td>';
    }

    function renderStorage(data) {
      const vertex = selectedVertex();
      const listRows = state.vertices.map((id) => {
        const neighbors = data.list.get(id);
        const selected = id === vertex || neighbors.some(arcSelected);
        const items = neighbors.map((arc) => '<span class="seq-chip"' +
          (arcSelected(arc) ? ' data-selected="true" style="color:var(--viz-active);outline:1px solid var(--viz-active)"' : '') +
          '>' + esc(state.weighted ? arc.to + '(' + arc.weight + ')' : arc.to) + '</span>').join(' ');
        return '<tr><th scope="row">' + esc(id) + '</th><td data-state="' +
          (selected ? 'active' : 'default') + '">' + (items || '∅') + '</td></tr>';
      });
      at('List').innerHTML = rowTable('邻接表', ['源点', '出边终点'], listRows);

      matrixView.render({
        rowHeaders: state.vertices, colHeaders: state.vertices,
        cells: state.vertices.map((u) => state.vertices.map((v) => {
          const arc = data.matrix.get(u + v);
          return {
            text: arc?.weight ?? '·',
            state: (u === vertex || v === vertex || (arc && arcSelected(arc))) ? 'active' : 'default',
            tooltip: u + ' → ' + v + (arc ? '，权重 ' + arc.weight : '，无边')
          };
        }))
      });

      const headRows = state.vertices.map((id) => {
        const active = id === vertex || data.list.get(id).some(arcSelected);
        return '<tr><th scope="row">' + esc(id) + '</th>' + cell(data.head.get(id), active) + '</tr>';
      });
      at('Heads').innerHTML = rowTable('前向星头指针', ['u', 'head[u]'], headRows);
      const arcRows = data.arcs.map((arc) => {
        const active = arcSelected(arc);
        return '<tr data-edge-id="' + esc(arc.edgeId) + '" data-selected="' + active + '">' +
          '<th scope="row">' + esc(arc.index) + '</th>' +
          [arc.from, arc.to, arc.next, arc.weight].map((value) => cell(value, active)).join('') + '</tr>';
      });
      at('Arcs').innerHTML = rowTable('前向星边记录', ['e', '源点', 'to[e]', 'nxt[e]', 'w[e]'], arcRows);
    }

    function render() {
      syncSelectors();
      const data = storage();
      const vertex = selectedVertex();
      const edge = state.edges.find((item) => item.id === selectedEdge());
      const traversal = state.traversal;
      at('Metrics').textContent = 'V = ' + state.vertices.length + '，E = ' + state.edges.length + '，存储弧数 ' + data.arcs.length;
      at('Selection').textContent = vertex ? '已选顶点 ' + vertex + '，高亮其行、列与关联弧。' :
        edge ? '已选边 ' + edge.u + (state.directed ? ' → ' : ' — ') + edge.v + '。' : '点击顶点或边查看对应记录。';
      at('Traversal').hidden = !traversal;
      if (traversal) at('Traversal').textContent = traversal.label + '：' + (traversal.pending.join(' → ') || '空') +
        ' ｜访问顺序：' + (traversal.order.join(' → ') || '空');
      canvas.render({
        directed: state.directed, weighted: state.weighted,
        nodes: state.vertices.map((id) => ({
          id: id, label: id, x: positions[id][0], y: positions[id][1],
          state: id === vertex ? 'active' : id === traversal?.current ? 'visiting' :
            traversal?.order.includes(id) ? 'visited' : traversal?.pending.includes(id) ? 'group-b' : 'default'
        })),
        edges: state.edges.map((item) => ({ ...item,
          state: item.id === edge?.id ? 'matched' : (item.u === vertex || item.v === vertex ? 'candidate' : 'default')
        })),
        onSelectNode: (id) => choose('vertex', id),
        onSelectEdge: (id) => choose('edge', id)
      });
      renderStorage(data);
      makeStepBar(at('Log'), state.message, state.complexity, state.tone);
    }

    state = initialState();
    const runner = helpers.createRunner({
      capture: () => state,
      restore: (frame) => { state = frame; render(); }
    });

    function report(message, complexity, tone) {
      Object.assign(state, { message: message, complexity: complexity, tone: tone });
      render();
    }

    function edit(action, message, tone) {
      runner.recordInstant(() => {
        state.traversal = null;
        action();
        report(message, '三视图已同步', tone || 'success');
      });
    }

    at('Focus').onchange = (event) => setFocus(event.target.value, true);
    at('Direction').onchange = function (event) {
      const directed = event.target.value === 'directed';
      const merged = new Map();
      for (const edge of state.edges) {
        const pair = [edge.u, edge.v].sort().join('');
        if (!merged.has(pair)) merged.set(pair, edge);
      }
      const removed = directed ? 0 : state.edges.length - merged.size;
      edit(() => {
        state.directed = directed;
        if (!directed) state.edges = Array.from(merged.values());
        if (removed) state.selection = null;
      }, directed ? '已切换为有向图，箭头采用各边添加时的起点与终点。' :
        removed ? '已切换为无向图，合并 ' + removed + ' 条反向重复边，每对保留较早添加的边权。' : '已切换为无向图，每条边对应两条弧。',
      removed ? 'warn' : 'success');
    };

    at('Weighted').onchange = function (event) {
      const weighted = event.target.value === 'weighted';
      edit(() => { state.weighted = weighted; },
        weighted ? '已切换为带权图，可使用零权和负权。' : '已切换为无权图，存储视图中每条弧记作 1。');
    };

    at('AddVBtn').onclick = function () {
      const id = Object.keys(positions).find((key) => !state.vertices.includes(key));
      if (!id) { report('画布最多支持 8 个顶点。', '容量上限', 'danger'); return; }
      edit(() => {
        state.vertices.push(id);
        state.vertices.sort();
        state.selection = { kind: 'vertex', id: id };
      }, '已添加顶点 ' + id + '。');
      at('Vertex').value = id;
    };

    at('DeleteVertex').onclick = function () {
      const id = at('Vertex').value;
      if (!id) { report('空图无法删除顶点。', '空图', 'danger'); return; }
      edit(() => {
        state.vertices = state.vertices.filter((item) => item !== id);
        state.edges = state.edges.filter((edge) => edge.u !== id && edge.v !== id);
        state.selection = null;
      }, '已删除顶点 ' + id + ' 及其关联边。');
    };

    function edgeOperation(add) {
      const u = at('U').value;
      const v = at('V').value;
      if (!u || !v || u === v) { report('请选择起点和终点两个不同顶点。', '边端点校验', 'danger'); return; }
      const existing = state.edges.find((edge) =>
        (edge.u === u && edge.v === v) || (!state.directed && edge.u === v && edge.v === u));
      const separator = state.directed ? ' → ' : ' — ';
      if (add) {
        if (existing) { report('这条边已存在。', '重复边', 'danger'); return; }
        const weight = state.weighted ? at('Weight').valueAsNumber : 1;
        if (!Number.isInteger(weight) || Math.abs(weight) > 999) {
          report('边权必须是 -999 至 999 的整数。', '边权校验', 'danger');
          return;
        }
        const edge = makeEdge(u, v, weight);
        edit(() => {
          state.edges.push(edge);
          state.selection = { kind: 'edge', id: edge.id };
        }, '已添加边 ' + u + separator + v + '。');
      } else {
        if (!existing) { report('找不到指定边。', '删除失败', 'danger'); return; }
        edit(() => {
          state.edges = state.edges.filter((edge) => edge !== existing);
          state.selection = null;
        }, '已删除边 ' + u + separator + v + '。');
      }
    }

    function traverse(breadthFirst) {
      const start = at('Vertex').value;
      if (!start) { report('空图无法遍历。', '空图', 'danger'); return; }
      const data = storage();
      const mode = breadthFirst ? 'BFS' : 'DFS';
      const label = breadthFirst ? '辅助队列' : '辅助栈';
      runner.run(async function (token) {
        const seen = new Set(breadthFirst ? [start] : []);
        const pending = [start];
        const order = [];
        let front = 0;
        state.selection = null;
        state.traversal = { label: label, current: null, pending: pending.slice(), order: [] };
        report(mode + ' 从 ' + start + ' 开始。', 'O(V+E)');
        if (!(await runner.sleep(260, token))) return;
        while (front < pending.length) {
          const current = breadthFirst ? pending[front++] : pending.pop();
          if (!breadthFirst && seen.has(current)) continue;
          seen.add(current);
          order.push(current);
          const neighbors = data.list.get(current).map((arc) => arc.to);
          if (!breadthFirst) neighbors.reverse();
          for (const next of neighbors) {
            if (seen.has(next)) continue;
            pending.push(next);
            if (breadthFirst) seen.add(next);
          }
          state.traversal = { label: label, current: current, pending: pending.slice(front), order: order.slice() };
          report(mode + ' 访问 ' + current + ' 并扫描其出边。', 'O(V+E)');
          if (!(await runner.sleep(260, token))) return;
        }
        state.traversal = { label: label, current: null, pending: [], order: order };
        report(mode + ' 遍历完成。', 'O(V+E)', 'success');
      });
    }

    at('AddEBtn').onclick = () => edgeOperation(true);
    at('DeleteEdge').onclick = () => edgeOperation(false);
    at('BfsBtn').onclick = () => traverse(true);
    at('DfsBtn').onclick = () => traverse(false);
    at('ResetBtn').onclick = () => runner.recordInstant(() => { state = initialState(); render(); });
    setFocus(modes.includes(helpers.initialSubmode) ? helpers.initialSubmode : modes[0], false);
    render();

    return {
      destroy: function () {
        runner.destroy();
        canvas.destroy();
        matrixView.destroy();
        host.replaceChildren();
      }
    };
  });
})(window);

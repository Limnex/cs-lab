(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  var nonlinearTopics = [
    {
      domainId: 'data-structures',
      category: '散列结构',
      id: 'hash-table',
      name: '哈希表',
      enName: 'Hash Table / Hash Map',
      badge: 'O(1) 映射',
      summary: '通过哈希函数将任意类型的键（Key）直接计算成数组下标，从而把“按名字查数据”变成 O(1) 的数组访问。',
      memoryModel: '核心由两部分组成：1) 一段连续的“桶（Bucket）数组”；2) 一个确定性的哈希函数 index = hash(key) % bucketSize。不同的 Key 可能算出相同的桶下标，称为“哈希冲突（Collision）”。最常用的解决方法是“拉链法（Separate Chaining）”——每个桶里挂一条链表存放落到同桶的键值对。当元素总数 / 桶数（负载因子 Load Factor）过高时，触发 Rehash 扩容以维持 O(1) 性能。',
      complexity: {
        access: { text: '无索引', level: 'ok' },
        search: { text: '均 O(1) / 坏 O(n)', level: 'good' },
        insert: { text: '均 O(1) / 坏 O(n)', level: 'good' },
        delete: { text: '均 O(1) / 坏 O(n)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: '最坏 O(n) 仅在所有键冲突到同一个桶时发生；工程中负载因子通常控制在 0.75 以下。'
      },
      cpp: {
        header: '#include <unordered_map> / <unordered_set>',
        container: 'std::unordered_map<K, V>',
        apis: [
          ['mp[k] = v', '插入或更新键值对（注意：读取不存在的键会自动插入默认值！）', '均摊 O(1)'],
          ['mp.insert({k, v})', '仅在键不存在时插入', '均摊 O(1)'],
          ['mp.find(k) / mp.count(k)', '查找键是否存在，不触发默认插入', '均摊 O(1)'],
          ['mp.erase(k)', '按键删除键值对', '均摊 O(1)'],
          ['mp.reserve(n)', '预设桶数量避免中途 Rehash', 'O(n)']
        ],
        builtinCode:
`#include <cassert>
#include <iostream>
#include <string>
#include <unordered_map>

int main() {
    std::unordered_map<std::string, int> scores;
    scores["Alice"] = 95;
    scores["Bob"] = 88;
    scores.emplace("Carol", 92);

    // 推荐用 find() 或 C++20 contains() 判断存在性
    if (auto it = scores.find("Bob"); it != scores.end()) {
        std::cout << "Bob 分数: " << it->second << "\\n";
    }
    scores.erase("Alice");
    std::cout << "当前人数: " << scores.size() << ", 负载因子: " << scores.load_factor() << "\\n";
    assert(scores.at("Bob") == 88 && scores.at("Carol") == 92);
    assert(scores.count("Alice") == 0 && scores.size() == 2);
    return 0;
}`,
        tips: [
          '极易踩坑：用 if (mp["ghost"] == 0) 查不存在的键时，operator[] 会静默创建一个键为 "ghost"、值为 0 的新条目！查找请务必用 mp.find(k) != mp.end()。',
          '若需要按键大小顺序遍历，应改用红黑树实现的 std::map（O(log n)）；若只需高速查找无需有序，用 unordered_map。',
          '标准库只给内置基础类型和 std::string 提供了默认 std::hash，用自定义结构体或 std::pair 做 Key 时需要自己写哈希仿函数。'
        ],
        customCode:
`#include <cassert>
#include <list>
#include <string>
#include <utility>
#include <vector>

class SimpleHashMap {
    std::vector<std::list<std::pair<std::string, int>>> buckets_;
    int count_ = 0;

    int hashIdx(const std::string& key) const {
        unsigned long h = 0;
        for (unsigned char c : key) h = h * 131 + c;
        return static_cast<int>(h % buckets_.size());
    }

public:
    explicit SimpleHashMap(int cap = 7) : buckets_(cap) {}

    void put(const std::string& key, int val) {
        int idx = hashIdx(key);
        for (auto& kv : buckets_[idx]) {
            if (kv.first == key) { kv.second = val; return; }
        }
        buckets_[idx].push_back({key, val});
        ++count_;
    }

    bool get(const std::string& key, int& out) const {
        int idx = hashIdx(key);
        for (const auto& kv : buckets_[idx]) {
            if (kv.first == key) { out = kv.second; return true; }
        }
        return false;
    }
};

int main() {
    SimpleHashMap scores(1);  // 所有键落入同一个桶，检验拉链法处理冲突。
    scores.put("Alice", 95);
    scores.put("Bob", 88);
    scores.put("Alice", 98);

    int alice = 0, bob = 0, unused = 0;
    const bool foundAlice = scores.get("Alice", alice);
    const bool foundBob = scores.get("Bob", bob);
    const bool foundMissing = scores.get("Carol", unused);
    assert(foundAlice && alice == 98);
    assert(foundBob && bob == 88);
    assert(!foundMissing);
    return 0;
}`
      },
      python: {
        header: '内置类型 dict / set（无需 import）',
        container: 'dict / set',
        apis: [
          ['d[k] = v', '写入或更新键值对', '均摊 O(1)'],
          ['d.get(k, default)', '安全取值（键不存在返回默认值而非报错）', '均摊 O(1)'],
          ['k in d', '判断键是否存在', '均摊 O(1)'],
          ['d.pop(k, None)', '删除并返回值', '均摊 O(1)'],
          ['collections.Counter', '基于 dict 封装的频次统计神器', 'O(n) 建表']
        ],
        builtinCode:
`# Python 内置 dict 采用优化后的“开放定址法”且从 3.7+ 起保持插入顺序
scores = {"Alice": 95, "Bob": 88}
scores["Carol"] = 92

print("Bob:", scores.get("Bob"))
print("David(安全缺省):", scores.get("David", 0))

if "Alice" in scores:
    scores.pop("Alice")

# 频次统计常用写法
words = ["apple", "banana", "apple", "orange"]
freq = {}
for w in words:
    freq[w] = freq.get(w, 0) + 1
print("词频:", freq)

assert scores == {"Bob": 88, "Carol": 92}
assert freq == {"apple": 2, "banana": 1, "orange": 1}`,
        tips: [
          '只有“可哈希（不可变）”对象才能做 dict 的键或 set 的元素：int, str, tuple 可以；list, dict, set 本身可变，不能做 Key（会报 TypeError: unhashable type）。',
          '遍历 dict 时不要直接对同一个 dict 执行添加或删除键操作，否则会触发 RuntimeError: dictionary changed size during iteration。'
        ],
        customCode:
`class ChainingHashTable:
    def __init__(self, cap: int = 7) -> None:
        self.cap = cap
        self.buckets = [[] for _ in range(cap)]
        self.size = 0

    def _index(self, key: str) -> int:
        # 教学用简单确定性哈希：字符 ASCII 累加取模
        return sum(ord(ch) for ch in str(key)) % self.cap

    def put(self, key: str, val: int) -> None:
        idx = self._index(key)
        for pair in self.buckets[idx]:
            if pair[0] == key:
                pair[1] = val
                return
        self.buckets[idx].append([key, val])
        self.size += 1

    def get(self, key: str):
        idx = self._index(key)
        for k, v in self.buckets[idx]:
            if k == key:
                return v
        return None

if __name__ == "__main__":
    scores = ChainingHashTable(1)  # 让两个键发生冲突，检验桶内查找。
    scores.put("Alice", 95)
    scores.put("Bob", 88)
    scores.put("Alice", 98)

    assert scores.get("Alice") == 98 and scores.get("Bob") == 88
    assert scores.get("Carol") is None
    assert scores.size == 2`
      },
      scenarios: [
        { title: '两数之和与海量数据去重/判重', tag: '高频算法', why: '把“在数组里遍历找配对”从 O(n) 降维成哈希表 O(1) 查询。', example: 'LeetCode 两数之和、爬虫 URL 去重布隆/哈希集合。' },
        { title: '内存键值缓存与 Session 会话存储', tag: '后端系统', why: '根据 SessionID / UserID 毫秒级换取用户信息。', example: 'Redis KV 存储、Memcached、接口防刷计数器。' },
        { title: '编译器符号表与对象属性字典', tag: '编程语言', why: '变量名、函数名需要快速映射到作用域地址。', example: 'Python 对象的 __dict__、JS 引擎属性映射表。' },
        { title: '词频统计与分组聚合（Group By）', tag: '数据处理', why: '按键归类累加或分组收集列表只需单趟线性扫描。', example: '日志状态码分布统计、倒排索引词项表。' }
      ],
      keyTakeaway: '给每个名字算一个“座位号”，拿名字直接去座位找人，实现平均 O(1) 瞬查；撞号就拉链排队。',
      pitfalls: [
        '在哈希表元素充当 Key 期间修改其内部参与哈希计算的字段，导致以后再也找不回这个元素（哈希“失踪”）。',
        '忘记哈希表默认不按 Key 大小排序（C++ unordered_map 连插入顺序也不保证），需要有序输出时不能直接假设遍历有序。'
      ]
    },

    {
      domainId: 'data-structures',
      category: '树形结构',
      id: 'general-tree',
      name: '普通树 / 多叉树',
      enName: 'General Tree / N-ary Tree',
      badge: '层级模型',
      summary: '每个节点可以有零个或多个子节点的一对多层次结构，是文件目录、DOM 网页树、组织架构等所有树结构的通用原型。',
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
        header: '自定义节点（vector<Node*> 或 LCRS）',
        container: 'TreeNode + std::vector<TreeNode*>',
        apis: [
          ['node->children.push_back(c)', '挂载一个新子节点', 'O(1)'],
          ['preorder(root)', '先根遍历：先访问自己，再依次遍历各子树', 'O(n)'],
          ['postorder(root)', '后根遍历：先遍历各子树，最后访问自己（如统计文件夹大小）', 'O(n)'],
          ['levelOrder(root)', '借助队列按层从上到下遍历', 'O(n)']
        ],
        builtinCode:
`#include <cassert>
#include <utility>
#include <iostream>
#include <queue>
#include <string>
#include <vector>

struct TreeNode {
    std::string name;
    std::vector<TreeNode*> children;
    explicit TreeNode(std::string n) : name(std::move(n)) {}
};

// 先根遍历（常用于打印目录树）
void printTree(TreeNode* node, int depth = 0) {
    if (!node) return;
    std::cout << std::string(depth * 2, ' ') << "|- " << node->name << "\\n";
    for (TreeNode* child : node->children) {
        printTree(child, depth + 1);
    }
}

int main() {
    TreeNode root("项目根目录");
    TreeNode src("src"), docs("docs"), core("core");
    src.children.push_back(&core);
    root.children.push_back(&src);
    root.children.push_back(&docs);

    printTree(&root);
    assert(root.children.size() == 2 && root.children[0] == &src && root.children[1] == &docs);
    assert(src.children.size() == 1 && src.children[0] == &core);
    return 0;
}`,
        tips: [
          '多叉树没有“中序遍历”！因为孩子数量不固定，无法定义“左完再根再右”，所以普通树只有先根、后根和层序遍历。',
          '释放动态 new 出来的多叉树节点时，必须使用“后根遍历”（先递归 delete 所有孩子，最后 delete 自己）。'
        ],
        customCode:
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
}`
      },
      python: {
        header: '自定义 TreeNode 或嵌套 dict',
        container: 'TreeNode(val, children=[])',
        apis: [
          ['parent.children.append(node)', '为父节点添加子节点', 'O(1)'],
          ['preorder(node)', '先访问根，再递归 children', 'O(n)'],
          ['postorder(node)', '先递归统计 children，再汇总给根', 'O(n)'],
          ['deque 层序遍历', '逐层展开树节点', 'O(n)']
        ],
        builtinCode:
`from collections import deque

class TreeNode:
    def __init__(self, name: str) -> None:
        self.name = name
        self.children = []

def level_order(root: TreeNode):
    q = deque([root])
    layers = []
    while q:
        layer = []
        for _ in range(len(q)):
            cur = q.popleft()
            layer.append(cur.name)
            q.extend(cur.children)
        layers.append(layer)
    return layers

root = TreeNode("公司")
tech = TreeNode("技术部")
tech.children.extend([TreeNode("前端组"), TreeNode("后端组")])
root.children.extend([tech, TreeNode("产品部")])
print("层序遍历:", level_order(root))

assert level_order(root) == [["公司"], ["技术部", "产品部"], ["前端组", "后端组"]]`,
        tips: [
          '千万别把默认参数写成 def __init__(self, children=[])！Python 可变默认参数会让所有树节点共享同一个列表，务必在函数体里写 self.children = []。',
          '计算目录总大小、表达式求值等“先子后父”汇聚结果的问题，首选后根遍历（Post-order）。'
        ],
        customCode:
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
    assert second.to_children_list() == []`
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
      domainId: 'data-structures',
      category: '树形结构',
      id: 'bst',
      name: '二叉搜索树',
      enName: 'Binary Search Tree (BST)',
      badge: '左小右大',
      summary: '满足“左子树全小于根、右子树全大于根”性质的二叉树，中序遍历直接有序，查找类似动态版的二分查找。',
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
      domainId: 'data-structures',
      category: '树形结构',
      id: 'min-heap',
      name: '最小堆 / 优先队列',
      enName: 'Min-Heap / Priority Queue',
      badge: 'O(1) 取极值',
      summary: '以一维数组存储的完全二叉树，满足“任意父节点都不大于子节点”，保证堆顶永远是全集最小值。',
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
    },

    {
      domainId: 'data-structures',
      category: '树形结构',
      id: 'trie',
      name: '字典树 / 前缀树',
      enName: 'Trie (Prefix Tree)',
      badge: '前缀共享',
      summary: '专门用来高效存储和检索字符串集合的树形结构，利用字符串的公共前缀合并存储路径，查询耗时只与词长有关。',
      memoryModel: '边上（或子映射键中）存储单个字符，从根节点走到某一节点的路径拼起来就是一个前缀。每个节点内部主要存两样东西：1) children 映射/数组（如长度为 26 的数组或哈希表）；2) 布尔标记 isEnd（表示从根到此处是否刚好构成一个完整单词，因为 "car" 和 "card" 可能在同一条路径上）。',
      complexity: {
        access: { text: '按串定位 O(L)', level: 'good' },
        search: { text: 'O(L) 词长', level: 'good' },
        insert: { text: 'O(L) 词长', level: 'good' },
        delete: { text: 'O(L) 词长', level: 'good' },
        space: { text: 'O(节点字符总数)', level: 'warn' },
        note: 'L 为字符串长度，检索性能完全不受词库里存了几百万个单词的影响！'
      },
      cpp: {
        header: '自定义 TrieNode（数组[26] 或 unordered_map）',
        container: 'Trie 类封装',
        apis: [
          ['insert(word)', '逐字符往下建节点，末尾标记 isEnd = true', 'O(L)'],
          ['search(word)', '精确查找完整单词（路径存在且末尾 isEnd == true）', 'O(L)'],
          ['startsWith(prefix)', '前缀存在性检查（路径走通即可）', 'O(L)'],
          ['autocomplete(prefix)', '定位到前缀节点后 DFS 收集下方所有完整词', 'O(L + 结果字符数)']
        ],
        builtinCode:
`#include <cassert>
#include <array>
#include <iostream>
#include <string>

struct TrieNode {
    std::array<TrieNode*, 26> next{};
    bool isEnd = false;
};

class Trie {
    TrieNode* root = new TrieNode();
public:
    void insert(const std::string& word) {
        TrieNode* cur = root;
        for (char c : word) {
            int idx = c - 'a';
            if (!cur->next[idx]) cur->next[idx] = new TrieNode();
            cur = cur->next[idx];
        }
        cur->isEnd = true;
    }
    bool startsWith(const std::string& prefix) const {
        TrieNode* cur = root;
        for (char c : prefix) {
            int idx = c - 'a';
            if (!cur->next[idx]) return false;
            cur = cur->next[idx];
        }
        return true;
    }
    bool search(const std::string& word) const {
        TrieNode* cur = root;
        for (char c : word) {
            int idx = c - 'a';
            if (!cur->next[idx]) return false;
            cur = cur->next[idx];
        }
        return cur->isEnd;
    }
};

int main() {
    Trie t;
    t.insert("apple");
    std::cout << std::boolalpha << t.search("app") << " " << t.startsWith("app") << "\\n";
    assert(t.search("apple"));
    assert(!t.search("app") && t.startsWith("app"));
    assert(!t.startsWith("banana"));
    return 0;
}`,
        tips: [
          '如果字符集仅有小写英文 a-z，用固定长度 26 的数组最快；如果包含中文、数字或符号，必须把 children 换成 std::unordered_map<char, TrieNode*>，否则内存爆炸。',
          '工程上为了省内存，会把只有单一分支的长路径压缩成一条边（称为压缩前缀树 / Radix Tree / 基数树）。'
        ],
        customCode:
`#include <cassert>
#include <algorithm>
#include <unordered_map>
#include <string>
#include <vector>

class UnicodeTrie {
    struct Node {
        std::unordered_map<char, Node*> children;
        bool isEnd = false;
    };
    Node* root_ = new Node();

    void dfs(Node* cur, std::string& path, std::vector<std::string>& out) const {
        if (cur->isEnd) out.push_back(path);
        for (auto& kv : cur->children) {
            path.push_back(kv.first);
            dfs(kv.second, path, out);
            path.pop_back();
        }
    }

public:
    void insert(const std::string& w) {
        Node* cur = root_;
        for (char c : w) {
            if (!cur->children.count(c)) cur->children[c] = new Node();
            cur = cur->children[c];
        }
        cur->isEnd = true;
    }

    std::vector<std::string> suggest(const std::string& prefix) const {
        Node* cur = root_;
        for (char c : prefix) {
            auto it = cur->children.find(c);
            if (it == cur->children.end()) return {};
            cur = it->second;
        }
        std::vector<std::string> out;
        std::string path = prefix;
        dfs(cur, path, out);
        return out;
    }
};

int main() {
    UnicodeTrie trie;
    trie.insert("app");
    trie.insert("apple");
    trie.insert("banana");

    auto suggestions = trie.suggest("app");
    std::sort(suggestions.begin(), suggestions.end());
    assert((suggestions == std::vector<std::string>{"app", "apple"}));
    assert(trie.suggest("car").empty());
    return 0;
}`
      },
      python: {
        header: '标准库无内置 Trie（通常用字典嵌套或封装类）',
        container: 'TrieNode(children={}, is_end=False)',
        apis: [
          ['insert(word)', '沿字符层层创建子 dict，结尾标记 is_end=True', 'O(L)'],
          ['search(word)', '走完路径且检查 cur.is_end', 'O(L)'],
          ['starts_with(prefix)', '走完前缀路径即返回 True', 'O(L)'],
          ['suggest(prefix)', '定位前缀尾节点后递归收集所有候选词', 'O(L + 输出)']
        ],
        builtinCode:
`# Python 中用嵌套 dict 可以非常简洁地写一棵 Trie
class Trie:
    def __init__(self) -> None:
        self.root = {}

    def insert(self, word: str) -> None:
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})
        node["#"] = True  # "#" 作为词尾哨兵键

    def search(self, word: str) -> bool:
        node = self.root
        for ch in word:
            if ch not in node:
                return False
            node = node[ch]
        return "#" in node

    def starts_with(self, prefix: str) -> bool:
        node = self.root
        for ch in prefix:
            if ch not in node:
                return False
            node = node[ch]
        return True

trie = Trie()
for w in ["cat", "car", "card"]:
    trie.insert(w)
print("精确查 ca:", trie.search("ca"), "前缀查 ca:", trie.starts_with("ca"))

assert trie.search("car") and trie.search("card")
assert not trie.search("ca") and trie.starts_with("ca")
assert not trie.starts_with("dog")`,
        tips: [
          '用字典 node["#"] = True 做词尾标记写法极其短小，但在需要给节点附带词频、权重等更多信息时，建议老老实实定义 TrieNode 类。',
          '若只需做精确查词不做前缀联想，普通哈希表（dict/set）通常比 Trie 更省内存。'
        ],
        customCode:
`class TrieNode:
    def __init__(self) -> None:
        self.children = {}
        self.is_end = False

class PrefixTree:
    def __init__(self) -> None:
        self.root = TrieNode()

    def insert(self, word: str) -> None:
        cur = self.root
        for ch in word:
            if ch not in cur.children:
                cur.children[ch] = TrieNode()
            cur = cur.children[ch]
        cur.is_end = True

    def autocomplete(self, prefix: str) -> list:
        cur = self.root
        for ch in prefix:
            if ch not in cur.children:
                return []
            cur = cur.children[ch]
        results = []
        self._dfs(cur, list(prefix), results)
        return results

    def _dfs(self, node: TrieNode, path: list, out: list) -> None:
        if node.is_end:
            out.append("".join(path))
        for ch in sorted(node.children.keys()):
            path.append(ch)
            self._dfs(node.children[ch], path, out)
            path.pop()

if __name__ == "__main__":
    tree = PrefixTree()
    for word in ("app", "apple", "banana"):
        tree.insert(word)

    assert tree.autocomplete("app") == ["app", "apple"]
    assert tree.autocomplete("car") == []`
      },
      scenarios: [
        { title: '搜索框自动补全与输入法联想', tag: '搜索引擎', why: '输入前缀 "ca"，只需走 2 步就能立刻枚举出下方所有候选词。', example: 'Google / 百度搜索下拉框、IDE 代码智能提示（IntelliSense）。' },
        { title: '路由器 IP 最长前缀匹配与 HTTP 路由', tag: '网络/后端', why: 'Web 框架解析 /api/v1/users 路径、路由器查子网掩码都是前缀树匹配。', example: 'Go Gin/Echo 路由树（Radix Tree）、IP 路由转发表。' },
        { title: '敏感词过滤与拼写检查（AC 自动机基础）', tag: '内容安全', why: '一次文本扫描即可同时匹配几万个违禁词库。', example: '游戏聊天屏蔽词检测、文档拼写红线提醒。' },
        { title: '通讯录前缀检索与异或最大值位运算 Trie', tag: '算法拓展', why: '把整数转成 32 位 0/1 二进制串放进 Trie，可以快速求最大异或对。', example: '手机联系人首字母联想、01-Trie 算最大异或。' }
      ],
      keyTakeaway: '相同的前缀只存一遍，“路径决定前缀，红点（isEnd）才算词”。',
      pitfalls: [
        '插入 "apple" 后以为 "app" 也能查到——search("app") 必须检查末尾节点的 isEnd 标志，否则会误判。',
        '用 26 叉大数组建几百万个长随机字符串节点，导致严重浪费内存（应改用哈希表子节点或压缩树）。'
      ]
    },

    {
      domainId: 'data-structures',
      category: '图与集合',
      id: 'graph',
      name: '图',
      enName: 'Graph (Adjacency List / Matrix)',
      badge: '多对多关系',
      summary: '由顶点集合 V 和连接顶点的边集合 E 组成，用于建模任意复杂的“多对多”网络关系（支持有向/无向、加权/无权）。',
      memoryModel: '工程中最主流有两种存储形式：1) 邻接表（Adjacency List）：为每个顶点维护一个邻居列表，空间 O(V + E)，极其适合边数远少于顶点数平方的稀疏图（如社交网络）；2) 邻接矩阵（Adjacency Matrix）：使用 V×V 二维数组 matrix[u][v] 记录边或权重，空间 O(V^2)，查询“两点间有没有边”只需 O(1)，适合稠密图或点数较少（如 V <= 1000）场景。',
      complexity: {
        access: { text: '判边 矩阵O(1)/表O(deg)', level: 'ok' },
        search: { text: 'BFS/DFS O(V+E)', level: 'ok' },
        insert: { text: '加边 O(1)', level: 'good' },
        delete: { text: '删边 O(deg) 或 O(1)', level: 'ok' },
        space: { text: '表 O(V+E) / 矩阵 O(V²)', level: 'ok' },
        note: 'BFS 借助队列实现，常求无权图最短路；DFS 借助栈/递归实现，常查连通块与拓扑/环。'
      },
      cpp: {
        header: '#include <vector> + <queue>',
        container: 'vector<vector<int>> 邻接表',
        apis: [
          ['adj[u].push_back(v)', '向邻接表添加一条 u -> v 的边', 'O(1)'],
          ['mat[u][v] = 1', '在邻接矩阵中标记连边', 'O(1)'],
          ['BFS(start)', '使用 std::queue + visited[] 逐层遍历', 'O(V + E)'],
          ['DFS(start)', '使用递归/std::stack + visited[] 深度探索', 'O(V + E)']
        ],
        builtinCode:
`#include <cassert>
#include <sstream>
#include <iostream>
#include <queue>
#include <vector>

void bfs(int start, const std::vector<std::vector<int>>& adj) {
    std::vector<bool> vis(adj.size(), false);
    std::queue<int> q;
    vis[start] = true;
    q.push(start);

    while (!q.empty()) {
        int u = q.front(); q.pop();
        std::cout << u << " ";
        for (int v : adj[u]) {
            if (!vis[v]) {
                vis[v] = true; // 入队瞬间就标记已访问，防止重复入队！
                q.push(v);
            }
        }
    }
}

int main() {
    int V = 5;
    std::vector<std::vector<int>> adj(V);
    auto addEdge = [&](int u, int v) {
        adj[u].push_back(v);
        adj[v].push_back(u); // 无向图对称连边
    };
    addEdge(0, 1); addEdge(0, 2); addEdge(1, 3); addEdge(2, 4);
    std::ostringstream order;
    auto* previous = std::cout.rdbuf(order.rdbuf());
    bfs(0, adj);
    std::cout.rdbuf(previous);
    std::cout << order.str();
    assert(order.str() == "0 1 2 3 4 ");
    return 0;
}`,
        tips: [
          '图可能带环！执行 BFS 或 DFS 时如果不维护 visited 访问数组，程序必将无限死循环。',
          '在 BFS 中务必在“元素入队（push）”那一刻立刻设 vis[v] = true，如果拖到出队（pop）再标记，同一个节点会被多个邻居重复塞入队列导致指数级爆炸。'
        ],
        customCode:
`#include <cassert>
#include <sstream>
#include <iostream>
#include <vector>

class Graph {
    int n_;
    bool directed_;
    std::vector<std::vector<int>> adj_;
    std::vector<std::vector<int>> mat_;

    void dfsHelper(int u, std::vector<bool>& vis) const {
        vis[u] = true;
        std::cout << u << " ";
        for (int v : adj_[u]) {
            if (!vis[v]) dfsHelper(v, vis);
        }
    }

public:
    Graph(int n, bool directed = false)
        : n_(n), directed_(directed), adj_(n), mat_(n, std::vector<int>(n, 0)) {}

    void addEdge(int u, int v) {
        adj_[u].push_back(v);
        mat_[u][v] = 1;
        if (!directed_) {
            adj_[v].push_back(u);
            mat_[v][u] = 1;
        }
    }

    void dfs(int start) const {
        std::vector<bool> vis(n_, false);
        dfsHelper(start, vis);
    }
};

int main() {
    Graph graph(4);
    graph.addEdge(0, 1);
    graph.addEdge(0, 2);
    graph.addEdge(1, 3);

    std::ostringstream order;
    auto* previous = std::cout.rdbuf(order.rdbuf());
    graph.dfs(0);
    std::cout.rdbuf(previous);
    assert(order.str() == "0 1 3 2 ");
    return 0;
}`
      },
      python: {
        header: 'dict / list 邻接表 + collections.deque',
        container: 'defaultdict(list) / 二维列表矩阵',
        apis: [
          ['adj[u].append(v)', '邻接表加边', 'O(1)'],
          ['visited = set()', '用哈希集合记录已访问顶点防止死循环', 'O(1)'],
          ['deque BFS', '广度优先按层搜索', 'O(V + E)'],
          ['递归 / stack DFS', '深度优先探索路径与环检测', 'O(V + E)']
        ],
        builtinCode:
`from collections import defaultdict, deque

def bfs(graph: dict, start: str):
    visited = {start}
    q = deque([start])
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in graph[u]:
            if v not in visited:
                visited.add(v)
                q.append(v)
    return order

adj = defaultdict(list)
for u, v in [("A", "B"), ("A", "C"), ("B", "D"), ("C", "E"), ("D", "E")]:
    adj[u].append(v)
    adj[v].append(u)

print("BFS 遍历顺序:", bfs(adj, "A"))

assert bfs(adj, "A") == ["A", "B", "C", "D", "E"]
assert bfs(adj, "E") == ["E", "C", "D", "A", "B"]`,
        tips: [
          '表示邻接矩阵时小心 Python 浅拷贝陷阱：必须写 [[0] * n for _ in range(n)]，绝对不能写成 [[0] * n] * n（后者会让所有行共享同一列表！）。',
          '现实工程中几乎全用邻接表（稀疏图省海量空间）；仅在点数极少（<500）或需要 Floyd-Warshall 全源最短路时才用邻接矩阵。'
        ],
        customCode:
`class Graph:
    def __init__(self, directed: bool = False) -> None:
        self.directed = directed
        self.adj = {}

    def add_vertex(self, v: str) -> None:
        if v not in self.adj:
            self.adj[v] = []

    def add_edge(self, u: str, v: str) -> None:
        self.add_vertex(u)
        self.add_vertex(v)
        if v not in self.adj[u]:
            self.adj[u].append(v)
        if not self.directed and u not in self.adj[v]:
            self.adj[v].append(u)

    def dfs(self, start: str) -> list:
        visited, order = set(), []
        def _visit(u: str) -> None:
            visited.add(u)
            order.append(u)
            for nxt in self.adj.get(u, []):
                if nxt not in visited:
                    _visit(nxt)
        _visit(start)
        return order

if __name__ == "__main__":
    graph = Graph(directed=True)
    graph.add_edge("A", "B")
    graph.add_edge("A", "C")
    graph.add_edge("B", "D")
    graph.add_edge("D", "A")  # 有环仍只访问每个顶点一次。
    graph.add_vertex("E")

    assert graph.dfs("A") == ["A", "B", "D", "C"]
    assert graph.dfs("C") == ["C"]
    assert graph.dfs("E") == ["E"]`
      },
      scenarios: [
        { title: '高德/谷歌地图导航与城市路网', tag: '地理信息', why: '路口是顶点，道路是带权重（距离/拥堵）的有向边。', example: 'Dijkstra / A* 最短路径规划、物流配送调度。' },
        { title: '社交网络关系与好友推荐', tag: '社交平台', why: '用户间互相关注构成复杂网状拓扑，“二度好友”就是 BFS 走两步。', example: '微博关注图谱、LinkedIn 人脉度数、知识图谱。' },
        { title: '任务依赖与课程先修（拓扑排序）', tag: '工程构建', why: '有向无环图（DAG）精准描述“必须先做 A 才能做 B”的依赖顺序。', example: 'Webpack/Vite 模块打包依赖图、Airflow 任务调度。' },
        { title: '互联网网页链接与 PageRank 权重', tag: '搜索引擎', why: '网页通过超链接互相指向，构成万亿级有向巨图。', example: '网页爬虫遍历、推荐系统协同过滤二部图。' }
      ],
      keyTakeaway: '点多边少用邻接表，点少边密用矩阵；BFS 靠队列找最近，DFS 靠栈探深浅；一定记得标记 visited！',
      pitfalls: [
        '写 BFS 时把 visited.add(v) 写在了 pop 之后而非 push 之时，导致重复入队。',
        'Python 建邻接矩阵写成 [[0] * n] * n，改一个点牵动整列一起变。'
      ]
    },

    {
      domainId: 'data-structures',
      category: '图与集合',
      id: 'union-find',
      name: '并查集',
      enName: 'Union-Find (Disjoint Set)',
      badge: '近 O(1) 连通',
      summary: '专门用于维护“动态不相交集合”合并与归属查询的高效树形森林结构，经路径压缩优化后单次操作接近常数 O(1)。',
      memoryModel: '底层通常只需要两个极简的一维整数数组：parent[] 与 rank[]（或 size[]）。每个元素初始化时自成一派：parent[i] = i。合并两派时只需把一棵树的根节点挂到另一棵树的根节点下。两大核心黑科技：1) 路径压缩（Find 时把沿途经过的所有节点直接改挂到最顶层大老板根下）；2) 按秩合并（总是把矮树挂到高树下，防止树退化）。',
      complexity: {
        access: { text: '查根 O(α(n))', level: 'good' },
        search: { text: '判连通 O(α(n))', level: 'good' },
        insert: { text: '合并 O(α(n))', level: 'good' },
        delete: { text: '不支持直接拆', level: 'bad' },
        space: { text: 'O(n)', level: 'good' },
        note: 'α(n) 是反阿克曼函数，在宇宙原子数量范围内 α(n) <= 4，工程上等价于 O(1)！'
      },
      cpp: {
        header: '手写极简类（标准库无原生类，15行即可手搓）',
        container: 'parent[] + rank[] 森林数组',
        apis: [
          ['find(x)', '查找 x 所在集合的代表根，顺便完成路径压缩', '均摊 O(α(n))'],
          ['unite(a, b)', '按秩将 a 和 b 所在集合合并为一派', '均摊 O(α(n))'],
          ['connected(a, b)', '判断 find(a) == find(b)', '均摊 O(α(n))']
        ],
        builtinCode:
`#include <cassert>
#include <utility>
#include <iostream>
#include <numeric>
#include <vector>

// C++ 标准库未内置并查集，比赛与工程中通常直接写下面这个 20 行模板
struct UnionFind {
    std::vector<int> parent, rank;
    int components;

    explicit UnionFind(int n) : parent(n), rank(n, 0), components(n) {
        std::iota(parent.begin(), parent.end(), 0); // parent[i] = i
    }

    int find(int x) {
        return parent[x] == x ? x : (parent[x] = find(parent[x])); // 路径压缩
    }

    bool unite(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false; // 本就在同一集合
        if (rank[ra] < rank[rb]) std::swap(ra, rb);
        parent[rb] = ra;            // 按秩合并：矮树挂到高树下
        if (rank[ra] == rank[rb]) ++rank[ra];
        --components;
        return true;
    }
};

int main() {
    UnionFind uf(5);
    uf.unite(0, 1); uf.unite(1, 2); uf.unite(3, 4);
    std::cout << std::boolalpha << (uf.find(0) == uf.find(2)) << ", 连通分量: " << uf.components << "\\n";
    assert(uf.find(0) == uf.find(2));
    assert(uf.find(0) != uf.find(3));
    assert(uf.components == 2);
    return 0;
}`,
        tips: [
          '一定要把合并后的根节点找出来再连：parent[find(b)] = find(a)！如果直接写 parent[b] = a 会破坏原树结构。',
          '并查集非常适合“只加边不删边”的连通性判断；如果题目涉及动态删边，需逆序离线倒着加边或改用动态图算法。'
        ],
        customCode:
`// 迭代版 find（避免递归极深风险，且同样完整实现路径压缩）
#include <cassert>
#include <utility>
#include <vector>

class IterativeUF {
    std::vector<int> parent_, size_;

public:
    explicit IterativeUF(int n) : parent_(n), size_(n, 1) {
        for (int i = 0; i < n; ++i) parent_[i] = i;
    }

    int find(int x) {
        int root = x;
        while (parent_[root] != root) root = parent_[root];
        // 第二遍从 x 往上把沿途节点全部直连到 root
        while (x != root) {
            int nxt = parent_[x];
            parent_[x] = root;
            x = nxt;
        }
        return root;
    }

    void unite(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size_[ra] < size_[rb]) std::swap(ra, rb);
        parent_[rb] = ra;
        size_[ra] += size_[rb]; // 按集合大小合并也是常用做法
    }
};

int main() {
    IterativeUF uf(5);
    uf.unite(0, 1);
    uf.unite(2, 3);
    uf.unite(1, 3);

    assert(uf.find(0) == uf.find(3));
    assert(uf.find(0) != uf.find(4));
    return 0;
}`
      },
      python: {
        header: '手写极简类（标准库无原生封装）',
        container: 'parent + rank 列表（或 dict）',
        apis: [
          ['find(x)', '向上找根 + 路径压缩（parent[x] = find(parent[x])）', '近 O(1)'],
          ['union(a, b)', '合并两棵树，若本就同根返回 False（说明成环！）', '近 O(1)'],
          ['connected(a, b)', '判断两个元素是否同属一个集合', '近 O(1)']
        ],
        builtinCode:
`class UnionFind:
    def __init__(self, n: int) -> None:
        self.parent = list(range(n))
        self.rank = [0] * n
        self.count = n

    def find(self, x: int) -> int:
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])  # 路径压缩
        return self.parent[x]

    def union(self, a: int, b: int) -> bool:
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1
        self.count -= 1
        return True

uf = UnionFind(6)
uf.union(0, 1); uf.union(1, 2); uf.union(4, 5)
print("0与2连通:", uf.find(0) == uf.find(2), "当前分组数:", uf.count)

assert uf.find(0) == uf.find(2)
assert uf.find(0) != uf.find(4)
assert uf.count == 3`,
        tips: [
          '如果节点是字符串（如邮箱、用户名）而不是 0..n-1 整数，可以把 parent 列表直接换成字典 self.parent = {}，用 find(x) 动态初始化即可。',
          '执行 path compression（路径压缩）后，树的高度实际已经变矮，rank 数组此时记录的是“上界估高”而非严格真实高度，这完全正常且不影响复杂度证明。'
        ],
        customCode:
`class DictUnionFind:
    """支持任意字符串/对象作为元素的泛用并查集"""
    def __init__(self) -> None:
        self.parent = {}
        self.size = {}

    def add(self, x) -> None:
        if x not in self.parent:
            self.parent[x] = x
            self.size[x] = 1

    def find(self, x):
        self.add(x)
        root = x
        while self.parent[root] != root:
            root = self.parent[root]
        while x != root:
            nxt = self.parent[x]
            self.parent[x] = root
            x = nxt
        return root

    def union(self, a, b) -> bool:
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False
        if self.size[ra] < self.size[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        self.size[ra] += self.size[rb]
        return True

if __name__ == "__main__":
    uf = DictUnionFind()
    uf.add("D")
    uf.union("A", "B")
    uf.union("B", "C")
    duplicate = uf.union("A", "C")

    assert uf.find("A") == uf.find("C")
    assert uf.find("A") != uf.find("D")
    assert not duplicate`
      },
      scenarios: [
        { title: '朋友圈连通分量与账户合并', tag: '社交/数据清洗', why: '已知多个相同手机号/邮箱属于同一个人，快速把散落账户归并成组。', example: 'LeetCode 账户合并、微信朋友圈数量统计。' },
        { title: 'Kruskal 最小生成树与无向图判环', tag: '核心图论', why: '加边前先判 find(u) == find(v)，若已连通说明这条边会构成环！', example: '光缆铺设最小造价、电网连通规划、冗余连接检测。' },
        { title: '图像处理像素区域分割与迷宫生成', tag: '图形/游戏', why: '随机打通相邻格子墙壁直到起点和终点归属同一集合，即可生成唯一通路迷宫。', example: '游戏迷宫随机生成、图像连通域标记。' },
        { title: '网络节点实时连通性诊断', tag: '分布式系统', why: '动态记录机房服务器连线状态，O(1) 判定任意两台机器是否互通。', example: '集群脑裂检测、动态网状连通监控。' }
      ],
      keyTakeaway: '找大哥看是不是一伙的（Find 顺便让小弟全部直连大哥），两伙合并时小帮派拜大帮派为老大（按秩合并）。',
      pitfalls: [
        '合并时误写 parent[b] = a 而不是 parent[find(b)] = find(a)，直接把两棵树扯断。',
        '用未压缩的递归版面对几万深度链条，容易爆栈；或者错误以为路径压缩后可以直接拿 parent[x] 当代表根（必须调用 find(x) 才会触发压缩和拿到最新根）。'
      ]
    }
  ];

  nonlinearTopics.forEach(function (topic) {
    CSLab.registerTopic(topic);
  });
})(window);

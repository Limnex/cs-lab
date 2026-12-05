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
      pendingSubmodes: ['forward-star'],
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
        noStdlibNotice: 'C++ STL 没有直接可用的通用图结构封装。',
        underlyingHeaders: ['<cassert>', '<sstream>', '<iostream>', '<vector>'],
        templateCode:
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
}`,
        tips: [
          '图可能带环！执行 BFS 或 DFS 时如果不维护 visited 访问数组，程序必将无限死循环。',
          '在 BFS 中务必在“元素入队（push）”那一刻立刻设 vis[v] = true，如果拖到出队（pop）再标记，同一个节点会被多个邻居重复塞入队列导致指数级爆炸。'
        ]
      },
      python: {
        noStdlibNotice: 'Python 标准库没有直接可用的通用图结构封装。',
        underlyingHeaders: ['dict', 'list', 'set'],
        templateCode:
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
    assert graph.dfs("E") == ["E"]`,
        tips: [
          '表示邻接矩阵时小心 Python 浅拷贝陷阱：必须写 [[0] * n for _ in range(n)]，绝对不能写成 [[0] * n] * n（后者会让所有行共享同一列表！）。',
          '现实工程中几乎全用邻接表（稀疏图省海量空间）；仅在点数极少（<500）或需要 Floyd-Warshall 全源最短路时才用邻接矩阵。'
        ]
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

  // ==================== 13. 图 (Graph) ====================
  CSLab.registerVisualizer('graph', function (host, helpers) {
    var directed = false;
    var vertices = [];
    var edges = []; // [{ u, v }]
    var repView = helpers.initialSubmode === 'adjacency-matrix' ? 'matrix' : 'list'; // 'list' | 'matrix'
    var nodeStates = {}; // id -> 'active'|'found'|'warn'
    var visitedOrder = [];
    var auxLabel = '';
    var auxItems = [];
    var hoverNode = '';
    var logState = { text: '', comp: '', tone: '' };

    var PRESET_POS = [
      { id: 'A', x: 100, y: 72 },
      { id: 'B', x: 250, y: 50 },
      { id: 'C', x: 110, y: 206 },
      { id: 'D', x: 265, y: 175 },
      { id: 'E', x: 395, y: 80 },
      { id: 'F', x: 395, y: 215 },
      { id: 'G', x: 46, y: 140 },
      { id: 'H', x: 325, y: 120 }
    ];

    function initDefault() {
      vertices = PRESET_POS.slice(0, 6).map(function (p) { return { id: p.id, x: p.x, y: p.y }; });
      edges = [
        { u: 'A', v: 'B' },
        { u: 'A', v: 'C' },
        { u: 'B', v: 'D' },
        { u: 'B', v: 'E' },
        { u: 'C', v: 'D' },
        { u: 'D', v: 'F' },
        { u: 'E', v: 'F' }
      ];
      nodeStates = {};
      visitedOrder = [];
      auxLabel = '';
      auxItems = [];
      hoverNode = '';
    }
    initDefault();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<button id="grModeBtn" class="btn btn-sm" type="button">当前：无向图 (点击切换)</button>' +
          '<button id="grAddVBtn" class="btn btn-sm" type="button">+ 添加顶点</button>' +
          '<select id="grU" class="select-sm"></select>' +
          '<span style="font-size:12px;color:var(--text-muted);">→</span>' +
          '<select id="grV" class="select-sm"></select>' +
          '<button id="grAddEBtn" class="btn btn-primary btn-sm" type="button">+ 添加边</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<span style="font-size:12px;color:var(--text-muted);">起点</span>' +
          '<select id="grStart" class="select-sm"></select>' +
          '<button id="grBfsBtn" class="btn btn-accent btn-sm" type="button">BFS 广度优先</button>' +
          '<button id="grDfsBtn" class="btn btn-accent btn-sm" type="button">DFS 深度优先</button>' +
          '<button id="grResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="grStage"></div>' +
      '<div class="viz-step-log" id="grLog"></div>'
    );

    var stage = host.querySelector('#grStage');
    var logEl = host.querySelector('#grLog');
    var modeBtn = host.querySelector('#grModeBtn');
    var selU = host.querySelector('#grU');
    var selV = host.querySelector('#grV');
    var selStart = host.querySelector('#grStart');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function syncSelectors() {
      var opts = vertices.map(function (v) { return '<option value="' + v.id + '">' + v.id + '</option>'; }).join('');
      var uOld = selU.value || 'A';
      var vOld = selV.value || (vertices[3] ? vertices[3].id : 'B');
      var sOld = selStart.value || 'A';
      selU.innerHTML = opts;
      selV.innerHTML = opts;
      selStart.innerHTML = opts;
      if (vertices.some(function (x) { return x.id === uOld; })) selU.value = uOld;
      if (vertices.some(function (x) { return x.id === vOld; })) selV.value = vOld;
      if (vertices.some(function (x) { return x.id === sOld; })) selStart.value = sOld;
      modeBtn.textContent = directed ? '当前：有向图 (点击切换)' : '当前：无向图 (点击切换)';
    }

    function buildAdjList() {
      var adj = {};
      vertices.forEach(function (v) { adj[v.id] = []; });
      edges.forEach(function (e) {
        if (adj[e.u].indexOf(e.v) < 0) adj[e.u].push(e.v);
        if (!directed && adj[e.v].indexOf(e.u) < 0) adj[e.v].push(e.u);
      });
      Object.keys(adj).forEach(function (k) { adj[k].sort(); });
      return adj;
    }

    function getPos(id) {
      return vertices.find(function (v) { return v.id === id; });
    }

    function render() {
      syncSelectors();
      var adj = buildAdjList();
      var edgeCount = edges.length;

      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">顶点数 |V|: <strong>' + vertices.length + '</strong></span>' +
          '<span class="metric-chip">边数 |E|: <strong>' + edgeCount + '</strong></span>' +
          '<span class="metric-chip">图类型: <strong>' + (directed ? '有向图 (带箭头)' : '无向图 (对称边)') + '</strong></span>' +
        '</div>'
      );

      var defs = directed
        ? '<defs><marker id="grArrow" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--primary)" /></marker></defs>'
        : '';

      var edgesSvg = edges.map(function (e) {
        var p1 = getPos(e.u);
        var p2 = getPos(e.v);
        if (!p1 || !p2) return '';
        var hl = hoverNode && (e.u === hoverNode || (!directed && e.v === hoverNode));
        var marker = directed ? ' marker-end="url(#grArrow)"' : '';
        return '<line class="svg-edge' + (hl ? ' active' : '') + '" x1="' + p1.x + '" y1="' + p1.y + '" x2="' + p2.x + '" y2="' + p2.y + '"' + marker + ' />';
      }).join('');

      var nodesSvg = vertices.map(function (v) {
        var st = nodeStates[v.id] || (hoverNode === v.id ? 'selected' : '');
        var cls = 'svg-node' + (st ? ' ' + st : '');
        return (
          '<g class="' + cls + '" data-gr-node="' + v.id + '" style="cursor:pointer;">' +
            '<circle cx="' + v.x + '" cy="' + v.y + '" r="19" />' +
            '<text class="node-label" x="' + v.x + '" y="' + v.y + '">' + v.id + '</text>' +
          '</g>'
        );
      }).join('');

      var repHtml = '';
      if (repView === 'list') {
        var rows = vertices.map(function (v) {
          var act = (hoverNode === v.id || nodeStates[v.id] === 'active') ? ' class="active"' : '';
          var nbrs = adj[v.id].length
            ? adj[v.id].map(function (n) { return '<span class="seq-chip">' + n + '</span>'; }).join(' ')
            : '<span style="color:var(--text-muted);font-size:11px;">无出边</span>';
          return '<tr' + act + '><th>' + v.id + '</th><td style="text-align:left;">' + nbrs + '</td></tr>';
        }).join('');
        repHtml = '<table class="adj-table"><thead><tr><th style="width:54px;">顶点</th><th style="text-align:left;">邻接表 (邻居列表)</th></tr></thead><tbody>' + rows + '</tbody></table>';
      } else {
        var headCols = '<tr><th></th>' + vertices.map(function (v) { return '<th>' + v.id + '</th>'; }).join('') + '</tr>';
        var bodyRows = vertices.map(function (u) {
          var act = (hoverNode === u.id || nodeStates[u.id] === 'active') ? ' class="active"' : '';
          var cells = vertices.map(function (v) {
            var has = adj[u.id].indexOf(v.id) >= 0;
            return '<td class="' + (has ? 'adj-cell-on' : '') + '">' + (has ? '1' : '0') + '</td>';
          }).join('');
          return '<tr' + act + '><th>' + u.id + '</th>' + cells + '</tr>';
        }).join('');
        repHtml = '<table class="adj-table"><thead>' + headCols + '</thead><tbody>' + bodyRows + '</tbody></table>';
      }

      var auxStrip = '';
      if (auxLabel || visitedOrder.length) {
        auxStrip = (
          '<div class="seq-strip">' +
            (auxLabel ? '<strong>' + CSLab.escapeHtml(auxLabel) + '：</strong>' + (auxItems.length ? auxItems.map(function (x) { return '<span class="seq-chip">' + x + '</span>'; }).join(' ') : '<span style="color:var(--text-muted);">空</span>') + ' &nbsp;|&nbsp; ' : '') +
            '<strong>访问顺序：</strong>' + (visitedOrder.length ? visitedOrder.map(function (x) { return '<span class="seq-chip" style="background:var(--good-bg);color:var(--good-text);">' + x + '</span>'; }).join('<span>→</span>') : '-') +
          '</div>'
        );
      }

      stage.innerHTML = (
        metrics +
        '<div class="viz-split">' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>图拓扑视图（悬停顶点联动右侧存储表）</span></div>' +
            '<div class="svg-wrap"><svg class="svg-stage" width="465" height="270" viewBox="0 0 465 270">' + defs + edgesSvg + nodesSvg + '</svg></div>' +
          '</div>' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title" style="margin-top:0;">' +
              '<span>底层存储表示</span>' +
              '<div class="segmented" id="grRepSeg">' +
                '<button type="button" class="seg-btn' + (repView === 'list' ? ' active' : '') + '" data-rep="list">邻接表</button>' +
                '<button type="button" class="seg-btn' + (repView === 'matrix' ? ' active' : '') + '" data-rep="matrix">邻接矩阵</button>' +
              '</div>' +
            '</div>' +
            repHtml +
          '</div>' +
        '</div>' +
        auxStrip
      );

      var repSeg = stage.querySelector('#grRepSeg');
      if (repSeg) {
        repSeg.querySelectorAll('.seg-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            repView = btn.getAttribute('data-rep');
            render();
            helpers.onSubmodeChange?.('adjacency-' + repView);
          });
        });
      }

      stage.querySelectorAll('[data-gr-node]').forEach(function (g) {
        g.addEventListener('mouseenter', function () {
          hoverNode = g.getAttribute('data-gr-node');
          render();
        });
        g.addEventListener('mouseleave', function () {
          hoverNode = '';
          render();
        });
      });
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          directed: directed,
          vertices: vertices,
          edges: edges,
          nodeStates: nodeStates,
          visitedOrder: visitedOrder,
          auxLabel: auxLabel,
          auxItems: auxItems,
          logState: logState
        };
      },
      restore: function (s) {
        directed = Boolean(s.directed);
        vertices = s.vertices;
        edges = s.edges;
        nodeStates = s.nodeStates || {};
        visitedOrder = s.visitedOrder || [];
        auxLabel = s.auxLabel || '';
        auxItems = s.auxItems || [];
        hoverNode = '';
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    modeBtn.addEventListener('click', function () {
      runner.recordInstant(function () {
        directed = !directed;
        nodeStates = {}; visitedOrder = []; auxLabel = ''; auxItems = [];
        setLog('已切换为【' + (directed ? '有向图' : '无向图') + '】，观察右侧邻接表/矩阵的对称性变化！', '模式切换');
        render();
      });
    });

    host.querySelector('#grAddVBtn').addEventListener('click', function () {
      if (vertices.length >= PRESET_POS.length) {
        setLog('演示画布最多支持 8 个顶点 (A~H)。', '上限', 'warn');
        return;
      }
      runner.recordInstant(function () {
        var nextP = PRESET_POS[vertices.length];
        vertices.push({ id: nextP.id, x: nextP.x, y: nextP.y });
        setLog('已添加新顶点 ' + nextP.id + '。', '添加顶点', 'success');
        render();
      });
    });

    host.querySelector('#grAddEBtn').addEventListener('click', function () {
      var u = selU.value;
      var v = selV.value;
      if (u === v) { setLog('暂不演示自环边，请选择两个不同顶点。', '校验', 'warn'); return; }
      var exists = edges.some(function (e) {
        return (e.u === u && e.v === v) || (!directed && e.u === v && e.v === u);
      });
      if (exists) {
        setLog('边 ' + u + (directed ? ' → ' : ' — ') + v + ' 已存在！', '重复边', 'warn');
        return;
      }
      runner.recordInstant(function () {
        edges.push({ u: u, v: v });
        setLog('已添加边 ' + u + (directed ? ' → ' : ' — ') + v + '，并同步更新邻接表与邻接矩阵。', 'O(1)', 'success');
        render();
      });
    });

    host.querySelector('#grBfsBtn').addEventListener('click', function () {
      var start = selStart.value || 'A';
      runner.run(async function (tok) {
        var adj = buildAdjList();
        var vis = {};
        var q = [start];
        vis[start] = true;
        nodeStates = {};
        visitedOrder = [];
        auxLabel = '辅助队列 Queue';
        auxItems = q.slice();
        nodeStates[start] = 'warn';
        setLog('BFS 初始化：起点 ' + start + ' 入队并立即标记为已访问。', 'BFS 初始化');
        render();
        if (!(await runner.sleep(500, tok))) return;

        while (q.length) {
          var u = q.shift();
          visitedOrder.push(u);
          nodeStates[u] = 'active';
          auxItems = q.slice();
          setLog('队头出队并访问顶点 ' + u + '，扫描其邻接表 [' + adj[u].join(', ') + ']...', 'BFS 出队');
          render();
          if (!(await runner.sleep(500, tok))) return;

          for (var i = 0; i < adj[u].length; i++) {
            var nxt = adj[u][i];
            if (!vis[nxt]) {
              vis[nxt] = true;
              q.push(nxt);
              nodeStates[nxt] = 'warn';
              auxItems = q.slice();
              setLog('发现未访问邻居 ' + nxt + '，标记 visited 并压入队尾！', '入队');
              render();
              if (!(await runner.sleep(420, tok))) return;
            }
          }
          nodeStates[u] = 'found';
        }
        auxItems = [];
        setLog('BFS 遍历完成（按距离由近及远逐层扩张）：' + visitedOrder.join(' → '), 'O(V + E)', 'success');
        render();
      });
    });

    host.querySelector('#grDfsBtn').addEventListener('click', function () {
      var start = selStart.value || 'A';
      runner.run(async function (tok) {
        var adj = buildAdjList();
        var vis = {};
        var stack = [start];
        nodeStates = {};
        visitedOrder = [];
        auxLabel = '辅助栈 Stack';
        auxItems = stack.slice();

        while (stack.length) {
          var u = stack.pop();
          if (vis[u]) continue;
          vis[u] = true;
          visitedOrder.push(u);
          nodeStates[u] = 'active';
          auxItems = stack.slice();
          setLog('从栈顶弹出并深入访问 ' + u + '...', 'DFS 深入');
          render();
          if (!(await runner.sleep(500, tok))) return;

          var nbrs = adj[u].slice().reverse();
          for (var i = 0; i < nbrs.length; i++) {
            if (!vis[nbrs[i]]) {
              stack.push(nbrs[i]);
              nodeStates[nbrs[i]] = 'warn';
            }
          }
          auxItems = stack.slice();
          setLog('将 ' + u + ' 的未访问邻居压入辅助栈，准备继续向深处探索。', '压栈');
          render();
          if (!(await runner.sleep(450, tok))) return;
          nodeStates[u] = 'found';
        }
        auxItems = [];
        setLog('DFS 深度优先遍历完成：' + visitedOrder.join(' → '), 'O(V + E)', 'success');
        render();
      });
    });

    host.querySelector('#grResetBtn').addEventListener('click', function () {
      runner.start();
      directed = false;
      initDefault();
      setLog('已重置图。可切换【无向图/有向图】及右侧【邻接表/邻接矩阵】对比观察。', '就绪');
      render();
    });

    setLog('运行 BFS / DFS 观察辅助队列与辅助栈的实时状态，并在右侧切换【邻接表】与【邻接矩阵】！', 'Graph');
    render();
    return { destroy: function () { runner.destroy(); } };
  });
})(window);

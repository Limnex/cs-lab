(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  [
    {
      ...CSLab.getTopicIndexEntry('union-find'),
      id: 'union-find',
      code: 'T37',
      domainId: 'advanced-ds',
      kind: 'ds',
      codePolicy: 'template-only',
      bundleId: 'adv-ds-dsu-trie',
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
        noStdlibNotice: 'C++ STL 没有直接可用的并查集封装。',
        underlyingHeaders: ['<cassert>', '<utility>', '<vector>'],
        templateCode:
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
}`,
        tips: [
          '一定要把合并后的根节点找出来再连：parent[find(b)] = find(a)！如果直接写 parent[b] = a 会破坏原树结构。',
          '并查集非常适合“只加边不删边”的连通性判断；如果题目涉及动态删边，需逆序离线倒着加边或改用动态图算法。'
        ]
      },
      python: {
        noStdlibNotice: 'Python 标准库没有直接可用的并查集封装。',
        underlyingHeaders: ['dict（内置类型）'],
        templateCode:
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
    assert not duplicate`,
        tips: [
          '如果节点是字符串（如邮箱、用户名）而不是 0..n-1 整数，可以把 parent 列表直接换成字典 self.parent = {}，用 find(x) 动态初始化即可。',
          '执行 path compression（路径压缩）后，树的高度实际已经变矮，rank 数组此时记录的是“上界估高”而非严格真实高度，这完全正常且不影响复杂度证明。'
        ]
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
    },

    {
      ...CSLab.getTopicIndexEntry('trie'),
      id: 'trie',
      code: 'T38',
      domainId: 'advanced-ds',
      kind: 'ds',
      codePolicy: 'template-only',
      bundleId: 'adv-ds-dsu-trie',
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
        noStdlibNotice: 'C++ STL 没有直接可用的字典树封装。',
        underlyingHeaders: ['<cassert>', '<algorithm>', '<unordered_map>', '<string>', '<vector>'],
        templateCode:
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
}`,
        tips: [
          '如果字符集仅有小写英文 a-z，用固定长度 26 的数组最快；如果包含中文、数字或符号，必须把 children 换成 std::unordered_map<char, TrieNode*>，否则内存爆炸。',
          '工程上为了省内存，会把只有单一分支的长路径压缩成一条边（称为压缩前缀树 / Radix Tree / 基数树）。'
        ]
      },
      python: {
        noStdlibNotice: 'Python 标准库没有直接可用的字典树封装。',
        underlyingHeaders: ['dict（内置类型）'],
        templateCode:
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
    assert tree.autocomplete("car") == []`,
        tips: [
          '用字典 node["#"] = True 做词尾标记写法极其短小，但在需要给节点附带词频、权重等更多信息时，建议老老实实定义 TrieNode 类。',
          '若只需做精确查词不做前缀联想，普通哈希表（dict/set）通常比 Trie 更省内存。'
        ]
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

  // ==================== 14. 并查集 (Union-Find) ====================
  CSLab.registerVisualizer('union-find', function (host, helpers) {
    var N = 8;
    var parent = [];
    var rank = [];
    var nodeStates = {}; // idx -> 'active'|'found'|'warn'
    var logState = { text: '', comp: '', tone: '' };

    function initDefault() {
      parent = [];
      rank = [];
      for (var i = 0; i < N; i++) { parent.push(i); rank.push(0); }
      parent[1] = 0; rank[0] = 1;
      parent[2] = 1; rank[0] = 2;
      parent[5] = 4; rank[4] = 1;
      nodeStates = {};
    }
    initDefault();

    var optsHtml = '';
    for (var k = 0; k < N; k++) optsHtml += '<option value="' + k + '">' + k + '</option>';

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<span style="font-size:12px;color:var(--text-muted);">元素 a</span>' +
          '<select id="ufA" class="select-sm">' + optsHtml + '</select>' +
          '<span style="font-size:12px;color:var(--text-muted);">元素 b</span>' +
          '<select id="ufB" class="select-sm">' + optsHtml + '</select>' +
          '<button id="ufUnionBtn" class="btn btn-primary btn-sm" type="button">合并 union(a, b)</button>' +
          '<button id="ufConnBtn" class="btn btn-sm" type="button">判连通 connected(a, b)</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="ufFindBtn" class="btn btn-accent btn-sm" type="button">find(a) + 路径压缩</button>' +
          '<button id="ufResetBtn" class="btn btn-sm" type="button">重置(含示范链)</button>' +
          '<button id="ufFreshBtn" class="btn btn-sm" type="button">全部打散(8派)</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="ufStage"></div>' +
      '<div class="viz-step-log" id="ufLog"></div>'
    );

    var stage = host.querySelector('#ufStage');
    var logEl = host.querySelector('#ufLog');
    var selA = host.querySelector('#ufA');
    var selB = host.querySelector('#ufB');
    selA.value = '2';
    selB.value = '4';

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function countComponents() {
      var c = 0;
      for (var i = 0; i < N; i++) if (parent[i] === i) c++;
      return c;
    }

    function layoutForest() {
      var children = [];
      for (var i = 0; i < N; i++) children.push([]);
      var roots = [];
      for (var j = 0; j < N; j++) {
        if (parent[j] === j) roots.push(j);
        else children[parent[j]].push(j);
      }

      var xGap = 54;
      var yGap = 58;
      var widthMap = {};
      var maxD = 0;

      function measure(u, d) {
        if (d > maxD) maxD = d;
        if (!children[u].length) { widthMap[u] = 1; return 1; }
        var sum = 0;
        children[u].forEach(function (c) { sum += measure(c, d + 1); });
        widthMap[u] = sum;
        return sum;
      }
      roots.forEach(function (r) { measure(r, 0); });

      var nodes = [];
      var edges = [];
      function assign(u, leftX, depth) {
        var cx = 24 + (leftX + widthMap[u] / 2) * xGap;
        var cy = 34 + depth * yGap;
        nodes.push({ id: u, x: cx, y: cy, isRoot: parent[u] === u });
        var curLeft = leftX;
        children[u].forEach(function (c) {
          var cPos = assign(c, curLeft, depth + 1);
          edges.push({ x1: cx, y1: cy, x2: cPos.x, y2: cPos.y });
          curLeft += widthMap[c];
        });
        return { x: cx, y: cy };
      }

      var offset = 0;
      roots.forEach(function (r) {
        assign(r, offset, 0);
        offset += widthMap[r];
      });

      return {
        nodes: nodes,
        edges: edges,
        width: Math.max(460, offset * xGap + 48),
        height: Math.max(190, (maxD + 1) * yGap + 24)
      };
    }

    function render() {
      var l = layoutForest();
      var edgesSvg = l.edges.map(function (e) {
        return '<line class="svg-edge" x1="' + e.x1 + '" y1="' + e.y1 + '" x2="' + e.x2 + '" y2="' + e.y2 + '" />';
      }).join('');
      var nodesSvg = l.nodes.map(function (p) {
        var st = nodeStates[p.id] || '';
        var cls = 'svg-node' + (st ? ' ' + st : '');
        var rootTag = p.isRoot ? '<text class="node-sub" x="' + p.x + '" y="' + (p.y - 24) + '" style="fill:var(--primary);font-weight:700;">根</text>' : '';
        return (
          '<g class="' + cls + '">' +
            rootTag +
            '<circle cx="' + p.x + '" cy="' + p.y + '" r="18" />' +
            '<text class="node-label" x="' + p.x + '" y="' + p.y + '">' + p.id + '</text>' +
          '</g>'
        );
      }).join('');

      var idxHeaders = '';
      var parentCells = '';
      var rankCells = '';
      for (var i = 0; i < N; i++) {
        var hl = nodeStates[i] ? ' class="adj-cell-on"' : '';
        idxHeaders += '<th>[' + i + ']</th>';
        parentCells += '<td' + hl + '>' + parent[i] + (parent[i] === i ? ' (自根)' : '') + '</td>';
        rankCells += '<td>' + rank[i] + '</td>';
      }

      stage.innerHTML = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">总元素: <strong>' + N + '</strong></span>' +
          '<span class="metric-chip">当前连通分量（独立门派数）: <strong>' + countComponents() + '</strong></span>' +
        '</div>' +
        '<div class="svg-wrap"><svg class="svg-stage" width="' + l.width + '" height="' + l.height + '" viewBox="0 0 ' + l.width + ' ' + l.height + '">' + edgesSvg + nodesSvg + '</svg></div>' +
        '<div class="viz-subpanel-title"><span>底层 parent[] 与 rank[] 数组（每个节点只记录自己的直接父节点）</span></div>' +
        '<div class="overview-table-wrap"><table class="adj-table">' +
          '<thead><tr><th>元素 i</th>' + idxHeaders + '</tr></thead>' +
          '<tbody><tr><th>parent[i]</th>' + parentCells + '</tr><tr><th>rank[i]</th>' + rankCells + '</tr></tbody>' +
        '</table></div>'
      );
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          parent: parent,
          rank: rank,
          nodeStates: nodeStates,
          logState: logState
        };
      },
      restore: function (s) {
        parent = s.parent;
        rank = s.rank;
        nodeStates = s.nodeStates || {};
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    async function animatedFind(x, tok, msgPrefix) {
      var path = [];
      var cur = x;
      while (true) {
        path.push(cur);
        nodeStates[cur] = 'active';
        setLog(msgPrefix + '顺着 parent[] 向上寻根：' + path.join(' → '), '寻根中');
        render();
        if (!(await runner.sleep(420, tok))) return null;
        if (parent[cur] === cur) break;
        cur = parent[cur];
      }
      var root = cur;
      nodeStates[root] = 'found';
      if (path.length > 2) {
        setLog('触发【路径压缩】！把沿途节点 [' + path.slice(0, -1).join(', ') + '] 的 parent 全部直接指向根 ' + root + '！', '路径压缩', 'warn');
        render();
        if (!(await runner.sleep(560, tok))) return null;
        for (var i = 0; i < path.length - 1; i++) {
          parent[path[i]] = root;
          nodeStates[path[i]] = 'found';
        }
        setLog('路径已扁平化：[' + path.slice(0, -1).join(', ') + '] 现已直接指向根 ' + root + '！', '压缩完成', 'success');
        render();
        if (!(await runner.sleep(450, tok))) return null;
      }
      return root;
    }

    host.querySelector('#ufFindBtn').addEventListener('click', function () {
      var a = parseInt(selA.value, 10);
      runner.run(async function (tok) {
        nodeStates = {};
        var root = await animatedFind(a, tok, 'find(' + a + ')：');
        if (root === null) return;
        setLog('find(' + a + ') 完成，所属集合代表根为 ' + root + '，沿途路径已压缩扁平化！', '近 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#ufUnionBtn').addEventListener('click', function () {
      var a = parseInt(selA.value, 10);
      var b = parseInt(selB.value, 10);
      runner.run(async function (tok) {
        nodeStates = {};
        var ra = await animatedFind(a, tok, '寻找 ' + a + ' 的根：');
        if (ra === null) return;
        var rb = await animatedFind(b, tok, '寻找 ' + b + ' 的根：');
        if (rb === null) return;

        if (ra === rb) {
          setLog(a + ' 与 ' + b + ' 早就归属同一个大哥 (' + ra + ')，无需再合并！', '本就连通', 'warn');
          render();
          return;
        }

        if (rank[ra] < rank[rb]) {
          var tmp = ra; ra = rb; rb = tmp;
        }
        parent[rb] = ra;
        if (rank[ra] === rank[rb]) rank[ra] += 1;
        nodeStates = {};
        nodeStates[ra] = 'found';
        nodeStates[rb] = 'active';
        setLog('按秩合并成功：将矮树根 ' + rb + ' 挂载到高树根 ' + ra + ' 下，连通分量减为 ' + countComponents() + '！', 'Union 完成', 'success');
        render();
      });
    });

    host.querySelector('#ufConnBtn').addEventListener('click', function () {
      var a = parseInt(selA.value, 10);
      var b = parseInt(selB.value, 10);
      runner.run(async function (tok) {
        nodeStates = {};
        var ra = await animatedFind(a, tok, '查 ' + a + ' 根：');
        if (ra === null) return;
        var rb = await animatedFind(b, tok, '查 ' + b + ' 根：');
        if (rb === null) return;
        var same = ra === rb;
        setLog('find(' + a + ')=' + ra + '，find(' + b + ')=' + rb + ' → ' + (same ? '两者连通（同一集合）✓' : '互不连通（不同集合）✗'), same ? '连通 ✓' : '不连通', same ? 'success' : 'warn');
        render();
      });
    });

    host.querySelector('#ufResetBtn').addEventListener('click', function () {
      runner.start();
      initDefault();
      selA.value = '2'; selB.value = '4';
      setLog('已重置演示森林（注意 2→1→0 形成了一条 2 层深链）。点击【find(a) + 路径压缩】体验扁平化！', '就绪');
      render();
    });

    host.querySelector('#ufFreshBtn').addEventListener('click', function () {
      runner.recordInstant(function () {
        for (var i = 0; i < N; i++) { parent[i] = i; rank[i] = 0; }
        nodeStates = {};
        setLog('全部打散为 8 个互不相交的独立集合（每个元素 parent[i]=i）。', '8 个集合');
        render();
      });
    });

    setLog('默认预置了一条链 2 → 1 → 0：直接点击【find(a) + 路径压缩】(a=2) 可直观看到 2 被拉直挂到根 0！', 'Union-Find');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 11. 字典树 / 前缀树 (Trie) ====================
  CSLab.registerVisualizer('trie', function (host, helpers) {
    var nextNodeId = 1;
    var root = null;
    var activePathIds = {}; // id -> 'active'|'found'|'warn'
    var matchedWords = [];
    var logState = { text: '', comp: '', tone: '' };

    function createTrieNode(ch) {
      return { id: 't' + (nextNodeId++), ch: ch || 'ROOT', isEnd: false, children: {} };
    }

    function insertWordSync(word) {
      var cur = root;
      for (var i = 0; i < word.length; i++) {
        var c = word[i];
        if (!cur.children[c]) cur.children[c] = createTrieNode(c);
        cur = cur.children[c];
      }
      cur.isEnd = true;
    }

    function initDefault() {
      nextNodeId = 1;
      root = createTrieNode('ROOT');
      ['cat', 'car', 'card', 'care', 'dog', 'do'].forEach(insertWordSync);
      activePathIds = {};
      matchedWords = [];
    }
    initDefault();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="trWord" class="input-sm" type="text" value="ca" maxlength="10" style="width:110px;" placeholder="英文单词/前缀" />' +
          '<button id="trInsBtn" class="btn btn-primary btn-sm" type="button">插入单词</button>' +
          '<button id="trSearchBtn" class="btn btn-sm" type="button">精确查找</button>' +
          '<button id="trPrefixBtn" class="btn btn-accent btn-sm" type="button">前缀补全</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<button id="trResetBtn" class="btn btn-sm" type="button">重置</button>' +
      '</div>' +
      '<div class="viz-stage" id="trStage"></div>' +
      '<div class="viz-step-log" id="trLog"></div>'
    );

    var stage = host.querySelector('#trStage');
    var logEl = host.querySelector('#trLog');
    var wordIn = host.querySelector('#trWord');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function collectAllWords(node, prefix, out) {
      if (node.isEnd) out.push(prefix);
      Object.keys(node.children).sort().forEach(function (c) {
        collectAllWords(node.children[c], prefix + c, out);
      });
    }

    function layoutTrie(trieRoot) {
      var xGap = 62;
      var yGap = 64;
      var maxD = 0;

      function measure(n, d) {
        if (d > maxD) maxD = d;
        var keys = Object.keys(n.children).sort();
        if (!keys.length) { n._w = 1; return 1; }
        var sum = 0;
        keys.forEach(function (k) { sum += measure(n.children[k], d + 1); });
        n._w = sum;
        return sum;
      }
      measure(trieRoot, 0);

      var nodes = [];
      var edges = [];
      function assign(n, leftX, depth) {
        var cx = 20 + (leftX + n._w / 2) * xGap;
        var cy = 32 + depth * yGap;
        nodes.push({ node: n, x: cx, y: cy });
        var curLeft = leftX;
        Object.keys(n.children).sort().forEach(function (k) {
          var child = n.children[k];
          var cPos = assign(child, curLeft, depth + 1);
          edges.push({ fromId: n.id, toId: child.id, ch: k, x1: cx, y1: cy, x2: cPos.x, y2: cPos.y });
          curLeft += child._w;
        });
        return { x: cx, y: cy };
      }
      assign(trieRoot, 0, 0);
      return {
        nodes: nodes,
        edges: edges,
        width: Math.max(460, trieRoot._w * xGap + 40),
        height: Math.max(220, (maxD + 1) * yGap + 24)
      };
    }

    function render() {
      var allWords = [];
      collectAllWords(root, '', allWords);
      var l = layoutTrie(root);

      var edgesSvg = l.edges.map(function (e) {
        var isAct = activePathIds[e.fromId] && activePathIds[e.toId];
        var cls = 'svg-edge' + (isAct ? ' active' : '');
        var mx = (e.x1 + e.x2) / 2;
        var my = (e.y1 + e.y2) / 2;
        return (
          '<line class="' + cls + '" x1="' + e.x1 + '" y1="' + e.y1 + '" x2="' + e.x2 + '" y2="' + e.y2 + '" />' +
          '<rect x="' + (mx - 9) + '" y="' + (my - 9) + '" width="18" height="18" rx="4" fill="var(--bg-surface)" stroke="var(--border)" />' +
          '<text x="' + mx + '" y="' + my + '" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" font-family="var(--font-mono)" fill="var(--primary)">' + CSLab.escapeHtml(e.ch) + '</text>'
        );
      }).join('');

      var nodesSvg = l.nodes.map(function (p) {
        var st = activePathIds[p.node.id] || '';
        var cls = 'svg-node' + (st ? ' ' + st : '');
        var label = p.node.ch === 'ROOT' ? '根' : p.node.ch;
        var endRing = p.node.isEnd
          ? '<circle cx="' + p.x + '" cy="' + p.y + '" r="22" fill="none" stroke="var(--good-text)" stroke-width="2" />' +
            '<circle cx="' + (p.x + 14) + '" cy="' + (p.y - 14) + '" r="4.5" fill="var(--good-text)" />'
          : '';
        return (
          '<g class="' + cls + '">' +
            endRing +
            '<circle cx="' + p.x + '" cy="' + p.y + '" r="17" />' +
            '<text class="node-label" x="' + p.x + '" y="' + p.y + '" style="font-size:12px;">' + CSLab.escapeHtml(label) + '</text>' +
          '</g>'
        );
      }).join('');

      var wordsChips = allWords.map(function (w) {
        var hit = matchedWords.indexOf(w) >= 0;
        return '<span class="seq-chip" style="' + (hit ? 'background:var(--good-bg);color:var(--good-text);border:1px solid var(--good-border);' : '') + '">' + CSLab.escapeHtml(w) + '</span>';
      }).join('');

      stage.innerHTML = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">已存词数: <strong>' + allWords.length + '</strong></span>' +
          '<span class="metric-chip">节点数: <strong>' + l.nodes.length + '</strong></span>' +
          '<span class="metric-chip">绿色外圈 / 绿点 = <strong>isEnd (完整词尾)</strong></span>' +
        '</div>' +
        '<div class="svg-wrap"><svg class="svg-stage" width="' + l.width + '" height="' + l.height + '" viewBox="0 0 ' + l.width + ' ' + l.height + '">' + edgesSvg + nodesSvg + '</svg></div>' +
        '<div class="seq-strip"><strong>词库单词：</strong>' + wordsChips + '</div>'
      );
    }

    function stripTrie(node) {
      var childrenCopy = {};
      Object.keys(node.children).forEach(function (k) {
        childrenCopy[k] = stripTrie(node.children[k]);
      });
      return { id: node.id, ch: node.ch, isEnd: node.isEnd, children: childrenCopy };
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          nextNodeId: nextNodeId,
          root: stripTrie(root),
          activePathIds: activePathIds,
          matchedWords: matchedWords,
          logState: logState
        };
      },
      restore: function (s) {
        nextNodeId = s.nextNodeId;
        root = s.root;
        activePathIds = s.activePathIds || {};
        matchedWords = s.matchedWords || [];
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    function normalizeWord(raw) {
      return String(raw || '').toLowerCase().replace(/[^a-z]/g, '');
    }

    host.querySelector('#trInsBtn').addEventListener('click', function () {
      var word = normalizeWord(wordIn.value);
      if (!word) { setLog('请输入纯英文字母单词！', '输入无效', 'danger'); return; }
      runner.run(async function (tok) {
        activePathIds = {}; activePathIds[root.id] = 'active';
        matchedWords = [];
        var cur = root;
        for (var i = 0; i < word.length; i++) {
          var ch = word[i];
          var created = false;
          if (!cur.children[ch]) {
            cur.children[ch] = createTrieNode(ch);
            created = true;
          }
          cur = cur.children[ch];
          activePathIds[cur.id] = created ? 'warn' : 'active';
          setLog((created ? '新建' : '复用已有公共') + '字符节点 "' + ch + '"...', '插入 ' + (i + 1) + '/' + word.length);
          render();
          if (!(await runner.sleep(360, tok))) return;
        }
        cur.isEnd = true;
        activePathIds[cur.id] = 'found';
        matchedWords = [word];
        setLog('单词 "' + word + '" 插入完成，并在末尾节点打上绿色 isEnd 词尾标记！', 'O(L)', 'success');
        render();
      });
    });

    host.querySelector('#trSearchBtn').addEventListener('click', function () {
      var word = normalizeWord(wordIn.value);
      if (!word) return;
      runner.run(async function (tok) {
        activePathIds = {}; activePathIds[root.id] = 'active';
        matchedWords = [];
        var cur = root;
        for (var i = 0; i < word.length; i++) {
          var ch = word[i];
          if (!cur.children[ch]) {
            setLog('路径在字符 "' + ch + '" 处中断，单词 "' + word + '" 不存在！', '未命中', 'danger');
            render();
            return;
          }
          cur = cur.children[ch];
          activePathIds[cur.id] = 'active';
          setLog('沿字符边 "' + ch + '" 向下匹配...', '步骤 ' + (i + 1) + '/' + word.length);
          render();
          if (!(await runner.sleep(340, tok))) return;
        }
        if (cur.isEnd) {
          activePathIds[cur.id] = 'found';
          matchedWords = [word];
          setLog('命中完整单词 "' + word + '"（路径走通且 isEnd == true）！', '精确命中 ✓', 'success');
        } else {
          activePathIds[cur.id] = 'warn';
          setLog('"' + word + '" 只是某单词的前缀（isEnd == false），不是完整收录的单词！', '仅为前缀', 'warn');
        }
        render();
      });
    });

    host.querySelector('#trPrefixBtn').addEventListener('click', function () {
      var prefix = normalizeWord(wordIn.value);
      if (!prefix) return;
      runner.run(async function (tok) {
        activePathIds = {}; activePathIds[root.id] = 'active';
        matchedWords = [];
        var cur = root;
        for (var i = 0; i < prefix.length; i++) {
          var ch = prefix[i];
          if (!cur.children[ch]) {
            setLog('没有任何单词以 "' + prefix + '" 开头！', '无匹配', 'warn');
            render();
            return;
          }
          cur = cur.children[ch];
          activePathIds[cur.id] = 'active';
          setLog('沿字符边 "' + ch + '" 定位前缀路径...', '前缀 ' + (i + 1) + '/' + prefix.length);
          render();
          if (!(await runner.sleep(340, tok))) return;
        }

        var cands = [];
        function markSubtree(node, str) {
          activePathIds[node.id] = node.isEnd ? 'found' : 'active';
          if (node.isEnd) cands.push(str);
          Object.keys(node.children).sort().forEach(function (k) {
            markSubtree(node.children[k], str + k);
          });
        }
        markSubtree(cur, prefix);
        matchedWords = cands;
        setLog('前缀 "' + prefix + '" 匹配成功！补全候选词共 ' + cands.length + ' 个：' + cands.join(', '), '前缀联想', 'success');
        render();
      });
    });

    host.querySelector('#trResetBtn').addEventListener('click', function () {
      runner.start();
      initDefault();
      wordIn.value = 'ca';
      setLog('已重置字典树。可输入 "ca" 点【前缀补全】，或输入 "ca" 点【精确查找】对比差异！', '就绪');
      render();
    });

    setLog('试试用 "ca" 分别点击【精确查找】和【前缀补全】，直观体会 isEnd 标志的作用！', 'Trie');
    render();
    return { destroy: function () { runner.destroy(); } };
  });
})(window);

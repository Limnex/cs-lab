(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  function register(id, title, description, columnDefs, rowDefs) {
    var columns = columnDefs.map(function (column) { return { key: column[0], label: column[1] }; });
    var rows = rowDefs.map(function (row) {
      var cells = {};
      columns.forEach(function (column, i) { cells[column.key] = row[i + 2]; });
      return { topicId: row[0], submode: row[1] || undefined, cells: cells };
    });
    CSLab.registerComparisonMatrix({ id: id, title: title, description: description, columns: columns, rows: rows });
  }

  register('ds-overview', '数据结构综合对比',
    '以 n 表示元素数，V、E 分别表示顶点和边数。复杂度取决于具体存储形式与操作前提。',
    [['name', '数据结构'], ['access', '访问'], ['search', '查找'], ['insert', '插入'], ['delete', '删除'],
      ['space', '空间'], ['use', '典型选型']],
    [
      ['array', null, '动态数组', 'O(1)', 'O(n)', '尾插均摊 O(1)，中间 O(n)', '尾删 O(1)，中间 O(n)', 'O(n)', '随机访问、连续遍历'],
      ['singly-linked-list', null, '单向链表', 'O(n)', 'O(n)', '已知前驱 O(1)', '已知前驱 O(1)', 'O(n)', '头部或已知前驱处频繁增删'],
      ['doubly-linked-list', null, '双向链表', 'O(n)', 'O(n)', '已知节点 O(1)', '已知节点 O(1)', 'O(n)', '双向遍历、LRU 顺序维护'],
      ['stack', null, '栈', '栈顶 O(1)', 'O(n)', '入栈均摊 O(1)', '出栈 O(1)', 'O(n)', '撤销、括号匹配'],
      ['queue', 'linear', '普通队列', '队头 O(1)', 'O(n)', '入队 O(1)', '出队 O(1)', 'O(n)', '先进先出调度'],
      ['queue', 'circular', '循环队列', '队头 O(1)', 'O(n)', '入队 O(1)', '出队 O(1)', 'O(n)', '固定容量缓冲区'],
      ['deque', null, '双向队列', '两端 O(1)', 'O(n)', '两端 O(1) 或均摊 O(1)', '两端 O(1)', 'O(n)', '两端调度、窗口最值'],
      ['string', null, '串', '按定长单元 O(1)', '朴素匹配 O(nm)', '中间 O(n)', '中间 O(n)', 'O(n)', '文本存储与基础匹配'],
      ['hash-table', null, '哈希表', '按键平均 O(1)', '平均 O(1)，最坏 O(n)', '均摊 O(1)', '平均 O(1)', 'O(n)', '无序按键查询、去重'],
      ['general-tree', null, '多叉树', '遍历 O(n)', 'O(n)', '已知父节点追加均摊 O(1)', 'O(子树规模)，另计定位与摘除', 'O(n)', '组织层级与菜单'],
      ['binary-tree', null, '二叉树', '遍历 O(n)', '无序时 O(n)', '已知空子位 O(1)', '定位或处理子树 O(n)', 'O(n)', '二叉表达式与遍历'],
      ['bst', null, '二叉搜索树', '最值 O(h)', 'O(h)', 'O(h)', 'O(h)', 'O(n)', '动态有序集合，退化时 h = n'],
      ['graph', 'adjacency-list', '图（邻接表）', '邻接遍历 O(deg(u))', '查边 O(deg(u))', '追加均摊 O(1)', '删边 O(deg(u))', 'O(V + E)', '稀疏网络与按邻点遍历'],
      ['graph', 'adjacency-matrix', '图（邻接矩阵）', '访问边 O(1)', '查边 O(1)', '加边 O(1)', '删边 O(1)', 'O(V²)', '顶点较少、频繁判边'],
      ['min-heap', null, '二叉堆', '堆顶 O(1)', '任意元素 O(n)', 'O(log n)', '弹堆顶 O(log n)', 'O(n)', '优先调度与 Top-K'],
      ['monotonic-stack', null, '单调栈', '栈顶 O(1)', '任意元素 O(n)', '均摊 O(1)', '弹栈 O(1)', 'O(n)', '最近的更大或更小元素'],
      ['monotonic-queue', null, '单调队列', '队头 O(1)', '任意元素 O(n)', '均摊 O(1)', '出队 O(1)', 'O(n)', '滑动窗口最值'],
      ['union-find', null, '并查集', '找根均摊 O(α(n))', '判连通均摊 O(α(n))', '合并均摊 O(α(n))', '通常不支持拆分', 'O(n)', '动态连通性或 Kruskal'],
      ['trie', null, '字典树', '按字符路径 O(m)', '词长 m，O(m)', 'O(m)', 'O(m)', 'O(总字符数)，稀疏边', '词典与前缀检索'],
      ['fenwick-tree', null, '树状数组', '前缀和 O(log n)', '区间和 O(log n)', '固定长度，点更新 O(log n)', '固定长度，点更新 O(log n)', 'O(n)', '点修改与区间和'],
      ['segment-tree', null, '线段树', '节点区间值 O(1)', '区间查询 O(log n)', '固定长度，点更新 O(log n)', '固定长度，点更新 O(log n)', 'O(n)', '区间聚合与懒标记'],
      ['avl-tree', null, 'AVL 树', '最值 O(log n)', 'O(log n)', 'O(log n)', 'O(log n)', 'O(n)', '需严格高度平衡的有序查询'],
      ['red-black-tree', null, '红黑树', '最值 O(log n)', 'O(log n)', 'O(log n)', 'O(log n)', 'O(n)', '读写并重的动态有序集合']
    ]);

  register('sorting-family', '排序算法家族',
    '空间列为辅助空间，n 为元素数。k、d、b 的含义随计数、分桶或按位处理方式而定。',
    [['name', '算法'], ['best', '最好时间'], ['average', '平均时间'], ['worst', '最坏时间'],
      ['space', '辅助空间'], ['stable', '稳定性'], ['use', '适用数据与选型']],
    [
      ['simple-sorting', 'bubble', '冒泡排序', 'O(n)，提前终止', 'O(n²)', 'O(n²)', 'O(1)', '稳定', '小规模或接近有序，可观察相邻交换'],
      ['simple-sorting', 'selection', '选择排序', 'O(n²)', 'O(n²)', 'O(n²)', 'O(1)', '不稳定', '小规模、希望减少交换次数'],
      ['simple-sorting', 'insertion', '插入排序', 'O(n)', 'O(n²)', 'O(n²)', 'O(1)', '稳定', '小规模、近乎有序或增量插入'],
      ['merge-sort', null, '归并排序', 'O(n log n)', 'O(n log n)', 'O(n log n)', 'O(n)', '稳定', '稳定排序、顺序归并及外部排序'],
      ['quick-sort', null, '快速排序', 'O(n log n)', 'O(n log n)，随机基准期望', 'O(n²)', '平均 O(log n)，最坏 O(n) 栈', '不稳定', '常见内存数组排序，注意分区退化'],
      ['heap-sort', null, '堆排序', 'O(n)，例如所有键相等且提前停止下沉', 'O(n log n)', 'O(n log n)', 'O(1)', '不稳定', '原地比较排序且要求最坏时间上界'],
      ['linear-sorting', 'counting', '计数排序', 'O(n + k)', 'O(n + k)', 'O(n + k)', 'O(n + k)，稳定实现', '稳定实现可选', '整数值域宽度 k 较小'],
      ['linear-sorting', 'bucket', '桶排序', 'O(n + k)', '均匀分布且 k≈n 时 O(n + k)', '桶内插入排序时 O(n² + k)', 'O(n + k)', '取决于桶内算法和放入顺序', '可均匀映射至 k 个桶的数据'],
      ['linear-sorting', 'radix', '基数排序', 'O(d(n + b))', 'O(d(n + b))', 'O(d(n + b))', 'O(n + b)', 'LSD 使用稳定的按位排序时稳定', '可拆成 d 位、每位 b 种取值的键']
    ]);

  register('shortest-path', '最短路算法对比', '按单源或全源需求、图密度以及是否含负权边选型。',
    [['name', '算法'], ['scope', '查询范围'], ['weights', '适用边权'], ['time', '时间'],
      ['negativeCycle', '负环处理'], ['use', '典型选型']],
    [
      ['dfs-bfs', 'bfs', 'BFS', '单源', '无权或等权（按步数）', 'O(V + E)', '无负权模型', '最少边数或最少步数'],
      ['dijkstra', 'naive', 'Dijkstra 朴素版', '单源', '非负边权', 'O(V²)', '不支持', '稠密图或顶点数较少'],
      ['dijkstra', 'heap', 'Dijkstra 堆优化', '单源', '非负边权', 'O((V + E) log V)，二叉堆', '不支持', '稀疏非负带权图'],
      ['bellman-ford-spfa', 'bellman-ford', 'Bellman-Ford', '单源', '可含负边', 'O(VE)', '额外松弛轮可检测源点可达负环', '需要明确的负权最短路上界'],
      ['bellman-ford-spfa', 'spfa', 'SPFA', '单源', '可含负边', '最坏 O(VE)', '记录松弛路径边数可判可达负环', '队列优化松弛，接受最坏退化'],
      ['floyd-warshall', null, 'Floyd-Warshall', '全源', '可含负边', 'O(V³)', '检查 dist[i][i] < 0', '小规模全点对查询']
    ]);

  register('knapsack-family', '背包 DP 模型对比',
    'C 为容量，n 为物品种类数，mᵢ 为第 i 种物品上限。方向针对一维空间压缩。',
    [['name', '模型'], ['state', '状态定义'], ['order', '内层遍历'], ['time', '复杂度'], ['use', '适用前提']],
    [
      ['knapsack-dp', '01', '01 背包', 'dp[c] 为容量不超过 c 时的最大价值', '容量逆序', 'O(nC)，空间 O(C)', '每件最多选一次'],
      ['knapsack-dp', 'complete', '完全背包', 'dp[c] 为允许重复取物后的最大价值', '容量正序', 'O(nC)，空间 O(C)', '每种可无限选'],
      ['knapsack-dp', 'bounded', '多重背包', 'dp[c] 为满足库存上限时的最大价值', '二进制分组转 01，容量逆序', 'O(C Σ log(mᵢ + 1))', '每种数量有限'],
      ['knapsack-dp', 'group', '分组背包', 'dp[c] 为处理完已选组时的最大价值', '容量逆序，再枚举组内候选', 'O(C × 候选总数)', '每组最多一件'],
      ['knapsack-dp', 'dependency', '依赖背包', 'dp[u][c] 为包含 u 且使用容量不超过 c 的子树最优值', '先后序遍历，再枚举父子容量分配', '直接子树合并上界 O(nC²)', '选择子节点须先选其父节点']
    ]);

  register('balanced-bst', '二叉搜索树与平衡策略',
    'h 表示当前树高。C++ 有序关联容器要求对数复杂度，常见实现使用红黑树。',
    [['name', '结构'], ['balance', '平衡条件'], ['rotation', '旋转特点'],
      ['search', '查询'], ['mutation', '插入与删除'], ['use', '工程选型']],
    [
      ['bst', null, '普通 BST', '左小右大，无树高约束', '无旋转', 'O(h)，最坏 O(n)', 'O(h)，最坏 O(n)', '结构简单，需接受有序输入造成的退化'],
      ['avl-tree', null, 'AVL 树', '每个节点左右子树高度差绝对值 ≤ 1', '插入最多两次单旋，删除可能沿祖先反复旋转', 'O(log n)，树高界更紧', 'O(log n)，删除可能多次旋转', '查询密集且重视树高'],
      ['red-black-tree', null, '红黑树', '无相邻红节点，各根到空叶路径黑高一致', '变色与旋转协同，经典实现插入至多 2 次、删除至多 3 次旋转', 'O(log n)', 'O(log n)，旋转次数有常数上界', '常用于 std::map / std::set，兼顾查询与更新']
    ]);
})(window);

(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  [
    {
      id: 'basic-ds', name: '基础数据结构', icon: '▤', order: 1,
      description: '从连续内存、节点与指针学起，理解串、哈希、树和图如何存储与访问数据。',
      decisionMatrix: [
        { need: '按下标随机读取', picks: [{ id: 'array', label: '顺序表' }], reason: '连续存储支持 O(1) 随机访问。' },
        { need: '复用先进先出队列的槽位', picks: [{ id: 'queue', submode: 'circular', label: '循环队列' }], reason: '取模回绕允许队尾重新使用空闲下标。' },
        { need: '按键快速查找', picks: [{ id: 'hash-table', label: '哈希表' }], reason: '合理散列与负载控制下，平均查找为 O(1)。' }
      ]
    },
    {
      id: 'basic-algo', name: '基础算法', icon: '⇅', order: 2,
      description: '练习枚举、排序、双指针与分治，再用搜索和松弛处理图上的问题。',
      decisionMatrix: [
        { need: '对有序序列定位边界', picks: [{ id: 'binary-search', label: '二分查找' }], reason: '单调判定可将候选区间逐步减半。' },
        { need: '反复查询静态区间和', picks: [{ id: 'prefix-sum', label: '前缀和' }], reason: '预处理后通过端点差求区间和。' },
        { need: '求非负带权图的单源最短路', picks: [{ id: 'dijkstra', submode: 'heap', label: '堆优化 Dijkstra' }], reason: '优先队列能及时选出当前距离最短的顶点。' }
      ]
    },
    {
      id: 'advanced-ds', name: '进阶数据结构', icon: '◇', order: 3,
      description: '学习堆、并查集、单调结构、区间结构与平衡树，理解各自维护的状态与不变量。',
      decisionMatrix: [
        { need: '反复取当前极值', picks: [{ id: 'min-heap', label: '二叉堆' }], reason: '堆顶可常数时间访问，插入和弹出为 O(log n)。' },
        { need: '动态修改并查询区间和', picks: [{ id: 'fenwick-tree', label: '树状数组' }, { id: 'segment-tree', label: '线段树' }], reason: '单点更新与前缀和可用树状数组，区间修改可用带懒标记的线段树。' },
        { need: '保证动态有序集合的操作上界', picks: [{ id: 'avl-tree', label: 'AVL 树' }, { id: 'red-black-tree', label: '红黑树' }], reason: '平衡条件使树高保持 O(log n)。' }
      ]
    },
    {
      id: 'advanced-algo', name: '进阶算法', icon: '⌘', order: 4,
      description: '从状态定义与转移建立动态规划思维，进一步学习字符串匹配和高级图论。',
      decisionMatrix: [
        { need: '在容量约束下选择物品', picks: [{ id: 'knapsack-dp', submode: '01', label: '01 背包' }], reason: '用容量维护最优值，逆序遍历可限制物品只用一次。' },
        { need: '在线性时间内匹配模式串', picks: [{ id: 'kmp', label: 'KMP' }], reason: '失配时利用已知公共前后缀跳转。' },
        { need: '将有向图的强连通区域缩点', picks: [{ id: 'scc', label: 'Tarjan SCC' }], reason: '一次 DFS 可找出各极大强连通分量，并形成缩点 DAG。' }
      ]
    }
  ].forEach(CSLab.registerDomain);
})(window);

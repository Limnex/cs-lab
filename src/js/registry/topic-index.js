(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  CSLab.registerTopicIndex([
    {
      id: "array", code: "T01", domainId: "basic-ds", category: "线性结构", kind: "ds", difficulty: "L1",
      name: "顺序表（动态数组）", enName: "Dynamic Array", aliases: ["array","vector","list"], badge: "已有",
      summary: "连续内存、随机访问、尾部/中间增删、倍增扩容",
      codePolicy: "stdlib", bundleId: "basic-ds-linear", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "singly-linked-list", code: "T02", domainId: "basic-ds", category: "线性结构", kind: "ds", difficulty: "L1",
      name: "单向链表", enName: "Singly Linked List", aliases: ["链表","next"], badge: "已有",
      summary: "节点与 next 指针、头插/尾插/指定位置增删、反转与遍历",
      codePolicy: "stdlib", bundleId: "basic-ds-linear", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "doubly-linked-list", code: "T03", domainId: "basic-ds", category: "线性结构", kind: "ds", difficulty: "L1",
      name: "双向链表", enName: "Doubly Linked List", aliases: ["双链表","prev"], badge: "已有",
      summary: "prev/next 双指针、双向遍历、已知节点的 O(1) 删除",
      codePolicy: "stdlib", bundleId: "basic-ds-linear", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "stack", code: "T04", domainId: "basic-ds", category: "线性结构", kind: "ds", difficulty: "L1",
      name: "栈", enName: "Stack", aliases: ["LIFO","后进先出"], badge: "已有",
      summary: "LIFO 后进先出、入栈/出栈/查看栈顶、顺序栈与链式栈对照",
      submodes: [{"key":"array","label":"顺序栈"},{"key":"linked","label":"链式栈"}],
      codePolicy: "stdlib", bundleId: "basic-ds-linear", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "queue", code: "T05", domainId: "basic-ds", category: "线性结构", kind: "ds", difficulty: "L1",
      name: "队列（顺序 / 循环 / 链式）", enName: "Queue", aliases: ["FIFO","circular-queue","linked-queue","循环队列","普通队列","链式队列"], badge: "已有 · 存量保留",
      summary: "同一套 FIFO 操作可用不同存储实现。比较顺序数组、循环数组和链表的取舍。",
      submodes: [{"key":"linear","label":"顺序队列"},{"key":"circular","label":"循环队列"},{"key":"linked","label":"链式队列"}],
      codePolicy: "stdlib", bundleId: "basic-ds-linear", statusTag: "preserved", milestone: "M0.3"
    },
    {
      id: "deque", code: "T06", domainId: "basic-ds", category: "线性结构", kind: "ds", difficulty: "L1",
      name: "双向队列（Deque）", enName: "Double-ended Queue", aliases: ["Deque","双端队列"], badge: "已有 · 存量保留",
      summary: "队头与队尾双端 O(1) 入队/出队操作",
      codePolicy: "stdlib", bundleId: "basic-ds-linear", statusTag: "preserved", milestone: "M0.3"
    },
    {
      id: "string", code: "T07", domainId: "basic-ds", category: "串与哈希", kind: "ds", difficulty: "L1",
      name: "串", enName: "String", aliases: ["str","字符串"], badge: "新增",
      summary: "字符串定长/变长存储、子串截取、拼接与朴素模式匹配对比",
      codePolicy: "stdlib", bundleId: "basic-ds-str-hash", statusTag: "new", milestone: "M1"
    },
    {
      id: "hash-table", code: "T08", domainId: "basic-ds", category: "串与哈希", kind: "ds", difficulty: "L1",
      name: "哈希表与哈希算法", enName: "Hash Table", aliases: ["Hash","哈希算法","散列表","字典"], badge: "已扩展",
      summary: "常见哈希函数（除留余数/多项式）、链地址法与开放寻址法冲突解决、负载因子与扩容",
      submodes: [{"key":"chaining","label":"链地址法"},{"key":"open-addressing","label":"开放寻址法"}],
      codePolicy: "stdlib", bundleId: "basic-ds-str-hash", statusTag: "extended", milestone: "M1"
    },
    {
      id: "general-tree", code: "T09", domainId: "basic-ds", category: "树与图", kind: "ds", difficulty: "L1",
      name: "树（普通树 / 多叉树）", enName: "General Tree", aliases: ["普通树","多叉树"], badge: "已有",
      summary: "节点度、父子兄弟表示法、多叉树 DFS/层序遍历",
      codePolicy: "template-only", bundleId: "basic-ds-tree-graph", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "binary-tree", code: "T10", domainId: "basic-ds", category: "树与图", kind: "ds", difficulty: "L1",
      name: "二叉树", enName: "Binary Tree", aliases: ["前序","中序","后序"], badge: "新增",
      summary: "链式与顺序存储（完全二叉树）、前/中/后序递归与迭代遍历、层序遍历",
      codePolicy: "template-only", bundleId: "basic-ds-tree-graph", statusTag: "new", milestone: "M1"
    },
    {
      id: "bst", code: "T11", domainId: "basic-ds", category: "树与图", kind: "ds", difficulty: "L1",
      name: "二叉搜索树（BST）", enName: "Binary Search Tree", aliases: ["BST","二叉查找树"], badge: "已有",
      summary: "左小右大性质、查找/插入/三种情况删除、中序有序性及退化斜树警示",
      codePolicy: "stdlib", bundleId: "basic-ds-tree-graph", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "graph", code: "T12", domainId: "basic-ds", category: "树与图", kind: "ds", difficulty: "L1",
      name: "图的存储", enName: "Graph Storage", aliases: ["邻接表","邻接矩阵","链式前向星","head","to","nxt"], badge: "已扩展",
      summary: "邻接矩阵、邻接表、链式前向星（head/to/nxt/w）三视图同步对比（有向/无向/带权）",
      submodes: [{"key":"adjacency-list","label":"邻接表","difficulty":"L2"},{"key":"adjacency-matrix","label":"邻接矩阵","difficulty":"L1"},{"key":"forward-star","label":"链式前向星","difficulty":"L3"}],
      codePolicy: "template-only", bundleId: "basic-ds-tree-graph", statusTag: "extended", milestone: "M1"
    },
    {
      id: "linear-enumeration", code: "T13", domainId: "basic-algo", category: "基础编程技巧", kind: "algo", difficulty: "L1",
      name: "线性枚举", enName: "Linear Enumeration", aliases: ["遍历","枚举"], badge: "新增",
      summary: "枚举范围界定、单层/多层循环剪枝思路、最值与统计计数",
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-foundations", statusTag: "new", milestone: "M1"
    },
    {
      id: "simulation-recurrence", code: "T14", domainId: "basic-algo", category: "基础编程技巧", kind: "algo", difficulty: "L1",
      name: "模拟与递推", enName: "Simulation and Recurrence", aliases: ["递推","模拟","状态机"], badge: "新增",
      summary: "规则逐帧模拟（方向数组/状态机）与顺推/逆推递推关系建立",
      submodes: [{"key":"simulation","label":"模拟"},{"key":"recurrence","label":"递推"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-foundations", statusTag: "new", milestone: "M1"
    },
    {
      id: "big-integer", code: "T15", domainId: "basic-algo", category: "基础编程技巧", kind: "algo", difficulty: "L1",
      name: "高精度运算", enName: "Big Integer Arithmetic", aliases: ["BigInt","大整数","高精度"], badge: "新增",
      summary: "大整数倒序数组存储、高精度加/减/乘（含进位与借位）与高精除低精",
      submodes: [{"key":"add","label":"加法"},{"key":"subtract","label":"减法"},{"key":"multiply","label":"乘法"},{"key":"divide","label":"高精除低精"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-foundations", statusTag: "new", milestone: "M1"
    },
    {
      id: "recursion-divide-conquer", code: "T16", domainId: "basic-algo", category: "基础编程技巧", kind: "algo", difficulty: "L1",
      name: "递归与分治", enName: "Recursion and Divide and Conquer", aliases: ["递归","分治","调用栈"], badge: "新增 · 推荐补充",
      summary: "函数调用栈帧展开、边界终止条件、分治拆解与结果合并过程",
      submodes: [{"key":"recursion","label":"递归"},{"key":"divide-conquer","label":"分治"}],
      codePolicy: "template-only", hasCustomInput: false, bundleId: "basic-algo-foundations", statusTag: "recommended", milestone: "M1"
    },
    {
      id: "simple-sorting", code: "T17", domainId: "basic-algo", category: "排序算法", kind: "algo", difficulty: "L1",
      name: "简单排序", enName: "Elementary Sorting", aliases: ["冒泡","选择","插入","Bubble","Selection","Insertion"], badge: "新增",
      summary: "冒泡排序、选择排序、插入排序（同组数据分步对比交换次数、比较次数与稳定性）",
      submodes: [{"key":"bubble","label":"冒泡排序"},{"key":"selection","label":"选择排序"},{"key":"insertion","label":"插入排序"}],
      codePolicy: "stdlib", hasCustomInput: true, bundleId: "basic-algo-sorting", statusTag: "new", milestone: "M1"
    },
    {
      id: "merge-sort", code: "T18", domainId: "basic-algo", category: "排序算法", kind: "algo", difficulty: "L1",
      name: "归并排序", enName: "Merge Sort", aliases: ["归并","逆序对"], badge: "新增",
      summary: "分治二分区间、双指针有序合并、辅助数组回写与逆序对拓展",
      codePolicy: "stdlib", hasCustomInput: true, bundleId: "basic-algo-sorting", statusTag: "new", milestone: "M1"
    },
    {
      id: "quick-sort", code: "T19", domainId: "basic-algo", category: "排序算法", kind: "algo", difficulty: "L1",
      name: "快速排序", enName: "Quick Sort", aliases: ["快排","Pivot","Lomuto","Hoare"], badge: "新增",
      summary: "基准值（Pivot）选取、Lomuto/Hoare 双指针分区过程与递归子区间",
      submodes: [{"key":"lomuto","label":"Lomuto"},{"key":"hoare","label":"Hoare"}],
      codePolicy: "stdlib", hasCustomInput: true, bundleId: "basic-algo-sorting", statusTag: "new", milestone: "M1"
    },
    {
      id: "linear-sorting", code: "T20", domainId: "basic-algo", category: "排序算法", kind: "algo", difficulty: "L2",
      name: "线性时间排序", enName: "Linear-time Sorting", aliases: ["计数","桶排","基数","Counting","Bucket","Radix"], badge: "新增",
      summary: "计数排序（频次桶与前缀计数）、桶排序（分桶映射与桶内排序）、基数排序（按位稳定分配）",
      submodes: [{"key":"counting","label":"计数排序"},{"key":"bucket","label":"桶排序"},{"key":"radix","label":"基数排序"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-sorting", statusTag: "new", milestone: "M1"
    },
    {
      id: "prefix-sum", code: "T21", domainId: "basic-algo", category: "线性算法技巧", kind: "algo", difficulty: "L1",
      name: "前缀和", enName: "Prefix Sum", aliases: ["前缀和","积分图","容斥"], badge: "新增",
      summary: "一维前缀和区间求和、二维前缀和子矩阵容斥构建与 O(1) 查询",
      submodes: [{"key":"1d","label":"一维前缀和"},{"key":"2d","label":"二维前缀和"}],
      codePolicy: "stdlib", hasCustomInput: true, bundleId: "basic-algo-linear-tech", statusTag: "new", milestone: "M1"
    },
    {
      id: "two-pointers", code: "T22", domainId: "basic-algo", category: "线性算法技巧", kind: "algo", difficulty: "L1",
      name: "双指针", enName: "Two Pointers", aliases: ["对撞","快慢"], badge: "新增",
      summary: "对撞指针（有序数组求和/反转）、快慢指针（原地去重/链表环检测）",
      submodes: [{"key":"opposite","label":"对撞指针"},{"key":"fast-slow","label":"快慢指针"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-linear-tech", statusTag: "new", milestone: "M1"
    },
    {
      id: "sliding-window", code: "T23", domainId: "basic-algo", category: "线性算法技巧", kind: "algo", difficulty: "L1",
      name: "滑动窗口", enName: "Sliding Window", aliases: ["窗口","双指针"], badge: "新增",
      summary: "右边界扩张与左边界收缩条件、窗口内实时状态维护",
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-linear-tech", statusTag: "new", milestone: "M1"
    },
    {
      id: "binary-search", code: "T24", domainId: "basic-algo", category: "线性算法技巧", kind: "algo", difficulty: "L1",
      name: "二分查找", enName: "Binary Search", aliases: ["折半","lower_bound","upper_bound","bisect"], badge: "新增",
      summary: "精确查找、左/右边界查找（lower_bound/upper_bound）与二分答案单调性判定",
      submodes: [{"key":"exact","label":"精确查找"},{"key":"lower-bound","label":"左边界"},{"key":"upper-bound","label":"右边界"},{"key":"answer","label":"二分答案"}],
      codePolicy: "stdlib", hasCustomInput: true, bundleId: "basic-algo-linear-tech", statusTag: "new", milestone: "M1"
    },
    {
      id: "coordinate-compression", code: "T25", domainId: "basic-algo", category: "线性算法技巧", kind: "algo", difficulty: "L2",
      name: "离散化", enName: "Coordinate Compression", aliases: ["离散化","保序压缩"], badge: "新增",
      summary: "排序、去重、二分映射保序压缩（值域大但元素稀疏场景，原第 3 组调至基础）",
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-linear-tech", statusTag: "new", milestone: "M1"
    },
    {
      id: "greedy", code: "T26", domainId: "basic-algo", category: "线性算法技巧", kind: "algo", difficulty: "L1",
      name: "贪心算法", enName: "Greedy Algorithm", aliases: ["贪心","区间调度"], badge: "新增",
      summary: "局部最优策略选择过程、贪心选择性质与反例验证（如区间调度/找零/部分背包）",
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-linear-tech", statusTag: "new", milestone: "M1"
    },
    {
      id: "dfs-bfs", code: "T27", domainId: "basic-algo", category: "基础图论", kind: "algo", difficulty: "L1",
      name: "深度优先搜索（DFS）与广度优先搜索（BFS）", enName: "Depth-first and Breadth-first Search", aliases: ["DFS","BFS","深搜","广搜"], badge: "新增",
      summary: "递归栈深度探索与回溯标记、队列逐层扩散与无权图最短步数",
      submodes: [{"key":"dfs","label":"深度优先搜索"},{"key":"bfs","label":"广度优先搜索"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-graph", statusTag: "new", milestone: "M1"
    },
    {
      id: "topological-sort", code: "T28", domainId: "basic-algo", category: "基础图论", kind: "algo", difficulty: "L2",
      name: "拓扑排序", enName: "Topological Sort", aliases: ["DAG","Kahn","入度"], badge: "新增",
      summary: "有向无环图（DAG）入度表计算、Kahn 算法队列剥洋葱过程与有环检测",
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-graph", statusTag: "new", milestone: "M2"
    },
    {
      id: "heap-sort", code: "T29", domainId: "basic-algo", category: "排序算法", kind: "algo", difficulty: "L2",
      name: "堆排序", enName: "Heap Sort", aliases: ["堆排","Heapify"], badge: "新增",
      summary: "原地建堆（Heapify）与逐次堆顶交换下沉过程（展示下标边界收缩）",
      codePolicy: "stdlib", hasCustomInput: true, bundleId: "basic-algo-sorting", statusTag: "new", milestone: "M2"
    },
    {
      id: "dijkstra", code: "T30", domainId: "basic-algo", category: "最短路", kind: "algo", difficulty: "L2",
      name: "单源最短路：Dijkstra", enName: "Dijkstra", aliases: ["单源最短路","迪杰斯特拉","dijkstra+heap"], badge: "新增",
      summary: "朴素版 O(V^2) 与堆优化版 O((V+E)\\log V) 同图对比（dist 更新、蓝白点集合与松弛操作）",
      submodes: [{"key":"naive","label":"朴素版"},{"key":"heap","label":"堆优化版"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-graph", statusTag: "new", milestone: "M2"
    },
    {
      id: "bellman-ford-spfa", code: "T31", domainId: "basic-algo", category: "最短路", kind: "algo", difficulty: "L2",
      name: "含负权最短路：Bellman-Ford 与 SPFA", enName: "Bellman-Ford and SPFA", aliases: ["Bellman-Ford","SPFA","负权","负环"], badge: "新增",
      summary: "逐轮全边松弛与负权环检测；SPFA 队列优化松弛与入队次数判负环",
      submodes: [{"key":"bellman-ford","label":"Bellman-Ford"},{"key":"spfa","label":"SPFA"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-graph", statusTag: "new", milestone: "M2"
    },
    {
      id: "floyd-warshall", code: "T32", domainId: "basic-algo", category: "最短路", kind: "algo", difficulty: "L2",
      name: "多源最短路：Floyd-Warshall", enName: "Floyd-Warshall", aliases: ["Floyd","floyed","多源最短路"], badge: "新增",
      summary: "三重循环中转点 k 推进过程与二维距离矩阵实时刷新（修正原拼写 floyed）",
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-graph", statusTag: "new", milestone: "M2"
    },
    {
      id: "minimum-spanning-tree", code: "T33", domainId: "basic-algo", category: "基础图论", kind: "algo", difficulty: "L2",
      name: "最小生成树：Prim 与 Kruskal", enName: "Minimum Spanning Tree", aliases: ["MST","Prim","Kruskal"], badge: "新增 · 推荐补充",
      summary: "Prim 加点贪心扩展 vs Kruskal 边排序+并查集加边过程（Kruskal 为推荐补充）",
      submodes: [{"key":"prim","label":"Prim"},{"key":"kruskal","label":"Kruskal"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "basic-algo-graph", statusTag: "recommended", milestone: "M2"
    },
    {
      id: "min-heap", code: "T34", domainId: "advanced-ds", category: "堆与单调结构", kind: "ds", difficulty: "L2",
      name: "二叉堆 / 优先队列", enName: "Binary Heap / Priority Queue", aliases: ["二叉堆","小顶堆","大顶堆","heapq","priority_queue"], badge: "已有",
      summary: "小顶堆/大顶堆切换、树形逻辑与一维数组下标映射、上浮与下沉交换过程",
      submodes: [{"key":"min","label":"小顶堆"},{"key":"max","label":"大顶堆"}],
      codePolicy: "stdlib", bundleId: "adv-ds-heap-mono", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "monotonic-stack", code: "T35", domainId: "advanced-ds", category: "堆与单调结构", kind: "ds", difficulty: "L2",
      name: "单调栈", enName: "Monotonic Stack", aliases: ["单增栈","单减栈"], badge: "新增",
      summary: "单调递增/递减栈维护过程、元素入栈前弹出破坏单调性元素与“左/右侧首个更大/小值”求解",
      submodes: [{"key":"increasing","label":"单调递增栈"},{"key":"decreasing","label":"单调递减栈"}],
      codePolicy: "template-only", bundleId: "adv-ds-heap-mono", statusTag: "new", milestone: "M2"
    },
    {
      id: "monotonic-queue", code: "T36", domainId: "advanced-ds", category: "堆与单调结构", kind: "ds", difficulty: "L2",
      name: "单调队列", enName: "Monotonic Queue", aliases: ["窗口最值"], badge: "新增",
      summary: "基于双向队列维护滑动窗口最值（队尾淘汰劣解 + 队头过期出队）",
      codePolicy: "template-only", bundleId: "adv-ds-heap-mono", statusTag: "new", milestone: "M2"
    },
    {
      id: "union-find", code: "T37", domainId: "advanced-ds", category: "集合与字典树", kind: "ds", difficulty: "L2",
      name: "并查集", enName: "Disjoint Set Union", aliases: ["DSU","并查集","路径压缩"], badge: "已有",
      summary: "森林结构与 parent 数组联动、路径压缩扁平化、按秩/按大小合并",
      codePolicy: "template-only", bundleId: "adv-ds-dsu-trie", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "trie", code: "T38", domainId: "advanced-ds", category: "集合与字典树", kind: "ds", difficulty: "L2",
      name: "字典树（Trie）", enName: "Trie", aliases: ["前缀树","字典树"], badge: "已有",
      summary: "字符路径边共享前缀、词尾标记、前缀检索与词频统计",
      codePolicy: "template-only", bundleId: "adv-ds-dsu-trie", statusTag: "existing", milestone: "M0.3"
    },
    {
      id: "fenwick-tree", code: "T39", domainId: "advanced-ds", category: "区间数据结构", kind: "ds", difficulty: "L3",
      name: "树状数组（Fenwick Tree / BIT）", enName: "Fenwick Tree", aliases: ["BIT","Fenwick","lowbit","树状数组"], badge: "新增",
      summary: "lowbit(x) 二进制管辖区间映射、单点修改向上更新路径与前缀和向下查询路径",
      codePolicy: "template-only", bundleId: "adv-ds-range-tree", statusTag: "new", milestone: "M2"
    },
    {
      id: "segment-tree", code: "T40", domainId: "advanced-ds", category: "区间数据结构", kind: "ds", difficulty: "L3",
      name: "线段树（Segment Tree）", enName: "Segment Tree", aliases: ["区间查询","Lazy Tag","懒标记"], badge: "新增",
      summary: "递归二分建树、单点修改、区间查询合并与区间修改 Lazy Tag（懒标记）下传过程",
      submodes: [{"key":"point","label":"单点修改"},{"key":"lazy","label":"区间修改与懒标记"}],
      codePolicy: "template-only", bundleId: "adv-ds-range-tree", statusTag: "new", milestone: "M2"
    },
    {
      id: "avl-tree", code: "T41", domainId: "advanced-ds", category: "平衡搜索树", kind: "ds", difficulty: "L2",
      name: "AVL 树", enName: "AVL Tree", aliases: ["AVL","BF","LL","RR","LR","RL"], badge: "新增",
      summary: "节点高度与平衡因子（BF）实时计算、失衡判定与 LL/RR/LR/RL 四种旋转修复过程",
      codePolicy: "template-only", bundleId: "adv-ds-balanced-bst", statusTag: "new", milestone: "M2"
    },
    {
      id: "red-black-tree", code: "T42", domainId: "advanced-ds", category: "平衡搜索树", kind: "ds", difficulty: "L3",
      name: "红黑树", enName: "Red-black Tree", aliases: ["RB Tree","黑高","map","set"], badge: "新增",
      summary: "红黑五条性质检验、插入/删除后的叔节点判别、变色与左/右旋重平衡完整过程",
      codePolicy: "stdlib", bundleId: "adv-ds-balanced-bst", statusTag: "new", milestone: "M2"
    },
    {
      id: "dp-basics", code: "T43", domainId: "advanced-algo", category: "动态规划", kind: "algo", difficulty: "L2",
      name: "动态规划基础与记忆化搜索", enName: "Dynamic Programming and Memoization", aliases: ["DP","记忆化搜索","递推"], badge: "新增",
      summary: "重叠子问题与递归树剪枝（记忆化自顶向下 vs 递推自底向上对比）",
      submodes: [{"key":"memo","label":"记忆化搜索"},{"key":"bottom-up","label":"自底向上"}],
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-dp-core", statusTag: "new", milestone: "M3"
    },
    {
      id: "linear-dp", code: "T44", domainId: "advanced-algo", category: "动态规划", kind: "algo", difficulty: "L2",
      name: "线性 DP", enName: "Linear Dynamic Programming", aliases: ["LIS","LCS","数字三角形"], badge: "新增",
      summary: "经典一维/二维线性状态转移（如最长上升子序列 LIS、最长公共子序列 LCS、数字三角形）",
      submodes: [{"key":"lis","label":"最长上升子序列"},{"key":"lcs","label":"最长公共子序列"},{"key":"triangle","label":"数字三角形"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "adv-algo-dp-core", statusTag: "new", milestone: "M3"
    },
    {
      id: "knapsack-dp", code: "T45", domainId: "advanced-algo", category: "动态规划", kind: "algo", difficulty: "L2",
      name: "背包 DP 体系", enName: "Knapsack Dynamic Programming", aliases: ["01背包","完全背包","多重背包","分组背包","依赖背包"], badge: "新增",
      summary: "统一框架下切换 5 大经典模型：01 背包、完全背包、多重背包、分组背包、依赖背包（含二维与空间优化遍历顺序对比）",
      submodes: [{"key":"01","label":"01背包"},{"key":"complete","label":"完全背包"},{"key":"bounded","label":"多重背包","difficulty":"L3"},{"key":"group","label":"分组背包","difficulty":"L3"},{"key":"dependency","label":"依赖背包","difficulty":"L3"}],
      codePolicy: "template-only", hasCustomInput: true, bundleId: "adv-algo-dp-core", statusTag: "new", milestone: "M3"
    },
    {
      id: "interval-dp", code: "T46", domainId: "advanced-algo", category: "动态规划", kind: "algo", difficulty: "L3",
      name: "区间 DP", enName: "Interval Dynamic Programming", aliases: ["区间合并","石子合并"], badge: "新增",
      summary: "按区间长度 len 从短到长枚举断点 k 合并过程（如石子合并）与二维表格对角线填表顺序",
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-dp-complex", statusTag: "new", milestone: "M3"
    },
    {
      id: "tree-dp", code: "T47", domainId: "advanced-algo", category: "动态规划", kind: "algo", difficulty: "L3",
      name: "树形 DP", enName: "Tree Dynamic Programming", aliases: ["树形DP","子树"], badge: "新增",
      summary: "后序 DFS 自底向上汇总子树状态（如树的最大独立集、树的重心/直径）",
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-dp-complex", statusTag: "new", milestone: "M3"
    },
    {
      id: "bitmask-dp", code: "T48", domainId: "advanced-algo", category: "动态规划", kind: "algo", difficulty: "L3",
      name: "状压 DP", enName: "Bitmask Dynamic Programming", aliases: ["状压DP","Bitmask","TSP"], badge: "新增",
      summary: "二进制掩码（Bitmask）表示集合状态、位运算合法性校验与状态转移（如棋盘/TSP 问题）",
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-dp-complex", statusTag: "new", milestone: "M3"
    },
    {
      id: "digit-dp", code: "T49", domainId: "advanced-algo", category: "动态规划", kind: "algo", difficulty: "L3",
      name: "数位 DP", enName: "Digit Dynamic Programming", aliases: ["数位DP","limit","lead"], badge: "新增",
      summary: "按数位从高到低展开记忆化搜索、limit（贴上界）与 lead（前导零）状态标记演示",
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-dp-complex", statusTag: "new", milestone: "M3"
    },
    {
      id: "kmp", code: "T50", domainId: "advanced-algo", category: "进阶字符串", kind: "algo", difficulty: "L2",
      name: "KMP 算法", enName: "Knuth–Morris–Pratt", aliases: ["KMP","next","前缀函数"], badge: "新增 · 推荐补充",
      summary: "next（前缀函数 \\pi）数组构建与失配时模式串指针 j 跳跃回退（主串不回溯）",
      codePolicy: "template-only", hasCustomInput: true, bundleId: "adv-algo-str-graph", statusTag: "recommended", milestone: "M4"
    },
    {
      id: "string-hash", code: "T51", domainId: "advanced-algo", category: "进阶字符串", kind: "algo", difficulty: "L3",
      name: "字符串哈希", enName: "String Hashing", aliases: ["滚动哈希","前缀哈希"], badge: "新增",
      summary: "进制编码多项式哈希、模数与前缀哈希数组构建、O(1) 区间子串哈希值比对",
      codePolicy: "template-only", hasCustomInput: true, bundleId: "adv-algo-str-graph", statusTag: "new", milestone: "M4"
    },
    {
      id: "manacher", code: "T52", domainId: "advanced-algo", category: "进阶字符串", kind: "algo", difficulty: "L3",
      name: "Manacher 算法", enName: "Manacher", aliases: ["最长回文子串","回文半径"], badge: "新增",
      summary: "字符间插入分隔符统一奇偶回文、回文半径数组 p[i] 维护、对称点镜像复用与右边界 R 扩张",
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-str-graph", statusTag: "new", milestone: "M4"
    },
    {
      id: "lca", code: "T53", domainId: "advanced-algo", category: "高级图论", kind: "algo", difficulty: "L3",
      name: "最近公共祖先（LCA）", enName: "Lowest Common Ancestor", aliases: ["LCA","倍增","最近公共祖先"], badge: "新增",
      summary: "树深度对齐与倍增跳跃表 up[u][k] 同步上跳至最近公共祖先节点过程",
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-str-graph", statusTag: "new", milestone: "M4"
    },
    {
      id: "scc", code: "T54", domainId: "advanced-algo", category: "高级图论", kind: "algo", difficulty: "L3",
      name: "强连通分量（SCC / Tarjan）", enName: "Strongly Connected Components", aliases: ["Tarjan","SCC","缩点"], badge: "新增",
      summary: "有向图 DFS 搜索树、时间戳 dfn[u] 与追溯值 low[u] 更新、栈内弹出强连通分量染色",
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-str-graph", statusTag: "new", milestone: "M4"
    },
    {
      id: "bipartite-matching", code: "T55", domainId: "advanced-algo", category: "高级图论", kind: "algo", difficulty: "L3",
      name: "二分图匹配（匈牙利算法）", enName: "Bipartite Matching", aliases: ["匈牙利","二分匹配","增广路"], badge: "新增",
      summary: "二分图染色与左右部点、交替增广路径寻找与“腾位置”重匹配过程",
      codePolicy: "template-only", hasCustomInput: false, bundleId: "adv-algo-str-graph", statusTag: "new", milestone: "M4"
    }
  ]);
})(window);

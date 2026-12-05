(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  // 新 Bundle 随文件一起发布时移除 pending，离线入口可据此跳过尚未建包的脚本请求。
  [
    {bundleId: "basic-ds-linear", scriptPath: "src/js/modules/basic-ds/linear.bundle.js", topicIds: ["array","singly-linked-list","doubly-linked-list","stack","queue","deque"]},
    {bundleId: "basic-ds-str-hash", scriptPath: "src/js/modules/basic-ds/string-hash.bundle.js", topicIds: ["string","hash-table"]},
    {bundleId: "basic-ds-tree-graph", scriptPath: "src/js/modules/basic-ds/tree-graph.bundle.js", topicIds: ["general-tree","binary-tree","bst","graph"]},
    {bundleId: "basic-algo-foundations", scriptPath: "src/js/modules/basic-algo/foundations.bundle.js", pending: true, topicIds: ["linear-enumeration","simulation-recurrence","big-integer","recursion-divide-conquer"]},
    {bundleId: "basic-algo-sorting", scriptPath: "src/js/modules/basic-algo/sorting.bundle.js", pending: true, topicIds: ["simple-sorting","merge-sort","quick-sort","linear-sorting","heap-sort"]},
    {bundleId: "basic-algo-linear-tech", scriptPath: "src/js/modules/basic-algo/linear-tech.bundle.js", pending: true, topicIds: ["prefix-sum","two-pointers","sliding-window","binary-search","coordinate-compression","greedy"]},
    {bundleId: "basic-algo-graph", scriptPath: "src/js/modules/basic-algo/graph-basic.bundle.js", pending: true, topicIds: ["dfs-bfs","topological-sort","dijkstra","bellman-ford-spfa","floyd-warshall","minimum-spanning-tree"]},
    {bundleId: "adv-ds-heap-mono", scriptPath: "src/js/modules/advanced-ds/heap-mono.bundle.js", topicIds: ["min-heap","monotonic-stack","monotonic-queue"]},
    {bundleId: "adv-ds-dsu-trie", scriptPath: "src/js/modules/advanced-ds/dsu-trie.bundle.js", topicIds: ["union-find","trie"]},
    {bundleId: "adv-ds-range-tree", scriptPath: "src/js/modules/advanced-ds/range-tree.bundle.js", pending: true, topicIds: ["fenwick-tree","segment-tree"]},
    {bundleId: "adv-ds-balanced-bst", scriptPath: "src/js/modules/advanced-ds/balanced-bst.bundle.js", pending: true, topicIds: ["avl-tree","red-black-tree"]},
    {bundleId: "adv-algo-dp-core", scriptPath: "src/js/modules/advanced-algo/dp-core.bundle.js", pending: true, topicIds: ["dp-basics","linear-dp","knapsack-dp"]},
    {bundleId: "adv-algo-dp-complex", scriptPath: "src/js/modules/advanced-algo/dp-complex.bundle.js", pending: true, topicIds: ["interval-dp","tree-dp","bitmask-dp","digit-dp"]},
    {bundleId: "adv-algo-str-graph", scriptPath: "src/js/modules/advanced-algo/string-graph-adv.bundle.js", pending: true, topicIds: ["kmp","string-hash","manacher","lca","scc","bipartite-matching"]}
  ].forEach(CSLab.registerBundle);
})(window);

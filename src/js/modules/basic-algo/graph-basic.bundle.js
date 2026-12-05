
(function (global) {
  'use strict';

  const CSLab = global.CSLab;
  if (!CSLab) return;

  const topicId = 'dfs-bfs';
  const maxSteps = 2000;
  const maxLabelLen = 20;

  function buildFrames({ graph, start }, options = {}) {
    const { nodes, edges } = graph;
    const root = nodes.indexOf(start.trim());
    if (root < 0) throw new Error('起点须与图中的顶点名称一致。');
    if (nodes.some(name => Array.from(name).length > maxLabelLen)) {
      throw new Error('顶点名称最多可包含 ' + maxLabelLen + ' 个字符。');
    }
    const bfs = options.submode === 'bfs';
    const tape = {
      topicId, submode: bfs ? 'bfs' : 'dfs', frames: [], truncated: false,
      pseudoCode: bfs ? [
        '初始化空队列，所有距离记为 ∞',
        '标记起点，令 dist[start] ← 0 并入队',
        '若队列非空，取出队头 u',
        '依次检查 u 的邻边 (u, v)，跳过已标记顶点',
        '令 dist[v] ← dist[u] + 1，在入队前标记 v',
        '扫描完成，未发现的顶点仍为 ∞'
      ] : [
        '初始化空递归栈与访问标记',
        '进入 DFS(u)，标记 u 并压入调用栈',
        '依次检查 u 的邻边 (u, v)，跳过已标记顶点',
        '沿通向未访问顶点的边递归进入 DFS(v)',
        '邻边扫描完成，弹出 u 并回溯',
        '调用栈为空，遍历结束'
      ]
    };
    const limit = Math.max(1, Math.min(maxSteps, Math.trunc(options.maxSteps ?? maxSteps) || 1));
    const adjacency = nodes.map(() => []);
    edges.forEach(({ u, v }, edge) => {
      adjacency[u].push({ to: v, edge });
      if (u !== v) adjacency[v].push({ to: u, edge });
    });
    const positions = nodes.map((label, i) => {
      const angle = 2 * Math.PI * i / nodes.length - Math.PI / 2;
      return {
        id: String(i), label,
        x: nodes.length === 1 ? 0.5 : 0.5 + 0.43 * Math.cos(angle),
        y: nodes.length === 1 ? 0.5 : 0.5 + 0.42 * Math.sin(angle)
      };
    });
    const visited = new Set();
    const finished = new Set();
    const treeEdges = new Set();
    const frontier = [];
    let head = 0;
    const order = [];
    const dist = nodes.map(() => Infinity);
    const logs = [];

    function add(line, explanation, active = -1, edge = -1, tone = 'info') {
      if (tape.frames.length >= limit) {
        tape.truncated = true;
        return false;
      }
      logs.push({ text: explanation, tone });
      const variables = [
        { name: '当前顶点', value: nodes[active] ?? '—', highlight: active >= 0 },
        { name: '访问顺序', value: order.map(i => nodes[i]).join(' → ') || '—' }
      ];
      if (bfs) {
        variables.push({ name: '最短步数', value: nodes.map((name, i) => name + ' ' +
          (dist[i] === Infinity ? '∞' : dist[i])).join('，') });
      }
      tape.frames.push({
        stepIndex: tape.frames.length, activePseudoLines: [line], explanation, tone,
        stageState: {
          directed: false, weighted: false,
          nodes: positions.map((node, i) => ({
            ...node,
            state: i === active ? 'active' : finished.has(i) ? 'visited' : visited.has(i) ? 'visiting' : 'default',
            badge: bfs ? 'd=' + (dist[i] === Infinity ? '∞' : dist[i]) : i === root ? '起点' : undefined
          })),
          edges: edges.map(({ u, v }, i) => ({
            id: String(i), u: String(u), v: String(v),
            state: i === edge ? (treeEdges.has(i) ? 'tree' : 'candidate') : treeEdges.has(i) ? 'tree' : 'default'
          }))
        },
        auxState: {
          variables, [bfs ? 'queue' : 'stack']: frontier.slice(head).map(i => nodes[i]), logs: logs.slice(-5)
        }
      });
      return true;
    }

    function mark(vertex) {
      visited.add(vertex);
      order.push(vertex);
      frontier.push(vertex);
    }

    if (bfs) {
      add(1, '将所有顶点的距离初始化为 ∞，等待从起点逐层扩散。');
      mark(root);
      dist[root] = 0;
      if (!add(2, '标记起点并将其入队，最短步数为 0。', root)) return tape;
      while (head < frontier.length) {
        const u = frontier[head++];
        if (!add(3, '取出队头 ' + nodes[u] + '，扫描它的邻接点。', u)) return tape;
        for (const { to, edge } of adjacency[u]) {
          const seen = visited.has(to);
          if (!add(4, seen ? '邻点 ' + nodes[to] + ' 已发现，跳过重复入队。' :
            '发现尚未入队的邻点 ' + nodes[to] + '。', u, edge)) return tape;
          if (seen) continue;
          mark(to);
          dist[to] = dist[u] + 1;
          treeEdges.add(edge);
          if (!add(5, '标记并入队 ' + nodes[to] + '，记录最短步数 ' + dist[to] + '。', to, edge)) return tape;
        }
        finished.add(u);
      }
      add(6, finished.size < nodes.length ? '队列已空，仍标为 ∞ 的顶点无法从起点到达。' :
        '队列已空，所有顶点的最短步数均已确定。', -1, -1, 'success');
    } else {
      add(1, '从空栈开始，准备沿邻接边深入。');
      function visit(u, incoming = -1) {
        mark(u);
        if (!add(2, '进入顶点 ' + nodes[u] + ' 并将其压入递归栈。', u, incoming)) return false;
        for (const { to, edge } of adjacency[u]) {
          const seen = visited.has(to);
          if (!add(3, seen ? '邻点 ' + nodes[to] + ' 已访问，跳过这条边。' :
            '邻点 ' + nodes[to] + ' 尚未访问，可以继续深入。', u, edge)) return false;
          if (seen) continue;
          treeEdges.add(edge);
          if (!add(4, '沿树边递归访问 ' + nodes[to] + '。', u, edge) || !visit(to, edge)) return false;
        }
        frontier.pop();
        finished.add(u);
        const parent = frontier[frontier.length - 1];
        return add(5, parent === undefined ? '弹出起点，递归栈已空。' :
          '弹出 ' + nodes[u] + ' 并回到父调用 ' + nodes[parent] + '。', parent, incoming);
      }
      if (!visit(root)) return tape;
      add(6, '回溯结束，共访问起点可达的 ' + order.length + ' 个顶点。', -1, -1, 'success');
    }
    return tape;
  }

  function preset(id, label, nodes, pairs, start) {
    return { id, label, input: {
      graph: { nodes, edges: pairs.map(([u, v]) => ({ u, v, w: 1 })) },
      start
    } };
  }

  CSLab.registerTopic({
    ...CSLab.getTopicIndexEntry(topicId),
    coreIdea: '在同一无权无向图中，DFS 用递归栈深入并回溯，BFS 用队列按距起点的步数逐层发现顶点。',
    complexity: {
      best: { text: 'O(V + E)', level: 'ok' }, average: { text: 'O(V + E)', level: 'ok' },
      worst: { text: 'O(V + E)', level: 'ok' }, space: { text: 'O(V)', level: 'ok' },
      note: '以邻接表预处理和最坏遍历规模计，辅助空间按标记、距离和栈或队列计。'
    },
    inputSpec: { mode: 'custom-and-preset', fields: [
      { key: 'graph', label: '无向边列表', type: 'graph', maxNodes: 12, maxEdges: 25,
        directed: false, weighted: false, placeholder: '每行两个顶点，例如 A B',
        hint: '可先用 nodes: A B C 声明顶点以保留孤点，也可填 JSON。',
        format: ({ nodes, edges }) => JSON.stringify({ nodes, edges: edges.map(({ u, v }) => [u, v]) }) },
      { key: 'start', label: '起点名称', type: 'string', minLen: 1, maxLen: maxLabelLen, placeholder: '例如 A' }
    ] },
    presets: ['dfs', 'bfs'].flatMap(submode => [
      preset('branch-cycle', '有分支与环', ['A', 'B', 'C', 'D', 'E'], [[0, 1], [0, 2], [1, 3], [3, 4], [2, 4]], 'A'),
      preset('disconnected', '不连通图与孤点', ['A', 'B', 'C', 'D', 'E'], [[0, 1], [2, 3]], 'C'),
      preset('isolated', '只有起点', ['A'], [], 'A'),
      preset('self-loop', '自环与另一条边', ['A', 'B'], [[0, 0], [0, 1]], 'A')
    ].map(item => ({ ...item, id: submode + '-' + item.id, submode }))),
    cpp: {
      noStdlibNotice: 'C++ STL 无直接封装的图 DFS / BFS。',
      underlyingHeaders: ['<vector>', '<queue>'],
      tips: ['递归进入顶点时立即标记。', 'BFS 以首次入队为发现时刻，防止重复排队。'],
      templateCode: `#include <cassert>
#include <queue>
#include <vector>

using Graph = std::vector<std::vector<int>>;

void dfs(const Graph& graph, int u, std::vector<bool>& seen, std::vector<int>& order) {
    seen[u] = true;
    order.push_back(u);
    for (int v : graph[u])
        if (!seen[v]) dfs(graph, v, seen, order);
}

std::vector<int> bfs(const Graph& graph, int start) {
    std::vector<int> dist(graph.size(), -1);
    std::queue<int> queue;
    dist[start] = 0;
    queue.push(start);
    while (!queue.empty()) {
        const int u = queue.front();
        queue.pop();
        for (int v : graph[u]) {
            if (dist[v] != -1) continue;
            // 在入队时确定距离并标记。
            dist[v] = dist[u] + 1;
            queue.push(v);
        }
    }
    return dist;
}

int main() {
    const Graph graph{{1, 2}, {0, 3}, {0, 4}, {1, 4}, {3, 2}, {}};
    std::vector<bool> seen(graph.size());
    std::vector<int> order;
    dfs(graph, 0, seen, order);
    assert((order == std::vector<int>{0, 1, 3, 4, 2}));
    assert((bfs(graph, 0) == std::vector<int>{0, 1, 1, 2, 2, -1}));
    return 0;
}`
    },
    python: {
      noStdlibNotice: 'Python 标准库无直接封装的图 DFS / BFS。',
      underlyingHeaders: ['collections.deque'],
      tips: ['用 deque.popleft() 取出 BFS 的队头。', '处理很深的图时可用显式栈代替递归。'],
      ecosystemRef: { library: 'NetworkX', apiHint: 'dfs_preorder_nodes / single_source_shortest_path_length',
        note: '分别提供深搜先序和无权图的单源最短步数。' },
      templateCode: `from collections import deque

def dfs(graph: list[list[int]], start: int) -> list[int]:
    seen: set[int] = set()
    order: list[int] = []

    def visit(u: int) -> None:
        seen.add(u)
        order.append(u)
        for v in graph[u]:
            if v not in seen:
                visit(v)

    visit(start)
    return order

def bfs(graph: list[list[int]], start: int) -> list[int]:
    dist = [-1] * len(graph)
    dist[start] = 0
    queue = deque([start])
    while queue:
        u = queue.popleft()
        for v in graph[u]:
            # 距离表兼作发现标记。
            if dist[v] == -1:
                dist[v] = dist[u] + 1
                queue.append(v)
    return dist

if __name__ == "__main__":
    graph = [[1, 2], [0, 3], [0, 4], [1, 4], [3, 2], []]
    assert dfs(graph, 0) == [0, 1, 3, 4, 2]
    assert bfs(graph, 0) == [0, 1, 1, 2, 2, -1]`
    },
    scenarios: [
      { title: '连通区域探索', tag: '图像处理', why: '从种子像素沿邻接关系搜索可找到整个连通区域。',
        example: '标记二值图的一块连通区域。' },
      { title: '最少移动次数', tag: '寻路', why: '每条边代价相同，BFS 首次到达时路径步数最少。',
        example: '计算从迷宫入口到出口至少要走多少格。' },
      { title: '探索路径和回退', tag: '图遍历', why: 'DFS 递归栈保存当前路径，可以沿父调用逐级回溯。',
        example: '探索相连的洞穴，走到尽头后退回岔路。' }
    ],
    keyTakeaway: 'DFS 用栈维护当前探索路径，BFS 用队列维护下一批顶点并给出无权最短步数。',
    pitfalls: ['在递归进入或加入队列时立刻标记，防止环和交叉边造成重复访问。',
      '单次从起点出发只覆盖可达顶点；要遍历全图，还需要从其他未访问顶点启动搜索。']
  });
  CSLab.registerAlgoVisualizer(topicId, {
    buildFrames,
    createStage: (host, ctx) => ctx.primitives.createGraphSvgView(host, { label: '无权图遍历' })
  });

  const graphStepLimit = Symbol('graphStepLimit');
  const graphLimits = { maxNodes: 12, maxEdges: 25 };
  const maxMatrixSize = 8;

  function graphField(label, directed, weighted, allowNegative = false) {
    return {
      key: 'graph', type: 'graph', label, ...graphLimits, directed, weighted, allowNegative,
      placeholder: weighted ? '每行例如 A B 3' : '每行例如 A B',
      hint: '可用 nodes: A B C 声明顶点以保留孤点，或输入 JSON。',
      format: ({ nodes, edges }) => JSON.stringify({
        nodes, edges: edges.map(({ u, v, w }) => weighted ? [u, v, w] : [u, v])
      })
    };
  }

  const startField = {
    key: 'start', label: '起点名称', type: 'string', minLen: 1, maxLen: maxLabelLen, placeholder: '例如 A'
  };

  function graphPreset(id, label, nodes, rows, start) {
    const input = { graph: { nodes, edges: rows.map(([u, v, w = 1]) => ({ u, v, w })) } };
    if (start !== undefined) input.start = start;
    return { id, label, input };
  }

  function withModes(modes, presets) {
    return modes.flatMap(submode => presets.map(item => ({ ...item, id: submode + '-' + item.id, submode })));
  }

  function graphScenario(title, tag, why, example) { return { title, tag, why, example }; }

  function graphComplexity(best, average, worst, space, note) {
    return {
      best: { text: best, level: 'good' }, average: { text: average, level: 'ok' },
      worst: { text: worst, level: 'warn' }, space: { text: space, level: 'ok' }, note
    };
  }

  function graphTemplate(language, headers, templateCode, tips, ecosystemRef) {
    return {
      noStdlibNotice: language + ' 标准库无直接封装此算法。',
      underlyingHeaders: headers, templateCode, tips, ...(ecosystemRef && { ecosystemRef })
    };
  }

  function networkx(apiHint, note) { return { library: 'NetworkX', apiHint, note }; }

  function validateGraph(graph, { weighted, allowNegative, maxEdges = graphLimits.maxEdges }) {
    if (!Array.isArray(graph?.nodes) || !graph.nodes.length || graph.nodes.length > graphLimits.maxNodes ||
        !Array.isArray(graph.edges) || graph.edges.length > maxEdges) {
      throw new Error(`请输入 1 至 ${graphLimits.maxNodes} 个顶点、最多 ${maxEdges} 条边的图。`);
    }
    const { nodes, edges } = graph;
    if (nodes.some(name => typeof name !== 'string' || !name.trim() || Array.from(name).length > maxLabelLen) ||
        new Set(nodes).size !== nodes.length) {
      throw new Error(`顶点名称须非空、互不重复，且最多包含 ${maxLabelLen} 个字符。`);
    }
    for (const { u, v, w } of edges) {
      if (!Number.isInteger(u) || !Number.isInteger(v) || u < 0 || v < 0 || u >= nodes.length || v >= nodes.length) {
        throw new Error('边引用了未声明的顶点。');
      }
      if (weighted && !Number.isFinite(w)) throw new Error('边权须为有限数字。');
      if (weighted && !allowNegative && w < 0) throw new Error('Dijkstra 仅支持非负边权。');
    }
  }

  function sourceVertex(nodes, start) {
    const root = nodes.indexOf(typeof start === 'string' ? start.trim() : start);
    if (root < 0) throw new Error('起点须与图中的顶点名称一致。');
    return root;
  }

  function adjacencyList(graph, directed) {
    const adjacency = graph.nodes.map(() => []);
    graph.edges.forEach(({ u, v }, index) => {
      adjacency[u].push({ to: v, index });
      if (!directed && u !== v) adjacency[v].push({ to: u, index });
    });
    return adjacency;
  }

  function createMinHeap() {
    const items = [];
    const precedes = (a, b) => a.priority < b.priority || (a.priority === b.priority && a.tie < b.tie);
    return {
      items,
      push(item) {
        let i = items.length;
        items.push(item);
        while (i > 0) {
          const parent = Math.floor((i - 1) / 2);
          if (!precedes(item, items[parent])) break;
          items[i] = items[parent];
          i = parent;
        }
        items[i] = item;
      },
      pop() {
        const top = items[0];
        const tail = items.pop();
        if (!items.length) return top;
        let i = 0;
        while (2 * i + 1 < items.length) {
          let child = 2 * i + 1;
          if (child + 1 < items.length && precedes(items[child + 1], items[child])) child++;
          if (!precedes(items[child], tail)) break;
          items[i] = items[child];
          i = child;
        }
        items[i] = tail;
        return top;
      }
    };
  }

  function metric(name, value, highlight = false) { return { name, value: String(value), highlight }; }

  function decimalParts(value) {
    const [mantissa, exponent = '0'] = String(value).split('e');
    const [whole, fraction = ''] = mantissa.split('.');
    return { coefficient: BigInt(whole + fraction), power: Number(exponent) - fraction.length };
  }

  function exactWeights(edges) {
    // 统一到同一十进制单位，避免小数舍入造成错误松弛或误报负环。
    const parts = edges.map(({ w }) => decimalParts(w));
    const power = Math.min(0, ...parts.map(part => part.power));
    const units = part => part.coefficient * 10n ** BigInt(part.power - power);
    const weights = parts.map(units);
    function display(value) {
      if (value === Infinity) return '∞';
      if (value === -Infinity) return '−∞';
      if (power === 0 && Number.isSafeInteger(Number(value))) return Number(value);
      const digits = (value < 0n ? -value : value).toString().padStart(1 - power, '0');
      const integer = power === 0 ? digits : digits.slice(0, power);
      const fraction = power === 0 ? '' : digits.slice(power).replace(/0+$/, '');
      const text = (value < 0n ? '-' : '') + integer + (fraction ? '.' + fraction : '');
      const rounded = Number(text);
      if (!Number.isFinite(rounded)) return text;
      const roundedParts = decimalParts(rounded);
      return roundedParts.power >= power && units(roundedParts) === value ? rounded : text;
    }
    return { weights, display };
  }

  function distanceRows(nodes, dist, display, active = -1) {
    return nodes.map((name, i) => metric('dist[' + name + ']', display(dist[i]), i === active));
  }

  function makeGraphTape(id, graph, settings, options, run) {
    validateGraph(graph, settings);
    const { nodes, edges } = graph;
    const { directed, weighted, submode, pseudoCode } = settings;
    const tape = { topicId: id, submode, frames: [], pseudoCode, truncated: false };
    const limit = Number.isSafeInteger(options.maxSteps) ? Math.max(1, Math.min(maxSteps, options.maxSteps)) : maxSteps;
    const positions = nodes.map((label, i) => {
      const angle = 2 * Math.PI * i / nodes.length - Math.PI / 2;
      return {
        id: String(i), label,
        x: nodes.length === 1 ? 0.5 : 0.5 + 0.43 * Math.cos(angle),
        y: nodes.length === 1 ? 0.5 : 0.5 + 0.42 * Math.sin(angle)
      };
    });
    const logs = [];
    function emit(line, explanation, state = {}) {
      if (tape.frames.length >= limit) throw graphStepLimit;
      const { active = [], visited, visiting, danger, badges, treeEdges, edgeStates,
        tone = 'info', matrix, ...aux } = state;
      const snapshot = {
        directed, weighted,
        nodes: positions.map((node, i) => ({
          ...node, badge: badges?.[i],
          state: danger?.has(i) ? 'danger' : active.includes(i) ? 'active' :
            visited?.has(i) ? 'visited' : visiting?.has(i) ? 'visiting' : 'default'
        })),
        edges: edges.map(({ u, v, w }, i) => ({
          id: String(i), u: String(u), v: String(v), weight: w,
          state: edgeStates?.[i] ?? (treeEdges?.has(i) ? 'tree' : 'default')
        }))
      };
      logs.push({ text: explanation, tone });
      if (logs.length > 5) logs.shift();
      tape.frames.push({
        stepIndex: tape.frames.length, activePseudoLines: [line], explanation, tone,
        stageState: matrix ? { graph: snapshot, matrix } : snapshot,
        auxState: { ...aux, logs: logs.slice() }
      });
    }
    try {
      run(emit);
    } catch (error) {
      if (error !== graphStepLimit) throw error;
      tape.truncated = true;
    }
    return tape;
  }

  function registerGraph(id, { graphLabel, ...detail }, buildFrames, createStage = (host, ctx) =>
    ctx.primitives.createGraphSvgView(host, { label: graphLabel })) {
    CSLab.registerTopic({ ...CSLab.getTopicIndexEntry(id), ...detail });
    CSLab.registerAlgoVisualizer(id, { buildFrames, createStage });
  }

  const topoPseudo = [
    '初始化空队列、输出序列和入度表',
    '逐条统计每条有向边的终点入度',
    '将全部零入度顶点加入队列',
    '取队头 u 并加入拓扑序列',
    '移除 u 的一条出边，令终点入度减一',
    '终点入度降至零时入队',
    '输出顶点数少于 n 时判定存在有向环'
  ];

  function buildTopologicalFrames({ graph }, options = {}) {
    return makeGraphTape('topological-sort', graph, { directed: true, weighted: false, pseudoCode: topoPseudo }, options, emit => {
      const { nodes, edges } = graph;
      const adjacency = adjacencyList(graph, true);
      const indegree = nodes.map(() => 0);
      const queue = [];
      let head = 0;
      const order = [];
      const removed = new Set();
      const removedEdges = {};
      function show(line, explanation, active = -1, edge = -1, edgeState = 'candidate', danger, tone) {
        emit(line, explanation, {
          active: active < 0 ? [] : [active], visited: removed, visiting: new Set(queue.slice(head)), danger, tone,
          badges: indegree.map((value, i) => removed.has(i) ? '已输出' : '入度 ' + value),
          edgeStates: edge < 0 ? removedEdges : { ...removedEdges, [edge]: edgeState },
          queue: queue.slice(head).map(i => nodes[i]),
          variables: [
            metric('拓扑序', order.map(i => nodes[i]).join(' → ') || '—'),
            ...nodes.map((name, i) => metric('入度[' + name + ']', indegree[i], i === active))
          ]
        });
      }

      show(1, '入度表从零开始，队列和拓扑序均为空。');
      edges.forEach(({ u, v }, index) => {
        indegree[v]++;
        show(2, `统计边 ${nodes[u]} → ${nodes[v]}，将 ${nodes[v]} 的入度累加为 ${indegree[v]}。`, v, index);
      });
      indegree.forEach((value, i) => { if (value === 0) queue.push(i); });
      show(3, queue.length ? '将所有零入度顶点按顶点顺序加入队列。' : '当前没有零入度顶点，初始队列为空。');

      while (head < queue.length) {
        const u = queue[head++];
        removed.add(u);
        order.push(u);
        show(4, `取出队头 ${nodes[u]} 并将它追加到拓扑序。`, u);
        for (const { to, index } of adjacency[u]) {
          indegree[to]--;
          removedEdges[index] = 'rejected';
          show(5, `移除 ${nodes[u]} → ${nodes[to]}，使 ${nodes[to]} 的剩余入度降为 ${indegree[to]}。`, to, index, 'relaxing');
          if (indegree[to] === 0) {
            queue.push(to);
            show(6, `${nodes[to]} 的前置依赖已全部移除，可以入队。`, to, index, 'rejected');
          }
        }
      }

      const remaining = new Set(nodes.keys());
      for (const u of order) remaining.delete(u);
      show(7, remaining.size ? `队列已空但还有 ${remaining.size} 个顶点未输出，剩余子图含有向环。` :
        '所有顶点均已输出，当前序列是一个合法的拓扑序。', -1, -1, undefined, remaining,
        remaining.size ? 'danger' : 'success');
    });
  }

  const dijkstraPseudo = {
    naive: [
      '初始化距离为 ∞，所有顶点均为白点',
      '令 dist[start] ← 0',
      '逐个比较白点的暂定距离，选取最小值',
      '将选中的顶点 u 标为蓝点，固定 dist[u]',
      '检查 u 的出边，计算 dist[u] + w(u, v)',
      '若候选更短，则更新白点 v 的距离',
      '无可达白点时结束'
    ],
    heap: [
      '初始化距离为 ∞，清空最小堆',
      '令 dist[start] ← 0 并将起点入堆',
      '弹出最小距离条目，跳过过期条目',
      '将选中的顶点 u 标为蓝点，固定 dist[u]',
      '检查 u 的出边，计算 dist[u] + w(u, v)',
      '若候选更短，则更新 dist[v] 并把新条目入堆',
      '堆为空时结束'
    ]
  };

  function buildDijkstraFrames({ graph, start }, options = {}) {
    const submode = options.submode === 'heap' ? 'heap' : 'naive';
    const settings = { directed: true, weighted: true, submode, pseudoCode: dijkstraPseudo[submode] };
    return makeGraphTape('dijkstra', graph, settings, options, emit => {
      const { nodes } = graph;
      const source = sourceVertex(nodes, start);
      const adjacency = adjacencyList(graph, true);
      const { weights, display } = exactWeights(graph.edges);
      const dist = nodes.map(() => Infinity);
      const predecessor = nodes.map(() => -1);
      const settled = new Set();
      const treeEdges = new Set();
      const heap = submode === 'heap' ? createMinHeap() : null;
      let best = -1;

      function show(line, explanation, active = -1, edge = -1, edgeState = 'relaxing', tone = 'info') {
        emit(line, explanation, {
          active: active < 0 ? [] : [active], visited: settled, treeEdges, tone,
          badges: dist.map((value, i) => `${settled.has(i) ? '蓝' : '白'} · d=${display(value)}`),
          edgeStates: edge < 0 ? undefined : { [edge]: edgeState },
          priorityQueue: heap?.items.map(({ vertex, priority }) => ({ label: nodes[vertex], priority: display(priority) })),
          variables: [
            metric('蓝点', [...settled].map(i => nodes[i]).join('、') || '—'),
            metric('白点', nodes.filter((_, i) => !settled.has(i)).join('、') || '—'),
            ...(heap ? [] : [metric('当前最优候选', best < 0 ? '—' : nodes[best])]),
            ...distanceRows(nodes, dist, display, active)
          ]
        });
      }

      show(1, '所有距离初始化为 ∞，顶点均处于未定型的白点集合。');
      dist[source] = 0n;
      if (heap) heap.push({ vertex: source, priority: 0n, tie: source });
      show(2, heap ? `将起点 ${nodes[source]} 的距离设为 0 并压入最小堆。` :
        `将起点 ${nodes[source]} 的距离设为 0，等待扫描候选。`, source);

      while (true) {
        let u;
        if (heap) {
          if (!heap.items.length) break;
          const { vertex, priority } = heap.pop();
          const stale = priority !== dist[vertex] || settled.has(vertex);
          show(3, stale ? `弹出的 ${nodes[vertex]} 条目距离为 ${display(priority)}，该条目已过期。` :
            `弹出最小堆顶 ${nodes[vertex]}，条目距离为 ${display(priority)}。`, vertex);
          if (stale) continue;
          u = vertex;
        } else {
          best = -1;
          for (const v of nodes.keys()) {
            if (settled.has(v)) continue;
            const better = dist[v] < (best < 0 ? Infinity : dist[best]);
            if (better) best = v;
            show(3, better ? `白点 ${nodes[v]} 的距离 ${display(dist[v])} 更小，成为当前候选。` :
              `白点 ${nodes[v]} 的距离 ${display(dist[v])} 未改善当前候选。`, v);
          }
          if (best < 0) break;
          u = best;
        }

        settled.add(u);
        if (predecessor[u] >= 0) treeEdges.add(predecessor[u]);
        show(4, `固定 ${nodes[u]} 的最短距离 ${display(dist[u])} 并将它加入蓝点集合。`, u);

        for (const { to, index } of adjacency[u]) {
          if (settled.has(to)) {
            show(5, `${nodes[to]} 已是蓝点，跳过指向它的出边。`, to, index,
              treeEdges.has(index) ? 'tree' : 'rejected');
            continue;
          }
          const candidate = dist[u] + weights[index];
          show(5, `经由 ${nodes[u]} 到 ${nodes[to]} 的候选距离为 ${display(candidate)}，当前距离为 ${display(dist[to])}。`, to, index);
          if (candidate >= dist[to]) continue;
          dist[to] = candidate;
          predecessor[to] = index;
          if (heap) heap.push({ vertex: to, priority: candidate, tie: to });
          show(6, `将 ${nodes[to]} 的暂定距离更新为 ${display(candidate)}${heap ? '并压入新条目' : ''}。`, to, index);
        }
      }

      show(7, settled.size < nodes.length ? '最短路计算结束，仍为白点的顶点从起点不可达。' :
        '最短路计算结束，所有顶点的距离均已固定。', -1, -1, undefined, 'success');
    });
  }

  function createDijkstraStage(host, ctx) {
    const panel = document.createElement('div');
    panel.style.setProperty('--viz-success', 'var(--viz-active)');
    host.appendChild(panel);
    const graph = ctx.primitives.createGraphSvgView(panel, { label: 'Dijkstra 蓝白点与松弛边' });
    return {
      render: graph.render,
      destroy() { graph.destroy(); panel.remove(); }
    };
  }

  const negativePathsPseudo = {
    'bellman-ford': [
      '初始化 dist 为 ∞，令 dist[start] ← 0',
      '最多执行 n − 1 轮全边松弛',
      '扫描每条边，尝试缩短终点距离',
      '若整轮没有更新，可提前结束松弛',
      '额外检查一轮，若仍可松弛则存在可达负权环',
      '输出最短距离'
    ],
    spfa: [
      '初始化 dist 为 ∞，所有路径边数为 0',
      '令 dist[start] ← 0，并将起点入队',
      '取出队头 u，扫描它的出边',
      '成功松弛时令 cnt[v] ← cnt[u] + 1',
      '若 cnt[v] ≥ n，则报告可达负权环并停止',
      '若成功松弛的顶点尚未在队列中，则入队',
      '队列为空时输出最短距离'
    ]
  };

  function buildNegativePathsFrames({ graph, start }, options = {}) {
    const submode = options.submode === 'spfa' ? 'spfa' : 'bellman-ford';
    const settings = { directed: true, weighted: true, allowNegative: true, submode, pseudoCode: negativePathsPseudo[submode] };
    return makeGraphTape('bellman-ford-spfa', graph, settings, options, emit => {
      const { nodes, edges } = graph;
      const source = sourceVertex(nodes, start);
      const { weights, display } = exactWeights(edges);
      const dist = nodes.map(() => Infinity);
      const spfa = submode === 'spfa';
      const cnt = nodes.map(() => 0);
      const pending = new Set();
      const queue = [];
      let head = 0;
      let round = 0;
      function show(line, explanation, active = -1, edge = -1, edgeState = 'relaxing', tone = 'info') {
        emit(line, explanation, {
          active: active < 0 ? [] : [active], visiting: pending,
          danger: tone === 'danger' ? new Set([active]) : undefined, tone,
          badges: dist.map(value => 'd=' + display(value)),
          edgeStates: edge < 0 ? undefined : { [edge]: edgeState },
          queue: spfa ? queue.slice(head).map(i => nodes[i]) : undefined,
          variables: [
            ...(spfa ? [
              metric('判环阈值 n', nodes.length),
              ...nodes.map((name, i) => metric('cnt[' + name + ']', cnt[i], i === active))
            ] : [metric('扫描轮次', round)]),
            ...distanceRows(nodes, dist, display, active)
          ]
        });
      }

      function relax(line, u, v, index) {
        if (dist[u] === Infinity) {
          show(line, `${nodes[u]} 从起点不可达，跳过这条边。`, v, index, 'rejected');
          return false;
        }
        const candidate = dist[u] + weights[index];
        if (candidate >= dist[v]) {
          show(line, `边 ${nodes[u]} → ${nodes[v]} 给出的 ${display(candidate)} 未缩短距离。`, v, index, 'candidate');
          return false;
        }
        const old = display(dist[v]);
        dist[v] = candidate;
        if (spfa) cnt[v] = cnt[u] + 1;
        show(line, `沿 ${nodes[u]} → ${nodes[v]} 将距离从 ${old} 缩短为 ${display(candidate)}${spfa ? '，改进路径边数为 ' + cnt[v] : ''}。`, v, index);
        return true;
      }

      if (spfa) {
        const adjacency = adjacencyList(graph, true);
        show(1, '将所有距离和路径边数分别初始化为 ∞ 与 0。');
        dist[source] = 0n;
        queue.push(source);
        pending.add(source);
        show(2, `将起点 ${nodes[source]} 的距离设为 0 并入队。`, source);
        while (head < queue.length) {
          const u = queue[head++];
          pending.delete(u);
          show(3, `取出队头 ${nodes[u]}，只扫描从它出发的边。`, u);
          for (const { to, index } of adjacency[u]) {
            if (!relax(4, u, to, index)) continue;
            if (cnt[to] >= nodes.length) {
              show(5, `${nodes[to]} 的改进路径已有 ${cnt[to]} 条边，检测到起点可达的负权环。`, to, index, 'danger', 'danger');
              return;
            }
            if (!pending.has(to)) {
              pending.add(to);
              queue.push(to);
              show(6, `${nodes[to]} 的距离已改善，将它加入待传播队列。`, to, index);
            }
          }
        }
        show(7, '队列已空，起点可达范围内的最短距离已确定。', -1, -1, undefined, 'success');
        return;
      }

      dist[source] = 0n;
      show(1, `将起点 ${nodes[source]} 的距离置为 0，其余顶点的距离置为 ∞。`, source);
      for (round = 1; round < nodes.length; round++) {
        show(2, `开始第 ${round} 轮全边松弛。`);
        let changed = false;
        edges.forEach(({ u, v }, index) => { if (relax(3, u, v, index)) changed = true; });
        if (!changed) {
          show(4, '本轮没有距离更新，可以提前停止常规松弛。');
          break;
        }
      }

      round = Math.min(round + 1, nodes.length);
      show(5, '额外扫描所有边，检查起点可达范围内是否还有距离可缩短。');
      const witness = edges.findIndex(({ u, v }, index) => dist[u] !== Infinity && dist[u] + weights[index] < dist[v]);
      if (witness >= 0) {
        const { v } = edges[witness];
        show(5, `额外一轮仍能缩短 ${nodes[v]} 的距离，检测到起点可达的负权环。`, v, witness, 'danger', 'danger');
      } else {
        show(6, '额外扫描未发现可松弛边，起点可达范围内的最短距离已确定。', -1, -1, undefined, 'success');
      }
    });
  }

  const floydPseudo = [
    '初始化 d[i][i] = 0，直达边取最小边权，其余为 ∞',
    '依序选择允许作为中转点的 k',
    '逐对检查 d[i][k] + d[k][j] 与 d[i][j]',
    '经 k 更短时，用候选值更新 d[i][j]',
    '检查是否有 d[v][v] < 0，并标记受负权环影响的点对'
  ];

  function readFloydGraph(input) {
    let { graph, matrix } = input;
    if (input.data !== undefined) {
      const raw = input.data.trim();
      if (raw.startsWith('[')) {
        try {
          matrix = JSON.parse(raw);
        } catch {
          throw new Error('矩阵须填写为 JSON 二维数组，用 null 代表无边。');
        }
      } else {
        const parsed = CSLab.validator.parseGraph(raw, {
          ...graphLimits, directed: true, weighted: true, allowNegative: true
        });
        if (!parsed.ok) throw new Error(parsed.message);
        return { graph: parsed.data };
      }
    }
    if (matrix === undefined) return { graph };
    if (!Array.isArray(matrix) || !matrix.length || matrix.length > maxMatrixSize ||
        matrix.some(row => !Array.isArray(row) || row.length !== matrix.length)) {
      throw new Error('请输入 1×1 至 8×8 的方阵。');
    }
    const nodes = matrix.map((_, i) => String(i));
    const edges = [];
    matrix.forEach((row, u) => row.forEach((w, v) => {
      if (w === null || w === Infinity) return;
      if (!Number.isFinite(w)) throw new Error('矩阵元素须为有限数字或代表无边的 null。');
      if (u !== v || w !== 0) edges.push({ u, v, w });
    }));
    return { graph: { nodes, edges }, maxEdges: maxMatrixSize * maxMatrixSize };
  }

  function buildFloydFrames(input, options = {}) {
    const { graph, maxEdges } = readFloydGraph(input);
    const settings = { directed: true, weighted: true, allowNegative: true, maxEdges, pseudoCode: floydPseudo };
    return makeGraphTape('floyd-warshall', graph, settings, options, emit => {
      const labels = graph.nodes.slice();
      const n = labels.length;
      const { weights, display } = exactWeights(graph.edges);
      const dist = labels.map((_, i) => labels.map((_, j) => i === j ? 0n : Infinity));
      const direct = labels.map(() => Array(n).fill(-1));
      graph.edges.forEach(({ u, v }, index) => {
        const w = weights[index];
        if (w < dist[u][v] || (w === dist[u][v] && direct[u][v] < 0)) {
          dist[u][v] = w;
          direct[u][v] = index;
        }
      });
      const toCell = value => ({
        text: display(value),
        state: value === Infinity ? 'unreachable' : value === -Infinity ? 'updated' : 'default'
      });
      let cells = dist.map(row => row.map(toCell));
      function show(line, explanation, k = -1, i = -1, j = -1, edgeStates = {}, danger = new Set()) {
        const checking = i >= 0;
        const roles = new Map();
        for (const [vertex, role] of [[i, 'i'], [k, 'k'], [j, 'j']]) {
          if (vertex >= 0) roles.set(vertex, (roles.get(vertex) || []).concat(role));
        }
        emit(line, explanation, {
          active: k < 0 ? [] : [k], visiting: new Set(checking ? [i, j] : []), danger, edgeStates,
          badges: labels.map((_, v) => roles.get(v)?.join(' / ')),
          tone: danger.size ? 'danger' : line === 5 ? 'success' : 'info',
          variables: [
            metric('中转点 k', labels[k] ?? '—', k >= 0),
            metric('起点 i', labels[i] ?? '—'),
            metric('终点 j', labels[j] ?? '—')
          ],
          matrix: {
            rowHeaders: labels, colHeaders: labels, cells,
            activeCell: checking ? [i, j] : undefined,
            sourceCells: checking ? [[i, k], [k, j]] : [...danger].map(v => [v, v])
          }
        });
      }

      show(1, '距离矩阵先记录零长度路径和最轻的直达边，其余位置为 ∞。');
      for (let k = 0; k < n; k++) {
        show(2, `现在允许 ${labels[k]} 作为中转点，依次重新检查所有起终点对。`, k);
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            const left = dist[i][k];
            const right = dist[k][j];
            const edgeStates = {};
            const first = direct[i][k];
            const second = direct[k][j];
            if (first >= 0 && weights[first] === left) edgeStates[first] = 'relaxing';
            if (second >= 0 && weights[second] === right) edgeStates[second] = 'relaxing';

            if (left === Infinity || right === Infinity) {
              show(3, `${labels[i]} 到 ${labels[j]} 经 ${labels[k]} 的两段路至少有一段不可达。`, k, i, j, edgeStates);
              continue;
            }
            const candidate = left + right;
            const previous = dist[i][j];
            if (candidate < previous) {
              dist[i][j] = candidate;
              cells = cells.map((row, r) => r === i ? row.map((cell, c) => c === j ? toCell(candidate) : cell) : row);
              show(4, `经 ${labels[k]} 将 ${labels[i]} → ${labels[j]} 的距离从 ${display(previous)} 缩短为 ${display(candidate)}。`,
                k, i, j, edgeStates);
            } else {
              show(3, `经 ${labels[k]} 得到的 ${display(candidate)} 未缩短 ${labels[i]} → ${labels[j]} 的距离。`, k, i, j, edgeStates);
            }
          }
        }
      }

      const negative = new Set(labels.keys());
      for (const i of negative) if (dist[i][i] >= 0n) negative.delete(i);
      if (negative.size) {
        cells = dist.map((row, i) => row.map((value, j) =>
          toCell([...negative].some(v => dist[i][v] !== Infinity && dist[v][j] !== Infinity) ? -Infinity : value)));
        show(5, '检测到负对角线，将可经过负权环的有序点对标记为 −∞。', -1, -1, -1, {}, negative);
      } else {
        show(5, '没有负对角线，距离矩阵已给出所有有序点对的最短距离。');
      }
    });
  }

  function createFloydStage(host, ctx) {
    const graph = ctx.primitives.createGraphSvgView(host, { label: 'Floyd 中转图' });
    const matrix = ctx.primitives.createMatrixTableView(host, { label: 'Floyd 距离矩阵' });
    return {
      render(snapshot) { graph.render(snapshot.graph); matrix.render(snapshot.matrix); },
      destroy() { graph.destroy(); matrix.destroy(); }
    };
  }

  const mstPseudo = {
    prim: [
      '初始化最小生成森林与候选边最小堆',
      '选取一个未加入的顶点启动新分量',
      '将新顶点通向未加入顶点的边压入堆',
      '弹出最轻候选边，跳过终点已加入的边',
      '加入候选边和它的终点，更新总权重',
      '堆为空时当前分量结束，输出生成树或森林'
    ],
    kruskal: [
      '初始化并查集，令每个顶点独立成组',
      '按边权从小到大排序',
      '取出下一条边，查找两个端点的代表元',
      '端点属于同一集合时跳过此边',
      '端点属于不同集合时选边并合并两集合',
      '输出生成树或森林'
    ]
  };

  function buildMstFrames({ graph }, options = {}) {
    const submode = options.submode === 'kruskal' ? 'kruskal' : 'prim';
    const settings = { directed: false, weighted: true, allowNegative: true, submode, pseudoCode: mstPseudo[submode] };
    return makeGraphTape('minimum-spanning-tree', graph, settings, options, emit => {
      const { nodes, edges } = graph;
      const { weights, display } = exactWeights(edges);
      const treeEdges = new Set();
      const rejected = {};
      const visited = new Set();
      let total = 0n;
      let components = nodes.length;
      const edgeLabel = ({ u, v, w }) => `${nodes[u]} — ${nodes[v]} (${w})`;
      const sorted = [];
      let cursor = 0;
      const heap = submode === 'prim' ? createMinHeap() : null;
      const parent = nodes.map((_, i) => i);
      const size = nodes.map(() => 1);

      function find(v) {
        while (parent[v] !== v) {
          parent[v] = parent[parent[v]];
          v = parent[v];
        }
        return v;
      }

      function show(line, explanation, active = [], edge = -1, edgeState = 'candidate', tone = 'info') {
        const roots = heap ? [] : parent.map((_, i) => {
          let root = i;
          while (parent[root] !== root) root = parent[root];
          return root;
        });
        emit(line, explanation, {
          active, visited, treeEdges, tone,
          badges: heap ? undefined : roots.map(root => '组 ' + nodes[root]),
          edgeStates: edge < 0 ? rejected : { ...rejected, [edge]: edgeState },
          priorityQueue: heap?.items.map(({ index, from, to, priority }) =>
            ({ label: nodes[from] + ' → ' + nodes[to] + ' · 边 ' + (index + 1), priority: display(priority) })),
          queue: heap ? undefined : sorted.slice(cursor).map(index => edgeLabel(edges[index])),
          variables: [
            metric('总权重', display(total)),
            metric('分量数', components),
            metric('已选边', [...treeEdges].map(i => edgeLabel(edges[i])).join('，') || '—'),
            ...(heap ? [] : nodes.map((name, i) => metric('代表元[' + name + ']', nodes[roots[i]], active.includes(i))))
          ]
        });
      }

      function select(index) {
        treeEdges.add(index);
        total += weights[index];
        components--;
      }

      if (heap) {
        const adjacency = adjacencyList(graph, false);
        function offer(u) {
          for (const { to, index } of adjacency[u]) {
            if (visited.has(to)) continue;
            heap.push({ index, from: u, to, priority: weights[index], tie: index });
            show(3, `将连接 ${nodes[u]} 与 ${nodes[to]} 的边压入候选堆。`, [u, to], index);
          }
        }

        show(1, '所有顶点尚未加入，生成森林暂时没有边。');
        for (const root of nodes.keys()) {
          if (visited.has(root)) continue;
          visited.add(root);
          show(2, `从尚未加入的 ${nodes[root]} 开始扩展一个连通分量。`, [root]);
          offer(root);
          while (heap.items.length) {
            const { index, from, to } = heap.pop();
            const seen = visited.has(to);
            if (seen) rejected[index] = 'rejected';
            show(4, seen ? `候选边 ${edgeLabel(edges[index])} 的两端已加入，因此跳过。` :
              `取出当前连接新顶点的最轻候选边 ${edgeLabel(edges[index])}。`,
            [from, to], index, seen ? 'rejected' : 'candidate');
            if (seen) continue;
            visited.add(to);
            select(index);
            show(5, `选择这条边并加入 ${nodes[to]}，当前总权重为 ${display(total)}。`, [to], index, 'tree');
            offer(to);
          }
          show(6, `候选堆已空，${nodes[root]} 所在的连通分量扩展完成。`);
        }
      } else {
        show(1, '初始化并查集，每个顶点的代表元都是自身。');
        sorted.push(...edges.map((_, index) => index).sort((a, b) => edges[a].w - edges[b].w || a - b));
        show(2, '边按权重升序排列，等权边保持输入顺序。');
        while (cursor < sorted.length) {
          const index = sorted[cursor++];
          const { u, v } = edges[index];
          let a = find(u);
          let b = find(v);
          show(3, `考察 ${edgeLabel(edges[index])}，两个端点的代表元分别是 ${nodes[a]} 和 ${nodes[b]}。`, [u, v], index);
          if (a === b) {
            rejected[index] = 'rejected';
            show(4, '两端属于同一集合，加入这条边会成环。', [u, v], index, 'rejected');
            continue;
          }
          if (size[a] < size[b]) [a, b] = [b, a];
          parent[b] = a;
          size[a] += size[b];
          select(index);
          show(5, `选择这条边并合并两个集合，当前总权重为 ${display(total)}。`, [u, v], index, 'tree');
        }
      }

      show(6, components === 1 ? `选出 ${treeEdges.size} 条边，最小生成树的总权重为 ${display(total)}。` :
        `原图有 ${components} 个连通分量，最小生成森林的总权重为 ${display(total)}。`,
      [], -1, undefined, components === 1 ? 'success' : 'warn');
    });
  }

  registerGraph('topological-sort', {
    graphLabel: '有向依赖图与入度',
    coreIdea: '反复移除当前没有前置依赖的顶点，并更新后继的剩余入度。',
    complexity: graphComplexity('O(V + E)', 'O(V + E)', 'O(V + E)', 'O(V + E)',
      '邻接表占 O(V + E)，入度表与队列另占 O(V)。'),
    inputSpec: { mode: 'custom-and-preset', fields: [graphField('有向边列表', true, false)] },
    presets: [
      graphPreset('dag', '分支汇合的 DAG', ['A', 'B', 'C', 'D', 'E'], [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]),
      graphPreset('isolated', '独立任务与多个源点', ['A', 'B', 'C', 'D'], [[0, 2], [1, 2]]),
      graphPreset('cycle', '有向环阻塞后续任务', ['A', 'B', 'C', 'D', 'E'], [[0, 1], [1, 2], [2, 1], [2, 3]])
    ],
    cpp: graphTemplate('C++', ['<optional>', '<queue>', '<vector>'], `#include <cassert>
#include <optional>
#include <queue>
#include <vector>

using Graph = std::vector<std::vector<int>>;

std::optional<std::vector<int>> topological_sort(const Graph& graph) {
    std::vector<int> indegree(graph.size(), 0), order;
    for (const auto& neighbors : graph)
        for (int v : neighbors) ++indegree[v];

    std::queue<int> ready;
    for (int u = 0; u < static_cast<int>(graph.size()); ++u)
        if (indegree[u] == 0) ready.push(u);

    while (!ready.empty()) {
        const int u = ready.front();
        ready.pop();
        order.push_back(u);
        // 移除 u 的出边，释放刚刚降为零入度的顶点。
        for (int v : graph[u])
            if (--indegree[v] == 0) ready.push(v);
    }
    if (order.size() != graph.size()) return std::nullopt;
    return order;
}

int main() {
    const auto order = topological_sort({{1, 2}, {3}, {3}, {}});
    assert((order && *order == std::vector<int>{0, 1, 2, 3}));
    assert(!topological_sort({{1}, {0}}));
    return 0;
}`, ['零入度点可能同时出现，队列顺序会影响所得到的合法拓扑序。']),
    python: graphTemplate('Python', ['collections.deque', 'typing.Optional'], `from collections import deque
from typing import Optional

def topological_sort(graph: list[list[int]]) -> Optional[list[int]]:
    indegree = [0] * len(graph)
    for neighbors in graph:
        for v in neighbors:
            indegree[v] += 1
    ready = deque(u for u, degree in enumerate(indegree) if degree == 0)
    order: list[int] = []
    while ready:
        u = ready.popleft()
        order.append(u)
        for v in graph[u]:
            # 仅在入度首次降为零时入队。
            indegree[v] -= 1
            if indegree[v] == 0:
                ready.append(v)
    return order if len(order) == len(graph) else None

if __name__ == "__main__":
    assert topological_sort([[1, 2], [3], [3], []]) == [0, 1, 2, 3]
    assert topological_sort([[1], [0]]) is None`, ['边 u → v 表示完成 u 后才可以安排 v。'],
    networkx('topological_sort', '遍历 DAG 的一个合法拓扑序。')),
    scenarios: [
      graphScenario('课程先修安排', '依赖调度', '入度记录尚未完成的先修课程数', '安排数据结构课程在程序设计基础之后。'),
      graphScenario('软件构建顺序', '工程', '无剩余依赖的目标可以交给构建器', '先生成头文件，再编译引用它的源文件。'),
      graphScenario('定位依赖死锁', '诊断', '队列耗尽后仍有未输出顶点意味着某组依赖形成环', '检查两个构建任务互相等待的问题。')
    ],
    keyTakeaway: '零入度队列提供下一批可执行顶点，输出数少于顶点总数即可判定存在有向环。',
    pitfalls: ['边方向弄反会把依赖顺序反过来。', '有向环下游的顶点也可能未输出，剩余集合表示被阻塞的顶点。']
  }, buildTopologicalFrames);

  registerGraph('dijkstra', {
    coreIdea: '每次固定暂定距离最小的白点，再用它的出边松弛邻点，非负边权保证固定的距离已最短。',
    complexity: graphComplexity('O(V + E)', '朴素 O(V²)，堆 O((V + E) log V)', '朴素 O(V²)，堆 O((V + E) log V)', 'O(V + E)',
      '朴素版逐点扫描候选，堆优化版保留旧条目。支持重边时按 O(E) 计算堆大小，每次堆操作为 O(log(E + 1))。'),
    inputSpec: { mode: 'custom-and-preset', fields: [graphField('有向非负权边列表', true, true), startField] },
    presets: withModes(['naive', 'heap'], [
      graphPreset('shorter-detour', '绕行缩短距离', ['A', 'B', 'C', 'D'], [[0, 1, 8], [0, 2, 2], [2, 1, 1], [1, 3, 2], [2, 3, 8]], 'A'),
      graphPreset('unreachable', '不可达顶点与零权边', ['A', 'B', 'C', 'D'], [[0, 1, 0], [1, 2, 3], [3, 0, 2]], 'A'),
      graphPreset('ties', '等距候选与重边', ['S', 'B', 'C', 'T'], [[0, 1, 4], [0, 1, 2], [0, 2, 2], [1, 3, 3], [2, 3, 3]], 'S')
    ]),
    cpp: graphTemplate('C++', ['<vector>', '<queue>', '<utility>', '<functional>', '<limits>'], `#include <cassert>
#include <functional>
#include <limits>
#include <queue>
#include <utility>
#include <vector>

using Arc = std::pair<int, int>;  // (终点, 非负边权)
using Graph = std::vector<std::vector<Arc>>;
using Distances = std::vector<long long>;
constexpr long long INF = std::numeric_limits<long long>::max() / 4;

Distances dijkstra_naive(const Graph& graph, int start) {
    const int n = static_cast<int>(graph.size());
    Distances dist(n, INF);
    std::vector<bool> settled(n, false);
    dist[start] = 0;
    for (int step = 0; step < n; ++step) {
        int u = -1;
        for (int v = 0; v < n; ++v)
            if (!settled[v] && (u < 0 || dist[v] < dist[u])) u = v;
        if (u < 0 || dist[u] == INF) break;
        settled[u] = true;
        for (const auto& [v, w] : graph[u]) {
            const long long candidate = dist[u] + w;
            if (!settled[v] && candidate < dist[v]) dist[v] = candidate;
        }
    }
    return dist;
}

Distances dijkstra_heap(const Graph& graph, int start) {
    using Entry = std::pair<long long, int>;  // (距离, 顶点)
    Distances dist(graph.size(), INF);
    std::priority_queue<Entry, std::vector<Entry>, std::greater<Entry>> pending;
    dist[start] = 0;
    pending.emplace(0, start);
    while (!pending.empty()) {
        const auto [distance, u] = pending.top();
        pending.pop();
        // 距离改善时加入新条目，并在此丢弃旧条目。
        if (distance != dist[u]) continue;
        for (const auto& [v, w] : graph[u]) {
            const long long candidate = distance + w;
            if (candidate >= dist[v]) continue;
            dist[v] = candidate;
            pending.emplace(candidate, v);
        }
    }
    return dist;
}

int main() {
    const Graph graph{{{1, 8}, {2, 2}}, {{3, 2}}, {{1, 1}}, {}, {}};
    const Distances expected{0, 3, 2, 5, INF};
    assert(dijkstra_naive(graph, 0) == expected);
    assert(dijkstra_heap(graph, 0) == expected);
    return 0;
}`, ['朴素版适合稠密图，堆优化能减少稀疏图的候选扫描。']),
    python: graphTemplate('Python', ['heapq', 'math.inf'], `from heapq import heappop, heappush
from math import inf

Graph = list[list[tuple[int, int]]]

def dijkstra_naive(graph: Graph, start: int) -> list[float]:
    n = len(graph)
    dist = [inf] * n
    settled = [False] * n
    dist[start] = 0
    for _ in range(n):
        u = min((v for v in range(n) if not settled[v]), key=lambda v: dist[v], default=-1)
        if u < 0 or dist[u] == inf:
            break
        settled[u] = True
        for v, w in graph[u]:
            candidate = dist[u] + w
            if not settled[v] and candidate < dist[v]:
                dist[v] = candidate
    return dist

def dijkstra_heap(graph: Graph, start: int) -> list[float]:
    dist = [inf] * len(graph)
    dist[start] = 0
    pending: list[tuple[float, int]] = [(0, start)]
    while pending:
        distance, u = heappop(pending)
        # 堆只需支持插入，弹出时再检查距离是否过期。
        if distance != dist[u]:
            continue
        for v, w in graph[u]:
            candidate = distance + w
            if candidate < dist[v]:
                dist[v] = candidate
                heappush(pending, (candidate, v))
    return dist

if __name__ == "__main__":
    graph: Graph = [[(1, 8), (2, 2)], [(3, 2)], [(1, 1)], [], []]
    assert dijkstra_naive(graph, 0) == [0, 3, 2, 5, inf]
    assert dijkstra_heap(graph, 0) == [0, 3, 2, 5, inf]`,
    ['用 (距离, 顶点编号) 作为堆条目可在等距时按编号打破平局。'],
    networkx('single_source_dijkstra', '计算非负加权图中从一个源点出发的距离和路径。')),
    scenarios: [
      graphScenario('路网路径规划', '导航', '每条道路的里程非负，最先固定的是当前距离最近的路口', '求从仓库到所有送货点的最短行程。'),
      graphScenario('服务访问路径', '网络', '用链路延迟作为非负边权可以累加路径代价', '比较从入口网关访问各机房的最低延迟。'),
      graphScenario('带代价的地图移动', '寻路', '不同地形的移动代价可以用非负权表达', '计算穿过道路和草地到目标格的总代价。')
    ],
    keyTakeaway: '固定最小暂定距离后只需沿其出边松弛，最小堆可以替代逐点找最小值。',
    pitfalls: ['负权边会破坏蓝点距离已经最优的保证。', '堆里可能同时存在一个顶点的新旧条目，出堆时要跳过过期条目。']
  }, buildDijkstraFrames, createDijkstraStage);

  registerGraph('bellman-ford-spfa', {
    graphLabel: '含负权的单源最短路',
    coreIdea: 'Bellman-Ford 按轮扫描所有边，SPFA 用队列传播刚改善的距离，两种方法都能检测从起点可达的负权环。',
    complexity: graphComplexity('O(V + E)', 'Bellman-Ford 按轮扫描，SPFA 随入队次数变化', 'O(VE)', 'O(V + E)',
      '最坏 O(VE) 指松弛扫描，另需 O(V + E) 初始化。队列优化的实际用时取决于图和扫描顺序。'),
    inputSpec: { mode: 'custom-and-preset', fields: [graphField('有向带权边列表', true, true, true), startField] },
    presets: withModes(['bellman-ford', 'spfa'], [
      graphPreset('negative-edge', '负边且需要反向复扫', ['A', 'B', 'C', 'D'], [[1, 3, 2], [2, 1, -4], [0, 1, 5], [0, 2, 3]], 'A'),
      graphPreset('reachable-cycle', '起点可达的负权环', ['A', 'B', 'C', 'D'], [[0, 1, 2], [1, 2, -4], [2, 1, 1], [2, 3, 2]], 'A'),
      graphPreset('remote-cycle', '起点不可达的负权环', ['A', 'B', 'C', 'D'], [[0, 1, 3], [2, 3, -2], [3, 2, 1]], 'A')
    ]),
    cpp: graphTemplate('C++', ['<vector>', '<queue>', '<utility>', '<limits>'], `#include <cassert>
#include <limits>
#include <queue>
#include <utility>
#include <vector>

struct Edge { int u, v, w; };
using Result = std::pair<std::vector<long long>, bool>;  // 距离表、可达负权环
constexpr long long INF = std::numeric_limits<long long>::max() / 4;

Result bellman_ford(int n, const std::vector<Edge>& edges, int start) {
    std::vector<long long> dist(n, INF);
    dist[start] = 0;
    for (int round = 1; round < n; ++round) {
        bool changed = false;
        for (const auto& [u, v, w] : edges) {
            if (dist[u] == INF || dist[u] + w >= dist[v]) continue;
            dist[v] = dist[u] + w;
            changed = true;
        }
        if (!changed) break;
    }
    // 额外一轮只判断是否还能松弛。
    for (const auto& [u, v, w] : edges)
        if (dist[u] != INF && dist[u] + w < dist[v]) return {dist, true};
    return {dist, false};
}

Result spfa(int n, const std::vector<Edge>& edges, int start) {
    std::vector<std::vector<std::pair<int, int>>> graph(n);
    for (const auto& [u, v, w] : edges) graph[u].emplace_back(v, w);
    std::vector<long long> dist(n, INF);
    std::vector<int> cnt(n, 0);
    std::vector<bool> queued(n, false);
    std::queue<int> pending;
    dist[start] = 0;
    pending.push(start);
    queued[start] = true;
    while (!pending.empty()) {
        const int u = pending.front();
        pending.pop();
        queued[u] = false;
        for (const auto& [v, w] : graph[u]) {
            if (dist[u] + w >= dist[v]) continue;
            dist[v] = dist[u] + w;
            cnt[v] = cnt[u] + 1;  // 当前改进路径的边数
            if (cnt[v] >= n) return {dist, true};
            if (!queued[v]) {
                pending.push(v);
                queued[v] = true;
            }
        }
    }
    return {dist, false};
}

int main() {
    const std::vector<Edge> edges{{1, 3, 2}, {2, 1, -4}, {0, 1, 5}, {0, 2, 3}};
    const Result expected{{0, -1, 3, 1}, false};
    assert(bellman_ford(4, edges, 0) == expected);
    assert(spfa(4, edges, 0) == expected);
    const std::vector<Edge> cycle{{0, 1, 2}, {1, 2, -4}, {2, 1, 1}};
    assert(bellman_ford(3, cycle, 0).second && spfa(3, cycle, 0).second);
    return 0;
}`, ['仅在起点可达的边上松弛，避免对无穷标记做加法。', '返回负权环标记时，距离表只表示检测前的暂定值。']),
    python: graphTemplate('Python', ['collections.deque', 'math.inf'], `from collections import deque
from math import inf

Edge = tuple[int, int, int]
Result = tuple[list[float], bool]

def bellman_ford(n: int, edges: list[Edge], start: int) -> Result:
    dist = [inf] * n
    dist[start] = 0
    for _ in range(n - 1):
        changed = False
        for u, v, w in edges:
            if dist[u] != inf and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                changed = True
        if not changed:
            break
    negative_cycle = any(dist[u] != inf and dist[u] + w < dist[v] for u, v, w in edges)
    return dist, negative_cycle

def spfa(n: int, edges: list[Edge], start: int) -> Result:
    graph: list[list[tuple[int, int]]] = [[] for _ in range(n)]
    for u, v, w in edges:
        graph[u].append((v, w))
    dist = [inf] * n
    cnt, queued = [0] * n, [False] * n
    dist[start] = 0
    pending = deque([start])
    queued[start] = True
    while pending:
        u = pending.popleft()
        queued[u] = False
        for v, w in graph[u]:
            if dist[u] + w >= dist[v]:
                continue
            dist[v] = dist[u] + w
            # 记录产生这次改进的路径长度，达到 n 即停止。
            cnt[v] = cnt[u] + 1
            if cnt[v] >= n:
                return dist, True
            if not queued[v]:
                pending.append(v)
                queued[v] = True
    return dist, False

if __name__ == "__main__":
    edges = [(1, 3, 2), (2, 1, -4), (0, 1, 5), (0, 2, 3)]
    assert bellman_ford(4, edges, 0) == ([0, -1, 3, 1], False)
    assert spfa(4, edges, 0) == ([0, -1, 3, 1], False)
    cycle = [(0, 1, 2), (1, 2, -4), (2, 1, 1)]
    assert bellman_ford(3, cycle, 0)[1] and spfa(3, cycle, 0)[1]`,
    ['cnt 记录本次改进路径的边数，同一顶点可多次得到更短的暂定距离。'],
    networkx('single_source_bellman_ford', '在含负边的图中求单源路径，并报告可达的负权环。')),
    scenarios: [
      graphScenario('包含返利的运输', '路径成本', '返利路段可建模为负边', '求允许一次优惠累计的运输网络中的最低费用。'),
      graphScenario('汇率套利检查', '负环检测', '用负对数表示兑换倍率后，乘积大于一的闭环权重和为负', '检查从指定币种能到达的循环兑换套利。'),
      graphScenario('差分约束传播', '约束求解', '可将上界写成有向边并通过松弛传播收紧', '检查一组事件时间差约束能否同时满足。')
    ],
    keyTakeaway: '整轮扫边给出明确的轮数上界，队列按距离变化传播，判环都只覆盖从起点能到达的部分。',
    pitfalls: ['从不可达点出发的负边不能触发松弛。', 'SPFA 的 cnt 应沿改进路径累加，任意一次成功松弛都直接给目标计数加一会误判。']
  }, buildNegativePathsFrames);

  registerGraph('floyd-warshall', {
    coreIdea: '按中转点 k 逐层扩展可用中间顶点，比较直达当前路径与经 k 的两段路径。',
    complexity: graphComplexity('O(V³)', 'O(V³)', 'O(V³)', 'O(V²)', '外层枚举中转点 k，距离矩阵支持计算后 O(1) 查询任一有序点对。'),
    inputSpec: { mode: 'custom-and-preset', fields: [{
      key: 'data', type: 'string', label: '距离矩阵或有向带权图', minLen: 1, maxLen: 4096,
      placeholder: '[[0,3,null],[null,0,2],[null,null,0]] 或 A B 3; B C 2',
      hint: '方阵最多 8×8，null 表示无边。图最多 12 顶点、25 边，支持 JSON 或以分号分隔的边列表。'
    }] },
    presets: [
      { id: 'positive', label: '正权矩阵与不可达点对',
        input: { data: JSON.stringify([[0, 3, 10, null], [null, 0, 2, null], [null, null, 0, 1], [null, null, null, 0]]) } },
      { id: 'negative', label: '负边但无负环',
        input: { data: JSON.stringify({ nodes: ['A', 'B', 'C', 'D'], edges: [[0, 1, 4], [1, 2, -3], [0, 2, 6], [2, 3, 2]] }) } },
      { id: 'negative-cycle', label: '负环影响部分点对',
        input: { data: JSON.stringify([[0, 1, null, null], [null, 0, -3, null], [null, 1, 0, 2], [null, null, null, 0]]) } }
    ],
    cpp: graphTemplate('C++', ['<limits>', '<vector>'], `#include <cassert>
#include <limits>
#include <vector>

using Matrix = std::vector<std::vector<long long>>;
constexpr long long INF = std::numeric_limits<long long>::max() / 4;

Matrix floyd_warshall(Matrix dist) {
    const int n = static_cast<int>(dist.size());
    for (int i = 0; i < n; ++i)
        if (dist[i][i] > 0) dist[i][i] = 0;

    // k 必须最外层，依序扩大允许使用的中转点集合。
    for (int k = 0; k < n; ++k)
        for (int i = 0; i < n; ++i)
            for (int j = 0; j < n; ++j) {
                if (dist[i][k] == INF || dist[k][j] == INF) continue;
                const long long candidate = dist[i][k] + dist[k][j];
                if (candidate < dist[i][j]) dist[i][j] = candidate;
            }

    Matrix result = dist;
    for (int k = 0; k < n; ++k) {
        if (dist[k][k] >= 0) continue;
        for (int i = 0; i < n; ++i)
            for (int j = 0; j < n; ++j)
                if (dist[i][k] != INF && dist[k][j] != INF) result[i][j] = -INF;
    }
    return result;
}

int main() {
    const Matrix paths = floyd_warshall({{0, 4, 6}, {INF, 0, -3}, {INF, INF, 0}});
    assert(paths[0][2] == 1 && paths[2][0] == INF);
    const Matrix cycle = floyd_warshall({{0, -3}, {1, 0}});
    assert(cycle[0][0] == -INF && cycle[0][1] == -INF);
    return 0;
}`, ['用 ∞ 标记无边并在加法前排除它。', '使用有限整数标记时，先确保路径权值运算在整数范围之内。']),
    python: graphTemplate('Python', ['math.inf'], `from math import inf

def floyd_warshall(weights: list[list[float]]) -> list[list[float]]:
    dist = [row.copy() for row in weights]
    n = len(dist)
    for i in range(n):
        dist[i][i] = min(dist[i][i], 0)
    for k in range(n):
        for i in range(n):
            for j in range(n):
                if dist[i][k] != inf and dist[k][j] != inf:
                    dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])

    # 只标记能经负环继续到达终点的点对。
    result = [row.copy() for row in dist]
    for k in range(n):
        if dist[k][k] < 0:
            for i in range(n):
                for j in range(n):
                    if dist[i][k] != inf and dist[k][j] != inf:
                        result[i][j] = -inf
    return result

if __name__ == "__main__":
    assert floyd_warshall([[0, 4, 6], [inf, 0, -3], [inf, inf, 0]])[0] == [0, 4, 1]
    assert floyd_warshall([[0, -3], [1, 0]]) == [[-inf, -inf], [-inf, -inf]]`,
    ['输入用 inf 表示无边，零权边保留数值 0。'],
    networkx('floyd_warshall', '生成稠密小图的全点对距离表。')),
    scenarios: [
      graphScenario('小规模全点对查询', '路径预计算', '一次计算后可直接查询任意起终点', '生成站点不多的线网换乘时间表。'),
      graphScenario('汇总跨点转发成本', '有向网络', '矩阵保留不同方向的路径成本', '对比仓库之间顺向与反向转运的费用。'),
      graphScenario('判断受负环影响的路线', '负环检测', '起点能进入负环且负环能通向终点时，路线成本可反复降低', '标记在含返利环路的物流模型中没有有限最短距离的起终点对。')
    ],
    keyTakeaway: '把 k 放在外循环才能逐步引入中转点，负对角线表示存在能降低路径成本的闭环。',
    pitfalls: ['零权边和不可达位置是两种不同输入。', '只要起点到不了负环，或负环到不了终点，这对点的距离就不受该负环影响。']
  }, buildFloydFrames, createFloydStage);

  registerGraph('minimum-spanning-tree', {
    graphLabel: '最小生成森林与候选边',
    coreIdea: 'Prim 从已有树的边界选最轻边并加入新顶点，Kruskal 按全局边权排序并用并查集避免成环。',
    complexity: graphComplexity('O(V + E)', 'Prim 堆 / Kruskal 排序 O(V + E log(E + 1))',
      'O(V + E log(E + 1))', 'O(V + E)',
      '堆版 Prim 保存跨边界的候选边，Kruskal 的主要代价是边排序，简单连通图上均可写为 O(E log V)。'),
    inputSpec: { mode: 'custom-and-preset', fields: [graphField('无向带权边列表', false, true, true)] },
    presets: withModes(['prim', 'kruskal'], [
      graphPreset('connected', '连通图与不同权重', ['A', 'B', 'C', 'D'], [[0, 1, 1], [0, 2, 4], [1, 2, 2], [1, 3, 5], [2, 3, 3]]),
      graphPreset('forest', '两个分量与一个孤点', ['A', 'B', 'C', 'D', 'E'], [[0, 1, 1], [2, 3, -1]]),
      graphPreset('ties', '等权边与多棵最优树', ['A', 'B', 'C', 'D'], [[0, 1, 2], [1, 2, 2], [2, 3, 2], [3, 0, 2], [0, 2, 2]])
    ]),
    cpp: graphTemplate('C++', ['<algorithm>', '<functional>', '<numeric>', '<queue>', '<utility>', '<vector>'], `#include <algorithm>
#include <cassert>
#include <functional>
#include <numeric>
#include <queue>
#include <utility>
#include <vector>

struct Edge { int u, v, w; };
using Result = std::pair<long long, int>;  // 总权重、分量数

Result prim(int n, const std::vector<Edge>& edges) {
    std::vector<std::vector<std::pair<int, int>>> graph(n);
    for (const auto& [u, v, w] : edges) {
        graph[u].emplace_back(v, w);
        graph[v].emplace_back(u, w);
    }
    std::vector<bool> seen(n, false);
    using Entry = std::pair<int, int>;  // (边权, 新顶点)
    std::priority_queue<Entry, std::vector<Entry>, std::greater<Entry>> pending;
    long long total = 0;
    int components = 0;
    auto add = [&](int u) {
        seen[u] = true;
        for (const auto& [v, w] : graph[u])
            if (!seen[v]) pending.emplace(w, v);
    };
    for (int start = 0; start < n; ++start) {
        if (seen[start]) continue;
        ++components;
        add(start);
        while (!pending.empty()) {
            const auto [w, v] = pending.top();
            pending.pop();
            if (seen[v]) continue;
            total += w;
            add(v);
        }
    }
    return {total, components};
}

int find_root(std::vector<int>& parent, int v) {
    while (v != parent[v]) {
        parent[v] = parent[parent[v]];
        v = parent[v];
    }
    return v;
}

Result kruskal(int n, std::vector<Edge> edges) {
    std::stable_sort(edges.begin(), edges.end(), [](const Edge& a, const Edge& b) {
        return a.w < b.w;
    });
    std::vector<int> parent(n), size(n, 1);
    std::iota(parent.begin(), parent.end(), 0);
    long long total = 0;
    int components = n;
    for (const auto& [u, v, w] : edges) {
        int a = find_root(parent, u), b = find_root(parent, v);
        if (a == b) continue;  // 同一集合表示已有路径连通两端。
        if (size[a] < size[b]) std::swap(a, b);
        parent[b] = a;
        size[a] += size[b];
        total += w;
        --components;
    }
    return {total, components};
}

int main() {
    const std::vector<Edge> connected{{0, 1, 1}, {1, 2, 2}, {0, 2, 4}};
    const std::vector<Edge> forest{{0, 1, 1}, {2, 3, -1}};
    assert((prim(3, connected) == Result{3, 1}));
    assert((kruskal(3, connected) == Result{3, 1}));
    assert((prim(5, forest) == Result{0, 3} && kruskal(5, forest) == Result{0, 3}));
    return 0;
}`, ['无向边在邻接表中存入两个方向，Kruskal 的边表每条边只存一次。']),
    python: graphTemplate('Python', ['heapq'], `from heapq import heappop, heappush

Edge = tuple[int, int, int]
Result = tuple[int, int]

def prim(n: int, edges: list[Edge]) -> Result:
    graph: list[list[tuple[int, int]]] = [[] for _ in range(n)]
    for u, v, w in edges:
        graph[u].append((v, w))
        graph[v].append((u, w))
    seen = [False] * n
    pending: list[tuple[int, int]] = []
    total = components = 0

    def add(u: int) -> None:
        seen[u] = True
        for v, w in graph[u]:
            if not seen[v]:
                heappush(pending, (w, v))

    for start in range(n):
        if seen[start]:
            continue
        components += 1
        add(start)
        while pending:
            w, v = heappop(pending)
            if not seen[v]:
                total += w
                add(v)
    return total, components

def kruskal(n: int, edges: list[Edge]) -> Result:
    parent, size = list(range(n)), [1] * n

    def find(v: int) -> int:
        while parent[v] != v:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v

    total, components = 0, n
    for u, v, w in sorted(edges, key=lambda edge: edge[2]):
        a, b = find(u), find(v)
        if a == b:
            continue
        if size[a] < size[b]:
            a, b = b, a
        # 将较小的集合并入较大的集合。
        parent[b] = a
        size[a] += size[b]
        total += w
        components -= 1
    return total, components

if __name__ == "__main__":
    connected = [(0, 1, 1), (1, 2, 2), (0, 2, 4)]
    forest = [(0, 1, 1), (2, 3, -1)]
    assert prim(3, connected) == (3, 1)
    assert kruskal(3, connected) == (3, 1)
    assert prim(5, forest) == kruskal(5, forest) == (0, 3)`,
    ['图不连通时，可以同时返回森林的总权重与连通分量数。'],
    networkx('minimum_spanning_tree', '可指定 prim 或 kruskal，并在非连通图上返回最小生成森林。')),
    scenarios: [
      graphScenario('最小成本布线', '网络设计', '只需保持所有节点连通，边权表示布线成本', '从候选链路里选择连接各机房的光纤线路。'),
      graphScenario('无回路骨架提取', '图分析', '生成树去除闭环后仍保持原分量的连通性', '为一组相似记录提取低权连接骨架。'),
      graphScenario('多个独立片区规划', '连通分量', '各连通分量可以独立优化连接成本', '在没有跨岛候选线路时分别规划各岛内部网络。')
    ],
    keyTakeaway: 'Prim 从已加入顶点向外扩展，Kruskal 合并不同集合，二者选边的共同约束是保持连通并避免环。',
    pitfalls: ['图不连通时只能得到最小生成森林，边数为 V 减去分量数。', '等权边的处理顺序可产生不同的树，最小总权重一致。']
  }, buildMstFrames);
})(window);

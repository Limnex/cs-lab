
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
})(window);

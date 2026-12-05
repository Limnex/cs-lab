(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  function makeStepBar(logEl, text, complexity, tone) {
    if (!logEl) return;
    logEl.className = 'viz-step-log' + (tone ? ' ' + tone : '');
    var compHtml = complexity ? '<span class="comp-badge comp-ok">' + CSLab.escapeHtml(complexity) + '</span>' : '';
    logEl.innerHTML = '<span>' + CSLab.escapeHtml(text) + '</span>' + compHtml;
  }

  // ==================== 12. 哈希表 (拉链法) ====================
  CSLab.registerVisualizer('hash-table', function (host, helpers) {
    var BUCKETS = 7;
    var buckets = [];
    var activeBucket = -1;
    var activeKey = '';
    var calcFormula = '哈希公式：将键的每个字符 ASCII 码累加后对桶数 7 取模 → index = sum(ASCII) % 7';
    var logState = { text: '', comp: '', tone: '' };

    function hashInfo(key) {
      var parts = [];
      var sum = 0;
      for (var i = 0; i < key.length; i++) {
        var code = key.charCodeAt(i);
        sum += code;
        parts.push(key[i] + '(' + code + ')');
      }
      var idx = sum % BUCKETS;
      return {
        idx: idx,
        sum: sum,
        formula: 'hash("' + key + '") = ' + parts.join(' + ') + ' = ' + sum + ' → ' + sum + ' % ' + BUCKETS + ' = 桶 [' + idx + ']'
      };
    }

    function putSync(key, val) {
      var info = hashInfo(key);
      var chain = buckets[info.idx];
      for (var i = 0; i < chain.length; i++) {
        if (chain[i].key === key) {
          chain[i].val = val;
          return info;
        }
      }
      chain.push({ key: key, val: val });
      return info;
    }

    function initDefault() {
      buckets = [];
      for (var i = 0; i < BUCKETS; i++) buckets.push([]);
      putSync('cat', 100);
      putSync('dog', 85);
      putSync('tea', 92);
      activeBucket = -1;
      activeKey = '';
      calcFormula = '哈希公式：将键的每个字符 ASCII 码累加后对桶数 7 取模 → index = sum(ASCII) % 7';
    }
    initDefault();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="htKey" class="input-sm" type="text" value="ab" maxlength="10" style="width:90px;" placeholder="Key" />' +
          '<input id="htVal" class="input-sm" type="number" value="66" style="width:70px;" placeholder="Val" />' +
          '<button id="htPutBtn" class="btn btn-primary btn-sm" type="button">写入 put</button>' +
          '<button id="htGetBtn" class="btn btn-sm" type="button">查找 get</button>' +
          '<button id="htDelBtn" class="btn btn-danger btn-sm" type="button">删除 delete</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="htCollideBtn" class="btn btn-accent btn-sm" type="button">一键制造哈希冲突</button>' +
          '<button id="htResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="htStage"></div>' +
      '<div class="viz-step-log" id="htLog"></div>'
    );

    var stage = host.querySelector('#htStage');
    var logEl = host.querySelector('#htLog');
    var keyIn = host.querySelector('#htKey');
    var valIn = host.querySelector('#htVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function totalSize() {
      return buckets.reduce(function (acc, c) { return acc + c.length; }, 0);
    }

    function render() {
      var sz = totalSize();
      var lf = (sz / BUCKETS).toFixed(2);
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">桶数量: <strong>' + BUCKETS + '</strong></span>' +
          '<span class="metric-chip">元素总数: <strong>' + sz + '</strong></span>' +
          '<span class="metric-chip">负载因子 (size / buckets): <strong>' + lf + '</strong>' + (parseFloat(lf) >= 0.75 ? ' (建议扩容!)' : '') + '</span>' +
        '</div>'
      );

      var rows = buckets.map(function (chain, idx) {
        var rowCls = 'hash-row' + (idx === activeBucket ? ' active' : '');
        var entries = chain.length
          ? chain.map(function (kv) {
              var eCls = 'hash-entry' + (idx === activeBucket && kv.key === activeKey ? ' active' : '');
              return '<span class="' + eCls + '">' + CSLab.escapeHtml(kv.key) + ' : ' + CSLab.escapeHtml(kv.val) + '</span>';
            }).join('<span class="ll-arrow">→</span>')
          : '<span style="color:var(--text-muted);font-size:12px;">NULL (空桶)</span>';
        return (
          '<div class="' + rowCls + '">' +
            '<div class="hash-bucket-idx">桶 [' + idx + ']</div>' +
            '<div class="hash-chain">' + entries + '</div>' +
          '</div>'
        );
      }).join('');

      stage.innerHTML = metrics + '<div class="hash-calc-bar">' + CSLab.escapeHtml(calcFormula) + '</div><div class="hash-buckets">' + rows + '</div>';
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          buckets: buckets,
          activeBucket: activeBucket,
          activeKey: activeKey,
          calcFormula: calcFormula,
          logState: logState
        };
      },
      restore: function (s) {
        buckets = s.buckets;
        activeBucket = s.activeBucket;
        activeKey = s.activeKey;
        calcFormula = s.calcFormula;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#htPutBtn').addEventListener('click', function () {
      var key = keyIn.value.trim();
      var val = parseInt(valIn.value, 10);
      if (!key) { setLog('请输入非空 Key！', '校验', 'danger'); return; }
      if (isNaN(val)) val = 0;

      runner.recordInstant(function () {
        var info = hashInfo(key);
        calcFormula = info.formula;
        var chain = buckets[info.idx];
        var updated = false;
        for (var i = 0; i < chain.length; i++) {
          if (chain[i].key === key) {
            chain[i].val = val;
            updated = true;
            break;
          }
        }
        var collided = !updated && chain.length > 0;
        if (!updated) chain.push({ key: key, val: val });

        activeBucket = info.idx;
        activeKey = key;
        if (updated) {
          setLog('桶 [' + info.idx + '] 中已存在 "' + key + '"，原地覆盖更新值为 ' + val + '。', '更新 O(1)', 'success');
        } else if (collided) {
          setLog('桶 [' + info.idx + '] 已有元素，发生【哈希冲突】！通过拉链法追加到该桶链表尾部。', '冲突处理', 'warn');
        } else {
          setLog('经哈希计算直接落入空桶 [' + info.idx + ']，写入 (' + key + ': ' + val + ')。', '插入 O(1)', 'success');
        }
        render();
      });
    });

    host.querySelector('#htGetBtn').addEventListener('click', function () {
      var key = keyIn.value.trim();
      if (!key) return;
      runner.run(async function (tok) {
        var info = hashInfo(key);
        calcFormula = info.formula;
        activeBucket = info.idx;
        activeKey = '';
        setLog('O(1) 计算落点在桶 [' + info.idx + ']，正在顺着该桶链表比对 Key...', '计算定位');
        render();
        if (!(await runner.sleep(400, tok))) return;

        var chain = buckets[info.idx];
        for (var i = 0; i < chain.length; i++) {
          activeKey = chain[i].key;
          if (chain[i].key === key) {
            setLog('在桶 [' + info.idx + '] 链表第 ' + (i + 1) + ' 项命中 "' + key + '"，值为 ' + chain[i].val + '！', '查找命中', 'success');
            render();
            return;
          }
          setLog('比对链表第 ' + (i + 1) + ' 项 "' + chain[i].key + '" ≠ "' + key + '"，继续沿链查找...', '链上查找');
          render();
          if (!(await runner.sleep(320, tok))) return;
        }
        activeKey = '';
        setLog('桶 [' + info.idx + '] 中未找到 "' + key + '"！', '未找到', 'warn');
        render();
      });
    });

    host.querySelector('#htDelBtn').addEventListener('click', function () {
      var key = keyIn.value.trim();
      if (!key) return;
      runner.recordInstant(function () {
        var info = hashInfo(key);
        calcFormula = info.formula;
        activeBucket = info.idx;
        activeKey = '';
        var chain = buckets[info.idx];
        var idx = chain.findIndex(function (kv) { return kv.key === key; });
        if (idx < 0) {
          setLog('桶 [' + info.idx + '] 中不存在 "' + key + '"，无法删除。', '未找到', 'warn');
        } else {
          chain.splice(idx, 1);
          setLog('已从桶 [' + info.idx + '] 的链表中摘除 "' + key + '"。', '删除 O(1)', 'success');
        }
        render();
      });
    });

    host.querySelector('#htCollideBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        var pairs = [['ab', 11], ['ba', 22], ['ai', 33]];
        for (var i = 0; i < pairs.length; i++) {
          var info = putSync(pairs[i][0], pairs[i][1]);
          calcFormula = info.formula;
          activeBucket = info.idx;
          activeKey = pairs[i][0];
          setLog('插入 "' + pairs[i][0] + '" → 哈希值均落入桶 [' + info.idx + ']' + (i > 0 ? '，冲突拉链延长！' : ''), '冲突演示 ' + (i + 1) + '/3', i > 0 ? 'warn' : '');
          render();
          if (i < pairs.length - 1) {
            if (!(await runner.sleep(480, tok))) return;
          }
        }
      });
    });

    host.querySelector('#htResetBtn').addEventListener('click', function () {
      runner.start();
      initDefault();
      setLog('已重置哈希表（7 个桶）。', '就绪');
      render();
    });

    setLog('点击【一键制造哈希冲突】，直观观察多个不同 Key 撞进同一个桶时如何用拉链法串联保存！', 'Hash Table');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 13. 图 (Graph) ====================
  CSLab.registerVisualizer('graph', function (host, helpers) {
    var directed = false;
    var vertices = [];
    var edges = []; // [{ u, v }]
    var repView = 'list'; // 'list' | 'matrix'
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
})(window);

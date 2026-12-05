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

  // ==================== 10. 最小堆 / 优先队列 ====================
  CSLab.registerVisualizer('min-heap', function (host, helpers) {
    var heap = [8, 15, 21, 30, 27, 42, 35];
    var activeIdxs = {}; // idx -> 'active'|'found'|'warn'|'danger'
    var hoverIdx = -1;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="hpVal" class="input-sm" type="number" value="10" style="width:74px;" />' +
          '<button id="hpPushBtn" class="btn btn-primary btn-sm" type="button">插入并上浮 push</button>' +
          '<button id="hpPopBtn" class="btn btn-danger btn-sm" type="button">弹出堆顶并下沉 pop</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="hpRandBtn" class="btn btn-sm" type="button">随机建堆</button>' +
          '<button id="hpResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="hpStage"></div>' +
      '<div class="viz-step-log" id="hpLog"></div>'
    );

    var stage = host.querySelector('#hpStage');
    var logEl = host.querySelector('#hpLog');
    var valIn = host.querySelector('#hpVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function getRelationText() {
      if (hoverIdx < 0 || hoverIdx >= heap.length) {
        return '提示：鼠标悬停下方数组格子或上方树节点，实时查看 parent / left / right 下标映射联动！';
      }
      var p = hoverIdx === 0 ? '无(我是堆顶)' : Math.floor((hoverIdx - 1) / 2) + ' (值 ' + heap[Math.floor((hoverIdx - 1) / 2)] + ')';
      var lIdx = 2 * hoverIdx + 1;
      var rIdx = 2 * hoverIdx + 2;
      var l = lIdx < heap.length ? lIdx + ' (值 ' + heap[lIdx] + ')' : '无';
      var r = rIdx < heap.length ? rIdx + ' (值 ' + heap[rIdx] + ')' : '无';
      return '选中下标 [' + hoverIdx + '] (值 ' + heap[hoverIdx] + ') → 父节点 parent=(i-1)//2=' + p + ' | 左子 2i+1=' + l + ' | 右子 2i+2=' + r;
    }

    function render() {
      var n = heap.length;
      var depthCount = n ? Math.floor(Math.log2(n)) + 1 : 1;
      var width = Math.max(460, Math.pow(2, Math.max(2, depthCount - 1)) * 74);
      var height = Math.max(190, depthCount * 62 + 24);

      var coords = [];
      for (var i = 0; i < n; i++) {
        var lvl = Math.floor(Math.log2(i + 1));
        var posInLvl = i - (Math.pow(2, lvl) - 1);
        var slotsInLvl = Math.pow(2, lvl);
        var x = (posInLvl + 0.5) * (width / slotsInLvl);
        var y = 34 + lvl * 58;
        coords.push({ x: x, y: y });
      }

      var edgesSvg = '';
      for (var e = 1; e < n; e++) {
        var p = Math.floor((e - 1) / 2);
        edgesSvg += '<line class="svg-edge" x1="' + coords[p].x.toFixed(1) + '" y1="' + coords[p].y.toFixed(1) + '" x2="' + coords[e].x.toFixed(1) + '" y2="' + coords[e].y.toFixed(1) + '" />';
      }

      var nodesSvg = coords.map(function (c, idx) {
        var st = activeIdxs[idx] || (hoverIdx === idx ? 'selected' : '');
        var cls = 'svg-node' + (st ? ' ' + st : '');
        return (
          '<g class="' + cls + '" data-hp-idx="' + idx + '" style="cursor:pointer;">' +
            '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="20" />' +
            '<text class="node-label" x="' + c.x.toFixed(1) + '" y="' + c.y.toFixed(1) + '">' + heap[idx] + '</text>' +
            '<text class="node-sub" x="' + c.x.toFixed(1) + '" y="' + (c.y + 29).toFixed(1) + '">[' + idx + ']</text>' +
          '</g>'
        );
      }).join('');

      var arrCells = heap.map(function (v, idx) {
        var st = activeIdxs[idx] || (hoverIdx === idx ? 'active' : '');
        return (
          '<div class="mem-cell ' + st + '" data-hp-idx="' + idx + '" style="cursor:pointer;">' +
            '<div class="mem-idx">[' + idx + ']</div>' +
            '<div class="mem-val">' + v + '</div>' +
            '<div class="mem-addr">' + (idx === 0 ? '<span class="mem-ptr-tag">MIN</span>' : 'L:' + (2 * idx + 1)) + '</div>' +
          '</div>'
        );
      }).join('');

      stage.innerHTML = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">堆大小: <strong>' + n + '</strong></span>' +
          '<span class="metric-chip">堆顶最小值 [0]: <strong>' + (n ? heap[0] : '空') + '</strong></span>' +
          '<span class="metric-chip">物理存储: <strong>紧凑一维数组（无需指针！）</strong></span>' +
        '</div>' +
        '<div class="svg-wrap"><svg class="svg-stage" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">' +
          (n ? edgesSvg + nodesSvg : '<text x="230" y="95" text-anchor="middle" fill="var(--text-muted)">空堆</text>') +
        '</svg></div>' +
        '<div class="hash-calc-bar" id="hpRelBar" style="margin-top:10px;">' + CSLab.escapeHtml(getRelationText()) + '</div>' +
        '<div class="viz-subpanel-title"><span>底层一维数组视图（与上方完全二叉树双向联动）</span></div>' +
        '<div class="mem-grid">' + (arrCells || '<span style="color:var(--text-muted);">数组为空</span>') + '</div>'
      );

      stage.querySelectorAll('[data-hp-idx]').forEach(function (el) {
        el.addEventListener('mouseenter', function () {
          hoverIdx = parseInt(el.getAttribute('data-hp-idx'), 10);
          var bar = stage.querySelector('#hpRelBar');
          if (bar) bar.textContent = getRelationText();
          stage.querySelectorAll('[data-hp-idx]').forEach(function (item) {
            var k = parseInt(item.getAttribute('data-hp-idx'), 10);
            if (item.tagName.toLowerCase() === 'g') {
              item.classList.toggle('selected', k === hoverIdx);
            } else {
              item.classList.toggle('active', k === hoverIdx);
            }
          });
        });
      });
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          heap: heap,
          activeIdxs: activeIdxs,
          hoverIdx: hoverIdx,
          logState: logState
        };
      },
      restore: function (s) {
        heap = s.heap;
        activeIdxs = s.activeIdxs || {};
        hoverIdx = typeof s.hoverIdx === 'number' ? s.hoverIdx : -1;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#hpPushBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(1, 50);
      if (heap.length >= 15) {
        setLog('演示堆上限 15 个节点（4 层完全二叉树），请先弹出部分元素。', '上限', 'warn');
        return;
      }
      runner.run(async function (tok) {
        activeIdxs = {};
        hoverIdx = -1;
        heap.push(val);
        var i = heap.length - 1;
        activeIdxs[i] = 'found';
        setLog('将新元素 ' + val + ' 先放在数组末尾下标 [' + i + ']，准备上浮 (Sift-Up)...', '步骤 1');
        render();
        if (!(await runner.sleep(500, tok))) return;

        while (i > 0) {
          var p = Math.floor((i - 1) / 2);
          activeIdxs = {};
          activeIdxs[i] = 'warn';
          activeIdxs[p] = 'active';
          if (heap[i] < heap[p]) {
            setLog('子节点 [' + i + ']=' + heap[i] + ' < 父节点 [' + p + ']=' + heap[p] + '，交换上浮！', 'Sift-Up', 'warn');
            render();
            if (!(await runner.sleep(520, tok))) return;
            var tmp = heap[i]; heap[i] = heap[p]; heap[p] = tmp;
            i = p;
          } else {
            setLog('子节点 [' + i + ']=' + heap[i] + ' >= 父节点 [' + p + ']=' + heap[p] + '，满足最小堆序，停止上浮！', '完成', 'success');
            break;
          }
        }
        activeIdxs = {};
        activeIdxs[i] = 'found';
        if (i === 0) setLog(val + ' 已上浮成为新的堆顶最小值！', 'O(log n)', 'success');
        render();
      });
    });

    host.querySelector('#hpPopBtn').addEventListener('click', function () {
      if (!heap.length) { setLog('堆为空！', '空堆', 'warn'); return; }
      runner.run(async function (tok) {
        hoverIdx = -1;
        var minVal = heap[0];
        activeIdxs = { 0: 'danger' };
        setLog('弹出堆顶最小值 ' + minVal + '...', '出堆');
        render();
        if (!(await runner.sleep(450, tok))) return;

        var last = heap.pop();
        if (!heap.length) {
          activeIdxs = {};
          setLog('已弹出最后一个元素 ' + minVal + '，堆现为空。', '完成', 'success');
          render();
          return;
        }
        heap[0] = last;
        activeIdxs = { 0: 'warn' };
        setLog('将原末尾元素 ' + last + ' 填补到 [0] 号堆顶，开始下沉 (Sift-Down)...', '填补堆顶');
        render();
        if (!(await runner.sleep(520, tok))) return;

        var i = 0;
        var n = heap.length;
        while (2 * i + 1 < n) {
          var child = 2 * i + 1;
          if (child + 1 < n && heap[child + 1] < heap[child]) child += 1;
          activeIdxs = {};
          activeIdxs[i] = 'warn';
          activeIdxs[child] = 'active';
          if (heap[i] > heap[child]) {
            setLog('父 [' + i + ']=' + heap[i] + ' > 较小子 [' + child + ']=' + heap[child] + '，交换下沉！', 'Sift-Down', 'warn');
            render();
            if (!(await runner.sleep(520, tok))) return;
            var tmp = heap[i]; heap[i] = heap[child]; heap[child] = tmp;
            i = child;
          } else {
            break;
          }
        }
        activeIdxs = {};
        activeIdxs[0] = 'found';
        setLog('弹出 ' + minVal + ' 完成，新堆顶最小值为 ' + heap[0] + '！', 'O(log n)', 'success');
        render();
      });
    });

    host.querySelector('#hpRandBtn').addEventListener('click', function () {
      runner.recordInstant(function () {
        activeIdxs = {}; hoverIdx = -1;
        var arr = [];
        for (var k = 0; k < 9; k++) arr.push(randInt(5, 90));
        for (var i = Math.floor(arr.length / 2) - 1; i >= 0; i--) {
          var cur = i;
          while (2 * cur + 1 < arr.length) {
            var c = 2 * cur + 1;
            if (c + 1 < arr.length && arr[c + 1] < arr[c]) c += 1;
            if (arr[cur] <= arr[c]) break;
            var tmp = arr[cur]; arr[cur] = arr[c]; arr[c] = tmp;
            cur = c;
          }
        }
        heap = arr;
        setLog('已通过 Floyd 自底向上 O(n) 建堆生成 9 个元素，堆顶最小值=' + heap[0] + '。', 'O(n) 建堆', 'success');
        render();
      });
    });

    host.querySelector('#hpResetBtn').addEventListener('click', function () {
      runner.start();
      heap = [8, 15, 21, 30, 27, 42, 35];
      activeIdxs = {}; hoverIdx = -1; valIn.value = '10';
      setLog('已重置最小堆。', '就绪');
      render();
    });

    setLog('试试插入一个很小的数（如 5）观察上浮，或悬停下方数组体验下标映射联动！', 'Min-Heap');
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

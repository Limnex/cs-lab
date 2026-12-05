(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  function toHex(num) {
    return '0x' + num.toString(16).toUpperCase().padStart(4, '0');
  }

  function makeStepBar(logEl, text, complexity, tone) {
    if (!logEl) return;
    logEl.className = 'viz-step-log' + (tone ? ' ' + tone : '');
    var compHtml = complexity ? '<span class="comp-badge comp-ok">' + CSLab.escapeHtml(complexity) + '</span>' : '';
    logEl.innerHTML = '<span>' + CSLab.escapeHtml(text) + '</span>' + compHtml;
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // ==================== 1. 动态数组 ====================
  CSLab.registerVisualizer('array', function (host, helpers) {
    var arr = [12, 27, 45, 63];
    var cap = 4;
    var baseAddr = 0x1000;
    var cellStates = {}; // idx -> 'active'|'moving'|'found'|'danger'
    var newBlock = null; // 扩容动画期间的临时新内存区
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="arrVal" class="input-sm" type="number" value="88" style="width:76px;" placeholder="数值" />' +
          '<input id="arrIdx" class="input-sm" type="number" value="1" min="0" style="width:66px;" placeholder="下标" />' +
          '<button id="arrPushBtn" class="btn btn-primary btn-sm" type="button">末尾追加 push</button>' +
          '<button id="arrInsBtn" class="btn btn-sm" type="button">指定下标插入</button>' +
          '<button id="arrDelBtn" class="btn btn-danger btn-sm" type="button">删除下标</button>' +
          '<button id="arrAccBtn" class="btn btn-accent btn-sm" type="button">下标访问 O(1)</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="arrRandBtn" class="btn btn-sm" type="button">随机数据</button>' +
          '<button id="arrResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="arrStage"></div>' +
      '<div class="viz-step-log" id="arrLog"></div>'
    );

    var stage = host.querySelector('#arrStage');
    var logEl = host.querySelector('#arrLog');
    var valInput = host.querySelector('#arrVal');
    var idxInput = host.querySelector('#arrIdx');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">size: <strong>' + arr.length + '</strong></span>' +
          '<span class="metric-chip">capacity: <strong>' + cap + '</strong></span>' +
          '<span class="metric-chip">基址 base: <strong>' + toHex(baseAddr) + '</strong></span>' +
          '<span class="metric-chip">元素大小: <strong>4 Bytes (int32)</strong></span>' +
        '</div>'
      );

      var cells = [];
      for (var i = 0; i < cap; i++) {
        var isEmpty = i >= arr.length;
        var st = cellStates[i] ? ' ' + cellStates[i] : '';
        cells.push(
          '<div class="mem-cell' + (isEmpty ? ' empty' : '') + st + '">' +
            '<div class="mem-idx">[' + i + ']</div>' +
            '<div class="mem-val">' + (isEmpty ? '空' : CSLab.escapeHtml(arr[i])) + '</div>' +
            '<div class="mem-addr">' + toHex(baseAddr + i * 4) + '</div>' +
          '</div>'
        );
      }

      var newBlockHtml = '';
      if (newBlock) {
        var nbCells = [];
        for (var j = 0; j < newBlock.cap; j++) {
          var v = j < newBlock.items.length ? newBlock.items[j] : null;
          var cls = v === null ? ' empty' : (newBlock.activeIdx === j ? ' active' : ' found');
          nbCells.push(
            '<div class="mem-cell' + cls + '">' +
              '<div class="mem-idx">[' + j + ']</div>' +
              '<div class="mem-val">' + (v === null ? '空' : CSLab.escapeHtml(v)) + '</div>' +
              '<div class="mem-addr">' + toHex(newBlock.baseAddr + j * 4) + '</div>' +
            '</div>'
          );
        }
        newBlockHtml = (
          '<div class="viz-subpanel-title"><span>📦 申请 2 倍新连续内存块（' + toHex(newBlock.baseAddr) + '，capacity = ' + newBlock.cap + '）并搬迁旧元素：</span></div>' +
          '<div class="mem-grid">' + nbCells.join('') + '</div>'
        );
      }

      stage.innerHTML = metrics + '<div class="mem-grid">' + cells.join('') + '</div>' + newBlockHtml;
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          arr: arr,
          cap: cap,
          baseAddr: baseAddr,
          cellStates: cellStates,
          newBlock: newBlock,
          logState: logState
        };
      },
      restore: function (s) {
        arr = s.arr;
        cap = s.cap;
        baseAddr = s.baseAddr;
        cellStates = s.cellStates || {};
        newBlock = s.newBlock || null;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    function clearHighlights() {
      cellStates = {};
      newBlock = null;
    }

    function sanitizeArr() {
      arr = arr.filter(function (v) { return v !== null && v !== undefined; });
    }

    async function growIfNeeded(tok) {
      if (arr.length < cap) return true;
      var newCap = Math.min(cap * 2, 16);
      if (cap >= 16) {
        setLog('演示上限为 16 槽位，请先删除元素或重置。', '上限提示', 'warn');
        return false;
      }
      var nextBase = baseAddr === 0x1000 ? 0x2000 : 0x1000;
      newBlock = { cap: newCap, baseAddr: nextBase, items: [], activeIdx: -1 };
      setLog('容量已满 (size == capacity == ' + cap + ')！向操作系统申请 2 倍连续内存 (' + newCap + ' 格) 并准备搬迁...', '扩容 O(n)', 'warn');
      render();
      if (!(await runner.sleep(550, tok))) return false;

      for (var i = 0; i < arr.length; i++) {
        cellStates = {};
        cellStates[i] = 'moving';
        newBlock.items[i] = arr[i];
        newBlock.activeIdx = i;
        setLog('搬迁元素 ' + arr[i] + '：从旧地址 ' + toHex(baseAddr + i * 4) + ' 复制到新地址 ' + toHex(nextBase + i * 4), '搬迁中 ' + (i + 1) + '/' + arr.length, 'warn');
        render();
        if (!(await runner.sleep(360, tok))) return false;
      }

      cap = newCap;
      baseAddr = nextBase;
      newBlock = null;
      cellStates = {};
      setLog('释放旧内存块完成，当前 capacity 扩容为 ' + cap + '。', '扩容完成', 'success');
      render();
      return await runner.sleep(320, tok);
    }

    host.querySelector('#arrPushBtn').addEventListener('click', function () {
      var val = parseInt(valInput.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.run(async function (tok) {
        sanitizeArr();
        clearHighlights();

        if (arr.length >= cap) {
          var ok = await growIfNeeded(tok);
          if (!ok || !runner.isAlive(tok)) return;
        }

        var targetIdx = arr.length;
        arr.push(val);
        cellStates[targetIdx] = 'found';
        setLog('在末尾下标 [' + targetIdx + ']（地址 ' + toHex(baseAddr + targetIdx * 4) + '）写入 ' + val + '。', '均摊 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#arrInsBtn').addEventListener('click', function () {
      sanitizeArr();
      var val = parseInt(valInput.value, 10);
      var idx = parseInt(idxInput.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      if (isNaN(idx) || idx < 0 || idx > arr.length) {
        setLog('插入下标必须在 0 ~ ' + arr.length + ' 之间！', '参数校验', 'danger');
        return;
      }
      runner.run(async function (tok) {
        clearHighlights();

        if (arr.length >= cap) {
          var ok = await growIfNeeded(tok);
          if (!ok || !runner.isAlive(tok)) return;
        }

        arr.push(null);
        for (var i = arr.length - 1; i > idx; i--) {
          arr[i] = arr[i - 1];
          arr[i - 1] = null;
          cellStates = {};
          cellStates[i] = 'moving';
          setLog('腾出空位：将下标 [' + (i - 1) + '] 的元素 ' + arr[i] + ' 右移到 [' + i + ']', '搬移元素 O(n)', 'warn');
          render();
          if (!(await runner.sleep(360, tok))) return;
        }
        arr[idx] = val;
        cellStates = {};
        cellStates[idx] = 'found';
        setLog('空位已就绪，在下标 [' + idx + '] 写入新值 ' + val + '。', '中间插入 O(n)', 'success');
        render();
      });
    });

    host.querySelector('#arrDelBtn').addEventListener('click', function () {
      sanitizeArr();
      var idx = parseInt(idxInput.value, 10);
      if (arr.length === 0) {
        setLog('数组为空，无法删除！', '提示', 'warn');
        return;
      }
      if (isNaN(idx) || idx < 0 || idx >= arr.length) {
        setLog('删除下标必须在 0 ~ ' + (arr.length - 1) + ' 之间！', '参数校验', 'danger');
        return;
      }
      runner.run(async function (tok) {
        clearHighlights();
        var victim = arr[idx];
        cellStates[idx] = 'danger';
        setLog('准备删除下标 [' + idx + '] 的元素 ' + victim + '...', '删除 O(n)', 'warn');
        render();
        if (!(await runner.sleep(420, tok))) return;

        for (var i = idx; i < arr.length - 1; i++) {
          arr[i] = arr[i + 1];
          cellStates = {};
          cellStates[i] = 'moving';
          setLog('填补空洞：将 [' + (i + 1) + '] 的元素 ' + arr[i] + ' 左移到 [' + i + ']', '左移搬迁', 'warn');
          render();
          if (!(await runner.sleep(360, tok))) return;
        }
        arr.pop();
        cellStates = {};
        setLog('已删除 ' + victim + '，注意 capacity (' + cap + ') 不会立刻缩容。', '完成', 'success');
        render();
      });
    });

    host.querySelector('#arrAccBtn').addEventListener('click', function () {
      sanitizeArr();
      var idx = parseInt(idxInput.value, 10);
      if (isNaN(idx) || idx < 0 || idx >= arr.length) {
        setLog('访问下标越界！有效范围 0 ~ ' + (arr.length - 1), '越界错误', 'danger');
        render();
        return;
      }
      runner.recordInstant(function () {
        clearHighlights();
        cellStates[idx] = 'found';
        var addr = baseAddr + idx * 4;
        setLog('直接寻址计算：' + toHex(baseAddr) + ' + ' + idx + ' × 4 = ' + toHex(addr) + '，一步读取到值 ' + arr[idx] + '！', '随机访问 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#arrRandBtn').addEventListener('click', function () {
      runner.recordInstant(function () {
        clearHighlights();
        cap = 8;
        var len = randInt(4, 6);
        arr = [];
        for (var i = 0; i < len; i++) arr.push(randInt(10, 95));
        setLog('已随机生成长度为 ' + len + ' 的动态数组（capacity = 8）。', '就绪');
        render();
      });
    });

    host.querySelector('#arrResetBtn').addEventListener('click', function () {
      runner.start();
      clearHighlights();
      arr = [12, 27, 45, 63];
      cap = 4;
      baseAddr = 0x1000;
      setLog('已重置为初始状态（size=4, capacity=4）。再追加 1 个元素就会触发 2 倍扩容！', '就绪');
      render();
    });

    setLog('提示：当前 size=4 且 capacity=4，点击【末尾追加 push】可直观观察 2 倍扩容与地址搬迁！', 'O(1) 均摊');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 2. 单向链表 ====================
  CSLab.registerVisualizer('singly-linked-list', function (host, helpers) {
    var addrCounter = 0x120;
    var nodes = [];
    var highlightIdx = -1;
    var highlightTone = 'active';
    var logState = { text: '', comp: '', tone: '' };

    function allocAddr() {
      addrCounter += randInt(2, 6) * 16 + 4;
      return toHex(addrCounter);
    }

    function initDefault() {
      addrCounter = 0x120;
      nodes = [
        { val: 10, addr: '0x0140' },
        { val: 25, addr: '0x03A4' },
        { val: 40, addr: '0x01F8' },
        { val: 58, addr: '0x04C0' }
      ];
      highlightIdx = -1;
    }
    initDefault();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="sllVal" class="input-sm" type="number" value="33" style="width:74px;" placeholder="数值" />' +
          '<input id="sllIdx" class="input-sm" type="number" value="2" min="0" style="width:64px;" placeholder="位置" />' +
          '<button id="sllHeadBtn" class="btn btn-primary btn-sm" type="button">头插 O(1)</button>' +
          '<button id="sllTailBtn" class="btn btn-sm" type="button">尾插</button>' +
          '<button id="sllInsBtn" class="btn btn-sm" type="button">按位置插入</button>' +
          '<button id="sllDelBtn" class="btn btn-danger btn-sm" type="button">按值删除</button>' +
          '<button id="sllFindBtn" class="btn btn-accent btn-sm" type="button">查找遍历</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<button id="sllResetBtn" class="btn btn-sm" type="button">重置</button>' +
      '</div>' +
      '<div class="viz-stage" id="sllStage"></div>' +
      '<div class="viz-step-log" id="sllLog"></div>'
    );

    var stage = host.querySelector('#sllStage');
    var logEl = host.querySelector('#sllLog');
    var valIn = host.querySelector('#sllVal');
    var idxIn = host.querySelector('#sllIdx');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var headAddr = nodes.length ? nodes[0].addr : 'NULL';
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">节点总数: <strong>' + nodes.length + '</strong></span>' +
          '<span class="metric-chip">HEAD 指针: <strong>' + headAddr + '</strong></span>' +
          '<span class="metric-chip">存储特征: <strong>离散堆内存 + next 指针串联</strong></span>' +
        '</div>'
      );

      var chain = '<div class="ll-chain">';
      chain += '<span class="mem-ptr-tag">HEAD</span><span class="ll-arrow">→</span>';
      nodes.forEach(function (n, idx) {
        var nextAddr = idx + 1 < nodes.length ? nodes[idx + 1].addr : 'NULL';
        var cls = highlightIdx === idx ? ' ' + highlightTone : '';
        chain += (
          '<div class="ll-node' + cls + '">' +
            '<div class="ll-node-top"><span>#' + idx + '</span><span>' + n.addr + '</span></div>' +
            '<div class="ll-node-body">' +
              '<div class="ll-part"><span class="ll-part-label">val</span><span class="ll-part-val">' + CSLab.escapeHtml(n.val) + '</span></div>' +
              '<div class="ll-part"><span class="ll-part-label">next</span><span class="ll-part-val" style="font-size:11px;color:var(--primary);">' + nextAddr + '</span></div>' +
            '</div>' +
          '</div>' +
          '<span class="ll-arrow">→</span>'
        );
      });
      chain += '<span class="ll-null">NULL</span></div>';
      stage.innerHTML = metrics + chain;
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          addrCounter: addrCounter,
          nodes: nodes,
          highlightIdx: highlightIdx,
          highlightTone: highlightTone,
          logState: logState
        };
      },
      restore: function (s) {
        addrCounter = s.addrCounter;
        nodes = s.nodes;
        highlightIdx = s.highlightIdx;
        highlightTone = s.highlightTone;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#sllHeadBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        var node = { val: val, addr: allocAddr() };
        nodes.unshift(node);
        highlightIdx = 0;
        highlightTone = 'found';
        setLog('申请新节点 (' + node.addr + ', val=' + val + ')，令 newNode.next 指向原 HEAD，再更新 HEAD 指向新节点。', '头插 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#sllTailBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.run(async function (tok) {
        for (var i = 0; i < nodes.length; i++) {
          highlightIdx = i;
          highlightTone = 'active';
          setLog('单向链表只有 HEAD，从节点 #' + i + ' (' + nodes[i].addr + ') 顺着 next 寻找表尾...', '寻尾 O(n)');
          render();
          if (!(await runner.sleep(280, tok))) return;
        }
        var node = { val: val, addr: allocAddr() };
        nodes.push(node);
        highlightIdx = nodes.length - 1;
        highlightTone = 'found';
        setLog('找到表尾，将尾节点的 next 指向新节点 (' + node.addr + ', val=' + val + ')。', '尾插 O(n)', 'success');
        render();
      });
    });

    host.querySelector('#sllInsBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      var idx = parseInt(idxIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      if (isNaN(idx) || idx < 0 || idx > nodes.length) {
        setLog('插入位置范围：0 ~ ' + nodes.length, '越界', 'danger');
        return;
      }
      runner.run(async function (tok) {
        for (var i = 0; i < idx; i++) {
          highlightIdx = i;
          highlightTone = 'active';
          setLog('寻找第 ' + idx + ' 位的前驱节点，当前经过 #' + i + ' (' + nodes[i].val + ')...', '寻位 O(n)');
          render();
          if (!(await runner.sleep(300, tok))) return;
        }
        var node = { val: val, addr: allocAddr() };
        nodes.splice(idx, 0, node);
        highlightIdx = idx;
        highlightTone = 'found';
        setLog('先让新节点 next 接住后续节点，再把前驱 next 改为 ' + node.addr + '（无需搬移其他节点内存！）。', '断链重接 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#sllDelBtn').addEventListener('click', function () {
      var target = parseInt(valIn.value, 10);
      if (isNaN(target) || !nodes.length) return;
      runner.run(async function (tok) {
        var foundAt = -1;
        for (var i = 0; i < nodes.length; i++) {
          highlightIdx = i;
          highlightTone = nodes[i].val === target ? 'danger' : 'active';
          setLog('遍历比对节点 #' + i + ' 的值 ' + nodes[i].val + ' 是否等于 ' + target + '...', '查找中');
          render();
          if (!(await runner.sleep(320, tok))) return;
          if (nodes[i].val === target) {
            foundAt = i;
            break;
          }
        }
        if (foundAt < 0) {
          highlightIdx = -1;
          setLog('遍历到 NULL，未找到值为 ' + target + ' 的节点。', '未找到', 'warn');
          render();
          return;
        }
        nodes.splice(foundAt, 1);
        highlightIdx = -1;
        setLog('令前驱节点跳过目标并直接连向 target.next，释放该节点内存。', '删除完成', 'success');
        render();
      });
    });

    host.querySelector('#sllFindBtn').addEventListener('click', function () {
      var target = parseInt(valIn.value, 10);
      if (isNaN(target)) return;
      runner.run(async function (tok) {
        for (var i = 0; i < nodes.length; i++) {
          highlightIdx = i;
          if (nodes[i].val === target) {
            highlightTone = 'found';
            setLog('在位置 #' + i + '（地址 ' + nodes[i].addr + '）命中目标值 ' + target + '！', '查找 O(n)', 'success');
            render();
            return;
          }
          highlightTone = 'active';
          setLog('经过 #' + i + ' (val=' + nodes[i].val + ') ≠ ' + target + '，继续沿 next 指针前进...', '遍历 O(n)');
          render();
          if (!(await runner.sleep(320, tok))) return;
        }
        highlightIdx = -1;
        setLog('走到 NULL 仍未找到 ' + target + '。', '未命中', 'warn');
        render();
      });
    });

    host.querySelector('#sllResetBtn').addEventListener('click', function () {
      runner.start();
      initDefault();
      setLog('已重置单向链表，观察各节点离散且不连续的内存地址。', '就绪');
      render();
    });

    setLog('观察：每个节点的物理地址（如 0x0140 → 0x03A4 → 0x01F8）并不连续，靠 next 指针连成一线。', '指针串联');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 3. 双向链表 ====================
  CSLab.registerVisualizer('doubly-linked-list', function (host, helpers) {
    var addrSeq = 0x200;
    var nodes = [];
    var activeIdx = -1;
    var activeTone = 'active';
    var logState = { text: '', comp: '', tone: '' };

    function nextAddr() {
      addrSeq += randInt(2, 5) * 16 + 8;
      return toHex(addrSeq);
    }

    function resetData() {
      addrSeq = 0x200;
      nodes = [
        { val: 15, addr: '0x0210' },
        { val: 30, addr: '0x0488' },
        { val: 45, addr: '0x02D4' }
      ];
      activeIdx = -1;
    }
    resetData();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="dllVal" class="input-sm" type="number" value="60" style="width:74px;" />' +
          '<button id="dllHeadBtn" class="btn btn-primary btn-sm" type="button">头插 O(1)</button>' +
          '<button id="dllTailBtn" class="btn btn-primary btn-sm" type="button">尾插 O(1)</button>' +
          '<button id="dllDelBtn" class="btn btn-danger btn-sm" type="button">按值删除</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="dllFwdBtn" class="btn btn-accent btn-sm" type="button">正向遍历 →</button>' +
          '<button id="dllBwdBtn" class="btn btn-accent btn-sm" type="button">← 反向遍历</button>' +
          '<button id="dllResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="dllStage"></div>' +
      '<div class="viz-step-log" id="dllLog"></div>'
    );

    var stage = host.querySelector('#dllStage');
    var logEl = host.querySelector('#dllLog');
    var valIn = host.querySelector('#dllVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var headAddr = nodes.length ? nodes[0].addr : 'NULL';
      var tailAddr = nodes.length ? nodes[nodes.length - 1].addr : 'NULL';
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">节点数: <strong>' + nodes.length + '</strong></span>' +
          '<span class="metric-chip">HEAD: <strong>' + headAddr + '</strong></span>' +
          '<span class="metric-chip">TAIL: <strong>' + tailAddr + '</strong></span>' +
        '</div>'
      );

      var html = '<div class="ll-chain"><span class="ll-null">NULL</span><span class="ll-arrow">⇄</span>';
      nodes.forEach(function (n, idx) {
        var prevAddr = idx > 0 ? nodes[idx - 1].addr : 'NULL';
        var nxtAddr = idx + 1 < nodes.length ? nodes[idx + 1].addr : 'NULL';
        var cls = activeIdx === idx ? ' ' + activeTone : '';
        var ptrBadges = '';
        if (idx === 0) ptrBadges += '<span class="mem-ptr-tag">HEAD</span>';
        if (idx === nodes.length - 1) ptrBadges += '<span class="mem-ptr-tag rear">TAIL</span>';

        html += (
          '<div class="ll-node' + cls + '">' +
            '<div class="ll-node-top"><span>' + n.addr + '</span><span>' + ptrBadges + '</span></div>' +
            '<div class="ll-node-body">' +
              '<div class="ll-part"><span class="ll-part-label">prev</span><span style="font-size:10px;color:var(--accent);">' + prevAddr + '</span></div>' +
              '<div class="ll-part"><span class="ll-part-label">val</span><span class="ll-part-val">' + CSLab.escapeHtml(n.val) + '</span></div>' +
              '<div class="ll-part"><span class="ll-part-label">next</span><span style="font-size:10px;color:var(--primary);">' + nxtAddr + '</span></div>' +
            '</div>' +
          '</div>' +
          '<span class="ll-arrow">⇄</span>'
        );
      });
      html += '<span class="ll-null">NULL</span></div>';
      stage.innerHTML = metrics + html;
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          addrSeq: addrSeq,
          nodes: nodes,
          activeIdx: activeIdx,
          activeTone: activeTone,
          logState: logState
        };
      },
      restore: function (s) {
        addrSeq = s.addrSeq;
        nodes = s.nodes;
        activeIdx = s.activeIdx;
        activeTone = s.activeTone;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#dllHeadBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        nodes.unshift({ val: val, addr: nextAddr() });
        activeIdx = 0;
        activeTone = 'found';
        setLog('头插 ' + val + '：新节点 next 连向旧 HEAD，旧 HEAD.prev 连回新节点，更新 HEAD。', 'O(1)', 'success');
        render();
      });
    });

    host.querySelector('#dllTailBtn').addEventListener('click', function () {
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        nodes.push({ val: val, addr: nextAddr() });
        activeIdx = nodes.length - 1;
        activeTone = 'found';
        setLog('因为有 TAIL 指针直达尾部，无需像单链表那样从头遍历，直接 O(1) 完成尾插！', '尾插 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#dllDelBtn').addEventListener('click', function () {
      var target = parseInt(valIn.value, 10);
      if (isNaN(target) || !nodes.length) return;
      runner.run(async function (tok) {
        var found = -1;
        for (var i = 0; i < nodes.length; i++) {
          activeIdx = i;
          activeTone = nodes[i].val === target ? 'danger' : 'active';
          setLog('比对节点 ' + nodes[i].addr + ' (val=' + nodes[i].val + ')...', '定位节点');
          render();
          if (!(await runner.sleep(280, tok))) return;
          if (nodes[i].val === target) { found = i; break; }
        }
        if (found < 0) {
          activeIdx = -1;
          setLog('未找到值为 ' + target + ' 的节点。', '未命中', 'warn');
          render();
          return;
        }
        nodes.splice(found, 1);
        activeIdx = -1;
        setLog('摘除节点时同时改写前驱的 next 与后继的 prev；若已知该节点指针可直接 O(1) 删除！', '删除完成', 'success');
        render();
      });
    });

    host.querySelector('#dllFwdBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        var path = [];
        for (var i = 0; i < nodes.length; i++) {
          activeIdx = i;
          activeTone = 'active';
          path.push(nodes[i].val);
          setLog('沿 next 正向遍历：' + path.join(' → '), '正向 O(n)');
          render();
          if (!(await runner.sleep(340, tok))) return;
        }
        activeIdx = -1;
        render();
      });
    });

    host.querySelector('#dllBwdBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        var path = [];
        for (var i = nodes.length - 1; i >= 0; i--) {
          activeIdx = i;
          activeTone = 'found';
          path.push(nodes[i].val);
          setLog('从 TAIL 出发沿 prev 反向穿梭：' + path.join(' → '), '反向 O(n)', 'success');
          render();
          if (!(await runner.sleep(340, tok))) return;
        }
        activeIdx = -1;
        render();
      });
    });

    host.querySelector('#dllResetBtn').addEventListener('click', function () {
      runner.start();
      resetData();
      setLog('已重置双向链表。', '就绪');
      render();
    });

    setLog('提示：双向链表同时维护 prev 和 next，尾插和反向遍历都能直奔 TAIL 出发。', '双向连接');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 4. 栈 ====================
  CSLab.registerVisualizer('stack', function (host, helpers) {
    var stack = [10, 25, 42];
    var highlightTop = false;
    var matchPresetInfo = '';
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="stkVal" class="input-sm" type="text" value="77" style="width:78px;" placeholder="入栈值" />' +
          '<button id="stkPushBtn" class="btn btn-primary btn-sm" type="button">入栈 push</button>' +
          '<button id="stkPopBtn" class="btn btn-danger btn-sm" type="button">出栈 pop</button>' +
          '<button id="stkPeekBtn" class="btn btn-sm" type="button">查看栈顶 peek</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="stkBracketBtn" class="btn btn-accent btn-sm" type="button">括号匹配演示 ({[]})</button>' +
          '<button id="stkResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="stkStage"></div>' +
      '<div class="viz-step-log" id="stkLog"></div>'
    );

    var stage = host.querySelector('#stkStage');
    var logEl = host.querySelector('#stkLog');
    var valIn = host.querySelector('#stkVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var topIdx = stack.length - 1;
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">size: <strong>' + stack.length + '</strong></span>' +
          '<span class="metric-chip">top 下标: <strong>' + topIdx + '</strong></span>' +
          '<span class="metric-chip">栈顶元素: <strong>' + (stack.length ? stack[topIdx] : '空') + '</strong></span>' +
        '</div>'
      );

      var wellItems = stack.map(function (v, idx) {
        var isTop = idx === topIdx;
        var cls = isTop ? (highlightTop ? ' highlight' : ' top') : '';
        return (
          '<div class="stack-item' + cls + '">' +
            '<span>' + CSLab.escapeHtml(v) + '</span>' +
            '<span style="font-size:11px;opacity:0.85;">' + (isTop ? '← TOP [' + idx + ']' : '[' + idx + ']') + '</span>' +
          '</div>'
        );
      }).join('');
      if (!stack.length) {
        wellItems = '<div style="margin:auto;color:var(--text-muted);font-size:12px;">空栈 (top = -1)</div>';
      }

      var cap = Math.max(6, stack.length);
      var arrCells = [];
      for (var i = 0; i < cap; i++) {
        var empty = i >= stack.length;
        var activeCls = i === topIdx ? ' active' : '';
        arrCells.push(
          '<div class="mem-cell' + (empty ? ' empty' : '') + activeCls + '">' +
            '<div class="mem-idx">[' + i + ']</div>' +
            '<div class="mem-val">' + (empty ? '空' : CSLab.escapeHtml(stack[i])) + '</div>' +
            '<div class="mem-addr">' + (i === topIdx ? '<span class="mem-ptr-tag">TOP</span>' : toHex(0x1000 + i * 4)) + '</div>' +
          '</div>'
        );
      }

      stage.innerHTML = (
        metrics +
        (matchPresetInfo ? '<div class="hash-calc-bar">' + matchPresetInfo + '</div>' : '') +
        '<div class="stack-layout">' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>逻辑视图：闭底栈筒 (LIFO)</span></div>' +
            '<div class="stack-well">' + wellItems + '</div>' +
          '</div>' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>底层存储：顺序数组尾部作为栈顶</span></div>' +
            '<div class="mem-grid">' + arrCells.join('') + '</div>' +
          '</div>' +
        '</div>'
      );
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          stack: stack,
          highlightTop: highlightTop,
          matchPresetInfo: matchPresetInfo,
          logState: logState
        };
      },
      restore: function (s) {
        stack = s.stack;
        highlightTop = s.highlightTop;
        matchPresetInfo = s.matchPresetInfo;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#stkPushBtn').addEventListener('click', function () {
      var v = valIn.value.trim() || String(randInt(10, 99));
      if (stack.length >= 8) {
        setLog('演示栈上限为 8 个元素，请先弹出部分元素。', '上限', 'warn');
        return;
      }
      runner.recordInstant(function () {
        matchPresetInfo = '';
        stack.push(v);
        highlightTop = true;
        setLog('push(' + v + ')：top 指针加 1，在数组尾部写入 ' + v + '。', '入栈 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#stkPopBtn').addEventListener('click', function () {
      if (!stack.length) {
        setLog('栈已空（Stack Underflow），无法继续出栈！', '空栈错误', 'danger');
        return;
      }
      runner.recordInstant(function () {
        matchPresetInfo = '';
        var v = stack.pop();
        highlightTop = false;
        setLog('pop()：弹出最后进入的栈顶元素 ' + v + '，top 指针减 1。', '出栈 O(1)', 'warn');
        render();
      });
    });

    host.querySelector('#stkPeekBtn').addEventListener('click', function () {
      if (!stack.length) {
        setLog('栈为空，无栈顶元素可查看。', '空栈', 'warn');
        return;
      }
      runner.recordInstant(function () {
        highlightTop = true;
        setLog('peek / top()：只看不取，当前栈顶元素为 ' + stack[stack.length - 1] + '。', 'O(1)', 'success');
        render();
      });
    });

    host.querySelector('#stkBracketBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        var expr = '({[]})';
        var pairs = { ')': '(', ']': '[', '}': '{' };
        stack = [];
        highlightTop = false;

        for (var i = 0; i < expr.length; i++) {
          var ch = expr[i];
          var prefix = expr.slice(0, i);
          var rest = expr.slice(i + 1);
          matchPresetInfo = '扫描字符串：' + CSLab.escapeHtml(prefix) + ' <strong style="color:var(--primary);font-size:15px;">[' + ch + ']</strong> ' + CSLab.escapeHtml(rest);

          if ('([{'.indexOf(ch) >= 0) {
            stack.push(ch);
            highlightTop = true;
            setLog('遇到左括号 "' + ch + '"，直接压入栈顶等待后续匹配。', '步 ' + (i + 1) + '/' + expr.length);
          } else {
            var top = stack[stack.length - 1];
            if (top === pairs[ch]) {
              stack.pop();
              highlightTop = false;
              setLog('遇到右括号 "' + ch + '"，恰好与栈顶 "' + top + '" 抵消弹出！', '匹配成功', 'success');
            } else {
              setLog('括号不匹配！', '失败', 'danger');
              render();
              return;
            }
          }
          render();
          if (!(await runner.sleep(520, tok))) return;
        }
        matchPresetInfo = '扫描结束：表达式 <strong>' + expr + '</strong> 全部配对完成，栈为空 → 有效！';
        setLog('括号匹配演示完成：最后栈刚好清空，说明所有嵌套结构合法关闭。', '全部匹配 ✓', 'success');
        render();
      });
    });

    host.querySelector('#stkResetBtn').addEventListener('click', function () {
      runner.start();
      stack = [10, 25, 42];
      highlightTop = false;
      matchPresetInfo = '';
      setLog('已重置栈，只允许在 TOP 端操作。', '就绪');
      render();
    });

    setLog('点击【括号匹配演示 ({[]})】可观看栈在编译器语法检查中的经典工作流程。', 'LIFO');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 5. 普通队列（展示假溢出） ====================
  CSLab.registerVisualizer('queue', function (host, helpers) {
    var CAP = 6;
    var buf = ['A', 'B', 'C', null, null, null];
    var front = 0;
    var rear = 3; // 指向下一个入队空位
    var nextLetterCode = 68; // 'D'
    var isFalseOverflow = false;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="qVal" class="input-sm" type="text" value="D" style="width:72px;" />' +
          '<button id="qEnqBtn" class="btn btn-primary btn-sm" type="button">入队 enqueue</button>' +
          '<button id="qDeqBtn" class="btn btn-danger btn-sm" type="button">出队 dequeue</button>' +
          '<button id="qPeekBtn" class="btn btn-sm" type="button">查看队头</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="qFalseOvBtn" class="btn btn-accent btn-sm" type="button">一键演示【假溢出】</button>' +
          '<button id="qResetBtn" class="btn btn-sm" type="button">重置</button>' +
          '<button id="qGotoCqBtn" class="btn btn-sm" type="button" style="display:none;border-color:var(--primary);color:var(--primary);">查看循环队列解法 →</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="qStage"></div>' +
      '<div class="viz-step-log" id="qLog"></div>'
    );

    var stage = host.querySelector('#qStage');
    var logEl = host.querySelector('#qLog');
    var valIn = host.querySelector('#qVal');
    var gotoBtn = host.querySelector('#qGotoCqBtn');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render(flag) {
      if (typeof flag === 'boolean') isFalseOverflow = flag;
      var size = rear - front;
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">当前元素数: <strong>' + size + '</strong> / 容量 ' + CAP + '</span>' +
          '<span class="metric-chip">front: <strong>' + front + '</strong></span>' +
          '<span class="metric-chip">rear: <strong>' + rear + '</strong></span>' +
          '<span class="metric-chip">前端浪费空位: <strong>' + front + ' 格</strong></span>' +
        '</div>'
      );

      var activeItems = [];
      for (var k = front; k < rear; k++) {
        var cls = 'queue-item';
        if (k === front) cls += ' front';
        else if (k === rear - 1) cls += ' rear';
        activeItems.push('<div class="' + cls + '">' + CSLab.escapeHtml(buf[k]) + '</div>');
      }
      var logicView = (
        '<div class="viz-subpanel-title"><span>逻辑队列通道（先进先出 FIFO）</span></div>' +
        '<div class="queue-track">' +
          '<span class="queue-end-tag">队头出队 ←</span>' +
          (activeItems.length ? activeItems.join('') : '<span style="color:var(--text-muted);font-size:12px;">队列为空</span>') +
          '<span class="queue-end-tag" style="margin-left:auto;">← 队尾入队</span>' +
        '</div>'
      );

      var arrCells = [];
      for (var i = 0; i < CAP; i++) {
        var val = buf[i];
        var wasted = i < front;
        var cellCls = 'mem-cell';
        if (val === null) cellCls += ' empty';
        if (isFalseOverflow && wasted) cellCls += ' danger';
        var tags = '';
        if (i === front) tags += '<span class="mem-ptr-tag">front</span>';
        if (i === rear) tags += '<span class="mem-ptr-tag rear">rear</span>';

        arrCells.push(
          '<div class="' + cellCls + '">' +
            '<div class="mem-idx">[' + i + ']</div>' +
            '<div class="mem-val">' + (val === null ? (wasted ? '废弃' : '空') : CSLab.escapeHtml(val)) + '</div>' +
            '<div class="mem-addr">' + (tags || (wasted ? '已出队闲置' : toHex(0x1000 + i * 4))) + '</div>' +
          '</div>'
        );
      }

      var rearEndNote = rear === CAP ? ' <span class="mem-ptr-tag rear">rear=' + CAP + ' 已到顶!</span>' : '';
      stage.innerHTML = (
        metrics +
        logicView +
        '<div class="viz-subpanel-title"><span>底层顺序数组（front / rear 只增不减导致前端空位无法复用）' + rearEndNote + '</span></div>' +
        '<div class="mem-grid">' + arrCells.join('') + '</div>'
      );
      if (gotoBtn) {
        gotoBtn.style.display = isFalseOverflow ? 'inline-flex' : 'none';
      }
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          buf: buf,
          front: front,
          rear: rear,
          nextLetterCode: nextLetterCode,
          isFalseOverflow: isFalseOverflow,
          logState: logState
        };
      },
      restore: function (s) {
        buf = s.buf;
        front = s.front;
        rear = s.rear;
        nextLetterCode = s.nextLetterCode;
        isFalseOverflow = Boolean(s.isFalseOverflow);
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    function nextValSuggestion() {
      var ch = String.fromCharCode(nextLetterCode);
      nextLetterCode = nextLetterCode >= 90 ? 65 : nextLetterCode + 1;
      valIn.value = ch;
    }

    host.querySelector('#qEnqBtn').addEventListener('click', function () {
      var val = valIn.value.trim() || 'X';
      runner.recordInstant(function () {
        if (rear >= CAP) {
          if (front > 0) {
            setLog('发生【假溢出】！数组前面明明还有 ' + front + ' 个空位，但 rear 已达数组右边界 ' + CAP + ' 无法继续入队！', '假溢出缺陷', 'danger');
            render(true);
          } else {
            setLog('队列已真满（容量 6 全部占用）。', '队满', 'warn');
            render(false);
          }
          return;
        }
        buf[rear] = val;
        rear += 1;
        nextValSuggestion();
        setLog('enqueue(' + val + ')：写入 buf[' + (rear - 1) + ']，rear 指针右移至 ' + rear + '。', '入队 O(1)', 'success');
        render(false);
      });
    });

    host.querySelector('#qDeqBtn').addEventListener('click', function () {
      if (front === rear) {
        setLog('队列为空，无法出队。', '空队', 'warn');
        render(false);
        return;
      }
      runner.recordInstant(function () {
        var v = buf[front];
        buf[front] = null;
        front += 1;
        setLog('dequeue()：队头元素 ' + v + ' 出队，front 右移至 ' + front + '（左侧空位已闲置）。', '出队 O(1)', 'warn');
        render(false);
      });
    });

    host.querySelector('#qPeekBtn').addEventListener('click', function () {
      runner.recordInstant(function () {
        if (front === rear) {
          setLog('队列为空。', '空队', 'warn');
        } else {
          setLog('当前队头元素为 ' + buf[front] + '（下标 front=' + front + '）。', 'O(1)', 'success');
        }
      });
    });

    host.querySelector('#qFalseOvBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        buf = ['A', 'B', 'C', 'D', 'E', null];
        front = 0; rear = 5; isFalseOverflow = false;
        setLog('先连续出队 3 个元素，腾出前端 3 个空位...', '步骤 1/3');
        render(false);
        if (!(await runner.sleep(480, tok))) return;

        for (var i = 0; i < 3; i++) {
          var v = buf[front];
          buf[front] = null;
          front += 1;
          setLog('出队 ' + v + '，front 移动至 ' + front + '（已腾出 ' + front + ' 个前端空位）', '出队中 ' + (i + 1) + '/3');
          render(false);
          if (!(await runner.sleep(360, tok))) return;
        }

        setLog('接着再入队 F，rear 走到数组尽头 ' + CAP + '...', '步骤 2/3', 'warn');
        buf[5] = 'F';
        rear = 6;
        render(false);
        if (!(await runner.sleep(480, tok))) return;

        setLog('此时再想入队 G → 发生【假溢出】！只存了 3 个元素却满了，前端 3 格全浪费。请点击“查看循环队列解法”！', '假溢出发生!', 'danger');
        render(true);
      });
    });

    host.querySelector('#qResetBtn').addEventListener('click', function () {
      runner.start();
      buf = ['A', 'B', 'C', null, null, null];
      front = 0; rear = 3; nextLetterCode = 68; valIn.value = 'D';
      setLog('已重置顺序队列。提示：连续出队后再入队到下标 6 即可看到“假溢出”。', '就绪');
      render(false);
    });

    gotoBtn.addEventListener('click', function () {
      helpers.navigateToTopic('circular-queue');
    });

    setLog('对比重点：普通顺序数组 front/rear 只往右走不回头，点击【一键演示假溢出】查看痛点！', 'FIFO');
    render(false);
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 6. 循环队列 ====================
  CSLab.registerVisualizer('circular-queue', function (host, helpers) {
    var CAP = 8;
    var buf = [10, 20, 30, 40, null, null, null, null];
    var front = 0;
    var rear = 4;
    var size = 4;
    var activeSlot = -1;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="cqVal" class="input-sm" type="number" value="50" style="width:74px;" />' +
          '<button id="cqEnqBtn" class="btn btn-primary btn-sm" type="button">入队 enqueue</button>' +
          '<button id="cqDeqBtn" class="btn btn-danger btn-sm" type="button">出队 dequeue</button>' +
          '<button id="cqPeekBtn" class="btn btn-sm" type="button">查看队头</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="cqWrapDemoBtn" class="btn btn-accent btn-sm" type="button">演示指针取模绕回</button>' +
          '<button id="cqResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="cqStage"></div>' +
      '<div class="viz-step-log" id="cqLog"></div>'
    );

    var stage = host.querySelector('#cqStage');
    var logEl = host.querySelector('#cqLog');
    var valIn = host.querySelector('#cqVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function render() {
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">size: <strong>' + size + ' / ' + CAP + '</strong></span>' +
          '<span class="metric-chip">front: <strong>' + front + '</strong></span>' +
          '<span class="metric-chip">rear: <strong>' + rear + '</strong></span>' +
          '<span class="metric-chip">绕回公式: <strong>(idx + 1) % ' + CAP + '</strong></span>' +
        '</div>'
      );

      var cx = 160, cy = 148, rRing = 96;
      var svgParts = [];
      svgParts.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + rRing + '" fill="none" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="5 4" />');
      svgParts.push('<text x="' + cx + '" y="' + (cy - 6) + '" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-family="var(--font-mono)">Ring Buffer</text>');
      svgParts.push('<text x="' + cx + '" y="' + (cy + 12) + '" text-anchor="middle" fill="var(--primary)" font-size="12" font-weight="700" font-family="var(--font-mono)">size = ' + size + '/' + CAP + '</text>');

      for (var i = 0; i < CAP; i++) {
        var angle = (-90 + i * (360 / CAP)) * Math.PI / 180;
        var sx = cx + rRing * Math.cos(angle);
        var sy = cy + rRing * Math.sin(angle);
        var hasVal = buf[i] !== null;
        var isFront = i === front;
        var isRear = i === rear;
        var isAct = i === activeSlot;

        var fill = hasVal ? 'var(--primary-soft)' : 'var(--bg-surface)';
        var stroke = isAct ? 'var(--good-text)' : (hasVal ? 'var(--primary)' : 'var(--border-strong)');
        var sw = isAct || isFront || isRear ? '2.8' : '1.8';

        svgParts.push('<circle cx="' + sx.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="24" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '" />');
        svgParts.push('<text x="' + sx.toFixed(1) + '" y="' + (sy - 4).toFixed(1) + '" text-anchor="middle" fill="var(--text-main)" font-size="13" font-weight="700" font-family="var(--font-mono)">' + (hasVal ? CSLab.escapeHtml(buf[i]) : '-') + '</text>');
        svgParts.push('<text x="' + sx.toFixed(1) + '" y="' + (sy + 12).toFixed(1) + '" text-anchor="middle" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">[' + i + ']</text>');

        if (isFront || isRear) {
          var lx = cx + (rRing + 38) * Math.cos(angle);
          var ly = cy + (rRing + 38) * Math.sin(angle);
          var labelTxt = isFront && isRear ? 'F & R' : (isFront ? 'FRONT' : 'REAR');
          var labelCol = isFront ? 'var(--good-text)' : 'var(--accent)';
          svgParts.push('<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" dominant-baseline="central" fill="' + labelCol + '" font-size="10.5" font-weight="700" font-family="var(--font-mono)">' + labelTxt + '</text>');
        }
      }

      var arrCells = [];
      for (var j = 0; j < CAP; j++) {
        var empty = buf[j] === null;
        var cls = 'mem-cell' + (empty ? ' empty' : '') + (j === activeSlot ? ' found' : '');
        var pTags = '';
        if (j === front) pTags += '<span class="mem-ptr-tag">F</span>';
        if (j === rear) pTags += '<span class="mem-ptr-tag rear">R</span>';
        arrCells.push(
          '<div class="' + cls + '" style="width:66px;">' +
            '<div class="mem-idx">[' + j + ']</div>' +
            '<div class="mem-val">' + (empty ? '空' : CSLab.escapeHtml(buf[j])) + '</div>' +
            '<div class="mem-addr">' + (pTags || toHex(0x1000 + j * 4)) + '</div>' +
          '</div>'
        );
      }

      stage.innerHTML = (
        metrics +
        '<div class="viz-split">' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>逻辑环形视图（顺时针取模）</span></div>' +
            '<svg class="svg-stage" width="320" height="296" viewBox="0 0 320 296">' + svgParts.join('') + '</svg>' +
          '</div>' +
          '<div class="viz-panel">' +
            '<div class="viz-subpanel-title"><span>物理底层一维数组（与左侧环形槽位实时同步）</span></div>' +
            '<div class="mem-grid">' + arrCells.join('') + '</div>' +
            '<div class="memory-callout" style="margin-top:14px;"><strong>提示：</strong>物理上依然是一块连续一维数组！只是下标加 1 时执行 <code>% 8</code>，走到 <code>[7]</code> 的下一格会自动绕回到 <code>[0]</code>。</div>' +
          '</div>' +
        '</div>'
      );
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          buf: buf,
          front: front,
          rear: rear,
          size: size,
          activeSlot: activeSlot,
          logState: logState
        };
      },
      restore: function (s) {
        buf = s.buf;
        front = s.front;
        rear = s.rear;
        size = s.size;
        activeSlot = s.activeSlot;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#cqEnqBtn').addEventListener('click', function () {
      if (size === CAP) {
        setLog('循环队列已真满（size == 8）！请先出队腾出空间。', '队满', 'danger');
        return;
      }
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        var writeIdx = rear;
        buf[writeIdx] = val;
        rear = (rear + 1) % CAP;
        size += 1;
        activeSlot = writeIdx;
        valIn.value = String(val + 10);
        setLog('写入 buf[' + writeIdx + '] = ' + val + '，rear 更新为 (' + writeIdx + ' + 1) % ' + CAP + ' = ' + rear + '。', '入队 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#cqDeqBtn').addEventListener('click', function () {
      if (size === 0) {
        setLog('循环队列为空，无法出队。', '空队', 'warn');
        return;
      }
      runner.recordInstant(function () {
        var readIdx = front;
        var val = buf[readIdx];
        buf[readIdx] = null;
        front = (front + 1) % CAP;
        size -= 1;
        activeSlot = readIdx;
        setLog('取出 buf[' + readIdx + '] = ' + val + '，front 更新为 (' + readIdx + ' + 1) % ' + CAP + ' = ' + front + '（槽位 [' + readIdx + '] 可立即复用）。', '出队 O(1)', 'warn');
        render();
      });
    });

    host.querySelector('#cqPeekBtn').addEventListener('click', function () {
      if (size === 0) {
        setLog('循环队列为空。', '空队', 'warn');
        return;
      }
      runner.recordInstant(function () {
        activeSlot = front;
        setLog('队头元素位于 buf[' + front + '] = ' + buf[front] + '。', 'O(1)', 'success');
        render();
      });
    });

    host.querySelector('#cqWrapDemoBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        buf = [null, null, null, 40, 50, 60, 70, null];
        front = 3; rear = 7; size = 4; activeSlot = -1;
        setLog('初始 front=3, rear=7，槽位 [0][1][2] 均为已释放的空位...', '准备演示');
        render();
        if (!(await runner.sleep(520, tok))) return;

        var inserts = [80, 90, 100];
        for (var i = 0; i < inserts.length; i++) {
          var idx = rear;
          buf[idx] = inserts[i];
          rear = (rear + 1) % CAP;
          size += 1;
          activeSlot = idx;
          var msg = idx === 7
            ? '写入 buf[7] = ' + inserts[i] + ' → rear = (7 + 1) % 8 = 0，成功绕回数组开头！'
            : '复用前端空槽 buf[' + idx + '] = ' + inserts[i] + '，rear = ' + rear + '。';
          setLog(msg, '环形绕回', 'success');
          render();
          if (i < inserts.length - 1) {
            if (!(await runner.sleep(520, tok))) return;
          }
        }
      });
    });

    host.querySelector('#cqResetBtn').addEventListener('click', function () {
      runner.start();
      buf = [10, 20, 30, 40, null, null, null, null];
      front = 0; rear = 4; size = 4; activeSlot = -1; valIn.value = '50';
      setLog('已重置循环队列。', '就绪');
      render();
    });

    setLog('点击【演示指针取模绕回】可观察 rear 如何从 [7] 顺利绕回 [0] 复用前端空间。', 'Ring Buffer');
    render();
    return { destroy: function () { runner.destroy(); } };
  });

  // ==================== 7. 双向队列 ====================
  CSLab.registerVisualizer('deque', function (host, helpers) {
    var CAP = 8;
    var buf = [null, null, 20, 30, 40, null, null, null];
    var front = 2;
    var rear = 5;
    var size = 3;
    var activeSlot = -1;
    var logState = { text: '', comp: '', tone: '' };

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="dqVal" class="input-sm" type="number" value="10" style="width:72px;" />' +
          '<button id="dqPushFrontBtn" class="btn btn-primary btn-sm" type="button">← 左端入队 pushFront</button>' +
          '<button id="dqPushBackBtn" class="btn btn-primary btn-sm" type="button">右端入队 pushBack →</button>' +
          '<button id="dqPopFrontBtn" class="btn btn-danger btn-sm" type="button">左端出队 popFront</button>' +
          '<button id="dqPopBackBtn" class="btn btn-danger btn-sm" type="button">右端出队 popBack</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<button id="dqResetBtn" class="btn btn-sm" type="button">重置</button>' +
      '</div>' +
      '<div class="viz-stage" id="dqStage"></div>' +
      '<div class="viz-step-log" id="dqLog"></div>'
    );

    var stage = host.querySelector('#dqStage');
    var logEl = host.querySelector('#dqLog');
    var valIn = host.querySelector('#dqVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function getLogicalItems() {
      var list = [];
      for (var k = 0; k < size; k++) {
        list.push(buf[(front + k) % CAP]);
      }
      return list;
    }

    function render() {
      var items = getLogicalItems();
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">size: <strong>' + size + ' / ' + CAP + '</strong></span>' +
          '<span class="metric-chip">front: <strong>' + front + '</strong></span>' +
          '<span class="metric-chip">rear (下一尾空位): <strong>' + rear + '</strong></span>' +
        '</div>'
      );

      var trackHtml = items.map(function (v, idx) {
        var cls = 'queue-item';
        if (idx === 0) cls += ' front';
        else if (idx === items.length - 1) cls += ' rear';
        return '<div class="' + cls + '">' + CSLab.escapeHtml(v) + '</div>';
      }).join('');

      var arrCells = [];
      for (var i = 0; i < CAP; i++) {
        var empty = buf[i] === null;
        var cls = 'mem-cell' + (empty ? ' empty' : '') + (i === activeSlot ? ' found' : '');
        var tags = '';
        if (i === front) tags += '<span class="mem-ptr-tag">front</span>';
        if (i === rear) tags += '<span class="mem-ptr-tag rear">rear</span>';
        arrCells.push(
          '<div class="' + cls + '" style="width:72px;">' +
            '<div class="mem-idx">[' + i + ']</div>' +
            '<div class="mem-val">' + (empty ? '空' : CSLab.escapeHtml(buf[i])) + '</div>' +
            '<div class="mem-addr">' + (tags || toHex(0x1000 + i * 4)) + '</div>' +
          '</div>'
        );
      }

      stage.innerHTML = (
        metrics +
        '<div class="viz-subpanel-title"><span>逻辑双向通道（左端 FRONT 与右端 REAR 均可 O(1) 进出）</span></div>' +
        '<div class="queue-track">' +
          '<span class="queue-end-tag">⇄ 左端 FRONT</span>' +
          (trackHtml || '<span style="color:var(--text-muted);font-size:12px;">双端队列为空</span>') +
          '<span class="queue-end-tag" style="margin-left:auto;">右端 REAR ⇄</span>' +
        '</div>' +
        '<div class="viz-subpanel-title"><span>底层环形数组映射（pushFront 先退格再写：(front - 1 + 8) % 8）</span></div>' +
        '<div class="mem-grid">' + arrCells.join('') + '</div>'
      );
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          buf: buf,
          front: front,
          rear: rear,
          size: size,
          activeSlot: activeSlot,
          logState: logState
        };
      },
      restore: function (s) {
        buf = s.buf;
        front = s.front;
        rear = s.rear;
        size = s.size;
        activeSlot = s.activeSlot;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#dqPushFrontBtn').addEventListener('click', function () {
      if (size === CAP) { setLog('双端队列已满 (capacity=8)！', '队满', 'danger'); return; }
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        var oldF = front;
        front = (front - 1 + CAP) % CAP;
        buf[front] = val;
        size += 1;
        activeSlot = front;
        setLog('pushFront(' + val + ')：front 先逆时针退一格 (' + oldF + ' - 1 + 8) % 8 = ' + front + '，再写入值。', '左端入队 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#dqPushBackBtn').addEventListener('click', function () {
      if (size === CAP) { setLog('双端队列已满 (capacity=8)！', '队满', 'danger'); return; }
      var val = parseInt(valIn.value, 10);
      if (isNaN(val)) val = randInt(10, 99);
      runner.recordInstant(function () {
        var writeIdx = rear;
        buf[writeIdx] = val;
        rear = (rear + 1) % CAP;
        size += 1;
        activeSlot = writeIdx;
        setLog('pushBack(' + val + ')：先写入 buf[' + writeIdx + ']，再令 rear 顺时针进一格至 ' + rear + '。', '右端入队 O(1)', 'success');
        render();
      });
    });

    host.querySelector('#dqPopFrontBtn').addEventListener('click', function () {
      if (size === 0) { setLog('双端队列为空！', '空队', 'warn'); return; }
      runner.recordInstant(function () {
        var oldF = front;
        var val = buf[oldF];
        buf[oldF] = null;
        front = (front + 1) % CAP;
        size -= 1;
        activeSlot = oldF;
        setLog('popFront()：弹出 buf[' + oldF + '] = ' + val + '，front 顺时针进至 ' + front + '。', '左端出队 O(1)', 'warn');
        render();
      });
    });

    host.querySelector('#dqPopBackBtn').addEventListener('click', function () {
      if (size === 0) { setLog('双端队列为空！', '空队', 'warn'); return; }
      runner.recordInstant(function () {
        rear = (rear - 1 + CAP) % CAP;
        var val = buf[rear];
        buf[rear] = null;
        size -= 1;
        activeSlot = rear;
        setLog('popBack()：rear 先回退到最后元素位 [' + rear + ']，弹出值 ' + val + '。', '右端出队 O(1)', 'warn');
        render();
      });
    });

    host.querySelector('#dqResetBtn').addEventListener('click', function () {
      runner.start();
      buf = [null, null, 20, 30, 40, null, null, null];
      front = 2; rear = 5; size = 3; activeSlot = -1; valIn.value = '10';
      setLog('已重置双向队列。', '就绪');
      render();
    });

    setLog('两端均可 O(1) 增删，观察 pushFront 与 pushBack 操作底层指针时的对称规律。', 'Deque');
    render();
    return { destroy: function () { runner.destroy(); } };
  });
})(window);

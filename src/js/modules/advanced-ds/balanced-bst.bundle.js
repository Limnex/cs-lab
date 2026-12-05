(function (global) {
  'use strict';
  const CSLab = global.CSLab;
  if (!CSLab) return;

  const limit = 15;
  const minKey = -999;
  const maxKey = 999;
  const sides = ['left', 'right'];
  const opposite = { left: 'right', right: 'left' };
  const labels = { insert: '插入', remove: '删除', find: '查找' };
  const silent = function () {};

  function emptyTree(nextId = 1) {
    return { root: null, nextId: nextId, nodes: {} };
  }

  function copyTree(tree) {
    const copy = emptyTree(tree.nextId);
    copy.root = tree.root;
    for (const id of Object.keys(tree.nodes)) copy.nodes[id] = { ...tree.nodes[id] };
    return copy;
  }

  function nodeAt(tree, id) {
    return tree.nodes[id];
  }

  function child(tree, id, side) {
    return nodeAt(tree, id)?.[side] ?? null;
  }

  function sideOf(tree, parent, id) {
    return parent !== null && child(tree, parent, 'right') === id ? 'right' : 'left';
  }

  function pointer(id) {
    return id === null ? 'NIL' : '#' + id;
  }

  function describe(tree, id) {
    return id === null ? 'NIL' : nodeAt(tree, id).key + '（' + pointer(id) + '）';
  }

  function link(tree, parent, side, id) {
    if (parent === null) tree.root = id;
    else nodeAt(tree, parent)[side] = id;
    if (id !== null) nodeAt(tree, id).parent = parent;
  }

  function rotate(tree, id, direction) {
    const top = nodeAt(tree, id);
    const promoted = child(tree, id, opposite[direction]);
    link(tree, top.parent, sideOf(tree, top.parent, id), promoted);
    link(tree, id, opposite[direction], child(tree, promoted, direction));
    link(tree, promoted, direction, id);
    return promoted;
  }

  function locate(tree, key, emit) {
    let id = tree.root;
    let parent = null;
    let side = 'left';
    while (id !== null) {
      const node = nodeAt(tree, id);
      if (key === node.key) {
        emit(1, '找到键 ' + key + '。', { focus: { [id]: '命中' } });
        break;
      }
      parent = id;
      side = key < node.key ? 'left' : 'right';
      emit(1, key + (side === 'left' ? ' 小于 ' : ' 大于 ') + node.key +
        '，沿 ' + side + ' 指针继续。', { focus: { [id]: '比较' } });
      id = node[side];
    }
    return { id: id, parent: parent, side: side };
  }

  function addNode(tree, key, position) {
    const id = tree.nextId++;
    tree.nodes[id] = { key: key, parent: position.parent, left: null, right: null, h: 1, color: 'R' };
    link(tree, position.parent, position.side, id);
    return id;
  }

  function removeNode(tree, id, emit) {
    const node = nodeAt(tree, id);
    let removed = id;
    if (node.left !== null && node.right !== null) {
      removed = node.right;
      while (child(tree, removed, 'left') !== null) {
        emit(2, '沿左指针寻找右子树中的最小节点。', { focus: { [id]: '待删除', [removed]: '找后继' } });
        removed = child(tree, removed, 'left');
      }
      emit(2, '选中后继 ' + describe(tree, removed) + '，将它移到被删节点的位置。',
        { focus: { [id]: '待删除', [removed]: '后继' } });
    }

    const successor = nodeAt(tree, removed);
    const color = successor.color;
    const next = successor.left ?? successor.right;
    let parent = successor.parent;
    const side = sideOf(tree, parent, removed);
    link(tree, parent, side, next);
    if (removed !== id) {
      // 直接右孩子已经从原位置摘下，此时 node.right 指向其原右子树。
      link(tree, node.parent, sideOf(tree, node.parent, id), removed);
      link(tree, removed, 'left', node.left);
      link(tree, removed, 'right', node.right);
      successor.color = node.color;
      if (parent === id) parent = removed;
    }
    delete tree.nodes[id];
    return { next: next, parent: parent, side: side, color: color, moved: removed !== id ? removed : null };
  }

  function height(tree, id) {
    return nodeAt(tree, id)?.h ?? 0;
  }

  function balance(tree, id) {
    return height(tree, child(tree, id, 'left')) - height(tree, child(tree, id, 'right'));
  }

  function recalculate(tree, id, emit) {
    const node = nodeAt(tree, id);
    const before = node.h;
    const left = height(tree, node.left);
    const right = height(tree, node.right);
    node.h = 1 + Math.max(left, right);
    emit(3, '回溯 ' + describe(tree, id) + '，重算高度 ' + before + ' → ' + node.h +
      '，BF = ' + (left - right) + '。', { focus: { [id]: '重算 h' } });
  }

  function avlRotate(tree, id, direction, emit, type) {
    const top = rotate(tree, id, direction);
    emit(5, type + '：以键 ' + nodeAt(tree, id).key + ' 为轴' + (direction === 'left' ? '左旋' : '右旋') + '。',
      { focus: { [id]: '下降', [top]: '上升' } });
    recalculate(tree, id, emit);
    recalculate(tree, top, emit);
    return top;
  }

  function rebalanceAvl(tree, id, emit) {
    while (id !== null) {
      recalculate(tree, id, emit);
      const bf = balance(tree, id);
      if (Math.abs(bf) > 1) {
        const heavy = bf > 0 ? 'left' : 'right';
        const heavyChild = child(tree, id, heavy);
        const childBf = balance(tree, heavyChild);
        const double = bf > 0 ? childBf < 0 : childBf > 0;
        const type = bf > 0 ? (double ? 'LR' : 'LL') : (double ? 'RL' : 'RR');
        emit(4, type + ' 失衡：最小待修子树根为 ' + describe(tree, id) +
          '，BF = ' + bf + '，较高孩子的 BF = ' + childBf + '。',
          { focus: { [id]: type }, subtree: id, pause: true, tone: 'warn' });
        if (double) avlRotate(tree, heavyChild, heavy, emit, type);
        id = avlRotate(tree, id, opposite[heavy], emit, type);
      }
      id = nodeAt(tree, id).parent;
    }
  }

  function colorOf(tree, id) {
    return nodeAt(tree, id)?.color ?? 'B';
  }

  function paint(tree, id, color) {
    if (id !== null) nodeAt(tree, id).color = color;
  }

  function rbRoles(tree, id, parent, side, deleting) {
    const grand = nodeAt(tree, parent)?.parent ?? null;
    const uncleSide = opposite[sideOf(tree, grand, parent)];
    const roles = [
      ['N', id, parent, side],
      ['P', parent],
      ['U', child(tree, grand, uncleSide), grand, uncleSide],
      ['G', grand]
    ];
    if (deleting && parent !== null) {
      const siblingSide = opposite[side];
      const sibling = child(tree, parent, siblingSide);
      roles.push(['S', sibling, parent, siblingSide],
        ['近侄', child(tree, sibling, side), sibling, side],
        ['远侄', child(tree, sibling, siblingSide), sibling, siblingSide]);
    }
    const focus = {};
    for (const [role, node, owner, linkSide] of roles) {
      const target = node ?? (owner != null ? owner + '.' + linkSide : null);
      if (target !== null) focus[target] = [focus[target], role].filter(Boolean).join(' · ');
    }
    return {
      focus: focus,
      variables: roles.map(([role, node, owner, linkSide]) => ({
        name: role,
        value: node === null && owner == null && role !== 'N' ? '—' : describe(tree, node) + ' ' + colorOf(tree, node) +
          (node === null && owner != null ? '（' + pointer(owner) + '.' + linkSide + '）' : ''),
        highlight: true
      }))
    };
  }

  function repairRedInsert(tree, id, emit) {
    function roles() {
      const parent = nodeAt(tree, id).parent;
      return rbRoles(tree, id, parent, sideOf(tree, parent, id), false);
    }
    while (colorOf(tree, nodeAt(tree, id).parent) === 'R') {
      let parent = nodeAt(tree, id).parent;
      const grand = nodeAt(tree, parent).parent;
      const parentSide = sideOf(tree, grand, parent);
      const uncle = child(tree, grand, opposite[parentSide]);
      if (colorOf(tree, uncle) === 'R') {
        emit(3, '叔节点为红：仅变色上移。P、U 染黑，G 染红。', { ...roles(), tone: 'warn' });
        paint(tree, parent, 'B');
        paint(tree, uncle, 'B');
        paint(tree, grand, 'R');
        emit(4, '变色完成，从 G 继续检查红红冲突。', roles());
        id = grand;
      } else {
        if (sideOf(tree, parent, id) !== parentSide) {
          emit(3, '叔节点为黑 · 折线：先旋转 P，把 N–P–G 化为直线。', { ...roles(), tone: 'warn' });
          rotate(tree, parent, parentSide);
          id = parent;
          parent = nodeAt(tree, id).parent;
          emit(5, '第一次旋转完成，原 P 现在是 N。', roles());
        }
        emit(3, '叔节点为黑 · 直线：旋转 + 变色，先交换 P、G 的颜色。', { ...roles(), tone: 'warn' });
        paint(tree, parent, 'B');
        paint(tree, grand, 'R');
        emit(4, 'P 已染黑，G 已染红，准备旋转 G。', roles());
        rotate(tree, grand, opposite[parentSide]);
        const above = nodeAt(tree, parent).parent;
        emit(5, '旋转 G 完成，原 P 成为这棵子树的根。',
          rbRoles(tree, parent, above, sideOf(tree, above, parent), false));
        break;
      }
    }
    if (colorOf(tree, tree.root) === 'R') {
      emit(3, '根节点当前为红，需要将根染黑。', rbRoles(tree, tree.root, null, 'left', false));
      paint(tree, tree.root, 'B');
      emit(4, '根节点染黑，各根到 NIL 的黑高同步增加一。', rbRoles(tree, tree.root, null, 'left', false));
    }
  }

  function repairBlackDelete(tree, position, emit) {
    let { next: id, parent: parent, side: side } = position;
    function roles(deficit = true) {
      const detail = rbRoles(tree, id, parent, side, true);
      if (deficit) detail.variables.unshift({
        name: '黑高缺口',
        value: id !== null ? describe(tree, id) : parent === null ? '根 NIL' : pointer(parent) + '.' + side + ' 的 NIL',
        highlight: true
      });
      return detail;
    }
    emit(3, '摘除的原位置少了一个黑节点，检查接替节点 N。', { ...roles(), tone: 'warn' });
    while (id !== tree.root && colorOf(tree, id) === 'B') {
      const siblingSide = opposite[side];
      let sibling = child(tree, parent, siblingSide);
      if (colorOf(tree, sibling) === 'R') {
        emit(3, '兄弟 S 为红：先变色并旋转 P，换成黑兄弟。', { ...roles(), tone: 'warn' });
        paint(tree, sibling, 'B');
        paint(tree, parent, 'R');
        emit(4, 'S 染黑，P 染红。', roles());
        rotate(tree, parent, side);
        sibling = child(tree, parent, siblingSide);
        emit(5, '旋转 P，N 得到新的黑兄弟。', roles());
      }
      const near = child(tree, sibling, side);
      const far = child(tree, sibling, siblingSide);
      if (colorOf(tree, near) === 'B' && colorOf(tree, far) === 'B') {
        emit(3, '兄弟 S 为黑且两侄皆黑：S 染红，缺口上移到 P。', { ...roles(), tone: 'warn' });
        paint(tree, sibling, 'R');
        id = parent;
        parent = nodeAt(tree, id).parent;
        side = sideOf(tree, parent, id);
        emit(4, 'S 已染红，沿父链继续修复。', roles());
        continue;
      }
      if (colorOf(tree, far) === 'B') {
        emit(3, '近侄为红、远侄为黑：变色并旋转 S，得到红远侄。', { ...roles(), tone: 'warn' });
        paint(tree, near, 'B');
        paint(tree, sibling, 'R');
        emit(4, '近侄染黑，S 染红。', roles());
        rotate(tree, sibling, siblingSide);
        sibling = child(tree, parent, siblingSide);
        emit(5, '旋转 S，新兄弟的远侄为红。', roles());
      }
      emit(3, '远侄为红：S 继承 P 的颜色，P 和远侄染黑，再旋转 P。', { ...roles(), tone: 'warn' });
      paint(tree, sibling, colorOf(tree, parent));
      paint(tree, parent, 'B');
      paint(tree, child(tree, sibling, siblingSide), 'B');
      emit(4, '颜色已调整，准备将 S 旋到子树根。', roles());
      rotate(tree, parent, side);
      emit(5, '旋转完成，原 N 路径的黑高缺口已补齐。', roles(false));
      return;
    }
    if (colorOf(tree, id) === 'R') {
      paint(tree, id, 'B');
      emit(4, '将红色接替节点 N 染黑，补足少掉的一黑。', roles(false));
    } else {
      emit(6, '缺口到达根，所有路径黑高一起减少一。', roles(false));
    }
  }

  function operate(tree, kind, action, key, emit) {
    const position = locate(tree, key, emit);
    const id = position.id;
    if (action === 'find') {
      if (id === null) emit(1, tree.root === null ? '树为空，无法找到键 ' + key + '。' : '找不到键 ' + key + '。', { tone: 'warn' });
      return;
    }
    if (action === 'insert') {
      if (id !== null || Object.keys(tree.nodes).length >= limit) {
        emit(2, id !== null ? '键 ' + key + ' 已存在，不能重复插入。' : '已达到 ' + limit + ' 个节点的可视上限。', { tone: 'danger' });
        return;
      }
      const added = addNode(tree, key, position);
      emit(2, '插入键 ' + key + (kind === 'rb' ? '，新节点染红。' : '，新叶节点 h = 1。'),
        kind === 'rb' ? rbRoles(tree, added, position.parent, position.side, false) : { focus: { [added]: '新叶' } });
      if (kind === 'rb') repairRedInsert(tree, added, emit);
      else rebalanceAvl(tree, position.parent, emit);
    } else {
      if (id === null) {
        emit(2, tree.root === null ? '树为空，无法删除。' : '键 ' + key + ' 不存在，无法删除。', { tone: 'danger' });
        return;
      }
      const gap = removeNode(tree, id, emit);
      emit(2, '已删除键 ' + key + (gap.moved !== null ? '，后继保留原节点编号。' : '，其位置由唯一孩子或 NIL 接替。'),
        { focus: gap.moved !== null ? { [gap.moved]: '后继接替' } : {} });
      if (kind === 'rb') {
        if (gap.color === 'B') repairBlackDelete(tree, gap, emit);
        else emit(3, '原摘除位置的节点是红色，路径黑高保持一致。');
      } else {
        rebalanceAvl(tree, gap.parent, emit);
      }
    }
    emit(6, labels[action] + '完成。', { tone: 'success' });
  }

  const avlPresets = [
    { id: 'll', label: 'LL · 插入 10', input: { keys: [30, 20], action: 'insert', key: 10 } },
    { id: 'rr', label: 'RR · 插入 30', input: { keys: [10, 20], action: 'insert', key: 30 } },
    { id: 'lr', label: 'LR · 插入 20', input: { keys: [30, 10], action: 'insert', key: 20 } },
    { id: 'rl', label: 'RL · 插入 20', input: { keys: [10, 30], action: 'insert', key: 20 } },
    { id: 'delete-ll', label: '删除 · 等高孩子', input: { keys: [4, 2, 5, 1, 3], action: 'remove', key: 5 } }
  ];
  const rbPresets = [
    { id: 'red-uncle', label: '插入 · 红叔变色', input: { keys: [20, 10, 30], action: 'insert', key: 5 } },
    { id: 'black-line', label: '插入 · 黑叔直线', input: { keys: [30, 20], action: 'insert', key: 10 } },
    { id: 'black-angle', label: '插入 · 黑叔折线', input: { keys: [30, 10], action: 'insert', key: 20 } },
    { id: 'red-sibling', label: '删除 · 红兄弟', input: { keys: [10, 5, 20, 15, 25, 30], action: 'remove', key: 5 } },
    { id: 'black-nephews', label: '删除 · 两侄皆黑', input: { keys: [40, 35, 10, 30, 25, 20, 5, 15], action: 'remove', key: 40 } },
    { id: 'red-near', label: '删除 · 红近侄', input: { keys: [10, 5, 15, 12], action: 'remove', key: 5 } },
    { id: 'red-far', label: '删除 · 红远侄', input: { keys: [10, 5, 15, 12, 18], action: 'remove', key: 5 } }
  ];
  const avlLines = [
    '按键比较，沿左、右指针查找',
    '按 BST 规则插入叶节点或摘除节点',
    '自底向上重算 h = 1 + max(h(left), h(right))',
    '计算 BF，识别最小失衡子树的 LL / RR / LR / RL',
    '按失衡类型做一次或两次旋转',
    '继续检查祖先，直到根'
  ];
  const rbLines = [
    '按键比较，沿左、右指针查找',
    '插入红色叶节点，或记录摘除节点的原颜色',
    '插入检查父与叔；删除检查兄弟与近、远侄',
    '按命中情形变色或将黑高缺口上移',
    '按命中情形旋转，再检查局部关系',
    '确认黑根、红红约束和各路径黑高'
  ];

  function seedTree(kind, keys, nextId) {
    const tree = emptyTree(nextId);
    for (const key of keys) operate(tree, kind, 'insert', key, silent);
    return tree;
  }

  function buildFrames(initial, kind, action, key, title) {
    const tree = copyTree(initial);
    const frames = [];
    function emit(line, explanation, details = {}) {
      frames.push({
        activePseudoLines: line ? [line] : [],
        explanation: explanation,
        stageState: { tree: copyTree(tree), focus: details.focus || {}, subtree: details.subtree },
        auxState: { variables: details.variables || [] },
        tone: details.tone || 'info',
        pause: Boolean(details.pause)
      });
    }
    emit(0, title || (action ? '准备' + labels[action] + '键 ' + key + '。' : '输入整数键，或选择一个演示预设。'));
    if (action) operate(tree, kind, action, key, emit);
    return { topicId: kind === 'rb' ? 'red-black-tree' : 'avl-tree', pseudoCode: kind === 'rb' ? rbLines : avlLines,
      frames: frames, truncated: false };
  }

  function treeDatum(tree, kind, focus, subtree) {
    const metrics = {};
    const highlighted = {};
    function visit(id, owner, side, inSubtree) {
      const edgeLabel = owner === null ? '' : side === 'left' ? '左' : '右';
      if (id === null) {
        const nullId = owner + '.' + side;
        return focus[nullId] ? { id: nullId, label: 'NIL', subLabel: focus[nullId],
          colorRole: 'rb-black', a11yBadge: 'B', edgeLabel: edgeLabel } : null;
      }
      const node = nodeAt(tree, id);
      const marked = inSubtree || id === subtree;
      const left = visit(node.left, id, 'left', marked);
      const right = visit(node.right, id, 'right', marked);
      const leftHeight = metrics[node.left]?.h ?? 0;
      const rightHeight = metrics[node.right]?.h ?? 0;
      const h = 1 + Math.max(leftHeight, rightHeight);
      const bf = leftHeight - rightHeight;
      metrics[id] = { h: h, bf: bf };
      highlighted[id] = marked;
      return {
        id: id,
        label: String(node.key),
        subLabel: kind === 'rb' ? focus[id] : 'h=' + h + ' BF=' + bf,
        colorRole: kind === 'rb' ? (node.color === 'R' ? 'rb-red' : 'rb-black') :
          id === subtree ? 'danger' : marked ? 'highlight' : focus[id] ? 'active' : 'default',
        a11yBadge: kind === 'rb' ? node.color : focus[id],
        edgeLabel: edgeLabel,
        children: [left, right]
      };
    }
    return { root: visit(tree.root, null, 'left', false), metrics: metrics, highlighted: highlighted };
  }

  function inspectRedBlack(tree) {
    const paths = [];
    let separatedReds = true;
    function visit(id, path, black, side) {
      if (id === null) {
        paths.push({ label: path.concat(side ? 'NIL(' + side + ')' : 'NIL').join(' → '), black: black + 1 });
        return;
      }
      const node = nodeAt(tree, id);
      if (node.color === 'R' && (colorOf(tree, node.left) === 'R' || colorOf(tree, node.right) === 'R')) {
        separatedReds = false;
      }
      const visited = path.concat(node.key + node.color);
      const count = black + Number(node.color === 'B');
      visit(node.left, visited, count, '左');
      visit(node.right, visited, count, '右');
    }
    visit(tree.root, [], 0, '');
    const equal = paths.every((path) => path.black === paths[0].black);
    return {
      checks: [
        ['节点为红或黑', Object.values(tree.nodes).every((node) => node.color === 'R' || node.color === 'B')],
        ['根为黑', colorOf(tree, tree.root) === 'B'],
        ['空叶 NIL 为黑', colorOf(tree, null) === 'B'],
        ['红节点的孩子均为黑', separatedReds],
        ['各根到 NIL 的路径黑高相同', equal]
      ],
      paths: paths
    };
  }

  function mount(host, ctx, kind) {
    const rb = kind === 'rb';
    const presets = rb ? rbPresets : avlPresets;
    const esc = CSLab.escapeHtml;
    host.innerHTML = `
      <div data-balanced-tree="${esc(kind)}">
        <style>
          [data-balanced-tree="rb"] .viz-tree-node:has(.viz-svg-detail:not(:empty)) circle {
            stroke: var(--viz-active);
            stroke-width: 4px;
          }
          [data-balanced-tree] tr[data-state="active"] th {
            box-shadow: inset 3px 0 var(--viz-active);
          }
          [data-balanced-tree] tr[data-state="highlight"] th {
            box-shadow: inset 3px 0 var(--viz-compare);
          }
        </style>
        <div class="algo-controls">
          <form data-tree-keys>
            <label>整数键（${minKey} 至 ${maxKey}） <input class="input-sm" type="text" inputmode="text" value="25" style="width:6rem"></label>
            <button type="submit" data-action="insert" class="btn btn-primary btn-sm">插入</button>
            <button type="submit" data-action="remove" class="btn btn-sm">删除</button>
            <button type="submit" data-action="find" class="btn btn-sm">查找</button>
          </form>
          <button type="button" data-action="clear" class="btn btn-sm">清空</button>
          <button type="button" data-action="reset" class="btn btn-sm">重置</button>
          <p data-algo-status role="alert" hidden></p>
        </div>
        <div class="viz-toolbar" role="group" aria-label="演示预设">
          ${presets.map((preset) => '<button type="button" data-preset="' + esc(preset.id) +
            '" class="btn btn-sm">' + esc(preset.label) + '</button>').join('')}
        </div>
        <div class="viz-stage">
          <h3 class="viz-subpanel-title">逻辑树</h3>
          <p data-tree-empty hidden>空树 · 根指针为 NIL</p>
          <div data-tree-canvas style="max-width:48rem;margin:auto;overflow-x:auto"></div>
          <h3 class="viz-subpanel-title">物理存储 · 链式节点表</h3>
          <p data-tree-root></p>
          <div class="viz-matrix">
            <table aria-label="链式节点表">
              <thead><tr>${['id', 'key', 'parent', 'left', 'right', ...(rb ? ['color'] : ['h', 'BF']), '当前标记']
                .map((label) => '<th scope="col">' + esc(label) + '</th>').join('')}</tr></thead>
              <tbody data-tree-nodes></tbody>
            </table>
          </div>
        </div>
        <div class="algo-layout">
          <div data-tree-pseudo></div>
          <div data-tree-details></div>
        </div>
        ${rb ? `<section class="viz-aux" data-rb-checks>
          <h3>红黑性质与黑高校验</h3>
          <ul class="viz-aux-items" data-rb-properties></ul>
          <div class="viz-matrix" style="max-height:18rem">
            <table aria-label="根到 NIL 的各路径黑高">
              <caption>黑高含路径上的黑根与终点 NIL</caption>
              <thead><tr><th scope="col">根到 NIL 的路径</th><th scope="col">黑高</th></tr></thead>
              <tbody data-rb-paths></tbody>
            </table>
          </div>
        </section>` : ''}
      </div>`;
    const at = (selector) => host.querySelector(selector);
    const form = at('[data-tree-keys]');
    const input = form.querySelector('input');
    const error = at('[data-algo-status]');
    const canvas = at('[data-tree-canvas]');
    const empty = at('[data-tree-empty]');
    const rootInfo = at('[data-tree-root]');
    const nodeRows = at('[data-tree-nodes]');
    const properties = at('[data-rb-properties]');
    const pathRows = at('[data-rb-paths]');
    const view = ctx.primitives.createTreeSvgView(canvas, { label: rb ? '红黑树逻辑视图' : 'AVL 树逻辑视图', nodeGap: 108 });
    const svg = canvas.querySelector('svg');
    const pseudo = ctx.primitives.createPseudoCodePanel(at('[data-tree-pseudo]'), { label: '操作伪代码' });
    const aux = ctx.primitives.createAuxStatePanel(at('[data-tree-details]'), { label: rb ? '修复角色' : '节点状态' });
    let nextId = 1;
    let currentTape;

    const player = ctx.createTimelinePlayer({ onFrame: renderFrame });

    function renderFrame(frame) {
      const { tree, focus, subtree } = frame.stageState;
      const layout = treeDatum(tree, kind, focus, subtree);
      view.render(layout.root);
      empty.hidden = tree.root !== null;
      svg.style.display = tree.root === null ? 'none' : '';
      svg.style.minWidth = Math.round(svg.viewBox.baseVal.width * 0.75) + 'px';
      const ids = Object.keys(tree.nodes).map(Number);
      rootInfo.textContent = '根指针 ' + pointer(tree.root) + ' · 节点数 ' + ids.length + ' / ' + limit;
      nodeRows.innerHTML = ids.map((id) => {
        const node = nodeAt(tree, id);
        const metric = layout.metrics[id];
        const state = focus[id] ? 'active' : layout.highlighted[id] ? 'highlight' : 'default';
        const values = [node.key, pointer(node.parent), pointer(node.left), pointer(node.right),
          ...(rb ? [node.color] : [metric.h, metric.bf]), focus[id] || (layout.highlighted[id] ? '失衡子树' : '—')];
        return '<tr data-state="' + esc(state) + '"><th scope="row">' + esc(pointer(id)) + '</th>' +
          values.map((value) => '<td>' + esc(value) + '</td>').join('') + '</tr>';
      }).join('');

      const variables = frame.auxState.variables.length ? frame.auxState.variables : ids.filter((id) => focus[id]).map((id) => ({
        name: focus[id], value: describe(tree, id), highlight: true
      }));
      aux.render({ variables: variables });
      pseudo.highlight(frame.activePseudoLines, frame.explanation, frame.tone);
      if (rb) {
        const inspection = inspectRedBlack(tree);
        properties.innerHTML = inspection.checks.map(([label, passed]) => '<li><span class="viz-explanation" data-tone="' +
          (passed ? 'success' : 'danger') + '">' + (passed ? '通过' : '未通过') + '</span> · ' + esc(label) + '</li>').join('');
        pathRows.innerHTML = inspection.paths.map((path) => '<tr><th scope="row">' + esc(path.label) +
          '</th><td>' + esc(path.black) + '</td></tr>').join('');
      }

      if (frame.pause && player.getState().running) player.pause();
    }

    function report(message) {
      error.textContent = message;
      error.hidden = !message;
    }

    function load(tree, action, key, title) {
      report('');
      currentTape = buildFrames(tree, kind, action, key, title);
      nextId = currentTape.frames.at(-1).stageState.tree.nextId;
      pseudo.setLines(currentTape.pseudoCode);
      player.loadTape(currentTape);
      if (action) player.play();
    }

    function reset() {
      input.value = '25';
      load(seedTree(kind, [20, 10, 30], nextId), null, null, '已恢复初始样例。');
    }

    function applyPreset(id) {
      const preset = presets.find((entry) => entry.id === id);
      if (!preset) return;
      const { keys, action, key } = preset.input;
      input.value = key;
      load(seedTree(kind, keys, nextId), action, key, '预设 ' + preset.label + '，准备' + labels[action] + '键 ' + key + '。');
    }

    function onSubmit(event) {
      event.preventDefault();
      const playback = player.getState();
      if (playback.canNext) {
        report('请先播放或拖动进度条到最后一帧，再执行新操作。');
        return;
      }
      const raw = input.value.trim();
      if (!/^[+-]?\d+$/.test(raw)) {
        report('请输入一个十进制整数键。');
        return;
      }
      const parsed = ctx.validator.parseNumberArray(raw, { maxLen: 1, minVal: minKey, maxVal: maxKey });
      if (!parsed.ok) {
        report('键值须在 ' + minKey + ' 至 ' + maxKey + ' 之间。');
        return;
      }
      const action = event.submitter?.dataset.action || 'insert';
      load(currentTape.frames.at(-1).stageState.tree, action, parsed.data[0]);
    }

    function onClick(event) {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.preset) applyPreset(button.dataset.preset);
      if (button.dataset.action === 'clear') load(emptyTree(nextId), null, null, '已清空，根指针为 NIL。');
      if (button.dataset.action === 'reset') reset();
    }

    form.addEventListener('submit', onSubmit);
    host.addEventListener('click', onClick);
    reset();
    return {
      applyPreset: applyPreset,
      destroy: function () {
        form.removeEventListener('submit', onSubmit);
        host.removeEventListener('click', onClick);
        player.destroy();
        view.destroy();
        pseudo.destroy();
        aux.destroy();
        currentTape = null;
        host.replaceChildren();
      }
    };
  }

  const avlCpp = `#include <algorithm>
#include <cassert>
#include <memory>
#include <utility>

struct Node {
    int key, h = 1;
    std::unique_ptr<Node> left, right;
    explicit Node(int k) : key(k) {}
};
using Tree = std::unique_ptr<Node>;

int height(const Tree& t) { return t ? t->h : 0; }
int bf(const Tree& t) { return height(t->left) - height(t->right); }
void update(Tree& t) {
    t->h = 1 + std::max(height(t->left), height(t->right));
}

void rotate_left(Tree& t) {
    Tree top = std::move(t->right);
    t->right = std::move(top->left);
    update(t);  // 先更新下降的节点
    top->left = std::move(t);
    update(top);
    t = std::move(top);
}
void rotate_right(Tree& t) {
    Tree top = std::move(t->left);
    t->left = std::move(top->right);
    update(t);
    top->right = std::move(t);
    update(top);
    t = std::move(top);
}

void rebalance(Tree& t) {
    if (!t) return;
    update(t);
    if (bf(t) > 1) {
        if (bf(t->left) < 0) rotate_left(t->left);  // LR
        rotate_right(t);
    } else if (bf(t) < -1) {
        if (bf(t->right) > 0) rotate_right(t->right);  // RL
        rotate_left(t);
    }
}
void insert(Tree& t, int key) {
    if (!t) t = std::make_unique<Node>(key);
    else if (key < t->key) insert(t->left, key);
    else if (key > t->key) insert(t->right, key);
    rebalance(t);
}
void erase(Tree& t, int key) {
    if (!t) return;
    if (key < t->key) erase(t->left, key);
    else if (key > t->key) erase(t->right, key);
    else if (!t->left || !t->right) {
        Tree replacement = t->left ? std::move(t->left) : std::move(t->right);
        t = std::move(replacement);
    } else {
        const Node* successor = t->right.get();
        while (successor->left) successor = successor->left.get();
        t->key = successor->key;
        erase(t->right, t->key);
    }
    rebalance(t);  // 删除后继续检查每层祖先
}
bool contains(const Tree& t, int key) {
    const Node* node = t.get();
    while (node && node->key != key)
        node = key < node->key ? node->left.get() : node->right.get();
    return node != nullptr;
}

int main() {
    Tree t;
    insert(t, 30);
    insert(t, 10);
    insert(t, 20);
    assert(t->key == 20 && t->h == 2 && bf(t) == 0);
    insert(t, 5);
    erase(t, 30);
    assert(t->key == 10 && t->h == 2);
    assert(contains(t, 20) && !contains(t, 30));
    return 0;
}`;

  const avlPython = `from __future__ import annotations
from typing import Optional


class Node:
    def __init__(self, key: int):
        self.key, self.h = key, 1
        self.left: Optional[Node] = None
        self.right: Optional[Node] = None


def height(t: Optional[Node]) -> int:
    return t.h if t else 0


def bf(t: Node) -> int:
    return height(t.left) - height(t.right)


def update(t: Node) -> None:
    t.h = 1 + max(height(t.left), height(t.right))


def rotate_left(t: Node) -> Node:
    top = t.right
    t.right = top.left
    top.left = t
    update(t)  # 先重算下降节点
    update(top)
    return top


def rotate_right(t: Node) -> Node:
    top = t.left
    t.left = top.right
    top.right = t
    update(t)
    update(top)
    return top


def rebalance(t: Node) -> Node:
    update(t)
    if bf(t) > 1:
        if bf(t.left) < 0:
            t.left = rotate_left(t.left)  # LR
        return rotate_right(t)
    if bf(t) < -1:
        if bf(t.right) > 0:
            t.right = rotate_right(t.right)  # RL
        return rotate_left(t)
    return t


def insert(t: Optional[Node], key: int) -> Node:
    if t is None:
        return Node(key)
    if key < t.key:
        t.left = insert(t.left, key)
    elif key > t.key:
        t.right = insert(t.right, key)
    return rebalance(t)


def erase(t: Optional[Node], key: int) -> Optional[Node]:
    if t is None:
        return None
    if key < t.key:
        t.left = erase(t.left, key)
    elif key > t.key:
        t.right = erase(t.right, key)
    else:
        if t.left is None or t.right is None:
            return t.left or t.right
        successor = t.right
        while successor.left:
            successor = successor.left
        t.key = successor.key
        t.right = erase(t.right, t.key)
    return rebalance(t)  # 删除后检查每层祖先


def contains(t: Optional[Node], key: int) -> bool:
    while t and t.key != key:
        t = t.left if key < t.key else t.right
    return t is not None


if __name__ == "__main__":
    t = None
    for key in (30, 10, 20):
        t = insert(t, key)
    assert t.key == 20 and t.h == 2 and bf(t) == 0
    t = erase(insert(t, 5), 30)
    assert t.key == 10 and t.h == 2
    assert contains(t, 20) and not contains(t, 30)`;

  const rbCpp = `#include <cassert>
#include <memory>
#include <vector>

struct Node {
    int key;
    bool red = true;
    Node* parent = nullptr;
    Node* child[2]{};  // 0 为左，1 为右
    explicit Node(int k) : key(k) {}
};

class RedBlackTree {
    std::vector<std::unique_ptr<Node>> nodes;
    Node* root = nullptr;

    static bool is_red(const Node* n) { return n && n->red; }

    void rotate(Node* x, int down) {
        Node* y = x->child[1 - down];
        x->child[1 - down] = y->child[down];
        if (y->child[down]) y->child[down]->parent = x;
        y->parent = x->parent;
        if (!x->parent) root = y;
        else x->parent->child[x == x->parent->child[1]] = y;
        y->child[down] = x;
        x->parent = y;
    }

    void fix_insert(Node* n) {
        while (is_red(n->parent)) {
            Node* p = n->parent;
            Node* g = p->parent;
            int side = p == g->child[1];
            Node* u = g->child[1 - side];
            if (is_red(u)) {
                p->red = u->red = false;
                g->red = true;
                n = g;
                continue;
            }
            if (n == p->child[1 - side]) {  // 折线先转成直线
                rotate(p, side);
                n = p;
                p = n->parent;
            }
            p->red = false;
            g->red = true;
            rotate(g, 1 - side);
        }
        root->red = false;
    }

    static int black_height(const Node* n) {
        if (!n) return 1;
        if (n->red && (is_red(n->child[0]) || is_red(n->child[1]))) return -1;
        int left = black_height(n->child[0]);
        int right = black_height(n->child[1]);
        return left < 0 || left != right ? -1 : left + !n->red;
    }

public:
    bool insert(int key) {
        Node* p = nullptr;
        Node** slot = &root;
        while (*slot) {
            p = *slot;
            if (key == p->key) return false;
            slot = &p->child[key > p->key];
        }
        nodes.push_back(std::make_unique<Node>(key));
        *slot = nodes.back().get();
        (*slot)->parent = p;
        fix_insert(*slot);
        return true;
    }
    const Node* top() const { return root; }
    bool valid_colors() const { return !is_red(root) && black_height(root) > 0; }
};

int main() {
    RedBlackTree tree;
    tree.insert(30);
    tree.insert(10);
    tree.insert(20);
    assert(tree.top()->key == 20 && tree.valid_colors());
    tree.insert(5);
    tree.insert(40);
    tree.insert(50);
    assert(tree.valid_colors());
    assert(!tree.insert(20));
    return 0;
}`;

  const rbPython = `from __future__ import annotations
from typing import Optional


class Node:
    def __init__(self, key: int):
        self.key = key
        self.red = True
        self.parent: Optional[Node] = None
        self.child: list[Optional[Node]] = [None, None]  # 左、右


def is_red(n: Optional[Node]) -> bool:
    return n is not None and n.red


def black_height(n: Optional[Node]) -> int:
    if n is None:
        return 1
    if n.red and any(is_red(c) for c in n.child):
        return -1
    left = black_height(n.child[0])
    right = black_height(n.child[1])
    return -1 if left < 0 or left != right else left + (not n.red)


class RedBlackTree:
    def __init__(self):
        self.root: Optional[Node] = None

    def rotate(self, x: Node, down: int) -> None:
        y = x.child[1 - down]
        x.child[1 - down] = y.child[down]
        if y.child[down]:
            y.child[down].parent = x
        y.parent = x.parent
        if x.parent is None:
            self.root = y
        else:
            x.parent.child[int(x is x.parent.child[1])] = y
        y.child[down] = x
        x.parent = y

    def fix_insert(self, n: Node) -> None:
        while is_red(n.parent):
            p = n.parent
            g = p.parent
            side = int(p is g.child[1])
            u = g.child[1 - side]
            if is_red(u):
                p.red = u.red = False  # 红叔：变色并上移
                g.red = True
                n = g
                continue
            if n is p.child[1 - side]:
                self.rotate(p, side)
                n, p = p, p.parent
            p.red, g.red = False, True
            self.rotate(g, 1 - side)
        self.root.red = False

    def insert(self, key: int) -> bool:
        p, n = None, self.root
        while n:
            p = n
            if key == p.key:
                return False
            n = p.child[int(key > p.key)]
        n = Node(key)
        n.parent = p
        if p is None:
            self.root = n
        else:
            p.child[int(key > p.key)] = n
        self.fix_insert(n)
        return True

    def valid_colors(self) -> bool:
        return not is_red(self.root) and black_height(self.root) > 0


if __name__ == "__main__":
    tree = RedBlackTree()
    for key in (30, 10, 20):
        tree.insert(key)
    assert tree.root.key == 20 and tree.valid_colors()
    for key in (5, 40, 50):
        tree.insert(key)
    assert tree.valid_colors()
    assert not tree.insert(20)`;

  CSLab.registerTopic({
    ...CSLab.getTopicIndexEntry('avl-tree'),
    memoryModel: '链式节点保存 key、parent、left、right 与缓存高度 h。空指针高度为 0，叶节点高度为 1。BF 由左右孩子的高度相减得到。旋转重接指针，节点编号与键保持稳定。删除双孩子节点时，演示移动后继节点，代码模板也可复制后继键并摘除原后继。',
    complexity: {
      access: { text: 'O(log n)', level: 'good' },
      search: { text: 'O(log n)', level: 'good' },
      insert: { text: 'O(log n)', level: 'good' },
      delete: { text: 'O(log n)', level: 'good' },
      space: { text: 'O(n)', level: 'good' },
      note: 'access 以取最小或最大键为例。插入至多两次单旋，删除可能在多个祖先处修复。'
    },
    cpp: {
      noStdlibNotice: 'C++ 标准库没有直接暴露 AVL 树容器，可用智能指针手写链式节点。',
      underlyingHeaders: ['<memory>', '<utility>', '<algorithm>', '<cassert>'],
      templateCode: avlCpp,
      tips: ['旋转要把新的子树根写回父节点的指针。', '先更新下降节点的高度，再更新上升节点。']
    },
    python: {
      noStdlibNotice: 'Python 标准库没有 AVL 树容器，可使用类实例保存孩子引用和高度。',
      underlyingHeaders: ['typing.Optional'],
      templateCode: avlPython,
      tips: ['递归插入、删除和旋转返回新的子树根，调用处要接收返回值。', '空子树高度统一记为 0。']
    },
    presets: avlPresets,
    scenarios: [
      { title: '高频精确查询', tag: '有序字典', why: '较紧的最坏树高界能限制查找比较次数。', example: '维护商品编号索引，价格修改时按编号定位。' },
      { title: '动态范围枚举', tag: '范围查询', why: '可先沿搜索路径找下界，再按中序枚举区间。', example: '在线列出指定时间段内的记录。' },
      { title: '在线排名', tag: '树结构扩展', why: '额外维护子树大小后，可沿一条路径计算排名或选第 k 小。', example: '插入与撤销分数时同步更新竞赛成绩名次。' }
    ],
    keyTakeaway: '用当前节点与较高孩子的 BF 判定四种旋转，旋转后按从下到上的顺序重算高度。',
    pitfalls: ['删除时较高孩子 BF 为 0，按 LL 或 RR 单旋处理。', '删除可能让修复继续传到更高祖先，不能在首次旋转后直接停止。']
  });

  CSLab.registerTopic({
    ...CSLab.getTopicIndexEntry('red-black-tree'),
    memoryModel: '链式节点保存 key、color、parent、left、right。缺失孩子都视为黑色 NIL，实际实现可共享一个黑哨兵或使用空指针。旋转重接指针，变色只写节点的颜色。',
    complexity: {
      access: { text: 'O(log n)', level: 'good' },
      search: { text: 'O(log n)', level: 'good' },
      insert: { text: 'O(log n)', level: 'good' },
      delete: { text: 'O(log n)', level: 'good' },
      space: { text: 'O(n)', level: 'good' },
      note: 'access 以取最小或最大键为例。红节点不能连续出现，配合路径黑高相同可界定最坏树高。'
    },
    cpp: {
      header: '#include <map> / #include <set>',
      container: 'std::map<Key, Value> / std::set<Key>',
      apis: [
        ['m.emplace(k, v) / s.insert(k)', '插入唯一键', 'O(log n)'],
        ['m.find(k) / s.find(k)', '查找精确键', 'O(log n)'],
        ['m.lower_bound(k) / s.lower_bound(k)', '找首个不小于 k 的键', 'O(log n)'],
        ['m.erase(k) / s.erase(k)', '按键删除', 'O(log n)']
      ],
      builtinCode: `#include <cassert>
#include <map>
#include <set>

int main() {
    std::map<int, int> prices{{20, 8}, {10, 5}};
    prices.emplace(30, 12);
    auto it = prices.lower_bound(15);  // 首个键不小于 15 的元素
    assert(it != prices.end() && it->first == 20 && it->second == 8);
    std::set<int> keys{30, 10, 20, 20};
    assert(keys.size() == 3 && *keys.begin() == 10);
    keys.erase(20);
    assert(keys.find(20) == keys.end());
    return 0;
}`,
      customCode: rbCpp,
      tips: ['标准规定有序关联容器的行为与复杂度，红黑树是常见实现。', '用 map 的 find 查询键，operator[] 会为缺失键插入默认值。']
    },
    python: {
      header: 'from bisect import bisect_left, insort_left',
      container: '标准库有序 list + bisect；第三方 sortedcontainers.SortedSet / SortedDict',
      apis: [
        ['bisect_left(keys, k)', '找 k 的左插入位置', 'O(log n)'],
        ['insort_left(keys, k)', '保持列表有序地插入', 'O(n)'],
        ['keys.pop(i)', '删除指定位置的键', '最坏 O(n)']
      ],
      builtinCode: `from bisect import bisect_left, insort_left


if __name__ == "__main__":
    keys = [10, 30]
    insort_left(keys, 20)
    assert keys == [10, 20, 30]
    i = bisect_left(keys, 15)  # 查找下界
    assert keys[i] == 20
    keys.pop(i)
    assert keys == [10, 30]`,
      customCode: rbPython,
      tips: ['Python 标准库提供 bisect 的有序查找接口，列表插入仍涉及元素移动。', '第三方 sortedcontainers 提供有序集合与字典接口，适合频繁更新的场景。']
    },
    presets: rbPresets,
    scenarios: [
      { title: '动态去重与顺序遍历', tag: '有序集合', why: '唯一键可以按比较顺序遍历，同时保持对数级插删上界。', example: '在 C++ 中按编号登记并查询活跃会话。' },
      { title: '按时间定位事件', tag: '有序映射', why: '通过下界查询可定位首个达到指定时间的事件。', example: '维护待处理事件并查找指定时刻之后的下一项。' },
      { title: '查询前后邻居', tag: '区间管理', why: '动态维护有序起点后，可用相邻区间检测重叠。', example: '更新内存分配区间时查找前驱、后继并检查冲突。' }
    ],
    keyTakeaway: '插入消除红红冲突，删除补偿黑高缺口，两者通过变色和旋转维持共同的路径黑高。',
    pitfalls: ['插入由叔节点颜色决定分支，删除的黑高缺口由兄弟与近、远侄节点决定修复方式。', '删除有两个孩子的节点时，修复取决于后继原位置摘除前的颜色。']
  });

  CSLab.registerVisualizer('avl-tree', (host, ctx) => mount(host, ctx, 'avl'));
  CSLab.registerVisualizer('red-black-tree', (host, ctx) => mount(host, ctx, 'rb'));
})(window);

(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  var esc = CSLab.escapeHtml;
  var $ = function (id) { return document.getElementById(id); };
  var statusLabels = { unstarted: '未开始', learning: '学习中', mastered: '已掌握' };
  var state = {
    view: 'overview', domainId: null, topicId: null, submode: null,
    sidebarView: 'catalog', searchQuery: '', difficulty: 'all', progress: 'all',
    category: 'all', lang: 'both', code: 'primary'
  };
  var workspace;
  var activeViz;
  var renderedDetail;
  var routeHash;
  var generation = 0;
  var openStages = null;
  var copyTimers = new Set();
  var microTips = {
    bitwise: {
      id: 'bitwise', title: '前置微提示 · 二进制位运算', summary: '用整数的一位表示一个二值状态。',
      bullets: ['x & (1 << i) 检查第 i 位，x | (1 << i) 设置第 i 位。', 'x & -x 提取最低有效的 1 位，对应树状数组的 lowbit。']
    },
    'binary-lifting': {
      id: 'binary-lifting', title: '前置微提示 · 二进制倍增', summary: '把若干次单步跳跃预先合并为 2 的幂次跳跃。',
      bullets: ['up[u][k] 表示顶点 u 向上走 2ᵏ 步的祖先。', '先把深度差拆成二进制，再按置位的幂次向上跳。']
    }
  };

  function overviewHash(id) { return '#overview' + (id ? '?domain=' + encodeURIComponent(id) : ''); }
  function topicHash(id, mode) { return '#topic/' + encodeURIComponent(id) + (mode ? '?mode=' + encodeURIComponent(mode) : ''); }
  function nodeHash(node) { return topicHash(node.topicId, node.targetSubmode); }
  function topicLink(id, mode, label, className) {
    return '<a class="' + (className || 'text-link') + '" href="' + esc(topicHash(id, mode)) + '">' + esc(label) + '</a>';
  }

  function domains() {
    return CSLab.getDomains().filter(function (domain) { return domain.id !== 'data-structures'; });
  }

  function parseRoute(hash) {
    try {
      decodeURIComponent(hash);
      var pieces = hash.split('?');
      if (pieces.length > 2) return null;
      var path = pieces[0];
      var params = new URLSearchParams(pieces[1]);
      var keys = Array.from(params.keys());
      if ((!path || path === '#overview') && (!keys.length || keys.length === 1 && keys[0] === 'domain')) {
        var id = params.get('domain');
        if (id !== null && CSLab.getDomainById(id)?.id !== id) return null;
        return { view: 'overview', domainId: id, topicId: null, submode: null, hash: overviewHash(id) };
      }
      if (path === '#roadmap' && !keys.length) return { view: 'roadmap', domainId: null, topicId: null, submode: null, hash: path };
      if (!path.startsWith('#topic/') || keys.length && (keys.length !== 1 || keys[0] !== 'mode')) return null;
      var requested = decodeURIComponent(path.slice(7));
      var entry = CSLab.getTopicIndexEntry(requested);
      var mode = params.get('mode');
      if (!entry || (mode !== null && !entry.submodes?.some(function (item) { return item.key === mode; }))) return null;
      if (requested === 'circular-queue') mode = 'circular';
      return {
        view: 'topic', domainId: entry.domainId, topicId: entry.id, submode: mode,
        hash: topicHash(entry.id, mode)
      };
    } catch (error) {
      return null;
    }
  }

  function replaceHash(hash) {
    try { global.history.replaceState(null, '', hash); }
    catch (error) { global.location.replace(hash); }
  }

  function destroyVisualizer() {
    if (activeViz) {
      var handle = activeViz;
      activeViz = null;
      if (handle.destroy) handle.destroy();
    }
    renderedDetail = null;
    CSLab.setActiveController(null);
    copyTimers.forEach(function (timer) { clearTimeout(timer); });
    copyTimers.clear();
  }

  function setDrawer(open) {
    $('sidebar').classList.toggle('open', open);
    $('sidebarBackdrop').classList.toggle('open', open);
    $('sidebarToggleBtn').setAttribute('aria-expanded', String(open));
  }

  function renderTopbar() {
    $('domainTabs').innerHTML = domains().map(function (domain) {
      return '<a class="domain-tab' + (domain.id === state.domainId ? ' active' : '') + '" href="' +
        overviewHash(domain.id) + '"' + (domain.id === state.domainId ? ' aria-current="true"' : '') + '>' +
        esc(domain.name) + '</a>';
    }).join('') + '<a class="domain-tab' + (state.view === 'roadmap' ? ' active' : '') +
      '" href="#roadmap"' + (state.view === 'roadmap' ? ' aria-current="page"' : '') + '>学习路线</a>';
  }

  function effectiveMode(entry) { return state.submode || entry.submodes?.[0]?.key || null; }
  function activeNode(entry) { return CSLab.roadmap.getNodesByTopic(entry.id, effectiveMode(entry))[0]; }
  function difficultyLabel(entry, submode) {
    var modes = entry.submodes || [];
    if (submode) return modes.find(function (mode) { return mode.key === submode; })?.difficulty || entry.difficulty;
    var levels = Array.from(new Set([entry.difficulty].concat(modes.map(function (mode) {
      return mode.difficulty;
    }).filter(Boolean)))).sort();
    return levels.length > 1 ? levels[0] + '–' + levels[levels.length - 1] : levels[0];
  }
  function matchesSearch(entry, extra) {
    var haystack = [entry.id, entry.code, entry.name, entry.enName, entry.category, entry.summary, extra]
      .concat(entry.aliases || []).join(' ').normalize('NFKC').toLowerCase();
    return state.searchQuery.trim().normalize('NFKC').toLowerCase().split(/\s+/).every(function (part) {
      return haystack.includes(part);
    });
  }

  function matchesNode(node, entry) {
    return matchesSearch(entry, node.nodeId + ' ' + node.title) &&
      (state.difficulty === 'all' || node.difficulty === state.difficulty ||
        (!node.targetSubmode && entry.submodes?.some(function (mode) { return mode.difficulty === state.difficulty; }))) &&
      (state.progress === 'all' || CSLab.progress.getStatus(node.nodeId) === state.progress);
  }

  function matchesTopic(entry) {
    if (!matchesSearch(entry)) return false;
    var related = CSLab.roadmap.getNodesByTopic(entry.id);
    var difficultyMatches = state.difficulty === 'all' || state.difficulty === entry.difficulty ||
      entry.submodes?.some(function (mode) { return mode.difficulty === state.difficulty; });
    return difficultyMatches && (state.progress === 'all' ||
      related.some(function (node) { return CSLab.progress.getStatus(node.nodeId) === state.progress; }));
  }

  function navLink(hash, title, mark, active) {
    return '<a class="nav-topic-link' + (active ? ' active' : '') + '" href="' + esc(hash) + '"' +
      (active ? ' aria-current="page"' : '') + '><span class="nav-topic-code">' + esc(mark) + '</span>' + esc(title) + '</a>';
  }

  function renderSidebar() {
    var entries = CSLab.getTopicIndex();
    var allNodes = CSLab.roadmap.getNodes();
    var selected = state.topicId && activeNode(CSLab.getTopicIndexEntry(state.topicId));
    var nav = $('sidebarNav');
    var previousScroll = nav.scrollTop;
    var buttons = $('sidebarView').querySelectorAll('[data-sidebar-view]');
    buttons.forEach(function (button) {
      var active = button.dataset.sidebarView === state.sidebarView;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    $('clearSearchBtn').classList.toggle('hidden', !state.searchQuery);
    $('topicSearch').value = state.searchQuery;
    $('sidebarDifficulty').value = state.difficulty;
    $('sidebarProgress').value = state.progress;
    $('overviewNavBtn').classList.toggle('active', state.view === 'overview' && !state.domainId);

    var sections = state.sidebarView === 'roadmap' ? CSLab.roadmap.getStages().map(function (stage) {
      var links = allNodes.filter(function (node) {
        return node.stageId === stage.id && matchesNode(node, CSLab.getTopicIndexEntry(node.topicId));
      }).map(function (node) {
        return navLink(nodeHash(node), node.title, node.nodeId, selected?.nodeId === node.nodeId);
      });
      return { title: stage.title, links: links };
    }) : domains().map(function (domain) {
      var links = entries.filter(function (entry) { return entry.domainId === domain.id && matchesTopic(entry); })
        .map(function (entry) { return navLink(topicHash(entry.id), entry.name, entry.code, entry.id === state.topicId); });
      return { title: domain.name, links: links };
    });
    nav.innerHTML = sections.filter(function (section) { return section.links.length; }).map(function (section) {
      return '<section class="nav-section"><h2>' + esc(section.title) + '</h2>' + section.links.join('') + '</section>';
    }).join('') || '<p class="sidebar-empty">没有符合筛选条件的条目。</p>';
    nav.scrollTop = previousScroll;
  }

  function statusSelect(node, id) {
    if (!node) return '';
    return '<select id="' + esc(id) + '" class="select-sm" data-node-status="' + esc(node.nodeId) +
      '" aria-label="' + esc(node.nodeId + ' ' + node.title + '的学习状态') + '">' +
      Object.keys(statusLabels).map(function (s) {
        return '<option value="' + s + '"' + (s === CSLab.progress.getStatus(node.nodeId) ? ' selected' : '') + '>' + statusLabels[s] + '</option>';
      }).join('') + '</select>';
  }

  function summarize(nodes) {
    var result = { total: nodes.length, mastered: 0, learning: 0, unstarted: 0 };
    nodes.forEach(function (node) { result[CSLab.progress.getStatus(node.nodeId)] += 1; });
    result.percent = result.total ? Math.round(100 * result.mastered / result.total) : 0;
    return result;
  }

  function progressMarkup(summary) {
    return '<div class="learning-meter"><div><strong>' + summary.mastered + ' / ' + summary.total +
      ' 已掌握 · ' + summary.percent + '%</strong><span>' + summary.learning + ' 学习中 · ' + summary.unstarted + ' 未开始</span></div>' +
      '<progress aria-label="已掌握比例" max="' + (summary.total || 1) + '" value="' + summary.mastered + '"></progress></div>';
  }

  function renderComplexityBadge(value) {
    return value ? '<span class="comp-badge comp-' + esc(value.level) + '">' + esc(value.text) + '</span>' : '—';
  }

  function matrixHtml(matrix) {
    return '<details class="card comparison-matrix" id="matrix-' + esc(matrix.id) + '"><summary><strong>' +
      esc(matrix.title) + '</strong><span>' + matrix.rows.length + ' 项</span></summary><p>' + esc(matrix.description) +
      '</p><div class="overview-table-wrap" tabindex="0" role="region" aria-label="' + esc(matrix.title) +
      '"><table class="overview-table"><thead><tr>' + matrix.columns.map(function (column) {
        return '<th scope="col">' + esc(column.label) + '</th>';
      }).join('') + '</tr></thead><tbody>' + matrix.rows.map(function (row) {
        var href = row.topicId ? topicHash(row.topicId, row.submode) : '';
        return '<tr' + (href ? ' data-row-href="' + esc(href) + '"' : '') + '>' + matrix.columns.map(function (column, i) {
          var value = row.cells[column.key];
          var content = typeof value === 'string' ? esc(value) : renderComplexityBadge(value);
          if (i === 0 && href) content = '<a class="text-link" href="' + esc(href) + '">' + content + '</a>';
          return i === 0 ? '<th scope="row">' + content + '</th>' : '<td>' + content + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div></details>';
  }

  function filterOptions(choices, selected) {
    return Object.entries(choices).map(function (choice) {
      return '<option value="' + esc(choice[0]) + '"' + (choice[0] === selected ? ' selected' : '') + '>' +
        esc(choice[1]) + '</option>';
    }).join('');
  }

  function renderOverview() {
    var domain = state.domainId && CSLab.getDomainById(state.domainId);
    var entries = CSLab.getTopicIndex().filter(function (entry) {
      return !domain || (domain.id === 'data-structures' ? entry.kind === 'ds' : domain.id === entry.domainId);
    });
    var categories = Array.from(new Set(entries.map(function (entry) { return entry.category; })));
    var domainIds = new Set(entries.map(function (entry) { return entry.id; }));
    var summary = summarize(CSLab.roadmap.getNodes().filter(function (node) { return domainIds.has(node.topicId); }));
    var cards = entries.filter(function (entry) {
      return matchesTopic(entry) && (state.category === 'all' || state.category === entry.category);
    });
    var choices = (domain?.decisionMatrix || []).map(function (item) {
      return '<div class="decision-card"><strong>' + esc(item.need) + '</strong><div class="decision-pick">' +
        item.picks.map(function (pick) { return topicLink(pick.id, pick.submode, pick.label, 'decision-link-btn'); }).join('') +
        '</div><p>' + esc(item.reason) + '</p></div>';
    }).join('');
    workspace.innerHTML =
      '<section class="card overview-intro"><div><h1>' + esc(domain?.name || '专题总览') + '</h1><p>' +
      esc(domain?.description || '从数据结构的存储与操作出发，通过分步实验理解算法如何维护和更新状态。') +
      '</p><a class="text-link" href="#roadmap">查看学习路线 →</a></div>' + progressMarkup(summary) + '</section>' +
      '<section class="card"><div class="section-header"><h2 class="section-title">专题目录</h2><span class="section-sub">' +
      cards.length + ' / ' + entries.length + ' 项</span></div><div class="overview-filters"><label>分类 ' +
      '<select id="overviewCategory" class="select-sm"><option value="all">全部分类</option>' +
      categories.map(function (category) {
        return '<option' + (state.category === category ? ' selected' : '') + '>' + esc(category) + '</option>';
      }).join('') + '</select></label><label>难度 <select id="overviewDifficulty" class="select-sm">' +
      filterOptions({ all: '全部难度', L1: 'L1', L2: 'L2', L3: 'L3' }, state.difficulty) +
      '</select></label><label>进度 <select id="overviewProgress" class="select-sm">' +
      filterOptions(Object.assign({ all: '全部状态' }, statusLabels), state.progress) +
      '</select></label></div><div class="topic-cards">' +
      cards.map(function (entry) {
        var detail = CSLab.getTopicById(entry.id);
        var ready = detail || !CSLab.loader.isDeferredTopic(entry);
        var partial = Boolean(detail?.pendingSubmodes?.length);
        return '<a class="topic-card" href="' + topicHash(entry.id) + '"><span class="topic-card-meta"><span>' +
          esc(entry.code + ' / ' + difficultyLabel(entry)) + '</span><span class="topic-availability' + (ready ? ' ready' : '') + '">' +
          (ready ? (partial ? '已实装 · 待扩展' : '已实装') :
            '建设中 · ' + esc(entry.milestone)) + '</span></span><strong>' + esc(entry.name) +
          '</strong><span class="topic-en">' + esc(entry.enName) + '</span><span class="topic-card-summary">' +
          esc(entry.summary) + '</span></a>';
      }).join('') + (cards.length ? '' : '<p>没有符合筛选条件的专题。</p>') + '</div></section>' +
      (choices ? '<section class="card"><h2 class="section-title">常见场景选型</h2><div class="decision-grid">' + choices + '</div></section>' : '') +
      '<section class="matrix-section"><h2>横向对比矩阵</h2>' +
      CSLab.getComparisonMatrices().map(matrixHtml).join('') + '</section>';
  }

  function prereqLinks(ids) {
    return ids.map(function (id) {
      var node = CSLab.roadmap.getNodeById(id);
      return node ? topicLink(node.topicId, node.targetSubmode, node.nodeId + ' ' + node.title, 'prereq-chip') : '';
    }).join('');
  }

  function renderRoadmap() {
    var summary = CSLab.progress.getSummary();
    var next = CSLab.roadmap.getNextRecommendedNode();
    var nodes = CSLab.roadmap.getNodes();
    workspace.innerHTML =
      '<section class="card overview-intro"><div><h1>学习路线</h1><p>沿 8 个阶段推进。每个节点都可以独立记录学习状态。</p>' +
      '<div class="route-actions">' + (next ? '<a class="btn btn-primary" href="' + nodeHash(next) +
        '">继续学习下一推荐节点 · ' + esc(next.nodeId) + '</a>' : '<strong>已掌握全部学习节点</strong>') +
      '<button class="btn btn-ghost" type="button" id="resetProgress">重置学习进度</button></div></div>' + progressMarkup(summary) +
      '</section><div class="roadmap-board">' + CSLab.roadmap.getStages().map(function (stage) {
        var count = summary.byStage[stage.id];
        var expanded = openStages ? openStages.has(stage.id) : (next ? next.stageId === stage.id : stage.order === 1);
        return '<details class="card roadmap-stage" data-stage="' + esc(stage.id) + '"' + (expanded ? ' open' : '') + '>' +
          '<summary><span class="stage-number">' + String(stage.order).padStart(2, '0') + '</span><strong>' + esc(stage.title) +
          '</strong><span class="stage-progress">' + count.mastered + ' / ' + count.total + ' 已掌握</span></summary><p>' +
          esc(stage.description) + ' · ' + esc(stage.difficultyRange) + '</p><ol class="roadmap-nodes">' +
          nodes.filter(function (node) { return node.stageId === stage.id; }).map(function (node) {
            return '<li class="roadmap-node" data-status="' + CSLab.progress.getStatus(node.nodeId) + '">' +
              '<span class="node-code">' + esc(node.nodeId) + '</span><div><h3><a href="' + nodeHash(node) + '">' + esc(node.title) +
              '</a> <span class="difficulty-chip">' + esc(node.targetSubmode ? node.difficulty :
                difficultyLabel(CSLab.getTopicIndexEntry(node.topicId))) + '</span></h3><p>' + esc(node.goal) + '</p>' +
              (node.prereqNodeIds.length ? '<div class="prereq-list">' + prereqLinks(node.prereqNodeIds) + '</div>' : '') +
              '</div>' + statusSelect(node, 'status-' + node.nodeId) + '</li>';
          }).join('') + '</ol></details>';
      }).join('') + '</div>';
  }

  function renderTrail(entry) {
    var node = activeNode(entry);
    var mode = effectiveMode(entry);
    var missing = node ? CSLab.roadmap.getMissingPrereqs(node.nodeId) : [];
    var domain = CSLab.getDomainById(entry.domainId);
    $('topicTrail').innerHTML = '<div class="topic-trail"><nav aria-label="面包屑"><a href="#overview">总览</a>' +
      '<span aria-hidden="true">/</span><a href="' + overviewHash(entry.domainId) + '">' + esc(domain?.name) +
      '</a><span aria-hidden="true">/</span><span aria-current="page">' + esc(entry.name) + '</span></nav>' +
      statusSelect(node, 'topicProgress') + '</div>' + (missing.length ?
        '<aside class="prereq-notice" aria-label="前置提醒"><strong>建议先掌握</strong><div class="prereq-list">' +
        prereqLinks(missing.map(function (prereq) { return prereq.nodeId; })) + '</div></aside>' : '') +
      (entry.submodes?.length ? '<nav class="topic-modes" aria-label="专题子模式">' +
        entry.submodes.map(function (item) {
          return '<a class="seg-btn' + (mode === item.key ? ' active' : '') + '" data-mode-link="' + esc(item.key) +
            '" href="' + topicHash(entry.id, item.key) + '"' + (mode === item.key ? ' aria-current="true"' : '') + '>' +
            esc(item.label) + '</a>';
        }).join('') + '</nav>' : '');
    var footer = $('topicRouteFooter');
    if (!node) { footer.replaceChildren(); return; }
    var nodes = CSLab.roadmap.getNodes();
    var offset = nodes.findIndex(function (item) { return item.nodeId === node.nodeId; });
    var previous = nodes[offset - 1];
    var next = nodes[offset + 1];
    footer.innerHTML = '<nav class="topic-route-nav" aria-label="相邻路线节点">' +
      (previous ? topicLink(previous.topicId, previous.targetSubmode, '← ' + previous.nodeId + ' ' + previous.title) : '<span></span>') +
      (next ? topicLink(next.topicId, next.targetSubmode, next.nodeId + ' ' + next.title + ' →') : '<a href="#roadmap">返回学习路线 →</a>') +
      '</nav>';
  }

  function renderTips(entry, detail) {
    var tips = detail?.microTips || (activeNode(entry)?.microTipIds || []).map(function (id) { return microTips[id]; }).filter(Boolean);
    return tips.map(function (tip) {
      return '<details class="micro-tip"><summary>' + esc(tip.title) + '</summary><p>' + esc(tip.summary) + '</p><ul>' +
        (tip.bullets || []).map(function (bullet) { return '<li>' + esc(bullet) + '</li>'; }).join('') +
        '</ul>' + (tip.codeHint ? '<pre><code>' + esc(tip.codeHint) + '</code></pre>' : '') + '</details>';
    }).join('');
  }

  function topicIntro(entry, topic) {
    var complexity = topic?.complexity;
    var labels = entry.kind === 'algo' ? { best: '最好时间', average: '平均时间', worst: '最坏时间', space: '辅助空间' } :
      { access: '随机访问', search: '元素查找', insert: '插入操作', delete: '删除操作', space: '空间复杂度' };
    var strip = complexity ? '<div class="complexity-strip">' + Object.keys(labels).map(function (key) {
      return '<div class="comp-item"><span class="comp-label">' + labels[key] + '</span>' +
        renderComplexityBadge(complexity[key]) + '</div>';
    }).join('') + '</div>' : '';
    var description = topic?.memoryModel || topic?.coreIdea;
    return '<section class="card"><span class="topic-category-pill">' +
      esc(entry.code + ' · ' + entry.category + ' · ' + difficultyLabel(entry, state.submode)) +
      '</span><h1 class="topic-title">' + esc(topic?.name || entry.name) + ' <span class="topic-en-sub">' + esc(topic?.enName || entry.enName) +
      '</span></h1><p class="topic-summary">' + esc(topic?.summary || entry.summary) + '</p>' + (description ?
        '<div class="memory-callout"><strong>' + (entry.kind === 'ds' ? '内存模型' : '核心思路') + '</strong> ' + esc(description) + '</div>' : '') +
      strip + (complexity?.note ? '<p class="comp-note">' + esc(complexity.note) + '</p>' : '') +
      (typeof complexity?.stable === 'boolean' ? '<span class="difficulty-chip">' + (complexity.stable ? '稳定排序' : '不稳定排序') + '</span>' : '') +
      (typeof complexity?.inPlace === 'boolean' ? ' <span class="difficulty-chip">' + (complexity.inPlace ? '原地排序' : '需要辅助空间') + '</span>' : '') +
      '</section>';
  }

  function buttonGroup(label, attr, choices, current) {
    return '<div class="segmented" role="group" aria-label="' + esc(label) + '">' + Object.entries(choices).map(function (choice) {
      return '<button type="button" class="seg-btn' + (current === choice[0] ? ' active' : '') + '" data-' + attr +
        '="' + choice[0] + '" aria-pressed="' + (current === choice[0]) + '">' + esc(choice[1]) + '</button>';
    }).join('') + '</div>';
  }

  function playbackMarkup() {
    return '<div class="playback-bar" id="playbackBar" aria-label="播放控制">' +
      buttonGroup('播放模式', 'play-mode', { auto: '自动播放', step: '单步执行' }, CSLab.getPlayMode()) +
      '<div class="playback-sub" id="autoSpeedGroup">' +
      buttonGroup('播放速度', 'speed', { slow: '慢', normal: '中', fast: '快' }, CSLab.getSpeed()) +
      '<button class="btn btn-sm" type="button" id="timelinePlay">播放</button></div>' +
      '<div class="step-controls hidden" id="stepCtrlGroup">' +
      '<button type="button" class="btn btn-sm" id="stepPrevBtn" aria-keyshortcuts="ArrowLeft">← 上一步</button>' +
      '<span class="step-counter" id="stepCounterLabel">就绪</span>' +
      '<button type="button" class="btn btn-sm" id="stepNextBtn" aria-keyshortcuts="ArrowRight">下一步 →</button></div>' +
      '<div class="timeline-controls hidden" id="timelineControls">' +
      '<button class="btn btn-sm" type="button" id="timelineReset">重置回放</button>' +
      '<input id="timelineSeek" type="range" min="0" max="0" value="0" aria-label="回放进度" disabled>' +
      '<output id="timelineLabel" for="timelineSeek"></output></div></div>';
  }

  function syncPlayback(snapshot) {
    var bar = $('playbackBar');
    if (!bar) return;
    var snap = snapshot || CSLab.getRunnerState();
    bar.querySelectorAll('[data-play-mode], [data-speed]').forEach(function (button) {
      var pressed = button.dataset.playMode === snap.playMode || button.dataset.speed === snap.speed;
      button.classList.toggle('active', pressed);
      button.setAttribute('aria-pressed', String(pressed));
    });
    var stepping = snap.playMode === 'step';
    $('autoSpeedGroup').classList.toggle('hidden', stepping);
    $('stepCtrlGroup').classList.toggle('hidden', !stepping);
    $('stepPrevBtn').disabled = !snap.canPrev;
    $('stepNextBtn').disabled = !snap.canNext;
    $('stepNextBtn').classList.toggle('btn-step-ready', snap.waitingNext);
    var label = snap.total && snap.cursor >= 0 ? '第 ' + snap.cursor + ' / ' + (snap.total - 1) + ' 步' : '就绪';
    $('stepCounterLabel').textContent = label;
    $('timelineControls').classList.toggle('hidden', !snap.canSeek);
    var seek = $('timelineSeek');
    seek.disabled = !snap.canSeek || !snap.total;
    seek.max = Math.max(0, snap.total - 1);
    seek.value = Math.max(0, snap.cursor);
    seek.setAttribute('aria-valuetext', label);
    $('timelineLabel').textContent = label;
    $('timelinePlay').textContent = snap.running ? '暂停' : '播放';
    $('timelinePlay').disabled = stepping || (snap.canSeek ? snap.total <= 1 : !snap.canNext && !snap.running);
    $('timelineReset').disabled = !snap.total;
  }

  function codePane(lang, model) {
    if (!model) return '';
    var python = lang === 'python';
    var template = Boolean(model.templateCode);
    var primary = state.code === 'primary';
    var raw = template ? model.templateCode : primary ? model.builtinCode : model.customCode;
    var caption = template ? '手写模板' : primary ? '标准库调用' : '手写原理实现';
    var header = template ? (model.underlyingHeaders || []).join(' · ') : [model.header, model.container].filter(Boolean).join(' · ');
    var notice = template ? '<p class="code-notice">' + esc(model.noStdlibNotice) + '</p>' : '';
    var apiTable = !template && primary && model.apis?.length ?
      '<div class="api-table-wrap"><table class="api-table"><thead><tr><th>常用方法 / API</th><th>功能说明</th><th>复杂度</th></tr></thead><tbody>' +
      model.apis.map(function (row) {
        var cells = Array.isArray(row) ? row : [row.api, row.desc, row.complexity];
        return '<tr><td><code>' + esc(cells[0]) + '</code></td><td>' + esc(cells[1]) + '</td><td><code>' +
          esc(cells[2]) + '</code></td></tr>';
      }).join('') + '</tbody></table></div>' : '';
    var ecosystem = model.ecosystemRef;
    var code = template && !primary ?
      (ecosystem ? '<p><strong>' + esc(ecosystem.library) + '</strong> <code>' + esc(ecosystem.apiHint) + '</code></p><p>' +
        esc(ecosystem.note) + '</p>' : '<p>此语言暂无生态库参考。</p>') :
      '<div class="code-box"><div class="code-box-bar"><span>' + caption + '</span><button class="copy-btn" type="button" data-copy="' +
      lang + '">复制代码</button></div><pre><code>' + CSLab.highlightCode(raw, lang) + '</code></pre></div>';
    return '<div class="lang-pane"><div class="lang-pane-head"><span class="lang-badge' + (python ? ' py' : '') + '">' +
      (python ? 'Python 3' : 'C++17') + '</span><span class="header-chip">' + esc(header) + '</span></div>' + notice + apiTable + code +
      ((template || primary) && model.tips?.length ? '<ul class="tips-list">' + model.tips.map(function (tip) {
        return '<li>' + esc(tip) + '</li>';
      }).join('') + '</ul>' : '') + '</div>';
  }

  function renderCode(topic) {
    var template = Boolean(topic.cpp?.templateCode || topic.python?.templateCode);
    var choices = template ? { primary: '手写模板' } : { primary: '现成包 / 头文件调用', secondary: '底层手写实现' };
    if (template && (topic.cpp?.ecosystemRef || topic.python?.ecosystemRef)) choices.secondary = '生态库参考';
    if (!Object.hasOwn(choices, state.code)) state.code = 'primary';
    $('codeControls').innerHTML = buttonGroup('编程语言视图', 'code-lang', { both: '双语并排', cpp: 'C++17', python: 'Python 3' }, state.lang) +
      buttonGroup('实现方式', 'code-impl', choices, state.code);
    var grid = $('codeGridHost');
    grid.className = 'code-grid' + (state.lang === 'both' ? ' split' : '');
    grid.innerHTML = ['cpp', 'python'].filter(function (lang) {
      return state.lang === 'both' || state.lang === lang;
    }).map(function (lang) { return codePane(lang, topic[lang]); }).join('');

    grid.querySelectorAll('[data-copy]').forEach(function (button) {
      button.addEventListener('click', function () {
        var model = topic[button.dataset.copy];
        var raw = model.templateCode || (state.code === 'primary' ? model.builtinCode : model.customCode);
        CSLab.copyText(raw).then(function (copied) {
          if (!button.isConnected) return;
          button.textContent = copied ? '已复制' : '复制失败';
          var timer = setTimeout(function () {
            button.textContent = '复制代码';
            copyTimers.delete(timer);
          }, 1400);
          copyTimers.add(timer);
        });
      });
    });
  }

  function guidedLesson(lesson, error) {
    if (!lesson) return error ? '<p class="loading-placeholder" role="status">' + esc(error) + '</p>' : '';
    return '<section class="card guided-lesson"><h2 class="section-title">专题讲解</h2>' +
      '<p>' + esc(lesson.concept) + '</p><div class="api-table-wrap"><table class="api-table">' +
      '<caption>方案对照（含备选做法）</caption><thead><tr><th scope="col">实现或方法</th><th scope="col">主要代价</th>' +
      '<th scope="col">适用条件与取舍</th></tr></thead><tbody>' + lesson.implementations.map(function (row) {
        return '<tr><th scope="row">' + esc(row.name) + '</th><td>' + esc(row.cost) + '</td><td>' + esc(row.tradeoff) + '</td></tr>';
      }).join('') + '</tbody></table></div><h3>' + esc(lesson.exercise.title) + '</h3><p>' + esc(lesson.exercise.prompt) +
      '</p><details class="micro-tip worked-solution"><summary>先自己推一遍，再看解题步骤</summary><ol>' + lesson.exercise.steps.map(function (step) { return '<li>' + esc(step) + '</li>'; }).join('') +
      '</ol></details><h3>自测</h3>' + lesson.checks.map(function (check) {
        return '<details class="micro-tip"><summary>' + esc(check.question) + '</summary><p>' + esc(check.answer) + '</p></details>';
      }).join('') + '</section>';
  }

  function scenarios(topic) {
    return '<section class="card"><h2 class="section-title">常见应用场景</h2><div class="scenarios-grid">' +
      (topic.scenarios || []).map(function (item) {
        return '<article class="scenario-card"><div class="scenario-head"><strong class="scenario-title">' + esc(item.title) +
          '</strong><span class="scenario-tag">' + esc(item.tag) + '</span></div><p class="scenario-why">' + esc(item.why) +
          '</p><p class="scenario-ex"><strong>实例</strong> ' + esc(item.example) + '</p></article>';
      }).join('') + '</div></section><section class="card"><h2 class="section-title">速记与避坑</h2><div class="takeaway-grid">' +
      '<div class="takeaway-box"><h3>核心记忆</h3><p>' + esc(topic.keyTakeaway) + '</p></div>' +
      '<div class="pitfall-box"><h3>常见易错点</h3><ul>' + (topic.pitfalls || []).map(function (item) {
        return '<li>' + esc(item) + '</li>';
      }).join('') + '</ul></div></div></section>';
  }

  function topicMatrices(entry) {
    var matrices = CSLab.getComparisonMatrices().filter(function (matrix) {
      return matrix.id !== 'ds-overview' && matrix.rows.some(function (row) { return row.topicId === entry.id; });
    });
    if (entry.kind === 'ds') matrices.unshift(CSLab.getComparisonMatrixById('ds-overview'));
    return matrices.filter(Boolean).map(matrixHtml).join('');
  }

  function pendingMarkup(entry, retry, message) {
    return '<section class="card topic-placeholder"><h2>建设中（' + esc(entry.milestone) + '）</h2><p>' +
      esc(message || '专题实验与代码将在对应阶段开放。') + '</p>' +
      (retry ? '<button type="button" class="btn btn-sm" id="retryBundle">重试加载</button>' : '') + '</section>';
  }

  function renderTopic(entry, loaded) {
    var mode = effectiveMode(entry);
    var topic = loaded.topic;
    var modeDetail = topic?.submodeDetails?.[mode];
    if (modeDetail) topic = Object.assign({}, topic, modeDetail);
    renderedDetail = topic;
    var pendingMode = topic?.pendingSubmodes?.includes(mode);
    var stage = !topic ? pendingMarkup(entry, Boolean(loaded.error)) : pendingMode ?
      pendingMarkup(entry, false, '当前子模式的实验将在对应阶段开放。页面下方保留已有代码与应用场景。') :
      '<section class="card"><div class="section-header"><h2 class="section-title">' +
      (entry.kind === 'algo' ? '算法交互实验' : '交互演示与存储原理') + '</h2>' + playbackMarkup() +
      '</div><div id="vizMountHost"></div></section>';
    workspace.innerHTML = '<div id="topicTrail"></div>' + renderTips(entry, topic) + topicIntro(entry, topic) + guidedLesson(topic?.lesson || loaded.guide, loaded.guideError) + stage +
      (topic ? '<section class="card"><h2 class="section-title">C++ 与 Python 实现</h2><div id="codeControls" class="code-controls"></div>' +
        '<div id="codeGridHost"></div></section>' + scenarios(topic) : '') +
      topicMatrices(entry) + '<div id="topicRouteFooter"></div>';
    renderTrail(entry);
    if (topic) renderCode(topic);
    var host = $('vizMountHost');
    if (host && loaded.mount) {
      activeViz = loaded.mount(host, {
        topic: topic, initialSubmode: mode, playbackBarEl: $('playbackBar'),
        primitives: CSLab.primitives, validator: CSLab.validator, createTimelinePlayer: CSLab.createTimelinePlayer,
        createRunner: CSLab.createRunner, navigateToTopic: CSLab.navigateToTopic,
        onSubmodeChange: function (submode) { syncSubmode(entry, submode); },
        escapeHtml: esc, createSvgEl: CSLab.createSvgEl
      });
    } else if (host) {
      host.innerHTML = '<div class="viz-stage">该专题暂无交互演示。</div>';
    }
    syncPlayback();
  }

  function syncSubmode(entry, submode) {
    if (!entry.submodes?.some(function (item) { return item.key === submode; }) || state.topicId !== entry.id) return;
    state.submode = submode;
    routeHash = topicHash(entry.id, submode);
    replaceHash(routeHash);
    renderSidebar();
    renderTrail(entry);
  }

  function renderLoadError(entry, error) {
    workspace.innerHTML = '<div id="topicTrail"></div>' + topicIntro(entry) + '<section class="card topic-placeholder">' +
      '<h2>暂时无法加载专题</h2><p role="status">' + esc(error.message) + '</p>' +
      '<button type="button" class="btn btn-sm" id="retryBundle">重试加载</button></section><div id="topicRouteFooter"></div>';
    renderTrail(entry);
  }

  function loadTopic(entry, retry, focusMode) {
    var current = ++generation;
    workspace.innerHTML = '<div id="topicTrail"></div>' + topicIntro(entry) +
      '<p class="loading-placeholder" role="status">正在加载专题…</p><div id="topicRouteFooter"></div>';
    renderTrail(entry);
    function isCurrent() { return current === generation && global.location.hash === routeHash; }
    var loading = retry ? CSLab.loader.retryBundle(entry.bundleId).then(function () {
      return CSLab.loader.ensureTopic(entry.id);
    }) : CSLab.loader.ensureTopic(entry.id);
    loading.then(function (data) {
      if (!isCurrent()) return;
      renderTopic(entry, data);
      if (focusMode) workspace.querySelector('[data-mode-link][aria-current]')?.focus({ preventScroll: true });
    }).catch(function (error) {
      if (!isCurrent()) return;
      destroyVisualizer();
      if (error.code === 'SCRIPT_UNAVAILABLE' && CSLab.loader.isDeferredTopic(entry)) {
        renderTopic(entry, { topic: null, error: error });
      }
      else renderLoadError(entry, error);
    });
  }

  function route(focusMode) {
    var next = parseRoute(global.location.hash) || parseRoute('#overview');
    if (next.hash !== global.location.hash) replaceHash(next.hash);
    if (next.hash === routeHash) return;
    var preserveScroll = state.view === 'topic' && next.topicId === state.topicId;
    if (state.domainId !== next.domainId) state.category = 'all';
    routeHash = next.hash;
    generation += 1;
    destroyVisualizer();
    Object.assign(state, next);
    setDrawer(false);
    renderTopbar();
    renderSidebar();
    if (state.view === 'overview') renderOverview();
    else if (state.view === 'roadmap') renderRoadmap();
    else loadTopic(CSLab.getTopicIndexEntry(state.topicId), false, focusMode);
    if (!preserveScroll) global.scrollTo(0, 0);
  }

  function refreshFilters() {
    renderSidebar();
    if (state.view === 'overview') renderOverview();
  }

  function syncTheme() {
    var dark = CSLab.getTheme() === 'dark';
    $('themeIcon').textContent = dark ? '☀' : '☾';
    $('themeLabel').textContent = dark ? '浅色' : '深色';
    $('themeToggleBtn').setAttribute('aria-pressed', String(dark));
  }

  function onWorkspaceClick(event) {
    var target = event.target.closest('button, [data-row-href], [data-mode-link]');
    if (!target) return;
    if (target.dataset.rowHref) {
      if (!event.target.closest('a') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
          !global.getSelection()?.toString()) global.location.hash = target.dataset.rowHref;
      return;
    }
    if (target.dataset.modeLink) {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        replaceHash(target.getAttribute('href'));
        route(true);
      }
      return;
    }
    if (target.dataset.codeLang || target.dataset.codeImpl) {
      var lang = target.dataset.codeLang;
      var impl = target.dataset.codeImpl;
      if (lang) state.lang = lang;
      if (impl) state.code = impl;
      renderCode(renderedDetail);
      $('codeControls').querySelector(lang ? '[data-code-lang="' + lang + '"]' : '[data-code-impl="' + impl + '"]')?.focus();
      return;
    }
    if (target.dataset.playMode) CSLab.setPlayMode(target.dataset.playMode);
    if (target.dataset.speed) CSLab.setSpeed(target.dataset.speed);
    switch (target.id) {
      case 'stepPrevBtn': CSLab.stepPrev(); break;
      case 'stepNextBtn': CSLab.stepNext(); break;
      case 'timelinePlay': if (CSLab.getRunnerState().running) CSLab.pause(); else CSLab.play(); break;
      case 'timelineReset': CSLab.reset(); break;
      case 'retryBundle':
        destroyVisualizer();
        loadTopic(CSLab.getTopicIndexEntry(state.topicId), true);
        break;
      case 'resetProgress':
        if (global.confirm('确定清空全部学习进度？所有节点将恢复为未开始。')) CSLab.progress.resetAll();
        break;
    }
  }

  function bindEvents() {
    $('themeToggleBtn').addEventListener('click', function () {
      CSLab.setTheme(CSLab.getTheme() === 'dark' ? 'light' : 'dark');
      syncTheme();
    });
    $('sidebarToggleBtn').addEventListener('click', function () {
      var open = !$('sidebar').classList.contains('open');
      setDrawer(open);
      if (open) $('topicSearch').focus();
    });
    $('sidebarBackdrop').addEventListener('click', function () { setDrawer(false); $('sidebarToggleBtn').focus(); });
    $('sidebar').addEventListener('click', function (event) {
      if (event.target.closest('a')) setDrawer(false);
    });
    $('sidebarView').addEventListener('click', function (event) {
      var button = event.target.closest('[data-sidebar-view]');
      if (!button) return;
      state.sidebarView = button.dataset.sidebarView;
      renderSidebar();
    });
    $('topicSearch').addEventListener('input', function (event) {
      state.searchQuery = event.target.value;
      refreshFilters();
    });
    $('clearSearchBtn').addEventListener('click', function () {
      state.searchQuery = '';
      refreshFilters();
      $('topicSearch').focus();
    });
    $('sidebarDifficulty').addEventListener('change', function (event) {
      state.difficulty = event.target.value;
      refreshFilters();
    });
    $('sidebarProgress').addEventListener('change', function (event) {
      state.progress = event.target.value;
      refreshFilters();
    });
    workspace.addEventListener('change', function (event) {
      var target = event.target;
      if (target.dataset.nodeStatus) CSLab.progress.setStatus(target.dataset.nodeStatus, target.value);
      var filter = { overviewCategory: 'category', overviewDifficulty: 'difficulty', overviewProgress: 'progress' }[target.id];
      if (filter) {
        state[filter] = target.value;
        refreshFilters();
        $(target.id).focus();
      }
    });
    workspace.addEventListener('input', function (event) {
      if (event.target.id === 'timelineSeek') CSLab.seekTo(Number(event.target.value));
    });
    workspace.addEventListener('click', onWorkspaceClick);
    CSLab.progress.onProgressChange(function () {
      var focus = document.activeElement?.id;
      renderSidebar();
      if (state.view === 'roadmap') {
        openStages = new Set(Array.from(workspace.querySelectorAll('[data-stage][open]'), function (stage) { return stage.dataset.stage; }));
        renderRoadmap();
      } else if (state.view === 'overview') {
        renderOverview();
      } else if ($('topicTrail')) {
        renderTrail(CSLab.getTopicIndexEntry(state.topicId));
      }
      if (focus) $(focus)?.focus({ preventScroll: true });
    });
    CSLab.onRunnerStateChange(syncPlayback);
    global.addEventListener('hashchange', function () { route(false); });
    global.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && $('sidebar').classList.contains('open')) {
        setDrawer(false);
        $('sidebarToggleBtn').focus();
      }
      if (state.view !== 'topic' || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
          event.target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName)) return;
      if (event.key === 'ArrowLeft' && CSLab.stepPrev()) event.preventDefault();
      if (event.key === 'ArrowRight' && CSLab.stepNext()) event.preventDefault();
    });
  }

  function init() {
    workspace = $('workspace');
    if (!workspace) return;
    CSLab.initPreferences();
    syncTheme();
    bindEvents();
    route(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);

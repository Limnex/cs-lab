(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  var uiState = {
    domainId: 'data-structures',
    topicId: null,
    searchQuery: '',
    codeLangMode: 'both',    // 'cpp' | 'python' | 'both'
    codeImplMode: 'builtin', // 'builtin' | 'custom'
    overviewCategory: 'all'
  };

  var activeVizHandle = null;
  var unsubscribeRunner = null;

  var dom = {};

  function cacheDom() {
    dom.domainTabs = document.getElementById('domainTabs');
    dom.themeToggleBtn = document.getElementById('themeToggleBtn');
    dom.themeIcon = document.getElementById('themeIcon');
    dom.themeLabel = document.getElementById('themeLabel');
    dom.sidebar = document.getElementById('sidebar');
    dom.sidebarBackdrop = document.getElementById('sidebarBackdrop');
    dom.sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
    dom.topicSearch = document.getElementById('topicSearch');
    dom.clearSearchBtn = document.getElementById('clearSearchBtn');
    dom.overviewNavBtn = document.getElementById('overviewNavBtn');
    dom.topicCountBadge = document.getElementById('topicCountBadge');
    dom.sidebarNav = document.getElementById('sidebarNav');
    dom.workspace = document.getElementById('workspace');
    dom.brandHomeLink = document.getElementById('brandHomeLink');
  }

  function closeMobileSidebar() {
    if (dom.sidebar) dom.sidebar.classList.remove('open');
    if (dom.sidebarBackdrop) dom.sidebarBackdrop.classList.remove('open');
  }

  function destroyActiveVisualizer() {
    if (unsubscribeRunner) {
      unsubscribeRunner();
      unsubscribeRunner = null;
    }
    if (activeVizHandle && typeof activeVizHandle.destroy === 'function') {
      try {
        activeVizHandle.destroy();
      } catch (e) { /* ignore */ }
    }
    activeVizHandle = null;
  }

  function syncThemeUI() {
    var theme = CSLab.getTheme();
    if (dom.themeIcon) dom.themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
    if (dom.themeLabel) dom.themeLabel.textContent = theme === 'dark' ? '浅色' : '深色';
  }

  function syncPlaybackUI(snap) {
    var bar = document.getElementById('playbackBar');
    if (!bar) return;
    var s = snap || CSLab.getRunnerState();
    var isStep = s.playMode === 'step';

    var modeSeg = document.getElementById('playModeSeg');
    if (modeSeg) {
      modeSeg.querySelectorAll('.seg-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-mode') === s.playMode);
      });
    }

    var autoGrp = document.getElementById('autoSpeedGroup');
    var stepGrp = document.getElementById('stepCtrlGroup');
    if (autoGrp) autoGrp.classList.toggle('hidden', isStep);
    if (stepGrp) stepGrp.classList.toggle('hidden', !isStep);

    var speedSeg = document.getElementById('labSpeedSeg');
    if (speedSeg) {
      speedSeg.querySelectorAll('.seg-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-speed') === s.speed);
      });
    }

    var prevBtn = document.getElementById('stepPrevBtn');
    var nextBtn = document.getElementById('stepNextBtn');
    var counterEl = document.getElementById('stepCounterLabel');
    if (prevBtn) prevBtn.disabled = !s.canPrev;
    if (nextBtn) {
      nextBtn.disabled = !s.canNext;
      nextBtn.classList.toggle('btn-step-ready', Boolean(s.waitingNext && s.canNext));
    }
    if (counterEl) {
      if (s.total <= 0 || s.cursor < 0) {
        counterEl.textContent = '就绪';
      } else if (s.running) {
        counterEl.textContent = '第 ' + s.cursor + ' 步…';
      } else {
        counterEl.textContent = '第 ' + s.cursor + ' / ' + Math.max(0, s.total - 1) + ' 步';
      }
    }
  }

  function renderDomainTabs() {
    if (!dom.domainTabs) return;
    var domains = CSLab.getDomains();
    var html = domains.map(function (d) {
      var isActive = d.id === uiState.domainId;
      return (
        '<button type="button" class="domain-tab' + (isActive ? ' active' : '') + '" data-domain="' + CSLab.escapeHtml(d.id) + '">' +
        '<span>' + CSLab.escapeHtml(d.icon || '📘') + '</span>' +
        '<span>' + CSLab.escapeHtml(d.name) + '</span>' +
        '</button>'
      );
    }).join('');
    html += '<span class="domain-ext-pill" title="已预留 modules/ 目录扩展接口，后续可无缝添加算法、网络等知识模块">+ 算法/更多模块可扩展</span>';
    dom.domainTabs.innerHTML = html;

    dom.domainTabs.querySelectorAll('.domain-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var did = btn.getAttribute('data-domain');
        if (did && did !== uiState.domainId) {
          uiState.domainId = did;
          uiState.topicId = null;
          uiState.overviewCategory = 'all';
          global.location.hash = '#overview';
          renderAll();
        } else if (!uiState.topicId) {
          renderAll();
        } else {
          navigateToOverview();
        }
      });
    });
  }

  function filterTopics(topics, query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(function (t) {
      var haystack = [
        t.name,
        t.enName,
        t.category,
        t.summary,
        t.keyTakeaway
      ].concat((t.scenarios || []).map(function (s) { return s.title + ' ' + s.tag; })).join(' ').toLowerCase();
      return haystack.indexOf(q) >= 0;
    });
  }

  function renderSidebar() {
    var allTopics = CSLab.getTopics(uiState.domainId);
    if (dom.topicCountBadge) {
      dom.topicCountBadge.textContent = String(allTopics.length);
    }
    if (dom.overviewNavBtn) {
      dom.overviewNavBtn.classList.toggle('active', !uiState.topicId);
    }

    var filtered = filterTopics(allTopics, uiState.searchQuery);
    if (!filtered.length) {
      dom.sidebarNav.innerHTML = '<div style="padding:18px 12px;color:var(--text-muted);font-size:12.5px;">未找到匹配的知识点，请尝试更换关键词。</div>';
      return;
    }

    var groups = [];
    var groupMap = {};
    filtered.forEach(function (t) {
      var cat = t.category || '其他';
      if (!groupMap[cat]) {
        groupMap[cat] = [];
        groups.push({ name: cat, items: groupMap[cat] });
      }
      groupMap[cat].push(t);
    });

    var html = groups.map(function (g) {
      var itemsHtml = g.items.map(function (t) {
        var isActive = uiState.topicId === t.id;
        return (
          '<button type="button" class="nav-topic-btn' + (isActive ? ' active' : '') + '" data-topic-id="' + CSLab.escapeHtml(t.id) + '">' +
            '<span class="nav-topic-main">' +
              '<span class="nav-topic-name">' + CSLab.escapeHtml(t.name) + '</span>' +
              '<span class="nav-topic-en">' + CSLab.escapeHtml(t.enName || '') + '</span>' +
            '</span>' +
            '<span class="nav-topic-badge">' + CSLab.escapeHtml(t.badge || '') + '</span>' +
          '</button>'
        );
      }).join('');

      return (
        '<div class="nav-group">' +
          '<div class="nav-group-title"><span>' + CSLab.escapeHtml(g.name) + '</span><span>' + g.items.length + '</span></div>' +
          itemsHtml +
        '</div>'
      );
    }).join('');

    dom.sidebarNav.innerHTML = html;

    dom.sidebarNav.querySelectorAll('.nav-topic-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tid = btn.getAttribute('data-topic-id');
        navigateToTopic(tid);
        closeMobileSidebar();
      });
    });
  }

  function renderComplexityBadge(comp) {
    if (!comp) return '<span class="comp-badge comp-ok">-</span>';
    var lvl = comp.level || 'ok';
    return '<span class="comp-badge comp-' + CSLab.escapeHtml(lvl) + '">' + CSLab.escapeHtml(comp.text) + '</span>';
  }

  function renderOverviewPage() {
    destroyActiveVisualizer();
    var domain = CSLab.getDomainById(uiState.domainId);
    var allTopics = CSLab.getTopics(uiState.domainId);

    var categories = [];
    allTopics.forEach(function (t) {
      if (categories.indexOf(t.category) < 0) categories.push(t.category);
    });

    var tableTopics = uiState.overviewCategory === 'all'
      ? allTopics
      : allTopics.filter(function (t) { return t.category === uiState.overviewCategory; });

    var quickCardsHtml = allTopics.map(function (t) {
      return (
        '<button type="button" class="quick-card" data-jump-topic="' + CSLab.escapeHtml(t.id) + '">' +
          '<div class="quick-card-top">' +
            '<strong>' + CSLab.escapeHtml(t.name) + '</strong>' +
            '<span class="comp-badge comp-' + CSLab.escapeHtml((t.complexity && t.complexity.search && t.complexity.search.level) || 'ok') + '">' + CSLab.escapeHtml(t.badge || '') + '</span>' +
          '</div>' +
          '<span class="en">' + CSLab.escapeHtml(t.enName || '') + ' · ' + CSLab.escapeHtml(t.category || '') + '</span>' +
          '<p>' + CSLab.escapeHtml(t.summary) + '</p>' +
        '</button>'
      );
    }).join('');

    var catPillsHtml = ['all'].concat(categories).map(function (cat) {
      var label = cat === 'all' ? '全部分类 (' + allTopics.length + ')' : cat;
      var active = uiState.overviewCategory === cat;
      return '<button type="button" class="seg-btn' + (active ? ' active' : '') + '" data-cat-filter="' + CSLab.escapeHtml(cat) + '">' + CSLab.escapeHtml(label) + '</button>';
    }).join('');

    var tableRowsHtml = tableTopics.map(function (t) {
      var c = t.complexity || {};
      return (
        '<tr data-jump-topic="' + CSLab.escapeHtml(t.id) + '">' +
          '<td><strong>' + CSLab.escapeHtml(t.name) + '</strong><div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);">' + CSLab.escapeHtml(t.enName || '') + '</div></td>' +
          '<td>' + CSLab.escapeHtml(t.category || '') + '</td>' +
          '<td>' + renderComplexityBadge(c.access) + '</td>' +
          '<td>' + renderComplexityBadge(c.search) + '</td>' +
          '<td>' + renderComplexityBadge(c.insert) + '</td>' +
          '<td>' + renderComplexityBadge(c.delete) + '</td>' +
          '<td>' + renderComplexityBadge(c.space) + '</td>' +
          '<td style="font-size:12px;color:var(--text-secondary);">' + CSLab.escapeHtml(t.keyTakeaway || '') + '</td>' +
        '</tr>'
      );
    }).join('');

    var matrixHtml = ((domain && domain.decisionMatrix) || []).map(function (item) {
      var picksHtml = (item.picks || []).map(function (p) {
        return '<button type="button" class="decision-link-btn" data-jump-topic="' + CSLab.escapeHtml(p.id) + '">' + CSLab.escapeHtml(p.label) + ' →</button>';
      }).join('');
      return (
        '<div class="decision-card">' +
          '<div class="decision-need">💡 ' + CSLab.escapeHtml(item.need) + '</div>' +
          '<div class="decision-pick">' + picksHtml + '</div>' +
          '<div class="decision-reason">' + CSLab.escapeHtml(item.reason) + '</div>' +
        '</div>'
      );
    }).join('');

    dom.workspace.innerHTML = (
      '<section class="hero-banner">' +
        '<h1>' + CSLab.escapeHtml((domain && domain.icon ? domain.icon + ' ' : '') + (domain ? domain.name : '知识库') + ' · 横向对比与选型指南') + '</h1>' +
        '<p>' + CSLab.escapeHtml((domain && domain.description) || '') + '</p>' +
        '<div class="quick-cards">' + quickCardsHtml + '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="section-header">' +
          '<div>' +
            '<h2 class="section-title">📊 时间与空间复杂度总表</h2>' +
            '<div class="section-sub">点击任意一行即可进入该结构的交互实验室与 C++ / Python 代码实现</div>' +
          '</div>' +
          '<div class="segmented" id="overviewCatFilter">' + catPillsHtml + '</div>' +
        '</div>' +
        '<div class="overview-table-wrap">' +
          '<table class="overview-table">' +
            '<thead>' +
              '<tr>' +
                '<th>数据结构</th><th>分类</th><th>访问</th><th>查找</th><th>插入</th><th>删除</th><th>空间</th><th>一句话速记</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' + tableRowsHtml + '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="section-header">' +
          '<div>' +
            '<h2 class="section-title">🧭 遇到问题选哪种？常见场景决策矩阵</h2>' +
            '<div class="section-sub">从实际编程需求出发，快速定位最合适的数据结构</div>' +
          '</div>' +
        '</div>' +
        '<div class="decision-grid">' + matrixHtml + '</div>' +
      '</section>'
    );

    dom.workspace.querySelectorAll('[data-jump-topic]').forEach(function (el) {
      el.addEventListener('click', function () {
        var tid = el.getAttribute('data-jump-topic');
        if (tid) navigateToTopic(tid);
      });
    });

    var filterGroup = document.getElementById('overviewCatFilter');
    if (filterGroup) {
      filterGroup.querySelectorAll('[data-cat-filter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          uiState.overviewCategory = btn.getAttribute('data-cat-filter') || 'all';
          renderOverviewPage();
        });
      });
    }
  }

  function renderLangPane(langKey, langData) {
    if (!langData) return '';
    var isPy = langKey === 'python';
    var badgeText = isPy ? 'Python 3' : 'C++ (C++17)';
    var isBuiltin = uiState.codeImplMode === 'builtin';
    var rawCode = isBuiltin ? langData.builtinCode : langData.customCode;
    var highlighted = CSLab.highlightCode(rawCode, langKey);
    var copyId = 'copy-' + langKey + '-' + (isBuiltin ? 'builtin' : 'custom');

    var apisHtml = '';
    if (isBuiltin && Array.isArray(langData.apis) && langData.apis.length) {
      var rows = langData.apis.map(function (row) {
        return (
          '<tr>' +
            '<td><code>' + CSLab.escapeHtml(row[0]) + '</code></td>' +
            '<td>' + CSLab.escapeHtml(row[1]) + '</td>' +
            '<td><code>' + CSLab.escapeHtml(row[2]) + '</code></td>' +
          '</tr>'
        );
      }).join('');
      apisHtml = (
        '<div class="api-table-wrap">' +
          '<table class="api-table">' +
            '<thead><tr><th>常用方法 / API</th><th>功能说明</th><th>复杂度</th></tr></thead>' +
            '<tbody>' + rows + '</tbody>' +
          '</table>' +
        '</div>'
      );
    }

    var tipsHtml = '';
    if (isBuiltin && Array.isArray(langData.tips) && langData.tips.length) {
      tipsHtml = (
        '<ul class="tips-list">' +
          langData.tips.map(function (tip) {
            return '<li>' + CSLab.escapeHtml(tip) + '</li>';
          }).join('') +
        '</ul>'
      );
    }

    return (
      '<div class="lang-pane">' +
        '<div class="lang-pane-head">' +
          '<span class="lang-badge' + (isPy ? ' py' : '') + '">' + badgeText + '</span>' +
          '<span class="header-chip">' + CSLab.escapeHtml((langData.header || '') + ' · ' + (langData.container || '')) + '</span>' +
        '</div>' +
        apisHtml +
        '<div class="code-box">' +
          '<div class="code-box-bar">' +
            '<span>' + (isBuiltin ? '标准库 / 头文件直接调用' : '底层原理手写实现（教学版）') + '</span>' +
            '<button type="button" class="copy-btn" data-copy-target="' + copyId + '">复制代码</button>' +
          '</div>' +
          '<pre><code id="' + copyId + '">' + highlighted + '</code></pre>' +
        '</div>' +
        tipsHtml +
      '</div>'
    );
  }

  function renderCodeGrid(topic) {
    var host = document.getElementById('codeGridHost');
    if (!host) return;
    var mode = uiState.codeLangMode;
    host.className = 'code-grid' + (mode === 'both' ? ' split' : '');

    var html = '';
    if (mode === 'cpp' || mode === 'both') {
      html += renderLangPane('cpp', topic.cpp);
    }
    if (mode === 'python' || mode === 'both') {
      html += renderLangPane('python', topic.python);
    }
    host.innerHTML = html;

    host.querySelectorAll('.copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var langKey = btn.getAttribute('data-copy-target').indexOf('python') >= 0 ? 'python' : 'cpp';
        var langObj = topic[langKey];
        var raw = uiState.codeImplMode === 'builtin' ? langObj.builtinCode : langObj.customCode;
        CSLab.copyText(raw).then(function () {
          var old = btn.textContent;
          btn.textContent = '已复制 ✓';
          setTimeout(function () { btn.textContent = old; }, 1400);
        });
      });
    });
  }

  function renderTopicPage(topic) {
    destroyActiveVisualizer();

    var c = topic.complexity || {};
    var compItems = [
      { label: '随机访问 (Access)', data: c.access },
      { label: '元素查找 (Search)', data: c.search },
      { label: '插入操作 (Insert)', data: c.insert },
      { label: '删除操作 (Delete)', data: c.delete },
      { label: '空间复杂度 (Space)', data: c.space }
    ].map(function (item) {
      return (
        '<div class="comp-item">' +
          '<span class="comp-label">' + item.label + '</span>' +
          renderComplexityBadge(item.data) +
        '</div>'
      );
    }).join('');

    var scenariosHtml = (topic.scenarios || []).map(function (s) {
      return (
        '<div class="scenario-card">' +
          '<div class="scenario-head">' +
            '<span class="scenario-title">' + CSLab.escapeHtml(s.title) + '</span>' +
            '<span class="scenario-tag">' + CSLab.escapeHtml(s.tag || '应用') + '</span>' +
          '</div>' +
          '<div class="scenario-why"><strong>为何选它：</strong>' + CSLab.escapeHtml(s.why) + '</div>' +
          '<div class="scenario-ex"><strong>常见实例：</strong>' + CSLab.escapeHtml(s.example) + '</div>' +
        '</div>'
      );
    }).join('');

    var pitfallsHtml = (topic.pitfalls || []).map(function (p) {
      return '<li>' + CSLab.escapeHtml(p) + '</li>';
    }).join('');

    dom.workspace.innerHTML = (
      '<section class="card">' +
        '<div class="topic-hero-top">' +
          '<div>' +
            '<span class="topic-category-pill">' + CSLab.escapeHtml(topic.category || '数据结构') + '</span>' +
            '<h1 class="topic-title">' + CSLab.escapeHtml(topic.name) +
              '<span class="topic-en-sub">' + CSLab.escapeHtml(topic.enName || '') + '</span>' +
            '</h1>' +
            '<p class="topic-summary">' + CSLab.escapeHtml(topic.summary || '') + '</p>' +
          '</div>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="backOverviewBtn">← 返回复杂度总表</button>' +
        '</div>' +

        '<div class="memory-callout">' +
          '<strong>💾 存储形式与内存模型：</strong>' + CSLab.escapeHtml(topic.memoryModel || '') +
        '</div>' +

        '<div class="complexity-strip">' + compItems + '</div>' +
        (c.note ? '<div class="comp-note">ℹ️ ' + CSLab.escapeHtml(c.note) + '</div>' : '') +
      '</section>' +

      '<section class="card">' +
        '<div class="section-header">' +
          '<div>' +
            '<h2 class="section-title">🧪 交互演示与存储原理实验室</h2>' +
            '<div class="section-sub">支持自动播放（慢/中/快）或单步执行（← 上一步 / 下一步 → 逐帧精读）</div>' +
          '</div>' +
          '<div class="playback-bar" id="playbackBar">' +
            '<div class="segmented" id="playModeSeg" role="group" aria-label="播放模式">' +
              '<button type="button" class="seg-btn" data-mode="auto">自动播放</button>' +
              '<button type="button" class="seg-btn" data-mode="step">单步执行</button>' +
            '</div>' +
            '<div class="playback-sub" id="autoSpeedGroup">' +
              '<div class="segmented" id="labSpeedSeg" role="group" aria-label="自动播放速度">' +
                '<button type="button" class="seg-btn" data-speed="slow" title="慢速：每步约 3 秒">慢</button>' +
                '<button type="button" class="seg-btn" data-speed="normal" title="中速：每步约 1.5 秒">中</button>' +
                '<button type="button" class="seg-btn" data-speed="fast" title="快速：每步约 0.6 秒">快</button>' +
              '</div>' +
            '</div>' +
            '<div class="step-controls hidden" id="stepCtrlGroup">' +
              '<button type="button" class="btn btn-sm" id="stepPrevBtn" title="回退到上一步 (快捷键 ←)">⏮ 上一步</button>' +
              '<span class="step-counter" id="stepCounterLabel">就绪</span>' +
              '<button type="button" class="btn btn-sm" id="stepNextBtn" title="执行下一步 (快捷键 →)">下一步 ⏭</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="vizMountHost"></div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="section-header">' +
          '<div>' +
            '<h2 class="section-title">💻 C++ 与 Python 实现对照</h2>' +
            '<div class="section-sub">支持单语言查看或双语并排对比，同时覆盖标准库/头文件调用与底层手写实现</div>' +
          '</div>' +
        '</div>' +
        '<div class="code-controls">' +
          '<div class="segmented" id="codeLangSeg" role="group" aria-label="编程语言视图">' +
            '<button type="button" class="seg-btn' + (uiState.codeLangMode === 'cpp' ? ' active' : '') + '" data-lang="cpp">C++ (C++17)</button>' +
            '<button type="button" class="seg-btn' + (uiState.codeLangMode === 'python' ? ' active' : '') + '" data-lang="python">Python 3</button>' +
            '<button type="button" class="seg-btn' + (uiState.codeLangMode === 'both' ? ' active' : '') + '" data-lang="both">双语并排对比</button>' +
          '</div>' +
          '<div class="segmented" id="codeImplSeg" role="group" aria-label="实现方式切换">' +
            '<button type="button" class="seg-btn' + (uiState.codeImplMode === 'builtin' ? ' active' : '') + '" data-impl="builtin">现成包 / 头文件调用</button>' +
            '<button type="button" class="seg-btn' + (uiState.codeImplMode === 'custom' ? ' active' : '') + '" data-impl="custom">底层手写实现</button>' +
          '</div>' +
        '</div>' +
        '<div id="codeGridHost"></div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="section-header">' +
          '<div>' +
            '<h2 class="section-title">🚀 常见工程与算法应用场景</h2>' +
            '<div class="section-sub">理解“为什么是它”，建立问题到数据结构的映射直觉</div>' +
          '</div>' +
        '</div>' +
        '<div class="scenarios-grid">' + scenariosHtml + '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="section-header">' +
          '<h2 class="section-title">📌 初学者速记与高频避坑</h2>' +
        '</div>' +
        '<div class="takeaway-grid">' +
          '<div class="takeaway-box">' +
            '<h4>💡 一句话记住它</h4>' +
            '<p style="margin:0;font-size:13.5px;font-weight:600;">' + CSLab.escapeHtml(topic.keyTakeaway || '') + '</p>' +
          '</div>' +
          '<div class="pitfall-box">' +
            '<h4>⚠️ 初学者高频易错点</h4>' +
            '<ul>' + pitfallsHtml + '</ul>' +
          '</div>' +
        '</div>' +
      '</section>'
    );

    var backBtn = document.getElementById('backOverviewBtn');
    if (backBtn) {
      backBtn.addEventListener('click', navigateToOverview);
    }

    var langSeg = document.getElementById('codeLangSeg');
    if (langSeg) {
      langSeg.querySelectorAll('.seg-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          uiState.codeLangMode = btn.getAttribute('data-lang');
          langSeg.querySelectorAll('.seg-btn').forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
          renderCodeGrid(topic);
        });
      });
    }

    var implSeg = document.getElementById('codeImplSeg');
    if (implSeg) {
      implSeg.querySelectorAll('.seg-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          uiState.codeImplMode = btn.getAttribute('data-impl');
          implSeg.querySelectorAll('.seg-btn').forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
          renderCodeGrid(topic);
        });
      });
    }

    renderCodeGrid(topic);

    var modeSeg = document.getElementById('playModeSeg');
    if (modeSeg) {
      modeSeg.querySelectorAll('.seg-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          CSLab.setPlayMode(btn.getAttribute('data-mode'));
        });
      });
    }

    var speedSeg = document.getElementById('labSpeedSeg');
    if (speedSeg) {
      speedSeg.querySelectorAll('.seg-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          CSLab.setSpeed(btn.getAttribute('data-speed'));
        });
      });
    }

    var prevBtn = document.getElementById('stepPrevBtn');
    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        CSLab.stepPrev();
      });
    }

    var nextBtn = document.getElementById('stepNextBtn');
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        CSLab.stepNext();
      });
    }

    unsubscribeRunner = CSLab.onRunnerStateChange(syncPlaybackUI);

    var vizHost = document.getElementById('vizMountHost');
    var mountFn = CSLab.getVisualizer(topic.id);
    if (vizHost && mountFn) {
      activeVizHandle = mountFn(vizHost, {
        navigateToTopic: navigateToTopic,
        createRunner: CSLab.createRunner,
        escapeHtml: CSLab.escapeHtml,
        createSvgEl: CSLab.createSvgEl
      });
    } else if (vizHost) {
      vizHost.innerHTML = '<div class="viz-stage">该知识点暂未挂载交互演示器。</div>';
    }
    syncPlaybackUI();
  }

  function renderWorkspace() {
    if (!uiState.topicId) {
      renderOverviewPage();
      return;
    }
    var topic = CSLab.getTopicById(uiState.topicId);
    if (!topic) {
      uiState.topicId = null;
      renderOverviewPage();
      return;
    }
    uiState.domainId = topic.domainId;
    renderWorkspaceTopic(topic);
  }

  function renderWorkspaceTopic(topic) {
    renderTopicPage(topic);
    if (dom.workspace) {
      dom.workspace.scrollTop = 0;
      global.scrollTo({ top: 0, behavior: 'instant' in global ? 'instant' : 'auto' });
    }
  }

  function renderAll() {
    renderDomainTabs();
    renderSidebar();
    renderWorkspace();
  }

  function navigateToTopic(topicId) {
    var topic = CSLab.getTopicById(topicId);
    if (!topic) return;
    uiState.domainId = topic.domainId;
    uiState.topicId = topic.id;
    if (global.location.hash !== '#topic/' + topic.id) {
      global.location.hash = '#topic/' + topic.id;
    }
    renderDomainTabs();
    renderSidebar();
    renderWorkspaceTopic(topic);
  }

  function navigateToOverview() {
    uiState.topicId = null;
    if (global.location.hash !== '#overview') {
      global.location.hash = '#overview';
    }
    renderDomainTabs();
    renderSidebar();
    renderOverviewPage();
    global.scrollTo(0, 0);
  }

  function syncFromHash() {
    var h = String(global.location.hash || '');
    if (h.indexOf('#topic/') === 0) {
      var tid = decodeURIComponent(h.slice(7));
      var topic = CSLab.getTopicById(tid);
      if (topic) {
        uiState.domainId = topic.domainId;
        uiState.topicId = topic.id;
        return;
      }
    }
    uiState.topicId = null;
  }

  function bindGlobalEvents() {
    if (dom.themeToggleBtn) {
      dom.themeToggleBtn.addEventListener('click', function () {
        var next = CSLab.getTheme() === 'dark' ? 'light' : 'dark';
        CSLab.setTheme(next);
        syncThemeUI();
      });
    }

    if (dom.overviewNavBtn) {
      dom.overviewNavBtn.addEventListener('click', function () {
        navigateToOverview();
        closeMobileSidebar();
      });
    }

    if (dom.brandHomeLink) {
      dom.brandHomeLink.addEventListener('click', function (e) {
        e.preventDefault();
        navigateToOverview();
        closeMobileSidebar();
      });
    }

    if (dom.topicSearch) {
      dom.topicSearch.addEventListener('input', function () {
        uiState.searchQuery = dom.topicSearch.value;
        if (dom.clearSearchBtn) {
          dom.clearSearchBtn.classList.toggle('hidden', !uiState.searchQuery);
        }
        renderSidebar();
      });
    }

    if (dom.clearSearchBtn) {
      dom.clearSearchBtn.addEventListener('click', function () {
        uiState.searchQuery = '';
        if (dom.topicSearch) dom.topicSearch.value = '';
        dom.clearSearchBtn.classList.add('hidden');
        renderSidebar();
      });
    }

    if (dom.sidebarToggleBtn) {
      dom.sidebarToggleBtn.addEventListener('click', function () {
        if (dom.sidebar) dom.sidebar.classList.toggle('open');
        if (dom.sidebarBackdrop) dom.sidebarBackdrop.classList.toggle('open');
      });
    }

    if (dom.sidebarBackdrop) {
      dom.sidebarBackdrop.addEventListener('click', closeMobileSidebar);
    }

    global.addEventListener('hashchange', function () {
      var prevTopic = uiState.topicId;
      syncFromHash();
      if (prevTopic !== uiState.topicId) {
        renderAll();
      }
    });

    global.addEventListener('keydown', function (e) {
      if (!uiState.topicId || CSLab.getPlayMode() !== 'step') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var target = e.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        if (CSLab.stepPrev()) e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        if (CSLab.stepNext()) e.preventDefault();
      }
    });
  }

  function init() {
    CSLab.initPreferences();
    cacheDom();
    syncThemeUI();
    CSLab.navigateToTopic = navigateToTopic;
    CSLab.navigateToOverview = navigateToOverview;
    syncFromHash();
    bindGlobalEvents();
    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);

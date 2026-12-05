(function (global) {
  'use strict';

  var domains = [];
  var topics = [];
  var visualizers = {};

  var state = {
    speed: 'normal',
    playMode: 'auto',
    theme: 'light',
    domainId: 'data-structures'
  };

  var SPEED_MAP = {
    slow: 6.5,
    normal: 3.2,
    fast: 1.4
  };

  var activeRunner = null;
  var runnerListeners = new Set();

  function notifyRunnerState() {
    var snap = getRunnerState();
    runnerListeners.forEach(function (cb) {
      try {
        cb(snap);
      } catch (e) { /* ignore */ }
    });
  }

  function deepClone(obj) {
    if (obj === undefined) return undefined;
    if (obj === null) return null;
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var CPP_KEYWORDS = new Set([
    'alignas', 'alignof', 'and', 'and_eq', 'asm', 'auto', 'bitand', 'bitor',
    'break', 'case', 'catch', 'class', 'compl', 'const', 'constexpr', 'const_cast',
    'continue', 'decltype', 'default', 'delete', 'do', 'dynamic_cast', 'else',
    'enum', 'explicit', 'export', 'extern', 'false', 'for', 'friend', 'goto',
    'if', 'inline', 'mutable', 'namespace', 'new', 'noexcept', 'not', 'not_eq',
    'nullptr', 'operator', 'or', 'or_eq', 'private', 'protected', 'public',
    'register', 'reinterpret_cast', 'return', 'sizeof', 'static', 'static_assert',
    'static_cast', 'struct', 'switch', 'template', 'this', 'throw', 'true',
    'try', 'typedef', 'typeid', 'typename', 'union', 'using', 'virtual',
    'volatile', 'while', 'xor', 'xor_eq', 'override', 'final'
  ]);

  var CPP_TYPES = new Set([
    'bool', 'char', 'char16_t', 'char32_t', 'double', 'float', 'int', 'long',
    'short', 'signed', 'unsigned', 'void', 'wchar_t', 'size_t', 'int64_t',
    'uint64_t', 'uint32_t', 'std', 'vector', 'list', 'stack', 'queue',
    'deque', 'priority_queue', 'unordered_map', 'unordered_set', 'map', 'set',
    'string', 'pair', 'tuple', 'array', 'shared_ptr', 'unique_ptr', 'cout',
    'cin', 'endl', 'greater', 'less', 'Node', 'TreeNode'
  ]);

  var PY_KEYWORDS = new Set([
    'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
    'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
    'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
    'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield'
  ]);

  var PY_TYPES = new Set([
    'int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'tuple', 'deque',
    'heapq', 'collections', 'Optional', 'List', 'Dict', 'Set', 'Tuple', 'Any',
    'len', 'range', 'enumerate', 'print', 'min', 'max', 'sum', 'sorted',
    'reversed', 'zip', 'map', 'filter', 'isinstance', 'ValueError', 'IndexError',
    'KeyError', 'self', 'cls', 'super'
  ]);

  /**
   * 单遍扫描词法高亮器：先切分原始源码为 Token，再对每个原始切片执行 escapeHtml。
   * 绝不对已生成的 HTML 字符串再做正则替换。
   */
  function highlightCode(code, lang) {
    var src = String(code || '');
    var isPy = lang === 'python' || lang === 'py';
    var regex = isPy
      ? /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b|\b([A-Za-z_][A-Za-z0-9_]*)\b/g
      : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(^[ \t]*#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b|\b([A-Za-z_][A-Za-z0-9_]*)\b/gm;

    var out = [];
    var lastIdx = 0;
    var match;

    while ((match = regex.exec(src)) !== null) {
      if (match.index > lastIdx) {
        out.push(escapeHtml(src.slice(lastIdx, match.index)));
      }

      var raw = match[0];
      var cls = '';

      if (isPy) {
        if (match[1]) cls = 'tok-comment';
        else if (match[2]) cls = 'tok-string';
        else if (match[3]) cls = 'tok-number';
        else if (match[4]) {
          if (PY_KEYWORDS.has(raw)) cls = 'tok-keyword';
          else if (PY_TYPES.has(raw)) cls = 'tok-type';
        }
      } else {
        if (match[1]) cls = 'tok-comment';
        else if (match[2]) cls = 'tok-preproc';
        else if (match[3]) cls = 'tok-string';
        else if (match[4]) cls = 'tok-number';
        else if (match[5]) {
          if (CPP_KEYWORDS.has(raw)) cls = 'tok-keyword';
          else if (CPP_TYPES.has(raw)) cls = 'tok-type';
        }
      }

      if (cls) {
        out.push('<span class="' + cls + '">' + escapeHtml(raw) + '</span>');
      } else {
        out.push(escapeHtml(raw));
      }

      lastIdx = regex.lastIndex;
    }

    if (lastIdx < src.length) {
      out.push(escapeHtml(src.slice(lastIdx)));
    }

    return out.join('');
  }

  function createRunner(hooks) {
    var token = 0;
    var destroyed = false;
    var history = [];
    var cursor = -1;
    var running = false;
    var pendingResolve = null;
    var pendingMs = 0;
    var pendingTimerId = null;
    var replayTimerId = null;

    function clearTimers() {
      if (pendingTimerId !== null) {
        clearTimeout(pendingTimerId);
        pendingTimerId = null;
      }
      if (replayTimerId !== null) {
        clearTimeout(replayTimerId);
        replayTimerId = null;
      }
    }

    function cancelPending(resultBool) {
      clearTimers();
      if (pendingResolve) {
        var r = pendingResolve;
        pendingResolve = null;
        pendingMs = 0;
        r(resultBool);
      }
    }

    function captureFrame() {
      if (!hooks || typeof hooks.capture !== 'function') return null;
      return deepClone(hooks.capture());
    }

    function restoreFrame(frame) {
      if (!hooks || typeof hooks.restore !== 'function' || frame === null || frame === undefined) return;
      hooks.restore(deepClone(frame));
    }

    function scheduleAutoResume(t) {
      clearTimers();
      if (!pendingResolve || destroyed || t !== token) return;
      var scaled = Math.max(80, Math.round((pendingMs || 400) * getSpeedMultiplier()));
      pendingTimerId = setTimeout(function () {
        pendingTimerId = null;
        if (destroyed || t !== token || !pendingResolve) return;
        var r = pendingResolve;
        pendingResolve = null;
        pendingMs = 0;
        r(true);
        notifyRunnerState();
      }, scaled);
    }

    function scheduleReplayCatchup() {
      clearTimers();
      if (destroyed || state.playMode !== 'auto') return;
      if (cursor < history.length - 1) {
        var delay = Math.max(180, Math.round(360 * getSpeedMultiplier()));
        replayTimerId = setTimeout(function () {
          replayTimerId = null;
          if (destroyed || state.playMode !== 'auto') return;
          if (cursor < history.length - 1) {
            cursor += 1;
            restoreFrame(history[cursor]);
            notifyRunnerState();
            scheduleReplayCatchup();
          }
        }, delay);
      } else if (pendingResolve) {
        var t = token;
        pendingTimerId = setTimeout(function () {
          pendingTimerId = null;
          if (destroyed || t !== token || state.playMode !== 'auto' || !pendingResolve) return;
          var r = pendingResolve;
          pendingResolve = null;
          pendingMs = 0;
          r(true);
          notifyRunnerState();
        }, 120);
      }
    }

    var runner = {
      start: function () {
        token += 1;
        running = false;
        cancelPending(false);
        history = [];
        cursor = -1;
        notifyRunnerState();
        return token;
      },
      isAlive: function (t) {
        return !destroyed && t === token;
      },
      sleep: function (ms, t) {
        var self = this;
        return new Promise(function (resolve) {
          if (!self.isAlive(t)) {
            resolve(false);
            return;
          }
          var frame = captureFrame();
          if (frame !== null) {
            history.push(frame);
            cursor = history.length - 1;
          }
          pendingResolve = resolve;
          pendingMs = ms;

          if (state.playMode !== 'step') {
            scheduleAutoResume(t);
          }
          notifyRunnerState();
        });
      },
      run: function (asyncFn) {
        var self = this;
        var tok = self.start();
        var initFrame = captureFrame();
        if (initFrame !== null) {
          history = [initFrame];
          cursor = 0;
        }
        running = true;
        notifyRunnerState();

        Promise.resolve()
          .then(function () {
            return asyncFn(tok);
          })
          .then(
            function () {
              if (!self.isAlive(tok)) return;
              running = false;
              var finalFrame = captureFrame();
              if (finalFrame !== null) {
                var last = history.length ? history[history.length - 1] : null;
                if (!last || JSON.stringify(finalFrame) !== JSON.stringify(last)) {
                  history.push(finalFrame);
                  cursor = history.length - 1;
                }
              }
              notifyRunnerState();
            },
            function (err) {
              if (!self.isAlive(tok)) return;
              running = false;
              notifyRunnerState();
              if (typeof console !== 'undefined' && console.error) {
                console.error(err);
              }
            }
          );
      },
      recordInstant: function (syncFn) {
        if (destroyed) return;
        this.start();
        var before = captureFrame();
        syncFn();
        var after = captureFrame();
        if (before !== null && after !== null) {
          if (JSON.stringify(before) !== JSON.stringify(after)) {
            history = [before, after];
            cursor = 1;
          } else {
            history = [after];
            cursor = 0;
          }
        }
        running = false;
        notifyRunnerState();
      },
      stepPrev: function () {
        if (destroyed || cursor <= 0) return false;
        clearTimers();
        cursor -= 1;
        restoreFrame(history[cursor]);
        notifyRunnerState();
        return true;
      },
      stepNext: function () {
        if (destroyed) return false;
        clearTimers();
        if (cursor < history.length - 1) {
          cursor += 1;
          restoreFrame(history[cursor]);
          notifyRunnerState();
          return true;
        }
        if (pendingResolve) {
          var r = pendingResolve;
          pendingResolve = null;
          pendingMs = 0;
          r(true);
          notifyRunnerState();
          return true;
        }
        return false;
      },
      onModeChanged: function () {
        if (destroyed) return;
        if (state.playMode === 'step') {
          clearTimers();
          notifyRunnerState();
        } else {
          scheduleReplayCatchup();
          notifyRunnerState();
        }
      },
      getState: function () {
        var total = history.length;
        var hasWaiting = Boolean(pendingResolve);
        var hasHistoryForward = cursor >= 0 && cursor < total - 1;
        return {
          canPrev: cursor > 0,
          canNext: hasHistoryForward || hasWaiting,
          waitingNext: state.playMode === 'step' && (hasWaiting || hasHistoryForward),
          running: running,
          cursor: cursor,
          total: total
        };
      },
      cancel: function () {
        token += 1;
        running = false;
        cancelPending(false);
        notifyRunnerState();
      },
      destroy: function () {
        destroyed = true;
        token += 1;
        running = false;
        cancelPending(false);
        if (activeRunner === runner) {
          activeRunner = null;
        }
        notifyRunnerState();
      }
    };

    activeRunner = runner;
    notifyRunnerState();
    return runner;
  }

  function copyText(text) {
    var str = String(text || '');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(str).catch(function () {
        return fallbackCopy(str);
      });
    }
    return Promise.resolve(fallbackCopy(str));
  }

  function fallbackCopy(str) {
    try {
      var ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function registerDomain(domain) {
    if (!domain || !domain.id) return;
    var idx = domains.findIndex(function (d) { return d.id === domain.id; });
    if (idx >= 0) {
      domains[idx] = domain;
    } else {
      domains.push(domain);
    }
    domains.sort(function (a, b) {
      return (a.order || 999) - (b.order || 999);
    });
  }

  function registerTopic(topic) {
    if (!topic || !topic.id) return;
    var idx = topics.findIndex(function (t) { return t.id === topic.id; });
    if (idx >= 0) {
      topics[idx] = topic;
    } else {
      topics.push(topic);
    }
  }

  function registerVisualizer(topicId, mountFn) {
    if (!topicId || typeof mountFn !== 'function') return;
    visualizers[topicId] = mountFn;
  }

  function getDomains() {
    return domains.slice();
  }

  function getDomainById(id) {
    return domains.find(function (d) { return d.id === id; }) || domains[0] || null;
  }

  function getTopics(domainId) {
    if (!domainId) return topics.slice();
    return topics.filter(function (t) { return t.domainId === domainId; });
  }

  function getTopicById(id) {
    return topics.find(function (t) { return t.id === id; }) || null;
  }

  function getVisualizer(topicId) {
    return visualizers[topicId] || null;
  }

  function getSpeedMultiplier() {
    return SPEED_MAP[state.speed] || 1.0;
  }

  function setSpeed(speed) {
    if (SPEED_MAP[speed]) {
      state.speed = speed;
    }
  }

  function getSpeed() {
    return state.speed;
  }

  function getPlayMode() {
    return state.playMode;
  }

  function setPlayMode(mode) {
    state.playMode = mode === 'step' ? 'step' : 'auto';
    try {
      localStorage.setItem('cslab_play_mode', state.playMode);
    } catch (e) { /* ignore */ }
    if (activeRunner && typeof activeRunner.onModeChanged === 'function') {
      activeRunner.onModeChanged();
    } else {
      notifyRunnerState();
    }
  }

  function stepPrev() {
    if (activeRunner && typeof activeRunner.stepPrev === 'function') {
      return activeRunner.stepPrev();
    }
    return false;
  }

  function stepNext() {
    if (activeRunner && typeof activeRunner.stepNext === 'function') {
      return activeRunner.stepNext();
    }
    return false;
  }

  function getRunnerState() {
    var base = activeRunner && typeof activeRunner.getState === 'function'
      ? activeRunner.getState()
      : { canPrev: false, canNext: false, waitingNext: false, running: false, cursor: -1, total: 0 };
    base.playMode = state.playMode;
    base.speed = state.speed;
    return base;
  }

  function onRunnerStateChange(cb) {
    if (typeof cb !== 'function') return function () {};
    runnerListeners.add(cb);
    return function () {
      runnerListeners.delete(cb);
    };
  }

  function setTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', state.theme);
    }
    try {
      localStorage.setItem('cslab_theme', state.theme);
    } catch (e) { /* ignore storage restrictions */ }
  }

  function getTheme() {
    return state.theme;
  }

  function initPreferences() {
    try {
      var savedTheme = localStorage.getItem('cslab_theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setTheme(savedTheme);
      }
      var savedSpeed = localStorage.getItem('cslab_speed');
      if (savedSpeed && SPEED_MAP[savedSpeed]) {
        state.speed = savedSpeed;
      }
      var savedMode = localStorage.getItem('cslab_play_mode');
      if (savedMode === 'auto' || savedMode === 'step') {
        state.playMode = savedMode;
      }
    } catch (e) { /* ignore */ }
  }

  function saveSpeedPreference(speed) {
    setSpeed(speed);
    try {
      localStorage.setItem('cslab_speed', state.speed);
    } catch (e) { /* ignore */ }
    notifyRunnerState();
  }

  function createSvgEl(tag, attrs) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    return el;
  }

  var api = {
    state: state,
    registerDomain: registerDomain,
    registerTopic: registerTopic,
    registerVisualizer: registerVisualizer,
    getDomains: getDomains,
    getDomainById: getDomainById,
    getTopics: getTopics,
    getTopicById: getTopicById,
    getVisualizer: getVisualizer,
    createRunner: createRunner,
    escapeHtml: escapeHtml,
    highlightCode: highlightCode,
    copyText: copyText,
    getSpeedMultiplier: getSpeedMultiplier,
    getSpeed: getSpeed,
    setSpeed: saveSpeedPreference,
    getPlayMode: getPlayMode,
    setPlayMode: setPlayMode,
    stepPrev: stepPrev,
    stepNext: stepNext,
    getRunnerState: getRunnerState,
    onRunnerStateChange: onRunnerStateChange,
    getTheme: getTheme,
    setTheme: setTheme,
    initPreferences: initPreferences,
    createSvgEl: createSvgEl,
    navigateToTopic: function () {},
    navigateToOverview: function () {}
  };

  // 注册首期领域：数据结构
  registerDomain({
    id: 'data-structures',
    name: '数据结构',
    icon: '🧩',
    order: 1,
    description: '通过内存视角与分步交互动画，理解 14 种核心数据结构的存储布局、时间复杂度与 C++ / Python 实战用法。',
    decisionMatrix: [
      {
        need: '需要按数字下标瞬间读取，且主要在末尾增删',
        picks: [{ id: 'array', label: '动态数组 (Vector / list)' }],
        reason: '连续内存带来 O(1) 随机访问与极高的 CPU 缓存命中率，均摊尾插 O(1)。'
      },
      {
        need: '频繁在头部、中间或已知节点位置增删，不在乎下标索引',
        picks: [
          { id: 'singly-linked-list', label: '单向链表' },
          { id: 'doubly-linked-list', label: '双向链表' }
        ],
        reason: '修改指针即可完成 O(1) 插入/删除，无需像数组那样整体搬移元素。'
      },
      {
        need: '“后进先出”、递归回溯、撤销操作、括号/表达式匹配',
        picks: [{ id: 'stack', label: '栈 (Stack)' }],
        reason: '只允许在栈顶压入与弹出，天然契合嵌套层级与状态回退。'
      },
      {
        need: '“先进先出”排队处理任务，且需要空间复用或两端进出',
        picks: [
          { id: 'circular-queue', label: '循环队列' },
          { id: 'deque', label: '双向队列 (Deque)' }
        ],
        reason: '循环队列用取模消除顺序队列假溢出；滑动窗口最大值等场景则需要双向队列。'
      },
      {
        need: '通过 Key 瞬间查找/去重/计数（不要求有序）',
        picks: [{ id: 'hash-table', label: '哈希表 (Hash Table)' }],
        reason: '通过哈希函数直接映射到桶下标，平均查找、插入、删除均为 O(1)。'
      },
      {
        need: '需要动态维护有序集合、范围查询或前缀/字典自动补全',
        picks: [
          { id: 'bst', label: '二叉搜索树 (BST)' },
          { id: 'trie', label: '字典树 (Trie)' }
        ],
        reason: 'BST 中序遍历天然有序且支持折半定位；Trie 按字符共享前缀路径，极适合词典补全。'
      },
      {
        need: '总是快速获取当前最大值或最小值（如 Top-K、定时任务）',
        picks: [{ id: 'min-heap', label: '最小堆 / 优先队列' }],
        reason: '堆顶永远是极值，查询 O(1)，插入与弹出均只需 O(log n)。'
      },
      {
        need: '表示菜单/组织架构、网络关系或快速合并/判断元素连通性',
        picks: [
          { id: 'general-tree', label: '普通树 / 多叉树' },
          { id: 'graph', label: '图 (Graph)' },
          { id: 'union-find', label: '并查集 (Union-Find)' }
        ],
        reason: '层级隶属用多叉树，多对多网状关系用图，只需判连通/分组则用近乎 O(1) 的并查集。'
      }
    ]
  });

  global.CSLab = api;
})(window);

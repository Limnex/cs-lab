(function (global) {
  'use strict';

  var domains = [];
  var topics = [];
  var visualizers = Object.create(null);
  var topicIndex = new Map();
  var matrices = new Map();
  var algoVisualizers = new Map();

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

  var activeController = null;
  var runnerListeners = new Set();

  function notifyRunnerState() {
    var snap = getRunnerState();
    runnerListeners.forEach(function (cb) {
      try {
        cb(snap);
      } catch (e) { /* ignore */ }
    });
  }

  function setActiveController(controller) {
    if (activeController === controller) return;
    var previous = activeController;
    activeController = controller || null;
    if (previous) previous.pause();
    notifyRunnerState();
  }

  function releaseActiveController(controller) {
    if (activeController !== controller) return;
    activeController = null;
    notifyRunnerState();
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
    var paused = false;
    var mode = state.playMode;
    var speed = state.speed;

    function changed() {
      if (activeController === runner) notifyRunnerState();
    }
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
      if (!pendingResolve || destroyed || t !== token || paused) return;
      var scaled = Math.max(80, Math.round((pendingMs || 400) * SPEED_MAP[speed]));
      pendingTimerId = setTimeout(function () {
        pendingTimerId = null;
        if (destroyed || t !== token || !pendingResolve) return;
        var r = pendingResolve;
        pendingResolve = null;
        pendingMs = 0;
        r(true);
        changed();
      }, scaled);
    }

    function scheduleReplayCatchup() {
      clearTimers();
      if (destroyed || paused || mode !== 'auto') return;
      if (cursor < history.length - 1) {
        var delay = Math.max(180, Math.round(360 * SPEED_MAP[speed]));
        replayTimerId = setTimeout(function () {
          replayTimerId = null;
          if (destroyed || paused || mode !== 'auto') return;
          if (cursor < history.length - 1) {
            cursor += 1;
            restoreFrame(history[cursor]);
            changed();
            scheduleReplayCatchup();
          }
        }, delay);
      } else if (pendingResolve) {
        var t = token;
        pendingTimerId = setTimeout(function () {
          pendingTimerId = null;
          if (destroyed || t !== token || mode !== 'auto' || !pendingResolve) return;
          var r = pendingResolve;
          pendingResolve = null;
          pendingMs = 0;
          r(true);
          changed();
        }, 120);
      }
    }

    var runner = {
      start: function () {
        paused = false;
        token += 1;
        running = false;
        cancelPending(false);
        history = [];
        cursor = -1;
        changed();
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

          if (mode === 'auto' && !paused) {
            scheduleAutoResume(t);
          }
          changed();
        });
      },
      run: function (asyncFn) {
        if (destroyed) return;
        var self = this;
        var tok = self.start();
        var initFrame = captureFrame();
        if (initFrame !== null) {
          history = [initFrame];
          cursor = 0;
        }
        running = true;
        changed();

        Promise.resolve()
          .then(function () {
            if (self.isAlive(tok)) return asyncFn(tok);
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
              changed();
            },
            function (err) {
              if (!self.isAlive(tok)) return;
              running = false;
              changed();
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
        changed();
      },
      play: function () {
        if (destroyed) return;
        paused = false;
        if (mode === 'step') runner.stepNext();
        else scheduleReplayCatchup();
        changed();
      },
      pause: function () {
        paused = true;
        clearTimers();
        changed();
      },
      setMode: function (value) {
        if ((value !== 'step' && value !== 'auto') || value === mode) return;
        mode = value;
        if (mode === 'auto') paused = false;
        runner.onModeChanged();
      },
      setSpeed: function (value) {
        if (!Object.hasOwn(SPEED_MAP, value)) return;
        speed = value;
        if (pendingTimerId !== null && cursor === history.length - 1) scheduleAutoResume(token);
        else if (replayTimerId !== null) scheduleReplayCatchup();
        changed();
      },
      seekTo: function () { return false; },
      reset: function () {
        if (destroyed) return;
        token += 1;
        running = false;
        paused = true;
        cancelPending(false);
        if (history.length) {
          cursor = 0;
          restoreFrame(history[0]);
        }
        changed();
      },
      stepPrev: function () {
        if (destroyed || cursor <= 0) return false;
        if (mode === 'auto') paused = true;
        clearTimers();
        cursor -= 1;
        restoreFrame(history[cursor]);
        changed();
        return true;
      },
      stepNext: function () {
        if (destroyed || (cursor >= history.length - 1 && !pendingResolve)) return false;
        if (mode === 'auto') paused = true;
        clearTimers();
        if (cursor < history.length - 1) {
          cursor += 1;
          restoreFrame(history[cursor]);
          changed();
          return true;
        }
        if (pendingResolve) {
          var r = pendingResolve;
          pendingResolve = null;
          pendingMs = 0;
          r(true);
          changed();
          return true;
        }
        return false;
      },
      onModeChanged: function () {
        if (destroyed) return;
        if (mode === 'step') {
          clearTimers();
          changed();
        } else {
          scheduleReplayCatchup();
          changed();
        }
      },
      getState: function () {
        var total = history.length;
        var hasWaiting = Boolean(pendingResolve);
        var hasHistoryForward = cursor >= 0 && cursor < total - 1;
        return {
          playMode: mode,
          speed: speed,
          canSeek: false,
          canPrev: cursor > 0,
          canNext: hasHistoryForward || hasWaiting,
          waitingNext: mode === 'step' && (hasWaiting || hasHistoryForward),
          running: !paused && (running || replayTimerId !== null),
          cursor: cursor,
          total: total
        };
      },
      cancel: function () {
        token += 1;
        running = false;
        cancelPending(false);
        changed();
      },
      destroy: function () {
        destroyed = true;
        token += 1;
        running = false;
        cancelPending(false);
        releaseActiveController(runner);
      }
    };

    setActiveController(runner);
    return runner;
  }

  function copyText(text) {
    var str = String(text || '');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(str).then(function () {
        return true;
      }).catch(function () {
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
      return Boolean(ok);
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
      return (a.order ?? 999) - (b.order ?? 999);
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
    if (topic.id === 'circular-queue' && topic.domainId === 'data-structures' && topicIndex.has('queue')) return;
    var entry = Object.assign({}, topicIndex.get(topic.id));
    var isLegacy = entry.code && topic.domainId === 'data-structures' && !topic.code;
    if (!isLegacy) {
      ['id', 'code', 'domainId', 'category', 'kind', 'difficulty', 'name', 'enName', 'aliases', 'badge',
        'summary', 'submodes', 'codePolicy', 'hasCustomInput', 'bundleId', 'statusTag', 'milestone'
      ].forEach(function (key) {
        if (topic[key] !== undefined) entry[key] = topic[key];
      });
      topicIndex.set(topic.id, entry);
    }
  }

  function registerTopicIndex(entries) {
    entries.forEach(function (entry) {
      topicIndex.set(entry.id, Object.assign({}, topicIndex.get(entry.id), entry));
    });
    if (topicIndex.has('queue') && !topicIndex.get('circular-queue')?.code) topicIndex.delete('circular-queue');
  }

  function getTopicIndexEntry(id) {
    return topicIndex.get(id === 'circular-queue' ? 'queue' : id) || topicIndex.get(id) || null;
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
    return SPEED_MAP[getSpeed()] || 1.0;
  }

  function getSpeed() {
    return activeController ? activeController.getState().speed : state.speed;
  }

  function getPlayMode() {
    return activeController ? activeController.getState().playMode : state.playMode;
  }

  function setPlayMode(mode) {
    state.playMode = mode === 'step' ? 'step' : 'auto';
    try {
      localStorage.setItem('cslab_play_mode', state.playMode);
    } catch (e) { /* ignore */ }
    if (activeController) activeController.setMode(state.playMode);
    else notifyRunnerState();
  }

  function getRunnerState() {
    return activeController ? activeController.getState() : {
      playMode: state.playMode, speed: state.speed, canSeek: false, canPrev: false,
      canNext: false, waitingNext: false, running: false, cursor: -1, total: 0
    };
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
      if (Object.hasOwn(SPEED_MAP, savedSpeed)) {
        state.speed = savedSpeed;
      }
      var savedMode = localStorage.getItem('cslab_play_mode');
      if (savedMode === 'auto' || savedMode === 'step') {
        state.playMode = savedMode;
      }
    } catch (e) { /* ignore */ }
  }

  function saveSpeedPreference(speed) {
    if (!Object.hasOwn(SPEED_MAP, speed)) return;
    state.speed = speed;
    try {
      localStorage.setItem('cslab_speed', speed);
    } catch (e) { /* ignore */ }
    if (activeController) activeController.setSpeed(speed);
    else notifyRunnerState();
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

  function registerAlgoVisualizer(topicId, factory) {
    if (!topicId || !factory || typeof factory.buildFrames !== 'function') return;
    algoVisualizers.set(topicId, factory);
    api.registerVisualizer(topicId, function (host, ctx) {
      return mountAlgoVisualizer(host, ctx, factory);
    });
  }

  function mountAlgoVisualizer(host, ctx, factory) {
    var topic = ctx.topic;
    var submode = ctx.initialSubmode;
    var currentPreset;
    var inputSpec = topic.inputSpec || {};
    var fields = inputSpec.fields || [];
    var fieldControls = new Map();
    var fieldParsers = {
      'number-array': 'parseNumberArray', string: 'parseString', matrix: 'parseMatrix',
      graph: 'parseGraph', knapsack: 'parseKnapsack', bigint: 'parseBigInt'
    };

    host.innerHTML =
      '<div class="algo-controls"><label>预设用例 <select data-algo-presets></select></label>' +
      '<form data-algo-input></form><p data-algo-status role="status"></p></div>' +
      '<div class="algo-layout"><div data-algo-stage></div><div data-algo-aux></div>' +
      '<div data-algo-code></div></div>';
    var presetSelect = host.querySelector('[data-algo-presets]');
    var form = host.querySelector('[data-algo-input]');
    var status = host.querySelector('[data-algo-status]');
    var stageHost = host.querySelector('[data-algo-stage]');
    // 工厂可挂载状态原语，或直接按帧渲染主画布。
    var stage = factory.createStage ? factory.createStage(stageHost, ctx) : null;
    var aux = ctx.primitives.createAuxStatePanel(host.querySelector('[data-algo-aux]'));
    var pseudo = ctx.primitives.createPseudoCodePanel(host.querySelector('[data-algo-code]'));
    var player = ctx.createTimelinePlayer({
      onFrame: function (frame) {
        if (stage) stage.render(frame.stageState);
        else if (factory.renderStage) factory.renderStage(stageHost, frame.stageState, frame, ctx);
        aux.render(frame.auxState || {});
        pseudo.highlight(frame.activePseudoLines, frame.explanation, frame.tone);
      }
    });

    function build(input) {
      try {
        var tape = factory.buildFrames(deepClone(input), { submode: submode, maxSteps: 2000 });
        if (!tape || !Array.isArray(tape.frames) || !tape.frames.length) throw new Error('未生成可回放的帧');
        stageHost.hidden = false;
        pseudo.setLines(tape.pseudoCode || []);
        player.loadTape(tape);
        status.textContent = tape.truncated ? '达到步骤上限，已截断演示。' : '';
        if (player.getState().playMode === 'auto') player.play();
      } catch (error) {
        player.pause();
        status.textContent = '无法加载演示：' + error.message;
      }
    }

    function presets() {
      return (topic.presets || []).filter(function (preset) {
        return !preset.submode || preset.submode === submode;
      });
    }

    function applyPreset(id) {
      var selected = presets().find(function (preset) { return preset.id === id; });
      if (!selected) return;
      currentPreset = selected;
      presetSelect.value = id;
      fields.forEach(function (field) {
        var value = selected.input[field.key];
        var control = fieldControls.get(field.key);
        if (!control) return;
        if (field.format) value = field.format(value, selected.input);
        else if (field.type === 'knapsack' && value && Array.isArray(value.weights) && Array.isArray(value.values)) {
          value = JSON.stringify(value.weights.map(function (weight, index) { return [weight, value.values[index]]; }));
        } else if (value && typeof value === 'object') value = JSON.stringify(value);
        control.value = value == null ? '' : value;
      });
      build(selected.input);
    }

    function setSubmode(mode) {
      submode = mode;
      renderFields();
      var available = presets();
      presetSelect.innerHTML = available.map(function (preset) {
        return '<option value="' + escapeHtml(preset.id) + '">' + escapeHtml(preset.label) + '</option>';
      }).join('');
      presetSelect.disabled = !available.length;
      if (available.length) applyPreset(available[0].id);
      else {
        currentPreset = null;
        player.loadTape(null);
        pseudo.setLines([]);
        pseudo.highlight([], '');
        aux.render({});
        stageHost.hidden = true;
        status.textContent = '当前模式暂无预设。';
      }
    }

    function onPresetChange() { applyPreset(presetSelect.value); }

    function onSubmit(event) {
      event.preventDefault();
      var input = Object.assign({}, currentPreset && currentPreset.input);
      for (var field of fields) {
        var control = fieldControls.get(field.key);
        if (!control) continue;
        var raw = control.value;
        var parser = ctx.validator[fieldParsers[field.type]];
        var result = { ok: true, data: raw };
        var options = Object.assign({}, field, field.options);
        if (field.type === 'knapsack') {
          var capacity = fieldControls.get(field.capacityKey || 'capacity');
          result = parser(raw, capacity ? capacity.value : input[field.key]?.capacity ?? input.capacity, options);
        } else if (parser) {
          result = parser(raw, options);
        } else if (field.type === 'number') {
          var number = Number(raw);
          result = raw.trim() && Number.isFinite(number) &&
            (options.minVal === undefined || number >= options.minVal) &&
            (options.maxVal === undefined || number <= options.maxVal) ?
            { ok: true, data: number } : { ok: false, message: '请输入范围内的有效数字。' };
        }
        if (!result.ok) {
          status.textContent = field.label + '：' + result.message;
          control.focus();
          return;
        }
        input[field.key] = result.data;
      }
      build(input);
    }

    function renderFields() {
      fieldControls.clear();
      form.replaceChildren();
      fields.forEach(function (field) {
        if (field.submodes && !field.submodes.includes(submode)) return;
        if (inputSpec.mode === 'preset-with-params' && !['number', 'select'].includes(field.type)) return;
        var label = document.createElement('label');
        label.textContent = field.label + ' ';
        var control = document.createElement(field.type === 'select' ? 'select' :
          (['matrix', 'graph', 'knapsack'].includes(field.type) ? 'textarea' : 'input'));
        if (field.type === 'select') {
          (field.choices || []).forEach(function (choice) {
            var option = document.createElement('option');
            option.value = choice.value === undefined ? choice : choice.value;
            option.textContent = choice.label === undefined ? choice : choice.label;
            control.appendChild(option);
          });
        } else {
          control.placeholder = field.placeholder || '';
        }
        if (field.hint) control.title = field.hint;
        label.appendChild(control);
        form.appendChild(label);
        fieldControls.set(field.key, control);
      });
      if (fieldControls.size) {
        var submit = document.createElement('button');
        submit.className = 'btn btn-sm';
        submit.type = 'submit';
        submit.textContent = '加载输入';
        form.appendChild(submit);
      }
    }
    presetSelect.addEventListener('change', onPresetChange);
    form.addEventListener('submit', onSubmit);
    setSubmode(submode);

    return {
      setSubmode: setSubmode,
      applyPreset: applyPreset,
      destroy: function () {
        presetSelect.removeEventListener('change', onPresetChange);
        form.removeEventListener('submit', onSubmit);
        player.destroy();
        if (stage) stage.destroy();
        aux.destroy();
        pseudo.destroy();
        host.replaceChildren();
      }
    };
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
    setActiveController: setActiveController,
    releaseActiveController: releaseActiveController,
    controllerStateChanged: function (controller) {
      if (activeController === controller) notifyRunnerState();
    },
    play: function () { if (activeController) activeController.play(); },
    pause: function () { if (activeController) activeController.pause(); },
    reset: function () { if (activeController) activeController.reset(); },
    stepPrev: function () { return activeController ? activeController.stepPrev() : false; },
    stepNext: function () { return activeController ? activeController.stepNext() : false; },
    seekTo: function (index) { return activeController ? activeController.seekTo(index) : false; },
    getRunnerState: getRunnerState,
    onRunnerStateChange: onRunnerStateChange,
    getTheme: getTheme,
    setTheme: setTheme,
    initPreferences: initPreferences,
    createSvgEl: createSvgEl,
    registerTopicIndex: registerTopicIndex,
    getTopicIndex: function () { return Array.from(topicIndex.values()); },
    getTopicIndexEntry: getTopicIndexEntry,
    registerBundle: function (manifest) { return api.loader.registerBundle(manifest); },
    registerRoadmap: function (stages, nodes) { api.roadmap.register(stages, nodes); },
    registerComparisonMatrix: function (matrix) { matrices.set(matrix.id, matrix); },
    getComparisonMatrices: function () { return Array.from(matrices.values()); },
    getComparisonMatrixById: function (id) { return matrices.get(id) || null; },
    registerAlgoVisualizer: registerAlgoVisualizer,
    getAlgoVisualizer: function (id) { return algoVisualizers.get(id) || null; },
    navigateToTopic: function (id, submode) {
      if (id === 'circular-queue') { id = 'queue'; submode = 'circular'; }
      global.location.hash = '#topic/' + encodeURIComponent(id) +
        (submode ? '?mode=' + encodeURIComponent(submode) : '');
    },
    navigateToOverview: function (id) {
      global.location.hash = '#overview' + (id ? '?domain=' + encodeURIComponent(id) : '');
    },
    navigateToRoadmap: function () { global.location.hash = '#roadmap'; }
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

(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;
  var bundles = new Map();

  var guides = new Map();

  function isRelativeScript(path) {
    return typeof path === 'string' && /^[\w./-]+\.js$/i.test(path) &&
      !path.startsWith('/') && !path.split('/').includes('..');
  }

  function registerBundle(manifest) {
    if (!isRelativeScript(manifest.scriptPath) ||
        (manifest.guidePath !== undefined && !isRelativeScript(manifest.guidePath))) {
      throw new Error('Bundle 脚本必须使用入口页面下的相对路径。');
    }
    var existing = bundles.get(manifest.bundleId);
    if (existing && (existing.state === 'loading' || existing.state === 'loaded')) return;
    bundles.set(manifest.bundleId, { manifest: manifest, state: 'idle' });
  }

  function bundleError(code, bundleId, message) {
    return Object.assign(new Error(message), { code: code, bundleId: bundleId });
  }

  function ensureBundle(bundleId, timeoutMs) {
    var bundle = bundles.get(bundleId);
    if (!bundle) return Promise.reject(bundleError('UNKNOWN_BUNDLE', bundleId, '未登记加载包 ' + bundleId));
    if (bundle.state === 'loading') return bundle.promise;
    if (bundle.state === 'loaded') return Promise.resolve();
    if (bundle.state === 'error') return Promise.reject(bundle.error);

    bundle.state = 'loading';
    var start;
    bundle.promise = new Promise(function (resolve, reject) {
      start = function () {
        var script = document.createElement('script');
        var timer;
        function finish(error) {
          clearTimeout(timer);
          script.onload = script.onerror = null;
          if (script.parentNode) script.parentNode.removeChild(script);
          bundle.state = error ? 'error' : 'loaded';
          bundle.error = error;
          bundle.promise = null;
          if (error) reject(error);
          else resolve();
        }
        script.src = bundle.manifest.scriptPath;
        script.async = true;
        script.onload = function () { finish(); };
        script.onerror = function () {
          finish(bundleError('SCRIPT_UNAVAILABLE', bundleId, '加载包文件不可用：' + bundle.manifest.scriptPath));
        };
        timer = setTimeout(function () {
          finish(bundleError('TIMEOUT', bundleId, '加载包超时：' + bundleId));
        }, timeoutMs === undefined ? 8000 : timeoutMs);
        try {
          document.head.appendChild(script);
        } catch (error) {
          finish(bundleError('SCRIPT_INSERT_FAILED', bundleId, error.message));
        }
      };
    });
    var promise = bundle.promise;
    start();
    return promise;
  }

  function retryBundle(bundleId) {
    var bundle = bundles.get(bundleId);
    if (bundle && bundle.state === 'error') bundle.state = 'idle';
    return ensureBundle(bundleId);
  }

  function isDeferredTopic(index) {
    var bundle = bundles.get(index.bundleId);
    if (bundle) return bundle.manifest.pending === true;
    // 未登记 Bundle 时，沿用原有阶段与扩展状态判定。
    return Boolean(index.milestone) && index.milestone !== 'M0.3' && index.statusTag !== 'extended';
  }

  function ensureGuide(path, bundleId) {
    if (!path) return Promise.resolve();
    if (guides.has(path)) return guides.get(path);
    var promise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      var timer;
      function finish(error) {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        if (script.parentNode) script.parentNode.removeChild(script);
        if (error) reject(error);
        else resolve();
      }
      script.async = true;
      script.src = path;
      script.onload = function () { finish(); };
      script.onerror = function () { finish(bundleError('GUIDE_UNAVAILABLE', bundleId, '无法加载讲解文件：' + path)); };
      timer = setTimeout(function () { finish(bundleError('GUIDE_TIMEOUT', bundleId, '加载讲解超时：' + path)); }, 8000);
      try { document.head.appendChild(script); }
      catch (error) { finish(error); }
    }).catch(function (error) {
      guides.delete(path);
      throw error;
    });
    guides.set(path, promise);
    return promise;
  }

  function ensureTopic(topicId) {
    var index = CSLab.getTopicIndexEntry(topicId);
    if (!index) return Promise.reject(bundleError('UNKNOWN_TOPIC', null, '未登记专题 ' + topicId));
    var pending = { status: 'pending', index: index, topic: null, mount: null };
    var deferred = isDeferredTopic(index);
    var bundle = bundles.get(index.bundleId);
    function registered() {
      var topic = CSLab.getTopicById(index.id);
      return topic && { status: 'ready', index: index, topic: topic, mount: CSLab.getVisualizer(index.id) };
    }

    function withGuide(ready) {
      if (ready.topic.lesson || !bundle?.manifest.guidePath) return Promise.resolve(ready);
      return ensureGuide(bundle.manifest.guidePath, index.bundleId).then(function () {
        ready.guide = CSLab.guidedLessons?.[index.id];
        if (!ready.guide) ready.guideError = '这个专题的讲解条目缺失。';
        return ready;
      }, function () {
        ready.guideError = '讲解文件暂未加载，下面的实验和代码仍可使用。';
        return ready;
      });
    }

    var existing = registered();
    if (existing) return withGuide(existing);
    if (deferred && bundle?.manifest.pending) return Promise.resolve(pending);
    return ensureBundle(index.bundleId).then(function () {
      var ready = registered();
      if (ready) return withGuide(ready);
      if (deferred) return pending;
      var error = bundleError('TOPIC_NOT_REGISTERED', index.bundleId, '加载包未注册专题 ' + index.id);
      bundle.state = 'error';
      bundle.error = error;
      throw error;
    }, function (error) {
      if (error.code !== 'SCRIPT_UNAVAILABLE' || !deferred) throw error;
      return Object.assign(pending, { error: error });
    });
  }

  CSLab.loader = {
    registerBundle: registerBundle,
    ensureBundle: ensureBundle,
    ensureTopic: ensureTopic,
    isDeferredTopic: isDeferredTopic,
    getBundleState: function (id) { return bundles.get(id)?.state || 'idle'; },
    retryBundle: retryBundle
  };
})(window);

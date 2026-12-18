import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createContext, runInContext } from 'node:vm';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const manifestPath = 'src/js/registry/bundles-manifest.js';
const legacyDetails = ['data-linear.js', 'data-nonlinear.js'].map((file) => `src/js/modules/data-structures/${file}`);
const coreScripts = ['loader.js', 'timeline-player.js', 'roadmap-progress.js', 'validator.js'];
const primitiveScripts = [
  'array-bar-view.js', 'matrix-table-view.js', 'tree-svg-view.js', 'graph-svg-view.js',
  'aux-state-panel.js', 'pseudo-code-panel.js',
];
const registryScripts = ['domains.js', 'topic-index.js', 'roadmap-data.js', 'matrices-data.js'];

function createBrowserContext(root) {
  const noop = () => {};
  const values = new Map();
  const location = pathToFileURL(path.resolve(root, 'index.html'));
  const localStorage = {
    get length() { return values.size; },
    key: (index) => Array.from(values.keys())[index] ?? null,
    getItem: (key) => values.get(String(key)) ?? null,
    setItem: (key, value) => values.set(String(key), String(value)),
    removeItem: (key) => values.delete(String(key)),
    clear: () => values.clear(),
  };
  function createElement() {
    return {
      style: { setProperty: noop },
      dataset: {},
      classList: { add: noop, remove: noop, toggle: noop },
      setAttribute: noop,
      appendChild: (child) => child,
      removeChild: (child) => child,
      addEventListener: noop,
      removeEventListener: noop,
    };
  }
  const document = {
    readyState: 'loading',
    baseURI: location.href,
    documentElement: createElement(),
    head: createElement(),
    body: createElement(),
    createElement,
    createElementNS: createElement,
    addEventListener: noop,
    removeEventListener: noop,
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const window = createContext({
    document, localStorage, location, console, URL, URLSearchParams, performance, setTimeout, clearTimeout,
    addEventListener: noop, removeEventListener: noop,
  });
  window.window = window;
  window.self = window;
  document.defaultView = window;
  return window;
}

function observeRegistration(target, method, record) {
  const original = target?.[method];
  if (typeof original !== 'function') return;
  target[method] = function (...args) {
    const result = original.apply(this, args);
    record(...args);
    return result;
  };
}

function observeBundles(CSLab, manifests) {
  let registering = false;
  for (const target of [CSLab, CSLab.loader]) {
    const registerBundle = target?.registerBundle;
    if (typeof registerBundle !== 'function') continue;
    target.registerBundle = function (manifest) {
      // 公开注册方法可以委托给 Loader，同一次登记只记录一次。
      if (registering) return registerBundle.call(this, manifest);
      registering = true;
      try {
        const result = registerBundle.call(this, manifest);
        manifests.push(manifest);
        return result;
      } finally {
        registering = false;
      }
    };
  }
}

function isFile(filename) {
  try {
    return statSync(filename).isFile();
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
    throw error;
  }
}

export function loadSandbox(root = projectRoot) {
  const sandbox = createBrowserContext(root);
  const loadedScripts = [];
  const load = (relativePath) => {
    const filename = path.resolve(root, relativePath);
    runInContext(readFileSync(filename, 'utf8'), sandbox, { filename, timeout: 5000 });
    loadedScripts.push(relativePath);
  };
  const loadIfPresent = (relativePath) => {
    if (isFile(path.resolve(root, relativePath))) load(relativePath);
  };
  const hasManifest = isFile(path.resolve(root, manifestPath));
  load('src/js/core/app-core.js');
  const CSLab = sandbox.window.CSLab;
  if (!CSLab) throw new Error('app-core.js 未初始化 window.CSLab');

  const indexEntries = [];
  const registeredTopics = new Map();
  const registeredMatrices = [];
  const registeredBundles = [];
  const algoVisualizers = new Map();
  const visualizers = new Map();
  const bundleRegistrations = new Map();
  let currentRegistrations;
  const loadedBundles = [];
  const missingBundles = [];
  const bundleErrors = [];
  if (hasManifest) {
    for (const file of coreScripts) loadIfPresent(`src/js/core/${file}`);
    for (const file of primitiveScripts) loadIfPresent(`src/js/primitives/${file}`);
  }
  observeRegistration(CSLab, 'registerTopic', (topic) => {
    registeredTopics.set(topic?.id, topic);
    currentRegistrations?.push(topic);
  });
  observeRegistration(CSLab, 'registerVisualizer', (id, mount) => visualizers.set(id, mount));

  if (hasManifest) {
    // 保留应用注册逻辑，通过契约方法读取私有注册表中的条目。
    observeRegistration(CSLab, 'registerTopicIndex', (entries) => indexEntries.push(...entries));
    observeRegistration(CSLab, 'registerComparisonMatrix', (matrix) => registeredMatrices.push(matrix));
    observeRegistration(CSLab, 'registerAlgoVisualizer', (id, factory) => algoVisualizers.set(id, factory));
    observeBundles(CSLab, registeredBundles);
    for (const file of registryScripts) loadIfPresent(`src/js/registry/${file}`);
    load(manifestPath);
    loadIfPresent('src/js/core/router-ui.js');
  }

  const bundles = registeredBundles.length ? registeredBundles : valuesOf(CSLab.bundles);
  const guidesByPath = new Map();
  function loadGuide(guidePath) {
    if (guidePath === undefined || guidesByPath.has(guidePath)) return;
    // 模拟直接打开专题时的空注册表，避免其他文件提前注册的讲解掩盖路径错配。
    const allGuides = CSLab.guidedLessons ?? Object.create(null);
    CSLab.guidedLessons = Object.create(null);
    try {
      load(guidePath);
      guidesByPath.set(guidePath, CSLab.guidedLessons);
      Object.assign(allGuides, CSLab.guidedLessons);
    } finally {
      CSLab.guidedLessons = allGuides;
    }
  }

  for (const bundle of bundles) {
    const { bundleId, scriptPath, guidePath } = bundle ?? {};
    const relative = typeof scriptPath === 'string' ? scriptPath.replaceAll('\\', '/') : '';
    if (!relative || /^(?:\/|[a-z]+:)/i.test(relative) || relative.split('/').includes('..')) {
      bundleErrors.push(`${bundleId ?? '未命名 Bundle'} 的 scriptPath 必须指向仓库内的相对路径`);
      continue;
    }
    if (isFile(path.resolve(root, relative))) {
      currentRegistrations = [];
      try {
        load(relative);
        loadGuide(guidePath);
        bundleRegistrations.set(bundleId, currentRegistrations);
        loadedBundles.push(bundleId);
      } catch (error) {
        bundleErrors.push(`${bundleId} 加载失败（${relative}） ${error?.message ?? String(error)}`);
      } finally {
        currentRegistrations = undefined;
      }
    } else {
      missingBundles.push(bundleId);
    }
  }

  const legacyFiles = legacyDetails.filter((relativePath) => isFile(path.resolve(root, relativePath)));
  const legacyTopicIds = new Set();
  if (legacyFiles.length) {
    const registerTopic = CSLab.registerTopic;
    const loaded = new Set(loadedBundles);
    CSLab.registerTopic = function (topic) {
      const bundleId = CSLab.getTopicIndexEntry?.(topic?.id)?.bundleId;
      // Bundle 一旦加载，其详情必须由该 Bundle 提供，避免旧文件掩盖遗漏。
      if (loaded.has(bundleId)) return;
      registerTopic.call(this, topic);
      legacyTopicIds.add(topic?.id);
    };
    try {
      for (const file of legacyFiles) load(file);
    } finally {
      CSLab.registerTopic = registerTopic;
    }
  }

  const topics = registeredTopics.size ? [...registeredTopics.values()] : valuesOf(CSLab.topics ?? CSLab.getTopics?.());
  for (const [id, mount] of entriesOf(CSLab.visualizers)) {
    if (!visualizers.has(id)) visualizers.set(id, mount);
  }
  for (const topic of topics) {
    const id = topic?.id;
    const mount = CSLab.getVisualizer?.(id);
    if (mount && !visualizers.has(id)) visualizers.set(id, mount);
  }
  for (const [id, factory] of entriesOf(CSLab.algoVisualizers)) {
    if (!algoVisualizers.has(id)) algoVisualizers.set(id, factory);
  }
  const algoBuilders = new Map(entriesOf(CSLab.algoBuilders));
  for (const [id, factory] of algoVisualizers) {
    if (typeof factory?.buildFrames === 'function') algoBuilders.set(id, factory.buildFrames.bind(factory));
  }
  for (const [id, builder] of algoBuilders) {
    if (typeof builder !== 'function') continue;
    algoBuilders.set(id, (input, options) => {
      // 通过 vm 调用，步数保护失效时仍可结束校验。
      sandbox.__cslabFrameCheck = { builder, input, options };
      try {
        return runInContext('__cslabFrameCheck.builder(__cslabFrameCheck.input, __cslabFrameCheck.options)', sandbox, { timeout: 5000 });
      } finally {
        delete sandbox.__cslabFrameCheck;
      }
    });
  }

  return {
    topics, guidedLessons: CSLab.guidedLessons ?? {}, guidesByPath,
    topicIndex: indexEntries.length ? indexEntries : valuesOf(CSLab.topicIndex),
    domains: valuesOf(CSLab.domains ?? CSLab.getDomains?.()),
    roadmap: CSLab.roadmap ?? null,
    comparisonMatrices: registeredMatrices.length ? registeredMatrices : valuesOf(CSLab.comparisonMatrices),
    bundles, bundleRegistrations, algoBuilders, algoVisualizers, visualizers,
    hasManifest, legacyFiles, legacyTopicIds, loadedScripts, loadedBundles, missingBundles, bundleErrors,
  };
}

// 沙箱中的 Map 来自另一个 realm，不能用宿主的 instanceof Map 判定。
function entriesOf(collection) {
  if (!collection) return [];
  if (typeof collection.get === 'function' && typeof collection.entries === 'function') {
    return Array.from(collection.entries());
  }
  return Object.entries(collection);
}

function valuesOf(collection) {
  return entriesOf(collection).map(([, value]) => value);
}

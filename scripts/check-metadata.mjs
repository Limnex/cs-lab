import { isMain, runCli } from './verify-all.mjs';

const legacyIds = [
  'array', 'singly-linked-list', 'doubly-linked-list', 'stack', 'queue', 'circular-queue', 'deque',
  'hash-table', 'general-tree', 'bst', 'min-heap', 'trie', 'graph', 'union-find',
];
export const topicCodes = Array.from({ length: 55 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`);
export const languages = ['cpp', 'python'];
const matrixIds = ['ds-overview', 'sorting-family', 'shortest-path', 'knapsack-family', 'balanced-bst'];
const expectedBundleIds = [
  'basic-ds-linear', 'basic-ds-str-hash', 'basic-ds-tree-graph',
  'basic-algo-foundations', 'basic-algo-sorting', 'basic-algo-linear-tech', 'basic-algo-graph',
  'adv-ds-heap-mono', 'adv-ds-dsu-trie', 'adv-ds-range-tree', 'adv-ds-balanced-bst',
  'adv-algo-dp-core', 'adv-algo-dp-complex', 'adv-algo-str-graph',
];
const milestones = ['M0.3', 'M1', 'M2', 'M3', 'M4'];
const levels = ['good', 'ok', 'warn', 'bad'];
const kinds = ['ds', 'algo'];
const policies = ['stdlib', 'template-only'];

export function nonBlank(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function codeFieldsFor(topic) {
  switch (topic.codePolicy) {
    case 'template-only': return ['templateCode'];
    case 'stdlib':
    case undefined: return ['builtinCode', 'customCode'];
    default: return [];
  }
}

export function codeVariantsFor(topic) {
  return [[topic.id, topic], ...Object.entries(topic.submodeDetails ?? {}).map(([mode, detail]) => [`${topic.id}/${mode}`, detail])];
}

function textFields(value, fields) {
  return fields.every((field) => nonBlank(value?.[field]));
}

function textList(values, minimum = 0) {
  return Array.isArray(values) && values.length >= minimum && values.every(nonBlank);
}

function validBadge(badge) {
  return nonBlank(badge?.text) && levels.includes(badge.level);
}

function checkUnique(values, field, label, errors) {
  const keys = new Set();
  for (const value of values) {
    const key = value?.[field];
    if (!nonBlank(key)) errors.push(`${label}存在空 ${field}`);
    else if (keys.has(key)) errors.push(`${label}存在重复 ${field} ${key}`);
    else keys.add(key);
  }
  return keys;
}

function requireSet(actual, expected, label, errors) {
  const missing = expected.filter((value) => !actual.has(value));
  const extra = [...actual].filter((value) => !expected.includes(value));
  if (missing.length) errors.push(`${label}缺少 ${missing.join('、')}`);
  if (extra.length) errors.push(`${label}包含未定义条目 ${extra.join('、')}`);
}

function checkRegistry(data, topicIds, strict, errors) {
  const indexIds = checkUnique(data.topicIndex, 'id', '专题索引', errors);
  const indexCodes = checkUnique(data.topicIndex, 'code', '专题索引', errors);
  requireSet(indexCodes, topicCodes, '专题索引', errors);

  const indexById = new Map(data.topicIndex.filter(Boolean).map((entry) => [entry.id, entry]));
  const bundleIds = checkUnique(data.bundles, 'bundleId', 'Bundle 清单', errors);
  requireSet(bundleIds, expectedBundleIds, 'Bundle 清单', errors);
  checkUnique(data.bundles, 'scriptPath', 'Bundle 清单', errors);
  const owners = new Map();
  const loaded = new Set(data.loadedBundles);
  for (const bundle of data.bundles.filter(Boolean)) {
    if (!textList(bundle.topicIds, 1)) {
      errors.push(`Bundle ${bundle.bundleId} 的 topicIds 必须为非空专题 ID 列表`);
      continue;
    }
    for (const id of bundle.topicIds) {
      if (!indexById.has(id)) errors.push(`Bundle ${bundle.bundleId} 引用了索引中不存在的专题 ${id}`);
      if (owners.has(id)) errors.push(`专题 ${id} 在 Bundle 清单中重复登记`);
      owners.set(id, bundle.bundleId);
    }
    if (loaded.has(bundle.bundleId)) {
      if (bundle.pending) errors.push(`Bundle ${bundle.bundleId} 已落地，须移除清单中的 pending 标记`);
      const registered = checkUnique(data.bundleRegistrations.get(bundle.bundleId) ?? [], 'id', `Bundle ${bundle.bundleId} 的注册`, errors);
      if (!bundle.topicIds.some((id) => registered.has(id))) {
        errors.push(`已加载的 Bundle ${bundle.bundleId} 至少须注册一个归属专题`);
      }
      for (const id of registered) {
        if (!bundle.topicIds.includes(id)) errors.push(`Bundle ${bundle.bundleId} 注册了不属于该包的专题 ${id}`);
      }
    }
  }

  const domainIds = new Set(data.domains.map((domain) => domain.id));
  for (const entry of indexById.values()) {
    if (!textFields(entry, ['domainId', 'category', 'name', 'enName', 'badge', 'summary'])
      || !kinds.includes(entry.kind) || !policies.includes(entry.codePolicy)
      || !['L1', 'L2', 'L3'].includes(entry.difficulty) || !textList(entry.aliases) || !milestones.includes(entry.milestone)
      || !domainIds.has(entry.domainId) || (entry.kind === 'algo' && typeof entry.hasCustomInput !== 'boolean')) {
      errors.push(`索引 ${entry.id ?? entry.code} 的基础字段不符合 TopicIndexEntry 契约`);
    }
    if (entry.submodes !== undefined) {
      if (!Array.isArray(entry.submodes) || !entry.submodes.length) errors.push(`索引 ${entry.id} 的子模式必须为非空数组`);
      else {
        checkUnique(entry.submodes, 'key', `索引 ${entry.id} 的子模式`, errors);
        if (!entry.submodes.every((mode) => nonBlank(mode?.label) &&
          (mode.difficulty === undefined || ['L1', 'L2', 'L3'].includes(mode.difficulty)))) {
          errors.push(`索引 ${entry.id} 的子模式缺少有效标签或难度`);
        }
      }
    }
    if (!bundleIds.has(entry.bundleId) || owners.get(entry.id) !== entry.bundleId) {
      errors.push(`索引 ${entry.id} 与 Bundle 清单的归属不一致（${entry.bundleId ?? '未声明'}）`);
    }
    const baseline = entry.milestone === 'M0.3' || entry.statusTag === 'extended';
    if (baseline && loaded.has(entry.bundleId) && !topicIds.has(entry.id)) {
      errors.push(`已加载的 Bundle ${entry.bundleId} 未注册专题 ${entry.id}`);
    }
  }
  if (data.legacyFiles?.length && !strict) {
    for (const id of legacyIds) {
      const index = indexById.get(id === 'circular-queue' ? 'queue' : id);
      if (!loaded.has(index?.bundleId) && !data.legacyTopicIds?.has(id)) {
        errors.push(`过渡期存量详情缺失 ${id}`);
      }
    }
  }
  for (const topic of data.topics.filter(Boolean)) {
    const index = indexById.get(topic.id === 'circular-queue' && !strict ? 'queue' : topic.id);
    const legacy = !strict && data.legacyTopicIds?.has(topic.id) && legacyIds.includes(topic.id)
      && topic.domainId === 'data-structures' && !loaded.has(index?.bundleId);
    if (!index) {
      errors.push(`详情 ${topic.id} 缺少专题索引`);
      continue;
    }
    if (legacy) continue;
    const mismatches = ['code', 'domainId', 'bundleId', 'kind', 'codePolicy'].filter((field) => topic[field] !== index[field]);
    if (mismatches.length) errors.push(`详情 ${topic.id} 的 ${mismatches.join('、')} 与索引不一致`);
    if (!['stack', 'queue'].includes(topic.id) || !Array.isArray(index.submodes)) continue;
    // 首个模式使用专题自身的代码，其余模式必须提供独立详情。
    for (const mode of index.submodes.slice(1)) {
      if (mode?.key && !topic.submodeDetails?.[mode.key]) {
        errors.push(`${topic.id}/${mode.key} 缺少索引声明的子模式实现`);
      }
    }
  }

  if (strict) {
    if (bundleIds.size !== 14 || loaded.size !== 14 || !data.hasManifest) {
      errors.push(`严格模式要求 14 个 Bundle 全部落地，已登记 ${bundleIds.size} 个、已加载 ${loaded.size} 个`);
    }
    const missing = [...indexIds].filter((id) => !topicIds.has(id));
    if (topicIds.size !== 55 || missing.length) {
      errors.push(`严格模式要求全部 55 个专题实装，已有 ${topicIds.size} 个${missing.length ? `，尚缺 ${missing.join('、')}` : ''}`);
    }
  }
}

function checkTopic(topic, strict, errors, lesson) {
  const label = topic.id ?? '未命名专题';
  if (!textFields(topic, ['id', 'name', 'keyTakeaway'])) errors.push(`${label} 缺少 id、name 或 keyTakeaway`);
  const algo = topic.kind === 'algo';
  const complexity = algo ? ['best', 'average', 'worst', 'space'] : ['access', 'search', 'insert', 'delete', 'space'];
  if (!complexity.every((key) => validBadge(topic.complexity?.[key]))) errors.push(`${label} 的 complexity 字段不完整`);
  if (!Array.isArray(topic.scenarios) || topic.scenarios.length < 3) {
    errors.push(`${label} 至少需要 3 个应用场景`);
  }
  if (Array.isArray(topic.scenarios)) {
    for (const [i, scenario] of topic.scenarios.entries()) {
      if (!textFields(scenario, ['title', 'tag', 'why', 'example'])) errors.push(`${label} 的场景 ${i + 1} 缺少必填字段`);
    }
  }
  if (lesson !== undefined) {
    if (!nonBlank(lesson?.concept) ||
        !Array.isArray(lesson.implementations) || lesson.implementations.length < 2 ||
        !lesson.implementations.every((row) => textFields(row, ['name', 'cost', 'tradeoff'])) ||
        !textFields(lesson.exercise, ['title', 'prompt']) || !textList(lesson.exercise.steps, 2) ||
        !Array.isArray(lesson.checks) || lesson.checks.length < 2 ||
        !lesson.checks.every((row) => textFields(row, ['question', 'answer']))) {
      errors.push(`${label} 的专题讲解缺少概念、实现对照、例题或自测`);
    }
  }
  if (!textList(topic.pitfalls, 2)) errors.push(`${label} 至少需要 2 条非空易错点`);
  if (algo && (!Array.isArray(topic.presets) || topic.presets.length < 3)) {
    errors.push(`${label} 至少需要 3 组算法预设`);
  }
  if (Array.isArray(topic.presets)) {
    checkUnique(topic.presets, 'id', `${label} 的预设`, errors);
    for (const [i, preset] of topic.presets.entries()) {
      if (!nonBlank(preset?.label) || !preset.input || typeof preset.input !== 'object' || Array.isArray(preset.input)) {
        errors.push(`${label} 的预设 ${i + 1} 缺少 label 或 input`);
      }
      if (preset?.submode !== undefined && !Array.isArray(topic.submodes)) {
        errors.push(`${label} 的预设 ${i + 1} 缺少子模式定义`);
      } else if (preset?.submode !== undefined && !topic.submodes.some((mode) => mode?.key === preset.submode)) {
        errors.push(`${label} 的预设 ${i + 1} 引用了未定义的子模式 ${preset.submode}`);
      }
    }
  }

  const modeKeys = new Set(Array.isArray(topic.submodes) ? topic.submodes.map((mode) => mode?.key) : []);
  if (topic.pendingSubmodes !== undefined && (!textList(topic.pendingSubmodes)
      || topic.pendingSubmodes.some((mode) => !modeKeys.has(mode)) || (strict && topic.pendingSubmodes.length))) {
    errors.push(`${label} 的待实现子模式不符合当前阶段要求`);
  }
  if (topic.submodeDetails !== undefined && (!topic.submodeDetails || typeof topic.submodeDetails !== 'object'
      || Array.isArray(topic.submodeDetails) || Object.keys(topic.submodeDetails).some((mode) => !modeKeys.has(mode)))) {
    errors.push(`${label} 的子模式详情指向未定义的子模式或格式无效`);
  }
  const variants = codeVariantsFor(topic);
  for (const [variant, detail] of variants) checkCode(topic, variant, detail, errors);
  if (topic.id === 'queue' || topic.id === 'stack') {
    for (const language of languages) {
      const code = variants.map(([, detail]) => detail?.[language]?.customCode).filter(nonBlank);
      if (code.length !== new Set(code).size) errors.push(`${label} 的 ${language} 子模式重复使用同一手写实现`);
    }
  }
}

function checkCode(topic, label, detail, errors) {
  const fields = codeFieldsFor(topic);
  if (!fields.length) {
    errors.push(`${label} 的 codePolicy 无效（${topic.codePolicy}）`);
    return;
  }
  for (const language of languages) {
    const code = detail?.[language];
    const prefix = `${label}.${language}`;
    if (!textFields(code, fields)) errors.push(`${prefix} 缺少 ${fields.join(' / ')} 示例`);
    if (!textList(code?.tips)) errors.push(`${prefix} 的 tips 必须为字符串数组`);
    if (topic.codePolicy === 'template-only') {
      if (!nonBlank(code?.noStdlibNotice) || !textList(code?.underlyingHeaders)) {
        errors.push(`${prefix} 缺少标准库声明或 underlyingHeaders`);
      }
      if (code?.ecosystemRef !== undefined && !textFields(code.ecosystemRef, ['library', 'apiHint', 'note'])) {
        errors.push(`${prefix} 的 ecosystemRef 字段不完整`);
      }
    } else if (!textFields(code, ['header', 'container']) || !Array.isArray(code.apis) || !code.apis.length
      || !code.apis.every((api) => Array.isArray(api) ? api.length === 3 && api.every(nonBlank)
        : textFields(api, ['api', 'desc', 'complexity']))) {
      errors.push(`${prefix} 缺少标准库头文件说明、容器或完整 API 速查表`);
    }
  }
}

function checkMatrices(data, strict, errors) {
  const ids = checkUnique(data.comparisonMatrices, 'id', '对比矩阵', errors);
  if (strict || data.hasManifest) requireSet(ids, matrixIds, '对比矩阵', errors);
  const topics = new Map([...data.topics, ...data.topicIndex].filter(Boolean).map((topic) => [topic.id, topic]));
  for (const matrix of data.comparisonMatrices.filter(Boolean)) {
    const label = `矩阵 ${matrix.id}`;
    if (!textFields(matrix, ['title', 'description'])) errors.push(`${label} 缺少标题或说明`);
    if (!Array.isArray(matrix.columns) || !matrix.columns.length || !Array.isArray(matrix.rows) || !matrix.rows.length) {
      errors.push(`${label} 必须至少有 1 列和 1 行`);
      continue;
    }
    const keys = checkUnique(matrix.columns, 'key', `${label} 的列`, errors);
    if (!matrix.columns.every((column) => nonBlank(column?.label))) errors.push(`${label} 有空列名`);
    for (const [i, row] of matrix.rows.entries()) {
      const rowLabel = `${label} 第 ${i + 1} 行`;
      if (row?.topicId !== undefined && !topics.has(row.topicId)) errors.push(`${rowLabel} 指向未知专题 ${row.topicId}`);
      const submodes = topics.get(row?.topicId)?.submodes;
      if (row?.submode !== undefined && (!Array.isArray(submodes) || !submodes.some((mode) => mode?.key === row.submode))) {
        errors.push(`${rowLabel} 指向未知子模式 ${row.submode}`);
      }
      for (const key of keys) {
        const cell = row?.cells?.[key];
        if (!nonBlank(cell) && !validBadge(cell)) errors.push(`${rowLabel} 缺少有效的 ${key} 单元格`);
      }
    }
  }
}

export function check(data, { strict, topic } = {}) {
  const errors = [];
  const topicIds = checkUnique(data.topics, 'id', '已加载专题', errors);
  if (data.hasManifest || data.topicIndex.length || strict) checkRegistry(data, topicIds, strict, errors);
  else requireSet(topicIds, legacyIds, '存量专题', errors);

  const details = data.topics.filter((entry) => entry && (strict || !topic || entry.id === topic));
  for (const id of Object.keys(data.guidedLessons ?? {})) {
    if (!topicIds.has(id)) errors.push(`讲解 ${id} 没有对应专题`);
  }
  const guidePaths = new Map((data.bundles ?? []).filter(Boolean).map(bundle => [bundle.bundleId, bundle.guidePath]));
  let guides = 0;
  for (const detail of details) {
    const path = guidePaths.get(detail.bundleId);
    const lesson = detail.lesson ?? data.guidesByPath?.get(path)?.[detail.id];
    if (lesson !== undefined) guides += 1;
    else if (path) errors.push(`${detail.id} 在讲解文件 ${path} 中没有对应条目`);
    else if (strict) errors.push(`${detail.id} 缺少内嵌讲解或 guidePath`);
    checkTopic(detail, strict, errors, lesson);
  }
  checkMatrices(data, strict, errors);
  const target = topic && !details.length ? `，${topic} 的详情尚未落地` : '';
  return { summary: `检查 ${data.topicIndex.length} 项索引、${details.length} 项专题详情、${guides} 节专题讲解、${data.comparisonMatrices.length} 组矩阵${target}。`, errors };
}

if (isMain(import.meta.url)) void runCli(undefined, 'meta');

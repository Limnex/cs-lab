import { topicCodes } from './check-metadata.mjs';
import { isMain, runCli } from './verify-all.mjs';

const nodeIds = Array.from({ length: 56 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`);

export function check({ roadmap, topicIndex, topics }, { strict } = {}) {
  const errors = [];
  if (!roadmap) {
    if (strict) errors.push('严格模式要求注册 CSLab.roadmap');
    return { summary: strict ? '路线未注册。' : 'CSLab.roadmap 尚未落地，跳过检查。', errors };
  }

  const stages = roadmap.getStages?.();
  const expectedStages = new Set(Array.from({ length: 8 }, (_, i) => `stage-${i + 1}`));
  if (!Array.isArray(stages) || stages.length !== expectedStages.size ||
    new Set(stages.map((stage) => stage?.id)).size !== expectedStages.size ||
    stages.some((stage) => !expectedStages.has(stage?.id) || stage.id !== `stage-${stage.order}`)) {
    errors.push('路线必须包含完整的 8 个阶段及对应序号');
  }
  const nodes = roadmap.getNodes?.() ?? roadmap.nodes;
  if (!Array.isArray(nodes)) return { summary: '无法读取路线节点。', errors: ['roadmap 必须提供节点列表'] };
  const index = new Map([...topics, ...topicIndex].filter(Boolean).map((entry) => [entry.id, entry]));
  const expectedNodes = new Set(nodeIds);
  const byId = new Map();
  const orders = new Set();
  const covered = new Set();
  for (const node of nodes) {
    const id = node?.nodeId;
    if (!expectedNodes.has(id) || byId.has(id)) {
      errors.push(`路线节点编号无效或重复（${id ?? '未填写'}）`);
      continue;
    }
    byId.set(id, node);
    if (!Number.isInteger(node.order) || node.order < 1 || node.order > nodeIds.length || orders.has(node.order)) {
      errors.push(`${id} 的 order 无效或重复（${node.order}）`);
    }
    orders.add(node.order);
    if (!expectedStages.has(node.stageId)) errors.push(`${id} 引用了未登记阶段 ${node.stageId}`);
    const topic = index.get(node.topicId);
    if (!topicCodes.includes(topic?.code)) errors.push(`${id} 引用了未登记专题 ${node.topicId}`);
    else covered.add(topic.code);
    const submodes = topic?.submodes;
    if (node.targetSubmode !== undefined && (!Array.isArray(submodes) || !submodes.some((mode) => mode?.key === node.targetSubmode))) {
      errors.push(`${id} 指向了未登记的子模式 ${node.targetSubmode}`);
    }
  }
  const missingNodes = nodeIds.filter((id) => !byId.has(id));
  const missingTopics = topicCodes.filter((code) => !covered.has(code));
  if (missingNodes.length) errors.push(`路线缺少节点 ${missingNodes.join('、')}`);
  if (missingTopics.length) errors.push(`路线未覆盖专题 ${missingTopics.join('、')}`);

  const inversions = new Set();
  for (const [id, node] of byId) {
    if (!Array.isArray(node.prereqNodeIds)) {
      errors.push(`${id} 缺少 prereqNodeIds 列表`);
      continue;
    }
    for (const prereqId of node.prereqNodeIds) {
      const prereq = byId.get(prereqId);
      if (!prereq) errors.push(`${id} 引用了不存在的前置节点 ${prereqId}`);
      else if (prereqId >= id || prereq.order >= node.order) inversions.add(`${id} ← ${prereqId}`);
    }
  }

  if (typeof roadmap.validateTopology === 'function') {
    const topology = roadmap.validateTopology();
    if (typeof topology?.ok !== 'boolean' || !Array.isArray(topology.inversions)) {
      errors.push('roadmap.validateTopology() 返回值不符合设计契约');
    } else {
      for (const entry of topology.inversions) inversions.add(`${entry?.nodeId} ← ${entry?.prereqId}`);
      if (!topology.ok && !topology.inversions.length) errors.push('路线服务报告拓扑不通过');
    }
  }
  for (const link of inversions) errors.push(`前置倒置 ${link}`);

  const treeDp = byId.get('S47');
  const dependentKnapsack = byId.get('S48');
  if (!(dependentKnapsack?.order > treeDp?.order)
    || dependentKnapsack?.targetSubmode !== 'dependency'
    || index.get(dependentKnapsack?.topicId)?.code !== 'T45'
    || index.get(treeDp?.topicId)?.code !== 'T47'
    || !Array.isArray(dependentKnapsack.prereqNodeIds)
    || !['S45', 'S47'].every((id) => dependentKnapsack.prereqNodeIds.includes(id))) {
    errors.push('S48 须在 S47 树形 DP 之后，以 S45 和 S47 为前置，并指向 T45 的 dependency 子模式');
  }

  return { summary: `检查 ${byId.size}/56 个节点，覆盖 ${covered.size}/55 个专题，倒置数=${inversions.size}。`, errors };
}

if (isMain(import.meta.url)) void runCli(undefined, 'dag');

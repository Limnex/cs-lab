(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;
  var key = 'cslab_progress_v1';
  var stages = [];
  var nodes = [];
  var byId = new Map();
  var statuses = new Map();
  var listeners = new Set();
  var validStatuses = ['unstarted', 'learning', 'mastered'];

  try {
    var saved = JSON.parse(global.localStorage.getItem(key));
    if (saved && saved.version === 1 && saved.nodes) {
      Object.entries(saved.nodes).forEach(function (pair) {
        if (validStatuses.includes(pair[1])) statuses.set(pair[0], pair[1]);
      });
    }
  } catch (error) { /* 会话内存降级 */ }

  function getStatus(id) { return statuses.get(id) || 'unstarted'; }

  function getSummary() {
    var result = { total: nodes.length, mastered: 0, learning: 0, unstarted: 0, percent: 0, byStage: {} };
    stages.forEach(function (stage) {
      result.byStage[stage.id] = { total: 0, mastered: 0, learning: 0 };
    });
    nodes.forEach(function (node) {
      var status = getStatus(node.nodeId);
      result[status] += 1;
      var stage = result.byStage[node.stageId];
      if (!stage) return;
      stage.total += 1;
      if (status !== 'unstarted') stage[status] += 1;
    });
    result.percent = result.total ? Math.round(100 * result.mastered / result.total) : 0;
    return result;
  }

  function save() {
    try {
      global.localStorage.setItem(key, JSON.stringify({
        version: 1, updatedAt: new Date().toISOString(), nodes: Object.fromEntries(statuses)
      }));
    } catch (error) { /* 会话内存降级 */ }
    var summary = getSummary();
    listeners.forEach(function (cb) {
      try { cb(summary); } catch (error) { console.error(error); }
    });
  }

  CSLab.roadmap = {
    register: function (stageList, nodeList) {
      stages = stageList.slice().sort(function (a, b) { return a.order - b.order; });
      nodes = nodeList.slice().sort(function (a, b) { return a.order - b.order; });
      byId = new Map(nodes.map(function (node) { return [node.nodeId, node]; }));
    },
    getStages: function () { return stages.slice(); },
    getNodes: function () { return nodes.slice(); },
    getNodeById: function (id) { return byId.get(id) || null; },
    getNodesByTopic: function (id, submode) {
      if (id === 'circular-queue') { id = 'queue'; submode = 'circular'; }
      var related = nodes.filter(function (node) { return node.topicId === id; });
      if (submode == null) return related;
      var exact = related.filter(function (node) { return node.targetSubmode === submode; });
      return exact.length ? exact : related.filter(function (node) { return !node.targetSubmode; });
    },
    getMissingPrereqs: function (id) {
      var node = byId.get(id);
      return node ? node.prereqNodeIds.map(function (prereq) { return byId.get(prereq); })
        .filter(function (prereq) { return prereq && getStatus(prereq.nodeId) !== 'mastered'; }) : [];
    },
    getNextRecommendedNode: function () {
      return nodes.find(function (node) { return getStatus(node.nodeId) !== 'mastered'; }) || null;
    },
    validateTopology: function () {
      var inversions = [];
      nodes.forEach(function (node) {
        node.prereqNodeIds.forEach(function (prereqId) {
          var prereq = byId.get(prereqId);
          if (!prereq || prereq.order >= node.order || prereqId >= node.nodeId) {
            inversions.push({ nodeId: node.nodeId, prereqId: prereqId });
          }
        });
      });
      return { ok: inversions.length === 0, inversions: inversions };
    }
  };
  CSLab.progress = {
    getStatus: getStatus,
    setStatus: function (id, status) {
      if (!byId.has(id) || !validStatuses.includes(status) || getStatus(id) === status) return;
      if (status === 'unstarted') statuses.delete(id);
      else statuses.set(id, status);
      save();
    },
    getSummary: getSummary,
    resetAll: function () { statuses.clear(); save(); },
    onProgressChange: function (cb) {
      if (typeof cb === 'function') listeners.add(cb);
      return function () { listeners.delete(cb); };
    }
  };
})(window);

(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;
  function ok(data) { return { ok: true, data: data }; }
  function fail(message) { return { ok: false, message: message }; }
  function clean(raw) { return String(raw == null ? '' : raw).trim(); }
  function split(raw) { return raw.split(/\s*[,，]\s*|\s+/); }
  function number(raw) {
    if (typeof raw === 'number') return raw;
    return typeof raw === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) ? Number(raw) : NaN;
  }

  function parseNumbers(values, opts) {
    var result = [];
    for (var i = 0; i < values.length; i += 1) {
      var value = number(values[i]);
      var label = '第 ' + (i + 1) + ' 个元素';
      if (!Number.isFinite(value)) return fail(label + '不是有效数字。');
      if (opts.minVal !== undefined && value < opts.minVal) return fail(label + '小于下限 ' + opts.minVal + '。');
      if (opts.maxVal !== undefined && value > opts.maxVal) return fail(label + '大于上限 ' + opts.maxVal + '。');
      if (opts.requireSorted && i > 0 && value < result[i - 1]) return fail(label + '小于前一项，请按非递减顺序输入。');
      result.push(value);
    }
    return ok(result);
  }

  function parseNumberArray(raw, opts) {
    opts = opts || {};
    raw = clean(raw);
    var limit = opts.maxLen ?? 20;
    var values;
    try { values = raw.startsWith('[') ? JSON.parse(raw) : (raw ? split(raw) : []); }
    catch (error) { return fail('数组格式无效，请用逗号或空格分隔数字。'); }
    if (!Array.isArray(values)) return fail('请输入一维数字数组。');
    if (!values.length && !opts.allowEmpty) return fail('请输入至少一个数字。');
    if (values.length > limit) return fail('元素个数 ' + values.length + ' 超出可视上限 ' + limit + '。');
    return parseNumbers(values, opts);
  }

  function parseString(raw, opts) {
    opts = opts || {};
    var value = String(raw ?? '');
    var size = Array.from(value).length;
    var max = opts.maxLen ?? 24;
    if (size < (opts.minLen ?? 0)) return fail('字符串长度至少为 ' + opts.minLen + '。');
    if (size > max) return fail('字符串长度 ' + size + ' 超出上限 ' + max + '。');
    if (opts.pattern && !new RegExp(opts.pattern).test(value)) return fail('字符串含有不符合要求的字符。');
    return ok(value);
  }

  function parseMatrix(raw, opts) {
    opts = opts || {};
    raw = clean(raw);
    var rows;
    try { rows = raw.startsWith('[') ? JSON.parse(raw) : (raw ? raw.split(/[;\n；]+/).map(function (line) { return split(line.trim()); }) : []); }
    catch (error) { return fail('矩阵格式无效，请每行填写一行矩阵。'); }
    if (!Array.isArray(rows) || !rows.length || !Array.isArray(rows[0]) || !rows[0].length) return fail('请输入非空二维矩阵。');
    var maxRows = opts.maxRows ?? 8;
    var maxCols = opts.maxCols ?? 8;
    var cols = rows[0].length;
    if (rows.length > maxRows) return fail('矩阵行数超出上限 ' + maxRows + '。');
    if (cols > maxCols) return fail('矩阵列数超出上限 ' + maxCols + '。');
    if (opts.squareOnly && rows.length !== cols) return fail('请输入行数与列数相等的方阵。');
    var result = [];
    for (var i = 0; i < rows.length; i += 1) {
      if (!Array.isArray(rows[i]) || rows[i].length !== cols) return fail('第 ' + (i + 1) + ' 行的列数应为 ' + cols + '。');
      var row = parseNumbers(rows[i], opts);
      if (!row.ok) return fail('矩阵第 ' + (i + 1) + ' 行：' + row.message);
      result.push(row.data);
    }
    return ok(result);
  }

  function parseGraph(raw, opts) {
    opts = opts || {};
    raw = clean(raw);
    var labels = [];
    var edgeRows;
    var explicit = false;
    if (raw.startsWith('{') || raw.startsWith('[')) {
      try {
        var parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return fail('请输入图的边列表。');
        edgeRows = Array.isArray(parsed) ? parsed : parsed.edges;
        if (!Array.isArray(parsed) && parsed.nodes !== undefined) {
          if (!Array.isArray(parsed.nodes)) return fail('顶点清单必须是数组。');
          if (parsed.nodes.some(function (node) { return typeof node !== 'string' && typeof node !== 'number'; })) {
            return fail('顶点名称须为字符串或数字。');
          }
          labels = parsed.nodes.map(clean);
          explicit = true;
        }
      } catch (error) { return fail('图的 JSON 格式无效。'); }
    } else {
      var lines = raw ? raw.split(/[;\n；]+/).map(function (line) { return line.trim(); }).filter(Boolean) : [];
      if (lines.length && /^(?:nodes|顶点)\s*[:：]/i.test(lines[0])) {
        var list = lines.shift().replace(/^[^:：]+[:：]\s*/, '');
        labels = list ? split(list) : [];
        explicit = true;
      }
      edgeRows = lines.map(split);
    }
    if (!Array.isArray(edgeRows)) return fail('请输入边列表，每条边填写起点、终点和可选权值。');
    if (labels.some(function (label) { return !label; }) || new Set(labels).size !== labels.length) return fail('顶点名称不能为空或重复。');
    var maxNodes = opts.maxNodes ?? 12;
    var maxEdges = opts.maxEdges ?? 25;
    if (edgeRows.length > maxEdges) return fail('边数 ' + edgeRows.length + ' 超出上限 ' + maxEdges + '。');
    var nodeIds = new Map(labels.map(function (label, index) { return [label, index]; }));
    function nodeId(rawNode) {
      if (typeof rawNode !== 'string' && typeof rawNode !== 'number') return -1;
      var label = clean(rawNode);
      if (!label) return -1;
      if (explicit && Number.isInteger(rawNode)) return rawNode >= 0 && rawNode < labels.length ? rawNode : -1;
      if (!nodeIds.has(label)) {
        if (explicit) return -1;
        nodeIds.set(label, labels.length);
        labels.push(label);
      }
      return nodeIds.get(label);
    }
    var edges = [];
    for (var i = 0; i < edgeRows.length; i += 1) {
      var edge = edgeRows[i];
      var label = '第 ' + (i + 1) + ' 条边';
      if (edge && !Array.isArray(edge) && typeof edge === 'object') edge = [edge.u, edge.v, edge.w];
      if (!Array.isArray(edge) || edge.length < 2 || edge.length > 3) return fail(label + '格式错误，请填写起点和终点。');
      var u = nodeId(edge[0]);
      var v = nodeId(edge[1]);
      if (u < 0 || v < 0) return fail(label + '引用了空名称或未声明的顶点。');
      var w = opts.weighted ? number(edge[2]) : 1;
      if (!Number.isFinite(w)) return fail(label + '缺少有效边权。');
      if (w < 0 && !opts.allowNegative) return fail(label + '权值为负，当前模式仅支持非负权。');
      edges.push({ u: u, v: v, w: w });
    }
    if (!labels.length) return fail('请输入至少一个顶点。');
    if (labels.length > maxNodes) return fail('顶点数 ' + labels.length + ' 超出上限 ' + maxNodes + '。');
    return ok({ nodes: labels, edges: edges });
  }

  function parseKnapsack(rawItems, capacityRaw, opts) {
    opts = opts || {};
    var capacity = number(clean(capacityRaw));
    var maxCapacity = opts.maxCapacity ?? 15;
    if (!Number.isSafeInteger(capacity) || capacity < 0 || capacity > maxCapacity) {
      return fail('容量须为 0 至 ' + maxCapacity + ' 的整数。');
    }
    var raw = clean(rawItems);
    if (!raw || /^\[\s*\]$/.test(raw)) return ok({ capacity: capacity, weights: [], values: [] });
    var items = parseMatrix(raw, { maxRows: opts.maxItems ?? 8, maxCols: 2 });
    if (!items.ok) return fail('物品列表：' + items.message);
    var weights = [];
    var values = [];
    for (var i = 0; i < items.data.length; i += 1) {
      var item = items.data[i];
      if (item.length !== 2 || !Number.isSafeInteger(item[0]) || item[0] <= 0 ||
          !Number.isSafeInteger(item[1]) || item[1] < 0) {
        return fail('第 ' + (i + 1) + ' 件物品须填写正整数重量与非负整数价值。');
      }
      weights.push(item[0]);
      values.push(item[1]);
    }
    return ok({ capacity: capacity, weights: weights, values: values });
  }

  function parseBigInt(raw, opts) {
    opts = opts || {};
    var value = clean(raw);
    if (!/^[+-]?\d+$/.test(value)) return fail('请输入十进制整数，可带正负号。');
    if (value.startsWith('-') && !opts.allowNegative) return fail('当前模式仅支持非负整数。');
    var digits = value.replace(/^[+-]/, '');
    var limit = opts.maxDigits ?? 24;
    if (digits.length > limit) return fail('数字位数 ' + digits.length + ' 超出上限 ' + limit + '。');
    return ok(value);
  }

  CSLab.validator = {
    parseNumberArray: parseNumberArray, parseString: parseString, parseMatrix: parseMatrix,
    parseGraph: parseGraph, parseKnapsack: parseKnapsack, parseBigInt: parseBigInt
  };
})(window);

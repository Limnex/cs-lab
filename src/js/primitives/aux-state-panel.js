(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  var primitives = CSLab.primitives || (CSLab.primitives = {});
  var esc = CSLab.escapeHtml;
  var tones = { info: '提示', success: '完成', warn: '注意', danger: '异常' };

  primitives.createAuxStatePanel = function (host, options) {
    options = options || {};
    var root = document.createElement('section');
    root.className = 'viz-aux';
    root.innerHTML = '<h3>' + esc(options.label || '辅助状态') + '</h3><div class="viz-aux-scroll">' +
      '<div class="viz-aux-values"></div><div class="viz-aux-dp" hidden><h4>状态转移表</h4>' +
      '<div class="viz-aux-matrix"></div><p class="viz-explanation"></p></div></div>';
    host.appendChild(root);
    var values = root.querySelector('.viz-aux-values');
    var dp = root.querySelector('.viz-aux-dp');
    var formula = dp.querySelector('p');
    var matrix = null;
    var lastHtml = null;

    function group(title, items) {
      return '<section><h4>' + title + '</h4><ul class="viz-aux-items">' +
        (items.length ? items.join('') : '<li>空</li>') + '</ul></section>';
    }

    return {
      render: function (data) {
        var html = '';
        if (data.variables) html += group('变量', data.variables.map(function (item) {
          return '<li data-state="' + (item.highlight ? 'active' : 'default') + '">' +
            esc(item.name) + ' = ' + esc(item.value) + (item.highlight ? ' <small>当前</small>' : '') + '</li>';
        }));
        [['stack', '栈 · 栈顶在右'], ['queue', '队列 · 队头在左'], ['deque', '双端队列']].forEach(function (entry) {
          if (data[entry[0]]) html += group(entry[1], data[entry[0]].map(function (value) {
            return '<li>' + esc(value) + '</li>';
          }));
        });
        if (data.priorityQueue) html += group('优先队列', data.priorityQueue.map(function (item) {
          return '<li>' + esc(item.label) + ' · 优先级 ' + esc(item.priority) + '</li>';
        }));
        if (data.logs) html += '<section><h4>操作日志</h4><ol class="viz-aux-logs">' + data.logs.map(function (log) {
          return '<li data-tone="' + esc(log.tone || 'info') + '"><strong>' + esc(tones[log.tone] || '提示') +
            '</strong> ' + esc(log.text) + '</li>';
        }).join('') + '</ol></section>';
        if (!html && !data.dpTable) html = '<p>当前帧没有辅助状态。</p>';
        if (html !== lastHtml) values.innerHTML = lastHtml = html;
        dp.hidden = !data.dpTable;
        if (data.dpTable) {
          var snapshot = data.dpTable;
          if (!matrix) matrix = primitives.createMatrixTableView(dp.querySelector('.viz-aux-matrix'), { label: 'DP 状态表' });
          matrix.render({
            rowHeaders: snapshot.rowLabels, colHeaders: snapshot.colLabels,
            cells: snapshot.values.map(function (row) {
              return row.map(function (text) { return { text: text }; });
            }),
            activeCell: snapshot.activeCell, sourceCells: snapshot.sourceCells
          });
          formula.textContent = snapshot.formulaText || '';
          formula.hidden = !snapshot.formulaText;
        }
      },
      destroy: function () {
        if (matrix) matrix.destroy();
        root.remove();
      }
    };
  };
  primitives.createAuxStatePanelView = primitives.createAuxStatePanel;
})(window);

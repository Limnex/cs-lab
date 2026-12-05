(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  var primitives = CSLab.primitives || (CSLab.primitives = {});
  var states = { active: '当前', source: '前驱', updated: '已更新', unreachable: '不可达' };
  var esc = CSLab.escapeHtml;
  var svgEl = CSLab.createSvgEl;

  primitives.createMatrixTableView = function (host, options) {
    options = options || {};
    var root = document.createElement('div');
    root.className = 'viz-matrix';
    var grid = document.createElement('div');
    grid.className = 'viz-matrix-grid';
    var table = document.createElement('table');
    table.setAttribute('aria-label', options.label || '矩阵状态');
    var links = svgEl('svg', { class: 'viz-matrix-links', 'aria-hidden': 'true' });
    grid.append(table, links);
    root.appendChild(grid);
    host.appendChild(root);
    var current = {};
    var previous = null;

    function findCell(position) {
      return position && table.querySelector('[data-row="' + position[0] + '"][data-col="' + position[1] + '"]');
    }

    function redrawLinks() {
      links.replaceChildren();
      var active = findCell(current.activeCell);
      if (!active) return;
      var box = grid.getBoundingClientRect();
      var target = active.getBoundingClientRect();
      var x2 = target.left + target.width / 2 - box.left;
      var y2 = target.top + 4 - box.top;
      (current.sourceCells || []).forEach(function (position) {
        var source = findCell(position);
        if (!source || source === active) return;
        var bounds = source.getBoundingClientRect();
        links.appendChild(svgEl('line', {
          x1: bounds.left + bounds.width / 2 - box.left, y1: bounds.top + 4 - box.top, x2: x2, y2: y2
        }));
      });
    }

    function click(event) {
      var cell = event.target.closest('[data-row][data-col]');
      if (cell && current.interactiveClick) current.interactiveClick(Number(cell.dataset.row), Number(cell.dataset.col));
    }
    table.addEventListener('click', click);
    var observer = typeof ResizeObserver === 'function' ? new ResizeObserver(redrawLinks) : null;
    if (observer) observer.observe(table);

    return {
      render: function (data) {
        current = data;
        var rows = data.cells || [];
        var headers = data.colHeaders || [];
        var sourceKeys = new Set((data.sourceCells || []).map(String));
        var activeKey = String(data.activeCell);
        var html = headers.length ? '<thead><tr>' + (data.rowHeaders ? '<td></td>' : '') + headers.map(function (header) {
          return '<th scope="col">' + esc(header) + '</th>';
        }).join('') + '</tr></thead>' : '';
        html += '<tbody>' + rows.map(function (row, r) {
          return '<tr>' + (data.rowHeaders ? '<th scope="row">' + esc(data.rowHeaders[r]) + '</th>' : '') +
            row.map(function (cell, c) {
              var key = r + ',' + c;
              var state = key === activeKey ? 'active' : sourceKeys.has(key) ? 'source' : cell.state || 'default';
              var content = esc(cell.text) + (states[state] ? ' <small class="viz-marker">' + states[state] + '</small>' : '');
              return '<td data-state="' + esc(state) + '" data-row="' + r + '" data-col="' + c + '" title="' +
                esc(cell.tooltip) + '">' + (data.interactiveClick ?
                  '<button type="button" class="viz-cell-btn">' + content + '</button>' : content) + '</td>';
            }).join('') + '</tr>';
        }).join('') + '</tbody>';
        if (html !== previous) {
          var focused = document.activeElement?.closest('[data-row][data-col]');
          var position = focused && table.contains(focused) ? [focused.dataset.row, focused.dataset.col] : null;
          table.innerHTML = previous = html;
          if (position) findCell(position)?.querySelector('button')?.focus({ preventScroll: true });
        }
        redrawLinks();
      },
      destroy: function () {
        if (observer) observer.disconnect();
        table.removeEventListener('click', click);
        root.remove();
      }
    };
  };
})(window);

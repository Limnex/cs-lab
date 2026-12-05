(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  var primitives = CSLab.primitives || (CSLab.primitives = {});
  var states = { active: '当前', compare: '比较', pivot: '基准', sorted: '已排序', found: '命中', danger: '异常', muted: '排除' };
  var esc = CSLab.escapeHtml;

  primitives.createArrayBarView = function (host, options) {
    options = options || {};
    var root = document.createElement('div');
    root.className = 'viz-array';
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', options.label || '序列视图');
    host.appendChild(root);
    var previous = null;

    return {
      render: function (data) {
        var items = data.items || [];
        var pointers = data.pointers || [];
        var ranges = data.ranges || [];
        var html = '<ol class="viz-array-items">' + items.map(function (item, i) {
          var marks = pointers.filter(function (pointer) { return pointer.index === i; }).map(function (pointer) {
            return '<span class="viz-marker" data-role="' + esc(pointer.colorRole) + '">' + esc(pointer.label) + '</span>';
          }).join('');
          var label = states[item.state] || '';
          var bar = Number.isFinite(item.barHeightRatio) ?
            '<span class="viz-bar" aria-hidden="true" style="--bar-ratio:' + Math.max(0, Math.min(1, item.barHeightRatio)) + '"></span>' : '';
          return '<li data-state="' + esc(item.state || 'default') + '">' +
            '<span class="viz-array-pointers">' + marks + '</span>' + bar +
            '<strong>' + esc(item.value) + '</strong><small>[' + esc(item.indexLabel ?? i) + ']</small>' +
            (label ? '<span class="viz-marker">' + esc(label) + '</span>' : '') + '</li>';
        }).join('') + '</ol>';
        if (items.length) html += '<div class="viz-array-ranges" style="grid-template-columns:repeat(' + items.length + ', minmax(4rem, 1fr))">' +
          ranges.map(function (range) {
            var start = Math.max(0, Math.trunc(range.start));
            var end = Math.min(items.length - 1, Math.trunc(range.end));
            var label = { window: '窗口', partition: '分区', sorted: '有序' }[range.role] || '区间';
            return start <= end ? '<span data-role="' + esc(range.role) + '" style="grid-column:' + (start + 1) +
              ' / ' + (end + 2) + '">' + esc(range.label || label) + ' [' + start + '–' + end + ']</span>' : '';
          }).join('') + '</div>';
        if (html !== previous) root.innerHTML = previous = html;
      },
      destroy: function () { root.remove(); }
    };
  };
})(window);

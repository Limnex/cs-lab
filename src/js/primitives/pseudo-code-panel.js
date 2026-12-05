(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  var primitives = CSLab.primitives || (CSLab.primitives = {});
  var esc = CSLab.escapeHtml;

  primitives.createPseudoCodePanel = function (host, options) {
    options = options || {};
    var root = document.createElement('section');
    root.className = 'viz-pseudo';
    root.innerHTML = '<h3>' + esc(options.label || '伪代码') + '</h3><div class="viz-pseudo-scroll"><ol></ol></div>' +
      '<p class="viz-explanation" role="status" aria-live="polite"></p>';
    host.appendChild(root);
    var list = root.querySelector('ol');
    var scroll = root.querySelector('.viz-pseudo-scroll');
    var explanationEl = root.querySelector('.viz-explanation');
    var rows = [];
    var panel = {
      setLines: function (lines) {
        list.innerHTML = lines.map(function (line) { return '<li><code>' + esc(line) + '</code></li>'; }).join('');
        rows = Array.from(list.children);
      },
      highlight: function (activeLines, explanation, tone) {
        var active = new Set(activeLines || []);
        rows.forEach(function (row, i) {
          if (active.has(i + 1)) row.setAttribute('aria-current', 'step');
          else row.removeAttribute('aria-current');
        });
        explanationEl.textContent = explanation || '';
        explanationEl.dataset.tone = tone || 'info';
        var first = rows.find(function (row, i) { return active.has(i + 1); });
        if (first) {
          var top = first.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
          if (top < 0) scroll.scrollTop += top;
          else if (top + first.offsetHeight > scroll.clientHeight) scroll.scrollTop += top + first.offsetHeight - scroll.clientHeight;
        }
      },
      render: function (data) {
        if (data.lines) panel.setLines(data.lines);
        panel.highlight(data.activeLines || data.activePseudoLines, data.explanation, data.tone);
      },
      destroy: function () { root.remove(); }
    };
    return panel;
  };
  primitives.createPseudoCodePanelView = primitives.createPseudoCodePanel;
})(window);

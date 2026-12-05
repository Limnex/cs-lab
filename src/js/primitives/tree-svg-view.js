(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  var primitives = CSLab.primitives || (CSLab.primitives = {});
  var make = CSLab.createSvgEl;
  var badges = { active: '当前', highlight: '关注', danger: '异常', 'rb-red': 'R', 'rb-black': 'B' };

  primitives.createTreeSvgView = function (host, options) {
    options = options || {};
    var svg = make('svg', { class: 'viz-svg viz-tree', role: 'img', 'aria-label': options.label || '树形结构' });
    var edges = make('g', { class: 'viz-edges' });
    var nodes = make('g', { class: 'viz-nodes' });
    svg.append(edges, nodes);
    host.appendChild(svg);
    var nodeElements = new Map();

    return {
      render: function (data) {
        var roots = Array.isArray(data) ? data : data ? [data.root || data] : [];
        var layout = [];
        var nextLeaf = 0;
        var maxDepth = 0;
        var gap = options.nodeGap || 92;
        var level = options.levelGap || 94;
        function place(node, depth, parent) {
          var point = { data: node, parent: parent, x: 0, y: 40 + depth * level };
          layout.push(point);
          maxDepth = Math.max(maxDepth, depth);
          var children = (node.children || []).filter(Boolean).map(function (child) { return place(child, depth + 1, point); });
          point.x = children.length ? (children[0].x + children[children.length - 1].x) / 2 : 48 + nextLeaf++ * gap;
          return point;
        }
        roots.forEach(function (root) { place(root, 0, null); });
        svg.setAttribute('viewBox', '0 0 ' + (Math.max(0, nextLeaf - 1) * gap + 96) + ' ' + (maxDepth * level + 96));

        var ids = new Set();
        var newEdges = [];
        layout.forEach(function (point) {
          var node = point.data;
          ids.add(node.id);
          if (point.parent) {
            var parent = point.parent;
            newEdges.push(make('line', { x1: parent.x, y1: parent.y + 20, x2: point.x, y2: point.y - 20 }));
            if (node.edgeLabel != null) {
              var edgeText = make('text', { x: (point.x + parent.x) / 2 + 8, y: (point.y + parent.y) / 2 - 2 });
              edgeText.textContent = node.edgeLabel;
              newEdges.push(edgeText);
            }
          }
          var parts = nodeElements.get(node.id);
          if (!parts) {
            var g = make('g', { class: 'viz-tree-node' });
            var circle = make('circle', { r: 20 });
            var label = make('text', { y: 5 });
            var detail = make('text', { y: 36, class: 'viz-svg-detail' });
            var badge = make('text', { x: 24, y: -18, class: 'viz-svg-badge' });
            var title = make('title');
            g.append(title, circle, label, detail, badge);
            nodes.appendChild(g);
            parts = { g: g, label: label, detail: detail, badge: badge, title: title };
            nodeElements.set(node.id, parts);
          }
          parts.g.style.transform = 'translate(' + point.x + 'px, ' + point.y + 'px)';
          parts.g.setAttribute('data-state', node.colorRole || 'default');
          parts.label.textContent = node.label;
          parts.detail.textContent = node.subLabel || '';
          var state = badges[node.colorRole];
          var marking = [node.a11yBadge, state].filter(Boolean);
          parts.badge.textContent = Array.from(new Set(marking)).join(' · ');
          parts.title.textContent = [node.label, node.subLabel, parts.badge.textContent].filter(Boolean).join('，');
        });
        nodeElements.forEach(function (parts, id) {
          if (!ids.has(id)) {
            parts.g.remove();
            nodeElements.delete(id);
          }
        });
        edges.replaceChildren.apply(edges, newEdges);
      },
      destroy: function () { nodeElements.clear(); svg.remove(); }
    };
  };
})(window);

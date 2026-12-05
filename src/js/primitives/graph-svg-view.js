(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;

  var primitives = CSLab.primitives || (CSLab.primitives = {});
  var make = CSLab.createSvgEl;
  var sequence = 0;
  var nodeStates = { visiting: '访问中', visited: '已访问', active: '当前', 'group-a': '左部', 'group-b': '右部', scc: '强连通分量' };
  var edgeStates = { candidate: '候选', relaxing: '松弛中', tree: '树边', matched: '已匹配', rejected: '已排除' };

  primitives.createGraphSvgView = function (host, options) {
    options = options || {};
    var width = options.width || 620;
    var height = options.height || 340;
    var markerId = 'viz-arrow-' + ++sequence;
    var svg = make('svg', { class: 'viz-svg viz-graph', viewBox: '0 0 ' + width + ' ' + height,
      role: 'group', 'aria-label': options.label || '图拓扑' });
    var defs = make('defs');
    var marker = make('marker', { id: markerId, viewBox: '0 0 8 8', refX: 8, refY: 4,
      markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' });
    marker.appendChild(make('path', { d: 'M0 0 L8 4 L0 8 Z', fill: 'context-stroke' }));
    defs.appendChild(marker);
    var edges = make('g', { class: 'viz-edges' });
    var nodes = make('g', { class: 'viz-nodes' });
    svg.append(defs, edges, nodes);
    host.appendChild(svg);
    var current = {};
    var signature;

    function activate(event) {
      if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
      var target = event.target.closest('[data-node-id], [data-edge-id]');
      if (!target || target.getAttribute('role') !== 'button') return;
      if (event.type === 'keydown') event.preventDefault();
      if (target.dataset.nodeId !== undefined) current.onSelectNode(target.dataset.nodeId);
      else current.onSelectEdge(target.dataset.edgeId);
    }
    svg.addEventListener('click', activate);
    svg.addEventListener('keydown', activate);

    function element(kind, id, state, interactive, label) {
      var attrs = { class: 'viz-graph-' + kind, 'data-state': state || 'default', 'aria-label': label };
      attrs['data-' + kind + '-id'] = id;
      if (interactive) { attrs.tabindex = 0; attrs.role = 'button'; }
      var group = make('g', attrs);
      var title = make('title');
      title.textContent = label;
      group.appendChild(title);
      return group;
    }

    function geometry(u, v, lane) {
      if (u.id === v.id) {
        var radius = 34 + lane * 12;
        return [`M${u.x - 12} ${u.y - 14} c${-radius} ${-radius * 1.4} ${radius + 24} ${-radius * 1.4} 24 0`, u.x, u.y - radius - 8];
      }
      var dx = v.x - u.x;
      var dy = v.y - u.y;
      var distance = Math.hypot(dx, dy) || 1;
      var nx = dx / distance;
      var ny = dy / distance;
      var mx = (u.x + v.x) / 2;
      var my = (u.y + v.y) / 2;
      return [`M${u.x + nx * 18} ${u.y + ny * 18} Q${mx - ny * lane} ${my + nx * lane} ${v.x - nx * 18} ${v.y - ny * 18}`,
        mx - ny * lane / 2, my + nx * lane / 2 - 7];
    }

    return {
      render: function (data) {
        current = data;
        var nextSignature = JSON.stringify([data.directed, data.weighted, data.nodes, data.edges,
          Boolean(data.onSelectNode), Boolean(data.onSelectEdge)]);
        if (nextSignature === signature) return;
        signature = nextSignature;
        var focus = document.activeElement;
        var focusId = svg.contains(focus) ? focus.dataset.nodeId ?? focus.dataset.edgeId : undefined;
        var focusKind = focusId === undefined ? '' : focus.dataset.nodeId === undefined ? 'edge' : 'node';
        var restoreFocus;
        var normalized = data.nodes.every(function (node) { return node.x >= 0 && node.x <= 1 && node.y >= 0 && node.y <= 1; });
        var points = new Map(data.nodes.map(function (node) {
          return [node.id, Object.assign({}, node, {
            x: normalized ? 48 + node.x * (width - 96) : node.x,
            y: normalized ? 48 + node.y * (height - 96) : node.y
          })];
        }));
        var groups = new Map();
        function pair(edge) { return JSON.stringify([edge.u, edge.v].sort()); }
        data.edges.forEach(function (edge) {
          var key = pair(edge);
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(edge);
        });

        var edgeElements = [];
        data.edges.forEach(function (edge) {
          var u = points.get(edge.u);
          var v = points.get(edge.v);
          if (!u || !v) return;
          var peers = groups.get(pair(edge));
          var offset = peers.indexOf(edge);
          var lane = u === v ? offset : (offset - (peers.length - 1) / 2) * 32 * (edge.u > edge.v ? -1 : 1);
          var path = geometry(u, v, lane);
          var state = edgeStates[edge.state];
          var weight = data.weighted && edge.weight != null ? String(edge.weight) : '';
          var text = [weight, state].filter(Boolean).join(' · ');
          var label = u.label + (data.directed ? ' → ' : ' — ') + v.label + (text ? '，' + text : '');
          var group = element('edge', edge.id, edge.state, data.onSelectEdge, label);
          var stroke = make('path', { d: path[0], class: 'viz-graph-stroke' });
          if (data.directed) stroke.setAttribute('marker-end', 'url(#' + markerId + ')');
          if (edge.dashed || edge.state === 'candidate' || edge.state === 'rejected') stroke.setAttribute('stroke-dasharray', '6 4');
          if (data.onSelectEdge) group.appendChild(make('path', { d: path[0], class: 'viz-graph-hit' }));
          group.appendChild(stroke);
          if (text) {
            var caption = make('text', { x: path[1], y: path[2], class: 'viz-svg-badge' });
            caption.textContent = text;
            group.appendChild(caption);
          }
          if (focusKind === 'edge' && focusId === String(edge.id)) restoreFocus = group;
          edgeElements.push(group);
        });

        var nodeElements = data.nodes.map(function (node) {
          var point = points.get(node.id);
          var part = node.sccGroup == null ? '' : '组 ' + node.sccGroup;
          var badge = [node.badge, nodeStates[node.state], part].filter(Boolean).join(' · ');
          var group = element('node', node.id, node.state, data.onSelectNode, [node.label, badge].filter(Boolean).join('，'));
          group.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
          if (node.sccGroup != null) group.setAttribute('data-group', ((node.sccGroup % 4) + 4) % 4);
          var label = make('text', { y: 5 });
          label.textContent = node.label;
          var caption = make('text', { y: 32, class: 'viz-svg-badge' });
          caption.textContent = badge;
          group.append(make('circle', { r: 18 }), label, caption);
          if (focusKind === 'node' && focusId === String(node.id)) restoreFocus = group;
          return group;
        });
        edges.replaceChildren.apply(edges, edgeElements);
        nodes.replaceChildren.apply(nodes, nodeElements);
        if (restoreFocus) restoreFocus.focus({ preventScroll: true });
      },
      destroy: function () {
        svg.removeEventListener('click', activate);
        svg.removeEventListener('keydown', activate);
        svg.remove();
      }
    };
  };
})(window);

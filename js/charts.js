/**
 * Smart Traffic Management System — Pure SVG Comparison Charts
 * Zero external CDN dependencies — crisp rendering offline for demos/viva.
 */
(function (root) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  /**
   * Renders a grouped bar chart comparing FCFS vs Priority Scheduling.
   * groups: [{ label, sublabel?, fcfs, priority, emergency? }]
   */
  function renderGroupedBarChart(container, groups, options) {
    const opts = options || {};
    const height = opts.height || 260;
    const width = opts.width || 620;
    const unit = opts.unit || '';
    const padLeft = 48;
    const padRight = 20;
    const padTop = 34;
    const padBottom = opts.showSublabels ? 54 : 42;

    container.innerHTML = '';

    if (!groups || groups.length === 0) {
      container.innerHTML = '<div class="table-empty">No data available to plot.</div>';
      return;
    }

    const maxRaw = Math.max(
      1,
      ...groups.flatMap((g) => [Number(g.fcfs) || 0, Number(g.priority) || 0])
    );
    const maxVal = Math.ceil(maxRaw * 1.18 * 2) / 2;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const svg = el('svg', {
      viewBox: `0 0 ${width} ${height}`,
      class: 'chart-svg',
      role: 'img',
      'aria-label': opts.ariaLabel || 'Algorithm comparison chart',
    });

    // Legend
    const legY = 14;
    const hasEmergency = groups.some((g) => g.emergency);
    if (hasEmergency) {
      el('rect', { x: width - 306, y: legY - 9, width: 11, height: 11, rx: 2.5, fill: '#64748b' }, svg);
      const l1 = el('text', { x: width - 290, y: legY, 'font-size': 11, fill: '#cbd5e1', 'font-weight': 600 }, svg);
      l1.textContent = 'FCFS';

      el('rect', { x: width - 246, y: legY - 9, width: 11, height: 11, rx: 2.5, fill: '#3b82f6' }, svg);
      const l2 = el('text', { x: width - 230, y: legY, 'font-size': 11, fill: '#cbd5e1', 'font-weight': 600 }, svg);
      l2.textContent = 'Priority (Normal)';

      el('rect', { x: width - 126, y: legY - 9, width: 11, height: 11, rx: 2.5, fill: '#ef4444' }, svg);
      const l3 = el('text', { x: width - 110, y: legY, 'font-size': 11, fill: '#fca5a5', 'font-weight': 600 }, svg);
      l3.textContent = 'Priority (Emergency)';
    } else {
      el('rect', { x: width - 210, y: legY - 9, width: 11, height: 11, rx: 2.5, fill: '#64748b' }, svg);
      const l1 = el('text', { x: width - 194, y: legY, 'font-size': 11.5, fill: '#cbd5e1', 'font-weight': 600 }, svg);
      l1.textContent = 'FCFS';

      el('rect', { x: width - 140, y: legY - 9, width: 11, height: 11, rx: 2.5, fill: '#3b82f6' }, svg);
      const l2 = el('text', { x: width - 124, y: legY, 'font-size': 11.5, fill: '#cbd5e1', 'font-weight': 600 }, svg);
      l2.textContent = 'Priority Scheduling';
    }

    // Horizontal grid lines + Y ticks
    const gridSteps = 4;
    for (let i = 0; i <= gridSteps; i++) {
      const val = (maxVal / gridSteps) * i;
      const y = padTop + plotH - (val / maxVal) * plotH;
      el('line', {
        x1: padLeft,
        y1: y,
        x2: width - padRight,
        y2: y,
        stroke: i === 0 ? '#334e7d' : '#1b2d4d',
        'stroke-width': i === 0 ? 1.5 : 1,
        'stroke-dasharray': i === 0 ? '' : '3 4',
      }, svg);
      const t = el('text', {
        x: padLeft - 8,
        y: y + 4,
        'text-anchor': 'end',
        'font-size': 10.5,
        'font-family': 'Cascadia Code, Consolas, monospace',
        fill: '#7d93b5',
      }, svg);
      t.textContent = Number.isInteger(val) ? String(val) : val.toFixed(1);
    }

    // Bars
    const slotW = plotW / groups.length;
    const barW = Math.min(34, Math.max(12, slotW * 0.27));
    const gap = Math.min(8, slotW * 0.08);

    groups.forEach((g, idx) => {
      const cx = padLeft + slotW * idx + slotW / 2;
      const fVal = Number(g.fcfs) || 0;
      const pVal = Number(g.priority) || 0;

      const fH = (fVal / maxVal) * plotH;
      const pH = (pVal / maxVal) * plotH;

      const fX = cx - barW - gap / 2;
      const pX = cx + gap / 2;
      const fY = padTop + plotH - fH;
      const pY = padTop + plotH - pH;

      // FCFS bar
      const fBar = el('rect', {
        x: fX,
        y: fY,
        width: barW,
        height: Math.max(2, fH),
        rx: 4,
        fill: '#64748b',
      }, svg);
      el('title', {}, fBar).textContent = `${g.label} — FCFS: ${fVal}${unit}`;

      // Priority bar (crimson-orange tint if emergency group)
      const pColor = g.emergency ? '#ef4444' : '#3b82f6';
      const pBar = el('rect', {
        x: pX,
        y: pY,
        width: barW,
        height: Math.max(2, pH),
        rx: 4,
        fill: pColor,
      }, svg);
      el('title', {}, pBar).textContent = `${g.label} — Priority: ${pVal}${unit}`;

      // Value labels above bars
      const fvTxt = el('text', {
        x: fX + barW / 2,
        y: Math.max(padTop - 4, fY - 5),
        'text-anchor': 'middle',
        'font-size': 10.5,
        'font-family': 'Cascadia Code, Consolas, monospace',
        fill: '#94a3b8',
        'font-weight': 600,
      }, svg);
      fvTxt.textContent = formatVal(fVal);

      const pvTxt = el('text', {
        x: pX + barW / 2,
        y: Math.max(padTop - 4, pY - 5),
        'text-anchor': 'middle',
        'font-size': 10.5,
        'font-family': 'Cascadia Code, Consolas, monospace',
        fill: g.emergency ? '#fca5a5' : '#93c5fd',
        'font-weight': 700,
      }, svg);
      pvTxt.textContent = formatVal(pVal);

      // X label
      const lbl = el('text', {
        x: cx,
        y: height - (opts.showSublabels ? 26 : 16),
        'text-anchor': 'middle',
        'font-size': 11.5,
        fill: '#cbd5e1',
        'font-weight': 600,
      }, svg);
      lbl.textContent = g.label;

      if (opts.showSublabels && g.sublabel) {
        const sub = el('text', {
          x: cx,
          y: height - 11,
          'text-anchor': 'middle',
          'font-size': 10,
          'font-family': 'Cascadia Code, Consolas, monospace',
          fill: g.emergency ? '#fca5a5' : '#7d93b5',
        }, svg);
        sub.textContent = g.sublabel;
      }
    });

    container.appendChild(svg);
  }

  function formatVal(v) {
    if (Number.isInteger(v)) return String(v);
    return Number(v).toFixed(2).replace(/\.?0+$/, '');
  }

  root.TrafficCharts = {
    renderGroupedBarChart,
  };
})(typeof window !== 'undefined' ? window : this);

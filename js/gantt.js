/**
 * Smart Traffic Management System — Dynamic Gantt Chart Renderer
 * Draws proportional execution blocks (Emergency, Normal, Idle) with tick marks
 * and interactive block selection inspector.
 */
(function (root) {
  'use strict';

  function getBlockClass(block) {
    if (block.type === 'idle') return 'idle-block';
    const info = root.TrafficData.getCategoryInfo(block.category);
    return info.ganttClass || 'normal-vehicle';
  }

  function formatTickPct(time, minTime, totalRange) {
    if (totalRange <= 0) return 0;
    return ((time - minTime) / totalRange) * 100;
  }

  function renderGantt(container, timeline, options) {
    const opts = options || {};
    const onSelect = opts.onSelect || null;
    const selectedKey = opts.selectedKey || null;

    container.innerHTML = '';

    if (!timeline || timeline.length === 0) {
      container.innerHTML = `
        <div class="table-empty">
          No scheduling timeline available. Register vehicles or load the sample dataset to render the Gantt chart.
        </div>
      `;
      return;
    }

    const minTime = timeline[0].startTime;
    const maxTime = timeline[timeline.length - 1].endTime;
    const totalRange = Math.max(1, maxTime - minTime);

    const scroll = document.createElement('div');
    scroll.className = 'gantt-scroll';

    const canvas = document.createElement('div');
    canvas.className = 'gantt-canvas';
    // Ensure generous width if timeline has many blocks
    const minPx = Math.max(680, timeline.length * 76);
    canvas.style.minWidth = `${minPx}px`;

    const track = document.createElement('div');
    track.className = 'gantt-track';

    const ticksMap = new Map();
    ticksMap.set(minTime, true);

    timeline.forEach((blk, idx) => {
      const pct = (blk.duration / totalRange) * 100;
      const key = `${blk.id}-${blk.startTime}-${idx}`;
      const blockEl = document.createElement('div');
      blockEl.className = `gantt-block ${getBlockClass(blk)}${selectedKey === key ? ' selected' : ''}`;
      blockEl.style.width = `${pct}%`;
      blockEl.style.flexBasis = `${pct}%`;

      if (blk.type === 'idle') {
        blockEl.title = `IDLE | ${blk.startTime} → ${blk.endTime} (Duration: ${blk.duration})`;
        blockEl.innerHTML = `
          <span class="gantt-block-id">IDLE</span>
          <span class="gantt-block-sub">${blk.duration}u</span>
        `;
      } else {
        blockEl.title = `${blk.id} — ${blk.name} (P${blk.priority}) | ${blk.startTime} → ${blk.endTime} | WT: ${blk.waitingTime} | TAT: ${blk.turnaroundTime}`;
        blockEl.innerHTML = `
          <span class="gantt-block-id">${escapeHtml(blk.id)}</span>
          <span class="gantt-block-sub">P${blk.priority} · ${blk.duration}u</span>
        `;
      }

      blockEl.addEventListener('click', () => {
        track.querySelectorAll('.gantt-block').forEach((n) => n.classList.remove('selected'));
        blockEl.classList.add('selected');
        if (onSelect) onSelect(blk, key);
      });

      track.appendChild(blockEl);
      ticksMap.set(blk.endTime, true);
    });

    const ticksRow = document.createElement('div');
    ticksRow.className = 'gantt-ticks';
    const sortedTicks = Array.from(ticksMap.keys()).sort((a, b) => a - b);

    sortedTicks.forEach((t, i) => {
      const tick = document.createElement('span');
      tick.className = 'gantt-tick';
      if (i === 0) tick.classList.add('first');
      else if (i === sortedTicks.length - 1) tick.classList.add('last');
      tick.style.left = `${formatTickPct(t, minTime, totalRange)}%`;
      tick.textContent = String(t);
      ticksRow.appendChild(tick);
    });

    canvas.appendChild(track);
    canvas.appendChild(ticksRow);
    scroll.appendChild(canvas);
    container.appendChild(scroll);
  }

  function renderInspector(container, block) {
    if (!block) {
      container.innerHTML = `
        <div class="inspector-stat" style="grid-column: 1 / -1;">
          <div class="label">Block Inspector</div>
          <div class="val" style="font-weight: 400; font-size: 12.5px; color: var(--text-muted); font-family: var(--font-sans);">
            Click any execution block on the Gantt chart above to inspect its exact scheduling metrics.
          </div>
        </div>
      `;
      return;
    }

    if (block.type === 'idle') {
      container.innerHTML = `
        <div class="inspector-stat"><div class="label">Block</div><div class="val">IDLE</div></div>
        <div class="inspector-stat"><div class="label">Start Time</div><div class="val">${block.startTime}</div></div>
        <div class="inspector-stat"><div class="label">Completion Time</div><div class="val">${block.endTime}</div></div>
        <div class="inspector-stat"><div class="label">Idle Duration</div><div class="val">${block.duration} unit(s)</div></div>
        <div class="inspector-stat" style="grid-column: span 2;">
          <div class="label">Reason</div>
          <div class="val" style="font-size: 12.5px; font-weight: 500; font-family: var(--font-sans); color: var(--text-secondary);">
            Intersection queue was empty; signals held Red until next arrival.
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="inspector-stat"><div class="label">Vehicle</div><div class="val">${escapeHtml(block.id)} · ${escapeHtml(block.name)}</div></div>
      <div class="inspector-stat"><div class="label">Priority</div><div class="val">P${block.priority} ${block.isEmergency ? '(Emergency)' : '(Normal)'}</div></div>
      <div class="inspector-stat"><div class="label">Direction</div><div class="val">${escapeHtml(block.direction)}</div></div>
      <div class="inspector-stat"><div class="label">Arrival / Burst</div><div class="val">${block.arrivalTime} / ${block.burstTime}</div></div>
      <div class="inspector-stat"><div class="label">Start → End</div><div class="val">${block.startTime} → ${block.endTime}</div></div>
      <div class="inspector-stat"><div class="label">WT / TAT</div><div class="val">${block.waitingTime} / ${block.turnaroundTime}</div></div>
    `;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  root.TrafficGantt = {
    renderGantt,
    renderInspector,
  };
})(typeof window !== 'undefined' ? window : this);

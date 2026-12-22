/**
 * Smart Traffic Management System — DOM UI Renderers
 * Renders every page view cleanly from computed scheduling & simulation state.
 */
(function (root) {
  'use strict';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function priorityBadge(p) {
    const label = {
      1: 'P1 · Critical',
      2: 'P2 · Fire',
      3: 'P3 · Police',
      4: 'P4 · Normal',
    }[p] || `P${p}`;
    return `<span class="badge badge-p${p}">${label}</span>`;
  }

  function shortPriorityBadge(p) {
    return `<span class="badge badge-p${p}">P${p}</span>`;
  }

  function formatDelta(val, pct, lowerIsBetter) {
    if (val === 0) return '<span class="delta-neutral">0.00 (No change)</span>';
    const good = lowerIsBetter ? val < 0 : val > 0;
    const cls = good ? 'delta-good' : 'delta-bad';
    const sign = val > 0 ? '+' : '';
    const pctStr = pct !== undefined ? ` (${sign}${pct.toFixed(1)}%)` : '';
    return `<span class="${cls}">${sign}${val.toFixed(2)}${pctStr}</span>`;
  }

  function renderSequenceChain(container, timeline) {
    if (!timeline || timeline.length === 0) {
      container.innerHTML = '<span style="color: var(--text-muted); font-size: 12.5px;">Queue is empty. Add vehicles to compute execution order.</span>';
      return;
    }

    container.innerHTML = timeline
      .map((blk, i) => {
        const arrow = i > 0 ? '<span class="seq-arrow">→</span>' : '';
        if (blk.type === 'idle') {
          return `${arrow}<span class="seq-node idle">IDLE (${blk.startTime}–${blk.endTime})</span>`;
        }
        return `${arrow}<span class="seq-node ${blk.isEmergency ? 'emergency' : ''}">
          <span>${esc(blk.id)}</span>
          ${shortPriorityBadge(blk.priority)}
        </span>`;
      })
      .join('');
  }

  function renderEmergencyBanner(container, analysis, simState, isSimPage) {
    const active = simState && simState.activeVehicle;
    if (active && active.isEmergency) {
      container.innerHTML = `
        <div class="alert-banner emergency active-pulse">
          <div class="alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2.2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
          </div>
          <div>
            <strong>EMERGENCY PRIORITY OVERRIDE ACTIVE:</strong>
            ${esc(active.id)} — ${esc(active.name)} (P${active.priority}) is granted GREEN signal on the <strong>${esc(active.direction)}</strong> lane. All other lanes held RED.
          </div>
        </div>
      `;
      return;
    }

    const emergencies = analysis.priority.results.filter((v) => v.isEmergency);
    if (emergencies.length > 0) {
      const fE = analysis.fcfs.metrics.emergencyAvgWaitingTime.toFixed(2);
      const pE = analysis.priority.metrics.emergencyAvgWaitingTime.toFixed(2);
      const list = emergencies.map((e) => `${esc(e.id)} (${esc(e.name)}, P${e.priority})`).join(', ');
      container.innerHTML = `
        <div class="alert-banner emergency">
          <div class="alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fca5a5" stroke-width="2"><path d="M12 2 2 7l10 5 10-5-10-5Z"></path><path d="m2 17 10 5 10-5"></path><path d="m2 12 10 5 10-5"></path></svg>
          </div>
          <div style="flex: 1;">
            <strong>${emergencies.length} Emergency Vehicle(s) Prioritized:</strong> ${list}.
            ${isSimPage ? 'Press <strong>Play</strong> or <strong>Step</strong> to observe automatic green signal preemption on their lane.' : `Avg emergency wait reduced from <strong>${fE}</strong> (FCFS) to <strong>${pE}</strong> units.`}
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
  }

  function renderDashboard(analysis, simState) {
    const m = analysis.priority.metrics;

    // Sidebar badges
    document.getElementById('navTotalBadge').textContent = String(m.totalVehicles);
    document.getElementById('navEmergencyBadge').textContent = String(m.emergencyCount);

    // Emergency banner
    renderEmergencyBanner(document.getElementById('dashboardEmergencyBanner'), analysis, simState, false);

    // 6 Core KPI Cards
    document.getElementById('kpiTotal').textContent = String(m.totalVehicles);
    document.getElementById('kpiTotalFoot').textContent = `${m.totalBurstTime} total crossing units`;
    document.getElementById('kpiEmergency').textContent = String(m.emergencyCount);
    document.getElementById('kpiNormal').textContent = String(m.normalCount);
    document.getElementById('kpiCompleted').textContent = String(simState ? simState.completedCount : 0);
    document.getElementById('kpiCompletedFoot').textContent = simState && simState.isComplete
      ? 'All vehicles cleared'
      : `${Math.max(0, m.totalVehicles - (simState ? simState.completedCount : 0))} remaining`;
    document.getElementById('kpiAvgWT').textContent = m.avgWaitingTime.toFixed(2);
    const diff = analysis.deltas.avgWT;
    document.getElementById('kpiAvgWTFoot').textContent = m.totalVehicles
      ? (diff < 0 ? `${Math.abs(analysis.deltas.avgWTPct).toFixed(1)}% better than FCFS` : diff === 0 ? 'Matches FCFS baseline' : `+${diff.toFixed(2)} vs FCFS`)
      : 'Time units (Priority)';

    updateSignalIndicators(simState);

    // Sequence chain
    renderSequenceChain(document.getElementById('dashboardSequence'), analysis.priority.timeline);

    // Queue table
    const tbody = document.getElementById('dashboardQueueBody');
    if (analysis.priority.results.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="table-empty">No vehicles registered. Add vehicles or click "Reset Sample".</td></tr>';
    } else {
      tbody.innerHTML = analysis.priority.results
        .map((r) => {
          const isCurrent = simState && simState.activeVehicle && simState.activeVehicle.id === r.id;
          const rowCls = isCurrent ? 'active-row' : r.isEmergency ? 'emergency-row' : '';
          return `
            <tr class="${rowCls}">
              <td class="mono">${r.executionOrder}</td>
              <td class="mono"><strong>${esc(r.id)}</strong></td>
              <td>${esc(r.name)}</td>
              <td><span class="badge badge-dir">${esc(r.direction)}</span></td>
              <td>${shortPriorityBadge(r.priority)}</td>
              <td class="num">${r.arrivalTime}</td>
              <td class="num">${r.burstTime}</td>
              <td class="num"><strong>${r.waitingTime}</strong></td>
            </tr>
          `;
        })
        .join('');
    }

    // Mini chart
    const fcfsM = analysis.fcfs.metrics;
    const groups = m.totalVehicles
      ? [
          { label: 'Overall WT', fcfs: fcfsM.avgWaitingTime, priority: m.avgWaitingTime },
          { label: 'Overall TAT', fcfs: fcfsM.avgTurnaroundTime, priority: m.avgTurnaroundTime },
          ...(m.emergencyCount > 0
            ? [{ label: 'Emergency WT', fcfs: fcfsM.emergencyAvgWaitingTime, priority: m.emergencyAvgWaitingTime, emergency: true }]
            : []),
        ]
      : [];
    root.TrafficCharts.renderGroupedBarChart(document.getElementById('dashboardMiniChart'), groups, {
      height: 215,
      width: 460,
      ariaLabel: 'Dashboard comparison between FCFS and Priority Scheduling',
    });

    const summaryEl = document.getElementById('dashboardComparisonSummary');
    if (m.totalVehicles === 0) {
      summaryEl.innerHTML = '';
    } else {
      const emerNote = m.emergencyCount > 0
        ? `Emergency Avg WT: <strong>${fcfsM.emergencyAvgWaitingTime.toFixed(2)}</strong> → <strong>${m.emergencyAvgWaitingTime.toFixed(2)}</strong> (${formatDelta(analysis.deltas.emergencyAvgWT, analysis.deltas.emergencyAvgWTPct, true)})`
        : 'Add an Ambulance, Fire Brigade, or Police Vehicle to see emergency priority gains.';
      summaryEl.innerHTML = `
        <div class="insight-item" style="font-size: 12.5px;">
          Overall Avg WT: <strong>${fcfsM.avgWaitingTime.toFixed(2)}</strong> (FCFS) → <strong>${m.avgWaitingTime.toFixed(2)}</strong> (Priority) · ${formatDelta(analysis.deltas.avgWT, analysis.deltas.avgWTPct, true)}<br/>
          ${emerNote}
        </div>
      `;
    }
  }

  function updateSignalIndicators(simState) {
    const topDot = document.getElementById('topbarSignalDot');
    const topText = document.getElementById('topbarSignalText');
    const kpiSignal = document.getElementById('kpiSignal');
    const kpiSignalFoot = document.getElementById('kpiSignalFoot');
    const sideDot = document.getElementById('sidebarStatusDot');

    if (!simState || !simState.activeDirection) {
      topDot.className = 'status-dot red';
      sideDot.className = 'status-dot';
      topText.textContent = simState && simState.isComplete ? 'DONE (All Red)' : 'IDLE (All Red)';
      kpiSignal.textContent = 'All Red';
      kpiSignalFoot.textContent = simState && simState.isComplete
        ? 'Simulation complete'
        : 'Waiting to start';
      return;
    }

    const dir = simState.activeDirection;
    const state = simState.activeSignalState;
    const v = simState.activeVehicle;
    topDot.className = `status-dot ${state === 'green' ? '' : state}`;
    sideDot.className = `status-dot ${v && v.isEmergency ? 'red' : state === 'green' ? '' : 'amber'}`;
    const stateLabel = state.toUpperCase();
    topText.textContent = `${dir} · ${stateLabel}${v ? ` (${v.id})` : ''}`;
    kpiSignal.textContent = `${dir}`;
    kpiSignalFoot.textContent = v ? `${stateLabel} for ${v.id} (P${v.priority})` : stateLabel;
  }

  function renderVehicleList(vehicles, onEdit, onDelete) {
    const tbody = document.getElementById('vehicleListBody');
    const summary = document.getElementById('vehicleListSummary');
    summary.textContent = `${vehicles.length} vehicle(s) registered · ${vehicles.filter((v) => root.TrafficData.isEmergencyPriority(v.priority)).length} emergency`;

    if (vehicles.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="table-empty">No vehicles in the queue yet. Use the form on the left or click "Load Sample Data".</td></tr>';
      return;
    }

    tbody.innerHTML = vehicles
      .map((v) => {
        const isEmerg = root.TrafficData.isEmergencyPriority(v.priority);
        return `
          <tr class="${isEmerg ? 'emergency-row' : ''}">
            <td class="mono"><strong>${esc(v.id)}</strong></td>
            <td>${esc(v.name)}</td>
            <td>${esc(v.category)}</td>
            <td><span class="badge badge-dir">${esc(v.direction)}</span></td>
            <td class="center">${priorityBadge(v.priority)}</td>
            <td class="num">${v.arrivalTime}</td>
            <td class="num">${v.burstTime}</td>
            <td class="center">
              <div class="btn-group" style="justify-content: center; gap: 4px;">
                <button class="btn btn-ghost btn-icon" data-edit="${esc(v.id)}" title="Edit ${esc(v.id)}" type="button">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                </button>
                <button class="btn btn-ghost btn-icon" data-delete="${esc(v.id)}" title="Remove ${esc(v.id)}" type="button" style="color: #fca5a5;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4h6v2"></path></svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => onEdit(btn.getAttribute('data-edit')));
    });
    tbody.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', () => onDelete(btn.getAttribute('data-delete')));
    });
  }

  function renderSimulationPanel(analysis, simState) {
    renderEmergencyBanner(document.getElementById('simEmergencyBanner'), analysis, simState, true);

    document.getElementById('simClockValue').textContent = simState.currentTime.toFixed(1);
    document.getElementById('simClockTotal').textContent = String(simState.totalSpan);

    const pct = simState.totalSpan > 0 ? Math.min(100, (simState.currentTime / simState.totalSpan) * 100) : 0;
    const fill = document.getElementById('simProgressFill');
    fill.style.width = `${pct}%`;
    fill.className = `progress-fill${simState.activeVehicle && simState.activeVehicle.isEmergency ? ' emergency' : ''}`;

    const playBtnText = document.getElementById('btnSimPlayText');
    playBtnText.textContent = simState.isPlaying ? 'Pause' : simState.isComplete ? 'Replay' : 'Play';

    // Direction status cards
    const grid = document.getElementById('dirStatusGrid');
    grid.innerHTML = root.TrafficData.DIRECTIONS.map((dir) => {
      const state = simState.signals[dir];
      const countWaiting = analysis.priority.results.filter(
        (v) => v.direction === dir
          && v.arrivalTime <= simState.currentTime + 0.001
          && v.completionTime > simState.currentTime
          && (!simState.activeVehicle || simState.activeVehicle.id !== v.id)
      ).length;
      return `
        <div class="dir-card ${state}">
          <div>
            <div class="dir-card-name">${dir}</div>
            <div class="dir-card-meta">${state.toUpperCase()} · ${countWaiting} queued</div>
          </div>
          <div class="mini-light" aria-label="${dir} light is ${state}">
            <span class="ml-r ${state === 'red' ? 'on' : ''}"></span>
            <span class="ml-y ${state === 'yellow' ? 'on' : ''}"></span>
            <span class="ml-g ${state === 'green' ? 'on' : ''}"></span>
          </div>
        </div>
      `;
    }).join('');

    // Live crossing telemetry
    const tel = document.getElementById('simTelemetryBody');
    const active = simState.activeVehicle;
    const next = simState.nextVehicle;
    tel.innerHTML = `
      <div style="display: grid; gap: 10px;">
        <div style="display: flex; justify-content: space-between; font-size: 12.5px;">
          <span style="color: var(--text-muted);">Completed Vehicles</span>
          <strong class="mono">${simState.completedCount} / ${simState.totalCount}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 12.5px;">
          <span style="color: var(--text-muted);">Currently Crossing</span>
          <strong class="mono">${active ? `${esc(active.id)} (${esc(active.direction)})` : simState.isComplete ? 'Done' : 'None (Idle/Ready)'}</strong>
        </div>
        ${active ? `
          <div style="padding: 9px 11px; border-radius: var(--radius-sm); background: #0a1426; border: 1px solid ${active.isEmergency ? 'rgba(239,68,68,0.4)' : 'var(--border-subtle)'}; font-size: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
              <strong>${esc(active.name)}</strong>
              ${shortPriorityBadge(active.priority)}
            </div>
            <div style="color: var(--text-muted);">Window: <span class="mono">${active.startTime} → ${active.endTime}</span> · WT: <span class="mono">${active.waitingTime}</span> · TAT: <span class="mono">${active.turnaroundTime}</span></div>
          </div>
        ` : ''}
        <div style="display: flex; justify-content: space-between; font-size: 12.5px;">
          <span style="color: var(--text-muted);">Next Scheduled</span>
          <strong class="mono">${next ? `${esc(next.id)} (P${next.priority}, ${esc(next.direction)})` : '—'}</strong>
        </div>
      </div>
    `;

    // Logs
    const logList = document.getElementById('simLogList');
    logList.innerHTML = simState.logs
      .map((l) => `<div class="sim-log-entry ${l.level}"><strong>[${esc(l.timeStr)}]</strong> ${esc(l.message)}</div>`)
      .join('');
  }

  function renderSchedulingPage(analysis) {
    const p = analysis.priority;
    const m = p.metrics;

    document.getElementById('schedAvgWT').textContent = m.avgWaitingTime.toFixed(2);
    document.getElementById('schedTotalWT').textContent = `Total WT: ${m.totalWaitingTime} unit(s)`;
    document.getElementById('schedAvgTAT').textContent = m.avgTurnaroundTime.toFixed(2);
    document.getElementById('schedTotalTAT').textContent = `Total TAT: ${m.totalTurnaroundTime} unit(s)`;
    document.getElementById('schedProcessed').textContent = String(m.totalVehicles);
    document.getElementById('schedThroughput').textContent = `Throughput: ${m.throughput.toFixed(2)} veh/unit`;
    document.getElementById('schedSpan').textContent = String(m.totalSpan);
    document.getElementById('schedIdle').textContent = `Idle: ${m.totalIdleTime}u · Util: ${m.utilization.toFixed(1)}%`;

    renderSequenceChain(document.getElementById('schedSequenceChain'), p.timeline);

    const tbody = document.getElementById('schedResultsBody');
    if (p.results.length === 0) {
      tbody.innerHTML = '<tr><td colspan="11" class="table-empty">No vehicles scheduled. Add vehicles to compute results.</td></tr>';
    } else {
      const rows = p.results
        .map((r) => `
          <tr class="${r.isEmergency ? 'emergency-row' : ''}">
            <td class="center mono">${r.executionOrder}</td>
            <td class="mono"><strong>${esc(r.id)}</strong></td>
            <td>${esc(r.name)}</td>
            <td class="center">${priorityBadge(r.priority)}</td>
            <td><span class="badge badge-dir">${esc(r.direction)}</span></td>
            <td class="num">${r.arrivalTime}</td>
            <td class="num">${r.burstTime}</td>
            <td class="num">${r.startTime}</td>
            <td class="num">${r.completionTime}</td>
            <td class="num"><strong>${r.waitingTime}</strong></td>
            <td class="num"><strong>${r.turnaroundTime}</strong></td>
          </tr>
        `)
        .join('');

      const avgRow = `
        <tr style="background: rgba(59, 130, 246, 0.08); font-weight: 700;">
          <td colspan="9" style="text-align: right; color: var(--text-secondary);">AVERAGE (${m.totalVehicles} vehicles)</td>
          <td class="num" style="color: var(--accent-cyan);">${m.avgWaitingTime.toFixed(2)}</td>
          <td class="num" style="color: var(--accent-cyan);">${m.avgTurnaroundTime.toFixed(2)}</td>
        </tr>
      `;
      tbody.innerHTML = rows + avgRow;
    }

    const traceEl = document.getElementById('schedTraceList');
    if (p.trace.length === 0) {
      traceEl.innerHTML = '<div class="table-empty">No decision trace available yet.</div>';
    } else {
      traceEl.innerHTML = p.trace
        .map((t) => `
          <div class="trace-item ${t.type}">
            <div class="trace-time">t = ${t.time}→${t.endTime}</div>
            <div class="trace-body">
              <strong>${esc(t.title)}</strong><br/>
              ${esc(t.detail)}
            </div>
          </div>
        `)
        .join('');
    }
  }

  function renderGanttPage(analysis, selectedState) {
    const pContainer = document.getElementById('priorityGanttContainer');
    const fContainer = document.getElementById('fcfsGanttContainer');
    const inspector = document.getElementById('ganttInspector');
    const showFCFS = document.getElementById('toggleCompareFCFS').checked;
    document.getElementById('fcfsGanttCard').style.display = showFCFS ? 'block' : 'none';

    let currentBlock = null;
    if (selectedState.block) {
      currentBlock = selectedState.block;
    } else if (analysis.priority.timeline.length > 0) {
      currentBlock = analysis.priority.timeline.find((b) => b.type === 'vehicle') || analysis.priority.timeline[0];
    }

    root.TrafficGantt.renderGantt(pContainer, analysis.priority.timeline, {
      selectedKey: selectedState.key,
      onSelect: (blk, key) => {
        selectedState.block = blk;
        selectedState.key = key;
        root.TrafficGantt.renderInspector(inspector, blk);
      },
    });
    root.TrafficGantt.renderInspector(inspector, currentBlock);

    if (showFCFS) {
      root.TrafficGantt.renderGantt(fContainer, analysis.fcfs.timeline, {
        onSelect: (blk) => {
          root.TrafficGantt.renderInspector(inspector, blk);
        },
      });
    }
  }

  function renderAnalysisPage(analysis) {
    const pM = analysis.priority.metrics;
    const fM = analysis.fcfs.metrics;
    const d = analysis.deltas;

    // Headline banner
    const banner = document.getElementById('analysisHeadlineBanner');
    if (pM.totalVehicles === 0) {
      banner.innerHTML = '';
    } else if (pM.emergencyCount > 0 && d.emergencyAvgWT < 0) {
      banner.innerHTML = `
        <div class="alert-banner success">
          <div class="alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.2"><polyline points="20 6 9 17 4 12"></polyline></svg>
          </div>
          <div>
            <strong>Key Finding:</strong> Priority Scheduling cuts average emergency waiting time by <strong>${Math.abs(d.emergencyAvgWTPct).toFixed(1)}%</strong> (${fM.emergencyAvgWaitingTime.toFixed(2)} → ${pM.emergencyAvgWaitingTime.toFixed(2)} units) and overall average waiting time from <strong>${fM.avgWaitingTime.toFixed(2)}</strong> to <strong>${pM.avgWaitingTime.toFixed(2)}</strong> units.
          </div>
        </div>
      `;
    } else {
      banner.innerHTML = `
        <div class="alert-banner info">
          <div class="alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" stroke-width="2"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
          </div>
          <div>
            <strong>Analysis Ready:</strong> Comparing FCFS and Non-Preemptive Priority Scheduling across ${pM.totalVehicles} vehicles (${pM.emergencyCount} emergency, ${pM.normalCount} normal).
          </div>
        </div>
      `;
    }

    // Quantitative summary table
    const summaryBody = document.getElementById('comparisonSummaryBody');
    if (pM.totalVehicles === 0) {
      summaryBody.innerHTML = '<tr><td colspan="4" class="table-empty">No vehicles registered.</td></tr>';
    } else {
      summaryBody.innerHTML = `
        <tr>
          <td><strong>Average Waiting Time</strong></td>
          <td class="num">${fM.avgWaitingTime.toFixed(2)}</td>
          <td class="num"><strong>${pM.avgWaitingTime.toFixed(2)}</strong></td>
          <td class="num">${formatDelta(d.avgWT, d.avgWTPct, true)}</td>
        </tr>
        <tr>
          <td><strong>Average Turnaround Time</strong></td>
          <td class="num">${fM.avgTurnaroundTime.toFixed(2)}</td>
          <td class="num"><strong>${pM.avgTurnaroundTime.toFixed(2)}</strong></td>
          <td class="num">${formatDelta(d.avgTAT, d.avgTATPct, true)}</td>
        </tr>
        <tr class="emergency-row">
          <td><strong>Emergency Vehicles Avg Waiting Time (P1–P3)</strong></td>
          <td class="num">${fM.emergencyCount ? fM.emergencyAvgWaitingTime.toFixed(2) : '—'}</td>
          <td class="num"><strong>${pM.emergencyCount ? pM.emergencyAvgWaitingTime.toFixed(2) : '—'}</strong></td>
          <td class="num">${pM.emergencyCount ? formatDelta(d.emergencyAvgWT, d.emergencyAvgWTPct, true) : '<span class="delta-neutral">N/A</span>'}</td>
        </tr>
        <tr>
          <td>Normal Vehicles Avg Waiting Time (P4)</td>
          <td class="num">${fM.normalCount ? fM.normalAvgWaitingTime.toFixed(2) : '—'}</td>
          <td class="num">${pM.normalCount ? pM.normalAvgWaitingTime.toFixed(2) : '—'}</td>
          <td class="num">${pM.normalCount ? formatDelta(d.normalAvgWT, d.normalAvgWTPct, true) : '<span class="delta-neutral">N/A</span>'}</td>
        </tr>
        <tr>
          <td>Maximum Single-Vehicle Waiting Time</td>
          <td class="num">${fM.maxWaitingTime}</td>
          <td class="num">${pM.maxWaitingTime}</td>
          <td class="num">${formatDelta(pM.maxWaitingTime - fM.maxWaitingTime, undefined, true)}</td>
        </tr>
        <tr>
          <td>Intersection Utilization (%)</td>
          <td class="num">${fM.utilization.toFixed(1)}%</td>
          <td class="num">${pM.utilization.toFixed(1)}%</td>
          <td class="num"><span class="delta-neutral">${(pM.utilization - fM.utilization).toFixed(1)}%</span></td>
        </tr>
        <tr>
          <td>Total Idle Time</td>
          <td class="num">${fM.totalIdleTime}</td>
          <td class="num">${pM.totalIdleTime}</td>
          <td class="num"><span class="delta-neutral">${pM.totalIdleTime - fM.totalIdleTime}</span></td>
        </tr>
      `;
    }

    // Charts
    const metricGroups = pM.totalVehicles
      ? [
          { label: 'Avg WT', fcfs: fM.avgWaitingTime, priority: pM.avgWaitingTime },
          { label: 'Avg TAT', fcfs: fM.avgTurnaroundTime, priority: pM.avgTurnaroundTime },
          ...(pM.emergencyCount
            ? [{ label: 'Emergency WT', fcfs: fM.emergencyAvgWaitingTime, priority: pM.emergencyAvgWaitingTime, emergency: true }]
            : []),
          ...(pM.normalCount
            ? [{ label: 'Normal WT', fcfs: fM.normalAvgWaitingTime, priority: pM.normalAvgWaitingTime }]
            : []),
        ]
      : [];
    root.TrafficCharts.renderGroupedBarChart(document.getElementById('chartMetricComparison'), metricGroups, {
      height: 270,
      width: 560,
      ariaLabel: 'Average metrics comparison between FCFS and Priority Scheduling',
    });

    const vehicleGroups = analysis.perVehicle.map((v) => ({
      label: v.id,
      sublabel: `P${v.priority}`,
      fcfs: v.fcfsWT,
      priority: v.priorityWT,
      emergency: v.isEmergency,
    }));
    root.TrafficCharts.renderGroupedBarChart(document.getElementById('chartVehicleComparison'), vehicleGroups, {
      height: 270,
      width: 560,
      showSublabels: true,
      ariaLabel: 'Per-vehicle waiting time comparison',
    });

    // Per-vehicle comparison table
    const vBody = document.getElementById('comparisonVehicleBody');
    if (analysis.perVehicle.length === 0) {
      vBody.innerHTML = '<tr><td colspan="8" class="table-empty">No vehicles to compare.</td></tr>';
    } else {
      vBody.innerHTML = analysis.perVehicle
        .map((v) => {
          const deltaCls = v.wtDelta < 0 ? 'delta-good' : v.wtDelta > 0 ? 'delta-bad' : 'delta-neutral';
          const sign = v.wtDelta > 0 ? '+' : '';
          return `
            <tr class="${v.isEmergency ? 'emergency-row' : ''}">
              <td class="mono"><strong>${esc(v.id)}</strong></td>
              <td>${esc(v.name)}</td>
              <td class="center">${shortPriorityBadge(v.priority)}</td>
              <td class="num">${v.fcfsWT}</td>
              <td class="num"><strong>${v.priorityWT}</strong></td>
              <td class="num"><span class="${deltaCls}">${sign}${v.wtDelta}</span></td>
              <td class="num">${v.fcfsTAT}</td>
              <td class="num">${v.priorityTAT}</td>
            </tr>
          `;
        })
        .join('');
    }

    // Insights
    document.getElementById('analysisInsights').innerHTML = analysis.insights
      .map((i) => `<div class="insight-item"><strong>${esc(i.title)}</strong><br/>${esc(i.body)}</div>`)
      .join('');

    // Priority breakdown
    document.getElementById('priorityBreakdownBody').innerHTML = analysis.priorityLevels
      .map((lvl) => `
        <tr>
          <td>${priorityBadge(lvl.priority)} <span style="margin-left: 6px; color: var(--text-secondary);">${esc(lvl.label.split('—')[1].trim())}</span></td>
          <td class="num">${lvl.count}</td>
          <td class="num">${lvl.fcfsAvgWT !== null ? lvl.fcfsAvgWT.toFixed(2) : '—'}</td>
          <td class="num"><strong>${lvl.priorityAvgWT !== null ? lvl.priorityAvgWT.toFixed(2) : '—'}</strong></td>
          <td class="num">${lvl.fcfsAvgTAT !== null ? lvl.fcfsAvgTAT.toFixed(2) : '—'}</td>
          <td class="num">${lvl.priorityAvgTAT !== null ? lvl.priorityAvgTAT.toFixed(2) : '—'}</td>
        </tr>
      `)
      .join('');
  }

  function showToast(message, type) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type || 'info'}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'opacity 200ms ease, transform 200ms ease';
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  root.TrafficUI = {
    renderDashboard,
    updateSignalIndicators,
    renderVehicleList,
    renderSimulationPanel,
    renderSchedulingPage,
    renderGanttPage,
    renderAnalysisPage,
    showToast,
  };
})(typeof window !== 'undefined' ? window : this);

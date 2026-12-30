/**
 * Smart Traffic Management System — Main Application Controller
 * Manages state, navigation across 7 views, vehicle CRUD, simulation wiring,
 * CSV export, confirmation modal, and localStorage persistence.
 */
(function () {
  'use strict';

  const PAGE_META = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Overview of intersection traffic queue and Priority Scheduling metrics',
    },
    'add-vehicle': {
      title: 'Add Vehicle',
      subtitle: 'Register vehicles with automatic P1–P4 priority assignment and input validation',
    },
    simulation: {
      title: 'Traffic Simulation',
      subtitle: 'Live 4-way intersection driven by Non-Preemptive Priority Scheduling',
    },
    scheduling: {
      title: 'Priority Scheduling',
      subtitle: 'Computed execution sequence, waiting times, turnaround times, and step trace',
    },
    gantt: {
      title: 'Gantt Chart',
      subtitle: 'Proportional timeline showing emergency, normal, and idle intervals',
    },
    analysis: {
      title: 'Performance Analysis',
      subtitle: 'Quantitative comparison between FCFS and Non-Preemptive Priority Scheduling',
    },
    about: {
      title: 'About Project',
      subtitle: 'Operating Systems methodology, pseudocode, complexity, and viva reference',
    },
  };

  let vehicles = [];
  let analysis = null;
  let simulation = null;
  let editingVehicleId = null;
  let activePage = 'dashboard';
  const ganttSelected = { block: null, key: null };
  let confirmCallback = null;

  function init() {
    const saved = window.TrafficStorage.loadVehicles();
    if (saved && saved.length > 0) {
      vehicles = saved;
    } else {
      vehicles = window.TrafficData.getSampleVehicles();
      window.TrafficStorage.saveVehicles(vehicles);
    }

    const svgEl = document.getElementById('intersectionSvg');
    simulation = new window.TrafficSimulation(svgEl, (simState) => {
      window.TrafficUI.updateSignalIndicators(simState);
      window.TrafficUI.renderSimulationPanel(analysis, simState);
      // Keep dashboard KPIs live as vehicles cross
      if (activePage === 'dashboard') {
        window.TrafficUI.renderDashboard(analysis, simState);
      } else {
        document.getElementById('kpiCompleted').textContent = String(simState.completedCount);
        document.getElementById('kpiCompletedFoot').textContent = simState.isComplete
          ? 'All vehicles cleared'
          : `${Math.max(0, analysis.priority.metrics.totalVehicles - simState.completedCount)} remaining`;
      }
    });

    bindNavigation();
    bindVehicleForm();
    bindSimulationControls();
    bindGlobalActions();
    bindAccordions();
    bindModal();

    recomputeAndRender(true);
    syncFormPriorityPreview();
    resetFormToNew();
  }

  function recomputeAndRender(resetSim) {
    // Keep stable orderIndex
    vehicles = vehicles.map((v, idx) => ({
      ...v,
      priority: window.TrafficData.getPriorityForCategory(v.category),
      orderIndex: typeof v.orderIndex === 'number' ? v.orderIndex : idx,
    }));

    analysis = window.TrafficScheduler.compareAlgorithms(vehicles);
    window.TrafficStorage.saveVehicles(vehicles);

    if (resetSim && simulation) {
      simulation.setSchedule(analysis.priority);
      ganttSelected.block = null;
      ganttSelected.key = null;
    }

    const simState = simulation.getState();
    window.TrafficUI.renderDashboard(analysis, simState);
    window.TrafficUI.renderVehicleList(vehicles, startEditVehicle, requestDeleteVehicle);
    window.TrafficUI.renderSimulationPanel(analysis, simState);
    window.TrafficUI.renderSchedulingPage(analysis);
    window.TrafficUI.renderGanttPage(analysis, ganttSelected);
    window.TrafficUI.renderAnalysisPage(analysis);
  }

  function navigateTo(pageKey) {
    if (!PAGE_META[pageKey]) return;
    activePage = pageKey;

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-page') === pageKey);
    });
    document.querySelectorAll('.page-view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `page-${pageKey}`);
    });

    document.getElementById('topbarTitle').textContent = PAGE_META[pageKey].title;
    document.getElementById('topbarSubtitle').textContent = PAGE_META[pageKey].subtitle;

    // Close mobile sidebar if open
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');

    // Refresh active view if needed
    if (pageKey === 'dashboard') {
      window.TrafficUI.renderDashboard(analysis, simulation.getState());
    } else if (pageKey === 'gantt') {
      window.TrafficUI.renderGanttPage(analysis, ganttSelected);
    } else if (pageKey === 'analysis') {
      window.TrafficUI.renderAnalysisPage(analysis);
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function bindNavigation() {
    document.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-page')));
    });

    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-goto')));
    });

    const toggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');

    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('open');
    });

    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
    });
  }

  function syncFormPriorityPreview() {
    const category = document.getElementById('vCategory').value;
    const info = window.TrafficData.getCategoryInfo(category);
    const badge = document.getElementById('vPriorityBadge');
    const text = document.getElementById('vPriorityText');
    const hidden = document.getElementById('vPriorityDisplay');

    badge.className = `badge badge-p${info.priority}`;
    badge.textContent = `P${info.priority}`;
    text.textContent = `Priority ${info.priority} — ${info.isEmergency ? 'Emergency Vehicle' : 'Normal Traffic'}`;
    hidden.value = String(info.priority);
  }

  function clearFormErrors() {
    document.querySelectorAll('#vehicleForm .field-error').forEach((el) => { el.textContent = ''; });
    document.querySelectorAll('#vehicleForm .form-control').forEach((el) => el.classList.remove('error'));
  }

  function resetFormToNew() {
    editingVehicleId = null;
    clearFormErrors();
    document.getElementById('vehicleFormTitle').textContent = 'Register New Vehicle';
    document.getElementById('formModeBadge').textContent = 'New Entry';
    document.getElementById('formModeBadge').className = 'badge badge-normal';
    document.getElementById('btnSubmitVehicle').innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"></path></svg>
      Add to Queue
    `;
    document.getElementById('btnCancelEdit').style.display = 'none';

    document.getElementById('vId').value = window.TrafficData.suggestNextVehicleId(vehicles);
    document.getElementById('vCategory').value = 'Normal Car';
    document.getElementById('vName').value = 'Normal Car';
    const nextAT = vehicles.length ? Math.max(...vehicles.map((v) => v.arrivalTime)) + 1 : 0;
    document.getElementById('vArrival').value = String(nextAT);
    document.getElementById('vBurst').value = '3';
    document.getElementById('vDirection').value = window.TrafficData.DIRECTIONS[vehicles.length % 4];
    syncFormPriorityPreview();
  }

  function startEditVehicle(id) {
    const target = vehicles.find((v) => v.id === id);
    if (!target) return;

    editingVehicleId = target.id;
    clearFormErrors();
    document.getElementById('vehicleFormTitle').textContent = `Edit Vehicle (${target.id})`;
    document.getElementById('formModeBadge').textContent = 'Editing';
    document.getElementById('formModeBadge').className = 'badge badge-amber';
    document.getElementById('btnSubmitVehicle').innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
      Save Changes
    `;
    document.getElementById('btnCancelEdit').style.display = 'inline-flex';

    document.getElementById('vId').value = target.id;
    document.getElementById('vCategory').value = target.category;
    document.getElementById('vName').value = target.name;
    document.getElementById('vArrival').value = String(target.arrivalTime);
    document.getElementById('vBurst').value = String(target.burstTime);
    document.getElementById('vDirection').value = target.direction;
    syncFormPriorityPreview();
    document.getElementById('vId').focus();
  }

  function requestDeleteVehicle(id) {
    const target = vehicles.find((v) => v.id === id);
    if (!target) return;
    openConfirm(
      'Remove Vehicle',
      `Remove ${target.id} (${target.name}, Priority ${target.priority}) from the scheduling queue?`,
      () => {
        vehicles = vehicles.filter((v) => v.id !== id);
        if (editingVehicleId === id) resetFormToNew();
        recomputeAndRender(true);
        window.TrafficUI.showToast(`Removed ${target.id} from queue.`, 'info');
      },
      'Remove'
    );
  }

  function bindVehicleForm() {
    const categoryEl = document.getElementById('vCategory');
    const nameEl = document.getElementById('vName');
    const burstEl = document.getElementById('vBurst');
    let lastAutoName = categoryEl.value;

    categoryEl.addEventListener('change', () => {
      const cat = categoryEl.value;
      const info = window.TrafficData.getCategoryInfo(cat);
      if (!nameEl.value.trim() || nameEl.value === lastAutoName || window.TrafficData.CATEGORY_LIST.includes(nameEl.value.trim())) {
        nameEl.value = cat;
      }
      lastAutoName = cat;
      if (!editingVehicleId) {
        burstEl.value = String(info.defaultBurst);
      }
      syncFormPriorityPreview();
    });

    document.getElementById('btnCancelEdit').addEventListener('click', resetFormToNew);

    document.getElementById('vehicleForm').addEventListener('submit', (e) => {
      e.preventDefault();
      clearFormErrors();

      const payload = {
        id: document.getElementById('vId').value,
        name: document.getElementById('vName').value,
        category: document.getElementById('vCategory').value,
        direction: document.getElementById('vDirection').value,
        arrivalTime: document.getElementById('vArrival').value,
        burstTime: document.getElementById('vBurst').value,
      };

      const result = window.TrafficData.validateVehicleInput(payload, vehicles, editingVehicleId);
      if (!result.valid) {
        for (const [field, msg] of Object.entries(result.errors)) {
          const errEl = document.getElementById(`err-${field}`);
          if (errEl) errEl.textContent = msg;
          const map = { id: 'vId', name: 'vName', category: 'vCategory', direction: 'vDirection', arrivalTime: 'vArrival', burstTime: 'vBurst' };
          const inputEl = document.getElementById(map[field]);
          if (inputEl) inputEl.classList.add('error');
        }
        window.TrafficUI.showToast('Please fix the highlighted validation errors.', 'error');
        return;
      }

      if (editingVehicleId) {
        const idx = vehicles.findIndex((v) => v.id === editingVehicleId);
        if (idx >= 0) {
          vehicles[idx] = {
            ...result.sanitized,
            orderIndex: vehicles[idx].orderIndex,
          };
          window.TrafficUI.showToast(`Updated ${result.sanitized.id} (P${result.sanitized.priority}).`, 'success');
        }
      } else {
        const maxOrder = vehicles.reduce((m, v) => Math.max(m, v.orderIndex || 0), -1);
        vehicles.push({
          ...result.sanitized,
          orderIndex: maxOrder + 1,
        });
        window.TrafficUI.showToast(
          `Registered ${result.sanitized.id} — ${result.sanitized.name} (Priority ${result.sanitized.priority}).`,
          result.sanitized.priority <= 3 ? 'warning' : 'success'
        );
      }

      recomputeAndRender(true);
      resetFormToNew();
    });
  }

  function bindSimulationControls() {
    document.getElementById('btnSimPlay').addEventListener('click', () => {
      if (!vehicles.length) {
        window.TrafficUI.showToast('Add vehicles before starting the simulation.', 'warning');
        return;
      }
      simulation.togglePlay();
    });

    document.getElementById('btnSimStep').addEventListener('click', () => {
      if (!vehicles.length) {
        window.TrafficUI.showToast('Add vehicles before stepping through simulation.', 'warning');
        return;
      }
      simulation.step();
    });

    document.getElementById('btnSimReset').addEventListener('click', () => {
      simulation.reset();
      window.TrafficUI.showToast('Simulation reset to t = 0.', 'info');
    });

    document.getElementById('simSpeed').addEventListener('change', (e) => {
      simulation.setSpeed(Number(e.target.value));
    });
  }

  function bindGlobalActions() {
    const restoreSample = () => {
      vehicles = window.TrafficData.getSampleVehicles();
      recomputeAndRender(true);
      resetFormToNew();
      window.TrafficUI.showToast('Sample dataset (V1–V5) restored and rescheduled.', 'success');
    };

    document.getElementById('btnGlobalReset').addEventListener('click', () => {
      openConfirm(
        'Reset to Sample Dataset',
        'This will reset the simulation clock and restore the default sample vehicles (V1–V5). Any custom entries will be replaced.',
        restoreSample,
        'Reset Sample'
      );
    });

    document.getElementById('btnLoadSample').addEventListener('click', () => {
      if (vehicles.length === 0) {
        restoreSample();
        return;
      }
      openConfirm(
        'Load Sample Vehicles',
        'Replace the current queue with the 5 sample vehicles (V1–V5)?',
        restoreSample,
        'Load Sample'
      );
    });

    document.getElementById('btnClearAll').addEventListener('click', () => {
      if (vehicles.length === 0) return;
      openConfirm(
        'Clear All Vehicles',
        'Remove every vehicle from the scheduling queue?',
        () => {
          vehicles = [];
          recomputeAndRender(true);
          resetFormToNew();
          window.TrafficUI.showToast('All vehicles cleared.', 'info');
        },
        'Clear All'
      );
    });

    document.getElementById('toggleCompareFCFS').addEventListener('change', () => {
      window.TrafficUI.renderGanttPage(analysis, ganttSelected);
    });

    document.getElementById('btnExportCSV').addEventListener('click', exportResultsCSV);
  }

  function exportResultsCSV() {
    if (!analysis || analysis.priority.results.length === 0) {
      window.TrafficUI.showToast('No scheduling results to export.', 'warning');
      return;
    }

    const headers = [
      'Execution Order',
      'Vehicle ID',
      'Vehicle Type',
      'Category',
      'Direction',
      'Priority',
      'Arrival Time',
      'Burst Time',
      'Start Time',
      'Completion Time',
      'Waiting Time',
      'Turnaround Time',
    ];
    const rows = analysis.priority.results.map((r) => [
      r.executionOrder,
      r.id,
      `"${r.name.replace(/"/g, '""')}"`,
      `"${r.category.replace(/"/g, '""')}"`,
      r.direction,
      r.priority,
      r.arrivalTime,
      r.burstTime,
      r.startTime,
      r.completionTime,
      r.waitingTime,
      r.turnaroundTime,
    ]);
    rows.push([]);
    rows.push(['Average Waiting Time', analysis.priority.metrics.avgWaitingTime]);
    rows.push(['Average Turnaround Time', analysis.priority.metrics.avgTurnaroundTime]);
    rows.push(['FCFS Average Waiting Time', analysis.fcfs.metrics.avgWaitingTime]);
    rows.push(['FCFS Average Turnaround Time', analysis.fcfs.metrics.avgTurnaroundTime]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'priority-scheduling-results.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    window.TrafficUI.showToast('Exported scheduling results to CSV.', 'success');
  }

  function bindAccordions() {
    document.querySelectorAll('#vivaAccordion .accordion-trigger').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const item = trigger.closest('.accordion-item');
        item.classList.toggle('open');
      });
    });

    const video = document.getElementById('demoVideoPlayer');
    document.querySelectorAll('#demoChapterButtons [data-seek]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!video) return;
        video.currentTime = Number(btn.getAttribute('data-seek')) || 0;
        video.play().catch(() => {});
      });
    });
  }

  function openConfirm(title, message, onConfirm, okLabel) {
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalMessage').textContent = message;
    document.getElementById('confirmModalOk').textContent = okLabel || 'Confirm';
    confirmCallback = onConfirm;
    document.getElementById('confirmModal').classList.add('open');
  }

  function closeConfirm() {
    document.getElementById('confirmModal').classList.remove('open');
    confirmCallback = null;
  }

  function bindModal() {
    document.getElementById('confirmModalClose').addEventListener('click', closeConfirm);
    document.getElementById('confirmModalCancel').addEventListener('click', closeConfirm);
    document.getElementById('confirmModalOk').addEventListener('click', () => {
      const cb = confirmCallback;
      closeConfirm();
      if (cb) cb();
    });
    document.getElementById('confirmModal').addEventListener('click', (e) => {
      if (e.target.id === 'confirmModal') closeConfirm();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();

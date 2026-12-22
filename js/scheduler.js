/**
 * Smart Traffic Management System — OS CPU Scheduling Engine
 * Implements:
 *   1. Non-Preemptive Priority Scheduling (Lower number = Higher priority, FCFS tie-break)
 *   2. First Come First Served (FCFS) Scheduling (for comparative analysis)
 *
 * Formulas:
 *   Waiting Time (WT)        = Start Time - Arrival Time
 *   Turnaround Time (TAT)    = Completion Time - Arrival Time
 *   Average Waiting Time     = Total Waiting Time / Total Number of Vehicles
 *   Average Turnaround Time  = Total Turnaround Time / Total Number of Vehicles
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./data.js'));
  } else {
    root.TrafficScheduler = factory(root.TrafficData);
  }
})(typeof self !== 'undefined' ? self : this, function (TrafficData) {
  'use strict';

  function round2(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function normalizeVehicles(vehicles) {
    return (vehicles || []).map((v, idx) => {
      const priority = TrafficData.getPriorityForCategory(v.category);
      return {
        id: String(v.id),
        name: String(v.name || v.category),
        category: String(v.category),
        direction: v.direction || 'North',
        arrivalTime: Math.max(0, Math.floor(Number(v.arrivalTime) || 0)),
        burstTime: Math.max(1, Math.floor(Number(v.burstTime) || 1)),
        priority,
        isEmergency: TrafficData.isEmergencyPriority(priority),
        orderIndex: typeof v.orderIndex === 'number' ? v.orderIndex : idx,
      };
    });
  }

  function computeMetrics(results, timeline, totalVehicles) {
    if (!totalVehicles || results.length === 0) {
      return {
        totalVehicles: 0,
        emergencyCount: 0,
        normalCount: 0,
        totalWaitingTime: 0,
        totalTurnaroundTime: 0,
        avgWaitingTime: 0,
        avgTurnaroundTime: 0,
        emergencyAvgWaitingTime: 0,
        normalAvgWaitingTime: 0,
        emergencyAvgTurnaroundTime: 0,
        normalAvgTurnaroundTime: 0,
        maxWaitingTime: 0,
        totalBurstTime: 0,
        totalIdleTime: 0,
        totalSpan: 0,
        firstStartTime: 0,
        utilization: 0,
        throughput: 0,
      };
    }

    const totalWaitingTime = results.reduce((sum, r) => sum + r.waitingTime, 0);
    const totalTurnaroundTime = results.reduce((sum, r) => sum + r.turnaroundTime, 0);
    const totalBurstTime = results.reduce((sum, r) => sum + r.burstTime, 0);
    const maxWaitingTime = results.reduce((m, r) => Math.max(m, r.waitingTime), 0);

    const emergencies = results.filter((r) => r.isEmergency);
    const normals = results.filter((r) => !r.isEmergency);

    const emergencyWT = emergencies.reduce((sum, r) => sum + r.waitingTime, 0);
    const emergencyTAT = emergencies.reduce((sum, r) => sum + r.turnaroundTime, 0);
    const normalWT = normals.reduce((sum, r) => sum + r.waitingTime, 0);
    const normalTAT = normals.reduce((sum, r) => sum + r.turnaroundTime, 0);

    const totalIdleTime = timeline
      .filter((b) => b.type === 'idle')
      .reduce((sum, b) => sum + b.duration, 0);

    const lastEnd = timeline.length ? timeline[timeline.length - 1].endTime : 0;
    const firstStart = timeline.length ? timeline[0].startTime : 0;
    const totalSpan = Math.max(0, lastEnd - firstStart);

    return {
      totalVehicles: results.length,
      emergencyCount: emergencies.length,
      normalCount: normals.length,
      totalWaitingTime,
      totalTurnaroundTime,
      avgWaitingTime: round2(totalWaitingTime / results.length),
      avgTurnaroundTime: round2(totalTurnaroundTime / results.length),
      emergencyAvgWaitingTime: emergencies.length ? round2(emergencyWT / emergencies.length) : 0,
      normalAvgWaitingTime: normals.length ? round2(normalWT / normals.length) : 0,
      emergencyAvgTurnaroundTime: emergencies.length ? round2(emergencyTAT / emergencies.length) : 0,
      normalAvgTurnaroundTime: normals.length ? round2(normalTAT / normals.length) : 0,
      maxWaitingTime,
      totalBurstTime,
      totalIdleTime,
      totalSpan,
      firstStartTime: firstStart,
      utilization: totalSpan > 0 ? round2((totalBurstTime / totalSpan) * 100) : 0,
      throughput: totalSpan > 0 ? round2(results.length / totalSpan) : 0,
    };
  }

  /**
   * Core Non-Preemptive Priority Scheduling Algorithm.
   * Tie-breaking: FCFS (earlier arrivalTime, then earlier orderIndex).
   */
  function runPriorityScheduling(rawVehicles) {
    const pool = normalizeVehicles(rawVehicles);
    const n = pool.length;
    if (n === 0) {
      return {
        algorithm: 'Priority Scheduling (Non-Preemptive)',
        results: [],
        timeline: [],
        trace: [],
        sequence: [],
        metrics: computeMetrics([], [], 0),
      };
    }

    const completed = new Set();
    const results = [];
    const timeline = [];
    const trace = [];
    let currentTime = 0;

    // Optional initial idle period if first vehicle arrives after t = 0
    const earliestArrival = Math.min(...pool.map((v) => v.arrivalTime));
    if (earliestArrival > 0) {
      timeline.push({
        type: 'idle',
        id: 'IDLE',
        label: 'Idle',
        startTime: 0,
        endTime: earliestArrival,
        duration: earliestArrival,
      });
      trace.push({
        type: 'idle',
        time: 0,
        endTime: earliestArrival,
        title: `Signal Idle (${0} → ${earliestArrival})`,
        detail: `No vehicles arrived before t = ${earliestArrival}. All signals remain Red until first arrival.`,
      });
      currentTime = earliestArrival;
    }

    while (results.length < n) {
      const arrived = pool.filter((v) => !completed.has(v.id) && v.arrivalTime <= currentTime);

      if (arrived.length === 0) {
        const remaining = pool.filter((v) => !completed.has(v.id));
        const nextArrival = Math.min(...remaining.map((v) => v.arrivalTime));
        timeline.push({
          type: 'idle',
          id: 'IDLE',
          label: 'Idle',
          startTime: currentTime,
          endTime: nextArrival,
          duration: nextArrival - currentTime,
        });
        trace.push({
          type: 'idle',
          time: currentTime,
          endTime: nextArrival,
          title: `Signal Idle (${currentTime} → ${nextArrival})`,
          detail: `Queue empty at t = ${currentTime}. Waiting ${nextArrival - currentTime} unit(s) for next arrival at t = ${nextArrival}.`,
        });
        currentTime = nextArrival;
        continue;
      }

      // Sort ready queue: Priority ASC -> Arrival Time ASC (FCFS) -> Registration Order ASC
      arrived.sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        if (a.arrivalTime !== b.arrivalTime) return a.arrivalTime - b.arrivalTime;
        return a.orderIndex - b.orderIndex;
      });

      const chosen = arrived[0];
      const startTime = currentTime;
      const completionTime = startTime + chosen.burstTime;
      const waitingTime = startTime - chosen.arrivalTime;
      const turnaroundTime = completionTime - chosen.arrivalTime;

      const samePriority = arrived.filter((v) => v.priority === chosen.priority);
      const usedTieBreak = samePriority.length > 1;
      const preemptedByPriority = arrived.some(
        (v) => v.id !== chosen.id && v.arrivalTime < chosen.arrivalTime && v.priority > chosen.priority
      );

      let reason;
      if (arrived.length === 1) {
        reason = `Only arrived vehicle in the ready queue at t = ${startTime}.`;
      } else if (usedTieBreak) {
        reason = `Tied at highest priority P${chosen.priority}; FCFS tie-breaker picked earliest arrival (AT = ${chosen.arrivalTime}).`;
      } else if (preemptedByPriority) {
        const bypassed = arrived
          .filter((v) => v.arrivalTime < chosen.arrivalTime && v.priority > chosen.priority)
          .map((v) => `${v.id} (P${v.priority})`)
          .join(', ');
        reason = `Higher priority P${chosen.priority} selected ahead of earlier-arriving ${bypassed}.`;
      } else {
        reason = `Highest priority (P${chosen.priority}) among ${arrived.length} ready vehicles.`;
      }

      const record = {
        ...chosen,
        executionOrder: results.length + 1,
        startTime,
        completionTime,
        waitingTime,
        turnaroundTime,
        responseTime: waitingTime,
        readyQueueIds: arrived.map((v) => `${v.id}(P${v.priority})`),
        reason,
      };

      completed.add(chosen.id);
      results.push(record);
      timeline.push({
        type: 'vehicle',
        ...record,
        endTime: completionTime,
        duration: chosen.burstTime,
      });

      trace.push({
        type: chosen.isEmergency ? 'emergency' : 'normal',
        time: startTime,
        endTime: completionTime,
        vehicleId: chosen.id,
        priority: chosen.priority,
        direction: chosen.direction,
        title: `Selected ${chosen.id} — ${chosen.name} (P${chosen.priority}, ${chosen.direction})`,
        detail: `Ready queue: [${arrived.map((v) => `${v.id}:P${v.priority}`).join(', ')}]. ${reason} Runs ${startTime} → ${completionTime} (WT = ${waitingTime}, TAT = ${turnaroundTime}).`,
      });

      currentTime = completionTime;
    }

    return {
      algorithm: 'Priority Scheduling (Non-Preemptive)',
      results,
      timeline,
      trace,
      sequence: results.map((r) => r.id),
      metrics: computeMetrics(results, timeline, n),
    };
  }

  /**
   * First Come First Served (FCFS) Scheduling Algorithm (comparison baseline).
   */
  function runFCFS(rawVehicles) {
    const pool = normalizeVehicles(rawVehicles);
    const n = pool.length;
    if (n === 0) {
      return {
        algorithm: 'FCFS (First Come First Served)',
        results: [],
        timeline: [],
        sequence: [],
        metrics: computeMetrics([], [], 0),
      };
    }

    pool.sort((a, b) => {
      if (a.arrivalTime !== b.arrivalTime) return a.arrivalTime - b.arrivalTime;
      return a.orderIndex - b.orderIndex;
    });

    const results = [];
    const timeline = [];
    let currentTime = 0;

    for (const v of pool) {
      if (currentTime < v.arrivalTime) {
        timeline.push({
          type: 'idle',
          id: 'IDLE',
          label: 'Idle',
          startTime: currentTime,
          endTime: v.arrivalTime,
          duration: v.arrivalTime - currentTime,
        });
        currentTime = v.arrivalTime;
      }

      const startTime = currentTime;
      const completionTime = startTime + v.burstTime;
      const waitingTime = startTime - v.arrivalTime;
      const turnaroundTime = completionTime - v.arrivalTime;

      const record = {
        ...v,
        executionOrder: results.length + 1,
        startTime,
        completionTime,
        waitingTime,
        turnaroundTime,
        responseTime: waitingTime,
      };
      results.push(record);
      timeline.push({
        type: 'vehicle',
        ...record,
        endTime: completionTime,
        duration: v.burstTime,
      });

      currentTime = completionTime;
    }

    return {
      algorithm: 'FCFS (First Come First Served)',
      results,
      timeline,
      sequence: results.map((r) => r.id),
      metrics: computeMetrics(results, timeline, n),
    };
  }

  function pctChange(baseline, candidate) {
    if (!baseline || baseline === 0) return 0;
    return round2(((candidate - baseline) / baseline) * 100);
  }

  /**
   * Computes complete comparative analysis between Priority Scheduling and FCFS.
   */
  function compareAlgorithms(rawVehicles) {
    const priority = runPriorityScheduling(rawVehicles);
    const fcfs = runFCFS(rawVehicles);

    const byIdFCFS = new Map(fcfs.results.map((r) => [r.id, r]));
    const byIdPriority = new Map(priority.results.map((r) => [r.id, r]));

    // Keep per-vehicle comparison sorted by arrival time then ID for clean reading
    const perVehicle = normalizeVehicles(rawVehicles)
      .sort((a, b) => (a.arrivalTime - b.arrivalTime) || a.orderIndex - b.orderIndex)
      .map((v) => {
        const p = byIdPriority.get(v.id);
        const f = byIdFCFS.get(v.id);
        return {
          ...v,
          fcfsStart: f.startTime,
          fcfsCompletion: f.completionTime,
          fcfsWT: f.waitingTime,
          fcfsTAT: f.turnaroundTime,
          priorityStart: p.startTime,
          priorityCompletion: p.completionTime,
          priorityWT: p.waitingTime,
          priorityTAT: p.turnaroundTime,
          wtDelta: p.waitingTime - f.waitingTime, // negative = faster under priority
        };
      });

    // Breakdown by priority level
    const priorityLevels = [1, 2, 3, 4].map((pLevel) => {
      const pLabel = {
        1: 'P1 — Ambulance',
        2: 'P2 — Fire Brigade',
        3: 'P3 — Police Vehicle',
        4: 'P4 — Normal Traffic',
      }[pLevel];
      const group = perVehicle.filter((v) => v.priority === pLevel);
      const count = group.length;
      return {
        priority: pLevel,
        label: pLabel,
        count,
        fcfsAvgWT: count ? round2(group.reduce((s, v) => s + v.fcfsWT, 0) / count) : null,
        priorityAvgWT: count ? round2(group.reduce((s, v) => s + v.priorityWT, 0) / count) : null,
        fcfsAvgTAT: count ? round2(group.reduce((s, v) => s + v.fcfsTAT, 0) / count) : null,
        priorityAvgTAT: count ? round2(group.reduce((s, v) => s + v.priorityTAT, 0) / count) : null,
      };
    });

    const deltas = {
      avgWT: round2(priority.metrics.avgWaitingTime - fcfs.metrics.avgWaitingTime),
      avgWTPct: pctChange(fcfs.metrics.avgWaitingTime, priority.metrics.avgWaitingTime),
      avgTAT: round2(priority.metrics.avgTurnaroundTime - fcfs.metrics.avgTurnaroundTime),
      avgTATPct: pctChange(fcfs.metrics.avgTurnaroundTime, priority.metrics.avgTurnaroundTime),
      emergencyAvgWT: round2(
        priority.metrics.emergencyAvgWaitingTime - fcfs.metrics.emergencyAvgWaitingTime
      ),
      emergencyAvgWTPct: pctChange(
        fcfs.metrics.emergencyAvgWaitingTime,
        priority.metrics.emergencyAvgWaitingTime
      ),
      normalAvgWT: round2(priority.metrics.normalAvgWaitingTime - fcfs.metrics.normalAvgWaitingTime),
      normalAvgWTPct: pctChange(fcfs.metrics.normalAvgWaitingTime, priority.metrics.normalAvgWaitingTime),
    };

    const insights = buildInsights(priority, fcfs, perVehicle, deltas);

    return {
      priority,
      fcfs,
      perVehicle,
      priorityLevels,
      deltas,
      insights,
    };
  }

  function buildInsights(priority, fcfs, perVehicle, deltas) {
    const items = [];
    if (priority.results.length === 0) {
      items.push({
        title: 'No Vehicles Registered',
        body: 'Add vehicles or load the sample dataset to generate FCFS vs Priority Scheduling analysis.',
      });
      return items;
    }

    if (priority.metrics.emergencyCount > 0) {
      const fE = fcfs.metrics.emergencyAvgWaitingTime;
      const pE = priority.metrics.emergencyAvgWaitingTime;
      if (pE < fE) {
        items.push({
          title: `Emergency Response Improved by ${Math.abs(deltas.emergencyAvgWTPct).toFixed(1)}%`,
          body: `Average waiting time for emergency vehicles drops from ${fE.toFixed(2)} units (FCFS) to ${pE.toFixed(2)} units (Priority Scheduling) — saving ${(fE - pE).toFixed(2)} time units per emergency response.`,
        });
      } else if (pE === fE) {
        items.push({
          title: 'Emergency Waiting Time Matches FCFS',
          body: `Both algorithms yield ${pE.toFixed(2)} units average waiting time for emergency vehicles because they already arrived in priority order without blocking normal traffic.`,
        });
      } else {
        items.push({
          title: 'Non-Preemptive Blocking Observed',
          body: `Emergency average waiting time is ${pE.toFixed(2)} units vs ${fE.toFixed(2)} units under FCFS. Under non-preemptive scheduling, an already-crossing vehicle cannot be interrupted until it clears the intersection.`,
        });
      }
    } else {
      items.push({
        title: 'No Emergency Vehicles Present',
        body: 'All registered vehicles share Priority 4 (Normal Traffic), so Priority Scheduling falls back to FCFS tie-breaking and produces identical waiting times.',
      });
    }

    const avgDiff = deltas.avgWT;
    if (avgDiff < 0) {
      items.push({
        title: `Lower Overall Waiting Time (${Math.abs(deltas.avgWTPct).toFixed(1)}% reduction)`,
        body: `Overall average waiting time improves from ${fcfs.metrics.avgWaitingTime.toFixed(2)} (FCFS) to ${priority.metrics.avgWaitingTime.toFixed(2)} (Priority Scheduling), reducing average turnaround time from ${fcfs.metrics.avgTurnaroundTime.toFixed(2)} to ${priority.metrics.avgTurnaroundTime.toFixed(2)}.`,
      });
    } else if (avgDiff > 0) {
      items.push({
        title: 'Overall Average Waiting Time Trade-off',
        body: `Priority Scheduling increases overall average waiting time by ${avgDiff.toFixed(2)} units compared to FCFS because longer emergency vehicles or delayed normal traffic waited behind higher-priority vehicles.`,
      });
    } else {
      items.push({
        title: 'Identical Overall Average Waiting Time',
        body: `Both algorithms produce an average waiting time of ${priority.metrics.avgWaitingTime.toFixed(2)} units for this arrival pattern.`,
      });
    }

    // Highlight most improved and most delayed vehicle
    const sortedByGain = [...perVehicle].sort((a, b) => a.wtDelta - b.wtDelta);
    const bestGain = sortedByGain[0];
    if (bestGain && bestGain.wtDelta < 0) {
      items.push({
        title: `Largest Beneficiary: ${bestGain.id} (${bestGain.name}, P${bestGain.priority})`,
        body: `${bestGain.id} waited only ${bestGain.priorityWT} unit(s) under Priority Scheduling compared to ${bestGain.fcfsWT} under FCFS — saving ${Math.abs(bestGain.wtDelta)} time unit(s).`,
      });
    }

    const worstDelay = sortedByGain[sortedByGain.length - 1];
    if (worstDelay && worstDelay.wtDelta > 0) {
      items.push({
        title: `Starvation Consideration: ${worstDelay.id} (${worstDelay.name}, P${worstDelay.priority})`,
        body: `Priority Scheduling delayed ${worstDelay.id} from ${worstDelay.fcfsWT} to ${worstDelay.priorityWT} unit(s) (+${worstDelay.wtDelta}). In heavy traffic, continuous emergency arrivals can starve P4 vehicles — solvable with an OS Aging mechanism.`,
      });
    }

    return items;
  }

  return {
    round2,
    runPriorityScheduling,
    runFCFS,
    compareAlgorithms,
  };
});

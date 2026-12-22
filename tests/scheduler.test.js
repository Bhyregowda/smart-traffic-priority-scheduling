/**
 * Automated Verification Suite — Priority Scheduling & FCFS Engine
 * Run with: node tests/scheduler.test.js
 */
'use strict';

const assert = require('assert');
const TrafficData = require('../js/data.js');
const TrafficScheduler = require('../js/scheduler.js');

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err.stack || err.message);
    process.exitCode = 1;
  }
}

test('Priority mapping matches specification (P1–P4)', () => {
  assert.strictEqual(TrafficData.getPriorityForCategory('Ambulance'), 1);
  assert.strictEqual(TrafficData.getPriorityForCategory('Fire Brigade'), 2);
  assert.strictEqual(TrafficData.getPriorityForCategory('Police Vehicle'), 3);
  assert.strictEqual(TrafficData.getPriorityForCategory('Normal Car'), 4);
  assert.strictEqual(TrafficData.getPriorityForCategory('Bus'), 4);
  assert.strictEqual(TrafficData.getPriorityForCategory('Bike'), 4);
});

test('Sample dataset (V1–V5) Priority Scheduling math is exact', () => {
  const sample = TrafficData.getSampleVehicles();
  const res = TrafficScheduler.runPriorityScheduling(sample);

  assert.deepStrictEqual(res.sequence, ['V1', 'V2', 'V4', 'V5', 'V3']);

  const expected = [
    { id: 'V1', st: 0, ct: 4, wt: 0, tat: 4 },
    { id: 'V2', st: 4, ct: 7, wt: 3, tat: 6 },
    { id: 'V4', st: 7, ct: 9, wt: 4, tat: 6 },
    { id: 'V5', st: 9, ct: 12, wt: 5, tat: 8 },
    { id: 'V3', st: 12, ct: 17, wt: 10, tat: 15 },
  ];

  expected.forEach((exp, i) => {
    const r = res.results[i];
    assert.strictEqual(r.id, exp.id);
    assert.strictEqual(r.startTime, exp.st);
    assert.strictEqual(r.completionTime, exp.ct);
    assert.strictEqual(r.waitingTime, exp.wt);
    assert.strictEqual(r.turnaroundTime, exp.tat);
  });

  assert.strictEqual(res.metrics.totalWaitingTime, 22);
  assert.strictEqual(res.metrics.avgWaitingTime, 4.4);
  assert.strictEqual(res.metrics.totalTurnaroundTime, 39);
  assert.strictEqual(res.metrics.avgTurnaroundTime, 7.8);
  assert.strictEqual(res.metrics.emergencyAvgWaitingTime, 4);
  assert.strictEqual(res.metrics.normalAvgWaitingTime, 5);
  assert.strictEqual(res.metrics.totalIdleTime, 0);
  assert.strictEqual(res.metrics.utilization, 100);
});

test('Sample dataset (V1–V5) FCFS baseline math is exact', () => {
  const sample = TrafficData.getSampleVehicles();
  const res = TrafficScheduler.runFCFS(sample);

  assert.deepStrictEqual(res.sequence, ['V1', 'V2', 'V3', 'V4', 'V5']);
  assert.strictEqual(res.metrics.totalWaitingTime, 27);
  assert.strictEqual(res.metrics.avgWaitingTime, 5.4);
  assert.strictEqual(res.metrics.totalTurnaroundTime, 44);
  assert.strictEqual(res.metrics.avgTurnaroundTime, 8.8);
  assert.strictEqual(res.metrics.emergencyAvgWaitingTime, 7.33);
});

test('Comparison deltas reflect emergency response gain', () => {
  const cmp = TrafficScheduler.compareAlgorithms(TrafficData.getSampleVehicles());
  assert.strictEqual(cmp.deltas.avgWT, -1);
  assert.strictEqual(cmp.deltas.avgWTPct, -18.52);
  assert.strictEqual(cmp.deltas.emergencyAvgWT, -3.33);
  assert.strictEqual(cmp.deltas.emergencyAvgWTPct, -45.43);
});

test('FCFS tie-breaking when two vehicles share identical priority', () => {
  const vehicles = [
    { id: 'A', name: 'Bus', category: 'Bus', arrivalTime: 0, burstTime: 3, direction: 'North', orderIndex: 0 },
    { id: 'B', name: 'Ambulance', category: 'Ambulance', arrivalTime: 1, burstTime: 2, direction: 'East', orderIndex: 1 },
    { id: 'C', name: 'Ambulance', category: 'Ambulance', arrivalTime: 2, burstTime: 4, direction: 'West', orderIndex: 2 },
  ];
  const res = TrafficScheduler.runPriorityScheduling(vehicles);
  assert.deepStrictEqual(res.sequence, ['A', 'B', 'C']);
  assert.strictEqual(res.results[1].waitingTime, 2); // B: 3 - 1
  assert.strictEqual(res.results[2].waitingTime, 3); // C: 5 - 2
});

test('Handles initial and mid-schedule IDLE intervals cleanly', () => {
  const vehicles = [
    { id: 'X1', name: 'Car', category: 'Normal Car', arrivalTime: 3, burstTime: 2, direction: 'North', orderIndex: 0 },
    { id: 'X2', name: 'Police', category: 'Police Vehicle', arrivalTime: 9, burstTime: 3, direction: 'South', orderIndex: 1 },
  ];
  const res = TrafficScheduler.runPriorityScheduling(vehicles);
  const idleBlocks = res.timeline.filter((b) => b.type === 'idle');
  assert.strictEqual(idleBlocks.length, 2);
  assert.strictEqual(idleBlocks[0].startTime, 0);
  assert.strictEqual(idleBlocks[0].endTime, 3);
  assert.strictEqual(idleBlocks[1].startTime, 5);
  assert.strictEqual(idleBlocks[1].endTime, 9);
  assert.strictEqual(res.metrics.totalIdleTime, 7);
  assert.strictEqual(res.metrics.avgWaitingTime, 0);
});

test('All-normal traffic produces identical metrics to FCFS', () => {
  const vehicles = [
    { id: 'N1', name: 'Car', category: 'Normal Car', arrivalTime: 0, burstTime: 4, direction: 'North', orderIndex: 0 },
    { id: 'N2', name: 'Bus', category: 'Bus', arrivalTime: 1, burstTime: 5, direction: 'South', orderIndex: 1 },
    { id: 'N3', name: 'Bike', category: 'Bike', arrivalTime: 2, burstTime: 2, direction: 'East', orderIndex: 2 },
  ];
  const cmp = TrafficScheduler.compareAlgorithms(vehicles);
  assert.deepStrictEqual(cmp.priority.sequence, cmp.fcfs.sequence);
  assert.strictEqual(cmp.deltas.avgWT, 0);
  assert.strictEqual(cmp.deltas.avgTAT, 0);
});

test('Empty queue returns safe zeroed metrics', () => {
  const res = TrafficScheduler.runPriorityScheduling([]);
  assert.strictEqual(res.results.length, 0);
  assert.strictEqual(res.timeline.length, 0);
  assert.strictEqual(res.metrics.avgWaitingTime, 0);
});

test('Input validation rejects duplicates, negative AT, and zero BT', () => {
  const existing = TrafficData.getSampleVehicles();

  const dup = TrafficData.validateVehicleInput(
    { id: 'V1', name: 'Car', category: 'Normal Car', direction: 'North', arrivalTime: 5, burstTime: 3 },
    existing
  );
  assert.strictEqual(dup.valid, false);
  assert.ok(dup.errors.id);

  const negAT = TrafficData.validateVehicleInput(
    { id: 'V9', name: 'Car', category: 'Normal Car', direction: 'North', arrivalTime: -1, burstTime: 3 },
    existing
  );
  assert.strictEqual(negAT.valid, false);
  assert.ok(negAT.errors.arrivalTime);

  const zeroBT = TrafficData.validateVehicleInput(
    { id: 'V9', name: 'Car', category: 'Normal Car', direction: 'North', arrivalTime: 1, burstTime: 0 },
    existing
  );
  assert.strictEqual(zeroBT.valid, false);
  assert.ok(zeroBT.errors.burstTime);

  const valid = TrafficData.validateVehicleInput(
    { id: 'v6', name: 'Emergency Amb', category: 'Ambulance', direction: 'West', arrivalTime: 5, burstTime: 2 },
    existing
  );
  assert.strictEqual(valid.valid, true);
  assert.strictEqual(valid.sanitized.id, 'V6');
  assert.strictEqual(valid.sanitized.priority, 1);
});

console.log(`\nTotal tests passed: ${passed}`);

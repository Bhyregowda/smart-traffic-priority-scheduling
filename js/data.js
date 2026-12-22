/**
 * Smart Traffic Management System — Core Data & Priority Mapping
 * Supports both Browser global (`window.TrafficData`) and CommonJS (`require`).
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.TrafficData = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VEHICLE_CATEGORIES = {
    Ambulance: {
      name: 'Ambulance',
      priority: 1,
      priorityLabel: 'P1 — Critical',
      isEmergency: true,
      color: '#ef4444',
      ganttClass: 'emergency-ambulance',
      defaultBurst: 3,
      shortCode: 'AMB',
    },
    'Fire Brigade': {
      name: 'Fire Brigade',
      priority: 2,
      priorityLabel: 'P2 — High Emergency',
      isEmergency: true,
      color: '#f97316',
      ganttClass: 'emergency-fire',
      defaultBurst: 2,
      shortCode: 'FIR',
    },
    'Police Vehicle': {
      name: 'Police Vehicle',
      priority: 3,
      priorityLabel: 'P3 — Emergency',
      isEmergency: true,
      color: '#38bdf8',
      ganttClass: 'emergency-police',
      defaultBurst: 3,
      shortCode: 'POL',
    },
    'Normal Car': {
      name: 'Normal Car',
      priority: 4,
      priorityLabel: 'P4 — Normal Traffic',
      isEmergency: false,
      color: '#3b82f6',
      ganttClass: 'normal-vehicle',
      defaultBurst: 4,
      shortCode: 'CAR',
    },
    Bus: {
      name: 'Bus',
      priority: 4,
      priorityLabel: 'P4 — Normal Traffic',
      isEmergency: false,
      color: '#14b8a6',
      ganttClass: 'normal-bus',
      defaultBurst: 5,
      shortCode: 'BUS',
    },
    Bike: {
      name: 'Bike',
      priority: 4,
      priorityLabel: 'P4 — Normal Traffic',
      isEmergency: false,
      color: '#6366f1',
      ganttClass: 'normal-bike',
      defaultBurst: 2,
      shortCode: 'BIK',
    },
  };

  const CATEGORY_LIST = Object.keys(VEHICLE_CATEGORIES);

  const DIRECTIONS = ['North', 'East', 'South', 'West'];

  /**
   * Required sample dataset (assigned realistic intersection approach directions
   * so all four traffic signals participate during the demonstration).
   */
  const SAMPLE_VEHICLES = [
    {
      id: 'V1',
      name: 'Normal Car',
      category: 'Normal Car',
      arrivalTime: 0,
      burstTime: 4,
      priority: 4,
      direction: 'North',
    },
    {
      id: 'V2',
      name: 'Ambulance',
      category: 'Ambulance',
      arrivalTime: 1,
      burstTime: 3,
      priority: 1,
      direction: 'East',
    },
    {
      id: 'V3',
      name: 'Bus',
      category: 'Bus',
      arrivalTime: 2,
      burstTime: 5,
      priority: 4,
      direction: 'South',
    },
    {
      id: 'V4',
      name: 'Fire Brigade',
      category: 'Fire Brigade',
      arrivalTime: 3,
      burstTime: 2,
      priority: 2,
      direction: 'West',
    },
    {
      id: 'V5',
      name: 'Police Vehicle',
      category: 'Police Vehicle',
      arrivalTime: 4,
      burstTime: 3,
      priority: 3,
      direction: 'East',
    },
  ];

  function getCategoryInfo(category) {
    return VEHICLE_CATEGORIES[category] || VEHICLE_CATEGORIES['Normal Car'];
  }

  function getPriorityForCategory(category) {
    return getCategoryInfo(category).priority;
  }

  function isEmergencyCategory(category) {
    return getCategoryInfo(category).isEmergency;
  }

  function isEmergencyPriority(priority) {
    return Number(priority) >= 1 && Number(priority) <= 3;
  }

  function getSampleVehicles() {
    return SAMPLE_VEHICLES.map((v, idx) => ({
      ...v,
      priority: getPriorityForCategory(v.category),
      orderIndex: idx,
    }));
  }

  function suggestNextVehicleId(vehicles) {
    let maxNum = 0;
    for (const v of vehicles) {
      const m = /^V(\d+)$/i.exec(String(v.id).trim());
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `V${maxNum + 1}`;
  }

  /**
   * Validates a vehicle registration payload.
   * Returns { valid: boolean, errors: Record<string, string>, sanitized?: object }
   */
  function validateVehicleInput(input, existingVehicles, editingId) {
    const errors = {};
    const id = String(input.id || '').trim().toUpperCase();
    const name = String(input.name || '').trim();
    const category = String(input.category || '').trim();
    const direction = String(input.direction || 'North').trim();

    if (!id) {
      errors.id = 'Vehicle ID is required.';
    } else if (!/^[A-Z0-9_-]{1,12}$/.test(id)) {
      errors.id = 'Use 1–12 letters, digits, hyphens, or underscores.';
    } else {
      const duplicate = existingVehicles.some(
        (v) => v.id.toUpperCase() === id && v.id.toUpperCase() !== String(editingId || '').toUpperCase()
      );
      if (duplicate) {
        errors.id = `Vehicle ID "${id}" already exists in the queue.`;
      }
    }

    if (!CATEGORY_LIST.includes(category)) {
      errors.category = 'Select a valid vehicle category.';
    }

    const finalName = name || category || 'Vehicle';
    if (finalName.length > 40) {
      errors.name = 'Vehicle name must be 40 characters or fewer.';
    }

    if (!DIRECTIONS.includes(direction)) {
      errors.direction = 'Select North, South, East, or West.';
    }

    const rawAT = String(input.arrivalTime ?? '').trim();
    const arrivalTime = Number(rawAT);
    if (rawAT === '' || !Number.isFinite(arrivalTime) || !Number.isInteger(arrivalTime) || arrivalTime < 0) {
      errors.arrivalTime = 'Arrival time must be a non-negative integer (0, 1, 2, ...).';
    } else if (arrivalTime > 999) {
      errors.arrivalTime = 'Arrival time must be 999 or less.';
    }

    const rawBT = String(input.burstTime ?? '').trim();
    const burstTime = Number(rawBT);
    if (rawBT === '' || !Number.isFinite(burstTime) || !Number.isInteger(burstTime) || burstTime < 1) {
      errors.burstTime = 'Burst time must be a positive integer (1 or greater).';
    } else if (burstTime > 100) {
      errors.burstTime = 'Burst time must be 100 or less.';
    }

    if (Object.keys(errors).length > 0) {
      return { valid: false, errors };
    }

    const priority = getPriorityForCategory(category);
    return {
      valid: true,
      errors: {},
      sanitized: {
        id,
        name: finalName,
        category,
        direction,
        arrivalTime,
        burstTime,
        priority,
      },
    };
  }

  return {
    VEHICLE_CATEGORIES,
    CATEGORY_LIST,
    DIRECTIONS,
    SAMPLE_VEHICLES,
    getCategoryInfo,
    getPriorityForCategory,
    isEmergencyCategory,
    isEmergencyPriority,
    getSampleVehicles,
    suggestNextVehicleId,
    validateVehicleInput,
  };
});

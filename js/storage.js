/**
 * Smart Traffic Management System — LocalStorage Persistence Layer
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'stms_priority_vehicles_v1';

  function loadVehicles() {
    try {
      const raw = root.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      return parsed
        .filter((v) => v && typeof v.id === 'string' && v.category)
        .map((v, idx) => ({
          id: String(v.id).toUpperCase(),
          name: String(v.name || v.category),
          category: String(v.category),
          direction: root.TrafficData.DIRECTIONS.includes(v.direction) ? v.direction : 'North',
          arrivalTime: Math.max(0, Math.floor(Number(v.arrivalTime) || 0)),
          burstTime: Math.max(1, Math.floor(Number(v.burstTime) || 1)),
          priority: root.TrafficData.getPriorityForCategory(v.category),
          orderIndex: typeof v.orderIndex === 'number' ? v.orderIndex : idx,
        }));
    } catch (_err) {
      return null;
    }
  }

  function saveVehicles(vehicles) {
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(vehicles));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function clearVehicles() {
    try {
      root.localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (_err) {
      return false;
    }
  }

  root.TrafficStorage = {
    STORAGE_KEY,
    loadVehicles,
    saveVehicles,
    clearVehicles,
  };
})(typeof window !== 'undefined' ? window : this);

/**
 * Smart Traffic Management System — Interactive 4-Way Intersection Simulation
 * Animates vehicles executing the exact Non-Preemptive Priority Scheduling timeline.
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
   * Direction geometry on a 600x600 intersection canvas.
   * Vehicles travel on the right-hand lane toward the center and exit straight through.
   *   North -> South: travels downward along x = 266
   *   South -> North: travels upward along x = 334
   *   East  -> West:  travels leftward along y = 266
   *   West  -> East:  travels rightward along y = 334
   */
  const LANE_CONFIG = {
    North: {
      start: { x: 266, y: 155 },
      exit: { x: 266, y: 635 },
      queueDir: { dx: 0, dy: -48 },
      angle: 180,
      signalPos: { x: 205, y: 170 },
      glowRect: { x: 238, y: 0, width: 62, height: 235 },
      label: 'NORTH',
    },
    South: {
      start: { x: 334, y: 445 },
      exit: { x: 334, y: -35 },
      queueDir: { dx: 0, dy: 48 },
      angle: 0,
      signalPos: { x: 395, y: 430 },
      glowRect: { x: 300, y: 365, width: 62, height: 235 },
      label: 'SOUTH',
    },
    East: {
      start: { x: 445, y: 266 },
      exit: { x: -35, y: 266 },
      queueDir: { dx: 48, dy: 0 },
      angle: 270,
      signalPos: { x: 430, y: 205 },
      glowRect: { x: 365, y: 238, width: 235, height: 62 },
      label: 'EAST',
    },
    West: {
      start: { x: 155, y: 334 },
      exit: { x: 635, y: 334 },
      queueDir: { dx: -48, dy: 0 },
      angle: 90,
      signalPos: { x: 170, y: 395 },
      glowRect: { x: 0, y: 300, width: 235, height: 62 },
      label: 'WEST',
    },
  };

  function drawVehicleGlyph(parent, vehicle, x, y, angle, isActive) {
    const info = root.TrafficData.getCategoryInfo(vehicle.category);
    const g = el('g', {
      transform: `translate(${x}, ${y}) rotate(${angle})`,
      class: 'sim-vehicle',
    }, parent);

    // Shadow
    el('rect', { x: -13, y: -22, width: 28, height: 44, rx: 7, fill: 'rgba(0,0,0,0.45)' }, g);

    // Vehicle silhouette dimensions (facing UP at angle 0)
    let w = 22;
    let h = 38;
    let rx = 6;
    if (vehicle.category === 'Bus') {
      w = 24;
      h = 46;
      rx = 5;
    } else if (vehicle.category === 'Bike') {
      w = 12;
      h = 28;
      rx = 5;
    } else if (vehicle.category === 'Fire Brigade') {
      w = 24;
      h = 44;
      rx = 4;
    } else if (vehicle.category === 'Ambulance') {
      w = 23;
      h = 40;
      rx = 5;
    }

    // Active highlight halo
    if (isActive) {
      el('rect', {
        x: -w / 2 - 4,
        y: -h / 2 - 4,
        width: w + 8,
        height: h + 8,
        rx: rx + 3,
        fill: 'none',
        stroke: vehicle.isEmergency ? '#ef4444' : '#10b981',
        'stroke-width': 2.2,
        opacity: 0.85,
      }, g);
    }

    // Body
    let bodyFill = info.color;
    if (vehicle.category === 'Ambulance') bodyFill = '#f8fafc';
    if (vehicle.category === 'Police Vehicle') bodyFill = '#1e293b';

    el('rect', {
      x: -w / 2,
      y: -h / 2,
      width: w,
      height: h,
      rx,
      fill: bodyFill,
      stroke: vehicle.isEmergency ? '#fee2e2' : '#0b1220',
      'stroke-width': vehicle.isEmergency ? 1.5 : 1.2,
    }, g);

    // Windshield (top edge = forward)
    if (vehicle.category !== 'Bike') {
      el('rect', {
        x: -w / 2 + 3,
        y: -h / 2 + 5,
        width: w - 6,
        height: 8,
        rx: 2,
        fill: '#0f172a',
        opacity: 0.82,
      }, g);
    }

    // Category-specific markings
    if (vehicle.category === 'Ambulance') {
      // Red stripe + cross
      el('rect', { x: -w / 2, y: 1, width: w, height: 15, fill: '#dc2626', opacity: 0.18 }, g);
      el('rect', { x: -2, y: 2, width: 4, height: 11, fill: '#ef4444', rx: 0.8 }, g);
      el('rect', { x: -5.5, y: 5.5, width: 11, height: 4, fill: '#ef4444', rx: 0.8 }, g);
      // Flashing lightbar
      el('rect', { x: -7, y: -h / 2 + 15, width: 6, height: 3.5, fill: '#ef4444', rx: 1, class: 'siren-a' }, g);
      el('rect', { x: 1, y: -h / 2 + 15, width: 6, height: 3.5, fill: '#3b82f6', rx: 1, class: 'siren-b' }, g);
    } else if (vehicle.category === 'Fire Brigade') {
      // Ladder rails + flashing amber/red lights
      el('rect', { x: -5, y: -2, width: 10, height: 20, fill: 'none', stroke: '#fde68a', 'stroke-width': 1.5 }, g);
      el('line', { x1: -5, y1: 4, x2: 5, y2: 4, stroke: '#fde68a', 'stroke-width': 1.2 }, g);
      el('line', { x1: -5, y1: 10, x2: 5, y2: 10, stroke: '#fde68a', 'stroke-width': 1.2 }, g);
      el('rect', { x: -7, y: -h / 2 + 14, width: 6, height: 3.5, fill: '#fef08a', rx: 1, class: 'siren-a' }, g);
      el('rect', { x: 1, y: -h / 2 + 14, width: 6, height: 3.5, fill: '#ef4444', rx: 1, class: 'siren-b' }, g);
    } else if (vehicle.category === 'Police Vehicle') {
      // White hood stripe + red/blue lightbar
      el('rect', { x: -w / 2 + 1, y: -3, width: w - 2, height: 9, fill: '#e2e8f0', opacity: 0.9 }, g);
      el('rect', { x: -7, y: -1, width: 6.5, height: 4, fill: '#ef4444', rx: 1, class: 'siren-a' }, g);
      el('rect', { x: 0.5, y: -1, width: 6.5, height: 4, fill: '#38bdf8', rx: 1, class: 'siren-b' }, g);
    } else if (vehicle.category === 'Bike') {
      // Rider helmet
      el('circle', { cx: 0, cy: 0, r: 4.5, fill: '#e2e8f0' }, g);
    }

    // Headlights
    if (vehicle.category !== 'Bike') {
      el('circle', { cx: -w / 2 + 4, cy: -h / 2 + 1.5, r: 1.8, fill: '#fef9c3' }, g);
      el('circle', { cx: w / 2 - 4, cy: -h / 2 + 1.5, r: 1.8, fill: '#fef9c3' }, g);
    }

    // Floating readable ID tag (always upright)
    const tagG = el('g', { transform: `translate(${x}, ${y}) rotate(0)` }, parent);
    el('rect', {
      x: -16,
      y: -9,
      width: 32,
      height: 15,
      rx: 4,
      fill: vehicle.isEmergency ? '#7f1d1d' : '#0f172a',
      stroke: vehicle.isEmergency ? '#f87171' : '#38bdf8',
      'stroke-width': 1,
      opacity: 0.94,
    }, tagG);
    const txt = el('text', {
      x: 0,
      y: 2.2,
      'text-anchor': 'middle',
      'font-size': 9.5,
      'font-weight': 700,
      'font-family': 'Cascadia Code, Consolas, monospace',
      fill: '#ffffff',
    }, tagG);
    txt.textContent = vehicle.id;
  }

  class TrafficSimulation {
    constructor(svgElement, onStateChange) {
      this.svg = svgElement;
      this.onStateChange = onStateChange || (() => {});
      this.schedule = null;
      this.rafId = null;
      this.lastFrameTs = 0;

      this.isPlaying = false;
      this.speed = 1; // 1 time unit = 0.85 seconds at 1x speed
      this.currentTime = 0;
      this.totalSpan = 0;
      this.yellowLead = 0.35; // brief yellow changeover visually before green

      this.signals = { North: 'red', South: 'red', East: 'red', West: 'red' };
      this.activeBlockIndex = -1;
      this.activeDirection = null;
      this.activeVehicle = null;
      this.completedIds = new Set();
      this.loggedKeys = new Set();
      this.logs = [];
      this.signalNodes = {};
      this.glowNodes = {};
      this.vehiclesLayer = null;
      this.badgeNodes = {};

      this.buildScene();
    }

    buildScene() {
      const svg = this.svg;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', '0 0 600 600');

      // Background dark urban terrain
      el('rect', { x: 0, y: 0, width: 600, height: 600, fill: '#0b1424' }, svg);

      // Subtle quadrant blocks (city corners)
      const corners = [
        [14, 14, 206, 206],
        [380, 14, 206, 206],
        [14, 380, 206, 206],
        [380, 380, 206, 206],
      ];
      corners.forEach(([x, y, w, h]) => {
        el('rect', { x, y, width: w, height: h, rx: 14, fill: '#0f1d33', stroke: '#1e3252', 'stroke-width': 1.5 }, svg);
        // Subtle architectural grid lines
        el('rect', { x: x + 22, y: y + 22, width: w - 44, height: h - 44, rx: 8, fill: '#0c182b', stroke: '#182b47', 'stroke-width': 1 }, svg);
      });

      // Roads (Vertical & Horizontal)
      el('rect', { x: 235, y: 0, width: 130, height: 600, fill: '#1e293b' }, svg);
      el('rect', { x: 0, y: 235, width: 600, height: 130, fill: '#1e293b' }, svg);

      // Center intersection box
      el('rect', { x: 235, y: 235, width: 130, height: 130, fill: '#243247' }, svg);

      // Curb edges
      const curbs = [
        [233, 0, 2, 235], [365, 0, 2, 235],
        [233, 365, 2, 235], [365, 365, 2, 235],
        [0, 233, 235, 2], [0, 365, 235, 2],
        [365, 233, 235, 2], [365, 365, 235, 2],
      ];
      curbs.forEach(([x, y, w, h]) => {
        el('rect', { x, y, width: w, height: h, fill: '#475569' }, svg);
      });

      // Active lane highlight layers (behind dashes & vehicles)
      const glowLayer = el('g', { id: 'glow-layer' }, svg);
      this.glowNodes = {};
      for (const dir of root.TrafficData.DIRECTIONS) {
        const gRect = LANE_CONFIG[dir].glowRect;
        this.glowNodes[dir] = el('rect', {
          x: gRect.x,
          y: gRect.y,
          width: gRect.width,
          height: gRect.height,
          fill: 'rgba(16, 185, 129, 0.14)',
          opacity: 0,
        }, glowLayer);
      }

      // Dashed yellow centerlines
      const dashStyle = { stroke: '#eab308', 'stroke-width': 2.5, 'stroke-dasharray': '12 10', opacity: 0.78 };
      el('line', { x1: 300, y1: 0, x2: 300, y2: 222, ...dashStyle }, svg);
      el('line', { x1: 300, y1: 378, x2: 300, y2: 600, ...dashStyle }, svg);
      el('line', { x1: 0, y1: 300, x2: 222, y2: 300, ...dashStyle }, svg);
      el('line', { x1: 378, y1: 300, x2: 600, y2: 300, ...dashStyle }, svg);

      // Crosswalks & stop lines
      for (let i = 0; i < 6; i++) {
        el('rect', { x: 242 + i * 20, y: 220, width: 12, height: 14, fill: '#cbd5e1', opacity: 0.45 }, svg);
        el('rect', { x: 242 + i * 20, y: 366, width: 12, height: 14, fill: '#cbd5e1', opacity: 0.45 }, svg);
        el('rect', { x: 220, y: 242 + i * 20, width: 14, height: 12, fill: '#cbd5e1', opacity: 0.45 }, svg);
        el('rect', { x: 366, y: 242 + i * 20, width: 14, height: 12, fill: '#cbd5e1', opacity: 0.45 }, svg);
      }

      // Solid white stop lines (inbound lanes)
      el('rect', { x: 238, y: 213, width: 60, height: 4, fill: '#f8fafc', opacity: 0.85 }, svg); // North
      el('rect', { x: 302, y: 383, width: 60, height: 4, fill: '#f8fafc', opacity: 0.85 }, svg); // South
      el('rect', { x: 383, y: 238, width: 4, height: 60, fill: '#f8fafc', opacity: 0.85 }, svg); // East
      el('rect', { x: 213, y: 302, width: 4, height: 60, fill: '#f8fafc', opacity: 0.85 }, svg); // West

      // Directional arrows painted in center box
      el('circle', { cx: 300, cy: 300, r: 22, fill: 'none', stroke: '#475569', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, svg);
      const centerText = el('text', {
        x: 300,
        y: 304,
        'text-anchor': 'middle',
        'font-size': 9.5,
        'font-weight': 700,
        'font-family': 'Cascadia Code, Consolas, monospace',
        fill: '#94a3b8',
      }, svg);
      centerText.textContent = 'ZONE';

      // Corner directional labels + queue count pills
      const labels = [
        { dir: 'North', x: 118, y: 52, text: 'NORTH INBOUND' },
        { dir: 'East', x: 484, y: 52, text: 'EAST INBOUND' },
        { dir: 'West', x: 118, y: 552, text: 'WEST INBOUND' },
        { dir: 'South', x: 484, y: 552, text: 'SOUTH INBOUND' },
      ];
      this.badgeNodes = {};
      labels.forEach((lbl) => {
        const t = el('text', {
          x: lbl.x,
          y: lbl.y,
          'text-anchor': 'middle',
          'font-size': 11,
          'font-weight': 700,
          'letter-spacing': '0.08em',
          fill: '#94a3b8',
        }, svg);
        t.textContent = lbl.text;

        const qCount = el('text', {
          x: lbl.x,
          y: lbl.y + 18,
          'text-anchor': 'middle',
          'font-size': 11,
          'font-family': 'Cascadia Code, Consolas, monospace',
          fill: '#60a5fa',
        }, svg);
        qCount.textContent = 'Waiting: 0';
        this.badgeNodes[lbl.dir] = qCount;
      });

      // Dynamic Vehicles Layer
      this.vehiclesLayer = el('g', { id: 'vehicles-layer' }, svg);

      // 4 Traffic Light Housings (always above vehicles)
      this.signalNodes = {};
      for (const dir of root.TrafficData.DIRECTIONS) {
        const pos = LANE_CONFIG[dir].signalPos;
        const g = el('g', { transform: `translate(${pos.x}, ${pos.y})` }, svg);
        el('rect', {
          x: -14,
          y: -34,
          width: 28,
          height: 68,
          rx: 7,
          fill: '#0a0f1c',
          stroke: '#334155',
          'stroke-width': 2,
        }, g);
        const red = el('circle', { cx: 0, cy: -20, r: 7.5, fill: '#ef4444', class: 'signal-bulb on-red' }, g);
        const yellow = el('circle', { cx: 0, cy: 0, r: 7.5, fill: '#f59e0b', class: 'signal-bulb off' }, g);
        const green = el('circle', { cx: 0, cy: 20, r: 7.5, fill: '#10b981', class: 'signal-bulb off' }, g);
        const cap = el('text', {
          x: 0,
          y: 47,
          'text-anchor': 'middle',
          'font-size': 9.5,
          'font-weight': 700,
          'font-family': 'Cascadia Code, Consolas, monospace',
          fill: '#cbd5e1',
        }, g);
        cap.textContent = dir[0];
        this.signalNodes[dir] = { red, yellow, green };
      }
    }

    setSchedule(schedule) {
      this.pause();
      this.schedule = schedule;
      this.totalSpan = schedule && schedule.timeline.length
        ? schedule.timeline[schedule.timeline.length - 1].endTime
        : 0;
      this.reset();
    }

    reset() {
      this.pause();
      this.currentTime = 0;
      this.activeBlockIndex = -1;
      this.activeDirection = null;
      this.activeVehicle = null;
      this.completedIds.clear();
      this.loggedKeys.clear();
      this.logs = [];
      if (this.schedule && this.schedule.results.length > 0) {
        this.pushLog('info', `Simulation ready. ${this.schedule.results.length} vehicles queued for Priority Scheduling.`);
      } else {
        this.pushLog('idle', 'No vehicles in queue. Register vehicles to start simulation.');
      }
      this.evaluateAtTime(0);
    }

    setSpeed(mult) {
      this.speed = Math.max(0.25, Math.min(8, Number(mult) || 1));
    }

    play() {
      if (!this.schedule || !this.schedule.timeline.length) return;
      if (this.currentTime >= this.totalSpan) {
        this.reset();
      }
      if (this.isPlaying) return;
      this.isPlaying = true;
      this.lastFrameTs = performance.now();
      this.emit();
      const tick = (now) => {
        if (!this.isPlaying) return;
        const dtSec = Math.min(0.1, (now - this.lastFrameTs) / 1000);
        this.lastFrameTs = now;
        // 1 simulation time unit = 0.9s at 1x speed
        const deltaUnits = (dtSec / 0.9) * this.speed;
        this.currentTime = Math.min(this.totalSpan, this.currentTime + deltaUnits);
        this.evaluateAtTime(this.currentTime);
        if (this.currentTime >= this.totalSpan) {
          this.isPlaying = false;
          this.pushLog('green', `All ${this.schedule.results.length} vehicles cleared the intersection at t = ${this.totalSpan}.`);
          this.emit();
          return;
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    pause() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.isPlaying) {
        this.isPlaying = false;
        this.emit();
      }
    }

    togglePlay() {
      if (this.isPlaying) this.pause();
      else this.play();
    }

    /**
     * Step cleanly to the completion of the current/next timeline block.
     */
    step() {
      if (!this.schedule || !this.schedule.timeline.length) return;
      this.pause();
      if (this.currentTime >= this.totalSpan) {
        this.reset();
        return;
      }
      const nextBlock = this.schedule.timeline.find((b) => b.endTime > this.currentTime + 0.001);
      if (!nextBlock) return;

      // Advance to the start + midpoint of next vehicle if currently before it, else to its end
      if (this.currentTime < nextBlock.startTime) {
        this.currentTime = nextBlock.startTime;
      } else {
        this.currentTime = nextBlock.endTime;
      }
      this.evaluateAtTime(this.currentTime);
      if (this.currentTime >= this.totalSpan) {
        this.pushLog('green', `Simulation complete at t = ${this.totalSpan}. All vehicles passed.`);
        this.emit();
      }
    }

    pushLog(level, message) {
      const timeStr = `t=${this.currentTime.toFixed(1)}`;
      this.logs.unshift({ level, timeStr, message });
      if (this.logs.length > 40) this.logs.pop();
    }

    evaluateAtTime(t) {
      if (!this.schedule || !this.schedule.timeline.length) {
        this.signals = { North: 'red', South: 'red', East: 'red', West: 'red' };
        this.activeDirection = null;
        this.activeVehicle = null;
        this.renderScene(t);
        this.emit();
        return;
      }

      const timeline = this.schedule.timeline;
      this.completedIds.clear();

      let activeIdx = -1;
      for (let i = 0; i < timeline.length; i++) {
        const blk = timeline[i];
        if (t >= blk.endTime && blk.type === 'vehicle') {
          this.completedIds.add(blk.id);
        }
        if (t >= blk.startTime && t < blk.endTime) {
          activeIdx = i;
        }
      }

      // Reset signals to all red
      const newSignals = { North: 'red', South: 'red', East: 'red', West: 'red' };
      let activeDir = null;
      let activeVehicle = null;

      if (activeIdx >= 0) {
        const blk = timeline[activeIdx];
        if (blk.type === 'vehicle') {
          activeDir = blk.direction;
          activeVehicle = blk;
          const elapsed = t - blk.startTime;
          const isYellowPhase = elapsed < Math.min(this.yellowLead, blk.duration * 0.18);
          newSignals[activeDir] = isYellowPhase ? 'yellow' : 'green';

          const key = `start-${blk.id}`;
          if (!this.loggedKeys.has(key)) {
            this.loggedKeys.add(key);
            if (blk.isEmergency) {
              this.pushLog(
                'emergency',
                `EMERGENCY PRIORITY: ${blk.id} (${blk.name}, P${blk.priority}) granted GREEN on ${blk.direction} signal.`
              );
            } else {
              this.pushLog(
                'green',
                `${blk.id} (${blk.name}, P${blk.priority}) crossing via ${blk.direction} signal (${blk.startTime}→${blk.endTime}).`
              );
            }
          }
        } else {
          const key = `idle-${blk.startTime}`;
          if (!this.loggedKeys.has(key)) {
            this.loggedKeys.add(key);
            this.pushLog('idle', `All signals RED (IDLE) until next vehicle arrives at t = ${blk.endTime}.`);
          }
        }
      }

      // Log completions
      for (const id of this.completedIds) {
        const key = `done-${id}`;
        if (!this.loggedKeys.has(key)) {
          this.loggedKeys.add(key);
          const v = this.schedule.results.find((r) => r.id === id);
          if (v) {
            this.pushLog('info', `${v.id} cleared intersection at t = ${v.completionTime} (WT=${v.waitingTime}, TAT=${v.turnaroundTime}).`);
          }
        }
      }

      this.activeBlockIndex = activeIdx;
      this.activeDirection = activeDir;
      this.activeVehicle = activeVehicle;
      this.signals = newSignals;

      this.renderScene(t);
      this.emit();
    }

    renderScene(t) {
      // Update traffic signal lights & lane glow
      for (const dir of root.TrafficData.DIRECTIONS) {
        const state = this.signals[dir];
        const bulbs = this.signalNodes[dir];
        bulbs.red.setAttribute('class', `signal-bulb ${state === 'red' ? 'on-red' : 'off'}`);
        bulbs.yellow.setAttribute('class', `signal-bulb ${state === 'yellow' ? 'on-yellow' : 'off'}`);
        bulbs.green.setAttribute('class', `signal-bulb ${state === 'green' ? 'on-green' : 'off'}`);

        const glow = this.glowNodes[dir];
        if (state === 'green' || state === 'yellow') {
          glow.setAttribute('opacity', '1');
          const isEmerg = this.activeVehicle && this.activeVehicle.isEmergency && this.activeDirection === dir;
          glow.setAttribute(
            'fill',
            isEmerg ? 'rgba(239, 68, 68, 0.2)' : state === 'yellow' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(16, 185, 129, 0.15)'
          );
        } else {
          glow.setAttribute('opacity', '0');
        }
      }

      // Render vehicles
      while (this.vehiclesLayer.firstChild) {
        this.vehiclesLayer.removeChild(this.vehiclesLayer.firstChild);
      }

      if (!this.schedule || !this.schedule.results.length) {
        for (const dir of root.TrafficData.DIRECTIONS) {
          this.badgeNodes[dir].textContent = 'Waiting: 0';
        }
        return;
      }

      // Group waiting vehicles by direction (arrived <= t OR preview all queued at t === 0)
      const waitingByDir = { North: [], South: [], East: [], West: [] };
      const allPending = this.schedule.results.filter(
        (v) => !this.completedIds.has(v.id) && (!this.activeVehicle || v.id !== this.activeVehicle.id)
      );

      // Show vehicles that have arrived at current time `t` (plus upcoming ghost/queued if t === 0 so scene isn't empty)
      for (const v of allPending) {
        if (v.arrivalTime <= t + 0.001) {
          waitingByDir[v.direction].push(v);
        }
      }

      for (const dir of root.TrafficData.DIRECTIONS) {
        // Order lane queue by priority order (execution order)
        waitingByDir[dir].sort((a, b) => a.executionOrder - b.executionOrder);
        this.badgeNodes[dir].textContent = `Waiting: ${waitingByDir[dir].length}`;

        const cfg = LANE_CONFIG[dir];
        waitingByDir[dir].slice(0, 4).forEach((v, idx) => {
          const vx = cfg.start.x + cfg.queueDir.dx * idx;
          const vy = cfg.start.y + cfg.queueDir.dy * idx;
          drawVehicleGlyph(this.vehiclesLayer, v, vx, vy, cfg.angle, false);
        });
      }

      // Draw currently crossing vehicle interpolating smoothly across intersection
      if (this.activeVehicle) {
        const blk = this.activeVehicle;
        const cfg = LANE_CONFIG[blk.direction];
        const rawProgress = (t - blk.startTime) / blk.duration;
        // Wait at stop line briefly during yellow changeover
        const yellowFrac = Math.min(0.18, this.yellowLead / blk.duration);
        const moveProgress = rawProgress <= yellowFrac
          ? 0
          : Math.min(1, (rawProgress - yellowFrac) / (1 - yellowFrac));
        // Smooth ease-in-out movement
        const eased = moveProgress < 0.5
          ? 2 * moveProgress * moveProgress
          : 1 - Math.pow(-2 * moveProgress + 2, 2) / 2;

        const vx = cfg.start.x + (cfg.exit.x - cfg.start.x) * eased;
        const vy = cfg.start.y + (cfg.exit.y - cfg.start.y) * eased;
        drawVehicleGlyph(this.vehiclesLayer, blk, vx, vy, cfg.angle, true);
      }
    }

    getState() {
      const results = this.schedule ? this.schedule.results : [];
      const nextVehicle = results.find(
        (v) => !this.completedIds.has(v.id) && (!this.activeVehicle || v.id !== this.activeVehicle.id)
      ) || null;

      return {
        isPlaying: this.isPlaying,
        currentTime: this.currentTime,
        totalSpan: this.totalSpan,
        speed: this.speed,
        signals: { ...this.signals },
        activeDirection: this.activeDirection,
        activeSignalState: this.activeDirection ? this.signals[this.activeDirection] : 'red',
        activeVehicle: this.activeVehicle,
        nextVehicle,
        completedCount: this.completedIds.size,
        totalCount: results.length,
        isComplete: this.totalSpan > 0 && this.currentTime >= this.totalSpan,
        logs: this.logs,
      };
    }

    emit() {
      this.onStateChange(this.getState());
    }
  }

  root.TrafficSimulation = TrafficSimulation;
})(typeof window !== 'undefined' ? window : this);

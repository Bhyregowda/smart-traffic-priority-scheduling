# Smart Traffic Management System Using Priority Scheduling Algorithm

An interactive, final-year academic web application demonstrating **Non-Preemptive Priority Scheduling** (with FCFS tie-breaking) from Operating Systems, applied to a four-way urban traffic intersection.

Emergency vehicles (**Ambulance**, **Fire Brigade**, **Police Vehicle**) automatically receive higher priority than normal traffic (**Normal Car**, **Bus**, **Bike**), minimizing emergency response waiting time while preventing intersection conflicts.

---

## Features

1. **Dashboard** — Live KPI cards for Total Vehicles, Emergency Vehicles, Normal Vehicles, Completed Vehicles, Average Waiting Time, and Current Active Traffic Signal, plus scheduled execution chain and a mini FCFS vs Priority comparison chart.
2. **Add Vehicle** — Register, edit, and delete vehicles with full validation, duplicate ID protection, automatic P1–P4 priority assignment, approach direction selection, and `localStorage` persistence.
3. **Traffic Simulation** — Interactive 4-way (`North`, `South`, `East`, `West`) intersection with animated top-down vehicles, flashing emergency sirens, Red/Yellow/Green signal heads, emergency priority banner, Play/Pause/Step/Reset controls, speed selector (`0.5×`–`4×`), and real-time signal controller log.
4. **Priority Scheduling** — Full mathematically computed results table, final sequence chain, formula strip, CSV export, and a step-by-step decision trace explaining every scheduling choice and tie-breaker.
5. **Gantt Chart** — Proportional execution timeline color-coded by vehicle category (Emergency vs Normal vs Idle), exact start/completion tick marks, clickable block inspector, and side-by-side FCFS comparison Gantt toggle.
6. **Performance Analysis** — Quantitative FCFS vs Priority comparison table, pure SVG grouped bar charts (Overall/Emergency/Normal metrics & per-vehicle waiting times), P1–P4 breakdown table, and dynamically generated insights covering emergency gains and OS starvation/aging trade-offs.
7. **About Project** — OS-to-traffic concept mapping, algorithm pseudocode, complexity analysis, priority rules table, and expandable Viva FAQ accordion.

---

## Project Structure

```text
os projec/
├── index.html                  # Main SPA shell containing all 7 navigation views
├── css/
│   ├── variables.css           # Dark navy/blue design tokens & base typography
│   ├── layout.css              # Sidebar, topbar, grids & responsive breakpoints
│   ├── components.css          # Cards, KPIs, forms, tables, badges, alerts & modals
│   └── simulation.css          # 4-way intersection lights, Gantt chart & SVG styles
├── js/
│   ├── data.js                 # Vehicle categories, P1–P4 mapping, sample data & validation
│   ├── storage.js              # LocalStorage persistence wrapper
│   ├── scheduler.js            # Non-Preemptive Priority Scheduling & FCFS engine
│   ├── simulation.js           # 4-direction animated SVG intersection controller
│   ├── gantt.js                # Dynamic proportional Gantt chart & block inspector
│   ├── charts.js               # Pure SVG comparison bar charts (offline-ready)
│   ├── ui.js                   # DOM renderers for all 7 views & notifications
│   └── app.js                  # State coordinator, router, CRUD, CSV export & events
├── tests/
│   └── scheduler.test.js       # Node.js verification suite for algorithm correctness
├── docs/
│   └── ALGORITHM.md            # Detailed algorithm explanation, hand trace & complexity
├── screenshots/                # Application screenshots
└── README.md                   # Project documentation
```

---

## Setup & Running Instructions

No backend installation, database setup, or external CDN dependencies are required — the project runs purely in any modern web browser using HTML5, CSS3, and modular JavaScript. (Optional Python Flask/SQLite was omitted because the entire scheduling engine, persistence via `localStorage`, and SVG visualization operate directly client-side for zero-config classroom demos.)

### Option 1: Open Directly
1. Navigate to the project folder.
2. Double-click `index.html` (or open it in Chrome, Edge, or Firefox).

### Option 2: Run with a Local HTTP Server (Optional)
If using Node.js:
```bash
npx --yes serve .
```
Or with VS Code Live Server extension, right-click `index.html` → **Open with Live Server**.

### Running Algorithm Unit Tests
```bash
node tests/scheduler.test.js
```

---

## Priority Assignment Rules

| Priority | Vehicle Category | Classification |
|----------|------------------|----------------|
| **1** | Ambulance | Emergency (Highest Priority) |
| **2** | Fire Brigade | Emergency |
| **3** | Police Vehicle | Emergency |
| **4** | Normal Car, Bus, Bike | Normal Traffic (Lowest Priority) |

> **Lower priority number = higher priority.** When two arrived vehicles share the same priority, **FCFS** (earlier arrival time, then registration order) breaks the tie.

---

## Core Scheduling Formulas

- **Waiting Time (WT)** = `Start Time − Arrival Time`
- **Turnaround Time (TAT)** = `Completion Time − Arrival Time`
- **Average Waiting Time** = `Total Waiting Time / Total Number of Vehicles`
- **Average Turnaround Time** = `Total Turnaround Time / Total Number of Vehicles`

---

## Sample Input & Output

### Sample Input (`V1`–`V5`)
| Vehicle ID | Vehicle Type | Arrival Time | Burst Time | Priority | Direction |
|------------|--------------|--------------|------------|----------|-----------|
| V1 | Normal Car | 0 | 4 | 4 | North |
| V2 | Ambulance | 1 | 3 | 1 | East |
| V3 | Bus | 2 | 5 | 4 | South |
| V4 | Fire Brigade | 3 | 2 | 2 | West |
| V5 | Police Vehicle | 4 | 3 | 3 | East |

### Computed Priority Scheduling Output
| Order | Vehicle ID | Vehicle Type | Priority | AT | BT | Start | Completion | WT | TAT |
|-------|------------|--------------|----------|----|----|-------|------------|----|-----|
| 1 | V1 | Normal Car | 4 | 0 | 4 | 0 | 4 | 0 | 4 |
| 2 | V2 | Ambulance | 1 | 1 | 3 | 4 | 7 | 3 | 6 |
| 3 | V4 | Fire Brigade | 2 | 3 | 2 | 7 | 9 | 4 | 6 |
| 4 | V5 | Police Vehicle | 3 | 4 | 3 | 9 | 12 | 5 | 8 |
| 5 | V3 | Bus | 4 | 2 | 5 | 12 | 17 | 10 | 15 |

- **Execution Order:** `V1 → V2 → V4 → V5 → V3`
- **Average Waiting Time (Priority):** `4.40` (vs `5.40` under FCFS — **18.5% reduction**)
- **Average Turnaround Time (Priority):** `7.80` (vs `8.80` under FCFS — **11.4% reduction**)
- **Emergency Vehicles Avg WT:** `4.00` (vs `7.33` under FCFS — **45.4% faster response**)

For the complete step-by-step hand trace, pseudocode, and complexity analysis, see [`docs/ALGORITHM.md`](docs/ALGORITHM.md).

---

## Application Screenshots

Screenshots captured from the running application are stored in [`screenshots/`](screenshots/):
- `screenshots/dashboard.png` — Main Dashboard with KPIs, execution chain, and summary chart
- `screenshots/simulation.png` — Live 4-way intersection simulation with emergency vehicle priority
- `screenshots/gantt.png` — Priority Scheduling & FCFS comparison Gantt charts
- `screenshots/analysis.png` — FCFS vs Priority Performance Analysis charts & tables

---

## Educational Demo Video (MP4)

A narrated 1280×720 `.mp4` demonstration video titled **"Emergency Task Scheduling Using Binary Heap and Heap Sort"** (4m 50s) is included inside [`video-project/`](video-project/):
- **Video File:** `video-project/Emergency-Task-Scheduling-Binary-Heap-and-Heap-Sort.mp4`
- **Standalone Player:** `video-project/index.html` (with chapter jump buttons for all 9 sections)
- **Embedded in App:** Also playable right from the **About Project** page in `index.html`.

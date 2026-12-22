# Algorithm Explanation — Non-Preemptive Priority Scheduling

## 1. Problem Statement
At a four-way urban traffic intersection (North, South, East, West), multiple vehicles arrive asynchronously and compete for a single shared resource: the intersection center zone (green signal). Under naive First Come First Served (FCFS) scheduling, an ambulance or fire brigade arriving behind slow-moving buses or cars suffers unnecessary delay.

By modeling the intersection as an **Operating System CPU Scheduler**, each vehicle acts as a **process**, crossing time acts as **burst time**, and urgency acts as **priority**.

## 2. Priority Assignment Rules
Lower numerical value = higher priority:

| Priority | Vehicle Category | Class |
|----------|------------------|-------|
| **1** | Ambulance | Emergency (Critical) |
| **2** | Fire Brigade | Emergency (High) |
| **3** | Police Vehicle | Emergency |
| **4** | Normal Car, Bus, Bike | Normal Traffic |

## 3. Algorithm Steps (Non-Preemptive Priority Scheduling)
1. Accept vehicle details (`ID`, `Type/Category`, `Direction`, `Arrival Time`, `Burst Time`) and auto-assign `Priority`.
2. Store all vehicles in the arrival queue.
3. Initialize `currentTime = 0`.
4. While unscheduled vehicles remain:
   - Build `readyQueue` containing all unscheduled vehicles with `Arrival Time <= currentTime`.
   - If `readyQueue` is empty, emit an `IDLE` block until the earliest remaining `Arrival Time` and advance `currentTime`.
   - Select the vehicle in `readyQueue` with the **lowest priority number**.
   - If two or more vehicles share the same priority, break the tie using **FCFS** (smallest `Arrival Time`, then registration order).
   - Set:
     - `Start Time = currentTime`
     - `Completion Time = Start Time + Burst Time`
     - `Waiting Time = Start Time - Arrival Time`
     - `Turnaround Time = Completion Time - Arrival Time`
   - Advance `currentTime = Completion Time` and mark the vehicle completed.
5. Compute averages:
   - `Average Waiting Time = Total Waiting Time / Total Number of Vehicles`
   - `Average Turnaround Time = Total Turnaround Time / Total Number of Vehicles`

## 4. Hand Trace on Sample Dataset

### Input
| Vehicle ID | Vehicle Type | Arrival Time (AT) | Burst Time (BT) | Priority | Direction |
|------------|--------------|-------------------|-----------------|----------|-----------|
| V1 | Normal Car | 0 | 4 | 4 | North |
| V2 | Ambulance | 1 | 3 | 1 | East |
| V3 | Bus | 2 | 5 | 4 | South |
| V4 | Fire Brigade | 3 | 2 | 2 | West |
| V5 | Police Vehicle | 4 | 3 | 3 | East |

### Decision Steps
- **`t = 0`**: Ready = `{V1(P4)}`. Only V1 has arrived → run **V1** from `0 → 4`. (`WT = 0`, `TAT = 4`)
- **`t = 4`**: Ready = `{V2(P1), V3(P4), V4(P2), V5(P3)}`. Highest priority is V2 (P1) → run **V2** from `4 → 7`. (`WT = 3`, `TAT = 6`)
- **`t = 7`**: Ready = `{V3(P4), V4(P2), V5(P3)}`. Highest priority is V4 (P2) → run **V4** from `7 → 9`. (`WT = 4`, `TAT = 6`)
- **`t = 9`**: Ready = `{V3(P4), V5(P3)}`. Highest priority is V5 (P3) → run **V5** from `9 → 12`. (`WT = 5`, `TAT = 8`)
- **`t = 12`**: Ready = `{V3(P4)}`. Only V3 remains → run **V3** from `12 → 17`. (`WT = 10`, `TAT = 15`)

### Gantt Chart (Priority Scheduling)
```
|  V1 (P4)  | V2 (P1) | V4 (P2) | V5 (P3) |   V3 (P4)   |
0           4         7         9         12            17
```

### Gantt Chart (FCFS Baseline)
```
|  V1 (P4)  | V2 (P1) |   V3 (P4)   | V4 (P2) | V5 (P3) |
0           4         7             12        14        17
```

### Comparative Summary
| Metric | FCFS | Priority Scheduling | Improvement |
|--------|------|---------------------|-------------|
| Execution Order | `V1 → V2 → V3 → V4 → V5` | `V1 → V2 → V4 → V5 → V3` | Emergency vehicles jump ahead of Bus `V3` |
| Average Waiting Time | `5.40` | `4.40` | **-18.5%** |
| Average Turnaround Time | `8.80` | `7.80` | **-11.4%** |
| Emergency Avg WT (V2, V4, V5) | `7.33` | `4.00` | **-45.4%** |
| Normal Avg WT (V1, V3) | `5.00` | `5.00` | Neutral (same sum) |

## 5. Complexity Analysis
- **Time Complexity:** `O(n²)` with linear ready-queue scan (chosen for clarity and step-by-step audit tracing). Using a binary min-heap reduces this to `O(n log n)`.
- **Space Complexity:** `O(n)` for storing vehicle records, timeline blocks, and decision trace entries.

## 6. Starvation & Aging
Under Non-Preemptive Priority Scheduling, a continuous stream of P1–P3 emergency arrivals could indefinitely delay P4 normal vehicles (**starvation**). Production OS schedulers mitigate this using **Aging**, gradually promoting the effective priority of long-waiting low-priority processes.

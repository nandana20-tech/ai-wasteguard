# 🌱 AI WasteGuard — Smart Waste Management (Prototype v1)

A responsive, browser-based prototype dashboard for municipal waste management. This version is a **pure front-end simulation** — no sensors, no backend, no database. All bin fill levels, predictions, routes, and truck states are generated and updated with JavaScript.

## Project Structure

```
AI-WasteGuard/
│
├── index.html      # App shell — sidebar, top bar, all page sections, bin-detail modal
├── style.css        # Dark/green smart-city dashboard theme
├── script.js         # All app logic — bin data, status rules, predictions, routing, charts, map
│
├── assets/           # Place any custom logo/icon files here (optional — the app currently uses emoji, no image assets required)
│
└── README.md
```

## How to run it

No build step and no server required.

1. Download/unzip the folder.
2. Open `index.html` directly in a browser (double-click it, or right-click → Open with → your browser).
3. Everything works offline except the map tiles (OpenStreetMap) and the two CDN libraries (Leaflet, Chart.js), which load from the internet the first time.

If you want to serve it locally instead (recommended for consistent behavior across browsers):

```bash
cd AI-WasteGuard
python3 -m http.server 8000
# then open http://localhost:8000
```

## What's inside

- **Dashboard** — total bins, normal/warning/critical counts, predicted-overflow list, fleet status, Ward Health Score, top-5 collection priority.
- **Bin Monitoring** — 10 virtual bins as cards with a circular fill gauge, status, predicted overflow time, and last collection time. Click a card to open the detail modal.
- **Bin detail modal** — drag the fill-level slider and watch status, alert text, the overflow projection table, and priority rank update live.
- **Predictions** — simulated linear fill-rate projection per bin (now / +2h / +4h / +6h), clearly labeled as a *Prototype Prediction*.
- **Collection Map** — Leaflet map with depot + bin markers colored by status; **Generate Collection Route** button draws a simulated route through the current priority bins and shows distance/time/truck estimates.
- **Trucks** — 3 virtual trucks with capacity bars; **Dispatch Truck** / **Complete Collection** buttons change status and log an alert.
- **Alerts** — auto-generated critical/prediction/collection alerts, newest first.
- **Analytics** — fill-level history line chart, status distribution doughnut chart, and summary stats (avg fill, collections, overflow risk, efficiency, truck utilisation), built with Chart.js.
- **Comparison** — runs a 30-day simulation comparing traditional fixed-schedule collection against AI WasteGuard's predictive dispatch, using the same underlying bin fill-rate data. Shows overflow incidents, trips, distance, and fuel side by side, plus a collection-efficiency chart. The traditional collection interval is adjustable so you can test different assumptions.
- **Roadmap** — visual path from the current software prototype to real-world deployment (pilot ward → IoT sensors on existing bins → existing municipal trucks), plus the future sensor-to-dashboard data path. Framed explicitly as an added decision-making layer on top of existing infrastructure, not a replacement for it.
- **Settings** — thresholds reference and the planned hardware/AI upgrade path.

## Status thresholds

```
0–69%    🟢 NORMAL
70–89%   🟡 WARNING
90–100%  🔴 CRITICAL
```

## The core interactive loop

This is the thing to demo:

```
Move fill-level slider
   → Bin status changes
   → Dashboard stat counts update
   → Overflow prediction updates
   → Collection priority re-ranks
   → Map marker color updates
   → Generate Collection Route reflects the new priority order
   → Dispatch Truck moves a truck to "en route"
```

## Roadmap — replacing the simulation

| Prototype (now) | Future version |
|---|---|
| Slider-driven fill level | Ultrasonic sensor → ESP32 |
| JS linear projection | FastAPI + MongoDB → LSTM prediction model |
| Simulated route | Google OR-Tools optimized routing |
| — | ESP32-CAM + YOLOv8 for illegal dumping detection & alerting |

Planned future folder layout once the backend/AI pieces are added:

```
AI-WasteGuard/
│
├── frontend/
├── backend/
├── models/
│   ├── lstm/
│   └── yolov8/
├── database/
└── README.md
```

## Tech used (v1)

- HTML + CSS + vanilla JavaScript (no framework, no build tool)
- [Chart.js](https://www.chartjs.org/) for analytics charts
- [Leaflet.js](https://leafletjs.com/) for the collection map (OpenStreetMap tiles)
- Fonts: Space Grotesk (display), Inter (body), IBM Plex Mono (data/labels)

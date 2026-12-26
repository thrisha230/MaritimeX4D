# MaritimeX 4D — Frontend Application

Vite + React modern maritime decision intelligence dashboard with interactive 4D tracking, real-time computer vision monitoring, route optimization, and live safety analysis.

---

## 🏗 Architecture & Modules

```
frontend/
├── src/
│   ├── components/                  # Reusable UI components & modals
│   │   ├── shared/                  # Common UI components (Page layouts, KPI strips)
│   │   ├── safety/                  # Safety CCTV video cards & controls
│   │   ├── routes/                  # Route analytics drawers & charts
│   │   ├── Navigation.jsx           # Master navigation bar
│   │   └── RealMaritimeMap.jsx      # Leaflet / MapLibre geospatial maritime map
│   ├── pages/                       # Route pages
│   │   ├── logistics/               # Logistics Decision Intelligence dashboards
│   │   │   ├── LogisticsDecisionCenter.jsx
│   │   │   ├── VesselSimulationTracking.jsx
│   │   │   ├── PortCongestion.jsx
│   │   │   ├── DelayPrediction.jsx
│   │   │   ├── TurnaroundOptimization.jsx
│   │   │   ├── FleetClustering.jsx
│   │   │   ├── AnomalyDetection.jsx
│   │   │   ├── CollisionRisk.jsx
│   │   │   └── MultiObjectiveRouteOptimizer.jsx
│   │   └── safety/                  # Passenger Safety Intelligence dashboards
│   │       ├── SafetyDecisionCenter.jsx
│   │       ├── LifeJacketDetection.jsx
│   │       ├── PassengerTracking.jsx
│   │       ├── FireSmokeDetection.jsx
│   │       ├── VideoInferenceRunner.jsx
│   │       ├── AnnotationStudio.jsx
│   │       ├── ModelTrainingCenter.jsx
│   │       └── SafetyAuditLog.jsx
│   ├── context/                     # Global state providers (AuthContext, MaritimeContext)
│   ├── utils/                       # Geo calculation, bearing, math utilities
│   ├── index.css                    # Tailwind CSS + custom glassmorphic styling
│   └── App.jsx                      # Router & root layout
├── public/                          # Static assets and icons
├── package.json                     # NPM dependencies and scripts
└── vite.config.jsx                  # Vite config with API and WebSocket proxies
```

---

## ⚡ Running the Frontend

### Prerequisites
- Node.js (v18+) & NPM

### Start Development Server
From the `frontend` folder:
```powershell
cd frontend
npm run dev
```

The application will be live at `http://localhost:3000`.

### Proxy Configuration
Vite proxies API calls to the backend:
- `/api` -> `http://localhost:8000`
- `/ws` -> `ws://localhost:8000`

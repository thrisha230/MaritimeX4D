import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ZoomIn, ZoomOut, Layers, Navigation, Anchor, Wind, AlertTriangle, Eye, RotateCcw } from 'lucide-react';

// ── Real Baltic / North Sea coordinates ──────────────────────────────────────
const PORTS = [
  { id: 'TLL', name: 'Port of Tallinn',   lat: 59.437,  lng: 24.753, berths: 10, occupied: 8, status: 'Elevated Queue',  risk: 'HIGH'   },
  { id: 'HEL', name: 'Port of Helsinki',  lat: 60.170,  lng: 24.938, berths: 12, occupied: 6, status: 'Normal',          risk: 'LOW'    },
  { id: 'OSL', name: 'Port of Oslo',      lat: 59.907,  lng: 10.752, berths:  8, occupied: 4, status: 'Clear',           risk: 'LOW'    },
  { id: 'STK', name: 'Port of Stockholm', lat: 59.329,  lng: 18.069, berths: 14, occupied: 9, status: 'Moderate',        risk: 'MEDIUM' },
  { id: 'RIG', name: 'Port of Riga',      lat: 56.946,  lng: 24.105, berths: 11, occupied: 7, status: 'Busy',            risk: 'MEDIUM' },
  { id: 'GDP', name: 'Port of Gdansk',    lat: 54.354,  lng: 18.669, berths:  9, occupied: 5, status: 'Normal',          risk: 'LOW'    },
];

const BASE_VESSELS = [
  { id: 1,  name: 'MV PACIFIC VOYAGER', mmsi: '248219000', type: 'Container Ship', flag: '🇲🇹',  speed: 14.2, course: 65,  lat: 57.8, lng: 19.4, dest: 'Tallinn',   eta: '14:35 UTC', delay: '+38 min', risk: 'Moderate', color: '#00F0FF' },
  { id: 2,  name: 'ATLANTIC CARRIER',   mmsi: '211478000', type: 'Bulk Carrier',   flag: '🇩🇪',  speed: 8.5,  course: 340, lat: 59.1, lng: 22.8, dest: 'Tallinn',   eta: '22:10 UTC', delay: 'On Time',  risk: 'Low',      color: '#06D6A0' },
  { id: 3,  name: 'NORDIC STAR',        mmsi: '232004000', type: 'Oil Tanker',     flag: '🇬🇧',  speed: 0.2,  course: 180, lat: 58.2, lng: 21.0, dest: 'Anchored',  eta: 'Tomorrow',  delay: 'None',     risk: 'Anomalous Loitering', color: '#FF0055' },
  { id: 4,  name: 'BALTIC SPIRIT',      mmsi: '276811000', type: 'RoRo Ferry',     flag: '🇪🇪',  speed: 18.4, course: 290, lat: 59.4, lng: 21.5, dest: 'Helsinki',  eta: '16:20 UTC', delay: 'On Time',  risk: 'Low',      color: '#48CAE4' },
  { id: 5,  name: 'MV FINLANDIA',       mmsi: '230123000', type: 'Container Ship', flag: '🇫🇮',  speed: 11.2, course: 155, lat: 60.5, lng: 22.0, dest: 'Stockholm', eta: '18:05 UTC', delay: '+22 min',  risk: 'Moderate', color: '#FFB703' },
  { id: 6,  name: 'SILJA SYMPHONY',     mmsi: '230996000', type: 'Cruise Ferry',   flag: '🇫🇮',  speed: 21.0, course: 240, lat: 59.8, lng: 23.1, dest: 'Stockholm', eta: '21:00 UTC', delay: 'On Time',  risk: 'Low',      color: '#9D4EDD' },
];

const ROUTE_A = [[59.907,10.752],[59.5,12.5],[59.1,15.0],[58.8,17.5],[59.437,24.753]];
const ROUTE_B = [[59.907,10.752],[61.0,13.0],[61.5,17.0],[61.0,21.0],[59.437,24.753]];
const ROUTE_C = [[59.907,10.752],[58.5,13.0],[57.5,17.5],[57.0,21.0],[59.437,24.753]];

const TSS_NORTH = [[57.5,11.0],[57.8,15.0],[58.2,19.0],[58.8,23.0]];
const TSS_SOUTH = [[57.2,11.0],[57.5,15.0],[57.9,19.0],[58.5,23.0]];

const STORM_CENTER = [60.5, 18.0];

function createVesselIcon(vessel, isSelected) {
  const c = vessel.color;
  const rotation = vessel.course;
  const isAnomaly = vessel.risk.includes('Anomalous');
  const size = isSelected ? 36 : 28;

  const html = `
    <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
      ${isSelected ? `<div style="position:absolute;inset:-8px;border:2px solid ${c};border-radius:50%;opacity:0.8;animation:vesselPing 1.8s ease-out infinite;"></div>` : ''}
      ${isAnomaly ? `<div style="position:absolute;inset:-4px;border:2px solid #FF0055;border-radius:50%;animation:vesselPing 1.1s ease-out infinite;"></div>` : ''}
      <svg width="${size}" height="${size}" viewBox="0 0 40 40" style="transform:rotate(${rotation}deg);filter:drop-shadow(0 0 6px ${c});">
        <polygon points="20,4 28,36 20,30 12,36" fill="${c}" stroke="white" stroke-width="1.5"/>
        <circle cx="20" cy="20" r="3" fill="white" opacity="0.9"/>
      </svg>
    </div>
  `;

  return L.divIcon({
    html,
    className: '',
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
    popupAnchor: [0, -size/2],
  });
}

function createPortIcon(port) {
  const riskColor = port.risk === 'HIGH' ? '#FF0055' : port.risk === 'MEDIUM' ? '#FFB703' : '#06D6A0';
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;">
      <div style="
        width:12px;height:12px;border-radius:50%;
        background:${riskColor};
        border:2px solid white;
        box-shadow:0 0 10px ${riskColor};
      "></div>
    </div>
  `;
  return L.divIcon({ html, className: '', iconSize: [12, 12], iconAnchor: [6, 6], popupAnchor: [0, -8] });
}

export default function InteractiveMaritimeMap({
  selectedVesselId = null,
  onSelectVessel = () => {},
  showRoutes = true,
  showWeather = true,
  showAnomalies = true,
  height = '420px',
  mode = 'LOGISTICS',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layersRef = useRef({
    vessels: L.layerGroup(),
    ports: L.layerGroup(),
    routes: L.layerGroup(),
    tss: L.layerGroup(),
    weather: L.layerGroup(),
  });

  const [activeLayer, setActiveLayer] = useState('ALL');
  const [vessels, setVessels] = useState(BASE_VESSELS);
  const [tick, setTick] = useState(0);

  // Initialize pure Leaflet instance on mount
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [58.5, 18.0],
      zoom: 6,
      zoomControl: false,
      attributionControl: true,
    });

    // Dark CartoDB basemap
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    // Attach layers
    Object.values(layersRef.current).forEach(layer => layer.addTo(map));

    // Draw Static Features (Ports, TSS, Routes, Weather)
    // 1. Ports
    PORTS.forEach(port => {
      const marker = L.marker([port.lat, port.lng], { icon: createPortIcon(port) });
      marker.bindPopup(`
        <div style="font-family: JetBrains Mono, monospace; font-size: 11px; min-width: 180px;">
          <div style="color: #00F0FF; font-weight: 700; margin-bottom: 6px; font-size: 12px;">⚓ ${port.name}</div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px;">
            <span style="color: #64748b;">Berths:</span>
            <span style="color: #fff; font-weight: 600;">${port.occupied}/${port.berths}</span>
            <span style="color: #64748b;">Status:</span>
            <span style="color: ${port.risk === 'HIGH' ? '#FF0055' : port.risk === 'MEDIUM' ? '#FFB703' : '#06D6A0'}; font-weight: 600;">${port.status}</span>
            <span style="color: #64748b;">Risk:</span>
            <span style="color: ${port.risk === 'HIGH' ? '#FF0055' : port.risk === 'MEDIUM' ? '#FFB703' : '#06D6A0'}; font-weight: 700;">${port.risk}</span>
          </div>
        </div>
      `);
      layersRef.current.ports.addLayer(marker);
    });

    // 2. TSS Shipping Corridors
    const tssLineN = L.polyline(TSS_NORTH, { color: '#FFB703', weight: 2, dashArray: '8,4', opacity: 0.7 });
    const tssLineS = L.polyline(TSS_SOUTH, { color: '#FFB703', weight: 2, dashArray: '8,4', opacity: 0.7 });
    layersRef.current.tss.addLayer(tssLineN);
    layersRef.current.tss.addLayer(tssLineS);

    // 3. Multi-Objective Routes
    if (showRoutes) {
      const rA = L.polyline(ROUTE_A, { color: '#00F0FF', weight: 2.5, dashArray: '10,5', opacity: 0.85 }).bindTooltip('Route A — Direct (24.2h)');
      const rB = L.polyline(ROUTE_B, { color: '#06D6A0', weight: 2, opacity: 0.8 }).bindTooltip('Route B — Storm Bypass (26.8h)');
      const rC = L.polyline(ROUTE_C, { color: '#FFB703', weight: 2, opacity: 0.8 }).bindTooltip('Route C — Low Traffic (28.1h)');
      layersRef.current.routes.addLayer(rA);
      layersRef.current.routes.addLayer(rB);
      layersRef.current.routes.addLayer(rC);
    }

    // 4. Storm Weather Circle
    if (showWeather) {
      const stormCircle = L.circle(STORM_CENTER, {
        radius: 120000,
        color: '#FF5400',
        fillColor: '#FF0055',
        fillOpacity: 0.08,
        weight: 1.5,
        dashArray: '6,4',
      }).bindTooltip('<b>⛈ GALE WARNING</b><br/>Wind: 38 kts • Wave: 3.2m');
      layersRef.current.weather.addLayer(stormCircle);
    }

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update animated vessels layer
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const vesselGroup = layersRef.current.vessels;
    vesselGroup.clearLayers();

    const showAIS = activeLayer === 'ALL' || activeLayer === 'AIS';
    if (!showAIS) return;

    vessels.forEach(v => {
      const isSelected = selectedVesselId === v.id;
      const marker = L.marker([v.lat, v.lng], {
        icon: createVesselIcon(v, isSelected),
        zIndexOffset: isSelected ? 1000 : 100,
      });

      marker.bindPopup(`
        <div style="font-family: JetBrains Mono, monospace; font-size: 11px; min-width: 220px;">
          <div style="color: ${v.color}; font-weight: 700; font-size: 13px; margin-bottom: 8px;">${v.flag} ${v.name}</div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px;">
            <span style="color: #64748b;">MMSI:</span> <span style="color: #94a3b8;">${v.mmsi}</span>
            <span style="color: #64748b;">Type:</span> <span style="color: #fff;">${v.type}</span>
            <span style="color: #64748b;">Speed:</span> <span style="color: #00F0FF; font-weight: 700;">${v.speed} kts</span>
            <span style="color: #64748b;">Course:</span> <span style="color: #fff;">${v.course}°</span>
            <span style="color: #64748b;">Dest:</span> <span style="color: #fff;">${v.dest}</span>
            <span style="color: #64748b;">ETA:</span> <span style="color: #00F0FF; font-weight: 700;">${v.eta}</span>
            <span style="color: #64748b;">Delay:</span> <span style="color: ${v.delay === 'On Time' || v.delay === 'None' ? '#06D6A0' : '#FFB703'}; font-weight: 700;">${v.delay}</span>
            <span style="color: #64748b;">Risk:</span> <span style="color: ${v.risk.includes('Anom') ? '#FF0055' : v.risk === 'Moderate' ? '#FFB703' : '#06D6A0'}; font-weight: 700;">${v.risk}</span>
          </div>
        </div>
      `);

      marker.bindTooltip(`${v.name} • ${v.speed} kts`, { direction: 'top', offset: [0, -16], opacity: 0.9 });

      marker.on('click', () => {
        onSelectVessel(v);
      });

      vesselGroup.addLayer(marker);
    });
  }, [vessels, selectedVesselId, activeLayer]);

  // Layer visibility toggles
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    const { routes, tss, weather } = layersRef.current;

    const showRouteL   = activeLayer === 'ALL' || activeLayer === 'ROUTES';
    const showTSSL     = activeLayer === 'ALL' || activeLayer === 'TSS';
    const showWeatherL = activeLayer === 'ALL' || activeLayer === 'WEATHER';

    if (showRouteL) { if (!map.hasLayer(routes)) map.addLayer(routes); }
    else { if (map.hasLayer(routes)) map.removeLayer(routes); }

    if (showTSSL) { if (!map.hasLayer(tss)) map.addLayer(tss); }
    else { if (map.hasLayer(tss)) map.removeLayer(tss); }

    if (showWeatherL) { if (!map.hasLayer(weather)) map.addLayer(weather); }
    else { if (map.hasLayer(weather)) map.removeLayer(weather); }
  }, [activeLayer]);

  // Vessel position simulation
  useEffect(() => {
    const id = setInterval(() => {
      setTick(t => t + 1);
      setVessels(prev => prev.map(v => ({
        ...v,
        lat: v.lat + (Math.sin(Date.now() / 8000 + v.id) * 0.003),
        lng: v.lng + (Math.cos(Date.now() / 8000 + v.id) * 0.004),
        speed: v.speed,
      })));
    }, 2500);
    return () => clearInterval(id);
  }, []);

  const zoomIn = () => mapInstanceRef.current?.zoomIn();
  const zoomOut = () => mapInstanceRef.current?.zoomOut();
  const resetZoom = () => mapInstanceRef.current?.setView([58.5, 18.0], 6);

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-maritime-border shadow-2xl flex flex-col" style={{ height }}>
      {/* ── Toolbar ── */}
      <div className="absolute top-3 left-3 z-[1000] flex flex-wrap items-center gap-2">
        <div className="glass-panel px-3 py-1.5 rounded-lg flex items-center gap-2 text-[11px] font-mono">
          <span className="dot-accent" />
          <span className="font-bold text-white tracking-wider">STATIC SIMULATION • BALTIC SEA</span>
          <span className="text-slate-500">EPSG:4326</span>
        </div>
        <div className="glass-panel p-1 rounded-lg flex items-center gap-0.5 text-[10px] font-mono">
          {['ALL','AIS','ROUTES','WEATHER','TSS'].map(l => (
            <button key={l} onClick={() => setActiveLayer(l)}
              className={`px-2 py-1 rounded transition-all text-[10px] font-bold ${
                activeLayer === l
                  ? 'bg-maritime-accent text-maritime-dark'
                  : 'text-slate-400 hover:text-white'
              }`}>{l}</button>
          ))}
        </div>
      </div>

      {/* ── Zoom Controls ── */}
      <div className="absolute top-3 right-3 z-[1000] flex flex-col gap-1.5 items-end">
        <div className="glass-panel px-3 py-1.5 rounded-lg text-[10px] font-mono text-emerald-400 font-bold flex items-center gap-2">
          <span className="dot-live" />
          {vessels.length} VESSELS LIVE
        </div>
        <div className="glass-panel p-1 rounded-lg flex flex-col gap-1">
          <button onClick={zoomIn} className="p-1.5 hover:bg-maritime-card rounded text-slate-300 hover:text-white" title="Zoom In">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button onClick={zoomOut} className="p-1.5 hover:bg-maritime-card rounded text-slate-300 hover:text-white" title="Zoom Out">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button onClick={resetZoom} className="p-1.5 hover:bg-maritime-card rounded text-slate-300 hover:text-white" title="Reset View">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ── Leaflet Mount DOM Node ── */}
      <div ref={mapContainerRef} className="w-full h-full bg-[#070D1E] z-0" />

      {/* ── Bottom Legend ── */}
      <div className="absolute bottom-3 left-3 right-3 z-[1000] flex items-end justify-between pointer-events-none">
        <div className="glass-panel px-3 py-2 rounded-lg flex items-center gap-4 text-[10px] font-mono pointer-events-auto">
          {[
            { color: '#00F0FF', label: 'Route A (Direct 24.2h)' },
            { color: '#06D6A0', label: 'Route B (Storm Bypass 26.8h)' },
            { color: '#FFB703', label: 'Route C (Low Traffic 28.1h)' },
          ].map(r => (
            <div key={r.label} className="flex items-center gap-1.5">
              <div style={{ width: 16, height: 3, background: r.color, borderRadius: 2 }} />
              <span className="text-slate-400">{r.label}</span>
            </div>
          ))}
        </div>
        <div className="glass-panel px-3 py-2 rounded-lg flex items-center gap-3 text-[10px] font-mono pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <div style={{ width: 8, height: 8, background: '#06D6A0', borderRadius: '50%', boxShadow: '0 0 6px #06D6A0' }} />
            <span className="text-slate-400">On Time</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div style={{ width: 8, height: 8, background: '#FFB703', borderRadius: '50%', boxShadow: '0 0 6px #FFB703' }} />
            <span className="text-slate-400">Delayed</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div style={{ width: 8, height: 8, background: '#FF0055', borderRadius: '50%', boxShadow: '0 0 6px #FF0055' }} />
            <span className="text-slate-400">Anomaly</span>
          </div>
        </div>
      </div>
    </div>
  );
}

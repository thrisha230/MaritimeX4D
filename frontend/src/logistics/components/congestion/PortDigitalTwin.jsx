import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Box, Eye, EyeOff, Map as MapIcon, Navigation2, Pause, Play, Tags, TimerReset, Waves } from 'lucide-react';
import { DEMO_ANCHORAGES, DEMO_BERTHS, DEMO_QUAY_WALLS, DEMO_TERMINAL_LABELS, DEMO_VESSELS } from './portScenarioData';
import { buildCongestionZoneGeoJson } from './scenarioModel';
import { routeGeoJson, vesselRouteState } from './portNavigation';
import { simulationTimestamp } from './congestionForecast';
import { PORT_OF_COLOMBO_REFERENCE, validateWgs84Coordinate } from './geoValidation';

const PORT_VIEW = PORT_OF_COLOMBO_REFERENCE.harborOverview;
const [PORT_WEST, PORT_SOUTH, PORT_EAST, PORT_NORTH] = PORT_OF_COLOMBO_REFERENCE.operationalBounds;
const STATUS_COLOR = { AVAILABLE: '#22c55e', RESERVED: '#f59e0b', OCCUPIED: '#ef4444', MAINTENANCE: '#94a3b8', CLOSED: '#64748b', RECOMMENDED: '#22d3ee' };
const SEVERITY_COLOR = { CRITICAL: '#ef4444', HIGH: '#f97316', MODERATE: '#facc15', LOW: '#22c55e' };

const emptyCollection = () => ({ type: 'FeatureCollection', features: [] });

function terminalGeometry() {
  return {
    type: 'FeatureCollection',
    features: [
      ...DEMO_QUAY_WALLS.map(quay => ({
        type: 'Feature',
        properties: { kind: 'QUAY_WALL', quayId: quay.id, terminalId: quay.terminalId, name: quay.name, geometrySource: quay.source },
        geometry: { type: 'LineString', coordinates: quay.coordinates },
      })),
      ...DEMO_TERMINAL_LABELS.map(terminal => ({
        type: 'Feature',
        properties: { kind: 'TERMINAL_LABEL', terminalId: terminal.id, name: terminal.name },
        geometry: { type: 'Point', coordinates: terminal.coordinates },
      })),
    ],
  };
}

function navigationGeometry() {
  return {
    type: 'FeatureCollection',
    features: [
      ...DEMO_ANCHORAGES.map(item => ({ type: 'Feature', properties: { kind: 'ANCHORAGE', name: item.name }, geometry: { type: 'Point', coordinates: item.coordinates } })),
    ],
  };
}

function causeFeatures(cause, events = []) {
  if (!cause) return emptyCollection();
  return {
    type: 'FeatureCollection',
    features: [
      ...DEMO_VESSELS.filter(vessel => cause.vessels?.includes(vessel.id) && vessel.validation?.coordinateValidation?.valid).map(vessel => ({ type: 'Feature', properties: { kind: 'VESSEL', id: vessel.id }, geometry: { type: 'Point', coordinates: vessel.coordinates } })),
      ...DEMO_BERTHS.filter(berth => cause.berths?.includes(berth.id) && berth.validation?.coordinateValidation?.valid).map(berth => ({ type: 'Feature', properties: { kind: 'BERTH', id: berth.id }, geometry: { type: 'Point', coordinates: berth.coordinates } })),
      ...events.filter(event => event.causeId === cause.id && validateWgs84Coordinate(event.coordinates).valid).map(event => ({ type: 'Feature', properties: { kind: 'EVENT', id: event.id }, geometry: { type: 'Point', coordinates: event.coordinates } })),
    ],
  };
}

function assignmentFeatures(plan, status) {
  return routeGeoJson(plan, DEMO_VESSELS, DEMO_BERTHS, status).features;
}

function vesselElement(vessel) {
  const root = document.createElement('button');
  root.type = 'button';
  root.setAttribute('aria-label', `${vessel.name}, ${vessel.status}, assigned ${vessel.berth}`);
  root.style.cssText = 'position:relative;width:36px;height:16px;display:block;background:transparent;border:0;padding:0;cursor:pointer;transition:opacity .2s,filter .2s,transform .2s;overflow:visible;';
  const symbol = document.createElement('span');
  symbol.style.cssText = `position:relative;width:36px;height:16px;display:block;flex:0 0 auto;clip-path:polygon(0 17%,72% 8%,100% 50%,72% 92%,0 83%);background:linear-gradient(180deg,#e2e8f0 0 22%,${vessel.color} 24% 58%,#0f172a 60%);border:1px solid rgba(255,255,255,.9);box-shadow:0 3px 6px rgba(0,0,0,.65),0 0 15px ${vessel.color};transform:rotate(${vessel.heading - 90}deg);transform-origin:center;`;
  const bridge = document.createElement('span');
  bridge.style.cssText = 'position:absolute;left:5px;top:4px;width:7px;height:7px;border-radius:1px;background:#f8fafc;box-shadow:8px 0 0 #0ea5e9,16px 0 0 #f59e0b;';
  symbol.append(bridge);
  const wake = document.createElement('span');
  wake.style.cssText = 'position:absolute;left:-9px;top:5px;width:12px;height:6px;border-left:2px solid rgba(125,211,252,.8);border-radius:50%;filter:drop-shadow(0 0 3px #38bdf8);';
  symbol.append(wake);
  const label = document.createElement('span');
  label.style.cssText = `position:absolute;left:42px;top:-3px;min-width:104px;text-align:left;padding:4px 6px;border-radius:6px;border:1px solid ${vessel.color}88;background:rgba(3,10,24,.9);box-shadow:0 5px 14px rgba(0,0,0,.35);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;line-height:1.15;color:white;`;
  root.append(symbol, label);
  return { root, label, symbol };
}

function setVesselLabel(label, vessel, assignment, status) {
  label.innerHTML = `<span style="display:block;font-size:8px;font-weight:900;white-space:nowrap">${vessel.name}</span><span style="display:block;margin-top:2px;font-size:7px;color:${vessel.color};white-space:nowrap">${status} · ${assignment?.berth_id || vessel.berth}</span>`;
}

function berthElement(berth) {
  const root = document.createElement('button');
  root.type = 'button';
  root.setAttribute('aria-label', `${berth.id}, ${berth.name}, ${berth.status}`);
  return root;
}

function setBerthLabel(root, berth, vesselName, status) {
  const color = STATUS_COLOR[status] || '#22d3ee';
  root.style.cssText = `position:relative;width:11px;height:11px;padding:0;border-radius:999px;border:2px solid white;background:${color};color:#f8fafc;box-shadow:0 0 14px ${color};cursor:pointer;overflow:visible;`;
  root.innerHTML = `<span style="position:absolute;left:50%;bottom:15px;transform:translateX(-50%);min-width:86px;padding:5px 7px;border-radius:6px;border:1px solid ${color};background:rgba(6,24,43,.94);font:800 8px ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.45),0 0 12px ${color}55;line-height:1.2;text-align:center"><b>${berth.name.replace('-', ' ')}<br/><span style="color:${color}">${status}</span></b></span>`;
}

function MapControl({ active, disabled, icon: Icon, label, onClick }) {
  return <button type="button" disabled={disabled} onClick={onClick} className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[8px] font-black tracking-wide transition disabled:cursor-not-allowed disabled:opacity-35 ${active ? 'border-cyan-300 bg-cyan-400 text-slate-950' : 'border-slate-700 bg-[#071224]/90 text-slate-300 hover:border-cyan-500/50'}`}><Icon className="h-3 w-3" />{label}</button>;
}

export default function PortDigitalTwin({
  selectedCause, selectedSolution, proposedResult, simulationProgress = 0, simulationState = 'idle',
  simulationResult, congestionMetrics, congestionEvents = [], selectedEventId, selectedFeature,
  selectedAllocation,
  onSelectEvent, onSelectFeature, playbackSnapshot, compare = false, dataMode = 'SIMULATED',
  scheduleMode = 'baseline', baselineResult, playbackState = 'stopped', playbackSpeed = 1,
  onPlay, onPause, onReset, onSeek, onSpeedChange, resetViewSignal = 0, referenceMode = false,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const vesselMarkersRef = useRef(new Map());
  const berthMarkersRef = useRef(new Map());
  const eventMarkersRef = useRef([]);
  const initialCauseRef = useRef(true);
  const onSelectFeatureRef = useRef(onSelectFeature);
  const onSelectEventRef = useRef(onSelectEvent);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [mapZoom, setMapZoom] = useState(14.7);
  const [is3D, setIs3D] = useState(true);
  const [followSelected, setFollowSelected] = useState(false);
  const [layers, setLayers] = useState({ vessels: true, berths: true, congestion: true, routes: true, results: true, timeline: false, names: true });
  const clock = simulationProgress * Number(simulationResult?.optimized_metrics?.measurement_window_hours || baselineResult?.baseline_metrics?.measurement_window_hours || 0);

  useEffect(() => { onSelectFeatureRef.current = onSelectFeature; }, [onSelectFeature]);
  useEffect(() => { onSelectEventRef.current = onSelectEvent; }, [onSelectEvent]);

  const focusPort = useCallback((duration = 0) => {
    if (!mapRef.current) return;
    mapRef.current.stop();
    mapRef.current.easeTo({
      center: [...PORT_VIEW.center],
      zoom: PORT_VIEW.zoom,
      pitch: is3D ? PORT_VIEW.pitch : 0,
      bearing: is3D ? PORT_VIEW.bearing : 0,
      duration,
      essential: true,
    });
  }, [is3D]);
  const resetToPort = useCallback(() => {
    setFollowSelected(false);
    focusPort(800);
  }, [focusPort]);

  useEffect(() => {
    if (resetViewSignal > 0) resetToPort();
  }, [resetToPort, resetViewSignal]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const map = new maplibregl.Map({
      container: containerRef.current,
      center: [...PORT_VIEW.center],
      zoom: PORT_VIEW.zoom,
      pitch: PORT_VIEW.pitch,
      bearing: PORT_VIEW.bearing,
      minZoom: 11.8,
      maxZoom: 18.5,
      maxBounds: [[PORT_WEST, PORT_SOUTH], [PORT_EAST, PORT_NORTH]],
      antialias: true,
      style: { version: 8, glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf', sources: {
        satellite: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, attribution: 'Esri World Imagery' },
        seamap: { type: 'raster', tiles: ['https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'], tileSize: 256, attribution: 'OpenSeaMap' },
      }, layers: [
        { id: 'satellite', type: 'raster', source: 'satellite', paint: { 'raster-saturation': 0.02, 'raster-contrast': 0.18, 'raster-brightness-min': 0.05, 'raster-brightness-max': 0.94 } },
        { id: 'seamap', type: 'raster', source: 'seamap', paint: { 'raster-opacity': 0.42 } },
      ] },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'nautical' }), 'bottom-left');
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(containerRef.current);
    const onError = event => { if (!String(event?.error?.message || '').toLowerCase().includes('tile')) setMapError(event?.error?.message || 'Map layer failed'); };
    const onZoom = () => setMapZoom(map.getZoom());
    map.on('error', onError);
    map.on('zoomend', onZoom);
    map.on('load', () => {
      map.addSource('cause-highlights', { type: 'geojson', data: emptyCollection() });
      map.addLayer({ id: 'cause-highlight-halo', type: 'circle', source: 'cause-highlights', paint: { 'circle-radius': ['match', ['get', 'kind'], 'BERTH', 11, 15], 'circle-color': '#00d9f5', 'circle-opacity': 0.08, 'circle-stroke-color': '#67e8f9', 'circle-stroke-width': 1.2 } });
      map.addSource('terminal-geometry', { type: 'geojson', data: terminalGeometry() });
      map.addLayer({ id: 'terminal-quay-wall', type: 'line', source: 'terminal-geometry', filter: ['==', ['get', 'kind'], 'QUAY_WALL'], paint: { 'line-color': '#67e8f9', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1.5, 17, 4], 'line-opacity': 0.82, 'line-blur': 0.4 } });
      map.addLayer({ id: 'terminal-names', type: 'symbol', source: 'terminal-geometry', filter: ['==', ['get', 'kind'], 'TERMINAL_LABEL'], layout: { 'text-field': ['get', 'name'], 'text-size': 12, 'text-font': ['Open Sans Bold'], 'text-letter-spacing': 0.12, 'text-allow-overlap': true }, paint: { 'text-color': '#e6fbff', 'text-halo-color': '#031321', 'text-halo-width': 2 } });
      map.addSource('configured-navigation', { type: 'geojson', data: navigationGeometry() });
      map.addLayer({ id: 'configured-anchorages', type: 'circle', source: 'configured-navigation', filter: ['==', ['get', 'kind'], 'ANCHORAGE'], paint: { 'circle-radius': 30, 'circle-color': '#0ea5e9', 'circle-opacity': 0.08, 'circle-stroke-color': '#38bdf8', 'circle-stroke-width': 1.5, 'circle-stroke-opacity': 0.65 } });
      map.addSource('congestion-zones', { type: 'geojson', data: emptyCollection() });
      map.addLayer({ id: 'congestion-density', type: 'heatmap', source: 'congestion-zones', maxzoom: 17, paint: {
        'heatmap-weight': ['get', 'intensity'], 'heatmap-intensity': 1.15,
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 12, 28, 16, 72],
        'heatmap-opacity': 0.58,
        'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(34,197,94,0)', 0.18, 'rgba(34,197,94,.38)', 0.42, 'rgba(250,204,21,.55)', 0.68, 'rgba(249,115,22,.7)', 1, 'rgba(239,68,68,.88)'],
      } });
      map.addLayer({ id: 'congestion-zone-core', type: 'circle', source: 'congestion-zones', paint: {
        'circle-radius': ['interpolate', ['linear'], ['get', 'intensity'], 0, 12, 1, 34],
        'circle-color': ['match', ['get', 'severity'], 'CRITICAL', '#ef4444', 'HIGH', '#f97316', 'MODERATE', '#facc15', '#22c55e'],
        'circle-opacity': 0.16, 'circle-stroke-width': 1.5,
        'circle-stroke-color': ['match', ['get', 'severity'], 'CRITICAL', '#fca5a5', 'HIGH', '#fdba74', 'MODERATE', '#fde047', '#86efac'],
      } });
      map.addSource('berth-assignments', { type: 'geojson', data: emptyCollection() });
      map.addLayer({ id: 'berth-assignment-lines', type: 'line', source: 'berth-assignments', paint: { 'line-color': ['match', ['get', 'status'], 'BASELINE', '#f59e0b', 'OPTIMIZED', '#22d3ee', '#94a3b8'], 'line-width': ['match', ['get', 'status'], 'OPTIMIZED', 3.5, 1.5], 'line-opacity': 0.82, 'line-dasharray': [2, 1.5] } });
      DEMO_BERTHS.forEach((berth, index) => {
        const element = berthElement(berth);
        setBerthLabel(element, berth, DEMO_VESSELS.find(vessel => vessel.id === berth.assignedVesselId)?.name, berth.status);
        const popup = new maplibregl.Popup({ offset: 18, maxWidth: '240px', className: 'maritimex-dark-popup' }).setHTML(`<div><b>${berth.id} · ${berth.name}</b><br/>${berth.status} · ${DEMO_VESSELS.find(vessel => vessel.id === berth.assignedVesselId)?.name || 'Unassigned'}<br/>Depth ${berth.depth}m · Max LOA ${berth.maxLength}m<br/><small>Chart and satellite-aligned demonstration berth</small></div>`);
        const marker = new maplibregl.Marker({ element, anchor: 'center' }).setLngLat(berth.coordinates).setPopup(popup).addTo(map);
        element.addEventListener('click', () => onSelectFeatureRef.current?.({ type: 'BERTH', id: berth.id }));
        berthMarkersRef.current.set(berth.id, { marker, element, berth, popup });
      });
      DEMO_VESSELS.forEach(vessel => {
        const { root, label, symbol } = vesselElement(vessel);
        setVesselLabel(label, vessel, null, vessel.status);
        const popup = new maplibregl.Popup({ offset: 18, maxWidth: '250px', className: 'maritimex-dark-popup' }).setHTML(`<div><b>${vessel.name}</b><br/>${vessel.imo} · ${vessel.status}<br/>${vessel.vesselType} · ${vessel.sog.toFixed(1)} kn<br/>Assigned berth ${vessel.berth} · Wait ${vessel.waitingHours.toFixed(1)}h<br/><small>${vessel.positionSource} position</small></div>`);
        const marker = new maplibregl.Marker({ element: root, anchor: 'center' }).setLngLat(vessel.coordinates).setPopup(popup).addTo(map);
        root.addEventListener('click', () => onSelectFeatureRef.current?.({ type: 'VESSEL', id: vessel.id }));
        vesselMarkersRef.current.set(vessel.id, { marker, root, label, symbol, vessel, popup });
      });
      setReady(true);
      requestAnimationFrame(() => focusPort(0));
    });
    return () => {
      observer.disconnect();
      eventMarkersRef.current.forEach(item => item.marker.remove());
      vesselMarkersRef.current.clear(); berthMarkersRef.current.clear();
      map.off('error', onError); map.off('zoomend', onZoom); map.remove(); mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const data = causeFeatures(selectedCause, congestionEvents);
    mapRef.current.getSource('cause-highlights')?.setData(data);
    if (initialCauseRef.current) { initialCauseRef.current = false; return; }
    if (data.features.length) {
      const bounds = new maplibregl.LngLatBounds();
      data.features.forEach(feature => bounds.extend(feature.geometry.coordinates));
      mapRef.current.fitBounds(bounds, { padding: 130, maxZoom: 15.4, pitch: is3D ? 48 : 0, bearing: is3D ? -14 : 0, duration: 800 });
    }
  }, [congestionEvents, is3D, ready, selectedCause]);

  useEffect(() => {
    if (!ready || !mapRef.current) return undefined;
    const map = mapRef.current;
    map.getSource('congestion-zones')?.setData(buildCongestionZoneGeoJson(congestionEvents));
    ['congestion-density', 'congestion-zone-core'].forEach(layerId => {
      if (map.getLayer(layerId)) map.setLayoutProperty(layerId, 'visibility', layers.congestion ? 'visible' : 'none');
    });
    const handleZoneClick = event => {
      const feature = map.queryRenderedFeatures(event.point, { layers: ['congestion-zone-core'] })[0];
      if (!feature) return;
      const congestionEvent = congestionEvents.find(item => item.id === feature.properties?.eventId);
      if (congestionEvent) {
        onSelectEventRef.current?.(congestionEvent);
        map.easeTo({ center: congestionEvent.coordinates, zoom: 16.2, pitch: is3D ? 58 : 0, duration: 900 });
      }
    };
    const handleMouseMove = event => {
      const overZone = map.queryRenderedFeatures(event.point, { layers: ['congestion-zone-core'] }).length > 0;
      map.getCanvas().style.cursor = overZone ? 'pointer' : '';
    };
    map.on('click', handleZoneClick);
    map.on('mousemove', handleMouseMove);
    return () => { map.off('click', handleZoneClick); map.off('mousemove', handleMouseMove); };
  }, [congestionEvents, layers.congestion, ready]);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    eventMarkersRef.current.forEach(item => item.marker.remove());
    eventMarkersRef.current = [];
    if (!layers.congestion) return;
    congestionEvents.forEach(event => {
      const color = event.causeId === 'anchorage' ? '#ff4545' : SEVERITY_COLOR[event.severity] || SEVERITY_COLOR.LOW;
      const element = document.createElement('button');
      element.type = 'button'; element.setAttribute('aria-label', `${event.id}, ${event.severity} congestion at ${event.locationId}`);
      element.style.cssText = event.causeId === 'anchorage'
        ? `min-width:118px;padding:7px 9px;border-radius:8px;border:1px dashed ${color};background:rgba(80,12,24,.82);color:white;font:900 8px ui-monospace,SFMono-Regular,Menlo,monospace;line-height:1.35;box-shadow:0 0 0 18px ${color}20,0 0 26px ${color}88;cursor:pointer;transform:${selectedEventId === event.id ? 'scale(1.08)' : 'scale(1)'};`
        : `width:${event.severity === 'CRITICAL' ? 25 : 21}px;height:${event.severity === 'CRITICAL' ? 25 : 21}px;border-radius:999px;border:3px solid white;background:${color};box-shadow:0 0 0 5px ${color}55,0 0 22px ${color};cursor:pointer;transform:${selectedEventId === event.id ? 'scale(1.35)' : 'scale(1)'};`;
      if (event.causeId === 'anchorage') element.innerHTML = `ANCHORAGE AREA<br/>${event.waitingVessels} VESSEL${event.waitingVessels === 1 ? '' : 'S'} WAITING`;
      if (event.severity === 'CRITICAL') element.animate([{ boxShadow: `0 0 0 3px ${color}88` }, { boxShadow: `0 0 0 15px ${color}00` }], { duration: 1300, iterations: Infinity });
      const names = event.affectedVesselNames.length ? event.affectedVesselNames.join(', ') : 'None directly assigned';
      const popup = new maplibregl.Popup({ offset: 18, maxWidth: '260px', className: 'maritimex-dark-popup' }).setHTML(`<div><b>${event.severity} CONGESTION</b><br/>${event.locationName}<br/>Cause: ${event.rootCause}<br/>Vessels: ${names}<br/>Berths: ${event.affectedBerthIds?.join(', ') || event.locationId}<br/>Average wait: ${event.averageWaitingHours.toFixed(1)}h · clears T+${event.predictedClearanceHour.toFixed(1)}h<br/><small>${event.dataMode} · ${event.coordinateAccuracy}</small></div>`);
      const marker = new maplibregl.Marker({ element }).setLngLat(event.coordinates).setPopup(popup).addTo(mapRef.current);
      element.addEventListener('click', () => { onSelectEvent?.(event); mapRef.current?.easeTo({ center: event.coordinates, zoom: 16.2, pitch: is3D ? 58 : 0, duration: 900 }); });
      eventMarkersRef.current.push({ marker, event });
    });
  }, [congestionEvents, layers.congestion, onSelectEvent, ready, selectedEventId]);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const features = [];
    if (layers.routes) {
      if (compare && simulationResult) features.push(...assignmentFeatures(simulationResult.baseline_assignments || [], 'BASELINE'));
      const plan = scheduleMode === 'optimized' && simulationResult && layers.results
        ? simulationResult.assignments
        : scheduleMode === 'baseline'
          ? baselineResult?.baseline_assignments
          : [];
      if (plan?.length && !(compare && scheduleMode === 'baseline')) {
        const status = scheduleMode === 'optimized' ? 'OPTIMIZED' : scheduleMode === 'baseline' ? 'BASELINE' : 'PROPOSED';
        features.push(...assignmentFeatures(plan, status));
      }
    }
    mapRef.current.getSource('berth-assignments')?.setData({ type: 'FeatureCollection', features });
  }, [baselineResult, compare, layers.results, layers.routes, proposedResult, ready, scheduleMode, simulationResult]);

  useEffect(() => {
    if (!ready || !mapRef.current || !selectedAllocation) return;
    const vessel = DEMO_VESSELS.find(item => item.id === selectedAllocation.vesselId);
    const berth = DEMO_BERTHS.find(item => item.id === selectedAllocation.berthId);
    if (!vessel || !berth) return;
    const bounds = new maplibregl.LngLatBounds(vessel.coordinates, vessel.coordinates);
    bounds.extend(berth.coordinates);
    mapRef.current.fitBounds(bounds, { padding: { top: 150, right: 240, bottom: 130, left: 110 }, maxZoom: 15.8, pitch: is3D ? 55 : 0, duration: 850 });
  }, [is3D, ready, selectedAllocation]);

  useEffect(() => {
    const selectedEvent = congestionEvents.find(event => event.id === selectedEventId);
    const plan = scheduleMode === 'optimized' && simulationResult
      ? simulationResult.assignments || []
      : scheduleMode === 'proposal'
        ? proposedResult?.assignments || []
        : baselineResult?.baseline_assignments || [];
    vesselMarkersRef.current.forEach(({ marker, root, label, symbol, vessel, popup }) => {
      const assignment = plan.find(item => item.vessel_id === vessel.id);
      const affected = selectedCause?.vessels?.includes(vessel.id) || selectedEvent?.affectedVesselIds.includes(vessel.id);
      const selected = (selectedFeature?.type === 'VESSEL' && selectedFeature.id === vessel.id) || selectedAllocation?.vesselId === vessel.id;
      let status = playbackSnapshot?.vesselStatuses?.[vessel.id] || vessel.status;
      if (assignment) {
        const berth = DEMO_BERTHS.find(item => item.id === assignment.berth_id);
        if (berth) {
          const routeState = vesselRouteState(vessel, berth, assignment, clock);
          status = routeState.status;
          marker.setLngLat(routeState.coordinates);
          symbol.style.transform = `rotate(${routeState.heading - 90}deg)`;
        }
      } else { marker.setLngLat(vessel.coordinates); symbol.style.transform = `rotate(${vessel.heading - 90}deg)`; }
      const delayed = ['WAITING', 'DELAYED'].includes(status) || (!playbackSnapshot && vessel.waitingHours > 2);
      const approaching = ['APPROACHING', 'ARRIVING'].includes(status);
      const statusColor = delayed ? '#ff9a16' : approaching ? '#00d9f5' : status === 'IN_SERVICE' || status === 'BERTHED' ? '#ff4545' : vessel.color;
      root.style.display = layers.vessels ? 'flex' : 'none'; root.style.opacity = affected || selected ? '1' : '.86';
      root.style.transform = selected ? 'scale(1.14)' : affected ? 'scale(1.05)' : 'scale(.92)';
      root.style.filter = affected || selected || delayed ? `drop-shadow(0 0 8px ${statusColor})` : 'none';
      symbol.style.boxShadow = `0 3px 6px rgba(0,0,0,.65),0 0 ${delayed || selected ? 22 : 13}px ${statusColor}`;
      symbol.style.background = `linear-gradient(180deg,#eaf6ff 0 22%,${statusColor} 24% 58%,#071e33 60%)`;
      label.style.display = layers.names && mapZoom >= 13.2 ? 'block' : 'none';
      setVesselLabel(label, vessel, assignment, status);
      const markerPosition = marker.getLngLat();
      const routeState = assignment ? vesselRouteState(vessel, DEMO_BERTHS.find(item => item.id === assignment.berth_id), assignment, clock) : vessel;
      if (selectedAllocation?.vesselId === vessel.id && playbackState === 'playing' && ['APPROACHING', 'DOCKING'].includes(routeState.status)) {
        mapRef.current?.jumpTo({ center: routeState.coordinates, zoom: Math.max(mapRef.current.getZoom(), 15.35) });
      }
      popup.setHTML(`<div style="max-width:300px;font:11px ui-monospace;color:#eaf6ff"><b>VESSEL DETAILS · ${vessel.name}</b><br/>ID: ${vessel.imo}<br/>Type: ${vessel.vesselType}<br/>Position: ${markerPosition.lat.toFixed(5)}, ${markerPosition.lng.toFixed(5)}<br/>SOG / COG / heading: ${Number(routeState.sog ?? vessel.sog).toFixed(1)} kn / ${Number(routeState.heading ?? vessel.cog).toFixed(0)}° / ${Number(routeState.heading ?? vessel.heading).toFixed(0)}°<br/>Status: <b style="color:${statusColor}">${status}</b><br/>Waiting duration: ${(assignment?.wait_hours ?? vessel.waitingHours ?? 0).toFixed(1)}h<br/>Assigned berth: ${assignment?.berth_id || vessel.berth || 'Unassigned'}<br/>Estimated docking: ${assignment ? `T+${assignment.start_hour.toFixed(1)}h` : vessel.eta}<br/>Congestion: ${affected || delayed ? 'AFFECTED' : 'NORMAL'}<br/>LOA / beam / draft: ${vessel.length}m / ${vessel.beam}m / ${vessel.draft}m<br/><small>${vessel.positionSource} · ${assignment ? 'chart-referenced simulation route; not for navigation' : 'configured position'} · ${vessel.positionTimestamp}</small></div>`);
    });
    berthMarkersRef.current.forEach(({ element, berth, popup }) => {
      const activeVesselId = playbackSnapshot?.berthOccupancy?.[berth.id];
      const assignment = plan.find(item => item.berth_id === berth.id);
      const vessel = DEMO_VESSELS.find(item => item.id === (activeVesselId || assignment?.vessel_id || berth.assignedVesselId));
      const selected = (selectedFeature?.type === 'BERTH' && selectedFeature.id === berth.id) || selectedAllocation?.berthId === berth.id;
      const affected = selectedCause?.berths?.includes(berth.id) || selectedEvent?.locationId === berth.id;
      const scheduledStatus = activeVesselId ? 'OCCUPIED' : assignment && clock < assignment.start_hour ? 'RESERVED' : assignment && clock < assignment.end_hour ? 'OCCUPIED' : playbackSnapshot ? 'AVAILABLE' : berth.status;
      setBerthLabel(element, berth, vessel?.name, scheduledStatus);
      element.style.display = layers.berths ? 'block' : 'none';
      element.style.boxShadow = selected || affected ? '0 0 20px rgba(34,211,238,.8)' : '0 5px 14px rgba(0,0,0,.4)';
      popup.setHTML(`<div style="max-width:280px;font:11px ui-monospace;color:#eaf6ff"><b>BERTH DETAILS · ${berth.id} · ${berth.name}</b><br/>Status: <b style="color:${STATUS_COLOR[scheduledStatus] || '#0ea5e9'}">${scheduledStatus}</b><br/>Assigned vessel: ${vessel?.name || 'None'}<br/>Estimated release: ${assignment ? `T+${assignment.end_hour.toFixed(1)}h` : berth.availableFromHours > clock ? `T+${berth.availableFromHours.toFixed(1)}h` : 'Available now'}<br/>Dimensions: max LOA ${berth.maxLength}m · depth ${berth.depth}m<br/>Cargo compatibility: ${berth.cargoTypes.join(', ')}<br/>Throughput capacity: ${berth.cargoCapacity.toLocaleString()} MT/day<br/>Selected vessel compatibility: ${assignment ? Object.values(assignment.constraint_checks || {}).every(Boolean) ? 'VALIDATED' : 'RESTRICTED' : 'No proposed assignment'}<br/><small>Chart and satellite-aligned demonstration berth · ${dataMode}</small></div>`);
    });
    if (followSelected && selectedFeature?.type === 'VESSEL') {
      const selectedMarker = vesselMarkersRef.current.get(selectedFeature.id)?.marker;
      if (selectedMarker) mapRef.current?.easeTo({ center: selectedMarker.getLngLat(), duration: 220 });
    }
  }, [baselineResult, clock, congestionEvents, dataMode, followSelected, layers.berths, layers.names, layers.vessels, mapZoom, playbackSnapshot, playbackState, proposedResult, scheduleMode, selectedAllocation, selectedCause, selectedEventId, selectedFeature, simulationResult]);

  const congestion = useMemo(() => {
    const percent = Number(congestionMetrics?.congestionPercent || 0);
    return { percent, label: percent >= 80 ? 'CRITICAL' : percent >= 60 ? 'HIGH' : percent >= 35 ? 'MODERATE' : 'LOW' };
  }, [congestionMetrics]);
  const toggle = key => setLayers(value => ({ ...value, [key]: !value[key] }));
  const toggleDimension = () => { const next = !is3D; setIs3D(next); mapRef.current?.easeTo({ pitch: next ? 55 : 0, bearing: next ? -18 : 0, duration: 800 }); };
  return <div className="relative h-full min-h-[360px] overflow-hidden rounded-xl border border-cyan-500/25 bg-[#030914] shadow-[0_18px_50px_rgba(0,0,0,.45)]">
    <div ref={containerRef} className="absolute inset-0" />
    {!ready && <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#030914]"><div className="rounded-lg border border-cyan-500/30 bg-[#06101f] px-4 py-3 text-center font-mono"><div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" /><div className="text-[10px] font-black text-white">INITIALIZING PORT GEOSPATIAL LAYERS</div></div></div>}
    {mapError && <div className="absolute left-1/2 top-20 z-30 -translate-x-1/2 rounded-lg border border-red-500/50 bg-red-950/95 px-3 py-2 text-[8px] font-bold text-red-100">MAP LAYER ERROR · {mapError}</div>}
    {!referenceMode && <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-3">
      <div className="rounded-lg border border-cyan-500/35 bg-[#06101f]/92 px-3 py-2 shadow-xl backdrop-blur-xl"><div className="flex items-center gap-2 text-[10px] font-black tracking-wider text-white"><Navigation2 className="h-4 w-4 text-cyan-300" />PORT OF COLOMBO · GEOSPATIAL DIGITAL TWIN</div><div className="mt-1 flex flex-wrap items-center gap-3 text-[8px] font-bold text-slate-400"><span className="text-amber-300">{dataMode}</span><span>ESRI SATELLITE</span><span className="text-cyan-300">QUAY-ALIGNED DEMO BERTHS</span><span className="text-sky-300">WATER-CORRIDOR SIMULATION ROUTES</span><span style={{ color: SEVERITY_COLOR[congestion.label] }}>{congestion.label} {congestion.percent.toFixed(0)}%</span></div></div>
      <div className="pointer-events-auto flex max-w-[760px] flex-wrap justify-end gap-1.5 rounded-lg border border-slate-700/70 bg-[#06101f]/88 p-1.5 shadow-xl backdrop-blur-xl">
        <MapControl active={is3D} icon={is3D ? Box : MapIcon} label={is3D ? '3D' : '2D'} onClick={toggleDimension} />
        <MapControl active={layers.vessels} icon={layers.vessels ? Eye : EyeOff} label="VESSELS" onClick={() => toggle('vessels')} />
        <MapControl active={layers.berths} icon={Tags} label="BERTHS" onClick={() => toggle('berths')} />
        <MapControl active={layers.congestion} icon={Waves} label="CONGESTION" onClick={() => toggle('congestion')} />
        <MapControl active={false} icon={TimerReset} label="RESET TO PORT" onClick={resetToPort} />
      </div>
    </div>}
    {!referenceMode && <div className="pointer-events-none absolute left-3 top-[68px] z-10 hidden rounded-lg border border-slate-700/70 bg-[#06101f]/90 px-3 py-1.5 text-[8px] font-mono text-cyan-100 shadow-xl backdrop-blur-xl sm:block">COLOMBO HARBOUR · 6.9400°N, 79.8400°E · SIMULATED POSITIONS</div>}
    {!referenceMode && <div className="pointer-events-none absolute right-3 top-[68px] z-10 hidden gap-2 rounded-lg border border-slate-700/70 bg-[#06101f]/90 px-2.5 py-1.5 text-[7px] font-bold shadow-xl backdrop-blur-xl lg:flex"><span className="text-red-300">● CONGESTED</span><span className="text-orange-300">● WAITING</span><span className="text-emerald-300">● AVAILABLE</span><span className="text-sky-300">— ALLOCATION</span></div>}
    {layers.timeline && <div className="absolute bottom-3 left-1/2 z-10 w-[min(620px,calc(100%-24px))] -translate-x-1/2 rounded-lg border border-cyan-500/30 bg-[#06101f]/95 px-3 py-2 shadow-xl backdrop-blur-xl"><div className="flex flex-wrap items-center gap-2 text-[8px] font-black text-slate-300"><button type="button" disabled={!simulationResult} onClick={playbackState === 'playing' ? onPause : onPlay} className="flex items-center gap-1 rounded bg-cyan-400 px-2 py-1 text-slate-950 disabled:bg-slate-800 disabled:text-slate-600">{playbackState === 'playing' ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}{playbackState === 'playing' ? 'PAUSE' : simulationProgress >= 1 ? 'REPLAY' : 'PLAY'}</button><button type="button" onClick={onReset} className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1"><TimerReset className="h-3 w-3" />RESTART</button><input aria-label="Satellite simulation time" type="range" min="0" max="1000" value={Math.round(simulationProgress * 1000)} disabled={!simulationResult} onChange={event => onSeek?.(Number(event.target.value) / 1000)} className="h-1.5 min-w-[120px] flex-1 accent-cyan-400 disabled:opacity-40" /><select aria-label="Playback speed" value={playbackSpeed} onChange={event => onSpeedChange?.(Number(event.target.value))} className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-cyan-200"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></div><div className="mt-1.5 flex justify-between text-[7px] font-bold text-slate-500"><span>{simulationTimestamp(clock)} · T+{clock.toFixed(1)}h · {simulationState.toUpperCase()} {compare ? '· COMPARE' : ''}</span><span>DEMONSTRATION ONLY · NO OPERATIONAL WRITE</span></div></div>}
  </div>;
}

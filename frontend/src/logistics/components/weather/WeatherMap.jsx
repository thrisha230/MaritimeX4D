import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import RealMaritimeMap, { buildForecastWeatherData } from '../RealMaritimeMap';

const toLatLng = ([lon, lat]) => [lat, lon];

class MapBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function WeatherMapFallback({ customCenter, customZoom, cameraTrigger, activeRoutesOverlay, liveVesselTracking, routeSimulation, weatherForecast, mapLayers }) {
  const container = useRef(null);
  const map = useRef(null);
  const overlays = useRef(null);

  useEffect(() => {
    const instance = L.map(container.current, { zoomControl: true, attributionControl: true });
    instance.setView(toLatLng(customCenter), customZoom);
    const base = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 19,
    }).addTo(instance);
    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri World Imagery',
      maxZoom: 19,
    });
    if (mapLayers?.satellite !== false) satellite.addTo(instance);
    satellite.on('tileerror', () => {
      if (instance.hasLayer(satellite)) instance.removeLayer(satellite);
    });
    overlays.current = L.layerGroup().addTo(instance);
    map.current = instance;
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => instance.invalidateSize()) : null;
    observer?.observe(container.current);
    return () => {
      observer?.disconnect();
      base.remove();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    map.current?.setView(toLatLng(customCenter), customZoom);
  }, [customCenter, customZoom, cameraTrigger]);

  useEffect(() => {
    const group = overlays.current;
    if (!group) return;
    group.clearLayers();
    const forecast = buildForecastWeatherData(weatherForecast?.hours);
    const colors = { storm_outer: '#10b981', storm_squall: '#fbbf24', storm_gale: '#f59e0b', storm_eyewall: '#ef4444', storm_spiral: '#ef4444', cloud_cover: '#cbd5e1', rain_band: '#38bdf8', wave_contour: '#67e8f9', wind_streamline: '#fde68a' };
    L.geoJSON(forecast.overlays, {
      filter: ({ properties: { type } }) => {
        if (type.startsWith('storm_')) return mapLayers?.storms !== false;
        if (type === 'cloud_cover' || type === 'rain_band') return mapLayers?.precipitation !== false;
        if (type === 'wave_contour') return mapLayers?.waves !== false;
        return mapLayers?.wind !== false;
      },
      style: ({ properties: { type } }) => ({ color: colors[type], weight: 1.5, fillOpacity: type.startsWith('storm_') ? 0.35 : 0.12 }),
    }).addTo(group);
    if (mapLayers?.weatherHeatmap !== false) {
      L.geoJSON(forecast.heatmap, {
        pointToLayer: (feature, position) => L.circleMarker(position, {
          radius: 18, stroke: false, fillOpacity: 0.14,
          fillColor: feature.properties.weight > 0.7 ? '#ef4444' : '#f59e0b',
        }),
      }).addTo(group);
    }
    (activeRoutesOverlay?.routes || []).forEach(route => {
      const color = route.id === 'ROUTE_A' ? '#f59e0b' : route.id === 'ROUTE_C' ? '#10b981' : '#38bdf8';
      L.polyline(route.coordinates.map(toLatLng), { color, weight: 3 }).addTo(group);
    });
    if (Number.isFinite(liveVesselTracking?.lat) && Number.isFinite(liveVesselTracking?.lon)) {
      L.circleMarker([liveVesselTracking.lat, liveVesselTracking.lon], { radius: 6, color: '#fff', fillColor: '#f59e0b', fillOpacity: 1 }).addTo(group);
    }
    if (routeSimulation?.active && routeSimulation.position?.every(Number.isFinite)) {
      L.circleMarker(toLatLng(routeSimulation.position), { radius: 6, color: '#fff', fillColor: '#10b981', fillOpacity: 1 }).addTo(group);
    }
  }, [activeRoutesOverlay, liveVesselTracking, routeSimulation, weatherForecast?.hours, mapLayers]);

  return <div className="relative h-full min-h-[350px] w-full bg-slate-900"><div ref={container} className="h-full min-h-[350px] w-full" /><span className="absolute bottom-7 left-3 z-[500] rounded bg-slate-950/90 px-2 py-1 text-[10px] text-slate-200">2D weather map · simulated forecast</span></div>;
}

export default function WeatherMap(props) {
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (ready || fallback) return undefined;
    const timeout = setTimeout(() => setFallback(true), 12000);
    return () => clearTimeout(timeout);
  }, [ready, fallback]);

  if (fallback) return <WeatherMapFallback {...props} />;
  return (
    <div className="relative h-full w-full">
      <MapBoundary onFailure={() => setFallback(true)}>
        <RealMaritimeMap {...props} onMapReady={() => setReady(true)} />
      </MapBoundary>
      <button type="button" onClick={() => setFallback(true)} className="absolute bottom-7 left-3 z-30 rounded border border-slate-700 bg-slate-950/90 px-2 py-1 text-[10px] text-slate-200 hover:border-amber-400">Switch to 2D map</button>
    </div>
  );
}

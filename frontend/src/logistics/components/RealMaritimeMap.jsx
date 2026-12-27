import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useMaritime, PORT_ANCHORAGES } from '../../context/MaritimeContext';
import { useAuth } from '../../context/AuthContext';
import ShipMovementController from './ShipMovementController';
import {
  haversineDistanceNm,
  haversineDistanceKm,
  calculateBearingDeg,
  bearingToCardinal,
  getProximityStatus,
  computeInterShipDistances,
  computeFleetDistanceMatrix,
  hasValidVesselPosition,
  routeAheadFromPosition
} from '../../utils/maritimeGeo';
import {
  Compass, Navigation, Anchor, Layers, Eye, ShieldAlert,
  Clock, Play, Pause, RotateCcw, Sliders, ChevronDown,
  Info, Maximize2, Minimize2, MapPin, Radio, AlertTriangle,
  CheckCircle2, ArrowUpRight, Crosshair, Wind, Waves, CloudRain,
  Share2, ArrowRight, Ruler, Award, Route, ShieldCheck, Activity, X,
  HelpCircle, BookOpen
} from 'lucide-react';
import RouteLegendModal from './shared/RouteLegendModal';

// MapLibre 6 resolves its worker relative to its module by default. Vite
// bundles that module into the app, so explicitly emit the worker as an asset.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

const escapeMapLabel = value => String(value ?? '').replace(/[&<>'"]/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  "'": '&#39;',
  '"': '&quot;',
}[character]));

const canonicalVesselId = value => {
  const id = String(value ?? '').trim().toUpperCase();
  if (/^V\d+$/.test(id)) return `VESSEL-${id.slice(1).padStart(3, '0')}`;
  return id;
};

const interpolateSimulationTimeline = (timeline, progress) => {
  if (!Array.isArray(timeline) || timeline.length === 0) return null;
  if (timeline.length === 1) return timeline[0].position;
  const boundedProgress = Math.min(1, Math.max(0, Number(progress) || 0));
  const durationMinutes = Number(timeline[timeline.length - 1].minutes) || 1;
  const elapsedMinutes = boundedProgress * durationMinutes;
  const nextIndex = timeline.findIndex(point => Number(point.minutes) >= elapsedMinutes);
  if (nextIndex <= 0) return timeline[0].position;
  const start = timeline[nextIndex - 1];
  const end = timeline[nextIndex];
  const segmentMinutes = Math.max(0.0001, Number(end.minutes) - Number(start.minutes));
  const ratio = Math.min(1, Math.max(0, (elapsedMinutes - Number(start.minutes)) / segmentMinutes));
  return [
    start.position[0] + (end.position[0] - start.position[0]) * ratio,
    start.position[1] + (end.position[1] - start.position[1]) * ratio,
  ];
};

const validRouteCoordinate = coordinate => Array.isArray(coordinate)
  && coordinate.length >= 2
  && Number.isFinite(Number(coordinate[0]))
  && Number.isFinite(Number(coordinate[1]));

const routeSegmentLength = (start, end) => {
  const latitude = ((Number(start[1]) + Number(end[1])) / 2) * Math.PI / 180;
  const longitudeDelta = (Number(end[0]) - Number(start[0])) * Math.cos(latitude);
  const latitudeDelta = Number(end[1]) - Number(start[1]);
  return Math.hypot(longitudeDelta, latitudeDelta);
};

const progressiveRouteCoordinates = (route, progress) => {
  const coordinates = (route || []).filter(validRouteCoordinate).map(point => point.map(Number));
  if (coordinates.length < 2) return [];
  const boundedProgress = Math.min(1, Math.max(0, Number(progress) || 0));
  if (boundedProgress >= 1) return coordinates;
  const lengths = coordinates.slice(1).map((point, index) => routeSegmentLength(coordinates[index], point));
  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  if (!totalLength || boundedProgress <= 0) return [coordinates[0], coordinates[0]];
  const targetLength = totalLength * boundedProgress;
  const revealed = [coordinates[0]];
  let travelled = 0;
  for (let index = 0; index < lengths.length; index += 1) {
    const segmentLength = lengths[index];
    if (travelled + segmentLength <= targetLength) {
      revealed.push(coordinates[index + 1]);
      travelled += segmentLength;
      continue;
    }
    const ratio = segmentLength ? (targetLength - travelled) / segmentLength : 0;
    revealed.push([
      coordinates[index][0] + (coordinates[index + 1][0] - coordinates[index][0]) * ratio,
      coordinates[index][1] + (coordinates[index + 1][1] - coordinates[index][1]) * ratio,
    ]);
    break;
  }
  return revealed.length >= 2 ? revealed : [coordinates[0], coordinates[0]];
};

const reconnectAvoidanceRoute = (maneuverRoute, navigationRoute) => {
  const maneuver = (maneuverRoute || []).filter(validRouteCoordinate).map(point => point.map(Number));
  const navigation = (navigationRoute || []).filter(validRouteCoordinate).map(point => point.map(Number));
  if (maneuver.length < 2 || navigation.length < 2) return maneuver;

  const reconnectIndex = Math.min(1, navigation.length - 1);
  const start = maneuver.at(-1);
  const previous = maneuver.at(-2);
  const reconnect = navigation[reconnectIndex];
  const following = navigation[Math.min(reconnectIndex + 1, navigation.length - 1)];
  const chord = routeSegmentLength(start, reconnect);
  const controlScale = Math.min(0.2, Math.max(0.06, chord ? 0.12 : 0.06));
  const controlOne = [
    start[0] + (start[0] - previous[0]) * Math.max(2, chord * controlScale / Math.max(routeSegmentLength(previous, start), 0.0001)),
    start[1] + (start[1] - previous[1]) * Math.max(2, chord * controlScale / Math.max(routeSegmentLength(previous, start), 0.0001)),
  ];
  const approachVector = following[0] === reconnect[0] && following[1] === reconnect[1]
    ? [reconnect[0] - navigation[0][0], reconnect[1] - navigation[0][1]]
    : [following[0] - reconnect[0], following[1] - reconnect[1]];
  const approachMagnitude = Math.max(Math.hypot(approachVector[0], approachVector[1]), 0.0001);
  const controlTwo = [
    reconnect[0] - (approachVector[0] / approachMagnitude) * chord * controlScale,
    reconnect[1] - (approachVector[1] / approachMagnitude) * chord * controlScale,
  ];
  const curve = Array.from({ length: 8 }, (_, index) => {
    const ratio = (index + 1) / 8;
    const inverse = 1 - ratio;
    return [
      inverse ** 3 * start[0] + 3 * inverse ** 2 * ratio * controlOne[0] + 3 * inverse * ratio ** 2 * controlTwo[0] + ratio ** 3 * reconnect[0],
      inverse ** 3 * start[1] + 3 * inverse ** 2 * ratio * controlOne[1] + 3 * inverse * ratio ** 2 * controlTwo[1] + ratio ** 3 * reconnect[1],
    ];
  });
  return [...maneuver, ...curve, ...navigation.slice(reconnectIndex + 1)];
};

const collisionRouteArrowImage = () => {
  const width = 28;
  const height = 20;
  const data = new Uint8Array(width * height * 4);
  for (let y = 2; y < height - 2; y += 1) {
    const halfHeight = (height - 4) / 2;
    const distanceFromCenter = Math.abs(y - (height - 1) / 2);
    const startX = 4;
    const endX = Math.round(width - 4 - (distanceFromCenter / halfHeight) * (width - 8));
    for (let x = startX; x <= endX; x += 1) {
      const index = (y * width + x) * 4;
      data[index] = 0;
      data[index + 1] = 255;
      data[index + 2] = 102;
      data[index + 3] = 245;
    }
  }
  return { width, height, data };
};

const buildForecastWeatherData = (forecastHours = 0) => {
  const hours = Math.max(0, Math.min(48, Number(forecastHours) || 0));
  const center = [88 + hours * 0.035, 8.5 - hours * 0.018];
  const intensity = 1 - hours * 0.0035;
  const rings = [
    { radius: 0.9, type: 'storm_eyewall' },
    { radius: 1.8, type: 'storm_gale' },
    { radius: 2.8, type: 'storm_squall' },
    { radius: 4.0, type: 'storm_outer' },
  ];
  const overlayFeatures = rings.map(ring => ({
    type: 'Feature',
    properties: { type: ring.type, forecastHours: hours },
    geometry: {
      type: 'Polygon',
      coordinates: [Array.from({ length: 49 }, (_, index) => {
        const angle = (index * 2 * Math.PI) / 48;
        return [
          center[0] + ring.radius * Math.cos(angle) * 1.15,
          center[1] + ring.radius * Math.sin(angle),
        ];
      })],
    },
  }));

  for (let spiral = 0; spiral < 3; spiral += 1) {
    const startAngle = (spiral * 2 * Math.PI) / 3 + hours * 0.025;
    const coordinates = Array.from({ length: 35 }, (_, index) => {
      const theta = startAngle + index * 0.24;
      const radius = 0.3 + (index / 34) * 3.6;
      return [
        center[0] + radius * Math.cos(theta) * 1.15,
        center[1] + radius * Math.sin(theta),
      ];
    });
    overlayFeatures.push({
      type: 'Feature',
      properties: { type: 'storm_spiral', forecastHours: hours },
      geometry: { type: 'LineString', coordinates },
    });
  }

  const ellipse = (offsetLon, offsetLat, radiusLon, radiusLat) => (
    Array.from({ length: 49 }, (_, index) => {
      const angle = (index * 2 * Math.PI) / 48;
      return [
        center[0] + offsetLon + radiusLon * Math.cos(angle),
        center[1] + offsetLat + radiusLat * Math.sin(angle),
      ];
    })
  );

  overlayFeatures.unshift(
    {
      type: 'Feature',
      properties: { type: 'cloud_cover', coverage: Math.round(72 - hours * 0.35) },
      geometry: { type: 'Polygon', coordinates: [ellipse(-0.45, 0.3, 4.8, 3.4)] },
    },
    {
      type: 'Feature',
      properties: { type: 'rain_band', intensity: Math.max(0.35, 0.88 - hours * 0.007) },
      geometry: { type: 'Polygon', coordinates: [ellipse(0.35, -0.2, 2.5, 1.7)] },
    },
  );

  [1.25, 2.15, 3.15].forEach((radius, index) => {
    overlayFeatures.push({
      type: 'Feature',
      properties: { type: 'wave_contour', height: Number((5.2 - index * 1.05 - hours * 0.018).toFixed(1)) },
      geometry: { type: 'LineString', coordinates: ellipse(0, 0, radius * 1.15, radius) },
    });
  });

  const windAngle = (112 + hours * 1.25) * (Math.PI / 180);
  for (let row = -2; row <= 2; row += 1) {
    for (let column = -2; column <= 2; column += 1) {
      const start = [center[0] + column * 1.25, center[1] + row * 1.05];
      overlayFeatures.push({
        type: 'Feature',
        properties: { type: 'wind_streamline', speed: Math.round(28.4 * intensity) },
        geometry: {
          type: 'LineString',
          coordinates: [
            start,
            [start[0] + Math.cos(windAngle) * 0.55, start[1] + Math.sin(windAngle) * 0.42],
          ],
        },
      });
    }
  }

  const heatmapFeatures = [];
  [
    [0, 1], [0.25, 0.97], [0.55, 0.9], [0.9, 0.82],
    [1.4, 0.72], [2.0, 0.62], [2.8, 0.5], [3.7, 0.38],
  ].forEach(([radius, weight], ringIndex) => {
    const samples = radius === 0 ? 1 : 8;
    for (let index = 0; index < samples; index += 1) {
      const angle = (index * 2 * Math.PI) / samples + ringIndex * 0.32;
      heatmapFeatures.push({
        type: 'Feature',
        properties: { weight: Math.max(0.2, weight * intensity), forecastHours: hours },
        geometry: {
          type: 'Point',
          coordinates: [
            center[0] + radius * Math.cos(angle) * 1.2,
            center[1] + radius * Math.sin(angle),
          ],
        },
      });
    }
  });

  return {
    center,
    overlays: { type: 'FeatureCollection', features: overlayFeatures },
    heatmap: { type: 'FeatureCollection', features: heatmapFeatures },
  };
};

export default function RealMaritimeMap({
  height = '100%',
  mode = 'command', // 'command'|'eta'|'delay'|'congestion'|'turnaround'|'anomaly'|'collision'|'weather'|'routes'|'future'|'whatif'|'decision'|'replay'
  onSelectVessel,
  onSelectPort,
  overrideVessels = null,
  overrideSelectedVesselId,
  overrideSelectedPortCode,
  showControls = true,
  customCenter = null,
  customZoom = null,
  customPitch = null,
  customBearing = null,
  cameraTrigger = 0,
  followVessel = false,
  simulatedRoute = null,
  onDelayPinClick = null,
  delayRiskLabel = 'Delay risk',
  onSelectBerth = null,
  onSelectAnchoredVessel = null,
  activeRoutesOverlay = null,
  selectedBerthId = null,
  customBerths = null,
  filterAvailableBerths = false,
  showNearbyCollisionRisks = true,
  collisionPair = null,
  collisionPairs = [],
  collisionSolution = null,
  collisionSimulation = null,
  collisionSimulationSafety = null,
  collisionSimulationProgress = 0,
  isManeuverEngaged = false,
  maneuverType = null,
  onEngageManeuver = null,
  onLocateCollision = null,
  activeCongestionSolution = null,
  onSelectCongestionBottleneck = null,
  onInitiateAllocation = null,
  onSwitchTo3DTwin = null,
  onSelectRoute = null,
  liveVesselTracking = null,
  routeSimulation = null,
  hideLiveVesselDuringSimulation = false,
  weatherForecast = null,
  focusSelectedVesselOnly = false,
  showRouteWeatherRisks = false,
  showRouteLegendRibbon = true,
  showRouteBadges = true
}) {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const markersRef = useRef({});
  const portMarkersRef = useRef({});
  const berthMarkersRef = useRef({});
  const waypointMarkersRef = useRef([]);
  const anchorageMarkersRef = useRef([]);
  const distanceMarkersRef = useRef([]);
  const routeBadgeMarkersRef = useRef([]);
  const collisionMarkersRef = useRef([]);
  const collisionSimulationMarkerRef = useRef(null);
  const collisionSimulationTargetMarkerRef = useRef(null);
  const congestionMarkersRef = useRef([]);
  const routeSimulationMarkerRef = useRef(null);

  const {
    vessels: contextVessels,
    ports,
    selectedVesselId,
    setSelectedVesselId,
    selectedVessel,
    selectedPortCode,
    setSelectedPortCode,
    selectedPort,
    setVesselVoyage,
    setVesselSpeed,
    setVesselCourse,
    selectVesselRoute,
    weather,
    digitalTwin,
    timeOffsetSeconds,
    aisStatus,
    mapLayers,
    toggleMapLayer,
    interShipDistances,
    fleetDistanceMatrix: contextFleetDistanceMatrix
  } = useMaritime();

  const vessels = Array.isArray(overrideVessels) ? overrideVessels : contextVessels;
  const fleetDistanceMatrix = useMemo(
    () => Array.isArray(overrideVessels) ? computeFleetDistanceMatrix(vessels) : contextFleetDistanceMatrix,
    [contextFleetDistanceMatrix, overrideVessels, vessels],
  );

  const { currentRole } = useAuth();

  const visibleSelectedVessel = vessels.find(vessel => String(vessel.id) === String(selectedVesselId))
    || vessels[0]
    || selectedVessel;
  const activeVessel = overrideSelectedVesselId
    ? (vessels.find(v => (
        canonicalVesselId(v.id) === canonicalVesselId(overrideSelectedVesselId) ||
        v.name === overrideSelectedVesselId
      )) || visibleSelectedVessel)
    : visibleSelectedVessel;

  const activePort = overrideSelectedPortCode
    ? (ports.find(p => p.code === overrideSelectedPortCode) || selectedPort)
    : selectedPort;

  const liveInterDistances = useMemo(() => {
    return computeInterShipDistances(activeVessel, vessels);
  }, [activeVessel, vessels]);

  const [baseLayer, setBaseLayer] = useState('SATELLITE'); // 'SATELLITE' | 'DARK'
  const [is3D, setIs3D] = useState(mode === 'congestion' || mode === 'turnaround');
  const [isFollowing, setIsFollowing] = useState(followVessel);

  useEffect(() => {
    setIsFollowing(followVessel);
  }, [followVessel]);
  const [layerDrawerOpen, setLayerDrawerOpen] = useState(false);
  const [voyageModalOpen, setVoyageModalOpen] = useState(false);
  const [tempOrigin, setTempOrigin] = useState(activeVessel.origin);
  const [tempDest, setTempDest] = useState(activeVessel.destination);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  useEffect(() => {
    setTempOrigin(activeVessel?.origin || ports[0]?.name || '');
    setTempDest(activeVessel?.destination || ports[1]?.name || '');
  }, [activeVessel?.id, activeVessel?.origin, activeVessel?.destination, ports]);

  // Live Overlays & Modals for Safe Routes & Inter-Ship Distances
  const [showDistanceOverlay, setShowDistanceOverlay] = useState(mode !== 'weather');
  const [showRouteSelector, setShowRouteSelector] = useState(false);
  const [showProximityPanel, setShowProximityPanel] = useState(false);
  const [matrixModalOpen, setMatrixModalOpen] = useState(false);
  const [routeToast, setRouteToast] = useState(null);
  const [showRouteLegend, setShowRouteLegend] = useState(false);

  const handleRouteSelect = useCallback((rId) => {
    if (onSelectRoute) {
      onSelectRoute(rId);
    }
    if (selectVesselRoute && activeVessel) {
      selectVesselRoute(activeVessel.id, rId);
    }
    const rObj = activeVessel.routeAlternatives?.find(r => r.id === rId);
    setRouteToast({
      title: rId === 'ROUTE_C' ? '★ SAFE & BEST ROUTE ENGAGED' : rId === 'ROUTE_D' ? '⚡ BEST SHORTEST ROUTE SELECTED' : 'ROUTE SELECTED & ACTIVE',
      message: `${activeVessel.name || 'Vessel'} steering course redirected to ${rObj?.name || rId}. Following waypoints to destination.`
    });
    setTimeout(() => setRouteToast(null), 5000);
  }, [selectVesselRoute, activeVessel, onSelectRoute]);

  // Default camera target based on page mode
  const getModeCameraConfig = useCallback(() => {
    if (customCenter && customZoom) {
      return { center: customCenter, zoom: customZoom, pitch: customPitch || 0 };
    }
    switch (mode) {
      case 'congestion':
      case 'turnaround':
        return { center: [activePort.lon, activePort.lat], zoom: 13.6, pitch: 56, bearing: 30 };
      case 'collision':
        return {
          center: Array.isArray(collisionPair?.coords)
            ? collisionPair.coords
            : [activeVessel.lon ?? activeVessel.longitude, activeVessel.lat ?? activeVessel.latitude],
          zoom: customZoom || 11.2,
          pitch: 48,
          bearing: 42,
        };
      case 'weather':
        return { center: [88.000, 8.500], zoom: 5.6, pitch: 32, bearing: 0 };
      case 'delay':
        return { center: [86.500, 7.800], zoom: 4.6, pitch: 52, bearing: 16 };
      case 'routes':
      case 'eta':
        return { center: [90.000, 7.000], zoom: 5.4, pitch: 28, bearing: 0 };
      case 'anomaly':
        return { center: [91.800, 6.800], zoom: 7.6, pitch: 42, bearing: 22 };
      default:
        return { center: [activeVessel.lon, activeVessel.lat], zoom: 6.5, pitch: 25, bearing: 15 };
    }
  }, [mode, activePort, activeVessel, collisionPair, customCenter, customZoom, customPitch]);

  // Reactive camera fly-to when cameraTrigger or customCenter/Zoom changes
  useEffect(() => {
    if (!map.current || !isMapLoaded || !customCenter) return;
    try {
      if (mode === 'weather') {
        const bounds = new maplibregl.LngLatBounds();
        // Include the complete storm envelope at both ends of the forecast.
        // This keeps the risk region visible even when a vessel's route is distant.
        for (const hour of [0, 48]) {
          const forecast = buildForecastWeatherData(hour);
          forecast.overlays.features.forEach(({ geometry }) => {
            const coordinates = geometry.type === 'Polygon' ? geometry.coordinates.flat() : geometry.coordinates;
            coordinates.forEach(point => bounds.extend(point));
          });
        }
        const { clientWidth, clientHeight } = map.current.getContainer();
        const padding = Math.max(12, Math.min(70, Math.floor(Math.min(clientWidth, clientHeight) * 0.1)));
        map.current.fitBounds(bounds, {
          padding,
          maxZoom: 6.8,
          pitch: customPitch ?? 45,
          bearing: customBearing ?? 15,
          duration: 1000,
        });
        return;
      }
      map.current.flyTo({
        center: customCenter,
        zoom: customZoom !== null && customZoom !== undefined ? customZoom : map.current.getZoom(),
        pitch: customPitch !== null && customPitch !== undefined ? customPitch : map.current.getPitch(),
        bearing: customBearing !== null && customBearing !== undefined ? customBearing : map.current.getBearing(),
        essential: true,
        speed: 1.4,
        curve: 1.42
      });
    } catch (err) {
      console.warn('Map flyTo animation failed:', err);
    }
  }, [customCenter, customZoom, customPitch, customBearing, cameraTrigger, isMapLoaded, mode]);

  // 1. Initialize MapLibre GL Map
  useEffect(() => {
    if (map.current) return;

    const initialCam = getModeCameraConfig();

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          'esri-satellite': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            attribution: '&copy; Esri World Imagery'
          },
          'carto-dark': {
            type: 'raster',
            tiles: [
              'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'
            ],
            tileSize: 256,
            attribution: '&copy; CartoDB'
          },
          'openseamap': {
            type: 'raster',
            tiles: [
              'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'
            ],
            tileSize: 256,
            attribution: '&copy; OpenSeaMap contributors'
          }
        },
        layers: [
          {
            id: 'base-dark',
            type: 'raster',
            source: 'carto-dark',
            minzoom: 0,
            maxzoom: 19,
            layout: { visibility: mode === 'weather' ? 'visible' : 'none' }
          },
          {
            id: 'base-satellite',
            type: 'raster',
            source: 'esri-satellite',
            minzoom: 0,
            maxzoom: 19
          },
          {
            id: 'marine-charts',
            type: 'raster',
            source: 'openseamap',
            minzoom: 2,
            maxzoom: 18,
            layout: { visibility: 'visible' },
            paint: { 'raster-opacity': 0.85 }
          }
        ]
      },
      center: initialCam.center,
      zoom: initialCam.zoom,
      pitch: initialCam.pitch,
      bearing: initialCam.bearing || 0,
      maxPitch: 70
    });

    map.current.on('load', () => {
      // ── Source: Real Navigational Shipping Lanes (TSS) ──
      map.current.addSource('shipping-lanes', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [
            // Malacca Strait TSS
            {
              type: 'Feature',
              properties: { name: 'Malacca Strait TSS Eastbound' },
              geometry: {
                type: 'LineString',
                coordinates: [
                  [103.852, 1.290],
                  [102.200, 2.100],
                  [100.500, 3.000],
                  [98.000, 4.500],
                  [95.300, 5.800]
                ]
              }
            },
            // Bay of Bengal to Colombo Shipping Corridor
            {
              type: 'Feature',
              properties: { name: 'Bay of Bengal Deepwater Corridor' },
              geometry: {
                type: 'LineString',
                coordinates: [
                  [95.300, 5.800],
                  [92.450, 6.214],
                  [88.500, 7.200],
                  [83.500, 8.500],
                  [80.271, 13.083]
                ]
              }
            },
            // Colombo Approaches Lane
            {
              type: 'Feature',
              properties: { name: 'Colombo Approach TSS' },
              geometry: {
                type: 'LineString',
                coordinates: [
                  [79.861, 6.927],
                  [80.000, 6.200],
                  [80.500, 5.900],
                  [81.500, 6.000]
                ]
              }
            }
          ]
        }
      });

      // Layer: Shipping Lanes Line
      map.current.addLayer({
        id: 'layer-shipping-lanes',
        type: 'line',
        source: 'shipping-lanes',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#00F0FF',
          'line-width': 1.8,
          'line-opacity': 0.45,
          'line-dasharray': [3, 2]
        }
      });

      // ── Source: Vessel Routes (Historical, Planned, Predicted, Deviation) ──
      map.current.addSource('vessel-routes', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
      if (!map.current.hasImage('collision-route-arrow')) {
        map.current.addImage('collision-route-arrow', collisionRouteArrowImage());
      }

      // 1. Historical Track (Blue Line)
      map.current.addLayer({
        id: 'route-history',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'history'],
        paint: {
          'line-color': '#0284C7',
          'line-width': 3.5,
          'line-opacity': 0.9
        }
      });

      // 2. Planned Route (Bright Cyan Line)
      map.current.addLayer({
        id: 'route-planned',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'planned'],
        paint: {
          'line-color': '#00F0FF',
          'line-width': 2.5,
          'line-opacity': 0.95
        }
      });

      // 3. Predicted Route (Dashed Gold Line)
      map.current.addLayer({
        id: 'route-predicted',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'predicted'],
        paint: {
          'line-color': '#F59E0B',
          'line-width': 2.5,
          'line-dasharray': [3, 2],
          'line-opacity': 0.95
        }
      });

      // 4. Trajectory Deviation (Red Line)
      map.current.addLayer({
        id: 'route-deviation',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'deviation'],
        paint: {
          'line-color': ['coalesce', ['get', 'riskColor'], '#00D9FF'],
          'line-width': 3.5,
          'line-opacity': 0.95
        }
      });

      // 4-Delay. Delay Mode Planned Route (Thin Dotted Line)
      map.current.addLayer({
        id: 'route-delay-planned',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'delay_planned'],
        paint: {
          'line-color': '#64748B',
          'line-width': 2.0,
          'line-dasharray': [2, 3],
          'line-opacity': 0.85
        }
      });

      // 4-Delay. Actual Travelled Route (Solid Cyan Line)
      map.current.addLayer({
        id: 'route-delay-actual',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'delay_actual'],
        paint: {
          'line-color': '#00F0FF',
          'line-width': 3.5,
          'line-opacity': 0.95
        }
      });

      // 4-Delay. Predicted Remaining Route (Dashed Sky Line)
      map.current.addLayer({
        id: 'route-delay-predicted',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'delay_predicted'],
        paint: {
          'line-color': '#38BDF8',
          'line-width': 2.8,
          'line-dasharray': [4, 2],
          'line-opacity': 0.9
        }
      });

      // 4-Delay. Delay Approach Zone (Glowing Red Halo)
      map.current.addLayer({
        id: 'route-delay-zone-glow',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'delay_zone'],
        paint: {
          'line-color': '#EF4444',
          'line-width': 12.0,
          'line-opacity': 0.65,
          'line-blur': 6.0
        }
      });

      // 4-Delay. Delay Approach Zone (Red Glowing Dashed Line)
      map.current.addLayer({
        id: 'route-delay-zone',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'delay_zone'],
        paint: {
          'line-color': '#EF4444',
          'line-width': 4.0,
          'line-dasharray': [3, 2],
          'line-opacity': 1.0
        }
      });

      // 4-Delay. Simulated Alternative Route Glow
      map.current.addLayer({
        id: 'route-delay-simulated-glow',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'delay_simulated'],
        paint: {
          'line-color': '#10B981',
          'line-width': 11,
          'line-opacity': 0.42,
          'line-blur': 5
        }
      });

      // 4-Delay. Simulated Alternative Route (Emerald Dashed Line)
      map.current.addLayer({
        id: 'route-delay-simulated',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'delay_simulated'],
        paint: {
          'line-color': '#10B981',
          'line-width': 5,
          'line-dasharray': [3, 2],
          'line-opacity': 1.0
        }
      });

      // 4b. Route C (AI Recommended - SAFE & BEST ROUTE) - Glowing Emerald Line
      map.current.addLayer({
        id: 'route-alt-c-glow',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'alt_c'],
        paint: {
          'line-color': '#22D3EE',
          'line-width': 8.0,
          'line-opacity': 0.4,
          'line-blur': 3.0
        }
      });

      map.current.addLayer({
        id: 'route-alt-c',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'alt_c'],
        paint: {
          'line-color': '#10B981',
          'line-width': 4.0,
          'line-opacity': 0.95
        }
      });

      // 4c. Active Selected Route Highlight (Luminous Cyan Pulsing Overlay)
      map.current.addLayer({
        id: 'route-active-highlight',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'active_route'],
        paint: {
          'line-color': '#00F0FF',
          'line-width': 4.5,
          'line-opacity': 1.0,
          'line-dasharray': [3, 2]
        }
      });

      // 4d. Active 4D route simulation trajectory (always dashed cyan)
      map.current.addLayer({
        id: 'route-4d-simulated-glow',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'route_simulated'],
        paint: {
          'line-color': '#00F0FF',
          'line-width': 8.0,
          'line-opacity': 0.25,
          'line-blur': 3.0
        }
      });

      map.current.addLayer({
        id: 'route-4d-simulated',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'route_simulated'],
        paint: {
          'line-color': '#00F0FF',
          'line-width': 3.5,
          'line-dasharray': [2, 2],
          'line-opacity': 1.0
        }
      });

      // 4e. Identified hazardous section of the current route (red)
      map.current.addLayer({
        id: 'route-risk-segment-glow',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'route_risk'],
        paint: {
          'line-color': '#EF4444',
          'line-width': 11.0,
          'line-opacity': 0.35,
          'line-blur': 5.0
        }
      });

      map.current.addLayer({
        id: 'route-risk-segment',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'route_risk'],
        paint: {
          'line-color': '#EF4444',
          'line-width': 4.0,
          'line-dasharray': [2, 1.5],
          'line-opacity': 0.95
        }
      });

      // 5. Alternative Route A (Direct / High Risk - Amber)
      map.current.addLayer({
        id: 'route-alt-a',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'alt_a'],
        paint: {
          'line-color': '#F59E0B',
          'line-width': 2.5,
          'line-dasharray': [2, 2],
          'line-opacity': 0.85
        }
      });

      // 6. Alternative Route B (South Loop - Blue)
      map.current.addLayer({
        id: 'route-alt-b',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'alt_b'],
        paint: {
          'line-color': '#38BDF8',
          'line-width': 2.5,
          'line-dasharray': [2, 2],
          'line-opacity': 0.85
        }
      });

      // 6b. Alternative Route D (Best Shortest Route - Luminous Cyan / Electric Blue)
      map.current.addLayer({
        id: 'route-alt-d-glow',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'alt_d'],
        paint: {
          'line-color': '#00F0FF',
          'line-width': 7.0,
          'line-opacity': 0.35,
          'line-blur': 3.0
        }
      });

      map.current.addLayer({
        id: 'route-alt-d',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'alt_d'],
        paint: {
          'line-color': '#00F0FF',
          'line-width': 3.5,
          'line-opacity': 0.95
        }
      });

      // 7. Collision Intersecting Vector (Red dashed)
      map.current.addLayer({
        id: 'route-collision',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision'],
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#EF4444'],
          'line-width': 3.5,
          'line-dasharray': [3, 2],
          'line-opacity': 1.0
        }
      });

      // Fleet CPA/TCPA pair vectors, colored by computed encounter severity.
      map.current.addLayer({
        id: 'route-collision-pairs',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_pair'],
        paint: {
          'line-color': ['coalesce', ['get', 'riskColor'], '#F59E0B'],
          'line-width': ['case', ['boolean', ['get', 'selected'], false], 3.5, 1.6],
          'line-dasharray': [2, 2],
          'line-opacity': ['case', ['boolean', ['get', 'selected'], false], 1, 0.62]
        }
      });

      map.current.addLayer({
        id: 'route-collision-selected-history',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_selected_history'],
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#38BDF8'],
          'line-width': 2.2,
          'line-opacity': 0.72
        }
      });

      map.current.addLayer({
        id: 'route-collision-selected-predicted',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_selected_predicted'],
        paint: {
          'line-color': '#EF4444',
          'line-width': 3,
          'line-dasharray': [3, 2],
          'line-opacity': 1
        }
      });

      // 7a-ghost. Averted Collision Hazard (Faint ghost track when solution is active)
      map.current.addLayer({
        id: 'route-collision-ghost',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_ghost'],
        paint: {
          'line-color': '#EF4444',
          'line-width': 3.2,
          'line-dasharray': [3, 2],
          'line-opacity': 0.9
        }
      });

      // 7a-target. Target Vessel Crossing Line (Stand-On Vessel Continuing Outbound)
      map.current.addLayer({
        id: 'route-collision-target',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_target'],
        paint: {
          'line-color': '#F87171',
          'line-width': 2.8,
          'line-dasharray': [3, 2],
          'line-opacity': 0.85
        }
      });

      // 7b. Safe Evasive Route Vector (Glowing Emerald Green)
      map.current.addLayer({
        id: 'route-collision-safe-glow',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_safe'],
        paint: {
          'line-color': ['case', ['==', ['get', 'safe'], true], '#00FF66', '#F59E0B'],
          'line-width': 9,
          'line-opacity': 0.42,
          'line-blur': 4.0
        }
      });

      map.current.addLayer({
        id: 'route-collision-safe',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_safe'],
        paint: {
          'line-color': ['case', ['==', ['get', 'safe'], true], '#00FF66', '#F59E0B'],
          'line-width': 5.0,
          'line-opacity': 1.0
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        }
      });

      map.current.addLayer({
        id: 'route-collision-safe-arrows',
        type: 'symbol',
        source: 'vessel-routes',
        filter: ['all', ['==', 'type', 'collision_safe'], ['==', 'safe', true]],
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 80,
          'icon-image': 'collision-route-arrow',
          'icon-size': 0.65,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-rotation-alignment': 'map',
        },
      });

      map.current.addLayer({
        id: 'route-collision-simulated-vessel-glow',
        type: 'circle',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_simulated_vessel'],
        paint: {
          'circle-radius': 13,
          'circle-color': '#10B981',
          'circle-opacity': 0.28,
          'circle-blur': 0.35,
        }
      });

      map.current.addLayer({
        id: 'route-collision-simulated-vessel',
        type: 'circle',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_simulated_vessel'],
        paint: {
          'circle-radius': 7,
          'circle-color': '#10B981',
          'circle-stroke-color': '#ECFDF5',
          'circle-stroke-width': 2,
          'circle-opacity': 1,
        }
      });

      // 7b-buffer. Safe CPA Buffer / Clearance Corridor (Mint Green)
      map.current.addLayer({
        id: 'route-collision-cpa-buffer',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'collision_cpa_buffer'],
        paint: {
          'line-color': '#34D399',
          'line-width': 2.2,
          'line-dasharray': [1, 2],
          'line-opacity': 0.95
        }
      });

      // 7c. Congestion Solution Alternative Route (Glowing Emerald / Gold)
      map.current.addLayer({
        id: 'route-congestion-solution-glow',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'congestion_solution'],
        paint: {
          'line-color': '#10B981',
          'line-width': 9.0,
          'line-opacity': 0.5,
          'line-blur': 4.0
        }
      });

      map.current.addLayer({
        id: 'route-congestion-solution',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'congestion_solution'],
        paint: {
          'line-color': '#10B981',
          'line-width': 4.5,
          'line-opacity': 1.0
        }
      });

      // 8. Congestion Intelligence Route Overlays (Cyan current, Gold alternative, Slate rejected)
      map.current.addLayer({
        id: 'route-congestion-current',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'congestion_current'],
        paint: {
          'line-color': '#00F0FF',
          'line-width': 3.5,
          'line-opacity': 0.95
        }
      });

      map.current.addLayer({
        id: 'route-congestion-alt',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'congestion_alt'],
        paint: {
          'line-color': '#EAB308',
          'line-width': 4.0,
          'line-dasharray': [3, 2],
          'line-opacity': 1.0
        }
      });

      map.current.addLayer({
        id: 'route-congestion-rejected',
        type: 'line',
        source: 'vessel-routes',
        filter: ['==', 'type', 'congestion_rejected'],
        paint: {
          'line-color': '#64748B',
          'line-width': 2.0,
          'line-dasharray': [1, 2],
          'line-opacity': 0.65
        }
      });

      // ── Source: Live Inter-Ship Distance Vectors ("show distance between each ships") ──
      map.current.addSource('inter-ship-distances', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });

      // Glowing halo blur line for collision hazard vectors
      map.current.addLayer({
        id: 'layer-inter-ship-collision-glow',
        type: 'line',
        source: 'inter-ship-distances',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['*', ['get', 'lineWidth'], 2.8],
          'line-blur': 4.5,
          'line-opacity': 0.75
        }
      });

      map.current.addLayer({
        id: 'layer-inter-ship-distance-lines',
        type: 'line',
        source: 'inter-ship-distances',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['get', 'lineWidth'],
          'line-dasharray': [3, 2],
          'line-opacity': 0.95
        }
      });

      // ── Source: Cyclone Storm Radar Vortex Heatmap (Panel 8) ──
      const stormCenter = [88.0, 8.5];
      const stormRings = [
        { radius: 0.4, type: 'storm_eye', color: '#070D1E', opacity: 0.1 },
        { radius: 0.9, type: 'storm_eyewall', color: '#EF4444', opacity: 0.75 },
        { radius: 1.8, type: 'storm_gale', color: '#F59E0B', opacity: 0.55 },
        { radius: 2.8, type: 'storm_squall', color: '#FBBF24', opacity: 0.35 },
        { radius: 4.0, type: 'storm_outer', color: '#10B981', opacity: 0.20 }
      ];

      const stormFeatures = stormRings.map(ring => ({
        type: 'Feature',
        properties: { type: ring.type, color: ring.color, opacity: ring.opacity },
        geometry: {
          type: 'Polygon',
          coordinates: [
            Array.from({ length: 33 }).map((_, i) => {
              const angle = (i * 2 * Math.PI) / 32;
              return [
                stormCenter[0] + ring.radius * Math.cos(angle) * 1.15,
                stormCenter[1] + ring.radius * Math.sin(angle)
              ];
            })
          ]
        }
      }));

      // Spiral Isobar lines wrapping into eye
      for (let s = 0; s < 3; s++) {
        const spiralCoords = [];
        const startAngle = (s * 2 * Math.PI) / 3;
        for (let t = 0; t <= 30; t++) {
          const theta = startAngle + t * 0.25;
          const r = 0.3 + (t / 30) * 3.6;
          spiralCoords.push([
            stormCenter[0] + r * Math.cos(theta) * 1.15,
            stormCenter[1] + r * Math.sin(theta)
          ]);
        }
        stormFeatures.push({
          type: 'Feature',
          properties: { type: 'storm_spiral' },
          geometry: { type: 'LineString', coordinates: spiralCoords }
        });
      }

      // Collision CPA reticle is initialized from the selected encounter and
      // updated whenever the operator selects a different vessel pair.
      if (Array.isArray(collisionPair?.coords)) {
        const [collisionLongitude, collisionLatitude] = collisionPair.coords;
        const radiusNm = Number(collisionPair.warningCpaNm || 2);
        const latitudeRadius = radiusNm / 60;
        const longitudeRadius = latitudeRadius / Math.max(0.2, Math.cos(collisionLatitude * Math.PI / 180));
        stormFeatures.push({
          type: 'Feature',
          properties: { type: 'cpa_risk_zone', riskColor: collisionPair.riskColor || '#EF4444' },
          geometry: {
            type: 'Polygon',
            coordinates: [Array.from({ length: 33 }, (_, index) => {
              const angle = (index * 2 * Math.PI) / 32;
              return [
                collisionLongitude + longitudeRadius * Math.cos(angle),
                collisionLatitude + latitudeRadius * Math.sin(angle),
              ];
            })],
          },
        });
      }

      // Trajectory Anomaly Target Reticle
      stormFeatures.push({
        type: 'Feature',
        properties: { type: 'anomaly_target_zone' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            Array.from({ length: 33 }).map((_, i) => {
              const angle = (i * 2 * Math.PI) / 32;
              const r = 0.15;
              return [91.800 + r * Math.cos(angle), 6.800 + r * Math.sin(angle)];
            })
          ]
        }
      });

      // ── Source: Weather Severity Risk Continuous Heatmap (Panel 8) ──
      const weatherHeatmapPoints = [
        // Cyclone Eye & Eyewall Core (Category 2, 55-65 kn, 6m waves)
        { lon: 88.000, lat: 8.500, w: 1.0 },
        { lon: 88.180, lat: 8.620, w: 0.98 },
        { lon: 87.820, lat: 8.380, w: 0.98 },
        { lon: 88.220, lat: 8.320, w: 0.95 },
        { lon: 87.720, lat: 8.680, w: 0.95 },
        { lon: 88.350, lat: 8.550, w: 0.92 },
        { lon: 87.650, lat: 8.450, w: 0.92 },
        // Severe Gale Ring (45-55 kn, 5.0m waves)
        { lon: 88.700, lat: 8.950, w: 0.88 },
        { lon: 87.300, lat: 8.050, w: 0.88 },
        { lon: 88.900, lat: 8.150, w: 0.85 },
        { lon: 87.100, lat: 8.850, w: 0.85 },
        { lon: 88.000, lat: 9.350, w: 0.82 },
        { lon: 88.000, lat: 7.650, w: 0.82 },
        // Gale Force Field (35-45 kn, 4.0m waves)
        { lon: 89.500, lat: 9.250, w: 0.72 },
        { lon: 86.500, lat: 7.750, w: 0.72 },
        { lon: 89.300, lat: 7.450, w: 0.70 },
        { lon: 86.700, lat: 9.550, w: 0.70 },
        { lon: 88.000, lat: 10.30, w: 0.65 },
        { lon: 88.000, lat: 6.700, w: 0.65 },
        // Outer Squall Band (25-35 kn, 3.0m waves)
        { lon: 90.600, lat: 9.600, w: 0.52 },
        { lon: 85.400, lat: 7.400, w: 0.52 },
        { lon: 90.100, lat: 6.700, w: 0.48 },
        { lon: 85.900, lat: 10.30, w: 0.48 },
        { lon: 91.600, lat: 8.500, w: 0.42 },
        { lon: 84.400, lat: 8.500, w: 0.42 },
        // Monsoon Swell Intersecting Bay of Bengal Maritime Shipping Corridor
        { lon: 92.450, lat: 6.214, w: 0.65 },
        { lon: 92.800, lat: 6.500, w: 0.60 },
        { lon: 91.500, lat: 6.000, w: 0.58 },
        { lon: 89.500, lat: 6.200, w: 0.62 },
        { lon: 87.500, lat: 6.400, w: 0.64 },
        { lon: 85.000, lat: 6.800, w: 0.58 },
        { lon: 83.500, lat: 7.500, w: 0.50 },
        { lon: 82.000, lat: 8.500, w: 0.42 },
        { lon: 80.800, lat: 10.50, w: 0.35 },
        { lon: 80.271, lat: 13.083, w: 0.25 }
      ];

      const initialForecastWeather = buildForecastWeatherData(0);
      map.current.addSource('weather-overlays', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [
            ...initialForecastWeather.overlays.features,
            ...stormFeatures.filter(feature => ['cpa_risk_zone', 'anomaly_target_zone'].includes(feature.properties?.type)),
          ],
        },
      });

      map.current.addSource('weather-severity-heatmap', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: weatherHeatmapPoints.map(point => ({
            type: 'Feature',
            properties: { weight: point.w },
            geometry: { type: 'Point', coordinates: [point.lon, point.lat] },
          })),
        },
      });

      map.current.addLayer({
        id: 'layer-weather-heatmap',
        type: 'heatmap',
        source: 'weather-severity-heatmap',
        layout: {
          'visibility': (mode === 'weather' || (mode === 'routes' && showRouteWeatherRisks)) ? 'visible' : 'none'
        },
        paint: {
          'heatmap-weight': ['get', 'weight'],
          'heatmap-intensity': 2.2,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0, 'rgba(0, 240, 255, 0)',
            0.15, 'rgba(16, 185, 129, 0.45)',
            0.35, 'rgba(234, 179, 8, 0.65)',
            0.6, 'rgba(249, 115, 22, 0.82)',
            0.8, 'rgba(239, 68, 68, 0.95)',
            1.0, 'rgba(168, 85, 247, 1)'
          ],
          'heatmap-radius': 55,
          'heatmap-opacity': (mode === 'weather' || (mode === 'routes' && showRouteWeatherRisks)) ? 0.65 : 0.0
        }
      });

      map.current.addLayer({
        id: 'layer-weather-cloud-cover',
        type: 'fill',
        source: 'weather-overlays',
        filter: ['==', 'type', 'cloud_cover'],
        layout: { visibility: mode === 'weather' && mapLayers?.precipitation !== false ? 'visible' : 'none' },
        paint: { 'fill-color': '#CBD5E1', 'fill-opacity': 0.1 },
      });
      map.current.addLayer({
        id: 'layer-weather-rainfall',
        type: 'fill',
        source: 'weather-overlays',
        filter: ['==', 'type', 'rain_band'],
        layout: { visibility: mode === 'weather' && mapLayers?.precipitation !== false ? 'visible' : 'none' },
        paint: { 'fill-color': '#38BDF8', 'fill-opacity': ['*', ['get', 'intensity'], 0.24] },
      });
      map.current.addLayer({
        id: 'layer-weather-wave-contours',
        type: 'line',
        source: 'weather-overlays',
        filter: ['==', 'type', 'wave_contour'],
        layout: { visibility: mode === 'weather' && mapLayers?.waves !== false ? 'visible' : 'none' },
        paint: { 'line-color': '#67E8F9', 'line-width': 1.4, 'line-dasharray': [3, 2], 'line-opacity': 0.68 },
      });
      map.current.addLayer({
        id: 'layer-weather-wind-streamlines',
        type: 'line',
        source: 'weather-overlays',
        filter: ['==', 'type', 'wind_streamline'],
        layout: { visibility: mode === 'weather' && mapLayers?.wind !== false ? 'visible' : 'none' },
        paint: { 'line-color': '#FDE68A', 'line-width': 1.8, 'line-opacity': 0.72 },
      });

      // Storm Heatmap Rings Fill (Strictly scoped to Weather Mode only)
      map.current.addLayer({
        id: 'layer-storm-outer',
        type: 'fill',
        source: 'weather-overlays',
        filter: ['==', 'type', 'storm_outer'],
        layout: { visibility: (mode === 'weather' || (mode === 'routes' && showRouteWeatherRisks)) ? 'visible' : 'none' },
        paint: { 'fill-color': '#10B981', 'fill-opacity': 0.20 }
      });
      map.current.addLayer({
        id: 'layer-storm-squall',
        type: 'fill',
        source: 'weather-overlays',
        filter: ['==', 'type', 'storm_squall'],
        layout: { visibility: (mode === 'weather' || (mode === 'routes' && showRouteWeatherRisks)) ? 'visible' : 'none' },
        paint: { 'fill-color': '#FBBF24', 'fill-opacity': 0.35 }
      });
      map.current.addLayer({
        id: 'layer-storm-gale',
        type: 'fill',
        source: 'weather-overlays',
        filter: ['==', 'type', 'storm_gale'],
        layout: { visibility: (mode === 'weather' || (mode === 'routes' && showRouteWeatherRisks)) ? 'visible' : 'none' },
        paint: { 'fill-color': '#F59E0B', 'fill-opacity': 0.55 }
      });
      map.current.addLayer({
        id: 'layer-storm-eyewall',
        type: 'fill',
        source: 'weather-overlays',
        filter: ['==', 'type', 'storm_eyewall'],
        layout: { visibility: (mode === 'weather' || (mode === 'routes' && showRouteWeatherRisks)) ? 'visible' : 'none' },
        paint: { 'fill-color': '#EF4444', 'fill-opacity': 0.80 }
      });

      // Storm Spiral Isobars (Strictly scoped to Weather Mode only)
      map.current.addLayer({
        id: 'layer-storm-spirals',
        type: 'line',
        source: 'weather-overlays',
        filter: ['==', 'type', 'storm_spiral'],
        layout: { visibility: mode === 'weather' ? 'visible' : 'none' },
        paint: {
          'line-color': '#EF4444',
          'line-width': 2,
          'line-dasharray': [4, 2],
          'line-opacity': 0.85
        }
      });

      // CPA Collision Risk Reticle
      map.current.addLayer({
        id: 'layer-cpa-risk',
        type: 'fill',
        source: 'weather-overlays',
        filter: ['==', 'type', 'cpa_risk_zone'],
        layout: { visibility: mode === 'collision' ? 'visible' : 'none' },
        paint: {
          'fill-color': ['coalesce', ['get', 'riskColor'], '#EF4444'],
          'fill-opacity': ['case', ['boolean', ['get', 'selected'], false], 0.34, 0.16],
        }
      });
      map.current.addLayer({
        id: 'layer-cpa-risk-line',
        type: 'line',
        source: 'weather-overlays',
        filter: ['==', 'type', 'cpa_risk_zone'],
        layout: { visibility: mode === 'collision' ? 'visible' : 'none' },
        paint: {
          'line-color': ['coalesce', ['get', 'riskColor'], '#FF0055'],
          'line-width': ['case', ['boolean', ['get', 'selected'], false], 3.2, 1.8],
          'line-dasharray': ['case', ['boolean', ['get', 'selected'], false], ['literal', [1, 0]], ['literal', [2, 2]]],
        }
      });

      // Anomaly Target Reticle
      map.current.addLayer({
        id: 'layer-anomaly-target',
        type: 'line',
        source: 'weather-overlays',
        filter: ['==', 'type', 'anomaly_target_zone'],
        layout: { visibility: (mode === 'anomaly' || mode === 'command') ? 'visible' : 'none' },
        paint: { 'line-color': '#EF4444', 'line-width': 2.5, 'line-dasharray': [3, 2] }
      });

      // NOTE: Heatmap is strictly scoped to Weather Page Only (Panel 8).
      // Non-weather pages (congestion, routes, command, etc.) do NOT show heatmaps.

      // ── Source: Port Anchorage Waiting Zones (Outer, Eastern, Western) ──
      map.current.addSource('port-anchorages', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: []
        }
      });

      map.current.addLayer({
        id: 'layer-anchorage-fill',
        type: 'fill',
        source: 'port-anchorages',
        paint: {
          'fill-color': [
            'match',
            ['get', 'congestionLevel'],
            'High', '#EF4444',
            'Medium', '#F59E0B',
            '#00F0FF'
          ],
          'fill-opacity': 0.18
        }
      });

      map.current.addLayer({
        id: 'layer-anchorage-line',
        type: 'line',
        source: 'port-anchorages',
        paint: {
          'line-color': [
            'match',
            ['get', 'congestionLevel'],
            'High', '#EF4444',
            'Medium', '#F59E0B',
            '#00F0FF'
          ],
          'line-width': 2.2,
          'line-dasharray': [4, 2],
          'line-opacity': 0.95
        }
      });

      // Keep decision-support overlays above the normal route network.
      ['route-risk-segment-glow', 'route-risk-segment', 'route-4d-simulated-glow', 'route-4d-simulated'].forEach(layerId => {
        if (map.current?.getLayer(layerId)) map.current.moveLayer(layerId);
      });

      setIsMapLoaded(true);
      if (map.current) {
        map.current.resize();
      }
    });

    const handleResize = () => {
      if (map.current) map.current.resize();
    };
    window.addEventListener('resize', handleResize);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && mapContainer.current) {
      resizeObserver = new ResizeObserver(() => {
        if (map.current) map.current.resize();
      });
      resizeObserver.observe(mapContainer.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      if (resizeObserver) resizeObserver.disconnect();
      setIsMapLoaded(false);

      Object.values(markersRef.current).forEach(m => {
        try { m.remove(); } catch (e) {}
      });
      markersRef.current = {};

      Object.values(portMarkersRef.current).forEach(m => {
        try { m.remove(); } catch (e) {}
      });
      portMarkersRef.current = {};

      Object.values(berthMarkersRef.current).forEach(m => {
        try { m.remove(); } catch (e) {}
      });
      berthMarkersRef.current = {};

      waypointMarkersRef.current.forEach(m => {
        try { m.remove(); } catch (e) {}
      });
      waypointMarkersRef.current = [];

      anchorageMarkersRef.current.forEach(m => {
        try { m.remove(); } catch (e) {}
      });
      anchorageMarkersRef.current = [];

      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, []);

  // Layer Visibility sync
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    try {
      if (map.current.getLayer('base-satellite')) {
        map.current.setLayoutProperty(
          'base-satellite',
          'visibility',
          (mapLayers?.satellite !== false && baseLayer === 'SATELLITE') ? 'visible' : 'none'
        );
      }
      if (map.current.getLayer('marine-charts')) {
        map.current.setLayoutProperty(
          'marine-charts',
          'visibility',
          (mapLayers?.marineChart !== false) ? 'visible' : 'none'
        );
      }
      if (map.current.getLayer('layer-shipping-lanes')) {
        map.current.setLayoutProperty(
          'layer-shipping-lanes',
          'visibility',
          (mapLayers?.shippingRoutes !== false) ? 'visible' : 'none'
        );
      }
      if (map.current.getLayer('layer-anchorage-fill')) {
        map.current.setLayoutProperty(
          'layer-anchorage-fill',
          'visibility',
          (mapLayers?.anchorages !== false) ? 'visible' : 'none'
        );
      }
      if (map.current.getLayer('layer-anchorage-line')) {
        map.current.setLayoutProperty(
          'layer-anchorage-line',
          'visibility',
          (mapLayers?.anchorages !== false) ? 'visible' : 'none'
        );
      }
      // Weather remains available to route planning when explicitly requested.
      if (map.current.getLayer('layer-weather-heatmap')) {
        const showWeatherHeatmap = (mode === 'weather' || (mode === 'routes' && showRouteWeatherRisks)) && (mapLayers?.weatherHeatmap !== false);
        map.current.setLayoutProperty(
          'layer-weather-heatmap',
          'visibility',
          showWeatherHeatmap ? 'visible' : 'none'
        );
        map.current.setPaintProperty(
          'layer-weather-heatmap',
          'heatmap-opacity',
          showWeatherHeatmap ? (mode === 'routes' ? 0.65 : 0.85) : 0.0
        );
      }
      const stormLayers = ['layer-storm-outer', 'layer-storm-squall', 'layer-storm-gale', 'layer-storm-eyewall', 'layer-storm-spirals'];
      stormLayers.forEach(lyrId => {
        if (map.current.getLayer(lyrId)) {
          const showStorm = (mode === 'weather' || (mode === 'routes' && showRouteWeatherRisks)) && mapLayers?.storms !== false;
          map.current.setLayoutProperty(lyrId, 'visibility', showStorm ? 'visible' : 'none');
        }
      });
      const weatherDetailLayers = [
        ['layer-weather-cloud-cover', mapLayers?.precipitation !== false],
        ['layer-weather-rainfall', mapLayers?.precipitation !== false],
        ['layer-weather-wave-contours', mapLayers?.waves !== false],
        ['layer-weather-wind-streamlines', mapLayers?.wind !== false],
      ];
      weatherDetailLayers.forEach(([layerId, enabled]) => {
        if (map.current.getLayer(layerId)) {
          map.current.setLayoutProperty(layerId, 'visibility', mode === 'weather' && enabled ? 'visible' : 'none');
        }
      });
    } catch (e) {}
  }, [mapLayers, baseLayer, isMapLoaded, mode, showRouteWeatherRisks]);

  // Advance the existing storm and risk-heatmap sources through forecast time.
  // This is a deterministic 4D overlay update; it does not alter live AIS state.
  useEffect(() => {
    if (!map.current || !isMapLoaded || mode !== 'weather' || !weatherForecast) return;
    const forecastData = buildForecastWeatherData(weatherForecast.hours);
    try {
      map.current.getSource('weather-overlays')?.setData(forecastData.overlays);
      map.current.getSource('weather-severity-heatmap')?.setData(forecastData.heatmap);
    } catch (e) {}
  }, [isMapLoaded, mode, weatherForecast?.hours]);

  // Keep every displayed open-sea collision warning zone at its pair's bounded
  // CPA/risk focus. The selected pair receives the stronger reticle treatment.
  useEffect(() => {
    if (!map.current || !isMapLoaded || mode !== 'collision' || !Array.isArray(collisionPair?.coords)) return;
    const pairs = [collisionPair, ...collisionPairs.filter(pair => pair?.id !== collisionPair?.id)];
    const features = pairs.flatMap(pair => {
      const position = pair?.coords || pair?.collisionPosition;
      if (!validRouteCoordinate(position)) return [];
      const [longitude, latitude] = position.map(Number);
      const radiusNm = Math.max(0.1, Number(pair.warningCpaNm || collisionPair.warningCpaNm || 2));
      const latitudeRadius = radiusNm / 60;
      const longitudeRadius = latitudeRadius / Math.max(0.2, Math.cos(latitude * Math.PI / 180));
      const coordinates = Array.from({ length: 33 }, (_, index) => {
        const angle = (index * 2 * Math.PI) / 32;
        return [
          longitude + longitudeRadius * Math.cos(angle),
          latitude + latitudeRadius * Math.sin(angle),
        ];
      });
      return [{
        type: 'Feature',
        properties: {
          type: 'cpa_risk_zone',
          encounterId: pair.id,
          riskColor: pair.riskColor || '#EF4444',
          selected: pair.id === collisionPair.id,
        },
        geometry: { type: 'Polygon', coordinates: [coordinates] },
      }];
    });
    try {
      map.current.getSource('weather-overlays')?.setData({
        type: 'FeatureCollection',
        features,
      });
    } catch (error) {
      // The map may be changing styles; the next selected-pair update retries.
    }
  }, [
    isMapLoaded,
    mode,
    collisionPair?.id,
    collisionPair?.coords?.[0],
    collisionPair?.coords?.[1],
    collisionPair?.warningCpaNm,
    collisionPair?.riskColor,
    collisionPairs,
  ]);

  // 1b. Update Port Anchorage Waiting Zones (Polygons & Floating Telemetry Labels)
  useEffect(() => {
    if (!map.current || !isMapLoaded || !map.current.getSource('port-anchorages')) return;

    anchorageMarkersRef.current.forEach(m => {
      try { m.remove(); } catch (e) {}
    });
    anchorageMarkersRef.current = [];

    const portCode = activePort?.code || 'LKCMB';
    const anchorages = PORT_ANCHORAGES[portCode] || PORT_ANCHORAGES['LKCMB'] || [];

    const features = anchorages.map(a => ({
      type: 'Feature',
      properties: {
        id: a.id,
        name: a.name,
        type: a.type,
        capacity: a.capacity,
        occupied: a.occupied,
        congestionLevel: a.congestionLevel
      },
      geometry: {
        type: 'Polygon',
        coordinates: [a.coords]
      }
    }));

    try {
      map.current.getSource('port-anchorages').setData({
        type: 'FeatureCollection',
        features
      });
    } catch (e) {}

    // Floating badges for each anchorage area
    if (mode === 'congestion' || mode === 'turnaround' || mode === 'command') {
      anchorages.forEach(a => {
        const el = document.createElement('div');
        el.className = 'pointer-events-none select-none';
        el.innerHTML = `
          <div class="px-2.5 py-1 rounded-lg bg-[#070D1E]/95 border ${a.congestionLevel === 'High' ? 'border-red-500/80 text-red-400' : 'border-amber-500/80 text-amber-400'} text-[9px] font-mono font-bold shadow-2xl flex flex-col items-center backdrop-blur text-center">
            <span class="flex items-center gap-1 uppercase tracking-wider font-extrabold text-white">
              <span>⚓</span> ${a.name}
            </span>
            <span class="text-[8px] text-slate-300 mt-0.5">
              Occ: <strong class="${a.congestionLevel === 'High' ? 'text-red-400' : 'text-amber-400'}">${a.occupied}/${a.capacity} Ships</strong> • ${a.depthM}m Depth • ${a.type}
            </span>
          </div>
        `;
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat(a.center)
          .addTo(map.current);
        anchorageMarkersRef.current.push(marker);
      });
    }
  }, [activePort?.code, isMapLoaded, mode]);

  // 2. Update Map Routes GeoJSON whenever selected vessel or mode changes
  useEffect(() => {
    if (!map.current || !isMapLoaded || !map.current.getSource('vessel-routes')) return;

    const features = [];

    // History (Blue line) dynamically anchored to active vessel position
    if (mode !== 'collision' && activeVessel.history && activeVessel.history.length > 0) {
      const histCoords = [...activeVessel.history];
      const last = histCoords[histCoords.length - 1];
      if (!last || Math.hypot(last[0] - activeVessel.lon, last[1] - activeVessel.lat) > 0.0001) {
        histCoords.push([activeVessel.lon, activeVessel.lat]);
      }
      if (histCoords.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'history' },
          geometry: { type: 'LineString', coordinates: histCoords }
        });
      }
    }

    // Delay routes are always derived from the selected vessel. This keeps the
    // travelled, planned, predicted and risk overlays synchronized on ship change.
    if (mode === 'delay') {
      const currentPosition = [Number(activeVessel.lon), Number(activeVessel.lat)];
      const destination = Array.isArray(activeVessel.destCoords)
        ? activeVessel.destCoords.map(Number)
        : (activeVessel.plannedRoute?.at(-1) || currentPosition);
      const plannedRoute = routeAheadFromPosition(
        activeVessel.plannedRoute?.length ? activeVessel.plannedRoute : activeVessel.predictedRoute,
        currentPosition,
        destination,
      );
      const predictedRoute = routeAheadFromPosition(
        activeVessel.predictedRoute?.length ? activeVessel.predictedRoute : plannedRoute,
        currentPosition,
        destination,
      );
      const travelledRoute = [...(activeVessel.history || []), currentPosition]
        .filter(point => Array.isArray(point) && point.length >= 2 && point.every(value => Number.isFinite(Number(value))));

      if (plannedRoute.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'delay_planned', vesselId: activeVessel.id },
          geometry: { type: 'LineString', coordinates: plannedRoute },
        });
      }
      if (travelledRoute.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'delay_actual', vesselId: activeVessel.id },
          geometry: { type: 'LineString', coordinates: travelledRoute },
        });
      }
      if (predictedRoute.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'delay_predicted', vesselId: activeVessel.id },
          geometry: { type: 'LineString', coordinates: predictedRoute },
        });

        const riskStart = Math.max(0, Math.floor((predictedRoute.length - 1) * 0.45));
        const delayRiskRoute = predictedRoute.slice(riskStart);
        if (delayRiskRoute.length > 1) {
          features.push({
            type: 'Feature',
            properties: { type: 'delay_zone', vesselId: activeVessel.id },
            geometry: { type: 'LineString', coordinates: delayRiskRoute },
          });
        }
      }

      // 5. Simulated Alternative Route (Emerald Dashed Line) - if active in digital twin sandbox
      if (simulatedRoute && simulatedRoute.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'delay_simulated' },
          geometry: {
            type: 'LineString',
            coordinates: simulatedRoute
          }
        });
      }
    } else if (mode !== 'collision') {
      // Planned Route (Bright cyan line) dynamically starting at active vessel position (only if still en route)
      if (!activeVessel.isArrived && activeVessel.plannedRoute && activeVessel.plannedRoute.length > 0) {
        const plannedCoords = [
          [activeVessel.lon, activeVessel.lat],
          ...activeVessel.plannedRoute.filter(p => Math.hypot(p[0] - activeVessel.lon, p[1] - activeVessel.lat) > 0.005)
        ];
        if (plannedCoords.length > 1) {
          features.push({
            type: 'Feature',
            properties: { type: 'planned' },
            geometry: { type: 'LineString', coordinates: plannedCoords }
          });
        }
      }

      // Predicted Route (Dashed orange line) (only if still en route)
      if (!activeVessel.isArrived && activeVessel.predictedRoute && activeVessel.predictedRoute.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'predicted' },
          geometry: { type: 'LineString', coordinates: activeVessel.predictedRoute }
        });
      }
    }

    // Congestion Intelligence Multi-Route Overlays (Cyan current, Gold alternative, Slate rejected)
    if (activeRoutesOverlay) {
      if (activeRoutesOverlay.currentRoute && activeRoutesOverlay.currentRoute.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'congestion_current' },
          geometry: { type: 'LineString', coordinates: activeRoutesOverlay.currentRoute }
        });
      }
      if (activeRoutesOverlay.alternativeRoute && activeRoutesOverlay.alternativeRoute.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'congestion_alt' },
          geometry: { type: 'LineString', coordinates: activeRoutesOverlay.alternativeRoute }
        });
      }
      if (activeRoutesOverlay.rejectedRoute && activeRoutesOverlay.rejectedRoute.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'congestion_rejected' },
          geometry: { type: 'LineString', coordinates: activeRoutesOverlay.rejectedRoute }
        });
      }
    }

    // Deviation Route (Red line)
    if (activeVessel.deviationRoute && (mode === 'anomaly' || mode === 'command')) {
      features.push({
        type: 'Feature',
        properties: { type: 'deviation' },
        geometry: { type: 'LineString', coordinates: activeVessel.deviationRoute }
      });
    }

    // Route Optimization risk sections are derived from the current route geometry.
    if ((mode === 'routes' || mode === 'weather') && activeRoutesOverlay?.riskSegments?.length) {
      activeRoutesOverlay.riskSegments.forEach((segment, index) => {
        if (!segment?.coordinates || segment.coordinates.length < 2) return;
        features.push({
          type: 'Feature',
          properties: { type: 'route_risk', id: segment.id || `route-risk-${index}`, name: segment.name || 'Identified route risk' },
          geometry: { type: 'LineString', coordinates: segment.coordinates }
        });
      });
    }

    // The simulated track is an independent overlay and never replaces live AIS state.
    if ((mode === 'routes' || mode === 'weather') && routeSimulation?.active && routeSimulation?.routeCoordinates?.length > 1) {
      features.push({
        type: 'Feature',
        properties: { type: 'route_simulated', name: routeSimulation.routeName || '4D simulated trajectory' },
        geometry: { type: 'LineString', coordinates: routeSimulation.routeCoordinates }
      });
    }

    // Alternative Routes for Route Optimization mode ("Indicate safe, best route and select route so ship goes that way")
    if (activeRoutesOverlay?.routes && activeRoutesOverlay.routes.length > 0) {
      activeRoutesOverlay.routes.forEach(r => {
        if (!r.coordinates || r.coordinates.length < 2) return;
        const typeKey = r.id === 'ROUTE_C' ? 'alt_c' : r.id === 'ROUTE_A' ? 'alt_a' : r.id === 'ROUTE_D' ? 'alt_d' : 'alt_b';
        features.push({
          type: 'Feature',
          properties: { type: typeKey, name: r.name, id: r.id, isSafeBest: r.id === 'ROUTE_C', isShortest: r.id === 'ROUTE_D' },
          geometry: { type: 'LineString', coordinates: r.coordinates }
        });
      });

      // Highlight the route the ship is actively sailing along with luminous glowing track
      const activeSelectedRouteId = liveVesselTracking?.routeId || activeVessel.activeRouteId || 'ROUTE_C';
      const activeRouteItem = activeRoutesOverlay.routes.find(r => r.id === activeSelectedRouteId);
      if (mode !== 'routes' && activeRouteItem && activeRouteItem.coordinates && activeRouteItem.coordinates.length > 1) {
        features.push({
          type: 'Feature',
          properties: { type: 'active_route', name: activeRouteItem.name },
          geometry: { type: 'LineString', coordinates: activeRouteItem.coordinates }
        });
      }
    } else if (
      mode !== 'collision'
      && activeVessel.routeAlternatives
      && (mode === 'routes' || mode === 'weather' || mode === 'command' || showRouteSelector)
    ) {
      const altC = activeVessel.routeAlternatives.find(r => r.id === 'ROUTE_C');
      const altA = activeVessel.routeAlternatives.find(r => r.id === 'ROUTE_A');
      const altD = activeVessel.routeAlternatives.find(r => r.id === 'ROUTE_D');
      const altB = activeVessel.routeAlternatives.find(r => r.id === 'ROUTE_B');

      // Safe & Best Route C static visual example
      if (altC) {
        features.push({
          type: 'Feature',
          properties: { type: 'alt_c', name: altC.name, isSafeBest: true },
          geometry: { type: 'LineString', coordinates: altC.coords }
        });
      }
      // Current Baseline Route A
      if (altA) {
        features.push({
          type: 'Feature',
          properties: { type: 'alt_a', name: altA.name, isCurrent: true },
          geometry: { type: 'LineString', coordinates: altA.coords }
        });
      }
      // Best Shortest Route D (Minimum Distance)
      if (altD) {
        features.push({
          type: 'Feature',
          properties: { type: 'alt_d', name: altD.name, isShortest: true },
          geometry: { type: 'LineString', coordinates: altD.coords }
        });
      }
      if (altB) {
        features.push({
          type: 'Feature',
          properties: { type: 'alt_b', name: altB.name, isSafeBest: false },
          geometry: { type: 'LineString', coordinates: altB.coords }
        });
      }

      // Highlight the route the ship is actively sailing along
      const activeRouteId = activeVessel.activeRouteId || 'ROUTE_C';
      const activeObj = activeVessel.routeAlternatives.find(r => r.id === activeRouteId);
      if (activeObj && activeObj.coords) {
        features.push({
          type: 'Feature',
          properties: { type: 'active_route', name: activeObj.name },
          geometry: { type: 'LineString', coordinates: activeObj.coords }
        });
      }
    }

    // Collision Intersecting Vectors & Safe Evasive Trajectory for Collision Risk mode
    if (mode === 'collision') {
      collisionPairs.forEach(encounter => {
        if (encounter.id === collisionPair?.id) return;
        if (!Array.isArray(encounter.ownPosition) || !Array.isArray(encounter.targetPosition) || !Array.isArray(encounter.collisionPosition)) return;
        features.push({
          type: 'Feature',
          properties: {
            type: 'collision_pair',
            encounterId: encounter.id,
            risk: encounter.risk,
            riskColor: encounter.riskColor,
            selected: false,
          },
          geometry: {
            type: 'MultiLineString',
            coordinates: [
              [encounter.ownPosition, encounter.collisionPosition],
              [encounter.targetPosition, encounter.collisionPosition],
            ],
          },
        });
      });

      const activeEncounter = collisionPair;
      if (activeEncounter?.coords && activeEncounter?.vesselACoords && activeEncounter?.vesselBCoords) {
        const vACoords = activeEncounter.vesselACoords;

        const configuredNavigationRoute = (
          activeEncounter.vesselACurrentRoute
          || activeEncounter.vesselAPredictedRoute
          || []
        ).filter(validRouteCoordinate).map(point => point.map(Number));
        const currentNavigationRoute = configuredNavigationRoute.length > 1
          && routeSegmentLength(vACoords, configuredNavigationRoute[0]) < 0.001
          ? configuredNavigationRoute
          : [vACoords, ...configuredNavigationRoute];
        if (currentNavigationRoute.length > 1) {
          features.push({
            type: 'Feature',
            properties: {
              type: 'collision_selected_predicted',
              label: activeEncounter.alert === 'SAFE' ? 'CURRENT NAVIGATION PATH' : 'COLLISION RISK PATH',
              riskColor: activeEncounter.alert === 'SAFE' ? '#00D9FF' : '#EF4444',
            },
            geometry: { type: 'LineString', coordinates: currentNavigationRoute },
          });
        }
        const targetPredictedRoute = (activeEncounter.vesselBPredictedRoute || [])
          .filter(validRouteCoordinate)
          .map(point => point.map(Number));
        if (targetPredictedRoute.length > 1) {
          features.push({
            type: 'Feature',
            properties: {
              type: 'collision_target',
              label: 'TARGET COLLISION PATH',
            },
            geometry: { type: 'LineString', coordinates: targetPredictedRoute },
          });
        }

        if (collisionSolution || (isManeuverEngaged && collisionSimulation)) {
          const displayedSolution = isManeuverEngaged && collisionSimulation
            ? collisionSimulation
            : collisionSolution;
          const routeCanRender = collisionSimulationSafety?.validCoordinates === true
            && collisionSimulationSafety?.startsAtLivePosition === true;
          const routeIsVerifiedSafe = collisionSimulationSafety?.passesSafetyChecks === true;
          const calculatedManeuver = displayedSolution?.projectedTrajectory?.length > 1
            ? displayedSolution.projectedTrajectory
            : [];
          // Render the exact sampled trajectory used for CPA/TCPA. Appending
          // or smoothing it against another route would make the map disagree
          // with the simulation report.
          const completeSafestRoute = routeCanRender ? calculatedManeuver : [];
          const revealedSafestRoute = progressiveRouteCoordinates(
            completeSafestRoute,
            isManeuverEngaged ? collisionSimulationProgress : 1,
          );
          if (revealedSafestRoute.length > 1) {
            features.push({
              type: 'Feature',
              properties: {
                type: 'collision_safe',
                label: isManeuverEngaged ? 'SIMULATED SOLUTION ROUTE' : 'SELECTED SOLUTION ROUTE',
                safe: routeIsVerifiedSafe,
                preview: !isManeuverEngaged,
              },
              geometry: { type: 'LineString', coordinates: revealedSafestRoute },
            });
          }

          const simulatedPosition = interpolateSimulationTimeline(
            collisionSimulation?.projectedTimeline,
            collisionSimulationProgress,
          );
          if (simulatedPosition) {
            features.push({
              type: 'Feature',
              properties: {
                type: 'collision_simulated_vessel',
                label: `${activeEncounter.vesselAName || activeEncounter.vesselA || 'Selected vessel'} - SIMULATED`,
                progress: collisionSimulationProgress,
              },
              geometry: { type: 'Point', coordinates: simulatedPosition },
            });
          }

          const simulatedTargetPosition = interpolateSimulationTimeline(
            collisionSimulation?.targetProjectedTimeline,
            collisionSimulationProgress,
          );
          if (simulatedTargetPosition) {
            features.push({
              type: 'Feature',
              properties: {
                type: 'collision_simulated_target',
                label: `${activeEncounter.vesselBName || activeEncounter.vesselB || 'Target vessel'} - PREDICTED`,
                progress: collisionSimulationProgress,
              },
              geometry: { type: 'Point', coordinates: simulatedTargetPosition },
            });
          }

        }
      }
    }

    // Congestion Solution Alternative Route (Glowing Emerald Line to Galle LKGAQ)
    if (mode === 'congestion' && activeRoutesOverlay?.alternativeRoute) {
      features.push({
        type: 'Feature',
        properties: { type: 'congestion_solution', label: 'AI Mitigation: Galle Diversion' },
        geometry: {
          type: 'LineString',
          coordinates: activeRoutesOverlay.alternativeRoute
        }
      });
    }

    try {
      map.current.getSource('vessel-routes').setData({
        type: 'FeatureCollection',
        features
      });
    } catch (e) {}
  }, [activeVessel, mode, vessels, isMapLoaded, activeRoutesOverlay, collisionPair, collisionPairs, collisionSolution, collisionSimulation, collisionSimulationSafety, collisionSimulationProgress, isManeuverEngaged, liveVesselTracking?.routeId, routeSimulation, simulatedRoute]);

  // 2b. Inter-Ship Dynamic Distance Vectors & Floating Midpoint Badges ("show distance between each ships")
  useEffect(() => {
    if (!map.current || !isMapLoaded || !map.current.getSource('inter-ship-distances')) return;

    distanceMarkersRef.current.forEach(m => {
      try { m.remove(); } catch (e) {}
    });
    distanceMarkersRef.current = [];

    if (!showDistanceOverlay || !activeVessel) {
      try {
        map.current.getSource('inter-ship-distances').setData({
          type: 'FeatureCollection',
          features: []
        });
      } catch (e) {}
      return;
    }

    const activeLat = activeVessel.lat !== undefined ? activeVessel.lat : activeVessel.latitude;
    const activeLon = activeVessel.lon !== undefined ? activeVessel.lon : activeVessel.longitude;

    if (activeLat === undefined || activeLon === undefined) return;

    // 1. Dynamic distances from active vessel to closest fleet vessels (if in proximity)
    const neighborDistances = computeInterShipDistances(activeVessel, vessels);
    const lineFeatures = [];
    const connectedPairs = new Set();

    // Show vectors for closest vessels to the active vessel (within 25 NM)
    const activeNeighbors = neighborDistances
      .filter(item => item.distNm <= 25.0)
      .slice(0, 3);

    activeNeighbors.forEach((item, idx) => {
      const otherVessel = item.vessel;
      const otherLat = otherVessel.lat !== undefined ? otherVessel.lat : otherVessel.latitude;
      const otherLon = otherVessel.lon !== undefined ? otherVessel.lon : otherVessel.longitude;

      if (otherLat === undefined || otherLon === undefined) return;

      const pairKey = [activeVessel.id, otherVessel.id].sort().join('--');
      connectedPairs.add(pairKey);

      const isCritical = item.distNm <= 1.0;
      const isCaution = item.distNm <= 2.5;
      const lineColor = isCritical ? '#EF4444' : (isCaution ? '#F59E0B' : '#00F0FF');
      const lineWidth = isCritical ? 3.4 : (isCaution ? 2.2 : 1.4);

      lineFeatures.push({
        type: 'Feature',
        properties: {
          color: lineColor,
          lineWidth,
          otherName: otherVessel.name,
          distNm: item.distNm
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [activeLon, activeLat],
            [otherLon, otherLat]
          ]
        }
      });

      // Midpoint badge: render for closest vessel or collision risk
      if (idx === 0 || isCritical || isCaution) {
        const midLon = (activeLon + otherLon) / 2;
        const midLat = (activeLat + otherLat) / 2;

        const el = document.createElement('div');
        el.className = 'pointer-events-auto select-none cursor-pointer';
        el.innerHTML = `
          <div class="px-2 py-0.5 rounded-full bg-[#070D1E]/95 border ${isCritical ? 'border-2 border-red-500 text-red-300 shadow-[0_0_16px_rgba(239,68,68,0.9)] animate-pulse' : (isCaution ? 'border border-amber-500 text-amber-300 shadow-xl' : 'border border-cyan-500/70 text-cyan-300')} text-[8px] font-mono font-bold shadow-2xl flex items-center gap-1.5 backdrop-blur hover:scale-110 transition-transform">
            <span class="text-slate-400">↔</span>
            <span class="text-white">${otherVessel.name.split(' ')[0]}:</span>
            <strong class="${isCritical ? 'text-red-300 font-black' : 'text-cyan-200'}">${item.distNm} NM</strong>
            <span class="text-slate-400 text-[7px]">(${item.distKm} km)</span>
            ${isCritical ? '<span class="text-red-300 font-extrabold text-[7px] bg-red-950 px-1 rounded border border-red-500/50">CPA ALERT</span>' : ''}
          </div>
        `;

        el.addEventListener('click', (e) => {
          e.stopPropagation();
          setSelectedVesselId(otherVessel.id);
        });

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([midLon, midLat])
          .addTo(map.current);

        distanceMarkersRef.current.push(marker);
      }
    });

    // 2. Comprehensive Pairwise Collision Risk for all nearby ships (Port Congestion, Collision Risk, & General Proximity)
    const shouldCheckFleetCollisions = mode === 'collision' || mode === 'congestion' || showNearbyCollisionRisks;
    if (shouldCheckFleetCollisions) {
      for (let i = 0; i < vessels.length; i++) {
        for (let j = i + 1; j < vessels.length; j++) {
          const v1 = vessels[i];
          const v2 = vessels[j];
          if (v1.id === activeVessel.id || v2.id === activeVessel.id) continue;

          const v1Lat = v1.lat !== undefined ? v1.lat : v1.latitude;
          const v1Lon = v1.lon !== undefined ? v1.lon : v1.longitude;
          const v2Lat = v2.lat !== undefined ? v2.lat : v2.latitude;
          const v2Lon = v2.lon !== undefined ? v2.lon : v2.longitude;

          if (v1Lat === undefined || v1Lon === undefined || v2Lat === undefined || v2Lon === undefined) continue;

          const distNm = haversineDistanceNm(v1Lat, v1Lon, v2Lat, v2Lon);
          // Show close proximity and collision risks for vessels within 3.0 NM
          if (distNm > 3.0) continue;

          const pairKey = [v1.id, v2.id].sort().join('--');
          if (connectedPairs.has(pairKey)) continue;
          connectedPairs.add(pairKey);

          const isCritical = distNm <= 1.0;
          const isCaution = distNm <= 2.5;
          const lineColor = isCritical ? '#EF4444' : '#F59E0B';
          const lineWidth = isCritical ? 3.2 : 1.8;

          lineFeatures.push({
            type: 'Feature',
            properties: {
              color: lineColor,
              lineWidth,
              distNm
            },
            geometry: {
              type: 'LineString',
              coordinates: [
                [v1Lon, v1Lat],
                [v2Lon, v2Lat]
              ]
            }
          });

          const midLon = (v1Lon + v2Lon) / 2;
          const midLat = (v1Lat + v2Lat) / 2;

          const el = document.createElement('div');
          el.className = 'pointer-events-auto select-none cursor-pointer';
          el.innerHTML = `
            <div class="px-2 py-0.5 rounded-full bg-[#070D1E]/95 border ${isCritical ? 'border-2 border-red-500 text-red-300 shadow-[0_0_16px_rgba(239,68,68,0.9)] animate-pulse' : 'border border-amber-500 text-amber-300 shadow-xl'} text-[8px] font-mono font-bold flex items-center gap-1.5 backdrop-blur hover:scale-110 transition-transform">
              <span>${isCritical ? '🚨' : '⚠️'}</span>
              <span class="text-white font-semibold">${v1.name.split(' ')[0]} ↔ ${v2.name.split(' ')[0]}:</span>
              <strong class="${isCritical ? 'text-red-300 font-black' : 'text-amber-300'}">${distNm.toFixed(2)} NM</strong>
              ${isCritical ? '<span class="text-red-200 font-black text-[7px] bg-red-950 px-1 py-0.2 rounded border border-red-500/50">CPA RISK</span>' : '<span class="text-amber-400 text-[7px]">NEARBY</span>'}
            </div>
          `;

          el.addEventListener('click', (e) => {
            e.stopPropagation();
            setSelectedVesselId(v1.id);
            if (map.current) {
              map.current.flyTo({ center: [midLon, midLat], zoom: 14.2, pitch: 52, duration: 1000 });
            }
          });

          const marker = new maplibregl.Marker({ element: el })
            .setLngLat([midLon, midLat])
            .addTo(map.current);

          distanceMarkersRef.current.push(marker);
        }
      }
    }

    try {
      map.current.getSource('inter-ship-distances').setData({
        type: 'FeatureCollection',
        features: lineFeatures
      });
    } catch (e) {}
  }, [vessels, activeVessel, showDistanceOverlay, isMapLoaded, setSelectedVesselId, mode, showNearbyCollisionRisks]);

  // 2c. Safe & Best Route Map Markers and Interactive Selection Badges ("indicate safe, best route and select route so ship goes that way")
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    routeBadgeMarkersRef.current.forEach(m => {
      try { m.remove(); } catch (e) {}
    });
    routeBadgeMarkersRef.current = [];

    if (!showRouteBadges || !activeVessel.routeAlternatives || (mode !== 'routes' && mode !== 'weather' && mode !== 'command' && !showRouteSelector)) {
      return;
    }

    const routesToBadge = (activeRoutesOverlay?.routes && activeRoutesOverlay.routes.length > 0)
      ? activeRoutesOverlay.routes.map(r => ({
          id: r.id,
          name: r.name,
          coords: r.coordinates,
          distanceNm: parseInt(r.distance) || 798,
          eta: r.eta || '2d 3h',
          weather: r.weatherRisk || (r.id === 'ROUTE_C' ? 'Low' : 'High'),
          isSafeBest: r.id === 'ROUTE_C',
          isCurrent: r.id === 'ROUTE_A',
          isShortest: r.id === 'ROUTE_D'
        }))
      : (activeVessel.routeAlternatives || []);

    routesToBadge.forEach(route => {
      if (!route.coords || route.coords.length < 2) return;
      const midIndex = Math.floor(route.coords.length / 2);
      const midCoord = route.coords[midIndex];

      const isSafe = !!route.isSafeBest || route.id === 'ROUTE_C';
      const isCurrent = !!route.isCurrent || route.id === 'ROUTE_A';
      const isShortest = !!route.isShortest || route.id === 'ROUTE_D';
      const activeRouteId = liveVesselTracking?.routeId || activeVessel.activeRouteId || 'ROUTE_C';
      const isSelected = activeRouteId === route.id;

      const el = document.createElement('div');
      el.className = 'pointer-events-auto select-none cursor-pointer';
      el.innerHTML = `
        <div class="px-2.5 py-1 rounded-lg ${
          isSafe
            ? (isSelected ? 'bg-emerald-950/95 border-2 border-emerald-400 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.8)]' : 'bg-[#070D1E]/95 border border-emerald-500/80 text-emerald-300 hover:border-emerald-400')
            : isCurrent
            ? (isSelected ? 'bg-amber-950/95 border-2 border-amber-400 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.6)]' : 'bg-[#070D1E]/95 border border-amber-600/70 text-amber-300 hover:border-amber-400')
            : isShortest
            ? (isSelected ? 'bg-cyan-950/95 border-2 border-cyan-400 text-cyan-200 shadow-[0_0_14px_rgba(0,240,255,0.7)]' : 'bg-[#070D1E]/95 border border-cyan-500/80 text-cyan-300 hover:border-cyan-400')
            : (isSelected ? 'bg-sky-950/95 border-2 border-sky-400 text-sky-200' : 'bg-[#070D1E]/95 border border-slate-700 text-slate-300 hover:border-sky-400')
        } text-[9px] font-mono font-bold shadow-2xl flex flex-col items-center backdrop-blur transition-transform hover:scale-105">
          <div class="flex items-center gap-1.5 uppercase tracking-wider">
            ${isSafe ? '<span class="text-emerald-400 font-extrabold flex items-center gap-0.5">★ SAFE ROUTE</span>' : isCurrent ? '<span class="text-amber-400 font-extrabold flex items-center gap-0.5">⚓ CURRENT ROUTE</span>' : isShortest ? '<span class="text-[#00F0FF] font-extrabold flex items-center gap-0.5">⚡ BEST SHORTEST</span>' : '<span class="text-sky-400">🔄 SOUTH BYPASS</span>'}
            ${isSelected ? '<span class="px-1.5 py-0.2 rounded bg-[#00F0FF] text-black text-[7px] font-black animate-pulse">ACTIVE</span>' : '<span class="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[7px] hover:bg-[#00F0FF] hover:text-black">SELECT</span>'}
          </div>
          <div class="text-[8px] text-slate-300 mt-0.5 flex items-center gap-1.5">
            <span>${route.distanceNm || 798} NM</span>
            <span>•</span>
            <span>ETA ${route.eta || '2d 3h'}</span>
            <span>•</span>
            <span class="${isSafe ? 'text-emerald-400 font-bold' : (route.weather === 'High' ? 'text-red-400' : 'text-amber-400')}">${isSafe ? 'Zero Cyclone Risk' : isCurrent ? 'Squall Eyewall' : isShortest ? 'Opposing Gale' : 'Clearance'}</span>
          </div>
        </div>
      `;

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        handleRouteSelect(route.id);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat(midCoord)
        .addTo(map.current);

      routeBadgeMarkersRef.current.push(marker);
    });
  }, [activeVessel?.activeRouteId, activeVessel?.routeAlternatives, isMapLoaded, mode, showRouteSelector, showRouteBadges, handleRouteSelect, activeRoutesOverlay, liveVesselTracking?.routeId]);

  // 2d. Interactive Route Line Clicking on Map Canvas ("we can select the route so that ships goes that way")
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    const layerRouteMap = [
      { layerId: 'route-alt-c', routeId: 'ROUTE_C' },
      { layerId: 'route-alt-c-glow', routeId: 'ROUTE_C' },
      { layerId: 'route-alt-a', routeId: 'ROUTE_A' },
      { layerId: 'route-alt-d', routeId: 'ROUTE_D' },
      { layerId: 'route-alt-d-glow', routeId: 'ROUTE_D' },
      { layerId: 'route-alt-b', routeId: 'ROUTE_B' },
      { layerId: 'route-planned', routeId: activeVessel?.activeRouteId || 'ROUTE_C' }
    ];

    const cleanups = [];

    layerRouteMap.forEach(({ layerId, routeId }) => {
      if (!map.current.getLayer(layerId)) return;

      const clickHandler = (e) => {
        if (e.originalEvent) e.originalEvent.stopPropagation();
        handleRouteSelect(routeId);
      };

      const enterHandler = () => {
        if (map.current) map.current.getCanvas().style.cursor = 'pointer';
      };

      const leaveHandler = () => {
        if (map.current) map.current.getCanvas().style.cursor = '';
      };

      map.current.on('click', layerId, clickHandler);
      map.current.on('mouseenter', layerId, enterHandler);
      map.current.on('mouseleave', layerId, leaveHandler);

      cleanups.push(() => {
        if (map.current) {
          try {
            map.current.off('click', layerId, clickHandler);
            map.current.off('mouseenter', layerId, enterHandler);
            map.current.off('mouseleave', layerId, leaveHandler);
          } catch (err) {}
        }
      });
    });

    return () => {
      cleanups.forEach(fn => fn());
    };
  }, [isMapLoaded, activeVessel?.activeRouteId, handleRouteSelect]);

  // 3. Render Real Port Markers & Origin / Destination Badges
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const canvasContainer = map.current.getCanvasContainer();

    ports.forEach(port => {
      const portKey = `port-${port.code}`;
      let markerObj = portMarkersRef.current[portKey];
      const markerElement = markerObj ? markerObj.getElement() : null;
      const isAttached = markerElement && canvasContainer && canvasContainer.contains(markerElement);

      if (!markerObj || !isAttached) {
        if (markerObj) {
          try { markerObj.remove(); } catch (e) {}
        }

        const el = document.createElement('div');
        el.className = 'cursor-pointer group flex flex-col items-center select-none';
        el.innerHTML = `
          <div class="w-6 h-6 rounded-full bg-[#0B132B]/95 border ${port.status === 'CONGESTED' ? 'border-[#EF4444] text-[#EF4444]' : 'border-[#00F0FF] text-[#00F0FF]'} flex items-center justify-center text-[10px] shadow-2xl group-hover:scale-125 transition-transform">
            ⚓
          </div>
          <span class="text-[9px] font-mono font-bold text-white bg-black/85 px-1.5 py-0.5 rounded shadow mt-0.5 whitespace-nowrap border border-slate-700">
            ${port.name} <span class="${port.status === 'CONGESTED' ? 'text-red-400' : 'text-emerald-400'} text-[7px]">● ${port.congestion}</span>
          </span>
        `;

        el.addEventListener('click', () => {
          setSelectedPortCode(port.code);
          if (onSelectPort) onSelectPort(port);
        });

        markerObj = new maplibregl.Marker({ element: el })
          .setLngLat([port.lon, port.lat])
          .addTo(map.current);

        portMarkersRef.current[portKey] = markerObj;
      }
    });

    // Origin & Destination Floating Badges on the Map
    waypointMarkersRef.current.forEach(m => {
      try { m.remove(); } catch (e) {}
    });
    waypointMarkersRef.current = [];

    // Delay markers follow the selected vessel and its configured voyage.
    if (mode === 'delay') {
      const currentPosition = [Number(activeVessel.lon), Number(activeVessel.lat)];
      const originPosition = Array.isArray(activeVessel.originCoords)
        ? activeVessel.originCoords
        : activeVessel.history?.[0] || currentPosition;
      const destinationPosition = Array.isArray(activeVessel.destCoords)
        ? activeVessel.destCoords
        : activeVessel.plannedRoute?.at(-1) || currentPosition;
      const predictedRoute = routeAheadFromPosition(
        activeVessel.predictedRoute?.length ? activeVessel.predictedRoute : activeVessel.plannedRoute,
        currentPosition,
        destinationPosition,
      );
      const delayPosition = predictedRoute[Math.min(predictedRoute.length - 1, Math.max(0, Math.floor(predictedRoute.length * 0.55)))]
        || currentPosition;

      const originEl = document.createElement('div');
      originEl.className = 'flex flex-col items-center pointer-events-none select-none';
      originEl.innerHTML = `
        <div class="w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-white shadow-[0_0_15px_rgba(16,185,129,0.9)]"></div>
        <span class="text-[10px] font-mono font-black text-white bg-black/85 border border-emerald-500/60 px-2 py-0.5 rounded shadow mt-1">
          ${escapeMapLabel(activeVessel.origin || 'Voyage origin')}
        </span>
      `;
      const originMarker = new maplibregl.Marker({ element: originEl, offset: [0, -10] })
        .setLngLat(originPosition)
        .addTo(map.current);
      waypointMarkersRef.current.push(originMarker);

      const delaySimulationActive = Array.isArray(simulatedRoute) && simulatedRoute.length > 1;
      if (!delaySimulationActive) {
      const delayEl = document.createElement('div');
      delayEl.className = 'flex flex-col items-center cursor-pointer select-none group pointer-events-auto transition-transform hover:scale-110';
      delayEl.innerHTML = `
        <div class="relative flex items-center justify-center">
          <div class="absolute w-10 h-10 rounded-full border-2 border-red-500 animate-ping opacity-75"></div>
          <div class="w-6 h-6 rounded-full bg-red-600 border-2 border-white shadow-[0_0_24px_rgba(239,68,68,1)] flex items-center justify-center text-[11px] text-white font-black group-hover:bg-rose-500 transition-colors">
            !
          </div>
        </div>
        <div class="px-2.5 py-1 rounded-lg bg-[#070D1E]/95 border-2 border-red-500/90 shadow-[0_0_20px_rgba(239,68,68,0.4)] mt-1.5 whitespace-nowrap flex flex-col items-center backdrop-blur group-hover:border-[#00F0FF] transition-all">
          <div class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
            <span class="text-[10px] font-mono font-black text-red-300 tracking-wider">${escapeMapLabel(delayRiskLabel).toUpperCase()}</span>
          </div>
          <span class="text-[8px] font-mono text-slate-300">${escapeMapLabel(activeVessel.name)} • ${Number(activeVessel.speed || 0).toFixed(1)} kn • route to ${escapeMapLabel(activeVessel.destination)}</span>
        </div>
      `;
      delayEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onDelayPinClick) onDelayPinClick();
      });
      const delayMarker = new maplibregl.Marker({ element: delayEl, offset: [0, -10] })
        .setLngLat(delayPosition)
        .addTo(map.current);
      waypointMarkersRef.current.push(delayMarker);
      }

      const destinationEl = document.createElement('div');
      destinationEl.className = 'flex flex-col items-center cursor-pointer select-none group pointer-events-auto';
      destinationEl.innerHTML = `
        <div class="w-5 h-5 rounded-full bg-[#0B132B]/95 border-2 border-amber-400 text-amber-300 flex items-center justify-center text-[10px] shadow-[0_0_15px_rgba(245,158,11,0.5)] group-hover:scale-125 transition-transform">
          ⚓
        </div>
        <span class="text-[10px] font-mono font-black text-white bg-black/85 border border-amber-500/60 px-2 py-0.5 rounded shadow mt-1 whitespace-nowrap flex items-center gap-1">
          <span class="text-amber-400">●</span> ${escapeMapLabel(activeVessel.destination || 'Destination')}
        </span>
      `;
      destinationEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const destinationPort = ports.find(port => port.name === activeVessel.destination || activeVessel.destination?.includes(port.name));
        if (destinationPort) {
          setSelectedPortCode(destinationPort.code);
          if (onSelectPort) onSelectPort(destinationPort);
        }
      });
      const destinationMarker = new maplibregl.Marker({ element: destinationEl, offset: [0, -10] })
        .setLngLat(destinationPosition)
        .addTo(map.current);
      waypointMarkersRef.current.push(destinationMarker);
    } else if (activeVessel && activeVessel.originCoords && activeVessel.destCoords) {
      // Origin Badge
      const origEl = document.createElement('div');
      origEl.className = 'pointer-events-none select-none';
      origEl.innerHTML = `
        <div class="px-2.5 py-1 rounded-md bg-[#070D1E]/95 border border-[#00F0FF]/80 text-[#00F0FF] text-[9px] font-mono font-bold shadow-2xl flex items-center gap-1.5 backdrop-blur">
          <span class="w-1.5 h-1.5 rounded-full bg-[#00F0FF] animate-pulse"></span>
          Origin: ${activeVessel.origin}
        </div>
      `;
      const origMarker = new maplibregl.Marker({ element: origEl, offset: [0, -25] })
        .setLngLat(activeVessel.originCoords)
        .addTo(map.current);
      waypointMarkersRef.current.push(origMarker);

      // Destination Badge
      const isDestReached = !!activeVessel.isArrived || (activeVessel.progressRatio !== undefined && activeVessel.progressRatio >= 0.995);
      const destEl = document.createElement('div');
      destEl.className = 'pointer-events-none select-none';
      destEl.innerHTML = `
        <div class="px-2.5 py-1 rounded-md ${isDestReached ? 'bg-emerald-950/95 border-2 border-emerald-400 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.5)]' : 'bg-[#070D1E]/95 border border-emerald-500/80 text-emerald-400 shadow-2xl'} text-[9px] font-mono font-bold flex items-center gap-1.5 backdrop-blur">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 ${isDestReached ? 'animate-ping' : 'animate-pulse'}"></span>
          Destination: ${activeVessel.destination} ${isDestReached ? '(✓ REACHED)' : ''}
        </div>
      `;
      const destMarker = new maplibregl.Marker({ element: destEl, offset: [0, -25] })
        .setLngLat(activeVessel.destCoords)
        .addTo(map.current);
      waypointMarkersRef.current.push(destMarker);
    }

    // ── Mode === 'routes': Add Prominent Source (Departure) & Destination (Arrival) Map Pins ──
    if (mode === 'routes' && activeRoutesOverlay?.routes && activeRoutesOverlay.routes.length > 0) {
      const activeSelectedRouteId = liveVesselTracking?.routeId || activeVessel?.activeRouteId || 'ROUTE_C';
      const activeRouteItem = activeRoutesOverlay.routes.find(r => r.id === activeSelectedRouteId) || activeRoutesOverlay.routes[0];

      if (activeRouteItem && Array.isArray(activeRouteItem.coordinates) && activeRouteItem.coordinates.length >= 2) {
        const sourceCoord = activeRouteItem.coordinates[0];
        const destCoord = activeRouteItem.coordinates[activeRouteItem.coordinates.length - 1];

        const srcLon = (Array.isArray(sourceCoord) && sourceCoord[0] != null) ? Number(sourceCoord[0]) : 0;
        const srcLat = (Array.isArray(sourceCoord) && sourceCoord[1] != null) ? Number(sourceCoord[1]) : 0;
        const dstLon = (Array.isArray(destCoord) && destCoord[0] != null) ? Number(destCoord[0]) : 0;
        const dstLat = (Array.isArray(destCoord) && destCoord[1] != null) ? Number(destCoord[1]) : 0;

        // 1. SOURCE (Departure Port) Pin
        const srcEl = document.createElement('div');
        srcEl.className = 'flex flex-col items-center pointer-events-auto select-none group cursor-pointer z-30';
        srcEl.innerHTML = `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-8 h-8 rounded-full border-2 border-emerald-400 animate-ping opacity-60"></div>
            <div class="w-6 h-6 rounded-full bg-emerald-600 border-2 border-white flex items-center justify-center text-white text-[10px] font-black shadow-[0_0_16px_rgba(16,185,129,0.9)] group-hover:scale-110 transition-transform">
              ⚓
            </div>
          </div>
          <div class="px-2 py-0.5 rounded-lg bg-[#070D1E]/95 border-2 border-emerald-400/90 shadow-2xl mt-1 whitespace-nowrap flex flex-col items-center backdrop-blur">
            <div class="flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span class="text-[8.5px] font-mono font-black text-emerald-300 uppercase tracking-wider">SOURCE: ${activeRoutesOverlay.originPort || 'DEPARTURE'}</span>
            </div>
            <span class="text-[7.5px] font-mono text-slate-300 font-bold">${srcLon.toFixed(2)}°E, ${srcLat.toFixed(2)}°N</span>
          </div>
        `;
        srcEl.addEventListener('click', (e) => {
          e.stopPropagation();
          if (map.current) map.current.flyTo({ center: sourceCoord, zoom: 10, duration: 800 });
        });
        const srcMarker = new maplibregl.Marker({ element: srcEl, offset: [0, -10] })
          .setLngLat(sourceCoord)
          .addTo(map.current);
        waypointMarkersRef.current.push(srcMarker);

        // 2. DESTINATION (Arrival Port) Pin
        const dstEl = document.createElement('div');
        dstEl.className = 'flex flex-col items-center pointer-events-auto select-none group cursor-pointer z-30';
        dstEl.innerHTML = `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-8 h-8 rounded-full border-2 border-cyan-400 animate-ping opacity-60"></div>
            <div class="w-6 h-6 rounded-full bg-[#00F0FF] border-2 border-white flex items-center justify-center text-slate-950 text-[10px] font-black shadow-[0_0_16px_rgba(0,240,255,0.9)] group-hover:scale-110 transition-transform">
              🏁
            </div>
          </div>
          <div class="px-2 py-0.5 rounded-lg bg-[#070D1E]/95 border-2 border-cyan-400/90 shadow-2xl mt-1 whitespace-nowrap flex flex-col items-center backdrop-blur">
            <div class="flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-[#00F0FF] animate-pulse"></span>
              <span class="text-[8.5px] font-mono font-black text-cyan-300 uppercase tracking-wider">DESTINATION: ${activeRoutesOverlay.destPort || 'ARRIVAL'}</span>
            </div>
            <span class="text-[7.5px] font-mono text-slate-300 font-bold">${dstLon.toFixed(2)}°E, ${dstLat.toFixed(2)}°N</span>
          </div>
        `;
        dstEl.addEventListener('click', (e) => {
          e.stopPropagation();
          if (map.current) map.current.flyTo({ center: destCoord, zoom: 10, duration: 800 });
        });
        const dstMarker = new maplibregl.Marker({ element: dstEl, offset: [0, -10] })
          .setLngLat(destCoord)
          .addTo(map.current);
        waypointMarkersRef.current.push(dstMarker);
      }
    }

    // Port Turnaround Operational Stage Markers (Section 8: ANCHORAGE -> BERTH B103 -> CARGO TERMINAL)
    if (mode === 'turnaround') {
      const turnaroundStageWaypoints = [
        { name: 'ANCHORAGE', label: 'ANCHORAGE', coords: [79.812, 6.965], status: 'COMPLETED ✓', color: '#10B981' },
        { name: 'BERTH B103', label: selectedBerthId || 'BERTH B103', coords: [79.842, 6.942], status: 'BERTHED ●', color: '#00F0FF' },
        { name: 'CARGO TERMINAL', label: 'CARGO TERMINAL', coords: [79.846, 6.940], status: 'DISCHARGE (68%)', color: '#F59E0B' }
      ];
      turnaroundStageWaypoints.forEach(st => {
        const stEl = document.createElement('div');
        stEl.className = 'pointer-events-none select-none flex flex-col items-center';
        stEl.innerHTML = `
          <div class="px-2 py-0.5 rounded-md bg-[#070D1E]/95 border text-[8.5px] font-mono font-black shadow-2xl flex items-center gap-1.5 backdrop-blur" style="border-color: ${st.color}; color: ${st.color}">
            <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${st.color}"></span>
            <span>${st.label}</span>
            <span class="text-white text-[7.5px] bg-black/60 px-1 py-0.2 rounded">${st.status}</span>
          </div>
        `;
        const stMarker = new maplibregl.Marker({ element: stEl, offset: [0, -22] })
          .setLngLat(st.coords)
          .addTo(map.current);
        waypointMarkersRef.current.push(stMarker);
      });
    }

    // 3D Port Infrastructure & Berth Markers for Active Port
    if (mode === 'congestion' || mode === 'turnaround') {
      // Clear previous berth markers when port or selection changes
      Object.keys(berthMarkersRef.current).forEach(k => {
        try { berthMarkersRef.current[k].remove(); } catch (e) {}
        delete berthMarkersRef.current[k];
      });

      const portBerths = (customBerths && customBerths.length > 0)
        ? customBerths.map((b, idx) => ({
            id: b.id || `B10${idx + 1}`,
            name: b.berthLabel || b.berth || b.name || `Berth 0${idx + 1}`,
            terminal: b.terminal || 'Terminal',
            lat: b.lat || (activePort.lat + (idx - 3) * 0.003),
            lon: b.lon || (activePort.lon + (idx - 3) * 0.003),
            status: b.status || 'Available',
            vessel: b.vessel,
            type: b.type,
            cranes: b.cranes !== undefined ? b.cranes : 2,
            color: b.color || ((b.status || '').toLowerCase() === 'available' ? '#10B981' : '#EF4444'),
            teuOccupancy: b.teuOccupancy || b.teu_occupancy || 0,
            movesPerHr: b.movesPerHr || 0,
            etd: b.etd || '--'
          }))
        : (activePort?.berthList && activePort.berthList.length > 0
          ? activePort.berthList.map((b, idx) => ({
              id: b.id || `B10${idx + 1}`,
              name: b.berth || b.name || `Berth 0${idx + 1}`,
              terminal: b.terminal || 'Terminal',
              lat: b.lat || (activePort.lat + (idx - 3) * 0.003),
              lon: b.lon || (activePort.lon + (idx - 3) * 0.003),
              status: b.status,
              vessel: b.vessel,
              type: b.type,
              cranes: b.cranes || 0,
              color: b.color || '#10B981',
              teuOccupancy: b.teuOccupancy || 0,
              movesPerHr: b.movesPerHr || 0,
              etd: b.etd || '--'
            }))
          : [
              { id: 'B101', name: 'Berth 01 (JCT-1)', lat: 6.948, lon: 79.849, status: 'Occupied', vessel: 'COSCO SHIPPING', cranes: 3, color: '#FFB703' },
              { id: 'B102', name: 'Berth 02 (JCT-2)', lat: 6.942, lon: 79.845, status: 'Occupied', vessel: 'MSC LONDON', cranes: 4, color: '#00F0FF' },
              { id: 'B103', name: 'Berth 03 (SAGT)', lat: 6.936, lon: 79.842, status: 'Congested', vessel: 'HAPAG LLOYD', cranes: 2, color: '#EF4444' },
              { id: 'B104', name: 'Berth 04 (CICT)', lat: 6.930, lon: 79.840, status: 'Congested', vessel: 'CMA CGM MARCO', cranes: 2, color: '#EF4444' },
              { id: 'B105', name: 'Berth 05 (East)', lat: 6.924, lon: 79.838, status: 'Available', vessel: '--', cranes: 2, color: '#10B981' },
              { id: 'B106', name: 'Berth 06 (Dry Dock)', lat: 6.918, lon: 79.835, status: 'Maintenance', vessel: '--', cranes: 0, color: '#64748B' }
            ]);

      portBerths.forEach((b, idx) => {
        const isAllocated = Boolean(b.isAllocated);
        const isAvailable = (b.status || '').toLowerCase() === 'available' && !isAllocated;

        // Filter available only if filter mode is enabled
        if (filterAvailableBerths && !isAvailable && !isAllocated) return;

        const bKey = `berth-${activePort?.code || 'CMB'}-${b.id || idx}`;
        const isSelected = selectedBerthId === b.id;

        const bEl = document.createElement('div');
        bEl.className = 'flex flex-col items-center pointer-events-auto cursor-pointer select-none transition-all duration-200 hover:scale-110';
        bEl.onclick = (e) => {
          e.stopPropagation();
          if (onSelectBerth) onSelectBerth(b);
        };

        if (isAllocated) {
          bEl.innerHTML = `
            <div class="flex flex-col items-center group relative cursor-pointer">
              <!-- Pulsing Cyan Halo for Allocated Berth -->
              <div class="absolute -top-3 w-20 h-20 rounded-full border-2 border-cyan-400 animate-ping opacity-50 pointer-events-none"></div>
              <div class="absolute -top-1 w-16 h-16 rounded-xl border border-cyan-400/80 bg-cyan-500/10 pointer-events-none"></div>

              <!-- Cyan Allocated Crane SVG with Lowered Container Spreader -->
              <div class="relative flex items-center justify-center mb-0.5 filter drop-shadow(0 0 14px rgba(0,240,255,0.95)) transition-transform duration-200 group-hover:scale-110">
                <svg width="44" height="36" viewBox="0 0 40 32" fill="none">
                  <path d="M 6 30 L 12 12 L 18 30 M 12 12 L 36 6 M 12 12 L 2 14" stroke="#00F0FF" stroke-width="2.6" stroke-linecap="round" />
                  <path d="M 8 22 L 16 22 M 10 26 L 14 26" stroke="#10B981" stroke-width="1.5" />
                  <rect x="22" y="5" width="4" height="3" fill="#00F0FF" rx="0.5" />
                  <line x1="24" y1="8" x2="24" y2="22" stroke="#38BDF8" stroke-width="1.2" stroke-dasharray="2 1" />
                  <rect x="20" y="21" width="8" height="4" fill="#0284C7" stroke="#00F0FF" stroke-width="1" rx="0.5" />
                  <rect x="9" y="9" width="6" height="5" fill="#082F49" stroke="#00F0FF" stroke-width="1" />
                </svg>
              </div>

              <!-- 3D Moored Ship Representation -->
              <div class="flex items-center gap-1 mb-1 px-2 py-0.5 bg-cyan-950/95 rounded-md border border-cyan-400 shadow-[0_0_15px_rgba(0,240,255,0.7)]">
                <span class="text-[10px]">🚢</span>
                <span class="text-[8.5px] font-mono font-black text-cyan-300 uppercase tracking-wide">3D ALLOCATED & MOORED</span>
              </div>

              <!-- Allocated Berth Badge -->
              <div class="px-2.5 py-1.5 rounded-xl ${isSelected ? 'ring-2 ring-cyan-300 shadow-[0_0_24px_rgba(0,240,255,0.9)] bg-cyan-950' : 'bg-[#070D1E]/95 shadow-[0_0_18px_rgba(0,240,255,0.6)]'} border-2 border-cyan-400 text-[8.5px] font-mono text-white flex flex-col items-center gap-1 backdrop-blur-md">
                <div class="flex items-center gap-1.5">
                  <span class="text-cyan-400 font-black">⚓</span>
                  <strong class="text-white font-extrabold text-[9.5px]">${b.name || b.berthLabel || 'BERTH'}</strong>
                  <span class="px-1.5 py-0.2 rounded bg-cyan-400 text-slate-950 font-black text-[7.5px]">ALLOCATED</span>
                </div>
                <div class="flex items-center gap-1 text-cyan-300 font-bold text-[9px]">
                  <span>🚢</span>
                  <span>${b.vessel || b.allocatedVessel?.name || 'VESSEL'}</span>
                </div>
                <div class="text-[7.5px] text-emerald-400 font-mono">
                  0h Wait · Demurrage $0 · Active Unloading
                </div>
                <button
                  type="button"
                  class="switch-twin-btn mt-0.5 px-2 py-0.5 rounded bg-cyan-900/80 hover:bg-cyan-800 border border-cyan-400 text-cyan-300 text-[8px] font-mono font-bold flex items-center gap-1 transition-all pointer-events-auto shadow-sm"
                >
                  <span>🎥 VIEW IN 3D TERMINAL</span>
                </button>
              </div>
            </div>
          `;

          const twinBtn = bEl.querySelector('.switch-twin-btn');
          if (twinBtn) {
            twinBtn.onclick = (e) => {
              e.stopPropagation();
              if (onSwitchTo3DTwin) onSwitchTo3DTwin(b);
              else if (onSelectBerth) onSelectBerth(b);
            };
          }
        } else if (isAvailable) {
          bEl.innerHTML = `
            <div class="flex flex-col items-center group relative cursor-pointer">
              <!-- Pulsing Green Halo for Available Berth -->
              <div class="absolute -top-4 w-20 h-20 rounded-full border-2 border-emerald-400 animate-ping opacity-40 pointer-events-none"></div>
              <div class="absolute -top-2 w-16 h-16 rounded-xl border-2 border-dashed border-emerald-400/80 animate-pulse bg-emerald-500/10 pointer-events-none"></div>

              <!-- Available Green Crane SVG -->
              <div class="relative flex items-center justify-center mb-0.5 filter drop-shadow(0 0 14px rgba(16,185,129,0.95)) transition-transform duration-200 group-hover:scale-110">
                <svg width="44" height="36" viewBox="0 0 40 32" fill="none">
                  <path d="M 6 30 L 12 12 L 18 30 M 12 12 L 36 6 M 12 12 L 2 14" stroke="#10B981" stroke-width="2.6" stroke-linecap="round" />
                  <path d="M 8 22 L 16 22 M 10 26 L 14 26" stroke="#00F0FF" stroke-width="1.5" />
                  <rect x="22" y="5" width="4" height="3" fill="#10B981" rx="0.5" />
                  <line x1="24" y1="8" x2="24" y2="18" stroke="#34D399" stroke-width="1" stroke-dasharray="2 1" />
                  <rect x="21" y="18" width="6" height="3" fill="#059669" rx="0.5" />
                  <rect x="9" y="9" width="6" height="5" fill="#064E3B" stroke="#10B981" stroke-width="1" />
                </svg>
              </div>

              <!-- Ready Quay Tag -->
              <div class="flex items-center gap-1.5 mb-1 px-2 py-0.5 bg-emerald-950/95 rounded-md border border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.6)]">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span class="text-[8.5px] font-mono font-black text-emerald-300 uppercase tracking-wide">3D EMPTY BERTH</span>
              </div>

              <!-- Prominent Available Berth Badge with Allocate Action -->
              <div class="px-2.5 py-1.5 rounded-xl ${isSelected ? 'ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.9)] bg-emerald-950' : 'bg-[#070D1E]/95 shadow-[0_0_16px_rgba(16,185,129,0.5)]'} border-2 border-emerald-400 text-[8.5px] font-mono text-white flex flex-col items-center gap-1 backdrop-blur-md">
                <div class="flex items-center gap-1.5">
                  <span class="text-emerald-400 font-black">🟢</span>
                  <strong class="text-white font-extrabold text-[9.5px]">${b.name}</strong>
                  <span class="px-1.5 py-0.2 rounded bg-emerald-400 text-slate-950 font-black text-[7.5px]">AVAILABLE</span>
                </div>
                <div class="text-[8px] text-slate-300 font-mono">
                  LOA 400m · Draft 16.0m · 0h Wait
                </div>
                <button
                  type="button"
                  class="allocate-berth-btn mt-0.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-[8px] flex items-center gap-1 shadow-md transition-all hover:scale-105 pointer-events-auto"
                >
                  <span>⚡ ALLOCATE VESSEL HERE</span>
                </button>
              </div>
            </div>
          `;

          const allocBtn = bEl.querySelector('.allocate-berth-btn');
          if (allocBtn) {
            allocBtn.onclick = (e) => {
              e.stopPropagation();
              if (onInitiateAllocation) onInitiateAllocation(b);
              else if (onSelectBerth) onSelectBerth(b);
            };
          }
        } else {
          bEl.innerHTML = `
            <div class="flex flex-col items-center group">
              <!-- 3D STS Container Crane SVG Structure -->
              <div class="relative flex items-center justify-center mb-0.5 filter drop-shadow(0 4px 6px rgba(0,0,0,0.8)) transition-transform duration-200 group-hover:translate-y-[-2px]">
                <svg width="36" height="30" viewBox="0 0 40 32" fill="none">
                  <path d="M 6 30 L 12 12 L 18 30 M 12 12 L 36 6 M 12 12 L 2 14" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round" />
                  <path d="M 8 22 L 16 22 M 10 26 L 14 26" stroke="#00F0FF" stroke-width="1.2" />
                  <rect x="22" y="5" width="4" height="3" fill="#EF4444" rx="0.5" />
                  <line x1="24" y1="8" x2="24" y2="18" stroke="#F8FAFC" stroke-width="0.8" stroke-dasharray="2 1" />
                  <rect x="21" y="18" width="6" height="3" fill="#38BDF8" rx="0.5" />
                  <rect x="9" y="9" width="6" height="5" fill="#1E293B" stroke="#F59E0B" stroke-width="0.8" />
                </svg>
              </div>

              <!-- 3D TEU Container Stacks on Terminal Quay -->
              <div class="flex items-center gap-0.5 mb-1 px-1 py-0.5 bg-black/75 rounded border border-slate-700 shadow-md">
                <div class="w-2.5 h-1.5 bg-[#EF4444] rounded-[1px] shadow-sm"></div>
                <div class="w-2.5 h-1.5 bg-[#38BDF8] rounded-[1px] shadow-sm"></div>
                <div class="w-2.5 h-1.5 bg-[#F59E0B] rounded-[1px] shadow-sm"></div>
                <div class="w-2.5 h-1.5 bg-[#10B981] rounded-[1px] shadow-sm"></div>
              </div>

              <!-- Berth Telemetry Tag (Clickable & Glowing when Selected) -->
              <div class="px-2 py-0.5 rounded ${isSelected ? 'ring-2 ring-[#00F0FF] shadow-[0_0_15px_rgba(0,240,255,0.6)] bg-[#0B1528]' : 'bg-[#070D1E]/95'} border border-slate-700 text-[8px] font-mono text-white shadow-2xl flex items-center gap-1.5 backdrop-blur group-hover:border-[#00F0FF]">
                <span class="w-1.5 h-1.5 rounded-full animate-pulse" style="background-color: ${b.color}"></span>
                <strong style="color: ${b.color}">${b.name}</strong>
                <span class="text-slate-300 font-semibold">${b.vessel || '--'}</span>
                <span class="text-slate-400">(${b.cranes || 0} Cranes)</span>
              </div>
            </div>
          `;
        }

        const bMarker = new maplibregl.Marker({ element: bEl })
          .setLngLat([b.lon, b.lat])
          .addTo(map.current);

        berthMarkersRef.current[bKey] = bMarker;
      });
    } else {
      Object.keys(berthMarkersRef.current).forEach(k => {
        try { berthMarkersRef.current[k].remove(); } catch (e) {}
        delete berthMarkersRef.current[k];
      });
    }
  }, [ports, mode, activePort, onSelectBerth, selectedBerthId, isMapLoaded, customBerths, filterAvailableBerths, onInitiateAllocation, onSwitchTo3DTwin]);

  // 3b. Collision mode vessel markers and navigation-route labels.
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    // Clean up previous collision markers
    collisionMarkersRef.current.forEach(m => {
      try { m.remove(); } catch (e) {}
    });
    collisionMarkersRef.current = [];

    if (mode === 'collision' && collisionPair?.coords && collisionPair?.vesselACoords && collisionPair?.vesselBCoords) {
      const activeEncounter = collisionPair;
      const vACoords = activeEncounter.vesselACoords;
      const vBCoords = activeEncounter.vesselBCoords;

      // ── Marker 1: Vessel A (Own Ship - Give-Way) in Open Water ──
      const vAEl = document.createElement('div');
      vAEl.className = 'flex flex-col-reverse items-center pointer-events-auto cursor-pointer select-none group';
      const vAHeading = Number(activeEncounter.ownCourse ?? 0);
      const vASpeed = `${Number(activeEncounter.ownSpeed ?? 0).toFixed(1)} kn LIVE`;
      vAEl.innerHTML = `
        <div class="relative flex items-center justify-center">
          <div class="absolute w-8 h-8 rounded-full border border-[#00F0FF] ${isManeuverEngaged ? 'opacity-30' : 'animate-ping opacity-60'} pointer-events-none"></div>
          <div class="w-6 h-6 rounded-full bg-[#070D1E] border-2 border-[#00F0FF] flex items-center justify-center shadow-[0_0_12px_rgba(0,240,255,0.7)] transition-transform group-hover:scale-110" style="transform: rotate(${vAHeading}deg);">
            <span class="text-[#00F0FF] text-[10px] font-black leading-none">▲</span>
          </div>
        </div>
        <div class="-translate-x-6 px-1.5 py-0.5 rounded bg-[#070D1E]/90 border border-[#00F0FF]/50 shadow-lg mb-0.5 whitespace-nowrap flex items-center gap-1 backdrop-blur">
          <span class="w-1.5 h-1.5 rounded-full bg-[#00F0FF]"></span>
          <span class="text-[7.5px] font-mono font-bold text-white">${escapeMapLabel(activeEncounter.vesselAName || activeEncounter.vesselA || 'OWN SHIP')}</span>
          <span class="text-[7px] font-mono text-[#00F0FF] font-semibold">${vASpeed} · ${vAHeading.toString().padStart(3, '0')}°</span>
        </div>
      `;
      vAEl.addEventListener('click', event => {
        event.stopPropagation();
        const vessel = vessels.find(item => String(item.id) === String(activeEncounter.vesselA));
        if (!vessel) return;
        setSelectedVesselId(vessel.id);
        onSelectVessel?.(vessel);
      });
      const markerVA = new maplibregl.Marker({ element: vAEl, offset: [0, -8] })
        .setLngLat(vACoords)
        .addTo(map.current);
      collisionMarkersRef.current.push(markerVA);

      // ── Marker 2: Vessel B (Target Vessel - Stand-On) in Open Water ──
      const vBEl = document.createElement('div');
      vBEl.className = 'flex flex-col-reverse items-center pointer-events-auto cursor-pointer select-none group';
      const vBHeading = Number(activeEncounter.targetCourse ?? 0);
      const vBSpeed = Number(activeEncounter.targetSpeed ?? 0).toFixed(1);
      vBEl.innerHTML = `
        <div class="relative flex items-center justify-center">
          <div class="absolute w-8 h-8 rounded-full border border-red-500 ${isManeuverEngaged ? 'opacity-20' : 'animate-ping opacity-60'} pointer-events-none"></div>
          <div class="w-6 h-6 rounded-full bg-[#070D1E] border-2 border-red-500 flex items-center justify-center shadow-[0_0_12px_rgba(239,68,68,0.7)] transition-transform group-hover:scale-110" style="transform: rotate(${vBHeading}deg);">
            <span class="text-red-400 text-[10px] font-black leading-none">▲</span>
          </div>
        </div>
        <div class="translate-x-6 px-1.5 py-0.5 rounded bg-[#070D1E]/90 border border-red-500/50 shadow-lg mb-0.5 whitespace-nowrap flex items-center gap-1 backdrop-blur">
          <span class="w-1.5 h-1.5 rounded-full bg-red-500"></span>
          <span class="text-[7.5px] font-mono font-bold text-white">${escapeMapLabel(activeEncounter.vesselBName || activeEncounter.vesselB || 'TARGET')}</span>
          <span class="text-[7px] font-mono text-red-300 font-semibold">${vBSpeed} kn LIVE · ${vBHeading.toString().padStart(3, '0')}°</span>
        </div>
      `;
      vBEl.addEventListener('click', event => {
        event.stopPropagation();
        const vessel = vessels.find(item => String(item.id) === String(activeEncounter.vesselB));
        if (!vessel) return;
        setSelectedVesselId(vessel.id);
        onSelectVessel?.(vessel);
      });
      const markerVB = new maplibregl.Marker({ element: vBEl, offset: [0, -8] })
        .setLngLat(vBCoords)
        .addTo(map.current);
      collisionMarkersRef.current.push(markerVB);

      const collisionPointCoordinates = activeEncounter.coords;
      const collisionPointEl = document.createElement('div');
      collisionPointEl.className = 'flex flex-col items-center pointer-events-none select-none';
      collisionPointEl.innerHTML = `
        <div class="relative flex h-12 w-12 items-center justify-center">
          <div class="absolute h-12 w-12 animate-ping rounded-full border-2 border-red-500 opacity-70"></div>
          <div class="absolute h-8 w-8 rounded-full border border-red-400 bg-red-500/20 shadow-[0_0_24px_rgba(239,68,68,0.95)]"></div>
          <div class="relative flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[12px] font-black text-white ring-2 ring-white">!</div>
        </div>
        <div class="mt-1 rounded-md border border-red-500/80 bg-red-950/95 px-2 py-1 text-center font-mono shadow-[0_0_18px_rgba(239,68,68,0.55)] backdrop-blur">
          <div class="text-[8px] font-black tracking-wider text-red-200">${activeEncounter.alert === 'SAFE' ? 'CLOSEST APPROACH POINT' : 'COLLISION RISK POINT'}</div>
          <div class="text-[7px] text-slate-300">CALCULATED CPA ${escapeMapLabel(activeEncounter.cpa || '')}</div>
        </div>
      `;
      const collisionPointMarker = new maplibregl.Marker({ element: collisionPointEl, offset: [0, -14] })
        .setLngLat(collisionPointCoordinates)
        .addTo(map.current);
      collisionMarkersRef.current.push(collisionPointMarker);

      const configuredNavigationRoute = (
        activeEncounter.vesselACurrentRoute
        || activeEncounter.vesselAPredictedRoute
        || []
      ).filter(validRouteCoordinate).map(point => point.map(Number));
      const navigationRoute = configuredNavigationRoute.length > 1
        && routeSegmentLength(vACoords, configuredNavigationRoute[0]) < 0.001
        ? configuredNavigationRoute
        : [vACoords, ...configuredNavigationRoute];
      if (navigationRoute.length > 1) {
        const currentLabelCoordinates = [
          navigationRoute[0][0] + (navigationRoute[1][0] - navigationRoute[0][0]) * 0.08,
          navigationRoute[0][1] + (navigationRoute[1][1] - navigationRoute[0][1]) * 0.08,
        ];
        const currentRouteEl = document.createElement('div');
        currentRouteEl.className = 'pointer-events-none select-none';
        currentRouteEl.innerHTML = `
          <div class="rounded-md border ${activeEncounter.alert === 'SAFE' ? 'border-cyan-400/80 bg-cyan-950/90 text-cyan-100' : 'border-red-500/80 bg-red-950/90 text-red-100'} px-2 py-1 text-[7.5px] font-mono font-black shadow-xl backdrop-blur">
            ${activeEncounter.alert === 'SAFE' ? 'CURRENT NAVIGATION PATH' : 'COLLISION RISK PATH'}
          </div>
        `;
        const currentRouteMarker = new maplibregl.Marker({ element: currentRouteEl, offset: [0, -11] })
          .setLngLat(currentLabelCoordinates)
          .addTo(map.current);
        collisionMarkersRef.current.push(currentRouteMarker);
      }

      const displayedSolution = isManeuverEngaged && collisionSimulation
        ? collisionSimulation
        : collisionSolution;
      if (displayedSolution && collisionSimulationSafety?.validCoordinates === true) {
        const routeCoordinates = displayedSolution.projectedTrajectory || [];
        const routeLabelCoordinates = routeCoordinates[Math.max(1, Math.floor(routeCoordinates.length * 0.65))];
        if (validRouteCoordinate(routeLabelCoordinates)) {
          const routeIsSafe = collisionSimulationSafety?.passesSafetyChecks === true;
          const routeEl = document.createElement('div');
          routeEl.className = 'pointer-events-none select-none';
          routeEl.innerHTML = `
            <div class="rounded-md border ${routeIsSafe ? 'border-[#00FF66] bg-emerald-950/90 text-[#7CFFAC]' : 'border-amber-400 bg-amber-950/90 text-amber-200'} px-2 py-1 text-[7.5px] font-mono font-black shadow-[0_0_14px_rgba(0,255,102,0.35)] backdrop-blur">
              ${routeIsSafe ? 'VALIDATED SAFE ROUTE' : 'UNSAFE SIMULATED ROUTE'}
            </div>
          `;
          const routeMarker = new maplibregl.Marker({ element: routeEl, offset: [0, -12] })
            .setLngLat(routeLabelCoordinates)
            .addTo(map.current);
          collisionMarkersRef.current.push(routeMarker);
        }

        if (validRouteCoordinate(displayedSolution.closestApproachPosition)) {
          const cpaIsSafe = collisionSimulationSafety?.passesSafetyChecks === true;
          const cpaEl = document.createElement('div');
          cpaEl.className = 'pointer-events-none select-none';
          cpaEl.innerHTML = `
            <div class="rounded-full border-2 ${cpaIsSafe ? 'border-emerald-300 bg-emerald-950/90 text-emerald-200' : 'border-amber-300 bg-amber-950/90 text-amber-100'} px-2 py-1 text-[7.5px] font-mono font-black shadow-lg">
              SIM CPA ${Number(displayedSolution.cpaNm).toFixed(2)} NM · ${Number(displayedSolution.tcpaMinutes).toFixed(1)} MIN
            </div>
          `;
          const cpaMarker = new maplibregl.Marker({ element: cpaEl, offset: [0, -10] })
            .setLngLat(displayedSolution.closestApproachPosition)
            .addTo(map.current);
          collisionMarkersRef.current.push(cpaMarker);
        }
      }
    }
  }, [mode, isMapLoaded, collisionPair, collisionSolution, collisionSimulation, collisionSimulationSafety, isManeuverEngaged, onSelectVessel, setSelectedVesselId, vessels]);

  // A separate digital-twin marker animates the selected vessel along the
  // modeled green route. The original AIS marker remains at its live position.
  useEffect(() => {
    if (!map.current || !isMapLoaded || mode !== 'collision' || !isManeuverEngaged || !collisionSimulation) {
      if (collisionSimulationMarkerRef.current) {
        try { collisionSimulationMarkerRef.current.remove(); } catch (e) {}
        collisionSimulationMarkerRef.current = null;
      }
      if (collisionSimulationTargetMarkerRef.current) {
        try { collisionSimulationTargetMarkerRef.current.remove(); } catch (e) {}
        collisionSimulationTargetMarkerRef.current = null;
      }
      return undefined;
    }

    const initialPosition = interpolateSimulationTimeline(collisionSimulation.projectedTimeline, 0);
    const initialTargetPosition = interpolateSimulationTimeline(collisionSimulation.targetProjectedTimeline, 0);
    if (!Array.isArray(initialPosition) || initialPosition.length < 2
      || !Array.isArray(initialTargetPosition) || initialTargetPosition.length < 2) return undefined;

    const vesselName = escapeMapLabel(collisionPair?.vesselAName || collisionPair?.vesselA || 'Selected vessel');
    const simulatedEl = document.createElement('div');
    simulatedEl.className = 'flex flex-col items-center pointer-events-none select-none';
    simulatedEl.style.zIndex = '220';
    simulatedEl.innerHTML = `
      <div class="relative flex flex-col-reverse items-center">
        <div class="absolute -top-2 h-16 w-16 rounded-full border-2 border-emerald-400/80 animate-pulse shadow-[0_0_28px_rgba(16,185,129,0.8)]"></div>
        <div class="collision-simulation-rotator relative" style="transform-origin:center;transition:transform 100ms linear">
          <div class="absolute left-1/2 top-[54px] h-16 w-7 -translate-x-1/2 bg-gradient-to-b from-white/80 via-emerald-200/30 to-transparent opacity-75 blur-[1px]" style="clip-path:polygon(35% 0,65% 0,100% 100%,0 100%)"></div>
          <svg width="42" height="84" viewBox="0 0 26 52" style="filter:drop-shadow(0 8px 13px rgba(0,0,0,.95)) drop-shadow(0 0 8px rgba(16,185,129,.8))">
            <path d="M13 2 C20 8 22 18 21 46 L5 46 C4 18 6 8 13 2 Z" fill="#0B132B" stroke="#34D399" stroke-width="2" />
            <path d="M13 4 C18 9 20 18 19 44 L7 44 C6 18 8 9 13 4 Z" fill="#1E293B" />
            <rect x="9" y="11" width="3.5" height="5" rx=".5" fill="#EF4444" />
            <rect x="13.5" y="11" width="3.5" height="5" rx=".5" fill="#38BDF8" />
            <rect x="9" y="18" width="3.5" height="5" rx=".5" fill="#F59E0B" />
            <rect x="13.5" y="18" width="3.5" height="5" rx=".5" fill="#10B981" />
            <rect x="9" y="25" width="3.5" height="5" rx=".5" fill="#00F0FF" />
            <rect x="13.5" y="25" width="3.5" height="5" rx=".5" fill="#EF4444" />
            <rect x="8" y="38" width="10" height="6" rx="1" fill="#F8FAFC" stroke="#34D399" stroke-width=".8" />
          </svg>
        </div>
        <div class="mb-1 whitespace-nowrap rounded-lg border border-emerald-400 bg-[#041510]/95 px-2 py-1 font-mono shadow-[0_0_18px_rgba(16,185,129,.45)] backdrop-blur">
          <div class="text-[9px] font-black text-white">${vesselName}</div>
          <div class="collision-simulation-telemetry text-[7.5px] font-bold text-emerald-300">SIMULATED MANEUVER</div>
        </div>
      </div>
    `;

    const marker = new maplibregl.Marker({ element: simulatedEl, anchor: 'center', offset: [0, -20] })
      .setLngLat(initialPosition)
      .addTo(map.current);
    const targetName = escapeMapLabel(collisionPair?.vesselBName || collisionPair?.vesselB || 'Target vessel');
    const targetEl = document.createElement('div');
    targetEl.className = 'pointer-events-none select-none';
    targetEl.style.zIndex = '215';
    targetEl.innerHTML = `
      <div class="flex flex-col items-center">
        <div class="mb-1 whitespace-nowrap rounded-lg border border-red-400 bg-red-950/90 px-2 py-1 font-mono shadow-[0_0_16px_rgba(248,113,113,.4)] backdrop-blur">
          <div class="text-[9px] font-black text-white">${targetName}</div>
          <div class="collision-target-telemetry text-[7.5px] font-bold text-red-300">PREDICTED TRACK</div>
        </div>
        <div class="collision-target-rotator" style="transform-origin:center;transition:transform 100ms linear">
          <svg width="28" height="42" viewBox="0 0 20 30" style="filter:drop-shadow(0 4px 8px rgba(0,0,0,.9)) drop-shadow(0 0 7px rgba(248,113,113,.75))">
            <path d="M10 1 L18 27 L10 23 L2 27 Z" fill="#0B132B" stroke="#F87171" stroke-width="1.8" />
            <circle cx="10" cy="15" r="2" fill="#F87171" />
          </svg>
        </div>
      </div>
    `;
    const targetMarker = new maplibregl.Marker({ element: targetEl, anchor: 'center', offset: [0, -12] })
      .setLngLat(initialTargetPosition)
      .addTo(map.current);
    const alignBow = () => {
      const rotator = simulatedEl.querySelector('.collision-simulation-rotator');
      const mapBearing = Number(map.current?.getBearing?.() || 0);
      const screenHeading = ((Number(collisionSimulation.courseDegrees || 0) - mapBearing) % 360 + 360) % 360;
      if (rotator) rotator.style.transform = `rotate(${screenHeading}deg)`;
      const targetRotator = targetEl.querySelector('.collision-target-rotator');
      const targetHeading = ((Number(collisionPair?.targetCourse || 0) - mapBearing) % 360 + 360) % 360;
      if (targetRotator) targetRotator.style.transform = `rotate(${targetHeading}deg)`;
    };
    marker._alignBow = alignBow;
    targetMarker._alignBow = alignBow;
    collisionSimulationMarkerRef.current = marker;
    collisionSimulationTargetMarkerRef.current = targetMarker;
    alignBow();
    map.current.on('rotate', alignBow);

    return () => {
      try { map.current?.off('rotate', alignBow); } catch (e) {}
      try { marker.remove(); } catch (e) {}
      try { targetMarker.remove(); } catch (e) {}
      if (collisionSimulationMarkerRef.current === marker) collisionSimulationMarkerRef.current = null;
      if (collisionSimulationTargetMarkerRef.current === targetMarker) collisionSimulationTargetMarkerRef.current = null;
    };
  }, [isMapLoaded, mode, isManeuverEngaged, collisionSimulation, collisionPair?.targetCourse, collisionPair?.vesselA, collisionPair?.vesselAName, collisionPair?.vesselB, collisionPair?.vesselBName]);

  useEffect(() => {
    const marker = collisionSimulationMarkerRef.current;
    const targetMarker = collisionSimulationTargetMarkerRef.current;
    if (!marker || !targetMarker || !collisionSimulation || !isManeuverEngaged) return;
    const simulatedPosition = interpolateSimulationTimeline(
      collisionSimulation.projectedTimeline,
      collisionSimulationProgress,
    );
    if (Array.isArray(simulatedPosition) && simulatedPosition.length >= 2) {
      marker.setLngLat(simulatedPosition);
    }
    const simulatedTargetPosition = interpolateSimulationTimeline(
      collisionSimulation.targetProjectedTimeline,
      collisionSimulationProgress,
    );
    if (Array.isArray(simulatedTargetPosition) && simulatedTargetPosition.length >= 2) {
      targetMarker.setLngLat(simulatedTargetPosition);
    }
    marker._alignBow?.();
    const telemetry = marker.getElement()?.querySelector('.collision-simulation-telemetry');
    if (telemetry) {
      telemetry.textContent = `SIMULATED ${Math.round(collisionSimulationProgress * 100)}% · ${Number(collisionSimulation.speedKnots || 0).toFixed(1)} kn · ${Number(collisionSimulation.courseDegrees || 0).toFixed(0)}°`;
    }
    const targetTelemetry = targetMarker.getElement()?.querySelector('.collision-target-telemetry');
    if (targetTelemetry) {
      targetTelemetry.textContent = `PREDICTED ${Math.round(collisionSimulationProgress * 100)}%`;
    }
  }, [collisionSimulation, collisionSimulationProgress, isManeuverEngaged]);

  // 3c. Congestion Mode: Dedicated Quayside & Anchorage Bottleneck Pinpoints + Solution Marker
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;

    // Clean up previous congestion markers
    congestionMarkersRef.current.forEach(m => {
      try { m.remove(); } catch (e) {}
    });
    congestionMarkersRef.current = [];

    if (mode === 'congestion') {
      // 1. Quayside Bottleneck Marker at JCT/CICT Terminals
      const quayEl = document.createElement('div');
      quayEl.className = 'flex flex-col items-center pointer-events-auto cursor-pointer select-none group';
      quayEl.innerHTML = `
        <div class="relative flex items-center justify-center">
          <div class="absolute w-12 h-12 rounded-full border-2 border-red-500 animate-ping opacity-75 pointer-events-none"></div>
          <div class="w-6 h-6 rounded-full bg-red-600 border-2 border-white flex items-center justify-center text-[11px] text-white font-black shadow-[0_0_20px_rgba(239,68,68,1)] group-hover:scale-110 transition-transform">
            ⚠️
          </div>
        </div>
        <div class="px-2.5 py-1 rounded-xl bg-[#070D1E]/95 border-2 border-red-500/90 shadow-[0_0_20px_rgba(239,68,68,0.5)] mt-1 whitespace-nowrap flex flex-col items-center backdrop-blur group-hover:border-red-400 transition-colors">
          <div class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
            <span class="text-[9px] font-mono font-black text-red-300 uppercase tracking-wide">QUAYSIDE BOTTLENECK (JCT / CICT)</span>
          </div>
          <span class="text-[8px] font-mono text-slate-300 mt-0.5">94% Quay Density · 4 Cranes · 6h 20m Avg Delay</span>
          <span class="text-[7px] font-mono text-amber-400 mt-0.5 font-bold">CLICK TO INSPECT BERTH BOTTLENECK</span>
        </div>
      `;
      quayEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (map.current) {
          map.current.flyTo({ center: [79.842, 6.942], zoom: 15.2, pitch: 60, duration: 1000 });
        }
      });
      const quayMarker = new maplibregl.Marker({ element: quayEl, offset: [0, -10] })
        .setLngLat([79.842, 6.942])
        .addTo(map.current);
      congestionMarkersRef.current.push(quayMarker);

      // 2. Outer Anchorage Roadstead Congestion Marker (14 Vessels Queued)
      const anchEl = document.createElement('div');
      anchEl.className = 'flex flex-col items-center pointer-events-auto cursor-pointer select-none group';
      anchEl.innerHTML = `
        <div class="relative flex items-center justify-center">
          <div class="absolute w-12 h-12 rounded-full border-2 border-amber-500 animate-ping opacity-75 pointer-events-none"></div>
          <div class="w-6 h-6 rounded-full bg-amber-600 border-2 border-white flex items-center justify-center text-[11px] text-white font-black shadow-[0_0_20px_rgba(245,158,11,1)] group-hover:scale-110 transition-transform">
            ⚓
          </div>
        </div>
        <div class="px-2.5 py-1 rounded-xl bg-[#070D1E]/95 border-2 border-amber-500/90 shadow-[0_0_20px_rgba(245,158,11,0.5)] mt-1 whitespace-nowrap flex flex-col items-center backdrop-blur group-hover:border-amber-400 transition-colors">
          <div class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
            <span class="text-[9px] font-mono font-black text-amber-300 uppercase tracking-wide">ROADSTEAD ANCHORAGE BOTTLENECK</span>
          </div>
          <span class="text-[8px] font-mono text-slate-300 mt-0.5">14 Vessels Queued · Demurrage: $42,000/day</span>
          <span class="text-[7px] font-mono text-cyan-300 mt-0.5 font-bold">CLICK TO INSPECT 14-VESSEL QUEUE</span>
        </div>
      `;
      anchEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (map.current) {
          map.current.flyTo({ center: [79.815, 6.960], zoom: 13.8, pitch: 50, duration: 1000 });
        }
      });
      const anchMarker = new maplibregl.Marker({ element: anchEl, offset: [0, -10] })
        .setLngLat([79.815, 6.960])
        .addTo(map.current);
      congestionMarkersRef.current.push(anchMarker);

      // 3. AI Solution Marker at Galle (LKGAQ)
      const galleSolEl = document.createElement('div');
      galleSolEl.className = 'flex flex-col items-center pointer-events-auto cursor-pointer select-none group';
      galleSolEl.innerHTML = `
        <div class="relative flex items-center justify-center">
          <div class="absolute w-12 h-12 rounded-full border-2 border-emerald-400 animate-ping opacity-75 pointer-events-none"></div>
          <div class="w-6 h-6 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center text-[10px] text-black font-black shadow-[0_0_20px_rgba(16,185,129,1)] group-hover:scale-110 transition-transform">
            ✓
          </div>
        </div>
        <div class="px-2.5 py-1 rounded-xl bg-emerald-950/95 border-2 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.6)] mt-1 whitespace-nowrap flex flex-col items-center backdrop-blur group-hover:border-emerald-300 transition-colors">
          <div class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span class="text-[9px] font-mono font-black text-emerald-300 uppercase tracking-wide">AI SOLUTION: PORT OF GALLE</span>
          </div>
          <span class="text-[8px] font-mono text-emerald-200 mt-0.5">Berth G-02 Available Now · 0h Wait Time</span>
          <span class="text-[7.5px] font-mono text-white mt-0.5 font-bold">Saves 5.2 Hours · +$14,200 Net Benefit</span>
        </div>
      `;
      galleSolEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (map.current) {
          map.current.flyTo({ center: [80.217, 6.033], zoom: 13.5, pitch: 45, duration: 1000 });
        }
      });
      const galleMarker = new maplibregl.Marker({ element: galleSolEl, offset: [0, -10] })
        .setLngLat([80.217, 6.033])
        .addTo(map.current);
      congestionMarkersRef.current.push(galleMarker);
    }
  }, [mode, isMapLoaded, activeVessel?.id, delayRiskLabel, simulatedRoute]);

  // 4. Render Realistic 3D Container Ships with Foam Wake Trails & High-Frequency Smooth Kinematics
  useEffect(() => {
    if (!map.current || !isMapLoaded) return;
    const canvasContainer = map.current.getCanvasContainer();

    // Check map layer toggle
    const showVessels = mode === 'collision' || mapLayers?.aisVessels !== false;
    if (!showVessels) {
      Object.values(markersRef.current).forEach(m => {
        try { m.remove(); } catch (e) {}
      });
      markersRef.current = {};
      return;
    }

    // Inject wake churning keyframe animations once
    if (typeof document !== 'undefined' && !document.getElementById('maritime-wake-anim')) {
      const st = document.createElement('style');
      st.id = 'maritime-wake-anim';
      st.innerHTML = `
        @keyframes wakeChurn {
          0% { transform: translateX(-50%) scaleY(1) scaleX(0.85); opacity: 0.95; }
          50% { transform: translateX(-50%) scaleY(1.35) scaleX(1.25); opacity: 0.65; }
          100% { transform: translateX(-50%) scaleY(1) scaleX(0.85); opacity: 0.95; }
        }
        @keyframes wakeRippleBubbles {
          0% { transform: translateX(-50%) scale(0.5); opacity: 0.9; }
          100% { transform: translateX(-50%) scale(1.8) translateY(26px); opacity: 0; }
        }
      `;
      document.head.appendChild(st);
    }

    const isTrackedVessel = vessel => !!liveVesselTracking
      && canonicalVesselId(vessel.id) === canonicalVesselId(liveVesselTracking.vesselId);

    // Clean up markers for vessels that no longer exist or are intentionally
    // hidden in a focused operational view.
    const collisionVesselIds = new Set([collisionPair?.vesselA, collisionPair?.vesselB].filter(Boolean).map(String));
    const visibleVessels = (focusSelectedVesselOnly ? vessels.filter(isTrackedVessel) : vessels)
      .filter(hasValidVesselPosition)
      .filter(vessel => !(mode === 'collision' && collisionVesselIds.has(String(vessel.id))))
      .filter(() => !(hideLiveVesselDuringSimulation && routeSimulation?.active));
    const currentVesselIds = new Set(visibleVessels.map(vessel => `vessel-${vessel.id}`));
    Object.keys(markersRef.current).forEach(k => {
      if (!currentVesselIds.has(k)) {
        try { markersRef.current[k].remove(); } catch (e) {}
        delete markersRef.current[k];
      }
    });

    let hasUpdatedLiveTracked = false;

    visibleVessels.forEach(v => {
      const vKey = `vessel-${v.id}`;
      let markerObj = markersRef.current[vKey];

      const isLiveTracked = isTrackedVessel(v);
      const isCollisionSelected = mode === 'collision' && collisionVesselIds.has(String(v.id));
      const isCollisionOwnVessel = isCollisionSelected && String(v.id) === String(collisionPair?.vesselA);
      const isCollisionTargetVessel = isCollisionSelected && String(v.id) === String(collisionPair?.vesselB);

      if (isLiveTracked) {
        hasUpdatedLiveTracked = true;
      }

      const headingDeg = (isLiveTracked && liveVesselTracking.heading !== undefined)
        ? liveVesselTracking.heading
        : (v.heading !== undefined ? v.heading : (v.course || 0));
      // Route lines rotate with the map camera; DOM markers do not. Convert
      // true course to screen course so the bow remains tangent to its track.
      const screenHeadingDeg = ((Number(headingDeg || 0) - Number(map.current?.getBearing?.() || 0)) % 360 + 360) % 360;

      const lon = (isLiveTracked && liveVesselTracking.lon !== undefined)
        ? liveVesselTracking.lon
        : (v.lon !== undefined ? v.lon : (v.longitude || 0));

      const lat = (isLiveTracked && liveVesselTracking.lat !== undefined)
        ? liveVesselTracking.lat
        : (v.lat !== undefined ? v.lat : (v.latitude || 0));

      const speed = (isLiveTracked && liveVesselTracking.speed !== undefined)
        ? liveVesselTracking.speed
        : (v.speed !== undefined ? v.speed : 0);

      if (isNaN(lon) || isNaN(lat)) return;

      const isSelected = activeVessel.id === v.id || isLiveTracked || isCollisionSelected;
      const markerElement = markerObj ? markerObj.getElement() : null;
      const isAttached = markerElement && canvasContainer && canvasContainer.contains(markerElement);
      const needsRecreate = !markerObj || !isAttached || markerObj._isDetailed !== isSelected;

      if (needsRecreate) {
        if (markerObj) {
          try { markerObj.remove(); } catch (e) {}
        }

        const el = document.createElement('div');
        el.className = 'cursor-pointer flex flex-col items-center select-none';
        el.id = `marker-${v.id}`;
        el.style.zIndex = isSelected ? '100' : '20';

        el.addEventListener('click', (e) => {
          e.stopPropagation();
          setSelectedVesselId(v.id);
          if (onSelectVessel) onSelectVessel(v);
        });

        const isAnchored = !!v.isAnchored;
        const isArrived = !!v.isArrived || (v.progressRatio !== undefined && v.progressRatio >= 0.995);

        if (isSelected) {
          // Detailed 3D Vessel with Frothy Water Wake & Full Telemetry HUD
          const haloBorderColor = isCollisionTargetVessel
            ? '#EF4444'
            : isCollisionOwnVessel
            ? '#22D3EE'
            : isLiveTracked
            ? (liveVesselTracking.role === 'SAFE' ? '#10B981' : liveVesselTracking.role === 'SHORTEST' ? '#00F0FF' : '#F59E0B')
            : '#00F0FF';

          el.innerHTML = `
            <div class="relative flex flex-col items-center group">
              <div class="selection-halo absolute -top-3 -left-3 w-14 h-14 rounded-full border-2 animate-ping opacity-75 pointer-events-none" style="border-color: ${haloBorderColor};"></div>

              <div class="ship-rotator relative flex flex-col items-center" style="transform: rotate(${screenHeadingDeg}deg); transform-origin: center center; transition: transform 0.3s ease-out;">
                
                <!-- White Foaming Wake Trail -->
                <div class="wake-trail ${isAnchored || isArrived || (speed <= 0.1 && !isLiveTracked) ? 'hidden' : ''}" style="
                  position: absolute;
                  top: 36px;
                  left: 50%;
                  transform: translateX(-50%);
                  width: 22px;
                  height: 58px;
                  background: linear-gradient(180deg, rgba(255, 255, 255, 0.95) 0%, rgba(147, 197, 253, 0.5) 40%, rgba(56, 189, 248, 0.15) 80%, transparent 100%);
                  clip-path: polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%);
                  filter: blur(1px);
                  animation: wakeChurn 1.4s ease-in-out infinite;
                  pointer-events: none;
                "></div>

                <!-- Expanding foam bubble ripples -->
                <div class="wake-ripple ${isAnchored || isArrived || (speed <= 0.1 && !isLiveTracked) ? 'hidden' : ''}" style="
                  position: absolute;
                  top: 45px;
                  left: 50%;
                  width: 14px;
                  height: 14px;
                  border-radius: 50%;
                  background: rgba(255,255,255,0.7);
                  filter: blur(1px);
                  animation: wakeRippleBubbles 1.8s ease-out infinite;
                  pointer-events: none;
                "></div>

                <!-- Realistic Detailed Vessel Hull SVG -->
                ${v.type && v.type.includes('Tug') ? `
                  <svg width="22" height="36" viewBox="0 0 22 36" style="filter: drop-shadow(0 4px 6px rgba(0,0,0,0.95));">
                    <path d="M11 2 C 18 6, 19 14, 18 32 L 4 32 C 3 14, 4 6, 11 2 Z" fill="#0B132B" stroke="#FFB703" stroke-width="1.6" />
                    <rect x="7" y="10" width="8" height="12" rx="1.5" fill="#1E293B" stroke="#FFB703" stroke-width="0.8" />
                    <circle cx="11" cy="15" r="2" fill="#FFB703" />
                    <rect x="9" y="24" width="4" height="4" rx="0.5" fill="#EF4444" />
                  </svg>
                ` : `
                  <svg width="${isCollisionSelected ? 42 : 26}" height="${isCollisionSelected ? 84 : 52}" viewBox="0 0 26 52" style="filter: drop-shadow(0 8px 12px rgba(0,0,0,0.95));">
                    <path d="M13 2 C 20 8, 22 18, 21 46 L 5 46 C 4 18, 6 8, 13 2 Z" fill="#0B132B" stroke="${isLiveTracked || isCollisionSelected ? haloBorderColor : (isArrived ? '#10B981' : isAnchored ? '#F59E0B' : (v.riskStatus === 'CRITICAL' ? '#EF4444' : v.riskStatus === 'HIGH' ? '#F59E0B' : '#00F0FF'))}" stroke-width="1.8" />
                    <path d="M13 4 C 18 9, 20 18, 19 44 L 7 44 C 6 18, 8 9, 13 4 Z" fill="#1E293B" />
                    <rect x="9" y="11" width="3.5" height="5" rx="0.5" fill="#EF4444" />
                    <rect x="13.5" y="11" width="3.5" height="5" rx="0.5" fill="#38BDF8" />
                    <rect x="9" y="18" width="3.5" height="5" rx="0.5" fill="#F59E0B" />
                    <rect x="13.5" y="18" width="3.5" height="5" rx="0.5" fill="#10B981" />
                    <rect x="9" y="25" width="3.5" height="5" rx="0.5" fill="#00F0FF" />
                    <rect x="13.5" y="25" width="3.5" height="5" rx="0.5" fill="#EF4444" />
                    <rect x="9" y="32" width="3.5" height="5" rx="0.5" fill="#F59E0B" />
                    <rect x="13.5" y="32" width="3.5" height="5" rx="0.5" fill="#38BDF8" />
                    <rect x="8" y="39" width="10" height="5" rx="1" fill="#F8FAFC" stroke="#94A3B8" stroke-width="0.7" />
                    <line x1="10" y1="41" x2="16" y2="41" stroke="#00F0FF" stroke-width="1" />
                    <rect x="11.5" y="44.5" width="3" height="1.8" rx="0.5" fill="#EF4444" />
                  </svg>
                `}
              </div>

              <!-- Vessel Status HUD Badge -->
              ${isArrived ? `
                <div class="vessel-hud-badge mt-1 px-1.5 py-0.5 rounded bg-emerald-950/95 border border-emerald-400 text-[8px] font-mono text-white whitespace-nowrap font-bold flex items-center gap-1 shadow-2xl backdrop-blur">
                  <span class="text-emerald-400">✓</span>
                  <span>${isLiveTracked && liveVesselTracking.vesselName ? liveVesselTracking.vesselName : v.name}</span>
                  <span class="px-1 py-0.2 rounded bg-emerald-900/80 text-emerald-300 text-[7px] border border-emerald-500/40">REACHED DESTINATION</span>
                </div>
              ` : isAnchored ? `
                <div class="vessel-hud-badge mt-1 px-1.5 py-0.5 rounded bg-[#070D1E]/95 border border-amber-500/60 text-[8px] font-mono text-white whitespace-nowrap font-bold flex items-center gap-1 shadow-2xl backdrop-blur">
                  <span class="text-amber-400">⚓</span>
                  <span>${isLiveTracked && liveVesselTracking.vesselName ? liveVesselTracking.vesselName : v.name}</span>
                  <span class="px-1 py-0.2 rounded bg-amber-950 text-amber-300 text-[7px] border border-amber-500/30">#${v.waitQueueRank || '1'} QUEUE</span>
                  <span class="text-slate-300 text-[7px]">${v.waitHours || 6}h wait</span>
                </div>
              ` : `
                <div class="vessel-hud-badge mt-1 px-1.5 py-0.5 rounded bg-black/95 border ${isCollisionTargetVessel ? 'border-red-500/70' : isCollisionOwnVessel ? 'border-cyan-400/70' : 'border-slate-700'} ${isCollisionSelected ? 'text-[10px]' : 'text-[8px]'} font-mono text-white whitespace-nowrap font-bold flex items-center gap-1 shadow-2xl backdrop-blur">
                  <span>${isLiveTracked && liveVesselTracking.vesselName ? liveVesselTracking.vesselName : v.name}</span>
                  <span class="vessel-speed-text text-[#00F0FF]">${speed} kn</span>
                  ${isLiveTracked && liveVesselTracking.roleLabel ? `
                    <span class="vessel-route-tag px-1 py-0.2 rounded text-[7px] font-bold ${
                      liveVesselTracking.role === 'SAFE' ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40' :
                      liveVesselTracking.role === 'SHORTEST' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40' :
                      'bg-amber-950 text-amber-300 border border-amber-500/40'
                    }">
                      ${liveVesselTracking.role === 'SAFE' ? '★ SAFE' : liveVesselTracking.role === 'SHORTEST' ? '⚡ SHORTEST' : '⚓ CURRENT'}
                    </span>
                  ` : `
                    <span class="${v.manualHelm ? 'text-amber-400' : (v.isLiveAIS ? 'text-emerald-400' : 'text-cyan-400')} text-[7px]">${v.manualHelm ? '● HELM' : (v.isLiveAIS ? '● LIVE' : '● SIM')}</span>
                  `}
                </div>
              `}
            </div>
          `;
        } else {
          // Level of Detail (LOD): Sleek AIS Tactical Directional Glyph (prevents clumpiness across the fleet)
          const strokeColor = isAnchored ? '#F59E0B' : (v.riskStatus === 'CRITICAL' ? '#EF4444' : (v.riskStatus === 'HIGH' ? '#F59E0B' : '#00F0FF'));
          el.innerHTML = `
            <div class="relative flex ${mode === 'collision' ? 'flex-col-reverse' : 'flex-col'} items-center group">
              <!-- Tactical AIS Arrow -->
              <div class="ship-rotator relative flex items-center justify-center group-hover:scale-125 transition-transform" style="transform: rotate(${screenHeadingDeg}deg); transform-origin: center center;">
                <svg width="18" height="24" viewBox="0 0 18 24" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.85));">
                  <path d="M9 2 L16 20 L9 16 L2 20 Z" fill="#070D1E" stroke="${strokeColor}" stroke-width="1.8" />
                  <circle cx="9" cy="11" r="1.5" fill="${strokeColor}" />
                </svg>
              </div>

              <!-- Sleek Compact Fleet Tag -->
              <div class="vessel-hud-badge ${mode === 'collision' ? 'mb-0.5' : 'mt-0.5'} px-1 py-0.2 rounded bg-black/85 border border-slate-700/80 text-[7.5px] font-mono text-slate-300 whitespace-nowrap flex items-center gap-1 shadow group-hover:border-[#00F0FF] group-hover:text-white transition-all">
                <span>${escapeMapLabel(v.name || v.id)}</span>
                <span class="vessel-speed-text text-[#00F0FF] text-[7px] font-bold">${v.speed}k</span>
              </div>
            </div>
          `;
        }

        markerObj = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([lon, lat])
          .addTo(map.current);

        markerObj._isDetailed = isSelected;
        markersRef.current[vKey] = markerObj;
      }

      // Smoothly advance coordinate with geodetic interpolation
      markerObj.setLngLat([lon, lat]);

      // Update rotation & speed without destroying DOM
      const markerEl = markerObj.getElement();
      markerEl.style.zIndex = isSelected ? '100' : '20';
      markerEl.style.opacity = isManeuverEngaged && isCollisionOwnVessel ? '0.42' : '1';
      const rotator = markerEl.querySelector('.ship-rotator');
      if (rotator) {
        rotator.style.transform = `rotate(${screenHeadingDeg}deg)`;
      }

      const speedText = markerEl.querySelector('.vessel-speed-text');
      if (speedText) {
        speedText.textContent = isSelected ? `${speed} kn` : `${speed}k`;
      }

      if (isLiveTracked && liveVesselTracking.roleLabel) {
        const routeBadgeEl = markerEl.querySelector('.vessel-route-tag');
        if (routeBadgeEl) {
          routeBadgeEl.textContent = liveVesselTracking.role === 'SAFE' ? '★ SAFE' : liveVesselTracking.role === 'SHORTEST' ? '⚡ SHORTEST' : '⚓ CURRENT';
          routeBadgeEl.className = `vessel-route-tag px-1 py-0.2 rounded text-[7px] font-bold ${
            liveVesselTracking.role === 'SAFE' ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40' :
            liveVesselTracking.role === 'SHORTEST' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40' :
            'bg-amber-950 text-amber-300 border border-amber-500/40'
          }`;
        }
        const selectionHalo = markerEl.querySelector('.selection-halo');
        if (selectionHalo) {
          const haloBorderColor = liveVesselTracking.role === 'SAFE' ? '#10B981' : liveVesselTracking.role === 'SHORTEST' ? '#00F0FF' : '#F59E0B';
          selectionHalo.style.borderColor = haloBorderColor;
        }
      }
    });

    // Fallback dedicated tracked vessel marker if active vessel wasn't matched in context fleet
    if (liveVesselTracking && !hasUpdatedLiveTracked && liveVesselTracking.lon !== undefined && liveVesselTracking.lat !== undefined) {
      const fallbackKey = 'vessel-live-tracked-fallback';
      let fallbackMarker = markersRef.current[fallbackKey];
      const haloBorderColor = liveVesselTracking.role === 'SAFE' ? '#10B981' : liveVesselTracking.role === 'SHORTEST' ? '#00F0FF' : '#F59E0B';
      const fallbackScreenHeading = ((Number(liveVesselTracking.heading || 0) - Number(map.current?.getBearing?.() || 0)) % 360 + 360) % 360;
      if (!fallbackMarker) {
        const el = document.createElement('div');
        el.className = 'cursor-pointer flex flex-col items-center select-none';
        el.style.zIndex = '120';
        el.innerHTML = `
          <div class="relative flex flex-col items-center group">
            <div class="selection-halo absolute -top-3 -left-3 w-14 h-14 rounded-full border-2 animate-ping opacity-75 pointer-events-none" style="border-color: ${haloBorderColor};"></div>
            <div class="ship-rotator relative flex flex-col items-center" style="transform: rotate(${fallbackScreenHeading}deg); transform-origin: center center; transition: transform 0.3s ease-out;">
              <div class="wake-trail" style="position: absolute; top: 36px; left: 50%; transform: translateX(-50%); width: 22px; height: 58px; background: linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(147,197,253,0.5) 40%, rgba(56,189,248,0.15) 80%, transparent 100%); clip-path: polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%); filter: blur(1px); animation: wakeChurn 1.4s ease-in-out infinite; pointer-events: none;"></div>
              <svg width="26" height="52" viewBox="0 0 26 52" style="filter: drop-shadow(0 6px 10px rgba(0,0,0,0.95));">
                <path d="M13 2 C 20 8, 22 18, 21 46 L 5 46 C 4 18, 6 8, 13 2 Z" fill="#0B132B" stroke="${haloBorderColor}" stroke-width="1.8" />
                <path d="M13 4 C 18 9, 20 18, 19 44 L 7 44 C 6 18, 8 9, 13 4 Z" fill="#1E293B" />
                <rect x="9" y="11" width="3.5" height="5" rx="0.5" fill="#EF4444" />
                <rect x="13.5" y="11" width="3.5" height="5" rx="0.5" fill="#38BDF8" />
                <rect x="9" y="18" width="3.5" height="5" rx="0.5" fill="#F59E0B" />
                <rect x="13.5" y="18" width="3.5" height="5" rx="0.5" fill="#10B981" />
                <rect x="9" y="25" width="3.5" height="5" rx="0.5" fill="#00F0FF" />
                <rect x="13.5" y="25" width="3.5" height="5" rx="0.5" fill="#EF4444" />
                <rect x="8" y="39" width="10" height="5" rx="1" fill="#F8FAFC" stroke="#94A3B8" stroke-width="0.7" />
                <line x1="10" y1="41" x2="16" y2="41" stroke="#00F0FF" stroke-width="1" />
              </svg>
            </div>
            <div class="vessel-hud-badge mt-1 px-1.5 py-0.5 rounded bg-black/95 border border-slate-700 text-[8px] font-mono text-white whitespace-nowrap font-bold flex items-center gap-1 shadow-2xl backdrop-blur">
              <span>${liveVesselTracking.vesselName || 'MV PACIFIC VOYAGER'}</span>
              <span class="vessel-speed-text text-[#00F0FF]">${liveVesselTracking.speed || 15.4} kn</span>
              <span class="vessel-route-tag px-1 py-0.2 rounded text-[7px] font-bold ${
                liveVesselTracking.role === 'SAFE' ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40' :
                liveVesselTracking.role === 'SHORTEST' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40' :
                'bg-amber-950 text-amber-300 border border-amber-500/40'
              }">
                ${liveVesselTracking.role === 'SAFE' ? '★ SAFE' : liveVesselTracking.role === 'SHORTEST' ? '⚡ SHORTEST' : '⚓ CURRENT'}
              </span>
            </div>
          </div>
        `;
        fallbackMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([liveVesselTracking.lon, liveVesselTracking.lat])
          .addTo(map.current);
        markersRef.current[fallbackKey] = fallbackMarker;
      } else {
        fallbackMarker.setLngLat([liveVesselTracking.lon, liveVesselTracking.lat]);
        const rotator = fallbackMarker.getElement().querySelector('.ship-rotator');
        if (rotator) rotator.style.transform = `rotate(${fallbackScreenHeading}deg)`;
      }
    } else if (hasUpdatedLiveTracked && markersRef.current['vessel-live-tracked-fallback']) {
      try { markersRef.current['vessel-live-tracked-fallback'].remove(); } catch (e) {}
      delete markersRef.current['vessel-live-tracked-fallback'];
    }
  }, [vessels, activeVessel, setSelectedVesselId, onSelectVessel, isMapLoaded, mapLayers, liveVesselTracking, focusSelectedVesselOnly, mode, collisionPair, hideLiveVesselDuringSimulation, routeSimulation?.active, isManeuverEngaged]);

  // Independent digital-twin ghost used by Route Optimization simulation.
  // It is deliberately separate from liveVesselTracking so AIS markers never move.
  // The marker persists during playback; only its coordinate and bow rotation update.
  useEffect(() => {
    if (!map.current || !isMapLoaded || !['routes', 'weather', 'delay'].includes(mode) || !routeSimulation?.active) {
      if (routeSimulationMarkerRef.current) {
        try { routeSimulationMarkerRef.current.remove(); } catch (e) {}
        routeSimulationMarkerRef.current = null;
      }
      return undefined;
    }

    const initialPosition = routeSimulation.position;
    if (!Array.isArray(initialPosition) || initialPosition.length < 2 ||
        !Number.isFinite(Number(initialPosition[0])) || !Number.isFinite(Number(initialPosition[1]))) {
      return undefined;
    }

    const ghostEl = document.createElement('div');
    ghostEl.className = 'flex flex-col items-center pointer-events-none select-none';
    ghostEl.innerHTML = `
      <div class="relative flex items-center justify-center">
        <div class="absolute w-11 h-11 rounded-full border-2 border-dashed border-[#00F0FF] opacity-60 animate-pulse"></div>
        <div class="route-simulation-rotator w-8 h-8 rounded-full bg-cyan-950/85 border-2 border-[#00F0FF] flex items-center justify-center shadow-[0_0_20px_rgba(0,240,255,0.9)]" style="transform-origin:center;transition:transform 120ms linear">
          <span class="text-[#00F0FF] text-sm font-black leading-none">▲</span>
        </div>
      </div>
      <div class="mt-1 rounded-lg border border-cyan-400 bg-[#050B18]/95 px-2 py-1 text-center font-mono shadow-2xl backdrop-blur whitespace-nowrap">
        <div class="text-[8px] font-black uppercase tracking-wider text-cyan-200">DIGITAL-TWIN GHOST · NOT LIVE</div>
        <div class="route-simulation-telemetry mt-0.5 text-[7.5px] font-bold text-white"></div>
      </div>
    `;

    // MapLibre requires a valid LngLat before addTo(); otherwise its marker
    // update path attempts to read `.lng` from an undefined internal value.
    const marker = new maplibregl.Marker({ element: ghostEl, offset: [0, -12] })
      .setLngLat([Number(initialPosition[0]), Number(initialPosition[1])])
      .addTo(map.current);
    const alignBowToRoute = () => {
      const rotator = ghostEl.querySelector('.route-simulation-rotator');
      if (!rotator) return;
      const trueHeading = Number(rotator.dataset.trueHeading || 0);
      const mapBearing = Number(map.current?.getBearing?.() || 0);
      const screenHeading = ((trueHeading - mapBearing) % 360 + 360) % 360;
      rotator.style.transform = `rotate(${screenHeading}deg)`;
    };
    marker._alignBowToRoute = alignBowToRoute;
    routeSimulationMarkerRef.current = marker;
    map.current.on('rotate', alignBowToRoute);

    return () => {
      try { map.current?.off('rotate', alignBowToRoute); } catch (e) {}
      try { marker.remove(); } catch (e) {}
      if (routeSimulationMarkerRef.current === marker) routeSimulationMarkerRef.current = null;
    };
  }, [isMapLoaded, mode, routeSimulation?.active]);

  useEffect(() => {
    const marker = routeSimulationMarkerRef.current;
    if (!marker || !routeSimulation?.active) return;
    const position = routeSimulation.position;
    if (!Array.isArray(position) || position.length < 2 ||
        !Number.isFinite(Number(position[0])) || !Number.isFinite(Number(position[1]))) return;

    const heading = ((Number(routeSimulation.heading || 0) % 360) + 360) % 360;
    const speed = Number(routeSimulation.speedKnots || 0).toFixed(1);
    const progress = Math.round(Number(routeSimulation.progress || 0) * 100);
    marker.setLngLat([Number(position[0]), Number(position[1])]);

    const markerElement = marker.getElement();
    const rotator = markerElement.querySelector('.route-simulation-rotator');
    if (rotator) rotator.dataset.trueHeading = String(heading);
    const telemetry = markerElement.querySelector('.route-simulation-telemetry');
    if (telemetry) telemetry.textContent = `${speed} kn · ${progress}% · ${Math.round(heading).toString().padStart(3, '0')}°`;
    marker._alignBowToRoute?.();
  }, [routeSimulation?.active, routeSimulation?.heading, routeSimulation?.position, routeSimulation?.progress, routeSimulation?.speedKnots]);

  // Auto-center camera smoothly when active vessel changes
  useEffect(() => {
    if (!map.current || !activeVessel || !isMapLoaded) return;
    if (mode === 'collision' && isManeuverEngaged) return;
    if (mode === 'weather') return;
    if (mode !== 'congestion' && mode !== 'turnaround') {
      const centerLon = (liveVesselTracking && liveVesselTracking.lon !== undefined) ? liveVesselTracking.lon : activeVessel.lon;
      const centerLat = (liveVesselTracking && liveVesselTracking.lat !== undefined) ? liveVesselTracking.lat : activeVessel.lat;
      const routeCoordinates = (activeRoutesOverlay?.routes || [])
        .flatMap(route => route?.coordinates || []);
      const vesselRouteCoordinates = [
        [centerLon, centerLat],
        ...(activeVessel.plannedRoute || []),
        ...(activeVessel.predictedRoute || []),
        ...(Array.isArray(activeVessel.destCoords) ? [activeVessel.destCoords] : []),
      ];
      const visibleRoute = (routeCoordinates.length ? routeCoordinates : vesselRouteCoordinates)
        .filter(point => Array.isArray(point) && point.length >= 2 && point.every(value => Number.isFinite(Number(value))));
      if (['eta', 'delay'].includes(mode) && visibleRoute.length > 1) {
        const bounds = new maplibregl.LngLatBounds();
        visibleRoute.forEach(point => bounds.extend([Number(point[0]), Number(point[1])]));
        map.current.fitBounds(bounds, {
          padding: 85,
          maxZoom: 8.5,
          duration: 1000,
        });
        return;
      }
      map.current.flyTo({
        center: [centerLon, centerLat],
        zoom: Math.max(map.current.getZoom(), 7.0),
        duration: 1000
      });
    }
  }, [activeVessel?.id, isMapLoaded, mode]);

  // 5. Camera follow lock (Auto-tracking active ship as it moves)
  useEffect(() => {
    if (mode === 'collision' && isManeuverEngaged) return;
    if (isFollowing && map.current) {
      const simulatedPosition = routeSimulation?.active ? routeSimulation.position : null;
      const followLon = Array.isArray(simulatedPosition)
        ? simulatedPosition[0]
        : (liveVesselTracking && liveVesselTracking.lon !== undefined) ? liveVesselTracking.lon : activeVessel?.lon;
      const followLat = Array.isArray(simulatedPosition)
        ? simulatedPosition[1]
        : (liveVesselTracking && liveVesselTracking.lat !== undefined) ? liveVesselTracking.lat : activeVessel?.lat;
      if (followLon !== undefined && followLat !== undefined) {
        map.current.easeTo({
          center: [followLon, followLat],
          duration: 400
        });
      }
    }
  }, [isFollowing, activeVessel?.lat, activeVessel?.lon, liveVesselTracking?.lon, liveVesselTracking?.lat, routeSimulation?.active, routeSimulation?.position]);

  // Camera Actions
  const centerOnVessel = () => {
    if (!map.current) return;
    map.current.flyTo({
      center: [activeVessel.lon, activeVessel.lat],
      zoom: 9.5,
      duration: 1200
    });
  };

  const zoomToRoute = () => {
    if (!map.current || !activeVessel.plannedRoute) return;
    const bounds = new maplibregl.LngLatBounds();
    bounds.extend([activeVessel.originCoords[0], activeVessel.originCoords[1]]);
    bounds.extend([activeVessel.destCoords[0], activeVessel.destCoords[1]]);
    bounds.extend([activeVessel.lon, activeVessel.lat]);
    map.current.fitBounds(bounds, { padding: 90, duration: 1500 });
  };

  const zoomToPort = () => {
    if (!map.current) return;
    map.current.flyTo({
      center: [activePort.lon, activePort.lat],
      zoom: 13.6,
      pitch: 56,
      bearing: 30,
      duration: 1500
    });
  };

  const zoomToCollision = () => {
    if (!map.current) return;
    const collisionCenter = Array.isArray(collisionPair?.coords)
      ? collisionPair.coords
      : customCenter || [activeVessel.lon ?? activeVessel.longitude, activeVessel.lat ?? activeVessel.latitude];
    map.current.flyTo({
      center: collisionCenter,
      zoom: customZoom || 11.2,
      pitch: 48,
      bearing: 42,
      duration: 1500
    });
  };

  const toggle3DView = () => {
    if (!map.current) return;
    const newPitch = is3D ? 0 : 56;
    const newBearing = is3D ? 0 : activeVessel.course || 35;
    map.current.easeTo({ pitch: newPitch, bearing: newBearing, duration: 1200 });
    setIs3D(!is3D);
  };

  // User updates Start (Origin) and End (Destination) of ship
  const handleApplyVoyage = () => {
    setVesselVoyage(activeVessel.id, tempOrigin, tempDest);
    setVoyageModalOpen(false);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070D1E] font-mono select-none" style={{ height, minHeight: typeof height === 'string' && height.includes('px') ? height : '350px' }}>
      {/* ── MapLibre GL Interactive Real Map Container ── */}
      <div ref={mapContainer} className="w-full h-full min-h-[350px]" />

      {/* ── Mode Delay Floating Left Controls Stack (Matches Reference UI) ── */}
      {mode === 'delay' && (
        <div className="absolute left-4 top-4 z-30 flex flex-col items-center bg-[#070D1E]/90 backdrop-blur-md border border-[#1E293B] rounded-lg p-1 shadow-2xl space-y-1 pointer-events-auto">
          <button
            onClick={() => map.current?.zoomIn()}
            className="w-8 h-8 rounded flex items-center justify-center text-slate-300 hover:text-[#00F0FF] hover:bg-[#0B1528] text-base font-bold transition-all"
            title="Zoom In"
          >
            +
          </button>
          <button
            onClick={() => map.current?.zoomOut()}
            className="w-8 h-8 rounded flex items-center justify-center text-slate-300 hover:text-[#00F0FF] hover:bg-[#0B1528] text-base font-bold transition-all"
            title="Zoom Out"
          >
            −
          </button>
          <div className="w-5 h-[1px] bg-[#1E293B] my-0.5" />
          <button
            onClick={() => {
              map.current?.easeTo({ pitch: 52, bearing: 16, duration: 800 });
              setIs3D(true);
            }}
            className={`w-8 h-8 rounded flex items-center justify-center text-[10px] font-bold tracking-wider transition-all ${
              is3D ? 'bg-[#00F0FF]/20 text-[#00F0FF] border border-[#00F0FF]/40' : 'text-slate-400 hover:text-white hover:bg-[#0B1528]'
            }`}
            title="3D Oblique View"
          >
            3D
          </button>
          <button
            onClick={() => {
              map.current?.easeTo({ pitch: 0, bearing: 0, duration: 800 });
              setIs3D(false);
            }}
            className={`w-8 h-8 rounded flex items-center justify-center text-[10px] font-bold tracking-wider transition-all ${
              !is3D ? 'bg-[#00F0FF]/20 text-[#00F0FF] border border-[#00F0FF]/40' : 'text-slate-400 hover:text-white hover:bg-[#0B1528]'
            }`}
            title="2D Top-down View"
          >
            2D
          </button>
          <div className="w-5 h-[1px] bg-[#1E293B] my-0.5" />
          <button
            onClick={() => {
              const nextLayer = baseLayer === 'SATELLITE' ? 'DARK' : 'SATELLITE';
              setBaseLayer(nextLayer);
              if (map.current) {
                const styleUri = nextLayer === 'SATELLITE'
                  ? 'https://tiles.stadiamaps.com/styles/alidade_satellite.json'
                  : 'https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json';
                map.current.setStyle(styleUri);
              }
            }}
            className="w-8 h-8 rounded flex items-center justify-center text-slate-400 hover:text-[#00F0FF] hover:bg-[#0B1528] transition-all"
            title="Toggle Map Satellite/Dark Style"
          >
            <Layers className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              map.current?.flyTo({
                center: [86.5, 7.8],
                zoom: 4.6,
                pitch: 52,
                bearing: 16,
                duration: 1200
              });
            }}
            className="w-8 h-8 rounded flex items-center justify-center text-slate-400 hover:text-[#00F0FF] hover:bg-[#0B1528] transition-all"
            title="Reset Corridor View"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── Top Left: Telemetry Badge & Voyage Controls ── */}
      {showControls && mode !== 'delay' && mode !== 'turnaround' && mode !== 'collision' && (
        <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 pointer-events-auto">
          {/* Status Source Badge */}
          <div className="bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded px-3 py-1.5 shadow-2xl flex items-center gap-2.5 text-[10px]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-white font-extrabold tracking-wider">● LIVE AIS CONNECTED</span>
            <span className="text-slate-500">|</span>
            <span className="text-[#00F0FF] font-bold">{aisStatus.messagesPerMin}/min</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-300">Target: <strong className="text-white">{activeVessel.name}</strong></span>
          </div>

          {/* Voyage Route Configurator Trigger ("Start of ships ending is decided by us") */}
          <button
            onClick={() => setVoyageModalOpen(true)}
            className="px-3 py-1.5 bg-[#0B132B]/95 hover:bg-cyan-950 border border-[#00F0FF]/50 hover:border-[#00F0FF] rounded text-[10px] text-[#00F0FF] font-bold flex items-center gap-2 shadow-2xl transition-all"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>VOYAGE: {activeVessel.origin} ➔ {activeVessel.destination} (CUSTOMIZE)</span>
          </button>
        </div>
      )}

      {/* ── Top Right: Nautical Navigation & Camera Controls ── */}
      {showControls && mode !== 'delay' && mode !== 'turnaround' && (
        <div className="absolute top-3 right-3 z-20 flex items-center gap-2 pointer-events-auto flex-wrap justify-end">
          
          {/* Group 1: Map View & Layers */}
          <div className="flex items-center bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-0.5 shadow-xl">
            <button
              onClick={toggle3DView}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
                is3D
                  ? 'bg-[#00F0FF] text-black shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1E293B]'
              }`}
              title="Toggle 3D Camera Pitch"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{is3D ? '3D' : '2D'}</span>
            </button>

            <button
              onClick={() => setShowDistanceOverlay(!showDistanceOverlay)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
                showDistanceOverlay
                  ? 'text-[#00F0FF] bg-cyan-950/80 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white hover:bg-[#1E293B]'
              }`}
              title="Toggle Live Inter-Ship Distance Vectors"
            >
              <Ruler className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">DIST</span>
            </button>

            <button
              onClick={() => setLayerDrawerOpen(!layerDrawerOpen)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
                layerDrawerOpen
                  ? 'text-[#00F0FF] bg-cyan-950/80 border border-cyan-500/40'
                  : 'text-slate-300 hover:text-white hover:bg-[#1E293B]'
              }`}
              title="Toggle Map Layers"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">LAYERS</span>
            </button>

            <button
              onClick={() => setShowRouteLegend(p => !p)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
                showRouteLegend
                  ? 'bg-[#00F0FF] text-black shadow-[0_0_10px_rgba(0,240,255,0.5)]'
                  : 'text-emerald-400 hover:text-white hover:bg-[#1E293B]'
              }`}
              title="What does each route line mean? (Complete Route Lines Guide)"
            >
              <Route className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ROUTE GUIDE</span>
            </button>
          </div>

          {/* Group 2: Operational Overlays */}
          <div className="flex items-center bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-0.5 shadow-xl">
            {activeVessel.routeAlternatives && (
              <button
                onClick={() => setShowRouteSelector(!showRouteSelector)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
                  showRouteSelector
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/60'
                    : 'text-slate-400 hover:text-emerald-300 hover:bg-[#1E293B]'
                }`}
                title="Toggle Safe/Best Route Selection HUD"
              >
                <Route className="w-3.5 h-3.5" />
                <span className="hidden md:inline">ROUTES</span>
              </button>
            )}

            <button
              onClick={() => setShowProximityPanel(!showProximityPanel)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
                showProximityPanel
                  ? 'text-[#00F0FF] bg-cyan-950/80 border border-cyan-500/50'
                  : 'text-slate-400 hover:text-cyan-300 hover:bg-[#1E293B]'
              }`}
              title="Toggle Inter-Ship Proximity Panel"
            >
              <Activity className="w-3.5 h-3.5" />
              <span className="hidden md:inline">PROXIMITY</span>
            </button>

            <button
              onClick={() => setMatrixModalOpen(true)}
              className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-400 hover:text-white hover:bg-[#1E293B] flex items-center gap-1 transition-all"
              title="Open Pairwise Fleet Separation Distance Matrix"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">MATRIX</span>
            </button>
          </div>

          {/* Group 3: Quick Camera Presets */}
          <div className="flex items-center bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl overflow-hidden shadow-xl text-[10px]">
            {mode === 'collision' ? (
              <button
                onClick={zoomToCollision}
                className="px-2.5 py-1 text-[#00F0FF] hover:text-white hover:bg-cyan-950/80 font-black flex items-center gap-1 transition-colors"
                title="Zoom to CPA Zone"
              >
                <Crosshair className="w-3 h-3" />
                <span>CPA ZONE</span>
              </button>
            ) : (
              <>
                <button
                  onClick={() => setIsFollowing(!isFollowing)}
                  className={`px-2.5 py-1 font-bold flex items-center gap-1 transition-colors border-r border-[#1E293B] ${
                    isFollowing ? 'bg-emerald-500 text-black' : 'text-slate-300 hover:text-white hover:bg-[#1E293B]'
                  }`}
                  title={isFollowing ? 'Tracking active vessel (Click to unlock)' : 'Lock camera to active vessel'}
                >
                  <Crosshair className="w-3 h-3" />
                  <span>{isFollowing ? 'LOCKED' : 'TRACK'}</span>
                </button>
                <button
                  onClick={centerOnVessel}
                  className="px-2 py-1 text-slate-300 hover:text-white hover:bg-[#1E293B] border-r border-[#1E293B] font-bold"
                  title="Center on Ship"
                >
                  SHIP
                </button>
                <button
                  onClick={zoomToRoute}
                  className="px-2 py-1 text-slate-300 hover:text-white hover:bg-[#1E293B] border-r border-[#1E293B] font-bold"
                  title="View Complete Route Corridor"
                >
                  ROUTE
                </button>
                <button
                  onClick={zoomToPort}
                  className="px-2 py-1 text-slate-300 hover:text-white hover:bg-[#1E293B] border-r border-[#1E293B] font-bold"
                  title="Zoom to Commercial Port"
                >
                  PORT
                </button>
                <button
                  onClick={zoomToCollision}
                  className="px-2 py-1 text-slate-300 hover:text-white hover:bg-[#1E293B] font-bold"
                  title="Zoom to CPA Zone"
                >
                  CPA
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Modal: Custom Origin & Destination Voyage Setter ── */}
      {voyageModalOpen && (
        <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-[#0B132B] border border-[#00F0FF]/50 rounded-xl p-4 w-96 shadow-2xl space-y-3 font-mono">
            <div className="flex justify-between items-center border-b border-[#1E293B] pb-2">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <Navigation className="w-4 h-4 text-[#00F0FF]" /> CUSTOMIZE VOYAGE PATH
              </span>
              <button onClick={() => setVoyageModalOpen(false)} className="text-slate-400 hover:text-white text-xs">✕</button>
            </div>

            <p className="text-[10px] text-slate-300">
              Select the start origin and destination port for <strong>{activeVessel.name}</strong>. Real maritime routes and waypoints will recalculate automatically.
            </p>

            <div className="space-y-2 text-xs">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">START PORT (ORIGIN)</label>
                <select
                  value={tempOrigin}
                  onChange={(e) => setTempOrigin(e.target.value)}
                  className="w-full bg-[#070D1E] text-white border border-[#1E293B] rounded p-1.5 text-[11px] focus:outline-none focus:border-[#00F0FF]"
                >
                  {ports.map(p => (
                    <option key={p.code} value={p.name}>{p.name} ({p.code}) - {p.country}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">END PORT (DESTINATION)</label>
                <select
                  value={tempDest}
                  onChange={(e) => setTempDest(e.target.value)}
                  className="w-full bg-[#070D1E] text-white border border-[#1E293B] rounded p-1.5 text-[11px] focus:outline-none focus:border-[#00F0FF]"
                >
                  {ports.map(p => (
                    <option key={p.code} value={p.name}>{p.name} ({p.code}) - {p.country}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#1E293B]">
              <button
                onClick={() => setVoyageModalOpen(false)}
                className="px-3 py-1 rounded bg-[#070D1E] border border-slate-700 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyVoyage}
                className="px-3 py-1 rounded bg-[#00F0FF] text-black font-bold text-xs shadow-lg shadow-cyan-500/20"
              >
                Apply Voyage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Slide-Out Layer Controls Drawer ── */}
      {layerDrawerOpen && (
        <div className="absolute top-12 right-3 z-30 w-64 bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-lg p-3 text-xs shadow-2xl space-y-2 pointer-events-auto">
          <div className="flex justify-between items-center border-b border-[#1E293B] pb-1.5">
            <span className="text-[10px] font-bold text-white uppercase tracking-wider">MARITIME MAP LAYERS</span>
            <button onClick={() => setLayerDrawerOpen(false)} className="text-slate-400 hover:text-white text-[10px]">✕</button>
          </div>

          <div className="space-y-1.5 text-[10px]">
            {[
              { key: 'satellite', label: 'ESRI Satellite Imagery' },
              { key: 'marineChart', label: 'OpenSeaMap Marine Charts' },
              { key: 'aisVessels', label: 'Live AIS Vessels & Wake' },
              { key: 'shippingRoutes', label: 'TSS Shipping Corridors' },
              { key: 'ports', label: 'Commercial Ports & Terminals' },
              { key: 'anchorages', label: 'Port Anchorage Waiting Zones' },
              ...(mode === 'weather' ? [{ key: 'weatherHeatmap', label: 'Weather Risk Continuous Heatmap (Weather Mode)' }] : []),
              { key: 'storms', label: 'Cyclone Eye & Isobar Rings' },
              { key: 'wind', label: 'Wind Vector Particles' },
              { key: 'waves', label: 'Wave Swell Contours' },
              { key: 'trajectories', label: 'Predicted AI Trajectories' },
              { key: 'riskZones', label: 'CPA Collision Hazard Zone' }
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center justify-between cursor-pointer py-0.5 text-slate-300 hover:text-white">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={mapLayers[key] ?? true}
                  onChange={() => toggleMapLayer(key)}
                  className="accent-[#00F0FF] rounded"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {/* ── Route Switch Toast Notification ── */}
      {routeToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 bg-[#070D1E]/95 backdrop-blur-xl border border-emerald-500/80 rounded-xl px-4 py-2.5 text-xs font-mono shadow-2xl flex items-center gap-3 pointer-events-auto shadow-emerald-950/50 animate-pulse">
          <Award className="w-5 h-5 text-emerald-400 shrink-0" />
          <div>
            <span className="font-extrabold text-emerald-300 block">{routeToast.title}</span>
            <span className="text-[10px] text-slate-300">{routeToast.message}</span>
          </div>
          <button onClick={() => setRouteToast(null)} className="text-slate-400 hover:text-white text-xs ml-2">✕</button>
        </div>
      )}

      {/* ── Floating Safe & Best Route Selector HUD ("Indicate safe, best route and select route so ship goes that way") ── */}
      {showRouteSelector && activeVessel.routeAlternatives && (
        <div className="absolute top-16 left-3 z-30 w-84 max-w-[350px] bg-[#070D1E]/95 backdrop-blur-xl border border-emerald-500/50 rounded-xl p-3 shadow-2xl space-y-2 pointer-events-auto font-mono">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-1.5">
            <div className="flex items-center gap-2">
              <Route className="w-4 h-4 text-emerald-400" />
              <span className="text-[10px] font-extrabold text-white tracking-wider uppercase">ROUTE SELECTION & DISPATCH</span>
            </div>
            <button onClick={() => setShowRouteSelector(false)} className="text-slate-400 hover:text-white text-xs">✕</button>
          </div>

          <p className="text-[9px] text-slate-300">
            Select a route to guide <strong>{activeVessel.name}</strong>. The ship will steer and sail along the chosen waypoints:
          </p>

          <div className="space-y-1.5">
            {activeVessel.routeAlternatives.map(route => {
              const isSafe = !!route.isSafeBest;
              const isSelected = (activeVessel.activeRouteId || 'ROUTE_C') === route.id;

              return (
                <div
                  key={route.id}
                  onClick={() => handleRouteSelect(route.id)}
                  className={`p-2 rounded-lg border cursor-pointer transition-all ${
                    isSelected
                      ? (isSafe ? 'bg-emerald-950/90 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)]' : 'bg-cyan-950/90 border-[#00F0FF]')
                      : (isSafe ? 'bg-[#0B132B]/90 border-emerald-500/50 hover:border-emerald-400' : 'bg-[#0B132B]/90 border-slate-800 hover:border-slate-600')
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      {isSafe && <span className="text-emerald-400 text-[11px] font-black">★</span>}
                      <span className={`text-[10px] font-bold ${isSafe ? 'text-emerald-300' : 'text-white'}`}>
                        {route.name}
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-black ${
                      isSelected
                        ? 'bg-[#00F0FF] text-black shadow'
                        : (isSafe ? 'bg-emerald-900/90 text-emerald-200 border border-emerald-500/40 hover:bg-emerald-800' : 'bg-slate-800 text-slate-300 hover:bg-slate-700')
                    }`}>
                      {isSelected ? 'ACTIVE ON SHIP' : 'ENGAGE ROUTE'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-[8px] text-slate-300 mb-1">
                    <div>Dist: <strong className="text-white">{route.distanceNm} NM</strong></div>
                    <div>ETA: <strong className="text-white">{route.eta}</strong></div>
                    <div>Risk: <strong className={isSafe ? 'text-emerald-400' : (route.weather === 'High' ? 'text-red-400' : 'text-amber-400')}>{route.weather}</strong></div>
                  </div>

                  <p className="text-[8px] text-slate-400 leading-tight">
                    {route.description}
                  </p>

                  {isSafe && (
                    <div className="mt-1 text-[8px] text-emerald-400/90 font-bold flex items-center gap-1 pt-1 border-t border-emerald-900/50">
                      <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span>{route.riskBadge || '0% CYCLONE EXPOSURE • PARETO OPTIMAL'}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Floating Fleet Proximity HUD ("show distance between each ships") ── */}
      {showProximityPanel && (
        <div className="absolute top-16 right-3 z-30 w-84 max-w-[340px] bg-[#070D1E]/95 backdrop-blur-xl border border-cyan-500/40 rounded-xl p-3 shadow-2xl space-y-2 pointer-events-auto font-mono">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-1.5">
            <div className="flex items-center gap-2">
              <Ruler className="w-4 h-4 text-[#00F0FF]" />
              <span className="text-[10px] font-extrabold text-white tracking-wider uppercase">INTER-SHIP DISTANCES</span>
            </div>
            <button onClick={() => setShowProximityPanel(false)} className="text-slate-400 hover:text-white text-xs">✕</button>
          </div>

          <div className="text-[9px] text-slate-400 flex items-center justify-between">
            <span>Reference: <strong className="text-white">{activeVessel.name}</strong></span>
            <span className="text-[#00F0FF] font-bold">{liveInterDistances?.length || 0} Ships Tracked</span>
          </div>

          <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-1 pr-1">
            {(liveInterDistances || []).slice(0, 10).map((item) => (
              <div
                key={item.vesselId}
                onClick={() => setSelectedVesselId(item.vesselId)}
                className="p-1.5 rounded bg-[#0B132B]/80 hover:bg-[#101E3D] border border-[#1E293B] flex items-center justify-between cursor-pointer transition-colors text-[9px]"
              >
                <div>
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <span>{item.vesselName}</span>
                    <span className="text-slate-500 font-normal">({item.vesselType})</span>
                  </div>
                  <div className="text-[8px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <span>Brg: {item.bearingDeg}° {item.cardinal}</span>
                    <span>•</span>
                    <span>Spd: {item.speedKn} kn</span>
                  </div>
                </div>

                <div className="text-right flex flex-col items-end">
                  <div className="font-extrabold text-[#00F0FF] text-[10px]">
                    {item.distNm} NM
                  </div>
                  <div className="text-slate-400 text-[8px]">
                    ({item.distKm} km)
                  </div>
                  <span className={`px-1 py-0.2 mt-0.5 rounded text-[7px] font-bold border ${item.proximity.badgeClass}`}>
                    {item.proximity.label}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-1.5 border-t border-[#1E293B]">
            <button
              onClick={() => setMatrixModalOpen(true)}
              className="w-full py-1.5 rounded bg-cyan-950/80 hover:bg-[#00F0FF] text-[#00F0FF] hover:text-black border border-cyan-500/50 font-bold text-[9px] uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 shadow-lg"
            >
              <Maximize2 className="w-3 h-3" />
              VIEW FULL FLEET DISTANCE MATRIX
            </button>
          </div>
        </div>
      )}

      {/* ── Modal: Full Pairwise Fleet Distance Matrix ── */}
      {matrixModalOpen && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto font-mono">
          <div className="bg-[#070D1E] border border-cyan-500/50 rounded-2xl p-4 w-full max-w-4xl max-h-[85vh] shadow-2xl flex flex-col space-y-3">
            <div className="flex justify-between items-center border-b border-[#1E293B] pb-2">
              <div className="flex items-center gap-2">
                <Ruler className="w-5 h-5 text-[#00F0FF]" />
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                    FLEET INTER-SHIP SEPARATION MATRIX (NM & KM)
                  </h3>
                  <p className="text-[9px] text-slate-400">
                    Live Geodetic Haversine separation matrix between all commercial vessels in the operational theater.
                  </p>
                </div>
              </div>
              <button onClick={() => setMatrixModalOpen(false)} className="text-slate-400 hover:text-white text-sm">✕</button>
            </div>

            <div className="flex-1 overflow-auto custom-scrollbar border border-[#1E293B] rounded-lg">
              <table className="w-full text-left text-[9px] border-collapse">
                <thead>
                  <tr className="bg-[#0B132B] text-slate-300 border-b border-[#1E293B] sticky top-0 z-10">
                    <th className="p-2 border-r border-[#1E293B] font-extrabold text-white">VESSEL</th>
                    {fleetDistanceMatrix.vessels.map(v => (
                      <th key={v.id} className="p-2 border-r border-[#1E293B] whitespace-nowrap text-center">
                        <div className="font-bold text-white">{v.name.split(' ')[0]}</div>
                        <div className="text-[7px] text-slate-500">{v.type}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fleetDistanceMatrix.vessels.map(rowV => (
                    <tr key={rowV.id} className="hover:bg-[#0B132B]/60 border-b border-[#1E293B]/40">
                      <td className="p-2 border-r border-[#1E293B] font-bold text-white whitespace-nowrap bg-[#070D1E]/90 sticky left-0 z-5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: rowV.color || '#00F0FF' }} />
                          <span>{rowV.name}</span>
                        </div>
                      </td>
                      {fleetDistanceMatrix.vessels.map(colV => {
                        const cell = fleetDistanceMatrix.matrix[rowV.id]?.[colV.id];
                        if (!cell || rowV.id === colV.id) {
                          return (
                            <td key={colV.id} className="p-2 border-r border-[#1E293B]/40 text-center text-slate-600 bg-slate-900/20">
                              --
                            </td>
                          );
                        }
                        const isCritical = cell.distNm <= 3.0;
                        const isCaution = cell.distNm <= 15.0;

                        return (
                          <td
                            key={colV.id}
                            className={`p-2 border-r border-[#1E293B]/40 text-center cursor-pointer transition-colors ${
                              isCritical ? 'bg-red-950/40 text-red-300 hover:bg-red-900/50' : (isCaution ? 'bg-amber-950/30 text-amber-300 hover:bg-amber-900/40' : 'text-slate-300 hover:bg-cyan-950/30')
                            }`}
                            onClick={() => {
                              setSelectedVesselId(rowV.id);
                              setMatrixModalOpen(false);
                            }}
                            title={`Distance: ${cell.distNm} NM (${cell.distKm} km) | Bearing: ${cell.bearingDeg}°`}
                          >
                            <div className="font-bold">{cell.distNm} NM</div>
                            <div className="text-[7px] text-slate-400">{cell.distKm} km</div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#1E293B] text-[9px] text-slate-400">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-red-500" /> &lt; 3.0 NM Collision Risk</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-amber-500" /> 3.0 - 15.0 NM Proximity Caution</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-cyan-500" /> &gt; 15.0 NM Safe Passage</span>
              </div>
              <button
                onClick={() => setMatrixModalOpen(false)}
                className="px-3 py-1 rounded bg-[#0B132B] hover:bg-slate-800 text-white font-bold border border-slate-700"
              >
                Close Matrix
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Floating Ship Movement & Helm Controller ("Movement of ships controlled by us") ── */}
      {showControls && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-4xl pointer-events-auto">
          <ShipMovementController defaultExpanded={false} />
        </div>
      )}

      {/* ── Ubiquitous Route Line Legend Ribbon (Available on all pages) ── */}
      {showRouteLegendRibbon && <div className="absolute bottom-3.5 left-3.5 z-20 pointer-events-auto flex items-center gap-1.5 bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] hover:border-cyan-500/50 px-2.5 py-1.5 rounded-xl shadow-2xl transition-all max-w-[calc(100vw-30px)] sm:max-w-[760px] overflow-x-auto custom-scrollbar">
        <div className="flex items-center gap-1.5 pr-2 border-r border-slate-700/80 shrink-0">
          <Route className="w-3.5 h-3.5 text-[#00F0FF]" />
          <span className="text-[9px] font-mono font-black text-white uppercase tracking-wider">ROUTES GUIDE:</span>
        </div>

        <div className="flex items-center gap-2.5 text-[8px] font-mono shrink-0">
          {/* Emerald: Safe Route C */}
          <div
            className="flex items-center gap-1.5 cursor-pointer hover:scale-105 transition-transform"
            onClick={() => handleRouteSelect('ROUTE_C')}
            title="Route C (Static visual example — verify the backend A* result)"
          >
            <span className="w-3.5 h-1.5 rounded bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.9)]" />
            <span className="text-emerald-300 font-bold whitespace-nowrap">★ Safe Route (Route C)</span>
          </div>

          {/* Amber: Current Route A */}
          <div
            className="flex items-center gap-1.5 cursor-pointer hover:scale-105 transition-transform"
            onClick={() => handleRouteSelect('ROUTE_A')}
            title="Current Baseline Route A (Scheduled Track - Passes through Category 2 storm eyewall)"
          >
            <span className="w-3.5 h-0 border-t-2 border-dashed border-[#F59E0B]" />
            <span className="text-amber-300 font-bold whitespace-nowrap">⚓ Current Route (Route A)</span>
          </div>

          {/* Cyan: Best Shortest Route D */}
          <div
            className="flex items-center gap-1.5 cursor-pointer hover:scale-105 transition-transform"
            onClick={() => handleRouteSelect('ROUTE_D')}
            title="Best Shortest Route D (Minimum Distance: 785 NM - Fast transit but traffic & head-currents)"
          >
            <span className="w-3.5 h-1.5 rounded bg-[#00F0FF] shadow-[0_0_8px_rgba(0,240,255,0.9)]" />
            <span className="text-[#00F0FF] font-bold whitespace-nowrap">⚡ Best Shortest (Route D)</span>
          </div>

          {/* Sky Blue: South Detour Route B */}
          <div
            className="flex items-center gap-1.5 cursor-pointer hover:scale-105 transition-transform"
            onClick={() => handleRouteSelect('ROUTE_B')}
            title="Route B (South Ocean Detour Bypass - +43 NM Safe Clearance)"
          >
            <span className="w-3.5 h-0 border-t-2 border-dashed border-[#38BDF8]" />
            <span className="text-sky-300 font-bold whitespace-nowrap">🔄 South Bypass (Route B)</span>
          </div>

          {/* Deep Blue: Historical Sunk Track */}
          <div className="flex items-center gap-1.5" title="Historical Sunk AIS Track (Past Recorded GPS Positions)">
            <span className="w-3.5 h-1 rounded bg-[#0284C7]" />
            <span className="text-blue-300 whitespace-nowrap">Historical AIS</span>
          </div>

          {/* Gold: Predicted Forward Trajectory */}
          <div className="flex items-center gap-1.5" title="Predicted 24h-72h AI Forward Kinematic Trajectory">
            <span className="w-3.5 h-0 border-t-2 border-dashed border-[#F59E0B]" />
            <span className="text-amber-200 whitespace-nowrap">Predicted Path</span>
          </div>

          {/* Red: Deviation Anomaly */}
          <div className="flex items-center gap-1.5" title="Trajectory Deviation Anomaly (> 2.5 NM off corridor)">
            <span className="w-3.5 h-1 rounded bg-[#EF4444]" />
            <span className="text-red-300 whitespace-nowrap">Deviation</span>
          </div>

          {/* Red Laser: Collision Danger */}
          <div className="flex items-center gap-1.5" title="Critical Collision Hazard Vector (CPA <= 1.0 NM)">
            <span className="w-3.5 h-1 rounded bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
            <span className="text-red-300 font-extrabold whitespace-nowrap">⚡ Collision (&lt;1NM)</span>
          </div>

          {/* Cyan Dashed: TSS Shipping Lanes */}
          <div className="flex items-center gap-1.5" title="Official IMO Traffic Separation Scheme Shipping Corridors">
            <span className="w-3.5 h-0 border-t border-dashed border-cyan-400 opacity-60" />
            <span className="text-slate-300 whitespace-nowrap">TSS Lane</span>
          </div>
        </div>

        <button
          onClick={() => setShowRouteLegend(p => !p)}
          className="ml-1 px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/40 border border-cyan-500/50 text-[#00F0FF] text-[8.5px] font-bold font-mono uppercase whitespace-nowrap cursor-pointer transition-all hover:scale-105 shrink-0"
        >
          {showRouteLegend ? 'CLOSE ✕' : 'FULL GUIDE 📖'}
        </button>
      </div>}

      {/* ── Comprehensive Route Lines & Symbology Encyclopedia Modal ── */}
      <RouteLegendModal
        isOpen={showRouteLegend}
        onClose={() => setShowRouteLegend(false)}
        onFocusRoute={(routeId) => {
          if (routeId.startsWith('ROUTE_')) {
            handleRouteSelect(routeId);
          } else {
            zoomToRoute();
          }
        }}
      />
    </div>
  );
}

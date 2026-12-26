import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  haversineDistanceNm,
  haversineDistanceKm,
  calculateBearingDeg,
  computeInterShipDistances,
  computeFleetDistanceMatrix,
  findForwardWaypoints,
  computeCorridorDistanceNm
} from '../utils/maritimeGeo';
import logisticsApi from '../services/logisticsApi';
import { API_BASE } from '../services/authApi';

// ── 10 Real Commercial Ports with Authentic Coordinates ─────────────────────
export const REAL_PORTS = [
  {
    name: 'Singapore',
    code: 'SGSIN',
    country: 'Singapore',
    lat: 1.290,
    lon: 103.852,
    berths: 67,
    congestion: 'Moderate',
    congestionScore: 62,
    queue: 8,
    waitHours: 3.5,
    turnaround: '14.2h',
    weather: '28°C / Calm',
    status: 'OPERATIONAL',
    berthList: [
      { berth: 'Tanjong Pagar 01', status: 'Occupied', vessel: 'MSC LONDON', type: 'Container', cranes: 4, color: '#00F0FF' },
      { berth: 'Pasir Panjang 02', status: 'Occupied', vessel: 'ONE APUS', type: 'Container', cranes: 5, color: '#FFB703' },
      { berth: 'Pasir Panjang 03', status: 'Available', vessel: '--', type: 'Container', cranes: 4, color: '#06D6A0' },
      { berth: 'Jurong Bulk 04', status: 'Occupied', vessel: 'PACIFIC EXPLORER', type: 'Bulk', cranes: 2, color: '#38BDF8' }
    ]
  },
  {
    name: 'Colombo',
    code: 'LKCMB',
    country: 'Sri Lanka',
    lat: 6.942,
    lon: 79.845,
    berths: 24,
    congestion: 'High',
    congestionScore: 84,
    queue: 14,
    waitHours: 6.3,
    turnaround: '18.5h',
    weather: '26°C / Swell 2.4m',
    status: 'CONGESTED',
    berthList: [
      { id: 'B101', berth: 'B101 (JCT-1)', terminal: 'JCT', status: 'Occupied', vessel: 'COSCO SHIPPING GALAXY', type: 'Container', cranes: 3, teuOccupancy: 88, movesPerHr: 29.2, etd: '14:30 UTC', color: '#FFB703', lat: 6.948, lon: 79.849 },
      { id: 'B102', berth: 'B102 (JCT-2)', terminal: 'JCT', status: 'Congested', vessel: 'CMA CGM MARCO POLO', type: 'Container', cranes: 4, teuOccupancy: 94, movesPerHr: 21.0, etd: '18:45 UTC', color: '#EF4444', lat: 6.945, lon: 79.845 },
      { id: 'B103', berth: 'B103 (CICT-1)', terminal: 'CICT', status: 'Occupied', vessel: 'MSC LONDON', type: 'Container', cranes: 4, teuOccupancy: 68, movesPerHr: 33.4, etd: '20:00 UTC', color: '#00F0FF', lat: 6.942, lon: 79.842 },
      { id: 'B104', berth: 'B104 (CICT-2)', terminal: 'CICT', status: 'Occupied', vessel: 'ONE APUS', type: 'Container', cranes: 3, teuOccupancy: 75, movesPerHr: 30.1, etd: '22:15 UTC', color: '#00F0FF', lat: 6.939, lon: 79.839 },
      { id: 'B105', berth: 'B105 (SAGT-1)', terminal: 'SAGT', status: 'Congested', vessel: 'HAPAG LLOYD EXPRESS', type: 'Container', cranes: 2, teuOccupancy: 92, movesPerHr: 22.8, etd: 'Tomorrow 03:00 UTC', color: '#EF4444', lat: 6.936, lon: 79.836 },
      { id: 'B106', berth: 'B106 (SAGT-2)', terminal: 'SAGT', status: 'Occupied', vessel: 'EVER GIVEN', type: 'Container', cranes: 4, teuOccupancy: 82, movesPerHr: 31.0, etd: 'Tomorrow 05:30 UTC', color: '#38BDF8', lat: 6.933, lon: 79.832 },
      { id: 'B107', berth: 'B107 (ECT-1)', terminal: 'ECT', status: 'Available', vessel: '--', type: 'General Cargo / Feeder', cranes: 2, teuOccupancy: 0, movesPerHr: 0.0, etd: '--', color: '#10B981', lat: 6.930, lon: 79.828 },
      { id: 'B108', berth: 'B108 (Dry Dock)', terminal: 'Dockyard', status: 'Maintenance', vessel: '--', type: 'Shipyard / Repair', cranes: 0, teuOccupancy: 0, movesPerHr: 0.0, etd: '--', color: '#64748B', lat: 6.927, lon: 79.824 }
    ]
  },
  {
    name: 'Galle',
    code: 'LKGAQ',
    country: 'Sri Lanka',
    lat: 6.033,
    lon: 80.217,
    berths: 6,
    congestion: 'Low',
    congestionScore: 24,
    queue: 1,
    waitHours: 1.2,
    turnaround: '10.5h',
    weather: '27°C / Calm Sea',
    status: 'OPERATIONAL',
    berthList: [
      { id: 'G101', berth: 'G101 (Main Quay)', terminal: 'GCT', status: 'Available', vessel: '--', type: 'Container / General Cargo', cranes: 2, teuOccupancy: 0, movesPerHr: 0.0, etd: '--', color: '#10B981', lat: 6.035, lon: 80.219 },
      { id: 'G102', berth: 'G102 (Feeder Quay)', terminal: 'GCT', status: 'Occupied', vessel: 'LANKA PRIDE', type: 'Feeder', cranes: 2, teuOccupancy: 45, movesPerHr: 26.0, etd: '16:00 UTC', color: '#38BDF8', lat: 6.032, lon: 80.215 },
      { id: 'G103', berth: 'G103 (South Pier)', terminal: 'GDP', status: 'Available', vessel: '--', type: 'Bulk', cranes: 2, teuOccupancy: 0, movesPerHr: 0.0, etd: '--', color: '#10B981', lat: 6.030, lon: 80.212 }
    ]
  },
  {
    name: 'Hambantota',
    code: 'LKHRI',
    country: 'Sri Lanka',
    lat: 6.117,
    lon: 81.117,
    berths: 10,
    congestion: 'Low',
    congestionScore: 18,
    queue: 2,
    waitHours: 0.8,
    turnaround: '9.4h',
    weather: '28°C / Light Breeze',
    status: 'OPERATIONAL',
    berthList: [
      { id: 'H101', berth: 'H101 (Deep Container 1)', terminal: 'HIP', status: 'Occupied', vessel: 'SILK ROAD TRADER', type: 'Container', cranes: 4, teuOccupancy: 52, movesPerHr: 32.5, etd: '18:00 UTC', color: '#38BDF8', lat: 6.120, lon: 81.120 },
      { id: 'H102', berth: 'H102 (Deep Container 2)', terminal: 'HIP', status: 'Available', vessel: '--', type: 'Ultra Large Container', cranes: 4, teuOccupancy: 0, movesPerHr: 0.0, etd: '--', color: '#10B981', lat: 6.115, lon: 81.115 },
      { id: 'H103', berth: 'H103 (Multi-Purpose)', terminal: 'HIP', status: 'Available', vessel: '--', type: 'Ro-Ro / Multi-Purpose', cranes: 2, teuOccupancy: 0, movesPerHr: 0.0, etd: '--', color: '#10B981', lat: 6.112, lon: 81.110 }
    ]
  },
  {
    name: 'Trincomalee',
    code: 'LKTRR',
    country: 'Sri Lanka',
    lat: 8.567,
    lon: 81.233,
    berths: 5,
    congestion: 'Low',
    congestionScore: 12,
    queue: 0,
    waitHours: 0.3,
    turnaround: '8.0h',
    weather: '29°C / Sheltered Bay',
    status: 'OPERATIONAL',
    berthList: [
      { id: 'T101', berth: 'T101 (Ashraff Jetty)', terminal: 'TPA', status: 'Available', vessel: '--', type: 'Deep Natural Bay', cranes: 2, teuOccupancy: 0, movesPerHr: 0.0, etd: '--', color: '#10B981', lat: 8.570, lon: 81.235 }
    ]
  },
  {
    name: 'Chennai',
    code: 'INMAA',
    country: 'India',
    lat: 13.083,
    lon: 80.271,
    berths: 24,
    congestion: 'Low',
    congestionScore: 38,
    queue: 4,
    waitHours: 2.1,
    turnaround: '12.0h',
    weather: '30°C / Clear',
    status: 'OPERATIONAL',
    berthList: [
      { berth: 'CCT Berth 01', status: 'Available', vessel: '--', type: 'Container', cranes: 3, color: '#06D6A0' },
      { berth: 'CIT Berth 02', status: 'Occupied', vessel: 'MAERSK HORIZON', type: 'Container', cranes: 4, color: '#00F0FF' }
    ]
  },
  {
    name: 'Mumbai',
    code: 'INBOM',
    country: 'India',
    lat: 18.944,
    lon: 72.835,
    berths: 32,
    congestion: 'Moderate',
    congestionScore: 58,
    queue: 9,
    waitHours: 4.2,
    turnaround: '15.4h',
    weather: '29°C / Moderate Sea',
    status: 'OPERATIONAL',
    berthList: [
      { berth: 'JNPT Berth 01', status: 'Occupied', vessel: 'OOCL HONG KONG', type: 'Container', cranes: 4, color: '#00F0FF' },
      { berth: 'JNPT Berth 02', status: 'Available', vessel: '--', type: 'Container', cranes: 3, color: '#06D6A0' }
    ]
  },
  {
    name: 'Jebel Ali / Dubai',
    code: 'AEJEA',
    country: 'UAE',
    lat: 25.011,
    lon: 55.061,
    berths: 67,
    congestion: 'Low',
    congestionScore: 32,
    queue: 5,
    waitHours: 1.8,
    turnaround: '11.2h',
    weather: '34°C / Calm',
    status: 'OPERATIONAL',
    berthList: [
      { berth: 'Terminal 1-01', status: 'Occupied', vessel: 'NORDIC VOYAGER', type: 'Tanker', cranes: 2, color: '#F59E0B' },
      { berth: 'Terminal 2-04', status: 'Available', vessel: '--', type: 'Container', cranes: 5, color: '#06D6A0' }
    ]
  },
  {
    name: 'Rotterdam',
    code: 'NLRTM',
    country: 'Netherlands',
    lat: 51.950,
    lon: 4.050,
    berths: 120,
    congestion: 'Moderate',
    congestionScore: 55,
    queue: 11,
    waitHours: 3.8,
    turnaround: '16.0h',
    weather: '14°C / Rain Squalls',
    status: 'OPERATIONAL',
    berthList: [
      { berth: 'Maasvlakte II 01', status: 'Occupied', vessel: 'EVER GIVEN', type: 'Container', cranes: 6, color: '#00F0FF' }
    ]
  },
  {
    name: 'Port Klang',
    code: 'MYPKG',
    country: 'Malaysia',
    lat: 3.000,
    lon: 101.400,
    berths: 53,
    congestion: 'Moderate',
    congestionScore: 52,
    queue: 7,
    waitHours: 3.0,
    turnaround: '13.5h',
    weather: '29°C / Humid',
    status: 'OPERATIONAL',
    berthList: [
      { berth: 'Northport 01', status: 'Occupied', vessel: 'ATLANTIC CARRIER', type: 'Cargo', cranes: 3, color: '#F59E0B' }
    ]
  },
  {
    name: 'Shanghai',
    code: 'CNSHA',
    country: 'China',
    lat: 31.230,
    lon: 121.474,
    berths: 125,
    congestion: 'High',
    congestionScore: 88,
    queue: 22,
    waitHours: 8.0,
    turnaround: '20.2h',
    weather: '22°C / Overcast',
    status: 'CONGESTED',
    berthList: [
      { berth: 'Yangshan Phase 4-01', status: 'Occupied', vessel: 'COSCO SHIPPING GALAXY', type: 'Container', cranes: 7, color: '#00F0FF' }
    ]
  },
  {
    name: 'Hong Kong',
    code: 'HKHKG',
    country: 'Hong Kong SAR',
    lat: 22.333,
    lon: 114.133,
    berths: 84,
    congestion: 'Moderate',
    congestionScore: 60,
    queue: 15,
    waitHours: 4.5,
    turnaround: '16.2h',
    weather: '27°C / Hazy',
    status: 'OPERATIONAL',
    berthList: [
      { berth: 'Kwai Chung 03', status: 'Occupied', vessel: 'OOCL ROTTERDAM', type: 'Container', cranes: 4, color: '#38BDF8' }
    ]
  },
  {
    name: 'Los Angeles',
    code: 'USLAX',
    country: 'United States',
    lat: 33.743,
    lon: -118.267,
    berths: 80,
    congestion: 'Moderate',
    congestionScore: 56,
    queue: 12,
    waitHours: 5.0,
    turnaround: '17.0h',
    weather: '21°C / Clear',
    status: 'OPERATIONAL',
    berthList: [
      { berth: 'Pier 400-01', status: 'Available', vessel: '--', type: 'Container', cranes: 5, color: '#06D6A0' }
    ]
  }
];

// ── Master Fleet of Real Commercial Vessels with Authentic AIS Specifications ─
export const INITIAL_REAL_VESSELS = [
  {
    id: 'VESSEL-001',
    mmsi: 248219000,
    imo: 9781234,
    name: 'MSC LONDON',
    type: 'Container Ship',
    length: 399,
    width: 54,
    lat: 6.214,
    lon: 92.450,
    speed: 14.2,
    course: 231.0,
    heading: 230.0,
    origin: 'Singapore',
    destination: 'Chennai',
    navStatus: 'Underway using engine',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 84.5,
    riskStatus: 'CRITICAL',
    isLiveAIS: true,
    originCoords: [103.852, 1.290],
    destCoords: [80.271, 13.083],
    remainingDistanceNm: 812.0,
    totalDistanceNm: 1560.0,
    progressRatio: 0.48,
    isArrived: false,
    etaPredicted: '2026-09-04 08:30 UTC',
    etaReference: '2026-09-04 06:00 UTC',
    etaDeviation: '+2h 30m',
    etaUncertainty: '±1h 10m',
    color: '#00F0FF',
    history: [
      [103.852, 1.290], // Singapore
      [102.200, 2.100], // Malacca South
      [100.500, 3.000], // Malacca Center
      [98.000, 4.500],  // Malacca North
      [95.300, 5.800],  // Andaman Entry
      [92.450, 6.214]   // Current Position
    ],
    plannedRoute: [
      [92.450, 6.214],
      [88.500, 7.200],
      [83.500, 8.500],
      [80.271, 13.083]
    ],
    predictedRoute: [
      [92.450, 6.214],
      [88.200, 7.350],
      [83.900, 8.800],
      [80.271, 13.083]
    ],
    deviationRoute: [
      [92.450, 6.214],
      [91.800, 6.900],
      [91.200, 7.450],
      [90.500, 8.100]
    ],
    activeRouteId: 'ROUTE_C',
    selectedRouteId: 'ROUTE_C',
    activeRouteName: 'Route C (AI Recommended - Safe & Best)',
    routeAlternatives: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        name: 'Route C (Safe & Best — AI Champion)',
        distanceNm: 798,
        eta: '2d 3h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.94,
        isOptimal: true,
        isSafeBest: true,
        riskBadge: '★ SAFE ROUTE • 0% CYCLONE EXPOSURE',
        description: 'STATIC EXAMPLE route visualization. Verify operational routing through the backend A* service.',
        coords: [
          [92.450, 6.214],
          [86.000, 7.000],
          [82.500, 9.500],
          [80.271, 13.083]
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        name: 'Route A (Current Baseline Corridor)',
        distanceNm: 812,
        eta: '2d 4h',
        weather: 'High',
        congestion: 'Medium',
        collision: 'Medium',
        score: 0.68,
        isOptimal: false,
        isSafeBest: false,
        isCurrent: true,
        riskBadge: '⚓ CURRENT ROUTE • SQUALL SWELL HAZARD',
        description: 'Direct passage that intersects severe gale squall line with 4.8m wave swells and high structural stress.',
        coords: [
          [92.450, 6.214],
          [88.500, 7.200],
          [83.500, 8.500],
          [80.271, 13.083]
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        name: 'Route D (Best Shortest — Minimum Distance)',
        distanceNm: 785,
        eta: '1d 22h',
        weather: 'High',
        congestion: 'High',
        collision: 'High',
        score: 0.58,
        isOptimal: false,
        isSafeBest: false,
        isShortest: true,
        riskBadge: '⚡ BEST SHORTEST • CONGESTED STRAITS',
        description: 'Shortest nautical distance saving 27 NM vs Current, but cuts through dense chokepoints and opposing gale winds.',
        coords: [
          [92.450, 6.214],
          [87.200, 8.100],
          [82.000, 10.400],
          [80.271, 13.083]
        ]
      },
      {
        id: 'ROUTE_B',
        role: 'BYPASS',
        name: 'Route B (South Loop Storm Bypass)',
        distanceNm: 855,
        eta: '2d 6h',
        weather: 'Medium',
        congestion: 'Medium',
        collision: 'Low',
        score: 0.74,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '🔄 WIDE DETOUR • SAFE BUT +43 NM LONGER',
        description: 'Deep southern bypass corridor well clear of cyclone, but incurs additional nautical miles and delay.',
        coords: [
          [92.450, 6.214],
          [89.000, 5.000],
          [82.000, 6.500],
          [80.271, 13.083]
        ]
      }
    ]
  },
  {
    id: 'VESSEL-002',
    mmsi: 211478000,
    imo: 9475652,
    name: 'OOCL HONG KONG',
    type: 'Container Ship',
    length: 399,
    width: 58,
    lat: 20.840,
    lon: 67.450,
    speed: 12.6,
    course: 196.0,
    heading: 196.0,
    origin: 'Mumbai',
    destination: 'Dubai',
    navStatus: 'Underway using engine',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 65.0,
    riskStatus: 'HIGH',
    isLiveAIS: true,
    originCoords: [72.835, 18.944],
    destCoords: [55.061, 25.011],
    remainingDistanceNm: 640.0,
    progressRatio: 0.35,
    etaPredicted: '2026-09-03 20:45 UTC',
    color: '#06D6A0',
    history: [
      [72.835, 18.944],
      [70.000, 19.800],
      [67.450, 20.840]
    ],
    plannedRoute: [
      [67.450, 20.840],
      [62.500, 22.800],
      [58.200, 24.500],
      [55.061, 25.011]
    ],
    predictedRoute: [
      [67.450, 20.840],
      [62.200, 22.900],
      [55.061, 25.011]
    ],
    activeRouteId: 'ROUTE_C',
    selectedRouteId: 'ROUTE_C',
    activeRouteName: 'Route C (AI Recommended - Safe & Best Deep Sea)',
    routeAlternatives: [
      {
        id: 'ROUTE_C',
        name: 'Route C (AI Recommended - Safe & Best Deep Sea)',
        distanceNm: 640,
        eta: '1d 20h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.88,
        isOptimal: true,
        isSafeBest: true,
        riskBadge: '★ SAFE & BEST ROUTE • PARETO OPTIMAL',
        description: 'STATIC EXAMPLE route visualization. Verify operational routing through the backend A* service.',
        coords: [
          [67.450, 20.840],
          [62.500, 22.800],
          [58.200, 24.500],
          [55.061, 25.011]
        ]
      },
      {
        id: 'ROUTE_A',
        name: 'Route A (Direct Coastal - Traffic & Shallows)',
        distanceNm: 625,
        eta: '1d 19h',
        weather: 'Medium',
        congestion: 'High',
        collision: 'High',
        score: 0.70,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '⚠️ DIRECT CORRIDOR • TRAFFIC HAZARD',
        description: 'Direct coastal line passing near Iranian Gulf entry with high congestion and fishing fleet hazards.',
        coords: [
          [67.450, 20.840],
          [64.000, 23.500],
          [59.000, 25.200],
          [55.061, 25.011]
        ]
      },
      {
        id: 'ROUTE_B',
        name: 'Route B (South Arabian Sea Detour)',
        distanceNm: 690,
        eta: '2d 02h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.65,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '🔄 DETOUR BYPASS • +50 NM LONGER',
        description: 'Southern circumvent corridor that avoids all coastal traffic, but incurs extra fuel and transit delay.',
        coords: [
          [67.450, 20.840],
          [61.000, 21.500],
          [57.000, 23.800],
          [55.061, 25.011]
        ]
      }
    ]
  },
  {
    id: 'VESSEL-003',
    mmsi: 220199000,
    imo: 9204567,
    name: 'MAERSK HORIZON',
    type: 'Container Ship',
    length: 353,
    width: 53,
    lat: 5.900,
    lon: 92.500,
    speed: 16.1,
    course: 105.0,
    heading: 105.0,
    origin: 'Colombo',
    destination: 'Singapore',
    navStatus: 'Underway using engine',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 68.0,
    riskStatus: 'HIGH',
    isLiveAIS: true,
    originCoords: [79.820, 6.945],
    destCoords: [103.852, 1.290],
    remainingDistanceNm: 710.0,
    progressRatio: 0.55,
    etaPredicted: '2026-09-03 18:20 UTC',
    color: '#FFB703',
    history: [
      [79.820, 6.945],
      [79.860, 6.600],
      [80.160, 5.960],
      [80.580, 5.800],
      [81.750, 6.050],
      [85.500, 5.850],
      [92.500, 5.900]
    ],
    plannedRoute: [
      [92.500, 5.900],
      [95.300, 6.000],
      [97.800, 4.900],
      [99.600, 3.850],
      [100.900, 2.850],
      [101.800, 2.200],
      [102.500, 1.700],
      [103.450, 1.220],
      [103.852, 1.290]
    ],
    predictedRoute: [
      [92.500, 5.900],
      [95.300, 6.000],
      [98.000, 4.800],
      [100.500, 3.100],
      [103.450, 1.220],
      [103.852, 1.290]
    ],
    activeRouteId: 'ROUTE_C',
    selectedRouteId: 'ROUTE_C',
    activeRouteName: 'Route C (AI Recommended - Safe & Best Equatorial Corridor)',
    routeAlternatives: [
      {
        id: 'ROUTE_C',
        name: 'Route C (AI Recommended - Safe & Best Equatorial Corridor)',
        distanceNm: 710,
        eta: '2d 01h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.90,
        isOptimal: true,
        isSafeBest: true,
        riskBadge: '★ SAFE & BEST ROUTE • SMOOTH SWELL',
        description: 'STATIC EXAMPLE route visualization. Verify operational routing through the backend A* service.',
        coords: [
          [92.500, 5.900],
          [95.300, 6.000],
          [97.800, 4.900],
          [99.600, 3.850],
          [100.900, 2.850],
          [101.800, 2.200],
          [102.500, 1.700],
          [103.450, 1.220],
          [103.852, 1.290]
        ]
      },
      {
        id: 'ROUTE_A',
        name: 'Route A (Direct Andaman Headwind Passage)',
        distanceNm: 725,
        eta: '2d 03h',
        weather: 'High',
        congestion: 'Medium',
        collision: 'Medium',
        score: 0.71,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '⚠️ DIRECT • HEADWIND & SWELL',
        description: 'Direct passage encountering headwind gale squalls and turbulent tidal rips at Andaman entrance.',
        coords: [
          [92.500, 5.900],
          [95.400, 6.050],
          [98.000, 4.850],
          [100.500, 3.100],
          [101.800, 2.200],
          [103.450, 1.220],
          [103.852, 1.290]
        ]
      },
      {
        id: 'ROUTE_B',
        name: 'Route B (Southern Swell Bypass Corridor)',
        distanceNm: 760,
        eta: '2d 06h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.67,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '🔄 SOUTHERN BYPASS • +50 NM',
        description: 'Deep southern circumvent track well south of Aceh with calm seas, but additional nautical miles.',
        coords: [
          [92.500, 5.900],
          [95.500, 5.900],
          [98.500, 4.500],
          [101.000, 2.800],
          [103.450, 1.220],
          [103.852, 1.290]
        ]
      }
    ]
  },
  {
    id: 'VESSEL-004',
    mmsi: 353136000,
    imo: 9811000,
    name: 'EVER GIVEN',
    type: 'Container Ship',
    length: 400,
    width: 59,
    lat: 27.850,
    lon: 34.280,
    speed: 11.8,
    course: 340.0,
    heading: 341.0,
    origin: 'Suez',
    destination: 'Rotterdam',
    navStatus: 'Underway using engine',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 48.0,
    riskStatus: 'MEDIUM',
    isLiveAIS: true,
    originCoords: [32.560, 29.970],
    destCoords: [4.050, 51.950],
    remainingDistanceNm: 3200.0,
    progressRatio: 0.22,
    etaPredicted: '2026-09-09 14:00 UTC',
    color: '#48CAE4',
    history: [
      [35.100, 26.500],
      [34.650, 27.200],
      [34.280, 27.850]
    ],
    plannedRoute: [
      [34.280, 27.850],
      [32.560, 29.970],
      [31.000, 32.000],
      [-5.300, 36.000],
      [4.050, 51.950]
    ]
  },
  {
    id: 'VESSEL-005',
    mmsi: 228386700,
    imo: 9839179,
    name: 'CMA CGM JACQUES SAADE',
    type: 'Container Ship (LNG)',
    length: 400,
    width: 61,
    lat: 5.920,
    lon: 95.840,
    speed: 17.5,
    course: 290.0,
    heading: 292.0,
    origin: 'Singapore',
    destination: 'Colombo',
    navStatus: 'Underway using engine',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 25.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    originCoords: [103.852, 1.290],
    destCoords: [79.861, 6.927],
    remainingDistanceNm: 960.0,
    progressRatio: 0.38,
    color: '#38BDF8',
    history: [
      [103.852, 1.290],
      [100.200, 3.200],
      [95.840, 5.920]
    ],
    plannedRoute: [
      [95.840, 5.920],
      [85.000, 5.800],
      [81.750, 6.050],
      [80.580, 5.760],
      [80.120, 5.940],
      [79.880, 6.500],
      [79.820, 6.945]
    ]
  },
  {
    id: 'VESSEL-006',
    mmsi: 255805800,
    imo: 9123456,
    name: 'ATLANTIC CARRIER',
    type: 'General Cargo',
    length: 220,
    width: 32,
    lat: 6.230,
    lon: 92.480,
    speed: 12.0,
    course: 51.0,
    heading: 51.0,
    origin: 'Colombo',
    destination: 'Port Klang',
    navStatus: 'Underway using engine',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 89.0,
    riskStatus: 'CRITICAL',
    isLiveAIS: true,
    originCoords: [79.861, 6.927],
    destCoords: [101.400, 3.000],
    remainingDistanceNm: 620.0,
    progressRatio: 0.35,
    color: '#EF4444',
    history: [
      [79.820, 6.945],
      [79.880, 6.500],
      [80.140, 5.960],
      [80.580, 5.800],
      [81.750, 6.050],
      [86.000, 6.200],
      [92.480, 6.230]
    ],
    plannedRoute: [
      [92.480, 6.230],
      [95.300, 6.000],
      [98.000, 4.800],
      [100.500, 3.100],
      [101.400, 3.000]
    ],
    activeRouteId: 'ROUTE_C',
    selectedRouteId: 'ROUTE_C',
    activeRouteName: 'Route C (AI Recommended - Safe & Best Deep Channel)',
    routeAlternatives: [
      {
        id: 'ROUTE_C',
        name: 'Route C (AI Recommended - Safe & Best Deep Channel)',
        distanceNm: 620,
        eta: '1d 18h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.89,
        isOptimal: true,
        isSafeBest: true,
        riskBadge: '★ SAFE & BEST ROUTE • ZERO CPA RISK',
        description: 'STATIC EXAMPLE route visualization. Verify operational routing through the backend A* service.',
        coords: [
          [92.480, 6.230],
          [95.300, 6.000],
          [98.000, 4.800],
          [100.500, 3.100],
          [101.400, 3.000]
        ]
      },
      {
        id: 'ROUTE_A',
        name: 'Route A (Direct Head-on Corridor - High Collision Risk)',
        distanceNm: 615,
        eta: '1d 17h',
        weather: 'Medium',
        congestion: 'High',
        collision: 'Critical',
        score: 0.62,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '⚠️ DIRECT CORRIDOR • CPA 0.62 NM',
        description: 'Current high-risk heading that intersects MSC LONDON CPA zone with only 0.62 NM clearance.',
        coords: [
          [92.480, 6.230],
          [95.500, 6.000],
          [98.200, 4.700],
          [100.800, 3.100],
          [101.400, 3.000]
        ]
      },
      {
        id: 'ROUTE_B',
        name: 'Route B (Wide Southern Separation Corridor)',
        distanceNm: 650,
        eta: '1d 21h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.69,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '🔄 WIDE BYPASS • +30 NM SEPARATION',
        description: 'Wide southern detour ensuring > 15 NM positive separation from all westbound container traffic.',
        coords: [
          [92.480, 6.230],
          [95.400, 5.900],
          [98.500, 4.500],
          [100.900, 2.850],
          [101.400, 3.000]
        ]
      }
    ]
  },
  {
    id: 'VESSEL-007',
    mmsi: 356949000,
    imo: 9806081,
    name: 'ONE APUS',
    type: 'Container Ship',
    length: 364,
    width: 51,
    lat: 5.750,
    lon: 94.200,
    speed: 15.4,
    course: 280.0,
    heading: 282.0,
    origin: 'Singapore',
    destination: 'Colombo',
    navStatus: 'Underway using engine',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 35.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    originCoords: [103.852, 1.290],
    destCoords: [79.861, 6.927],
    remainingDistanceNm: 890.0,
    progressRatio: 0.42,
    color: '#EC4899',
    corridorDirection: 1,
    history: [
      [103.852, 1.290],
      [100.000, 3.500],
      [94.200, 5.750]
    ],
    plannedRoute: [
      [94.200, 5.750],
      [85.000, 5.800],
      [81.750, 6.050],
      [80.580, 5.760],
      [80.120, 5.940],
      [79.880, 6.500],
      [79.820, 6.945]
    ],
    activeRouteId: 'ROUTE_C',
    selectedRouteId: 'ROUTE_C',
    activeRouteName: 'Route C (AI Recommended - Safe & Best Storm Clearance)',
    routeAlternatives: [
      {
        id: 'ROUTE_C',
        name: 'Route C (AI Recommended - Safe & Best Storm Clearance)',
        distanceNm: 890,
        eta: '2d 08h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.92,
        isOptimal: true,
        isSafeBest: true,
        riskBadge: '★ SAFE & BEST ROUTE • 0% CYCLONE IMPACT',
        description: 'STATIC EXAMPLE route visualization. Verify operational routing through the backend A* service.',
        coords: [
          [94.200, 5.750],
          [85.000, 5.800],
          [81.750, 6.050],
          [80.580, 5.760],
          [80.120, 5.940],
          [79.880, 6.500],
          [79.820, 6.945]
        ]
      },
      {
        id: 'ROUTE_A',
        name: 'Route A (Direct Route - Storm Intersect Track)',
        distanceNm: 880,
        eta: '2d 07h',
        weather: 'High',
        congestion: 'Medium',
        collision: 'Medium',
        score: 0.68,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '⚠️ DIRECT PASSAGE • STORM RISKS',
        description: 'Direct straight-line heading towards Sri Lanka crossing the southern storm gale band.',
        coords: [
          [94.200, 5.750],
          [88.000, 7.500],
          [83.500, 6.800],
          [81.750, 6.050],
          [80.580, 5.760],
          [80.120, 5.940],
          [79.820, 6.945]
        ]
      },
      {
        id: 'ROUTE_B',
        name: 'Route B (Deep South Indian Ocean Loop)',
        distanceNm: 940,
        eta: '2d 12h',
        weather: 'Low',
        congestion: 'Low',
        collision: 'Low',
        score: 0.64,
        isOptimal: false,
        isSafeBest: false,
        riskBadge: '🔄 DEEP SOUTH LOOP • +50 NM',
        description: 'Conservative southern passage giving ultra-wide clearance to the storm zone at the expense of transit time.',
        coords: [
          [94.200, 5.750],
          [87.000, 4.500],
          [82.000, 5.200],
          [80.580, 5.760],
          [80.120, 5.940],
          [79.820, 6.945]
        ]
      }
    ]
  },
  {
    id: 'VESSEL-008',
    mmsi: 440123000,
    imo: 9345123,
    name: 'KMTC BUSAN',
    type: 'Feeder Container',
    length: 220,
    width: 32,
    lat: 6.955,
    lon: 79.835,
    speed: 4.8,
    course: 145.0,
    heading: 145.0,
    origin: 'Tuticorin',
    destination: 'Colombo (Anchorage Queue)',
    navStatus: 'At anchor / Approaching Berth',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 38.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    originCoords: [78.135, 8.764],
    destCoords: [79.861, 6.927],
    remainingDistanceNm: 4.2,
    progressRatio: 0.95,
    color: '#00F0FF',
    corridorDirection: 1,
    history: [
      [79.810, 6.980],
      [79.825, 6.968],
      [79.835, 6.955]
    ],
    plannedRoute: [
      [79.835, 6.955],
      [79.845, 6.945],
      [79.850, 6.938]
    ]
  },
  {
    id: 'VESSEL-009',
    mmsi: 419001234,
    imo: 9187654,
    name: 'COLOMBO TRADER',
    type: 'Container Feeder',
    length: 195,
    width: 28,
    lat: 6.942,
    lon: 79.846,
    speed: 3.5,
    course: 180.0,
    heading: 180.0,
    origin: 'Chittagong',
    destination: 'Colombo CICT Berth 02',
    navStatus: 'Maneuvering to Berth',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 28.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    originCoords: [91.800, 22.300],
    destCoords: [79.845, 6.942],
    remainingDistanceNm: 1.2,
    progressRatio: 0.98,
    color: '#06D6A0',
    corridorDirection: 1,
    history: [
      [79.835, 6.958],
      [79.840, 6.950],
      [79.846, 6.942]
    ],
    plannedRoute: [
      [79.846, 6.942],
      [79.848, 6.935]
    ]
  },
  {
    id: 'VESSEL-010',
    mmsi: 417234567,
    imo: 8901234,
    name: 'LANKA TUG 01',
    type: 'Harbor Tug',
    length: 32,
    width: 11,
    lat: 6.948,
    lon: 79.849,
    speed: 6.2,
    course: 225.0,
    heading: 225.0,
    origin: 'Colombo Harbor',
    destination: 'CICT Escort',
    navStatus: 'Engaged in Towing',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 12.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    originCoords: [79.849, 6.948],
    destCoords: [79.840, 6.930],
    remainingDistanceNm: 0.8,
    progressRatio: 0.50,
    color: '#FFB703',
    corridorDirection: 1,
    history: [
      [79.852, 6.950],
      [79.850, 6.949],
      [79.849, 6.948]
    ],
    plannedRoute: [
      [79.849, 6.948],
      [79.844, 6.940],
      [79.840, 6.932]
    ]
  },
  {
    id: 'VESSEL-011',
    mmsi: 563023000,
    imo: 9324567,
    name: 'WAN HAI 502',
    type: 'Container Ship',
    length: 268,
    width: 32,
    lat: 6.955,
    lon: 79.815,
    speed: 0.1,
    course: 180.0,
    heading: 180.0,
    origin: 'Singapore',
    destination: 'Colombo (Anchorage Queue #1)',
    navStatus: 'At anchor',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 22.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isAnchored: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    anchorageZone: 'Outer Anchorage',
    waitQueueRank: 1,
    waitHours: 7.5,
    cargoTeu: 4250,
    demurrageAccrued: '$13,875',
    color: '#00F0FF',
    history: [[79.815, 6.955]],
    plannedRoute: [[79.815, 6.955], [79.835, 6.948], [79.845, 6.942]]
  },
  {
    id: 'VESSEL-012',
    mmsi: 477123900,
    imo: 9456781,
    name: 'SITC GUANGDONG',
    type: 'Feeder Container',
    length: 172,
    width: 27,
    lat: 6.965,
    lon: 79.840,
    speed: 0.0,
    course: 195.0,
    heading: 195.0,
    origin: 'Port Klang',
    destination: 'Colombo (Anchorage Queue #2)',
    navStatus: 'At anchor',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 18.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isAnchored: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    anchorageZone: 'Eastern Anchorage',
    waitQueueRank: 2,
    waitHours: 9.2,
    cargoTeu: 1800,
    demurrageAccrued: '$11,500',
    color: '#FFB703',
    history: [[79.840, 6.965]],
    plannedRoute: [[79.840, 6.965], [79.845, 6.952], [79.848, 6.949]]
  },
  {
    id: 'VESSEL-013',
    mmsi: 538005421,
    imo: 9699876,
    name: 'STI CONNAUGHT',
    type: 'Product Tanker',
    length: 183,
    width: 32,
    lat: 6.935,
    lon: 79.795,
    speed: 0.1,
    course: 210.0,
    heading: 210.0,
    origin: 'Fujairah',
    destination: 'Colombo Oil Jetty (Anchored #3)',
    navStatus: 'At anchor',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 24.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isAnchored: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    anchorageZone: 'Western Tanker Anchorage',
    waitQueueRank: 3,
    waitHours: 14.8,
    cargoTeu: '49,990 DWT',
    demurrageAccrued: '$29,600',
    color: '#EF4444',
    history: [[79.795, 6.935]],
    plannedRoute: [[79.795, 6.935], [79.825, 6.935], [79.840, 6.930]]
  },
  {
    id: 'VESSEL-014',
    mmsi: 311000876,
    imo: 9543210,
    name: 'PACIFIC EXPLORER',
    type: 'Supramax Bulk Carrier',
    length: 199,
    width: 32,
    lat: 6.945,
    lon: 79.810,
    speed: 0.0,
    course: 175.0,
    heading: 175.0,
    origin: 'Richards Bay',
    destination: 'Colombo Bulk Berth (Anchored #4)',
    navStatus: 'At anchor',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 19.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isAnchored: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    anchorageZone: 'Outer Anchorage',
    waitQueueRank: 4,
    waitHours: 11.0,
    cargoTeu: '63,500 DWT',
    demurrageAccrued: '$19,800',
    color: '#38BDF8',
    history: [[79.810, 6.945]],
    plannedRoute: [[79.810, 6.945], [79.830, 6.940], [79.836, 6.936]]
  },
  {
    id: 'VESSEL-015',
    mmsi: 353982000,
    imo: 9789012,
    name: 'EVER BLISS',
    type: 'Container Ship',
    length: 334,
    width: 48,
    lat: 6.960,
    lon: 79.822,
    speed: 0.2,
    course: 185.0,
    heading: 185.0,
    origin: 'Yantian',
    destination: 'Colombo (Anchorage Queue #5)',
    navStatus: 'At anchor',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 26.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isAnchored: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    anchorageZone: 'Outer Anchorage',
    waitQueueRank: 5,
    waitHours: 5.4,
    cargoTeu: 8500,
    demurrageAccrued: '$15,200',
    color: '#10B981',
    history: [[79.822, 6.960]],
    plannedRoute: [[79.822, 6.960], [79.838, 6.950], [79.845, 6.942]]
  },
  {
    id: 'VESSEL-016',
    mmsi: 352991000,
    imo: 9612345,
    name: 'GLORY PACIFIC',
    type: 'Feeder Container',
    length: 188,
    width: 28,
    lat: 6.968,
    lon: 79.848,
    speed: 0.1,
    course: 170.0,
    heading: 170.0,
    origin: 'Cochin',
    destination: 'Colombo (Anchorage Queue #6)',
    navStatus: 'At anchor',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 16.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isAnchored: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    anchorageZone: 'Eastern Anchorage',
    waitQueueRank: 6,
    waitHours: 4.8,
    cargoTeu: 2100,
    demurrageAccrued: '$6,400',
    color: '#F43F5E',
    history: [[79.848, 6.968]],
    plannedRoute: [[79.848, 6.968], [79.849, 6.955], [79.849, 6.948]]
  },
  {
    id: 'VESSEL-017',
    mmsi: 563912000,
    imo: 9712398,
    name: 'HAFNIA BERLIN',
    type: 'Product Tanker',
    length: 183,
    width: 32,
    lat: 6.938,
    lon: 79.825,
    speed: 5.5,
    course: 72.0,
    heading: 72.0,
    origin: 'Singapore',
    destination: 'Colombo Inbound Fairway',
    navStatus: 'Underway using engine',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 32.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    color: '#F59E0B',
    corridorDirection: 1,
    history: [[79.810, 6.930], [79.818, 6.934], [79.825, 6.938]],
    plannedRoute: [[79.825, 6.938], [79.838, 6.942], [79.845, 6.940]]
  },
  {
    id: 'VESSEL-018',
    mmsi: 417992000,
    imo: 8912345,
    name: 'LANKA TUG 02',
    type: 'Harbor Tug',
    length: 32,
    width: 11,
    lat: 6.940,
    lon: 79.842,
    speed: 5.0,
    course: 110.0,
    heading: 110.0,
    origin: 'Colombo Harbor Basin',
    destination: 'Fairway Escort Rendezvous',
    navStatus: 'Engaged in Towing / Escort',
    timestamp: '2026-09-02 12:45:36 UTC',
    riskScore: 10.0,
    riskStatus: 'LOW',
    isLiveAIS: true,
    isPortVessel: true,
    portCode: 'LKCMB',
    color: '#06D6A0',
    corridorDirection: 1,
    history: [[79.848, 6.944], [79.845, 6.943], [79.842, 6.940]],
    plannedRoute: [[79.842, 6.940], [79.832, 6.936], [79.825, 6.938]]
  }
];

// ── Master Port Anchorage Zones with Real Coordinates ─────────────────────────
export const PORT_ANCHORAGES = {
  LKCMB: [
    {
      id: 'COLOMBO_OUTER',
      name: 'Outer Deepwater Anchorage (Container Queue)',
      type: 'Container & Deep Draft',
      capacity: 12,
      occupied: 7,
      depthM: 20.5,
      coords: [
        [79.800, 6.970],
        [79.830, 6.970],
        [79.830, 6.940],
        [79.800, 6.940],
        [79.800, 6.970]
      ],
      center: [79.815, 6.955],
      congestionLevel: 'High'
    },
    {
      id: 'COLOMBO_EAST',
      name: 'Eastern Feeder Anchorage',
      type: 'Feeders & General Cargo',
      capacity: 10,
      occupied: 5,
      depthM: 15.0,
      coords: [
        [79.832, 6.975],
        [79.855, 6.975],
        [79.855, 6.955],
        [79.832, 6.955],
        [79.832, 6.975]
      ],
      center: [79.843, 6.965],
      congestionLevel: 'Medium'
    },
    {
      id: 'COLOMBO_WEST_TANKER',
      name: 'Western Tanker Anchorage',
      type: 'Oil, LNG & Chemicals',
      capacity: 6,
      occupied: 2,
      depthM: 18.0,
      coords: [
        [79.785, 6.950],
        [79.805, 6.950],
        [79.805, 6.920],
        [79.785, 6.920],
        [79.785, 6.950]
      ],
      center: [79.795, 6.935],
      congestionLevel: 'Moderate'
    }
  ],
  SGSIN: [
    {
      id: 'SINGAPORE_WEST',
      name: 'Western Anchorage (SGW)',
      type: 'Container Waiting & General',
      capacity: 35,
      occupied: 22,
      depthM: 25.0,
      coords: [
        [103.730, 1.220],
        [103.770, 1.220],
        [103.770, 1.180],
        [103.730, 1.180],
        [103.730, 1.220]
      ],
      center: [103.750, 1.200],
      congestionLevel: 'High'
    },
    {
      id: 'SINGAPORE_EAST',
      name: 'Eastern Bunkering Anchorage (SGE)',
      type: 'Bunkering & Cargo',
      capacity: 40,
      occupied: 28,
      depthM: 22.0,
      coords: [
        [103.880, 1.250],
        [103.940, 1.250],
        [103.940, 1.200],
        [103.880, 1.200],
        [103.880, 1.250]
      ],
      center: [103.910, 1.225],
      congestionLevel: 'High'
    }
  ],
  NLRTM: [
    {
      id: 'ROTTERDAM_NORTH_SEA',
      name: 'North Sea Deep Draught Anchorage 4',
      type: 'Ultra Large Container & Tanker',
      capacity: 25,
      occupied: 11,
      depthM: 24.0,
      coords: [
        [3.700, 52.050],
        [3.850, 52.050],
        [3.850, 51.950],
        [3.700, 51.950],
        [3.700, 52.050]
      ],
      center: [3.775, 52.000],
      congestionLevel: 'Moderate'
    }
  ],
  LKGAQ: [
    {
      id: 'GALLE_ROADSTEAD',
      name: 'Galle Outer Roadstead Anchorage',
      type: 'Container & Feeder Waiting',
      capacity: 8,
      occupied: 1,
      depthM: 16.5,
      coords: [
        [80.200, 6.020],
        [80.230, 6.020],
        [80.230, 6.000],
        [80.200, 6.000],
        [80.200, 6.020]
      ],
      center: [80.215, 6.010],
      congestionLevel: 'Low'
    }
  ],
  LKHRI: [
    {
      id: 'HAMBANTOTA_OUTER',
      name: 'Hambantota Deepwater Anchorage (HIP Outer)',
      type: 'Ultra Large Container & Ro-Ro',
      capacity: 15,
      occupied: 2,
      depthM: 22.0,
      coords: [
        [81.080, 6.100],
        [81.130, 6.100],
        [81.130, 6.060],
        [81.080, 6.060],
        [81.080, 6.100]
      ],
      center: [81.105, 6.080],
      congestionLevel: 'Low'
    }
  ],
  INMAA: [
    {
      id: 'CHENNAI_OUTER',
      name: 'Chennai Port Outer Anchorage',
      type: 'Container & Bulk Waiting',
      capacity: 14,
      occupied: 4,
      depthM: 18.0,
      coords: [
        [80.280, 13.100],
        [80.320, 13.100],
        [80.320, 13.060],
        [80.280, 13.060],
        [80.280, 13.100]
      ],
      center: [80.300, 13.080],
      congestionLevel: 'Low'
    }
  ],
  LKTRR: [
    {
      id: 'TRINCO_BAY',
      name: 'Trincomalee Inner Natural Harbour Anchorage',
      type: 'Sheltered Deep Water',
      capacity: 20,
      occupied: 0,
      depthM: 26.0,
      coords: [
        [81.210, 8.580],
        [81.250, 8.580],
        [81.250, 8.540],
        [81.210, 8.540],
        [81.210, 8.580]
      ],
      center: [81.230, 8.560],
      congestionLevel: 'Low'
    }
  ],
  AEJEA: [
    {
      id: 'JEBEL_ALI_OUTER',
      name: 'Jebel Ali Fairway Anchorage',
      type: 'Mega Container & Tanker',
      capacity: 25,
      occupied: 5,
      depthM: 20.0,
      coords: [
        [55.020, 25.040],
        [55.070, 25.040],
        [55.070, 25.000],
        [55.020, 25.000],
        [55.020, 25.040]
      ],
      center: [55.045, 25.020],
      congestionLevel: 'Low'
    }
  ]
};

// ── Master Weather Telemetry ────────────────────────────────────────────────
export const INITIAL_WEATHER_DATA = {
  windKnots: 28.0,
  windDirectionDeg: 240.0,
  wavesM: 4.5,
  visibilityNm: 6.0,
  weatherSeverity: 'Severe',
  riskScore: 78.0,
  riskLevel: 'High',
  stormCenter: {
    name: 'Tropical Cyclone Category 2',
    lat: 8.500,
    lon: 88.000,
    radiusNm: 140.0,
    windGustsKnots: 65.0
  },
  pressureHpa: 988.0,
  temperatureC: 28.5,
  dataSource: 'LIVE METOC TELEMETRY (Updated 4 min ago)'
};

const MaritimeContext = createContext(null);

const VESSEL_VOYAGE_STORAGE_KEY = 'maritimex.vessel-voyages.v1';

const readStoredVoyages = () => {
  if (typeof window === 'undefined') return {};
  try {
    const stored = JSON.parse(window.localStorage.getItem(VESSEL_VOYAGE_STORAGE_KEY) || '{}');
    return stored && typeof stored === 'object' ? stored : {};
  } catch (error) {
    console.warn('Unable to restore saved vessel voyages:', error);
    return {};
  }
};

const buildVoyageRouteAlternatives = (vessel, destinationPosition) => {
  const currentPosition = [Number(vessel.lon), Number(vessel.lat)];
  const deltaLon = destinationPosition[0] - currentPosition[0];
  const deltaLat = destinationPosition[1] - currentPosition[1];
  const vectorLength = Math.hypot(deltaLon, deltaLat) || 1;
  const corridorOffset = Math.min(2.4, Math.max(0.35, vectorLength * 0.08));
  const perpendicular = [-deltaLat / vectorLength, deltaLon / vectorLength];
  const routeOffset = route => {
    if (route.id === 'ROUTE_C' || route.role === 'SAFE') return corridorOffset;
    if (route.id === 'ROUTE_B' || route.role === 'FUEL') return -corridorOffset * 0.48;
    if (route.id === 'ROUTE_D' || route.role === 'SHORTEST') return corridorOffset * 0.12;
    return 0;
  };

  return vessel.routeAlternatives?.map(route => {
    const offset = routeOffset(route);
    return {
      ...route,
      coords: [
        currentPosition,
        [
          currentPosition[0] + deltaLon * 0.34 + perpendicular[0] * offset,
          currentPosition[1] + deltaLat * 0.34 + perpendicular[1] * offset,
        ],
        [
          currentPosition[0] + deltaLon * 0.68 + perpendicular[0] * offset * 0.7,
          currentPosition[1] + deltaLat * 0.68 + perpendicular[1] * offset * 0.7,
        ],
        destinationPosition,
      ],
    };
  });
};

const buildInitialVessels = () => {
  const savedVoyages = readStoredVoyages();
  return INITIAL_REAL_VESSELS.map(vessel => {
    const saved = savedVoyages[vessel.id];
    if (!saved?.origin || !saved?.destination || !Array.isArray(saved.originCoords) || !Array.isArray(saved.destCoords)) {
      return vessel;
    }
    const midpoint = [
      Number(((saved.originCoords[0] + saved.destCoords[0]) / 2).toFixed(3)),
      Number(((saved.originCoords[1] + saved.destCoords[1]) / 2).toFixed(3)),
    ];
    const totalDistanceNm = Number((haversineDistanceNm(
      saved.originCoords[1], saved.originCoords[0], saved.destCoords[1], saved.destCoords[0],
    ) * 1.15).toFixed(1));
    const remainingDistanceNm = Number((haversineDistanceNm(
      vessel.lat, vessel.lon, saved.destCoords[1], saved.destCoords[0],
    ) * 1.15).toFixed(1));
    const progressRatio = totalDistanceNm > 0
      ? Math.max(0, Math.min(0.99, 1 - remainingDistanceNm / totalDistanceNm))
      : 0;
    return {
      ...vessel,
      ...saved,
      plannedRoute: [[vessel.lon, vessel.lat], midpoint, saved.destCoords],
      predictedRoute: [[vessel.lon, vessel.lat], midpoint, saved.destCoords],
      routeAlternatives: buildVoyageRouteAlternatives(vessel, saved.destCoords),
      totalDistanceNm,
      remainingDistanceNm,
      progressRatio,
      isArrived: false,
    };
  });
};

const storeVesselVoyage = (vesselId, voyage) => {
  if (typeof window === 'undefined') return;
  try {
    const savedVoyages = readStoredVoyages();
    window.localStorage.setItem(VESSEL_VOYAGE_STORAGE_KEY, JSON.stringify({
      ...savedVoyages,
      [vesselId]: voyage,
    }));
  } catch (error) {
    console.warn('Unable to persist vessel voyage:', error);
  }
};

export function MaritimeProvider({ children }) {
  const [vessels, setVessels] = useState(buildInitialVessels);
  const [ports, setPorts] = useState(REAL_PORTS);
  const [selectedVesselId, setSelectedVesselId] = useState('VESSEL-001');
  const [selectedPortCode, setSelectedPortCode] = useState('LKCMB');
  const [weather, setWeather] = useState(INITIAL_WEATHER_DATA);

  // Digital Twin isolated simulation state (does not alter live AIS vessel)
  const [digitalTwin, setDigitalTwin] = useState({
    active: false,
    speedDelta: 0.0,
    headingDelta: 0.0,
    chosenRoute: 'ROUTE_C',
    divertPort: 'LKCMB',
    departureOffsetMin: 0
  });

  // 4D Timeline Scrubber & Replay controls
  const [timeOffsetSeconds, setTimeOffsetSeconds] = useState(0);
  const [isTimelinePlaying, setIsTimelinePlaying] = useState(false);
  const [timelineSpeed, setTimelineSpeed] = useState(1);

  // User-Controlled Simulation Kinematics State ("Movement of ships controlled by us")
  const [isSimPaused, setIsSimPaused] = useState(false);
  const [simSpeedMultiplier, setSimSpeedMultiplier] = useState(1.0); // 0.5x, 1x, 2x, 5x, 10x, 25x, 50x

  // Master telemetry status
  const [aisStatus, setAisStatus] = useState({
    isConnected: true,
    isLive: true,
    statusText: 'LIVE AIS CONNECTED',
    messagesPerMin: 1284,
    lastUpdate: '15 sec ago',
    activeAlerts: 7,
    activeVesselsCount: 128,
    movingVesselsCount: 96,
    delayedVesselsCount: 18,
    atRiskCount: 7
  });

  // Layer Visibility Presets
  const [mapLayers, setMapLayers] = useState({
    satellite: true,
    marineChart: true,
    aisVessels: true,
    shippingRoutes: true,
    ports: true,
    anchorages: true,
    congestionHeatmap: true,
    berths: true,
    weather: true,
    weatherHeatmap: true,
    wind: true,
    waves: true,
    storms: true,
    precipitation: true,
    visibility: true,
    waterDepth: false,
    riskZones: true,
    trajectories: true
  });

  const toggleMapLayer = useCallback((layerKey) => {
    setMapLayers(prev => ({ ...prev, [layerKey]: !prev[layerKey] }));
  }, []);

  // Compute active selected vessel (Single Source of Truth)
  const selectedVessel = useMemo(() => {
    return vessels.find(v => v.id === selectedVesselId) || vessels[0];
  }, [vessels, selectedVesselId]);

  // Compute active selected port
  const selectedPort = useMemo(() => {
    return ports.find(p => p.code === selectedPortCode) || ports[1]; // default Colombo
  }, [ports, selectedPortCode]);

  // Live WebSocket Connection to FastAPI Backend
  useEffect(() => {
    let ws = null;
    let reconnectTimeout = null;

    const connectWS = () => {
      try {
        const wsUrl = new URL(`${API_BASE}/ws/logistics`, window.location.origin);
        wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:';
        ws = new WebSocket(wsUrl);
        ws.onopen = () => {
          setAisStatus(prev => ({ ...prev, isConnected: true, statusText: 'PLATFORM STREAM CONNECTED' }));
        };
        ws.onmessage = (evt) => {
          try {
            const data = JSON.parse(evt.data);
            if (data.metrics) {
              setAisStatus(prev => ({
                ...prev,
                messagesPerMin: data.metrics.ais_messages_per_min || 1284,
                activeVesselsCount: data.metrics.active_vessels || 128,
                movingVesselsCount: data.metrics.moving_vessels || 96,
                delayedVesselsCount: data.metrics.delayed_vessels || 18,
                atRiskCount: data.metrics.at_risk_vessels || 7,
                lastUpdate: 'Just now'
              }));
            }
          } catch (e) {}
        };
        ws.onerror = () => {};
        ws.onclose = () => {
          reconnectTimeout = setTimeout(connectWS, 5000);
        };
      } catch (e) {
        reconnectTimeout = setTimeout(connectWS, 5000);
      }
    };

    connectWS();

    return () => {
      if (ws) ws.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, []);

  // ── Authentic Vessel Total Distance & Corridors Master Helpers ───────────────
  const getVesselTotalDistance = useCallback((ship, corridor) => {
    if (ship && ship.totalDistanceNm && ship.totalDistanceNm > 0) return ship.totalDistanceNm;
    if (corridor && corridor.length >= 2) {
      const d = computeCorridorDistanceNm(corridor);
      if (d > 0) return d;
    }
    if (ship && ship.originCoords && ship.destCoords) {
      return parseFloat((haversineDistanceNm(ship.originCoords[1], ship.originCoords[0], ship.destCoords[1], ship.destCoords[0]) * 1.15).toFixed(1));
    }
    return 800;
  }, []);

  const getVesselCorridor = useCallback((ship) => {
    if (ship.id === 'VESSEL-002') { // OOCL HONG KONG (Mumbai -> Dubai)
      return [
        [72.835, 18.944],
        [67.450, 20.840],
        [62.500, 22.800],
        [58.200, 24.500],
        [55.061, 25.011]
      ];
    }
    if (ship.id === 'VESSEL-003') { // MAERSK HORIZON (Colombo -> Singapore)
      return [
        [79.820, 6.945],
        [79.860, 6.600],
        [80.160, 5.960],
        [80.580, 5.800],
        [81.750, 6.050],
        [85.500, 5.850],
        [92.100, 4.850],
        [96.000, 4.500],
        [101.500, 2.500],
        [103.852, 1.290]
      ];
    }
    if (ship.id === 'VESSEL-004') { // EVER GIVEN (Suez -> Rotterdam)
      return [
        [34.280, 27.850],
        [32.560, 29.970],
        [31.000, 32.000],
        [15.000, 36.000],
        [-5.300, 36.000],
        [-9.000, 43.000],
        [4.050, 51.950]
      ];
    }
    if (ship.id === 'VESSEL-005') { // CMA CGM JACQUES SAADE (Singapore -> Colombo)
      return [
        [103.852, 1.290],
        [100.200, 3.200],
        [95.840, 5.920],
        [85.500, 5.850],
        [81.750, 6.050],
        [80.580, 5.760],
        [80.120, 5.940],
        [79.880, 6.500],
        [79.820, 6.945]
      ];
    }
    if (ship.id === 'VESSEL-006') { // ATLANTIC CARRIER (Colombo -> Port Klang)
      return [
        [79.820, 6.945],
        [79.860, 6.600],
        [80.160, 5.960],
        [80.580, 5.800],
        [81.750, 6.050],
        [85.500, 5.850],
        [92.480, 6.230],
        [97.500, 5.200],
        [101.400, 3.000]
      ];
    }
    if (ship.id === 'VESSEL-007') { // ONE APUS (Singapore -> Colombo)
      return [
        [103.852, 1.290],
        [100.000, 3.500],
        [94.200, 5.750],
        [85.500, 5.850],
        [81.750, 6.050],
        [80.580, 5.760],
        [80.120, 5.940],
        [79.880, 6.500],
        [79.820, 6.945]
      ];
    }
    if (ship.id === 'VESSEL-008') { // KMTC BUSAN (Colombo Outer Anchorage Approach)
      return [
        [79.815, 6.975],
        [79.828, 6.962],
        [79.838, 6.952],
        [79.846, 6.944]
      ];
    }
    if (ship.id === 'VESSEL-009') { // COLOMBO TRADER (Colombo Port Berth Approach)
      return [
        [79.832, 6.960],
        [79.840, 6.950],
        [79.846, 6.942],
        [79.849, 6.934]
      ];
    }
    if (ship.id === 'VESSEL-010') { // LANKA TUG 01 (Harbor Escort Patrol)
      return [
        [79.852, 6.952],
        [79.848, 6.945],
        [79.842, 6.938],
        [79.836, 6.930]
      ];
    }
    if (ship.id === 'VESSEL-017') { // HAFNIA BERLIN (Inbound Fairway Tanker)
      return [
        [79.810, 6.930],
        [79.825, 6.938],
        [79.838, 6.942],
        [79.845, 6.940]
      ];
    }
    if (ship.id === 'VESSEL-018') { // LANKA TUG 02 (Escort Rendezvous)
      return [
        [79.848, 6.944],
        [79.842, 6.940],
        [79.832, 6.936],
        [79.825, 6.938]
      ];
    }
    // Default: MSC LONDON (Singapore -> Chennai)
    return [
      [103.852, 1.290], // Singapore
      [100.500, 3.000], // Malacca Strait
      [95.300, 5.800],  // Andaman Sea
      [92.450, 6.214],  // Bay of Bengal South
      [88.500, 7.200],  // Bay of Bengal Mid
      [83.500, 8.500],  // Sri Lanka Approach
      [80.271, 13.083]  // Chennai
    ];
  }, []);

  // ── Smooth Geodesic Vessel Kinematics Engine (Controlled by Us) ───────────
  useEffect(() => {
    // 250ms interval (4 FPS kinematics tick)
    const interval = setInterval(() => {
      setVessels(prevList =>
        prevList.map(v => {
          // If vessel is at anchor, simulate gentle tidal swing around anchor point
          if (v.isAnchored) {
            const anchorSwingLat = Math.sin(Date.now() / 3000 + v.mmsi) * 0.00004;
            const anchorSwingLon = Math.cos(Date.now() / 3000 + v.mmsi) * 0.00004;
            return {
              ...v,
              lat: parseFloat((v.lat + anchorSwingLat).toFixed(5)),
              lon: parseFloat((v.lon + anchorSwingLon).toFixed(5)),
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
            };
          }

          // If vessel has reached destination, maintain safely berthed/moored at port
          if (v.isArrived) {
            return {
              ...v,
              speed: 0.0,
              remainingDistanceNm: 0.0,
              progressRatio: 1.0,
              navStatus: `Moored / Berthed at ${v.destination}`,
              wakeActive: false,
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
            };
          }

          // If simulation is paused, do not advance moving vessels
          if (isSimPaused) {
            return v;
          }

          const isPortShip = !!v.isPortVessel;
          const speedKn = v.speed !== undefined ? v.speed : (isPortShip ? 4.5 : 14.2);
          if (speedKn <= 0.01) return v;

          const dtHours = 0.25 / 3600.0;
          // Calibrated realistic multiplier modulated by user-selected speed multiplier
          const baseMultiplier = isPortShip ? 16.0 : 32.0;
          const totalMultiplier = baseMultiplier * (simSpeedMultiplier || 1.0);
          const distNm = speedKn * dtHours * totalMultiplier;
          const distDeg = distNm / 60.0;

          // ── CASE A: MANUAL HELM MODE (User controls steering wheel & throttle directly) ──
          if (v.manualHelm) {
            const currentCourse = v.heading !== undefined ? v.heading : (v.course || 0);
            const rad = (currentCourse * Math.PI) / 180.0;
            const deltaLat = distDeg * Math.cos(rad);
            const deltaLon = (distDeg * Math.sin(rad)) / Math.max(0.01, Math.cos((v.lat * Math.PI) / 180.0));

            const newLat = parseFloat((v.lat + deltaLat).toFixed(5));
            const newLon = parseFloat((v.lon + deltaLon).toFixed(5));

            const updatedHistory = [...(v.history || [])];
            const lastHist = updatedHistory[updatedHistory.length - 1];
            if (!lastHist || Math.hypot(lastHist[0] - newLon, lastHist[1] - newLat) > 0.002) {
              updatedHistory.push([newLon, newLat]);
              if (updatedHistory.length > 80) updatedHistory.shift();
            }

            return {
              ...v,
              lat: newLat,
              lon: newLon,
              course: currentCourse,
              heading: currentCourse,
              history: updatedHistory,
              wakeActive: true,
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
            };
          }

          // ── CASE B: AUTO-PILOT CORRIDOR NAVIGATION ──
          // If vessel has a user-selected active route (e.g. Safe/Best Route C), follow that route corridor
          const selectedRouteObj = v.routeAlternatives?.find(r => r.id === (v.activeRouteId || 'ROUTE_C'));
          const corridor = (selectedRouteObj && selectedRouteObj.coords && selectedRouteObj.coords.length > 1)
            ? selectedRouteObj.coords
            : getVesselCorridor(v);

          const totalVoyageDist = getVesselTotalDistance(v, corridor);
          let dir = v.corridorDirection !== undefined ? v.corridorDirection : 1;
          let currentPlanned = v.plannedRoute ? [...v.plannedRoute] : [];

          if (currentPlanned.length === 0) {
            currentPlanned = findForwardWaypoints([v.lon, v.lat], v.destCoords, corridor);
          }

          let nextWp = currentPlanned[0] || (v.destCoords || [v.lon, v.lat]);
          let distToNext = Math.hypot(nextWp[0] - v.lon, nextWp[1] - v.lat);
          const threshold = isPortShip ? 0.008 : 0.12;

          // Check if current waypoint reached
          if (distToNext < threshold) {
            if (currentPlanned.length > 1) {
              currentPlanned.shift();
              nextWp = currentPlanned[0];
            } else {
              // Final waypoint reached -> Safely arrive at destination port
              const finalCoord = v.destCoords || nextWp;
              const updatedHistory = [...(v.history || []), [finalCoord[0], finalCoord[1]]];
              return {
                ...v,
                lat: parseFloat(finalCoord[1].toFixed(5)),
                lon: parseFloat(finalCoord[0].toFixed(5)),
                speed: 0.0,
                isArrived: true,
                progressRatio: 1.0,
                remainingDistanceNm: 0.0,
                plannedRoute: [],
                navStatus: `Moored / Berthed at ${v.destination}`,
                wakeActive: false,
                history: updatedHistory,
                timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
              };
            }
          }

          let currentCourse = v.course || 0;
          const dLon = nextWp[0] - v.lon;
          const dLat = nextWp[1] - v.lat;
          const targetBearingRad = Math.atan2(dLon * Math.cos((v.lat * Math.PI) / 180), dLat);
          const targetBearingDeg = (targetBearingRad * 180 / Math.PI + 360) % 360;

          // Smooth turning rate
          let diff = targetBearingDeg - currentCourse;
          while (diff < -180) diff += 360;
          while (diff > 180) diff -= 360;
          const maxTurnRate = (isPortShip ? 5.5 : 3.0) * Math.min(2.0, simSpeedMultiplier || 1.0);
          currentCourse = (currentCourse + Math.sign(diff) * Math.min(Math.abs(diff), maxTurnRate) + 360) % 360;

          const rad = (currentCourse * Math.PI) / 180.0;
          const deltaLat = distDeg * Math.cos(rad);
          const deltaLon = (distDeg * Math.sin(rad)) / Math.max(0.01, Math.cos((v.lat * Math.PI) / 180.0));

          const newLat = parseFloat((v.lat + deltaLat).toFixed(5));
          const newLon = parseFloat((v.lon + deltaLon).toFixed(5));

          // Calculate remaining distance to destination
          let remainingNm = v.remainingDistanceNm || 812;
          if (v.destCoords) {
            remainingNm = haversineDistanceNm(newLat, newLon, v.destCoords[1], v.destCoords[0]);
          }

          // Port arrival proximity check (safely dock when within harbor limits)
          const arrivalThresholdNm = isPortShip ? 0.3 : 1.2;
          if (remainingNm <= arrivalThresholdNm) {
            const finalCoord = v.destCoords || [newLon, newLat];
            return {
              ...v,
              lat: parseFloat(finalCoord[1].toFixed(5)),
              lon: parseFloat(finalCoord[0].toFixed(5)),
              speed: 0.0,
              isArrived: true,
              progressRatio: 1.0,
              remainingDistanceNm: 0.0,
              plannedRoute: [],
              navStatus: `Moored / Berthed at ${v.destination}`,
              wakeActive: false,
              history: [...(v.history || []), [finalCoord[0], finalCoord[1]]],
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
            };
          }

          // Smooth historical wake trail update
          const updatedHistory = [...(v.history || [])];
          const lastHist = updatedHistory[updatedHistory.length - 1];
          const minHistDist = isPortShip ? 0.001 : 0.004;
          if (!lastHist || Math.abs(lastHist[0] - newLon) > minHistDist || Math.abs(lastHist[1] - newLat) > minHistDist) {
            updatedHistory.push([newLon, newLat]);
            if (updatedHistory.length > 80) updatedHistory.shift();
          }

          // Dynamic progress ratio calculation along the voyage
          const dynProgress = Math.max(0, Math.min(0.99, parseFloat((1 - (remainingNm / totalVoyageDist)).toFixed(3))));

          return {
            ...v,
            lat: newLat,
            lon: newLon,
            course: parseFloat(currentCourse.toFixed(1)),
            heading: parseFloat(currentCourse.toFixed(1)),
            remainingDistanceNm: parseFloat(remainingNm.toFixed(1)),
            progressRatio: dynProgress,
            isArrived: false,
            history: updatedHistory,
            plannedRoute: currentPlanned,
            corridorDirection: dir,
            wakeActive: true,
            timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC'
          };
        })
      );
    }, 250);

    return () => clearInterval(interval);
  }, [isSimPaused, simSpeedMultiplier, getVesselCorridor, getVesselTotalDistance]);

  // ── USER SHIP MOVEMENT CONTROLS ──────────────────────────────────────────

  // 1. Play / Pause ship movement
  const toggleSimPause = useCallback(() => {
    setIsSimPaused(prev => !prev);
  }, []);

  // 2. Speed Multiplier (0.5x, 1x, 2x, 5x, 10x, 25x, 50x)
  const setSimSpeed = useCallback((speed) => {
    setSimSpeedMultiplier(Number(speed));
  }, []);

  // 3. Interactive Route Scrubber (scrub ship along route 0.0 to 1.0)
  const scrubVesselProgress = useCallback((vesselId, ratio) => {
    const clampedRatio = Math.max(0, Math.min(1, ratio));

    setVessels(prevList =>
      prevList.map(v => {
        if (v.id !== vesselId) return v;

        const corridor = getVesselCorridor(v);
        if (!corridor || corridor.length < 2) return v;

        const totalVoyageDist = getVesselTotalDistance(v, corridor);

        // Case 1: Scrubbed to 100% (Reached Destination)
        if (clampedRatio >= 0.995) {
          const finalCoord = v.destCoords || corridor[corridor.length - 1];
          return {
            ...v,
            lat: parseFloat(finalCoord[1].toFixed(5)),
            lon: parseFloat(finalCoord[0].toFixed(5)),
            speed: 0.0,
            isArrived: true,
            progressRatio: 1.0,
            remainingDistanceNm: 0.0,
            plannedRoute: [],
            navStatus: `Moored / Berthed at ${v.destination}`,
            wakeActive: false,
            history: [...corridor]
          };
        }

        // Case 2: Underway along corridor
        // Compute total corridor length in degrees
        let totalLen = 0;
        const segLengths = [];
        for (let i = 0; i < corridor.length - 1; i++) {
          const d = Math.hypot(corridor[i + 1][0] - corridor[i][0], corridor[i + 1][1] - corridor[i][1]);
          segLengths.push(d);
          totalLen += d;
        }

        const targetDist = clampedRatio * totalLen;
        let runningDist = 0;
        let newLon = corridor[0][0];
        let newLat = corridor[0][1];
        let targetBearing = v.heading || 0;
        let remainingPlanned = [...corridor];

        for (let i = 0; i < segLengths.length; i++) {
          if (runningDist + segLengths[i] >= targetDist || i === segLengths.length - 1) {
            const segDist = targetDist - runningDist;
            const t = segLengths[i] > 0 ? Math.min(1, segDist / segLengths[i]) : 0;
            newLon = corridor[i][0] + t * (corridor[i + 1][0] - corridor[i][0]);
            newLat = corridor[i][1] + t * (corridor[i + 1][1] - corridor[i][1]);

            const dLon = corridor[i + 1][0] - corridor[i][0];
            const dLat = corridor[i + 1][1] - corridor[i][1];
            targetBearing = ((Math.atan2(dLon * Math.cos((newLat * Math.PI) / 180), dLat) * 180) / Math.PI + 360) % 360;

            remainingPlanned = corridor.slice(i + 1);
            break;
          }
          runningDist += segLengths[i];
        }

        const calcRemainingNm = parseFloat(((1 - clampedRatio) * totalVoyageDist).toFixed(1));
        const defaultSpeed = v.isPortVessel ? 4.5 : 14.2;
        const restoredSpeed = v.speed > 0 ? v.speed : defaultSpeed;

        return {
          ...v,
          lat: parseFloat(newLat.toFixed(5)),
          lon: parseFloat(newLon.toFixed(5)),
          course: parseFloat(targetBearing.toFixed(1)),
          heading: parseFloat(targetBearing.toFixed(1)),
          speed: restoredSpeed,
          isArrived: false,
          navStatus: v.manualHelm ? 'Underway (Manual Helm)' : 'Underway using engine (Auto-Pilot TSS)',
          plannedRoute: remainingPlanned,
          progressRatio: clampedRatio,
          remainingDistanceNm: calcRemainingNm,
          wakeActive: true,
          history: [...corridor.slice(0, Math.max(1, Math.floor(clampedRatio * corridor.length))), [newLon, newLat]]
        };
      })
    );
  }, [getVesselCorridor, getVesselTotalDistance]);

  // 4. Steer Vessel Rudder (Port / Starboard delta course change: -15°, -5°, +5°, +15°)
  const steerVesselRudder = useCallback((vesselId, deltaDeg) => {
    setVessels(prevList =>
      prevList.map(v => {
        if (v.id !== vesselId) return v;
        const current = v.heading !== undefined ? v.heading : (v.course || 0);
        const newHeading = (current + deltaDeg + 360) % 360;
        return {
          ...v,
          heading: parseFloat(newHeading.toFixed(1)),
          course: parseFloat(newHeading.toFixed(1)),
          manualHelm: true,
          navStatus: 'Underway (Manual Helm Steering)'
        };
      })
    );
  }, []);

  // 5. Set Exact Heading (0° - 359° Compass Direction)
  const setVesselHeading = useCallback((vesselId, headingDeg) => {
    setVessels(prevList =>
      prevList.map(v => {
        if (v.id !== vesselId) return v;
        const norm = (headingDeg + 360) % 360;
        return {
          ...v,
          heading: parseFloat(norm.toFixed(1)),
          course: parseFloat(norm.toFixed(1)),
          manualHelm: true
        };
      })
    );
  }, []);

  // 6. Set Vessel Speed Throttle (0 kn to 25 kn)
  const setVesselThrottle = useCallback((vesselId, speedKnots) => {
    setVessels(prevList =>
      prevList.map(v => {
        if (v.id !== vesselId) return v;
        return {
          ...v,
          speed: Math.max(0, Math.min(30, Number(speedKnots)))
        };
      })
    );
  }, []);

  // 7. Toggle Auto-Pilot vs Manual Helm Mode
  const toggleVesselAutoPilot = useCallback((vesselId) => {
    setVessels(prevList =>
      prevList.map(v => {
        if (v.id !== vesselId) return v;
        const nextMode = !v.manualHelm;
        return {
          ...v,
          manualHelm: nextMode,
          navStatus: nextMode ? 'Underway (Manual Helm)' : 'Underway using engine (Auto-Pilot TSS)'
        };
      })
    );
  }, []);

  // 8. Assign Anchored Vessel to Terminal Berth ("Assign to Berth" Dispatcher)
  const assignAnchoredVesselToBerth = useCallback((vesselId, targetBerthName) => {
    setVessels(prevList =>
      prevList.map(v => {
        if (v.id !== vesselId) return v;

        // Route coordinates from anchorage position through harbor channel to berth
        const approachRoute = [
          [v.lon, v.lat],
          [79.835, 6.950],
          [79.842, 6.944],
          [79.846, 6.940]
        ];

        return {
          ...v,
          isAnchored: false,
          navStatus: `Inbound to ${targetBerthName}`,
          destination: `Colombo - ${targetBerthName}`,
          speed: 4.5,
          course: 135.0,
          heading: 135.0,
          plannedRoute: approachRoute,
          assignedBerth: targetBerthName
        };
      })
    );

    // Update port berth status
    setPorts(prevPorts =>
      prevPorts.map(p => {
        if (p.code !== 'LKCMB') return p;
        const updatedBerths = (p.berthList || []).map(b => {
          if (b.berth === targetBerthName || (b.status === 'Available' && !targetBerthName)) {
            return {
              ...b,
              status: 'Allocated (Inbound)',
              vessel: prevListFind(vesselId)?.name || 'INBOUND VESSEL',
              color: '#F59E0B'
            };
          }
          return b;
        });
        return {
          ...p,
          queue: Math.max(0, p.queue - 1),
          berthList: updatedBerths
        };
      })
    );
  }, []);

  // Helper inside context
  const prevListFind = (id) => vessels.find(v => v.id === id);

  // 9. Reset Vessel to Voyage Origin
  const resetVesselVoyage = useCallback((vesselId) => {
    setVessels(prevList =>
      prevList.map(v => {
        if (v.id !== vesselId) return v;
        const corridor = getVesselCorridor(v);
        const originCoord = v.originCoords || corridor[0];
        const totalVoyageDist = getVesselTotalDistance(v, corridor);
        const defaultSpeed = v.isPortVessel ? 4.5 : 14.2;
        return {
          ...v,
          lat: originCoord[1],
          lon: originCoord[0],
          progressRatio: 0.0,
          remainingDistanceNm: totalVoyageDist,
          isArrived: false,
          speed: defaultSpeed,
          navStatus: 'Underway using engine (Auto-Pilot TSS)',
          history: [originCoord],
          plannedRoute: corridor.slice(1),
          wakeActive: true,
          manualHelm: false
        };
      })
    );
  }, [getVesselCorridor, getVesselTotalDistance]);

  // 10. Step Forward / Backward in Time (+5m / -5m)
  const stepVesselTime = useCallback((deltaMinutes) => {
    setVessels(prevList =>
      prevList.map(v => {
        if (v.isAnchored) return v;
        const currentProgress = v.progressRatio !== undefined ? v.progressRatio : 0.0;
        const progressDelta = (deltaMinutes / 60) * 0.05;
        const newProgress = Math.max(0, Math.min(1, currentProgress + progressDelta));

        const corridor = getVesselCorridor(v);
        const totalVoyageDist = getVesselTotalDistance(v, corridor);

        if (newProgress >= 0.995) {
          const finalCoord = v.destCoords || corridor[corridor.length - 1];
          return {
            ...v,
            lat: parseFloat(finalCoord[1].toFixed(5)),
            lon: parseFloat(finalCoord[0].toFixed(5)),
            speed: 0.0,
            isArrived: true,
            progressRatio: 1.0,
            remainingDistanceNm: 0.0,
            plannedRoute: [],
            navStatus: `Moored / Berthed at ${v.destination}`,
            wakeActive: false,
            history: [...corridor]
          };
        }

        const defaultSpeed = v.isPortVessel ? 4.5 : 14.2;
        return {
          ...v,
          isArrived: false,
          speed: v.speed > 0 ? v.speed : defaultSpeed,
          progressRatio: newProgress,
          remainingDistanceNm: parseFloat(((1 - newProgress) * totalVoyageDist).toFixed(1))
        };
      })
    );
  }, [getVesselCorridor, getVesselTotalDistance]);

  // User-driven Start & End port customization for vessels
  const setVesselVoyage = useCallback((vesselId, originNameOrCode, destNameOrCode) => {
    const originPort = REAL_PORTS.find(p => p.name === originNameOrCode || p.code === originNameOrCode) || REAL_PORTS[0];
    const destPort = REAL_PORTS.find(p => p.name === destNameOrCode || p.code === destNameOrCode) || REAL_PORTS[2];

    storeVesselVoyage(vesselId, {
      origin: originPort.name,
      destination: destPort.name,
      originCoords: [originPort.lon, originPort.lat],
      destCoords: [destPort.lon, destPort.lat],
    });

    setVessels(prevList =>
      prevList.map(v => {
        if (v.id !== vesselId) return v;

        const currentPosition = [Number(v.lon), Number(v.lat)];
        const destinationPosition = [destPort.lon, destPort.lat];
        const waypoints = [
          [originPort.lon, originPort.lat],
          [parseFloat(((originPort.lon + destPort.lon) / 2).toFixed(3)), parseFloat(((originPort.lat + destPort.lat) / 2).toFixed(3))],
          destinationPosition,
        ];
        const routeAlternatives = buildVoyageRouteAlternatives(v, destinationPosition);
        const totalDistanceNm = Number((haversineDistanceNm(
          originPort.lat, originPort.lon, destPort.lat, destPort.lon,
        ) * 1.15).toFixed(1));
        const remainingDistanceNm = Number((haversineDistanceNm(
          currentPosition[1], currentPosition[0], destPort.lat, destPort.lon,
        ) * 1.15).toFixed(1));
        const progressRatio = totalDistanceNm > 0
          ? Math.max(0, Math.min(0.99, 1 - remainingDistanceNm / totalDistanceNm))
          : 0;

        return {
          ...v,
          origin: originPort.name,
          destination: destPort.name,
          originCoords: [originPort.lon, originPort.lat],
          destCoords: [destPort.lon, destPort.lat],
          history: [[originPort.lon, originPort.lat], [v.lon, v.lat]],
          plannedRoute: [[v.lon, v.lat], ...waypoints.slice(1)],
          predictedRoute: [[v.lon, v.lat], ...waypoints.slice(1)],
          routeAlternatives,
          totalDistanceNm,
          remainingDistanceNm,
          progressRatio,
          isArrived: false,
          manualHelm: false
        };
      })
    );
  }, []);

  const setVesselSpeed = useCallback((vesselId, speedKnots) => {
    setVessels(prevList =>
      prevList.map(v => v.id === vesselId ? { ...v, speed: speedKnots } : v)
    );
  }, []);

  const setVesselCourse = useCallback((vesselId, courseDeg) => {
    setVessels(prevList =>
      prevList.map(v => v.id === vesselId ? { ...v, course: courseDeg, heading: courseDeg } : v)
    );
  }, []);

  // Digital Twin isolated manipulation
  const updateDigitalTwinSpeed = useCallback((delta) => {
    setDigitalTwin(prev => ({
      ...prev,
      active: true,
      speedDelta: parseFloat((prev.speedDelta + delta).toFixed(1))
    }));
  }, []);

  const updateDigitalTwinHeading = useCallback((delta) => {
    setDigitalTwin(prev => ({
      ...prev,
      active: true,
      headingDelta: (prev.headingDelta + delta + 360) % 360
    }));
  }, []);

  const setDigitalTwinRoute = useCallback((routeId) => {
    setDigitalTwin(prev => ({
      ...prev,
      active: true,
      chosenRoute: routeId
    }));
  }, []);

  const resetDigitalTwin = useCallback(() => {
    setDigitalTwin({
      active: false,
      speedDelta: 0.0,
      headingDelta: 0.0,
      chosenRoute: 'ROUTE_C',
      divertPort: 'LKCMB',
      departureOffsetMin: 0
    });
  }, []);

  // User selects and commits a navigation route for a ship ("so that ships goes it that way")
  const selectVesselRoute = useCallback((vesselId, routeId) => {
    setVessels(prevList =>
      prevList.map(v => {
        const matchesId = v.id === vesselId ||
          (vesselId === 'V001' && v.id === 'VESSEL-001') ||
          (vesselId === 'VESSEL-001' && v.id === 'V001') ||
          (v.id && vesselId && v.id.replace('VESSEL-', 'V') === vesselId.replace('VESSEL-', 'V'));
        if (!matchesId) return v;

        let alternatives = v.routeAlternatives;
        if (!alternatives || alternatives.length === 0) {
          const corridor = getVesselCorridor(v);
          const startPt = [v.lon, v.lat];
          const endPt = v.destCoords || corridor[corridor.length - 1] || [v.lon + 5, v.lat + 5];
          const midLon = (startPt[0] + endPt[0]) / 2;
          const midLat = (startPt[1] + endPt[1]) / 2;
          alternatives = [
            {
              id: 'ROUTE_C',
              role: 'SAFE',
              name: 'Route C (Static Example)',
              distanceNm: Math.round(v.remainingDistanceNm || 798),
              eta: '2d 03h',
              weather: 'Low',
              congestion: 'Low',
              collision: 'Low',
              score: 0.94,
              isOptimal: true,
              isSafeBest: true,
              riskBadge: 'STATIC EXAMPLE',
              description: 'Client-side visual example. Request the backend A* service for an operational route.',
              coords: corridor
            },
            {
              id: 'ROUTE_A',
              role: 'CURRENT',
              name: 'Route A (Current Baseline Corridor)',
              distanceNm: Math.round((v.remainingDistanceNm || 798) * 1.018),
              eta: '2d 04h',
              weather: 'High',
              congestion: 'Medium',
              collision: 'Medium',
              score: 0.68,
              isOptimal: false,
              isSafeBest: false,
              isCurrent: true,
              riskBadge: '⚓ CURRENT ROUTE • SQUALL SWELL',
              description: 'Current scheduled baseline path through squall line with elevated wave impact.',
              coords: [startPt, [midLon, midLat + 0.4], endPt]
            },
            {
              id: 'ROUTE_D',
              role: 'SHORTEST',
              name: 'Route D (Best Shortest — Minimum Distance)',
              distanceNm: Math.round((v.remainingDistanceNm || 798) * 0.984),
              eta: '1d 22h',
              weather: 'High',
              congestion: 'High',
              collision: 'High',
              score: 0.58,
              isOptimal: false,
              isSafeBest: false,
              isShortest: true,
              riskBadge: '⚡ BEST SHORTEST • CONGESTED STRAITS',
              description: 'Absolute minimum transit distance, but cuts through heavy traffic narrows and counter-currents.',
              coords: [startPt, [midLon + 0.2, midLat + 0.6], endPt]
            },
            {
              id: 'ROUTE_B',
              role: 'BYPASS',
              name: 'Route B (Wide Detour Bypass Corridor)',
              distanceNm: Math.round((v.remainingDistanceNm || 798) * 1.07),
              eta: '2d 07h',
              weather: 'Low',
              congestion: 'Low',
              collision: 'Low',
              score: 0.74,
              isOptimal: false,
              isSafeBest: false,
              riskBadge: '🔄 WIDE DETOUR • SAFE BUT LONGER',
              description: 'Wide circumvent loop completely avoiding all hazards at the cost of additional transit distance.',
              coords: [startPt, [midLon, midLat - 0.6], endPt]
            }
          ];
        }

        const route = alternatives.find(r => r.id === routeId) || alternatives[0];
        if (!route || !route.coords || route.coords.length === 0) return v;

        // Build route coordinates strictly ahead of current vessel position to destination
        const forwardPoints = findForwardWaypoints([v.lon, v.lat], v.destCoords, route.coords);
        const waypointsAhead = forwardPoints.length > 0 ? forwardPoints : (v.destCoords ? [v.destCoords] : route.coords);

        let targetBearing = v.course || 0;
        if (waypointsAhead.length > 0) {
          const nextPt = waypointsAhead[0];
          const dLon = nextPt[0] - v.lon;
          const dLat = nextPt[1] - v.lat;
          targetBearing = ((Math.atan2(dLon * Math.cos((v.lat * Math.PI) / 180), dLat) * 180) / Math.PI + 360) % 360;
        }

        return {
          ...v,
          routeAlternatives: alternatives,
          activeRouteId: routeId,
          selectedRouteId: routeId,
          activeRouteName: route.name,
          plannedRoute: waypointsAhead,
          corridorDirection: 1,
          course: parseFloat(targetBearing.toFixed(1)),
          heading: parseFloat(targetBearing.toFixed(1)),
          manualHelm: false
        };
      })
    );

    // Synchronize with Digital Twin
    setDigitalTwin(prev => ({
      ...prev,
      active: true,
      chosenRoute: routeId
    }));
  }, [getVesselCorridor]);

  // Submit an operational decision proposal to the backend / Decision Center
  const submitOperationalPlan = useCallback(async (planData) => {
    return logisticsApi.submitOperationalPlan(planData);
  }, []);

  // Compute live inter-ship distances for the active selected vessel
  const interShipDistances = useMemo(() => {
    return computeInterShipDistances(selectedVessel, vessels);
  }, [selectedVessel, vessels]);

  // Compute full pairwise fleet distance matrix
  const fleetDistanceMatrix = useMemo(() => {
    return computeFleetDistanceMatrix(vessels);
  }, [vessels]);

  const contextValue = {
    vessels,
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
    // Movement & Kinematics Controls ("Movement of ships controlled by us")
    isSimPaused,
    toggleSimPause,
    simSpeedMultiplier,
    setSimSpeed,
    scrubVesselProgress,
    steerVesselRudder,
    setVesselHeading,
    setVesselThrottle,
    toggleVesselAutoPilot,
    assignAnchoredVesselToBerth,
    resetVesselVoyage,
    stepVesselTime,
    // Safe & Best Route Selection ("so that ships goes it that way")
    selectVesselRoute,
    weather,
    setWeather,
    digitalTwin,
    updateDigitalTwinSpeed,
    updateDigitalTwinHeading,
    setDigitalTwinRoute,
    resetDigitalTwin,
    timeOffsetSeconds,
    setTimeOffsetSeconds,
    isTimelinePlaying,
    setIsTimelinePlaying,
    timelineSpeed,
    setTimelineSpeed,
    aisStatus,
    mapLayers,
    toggleMapLayer,
    // Live Inter-Ship Distance Telemetry ("show distance between each ships")
    interShipDistances,
    fleetDistanceMatrix,
    // Human-in-the-loop operational plan dispatch
    submitOperationalPlan
  };

  return (
    <MaritimeContext.Provider value={contextValue}>
      {children}
    </MaritimeContext.Provider>
  );
}

export function useMaritime() {
  const ctx = useContext(MaritimeContext);
  if (!ctx) {
    throw new Error('useMaritime must be used within a MaritimeProvider');
  }
  return ctx;
}

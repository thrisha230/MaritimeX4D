import React, { useState, useEffect, useMemo, useCallback } from 'react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import MaritimePageLayout from '../components/shared/MaritimePageLayout';
import VesselTrackingPanel from '../components/shared/VesselTrackingPanel';
import KpiStrip from '../components/shared/KpiStrip';
import { useMaritime } from '../../context/MaritimeContext';
import { useAuth } from '../../context/AuthContext';
import logisticsApi from '../../services/logisticsApi';
import { modelPortId, modelVesselId } from '../../services/logisticsPredictionInputs';
import RouteAnalyticsDrawer, { ScoreRadarChart } from '../components/routes/RouteAnalyticsDrawer';
import { buildVesselRouteAnalysis } from '../routeDecisionAnalysis';
import {
  buildHazardAvoidanceRoute,
  calculateBearingDeg,
  computeCorridorDistanceNm,
  haversineDistanceKm,
  routeDistanceFromPointNm,
} from '../../utils/maritimeGeo';
import {
  Navigation, Route as RouteIcon, TrendingUp, Award, Clock,
  ChevronRight, ChevronDown, Layers, Activity, Sparkles, Fuel,
  Shield, CheckCircle2, AlertTriangle, Compass, MapPin, Play, Pause,
  RotateCcw, Crosshair, Droplets, Leaf, ShieldCheck, Radio, Zap,
  Eye, Check, Anchor, Globe, ArrowRight, ArrowLeftRight, FastForward,
  Flag, Gauge
} from 'lucide-react';

// ── Major Commercial Maritime Ports ──────────────────────────────────────────
export const ROUTE_PORTS = [
  { id: 'LKCMB', name: 'Colombo (LKCMB)', city: 'Colombo', country: 'Sri Lanka', flag: '🇱🇰', coords: [79.820, 6.945] },
  { id: 'SGSIN', name: 'Singapore (SGSIN)', city: 'Singapore', country: 'Singapore', flag: '🇸🇬', coords: [103.852, 1.290] },
  { id: 'INMAA', name: 'Chennai (INMAA)', city: 'Chennai', country: 'India', flag: '🇮🇳', coords: [80.320, 13.080] },
  { id: 'INBOM', name: 'Mumbai (INBOM)', city: 'Mumbai', country: 'India', flag: '🇮🇳', coords: [72.835, 18.944] },
  { id: 'AEJEA', name: 'Dubai / Jebel Ali (AEJEA)', city: 'Dubai', country: 'UAE', flag: '🇦🇪', coords: [55.061, 25.011] }
];

// ── Multi-Corridor Maritime Datasets with 100% Validated Water Waypoints ──────
export const VOYAGE_CORRIDORS = [
  {
    id: 'CORRIDOR_CMB_SGP',
    originCode: 'LKCMB',
    destCode: 'SGSIN',
    name: 'Colombo (LKCMB) ➔ Singapore (SGSIN)',
    shortName: 'Colombo ➔ Singapore',
    originPort: 'Colombo (LKCMB)',
    originCountry: 'Sri Lanka',
    originCoords: [79.820, 6.945],
    destPort: 'Singapore (SGSIN)',
    destCountry: 'Singapore',
    destCoords: [103.852, 1.290],
    defaultCenter: [91.8, 5.2],
    defaultZoom: 5.2,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Balanced Route (Static Example)',
        shortName: 'Safe Route (Route C)',
        distance: '1,580 NM',
        distanceVal: 1580,
        eta: '4d 6h',
        etaUTC: '17:55 UTC',
        fuel: '275t',
        fuelCost: '$101,750',
        savings: 'Saved $6,290 vs Current',
        score: 95,
        safety: 97,
        safetyScore: 97,
        etaScore: 92,
        fuelScore: 94,
        weatherScore: 96,
        trafficScore: 93,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [91.8, 5.2],
        zoom: 5.2,
        weatherSummary: '0% Cyclone Exposure · Smooth equatorial seas (1.6m swell)',
        trafficSummary: 'Traffic Separation Scheme separated lanes · 1.4 kn following current',
        rationale: 'STATIC EXAMPLE: visual corridor context pending a backend A* result.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Kalutara Coastal TSS', coords: [79.860, 6.600], dist: 22, eta: '+01:25 UTC', status: 'Passed' },
          { name: 'WP03: Beruwala Offshore TSS', coords: [79.910, 6.380], dist: 37, eta: '+02:25 UTC', status: 'Passed' },
          { name: 'WP04: Galle Offing Fairway', coords: [80.160, 5.960], dist: 71, eta: '+04:35 UTC', status: 'Passed' },
          { name: 'WP05: Dondra Head TSS South Channel', coords: [80.580, 5.800], dist: 98, eta: '+06:20 UTC', status: 'Passed' },
          { name: 'WP06: Hambantota Offshore TSS', coords: [81.200, 5.860], dist: 136, eta: '+08:50 UTC', status: 'Passed' },
          { name: 'WP07: Little Basses Reef Clearance', coords: [81.750, 6.050], dist: 172, eta: '+11:10 UTC', status: 'Passed' },
          { name: 'WP08: Southern Bay of Bengal Deepwater', coords: [85.500, 5.850], dist: 395, eta: '+25:40 UTC', status: 'Passed' },
          { name: 'WP09: Great Channel West Entry (Six Degree Channel)', coords: [92.500, 5.900], dist: 810, eta: '+52:35 UTC', status: 'Active' },
          { name: 'WP10: Pulau Weh / Banda Aceh Deep Offing', coords: [95.300, 6.000], dist: 980, eta: '+63:40 UTC', status: 'Planned' },
          { name: 'WP11: Malacca Strait Northwest Fairway', coords: [97.800, 4.900], dist: 1140, eta: '+74:00 UTC', status: 'Planned' },
          { name: 'WP12: Malacca Strait North TSS', coords: [99.600, 3.850], dist: 1270, eta: '+82:30 UTC', status: 'Planned' },
          { name: 'WP13: One Fathom Bank TSS', coords: [100.900, 2.850], dist: 1365, eta: '+88:40 UTC', status: 'Planned' },
          { name: 'WP14: Malacca Strait Central (Port Dickson)', coords: [101.800, 2.200], dist: 1435, eta: '+93:10 UTC', status: 'Planned' },
          { name: 'WP15: Malacca Strait South TSS (Melaka)', coords: [102.500, 1.700], dist: 1490, eta: '+96:45 UTC', status: 'Planned' },
          { name: 'WP16: Singapore Strait West Entrance', coords: [103.450, 1.220], dist: 1555, eta: '+101:00 UTC', status: 'Planned' },
          { name: 'WP17: Port of Singapore (PSA Fairway)', coords: [103.852, 1.290], dist: 1580, eta: '17:55 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Current Route (Baseline Corridor)',
        shortName: 'Current Route (Route A)',
        distance: '1,615 NM',
        distanceVal: 1615,
        eta: '4d 9h',
        etaUTC: '21:15 UTC',
        fuel: '292t',
        fuelCost: '$108,040',
        savings: 'Baseline Track',
        score: 68,
        safety: 62,
        safetyScore: 62,
        etaScore: 78,
        fuelScore: 72,
        weatherScore: 58,
        trafficScore: 70,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [91.8, 5.5],
        zoom: 5.2,
        weatherSummary: 'Pierces Category 2 squall line (4.8m wave swell, heavy roll)',
        trafficSummary: 'Standard commercial corridor • Head sea resistance',
        rationale: 'Current assigned baseline track. Intersects gale squall line in central Bay of Bengal with cargo roll risks before entering Malacca TSS.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Kalutara Coastal TSS', coords: [79.860, 6.600], dist: 22, eta: '+01:25 UTC', status: 'Passed' },
          { name: 'WP03: Galle Offing Fairway', coords: [80.160, 5.960], dist: 71, eta: '+04:35 UTC', status: 'Passed' },
          { name: 'WP04: Dondra Head TSS South Channel', coords: [80.580, 5.800], dist: 98, eta: '+06:20 UTC', status: 'Passed' },
          { name: 'WP05: Little Basses Reef Clearance', coords: [81.750, 6.050], dist: 172, eta: '+11:10 UTC', status: 'Passed' },
          { name: 'WP06: Mid-Basin Passage (Gale Boundary)', coords: [86.000, 6.800], dist: 430, eta: '+28:00 UTC', status: 'Hazard Zone' },
          { name: 'WP07: Storm Core Entry (4.8m Swell)', coords: [90.000, 7.200], dist: 670, eta: '+43:30 UTC', status: 'Hazard Zone' },
          { name: 'WP08: Gale Squall Exit Track', coords: [93.800, 6.700], dist: 900, eta: '+58:30 UTC', status: 'Hazard Zone' },
          { name: 'WP09: Great Channel Approach', coords: [95.500, 6.050], dist: 1010, eta: '+65:40 UTC', status: 'Planned' },
          { name: 'WP10: Malacca Entrance TSS', coords: [98.000, 4.850], dist: 1165, eta: '+75:40 UTC', status: 'Planned' },
          { name: 'WP11: Malacca Central TSS', coords: [100.500, 3.100], dist: 1330, eta: '+86:20 UTC', status: 'Planned' },
          { name: 'WP12: Port Dickson Offing', coords: [101.800, 2.200], dist: 1470, eta: '+95:30 UTC', status: 'Planned' },
          { name: 'WP13: Singapore Strait West Entrance', coords: [103.450, 1.220], dist: 1590, eta: '+103:20 UTC', status: 'Planned' },
          { name: 'WP14: Port of Singapore Fairway', coords: [103.852, 1.290], dist: 1615, eta: '21:15 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Best Shortest Route (Minimum Distance)',
        shortName: 'Best Shortest (Route D)',
        distance: '1,548 NM',
        distanceVal: 1548,
        eta: '4d 2h',
        etaUTC: '13:40 UTC',
        fuel: '298t',
        fuelCost: '$110,260',
        savings: '+$2,220 Surge (Opposing Gale)',
        score: 58,
        safety: 55,
        safetyScore: 55,
        etaScore: 96,
        fuelScore: 65,
        weatherScore: 50,
        trafficScore: 48,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [91.8, 5.2],
        zoom: 5.2,
        weatherSummary: 'Opposing head sea currents (38 kn headwinds, +14% fuel surge)',
        trafficSummary: 'High fishing vessel density north of Sumatra chokepoint',
        rationale: 'Saves 32 NM by hugging coastal shoals and cutting directly through Andaman head, but requires high throttle and incurs cargo roll risks.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Kalutara Coastal TSS', coords: [79.860, 6.600], dist: 22, eta: '+01:25 UTC', status: 'Passed' },
          { name: 'WP03: Galle Offing Fairway', coords: [80.160, 5.960], dist: 71, eta: '+04:35 UTC', status: 'Passed' },
          { name: 'WP04: Dondra Head South Channel', coords: [80.580, 5.800], dist: 98, eta: '+06:20 UTC', status: 'Passed' },
          { name: 'WP05: Little Basses Reef Clearance', coords: [81.750, 6.050], dist: 172, eta: '+11:10 UTC', status: 'Passed' },
          { name: 'WP06: Direct Rhumb Deep Line', coords: [88.500, 5.600], dist: 575, eta: '+37:15 UTC', status: 'Chokepoint' },
          { name: 'WP07: Rondo Island Direct Passage', coords: [95.100, 5.800], dist: 970, eta: '+62:50 UTC', status: 'Chokepoint' },
          { name: 'WP08: Northern Sumatra Shelf Passage', coords: [98.200, 4.400], dist: 1180, eta: '+76:20 UTC', status: 'Planned' },
          { name: 'WP09: Malacca Central Channel', coords: [100.800, 2.700], dist: 1350, eta: '+87:25 UTC', status: 'Planned' },
          { name: 'WP10: Singapore Strait West Inbound', coords: [103.450, 1.220], dist: 1525, eta: '+98:45 UTC', status: 'Planned' },
          { name: 'WP11: Port of Singapore Fairway', coords: [103.852, 1.290], dist: 1548, eta: '13:40 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_SGP_CMB',
    originCode: 'SGSIN',
    destCode: 'LKCMB',
    name: 'Singapore (SGSIN) ➔ Colombo (LKCMB)',
    shortName: 'Singapore ➔ Colombo',
    originPort: 'Singapore (SGSIN)',
    originCountry: 'Singapore',
    originCoords: [103.852, 1.290],
    destPort: 'Colombo (LKCMB)',
    destCountry: 'Sri Lanka',
    destCoords: [79.820, 6.945],
    defaultCenter: [91.8, 5.2],
    defaultZoom: 5.2,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Westbound Malacca & Dondra Head Safe Lane',
        shortName: 'Safe Route (Route C)',
        distance: '1,575 NM',
        distanceVal: 1575,
        eta: '4d 5h',
        etaUTC: '14:20 UTC',
        fuel: '270t',
        fuelCost: '$99,900',
        savings: 'Saved $7,100 vs Baseline',
        score: 96,
        safety: 97,
        safetyScore: 97,
        etaScore: 93,
        fuelScore: 95,
        weatherScore: 96,
        trafficScore: 94,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [91.8, 5.2],
        zoom: 5.2,
        weatherSummary: 'Calm following sea state westward across Indian Ocean',
        trafficSummary: 'Strict TSS lane compliance westbound through Malacca',
        rationale: 'Exits Singapore Strait westward, follows northern Malacca channel, transits Six Degree Channel, rounds Dondra Head TSS and enters Colombo port fairway safely.',
        waypoints: [
          { name: 'WP01: Singapore PSA Departure', coords: [103.852, 1.290], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Singapore Strait West Inbound', coords: [103.450, 1.220], dist: 28, eta: '+01:50 UTC', status: 'Passed' },
          { name: 'WP03: Melaka Westbound TSS', coords: [102.500, 1.700], dist: 90, eta: '+05:50 UTC', status: 'Passed' },
          { name: 'WP04: Port Dickson Offshore Channel', coords: [101.800, 2.200], dist: 145, eta: '+09:25 UTC', status: 'Passed' },
          { name: 'WP05: One Fathom Bank Westbound', coords: [100.900, 2.850], dist: 215, eta: '+14:00 UTC', status: 'Passed' },
          { name: 'WP06: Malacca North Exit Fairway', coords: [99.600, 3.850], dist: 310, eta: '+20:10 UTC', status: 'Passed' },
          { name: 'WP07: Andaman Sea Westbound Fairway', coords: [97.800, 4.900], dist: 440, eta: '+28:35 UTC', status: 'Active' },
          { name: 'WP08: Banda Aceh Deep Offing', coords: [95.300, 6.000], dist: 600, eta: '+39:00 UTC', status: 'Planned' },
          { name: 'WP09: Great Channel Deep Transit', coords: [92.500, 5.900], dist: 770, eta: '+50:00 UTC', status: 'Planned' },
          { name: 'WP10: Bay of Bengal Westbound Deep', coords: [85.500, 5.850], dist: 1185, eta: '+77:00 UTC', status: 'Planned' },
          { name: 'WP11: Little Basses Reef Clearance', coords: [81.750, 6.050], dist: 1408, eta: '+91:25 UTC', status: 'Planned' },
          { name: 'WP12: Dondra Head TSS Westbound Lane', coords: [80.580, 5.760], dist: 1482, eta: '+96:15 UTC', status: 'Planned' },
          { name: 'WP13: Galle Offing Fairway', coords: [80.120, 5.940], dist: 1512, eta: '+98:10 UTC', status: 'Planned' },
          { name: 'WP14: Kalutara Coastal TSS', coords: [79.880, 6.500], dist: 1550, eta: '+100:40 UTC', status: 'Planned' },
          { name: 'WP15: Colombo Port Fairway Arrival', coords: [79.820, 6.945], dist: 1575, eta: '14:20 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Standard Westbound Baseline',
        shortName: 'Current Route (Route A)',
        distance: '1,610 NM',
        distanceVal: 1610,
        eta: '4d 8h',
        etaUTC: '18:00 UTC',
        fuel: '288t',
        fuelCost: '$106,560',
        savings: 'Baseline Track',
        score: 70,
        safety: 64,
        safetyScore: 64,
        etaScore: 78,
        fuelScore: 74,
        weatherScore: 60,
        trafficScore: 72,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [91.8, 5.5],
        zoom: 5.2,
        weatherSummary: 'Moderate monsoon chop (2.8m swell)',
        trafficSummary: 'High commercial traffic westward',
        rationale: 'Standard commercial passage with moderate head seas before Sri Lanka approach.',
        waypoints: [
          { name: 'WP01: Singapore Departure', coords: [103.852, 1.290], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Malacca Central Channel', coords: [100.500, 3.100], dist: 240, eta: '+15:35 UTC', status: 'Passed' },
          { name: 'WP03: North Malacca Exit', coords: [98.000, 4.850], dist: 420, eta: '+27:15 UTC', status: 'Passed' },
          { name: 'WP04: Great Channel Westbound', coords: [93.500, 6.200], dist: 710, eta: '+46:05 UTC', status: 'Active' },
          { name: 'WP05: Central Basin Transit', coords: [86.500, 6.100], dist: 1140, eta: '+74:00 UTC', status: 'Planned' },
          { name: 'WP06: Dondra Head Outer Approach', coords: [80.580, 5.760], dist: 1515, eta: '+98:20 UTC', status: 'Planned' },
          { name: 'WP07: Colombo Arrival Fairway', coords: [79.820, 6.945], dist: 1610, eta: '18:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Westbound Track',
        shortName: 'Best Shortest (Route D)',
        distance: '1,545 NM',
        distanceVal: 1545,
        eta: '4d 1h',
        etaUTC: '11:15 UTC',
        fuel: '295t',
        fuelCost: '$109,150',
        savings: '+$2,590 Surge',
        score: 61,
        safety: 58,
        safetyScore: 58,
        etaScore: 95,
        fuelScore: 66,
        weatherScore: 52,
        trafficScore: 50,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [91.8, 5.2],
        zoom: 5.2,
        weatherSummary: 'Adverse currents and inshore Sumatra traffic',
        trafficSummary: 'Inshore congested lanes',
        rationale: 'Direct rhumb line shaving distance but incurring higher hydrodynamic hull drag.',
        waypoints: [
          { name: 'WP01: Singapore Departure', coords: [103.852, 1.290], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Malacca Inshore Westbound', coords: [101.200, 2.500], dist: 175, eta: '+11:20 UTC', status: 'Passed' },
          { name: 'WP03: North Strait Direct', coords: [98.200, 4.400], dist: 435, eta: '+28:15 UTC', status: 'Passed' },
          { name: 'WP04: Rondo Island Direct', coords: [95.100, 5.800], dist: 650, eta: '+42:10 UTC', status: 'Active' },
          { name: 'WP05: Indian Ocean Rhumb Track', coords: [86.000, 5.600], dist: 1200, eta: '+77:55 UTC', status: 'Planned' },
          { name: 'WP06: Dondra Head Coastal Cut', coords: [80.580, 5.760], dist: 1475, eta: '+95:45 UTC', status: 'Planned' },
          { name: 'WP07: Colombo Port Arrival', coords: [79.820, 6.945], dist: 1545, eta: '11:15 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_SGP_MAA',
    originCode: 'SGSIN',
    destCode: 'INMAA',
    name: 'Singapore (SGSIN) ➔ Chennai (INMAA)',
    shortName: 'Singapore ➔ Chennai',
    originPort: 'Singapore (SGSIN)',
    originCountry: 'Singapore',
    originCoords: [103.852, 1.290],
    destPort: 'Chennai (INMAA)',
    destCountry: 'India',
    destCoords: [80.320, 13.080],
    defaultCenter: [92.0, 7.5],
    defaultZoom: 5.8,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Safe Route (Leeward Andaman)',
        shortName: 'Safe Route (Route C)',
        distance: '1,560 NM',
        distanceVal: 1560,
        eta: '4d 6h',
        etaUTC: '08:30 UTC',
        fuel: '272t',
        fuelCost: '$100,640',
        savings: 'Saved $12,400 vs Baseline',
        score: 95,
        safety: 96,
        safetyScore: 96,
        etaScore: 92,
        fuelScore: 94,
        weatherScore: 97,
        trafficScore: 90,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [92.0, 7.5],
        zoom: 5.8,
        weatherSummary: 'Smooth sea state, avoids northern cyclone eye (1.8m swell)',
        trafficSummary: 'TSS separated lanes through Malacca and Sombrero Channel',
        rationale: 'Follows international TSS through Malacca, exits Great Channel safely south of Nicobar and skirts leeward into Chennai.',
        waypoints: [
          { name: 'WP01: Singapore PSA Departure', coords: [103.852, 1.290], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Malacca South Corridor', coords: [102.200, 2.100], dist: 110, eta: '+07:30 UTC', status: 'Passed' },
          { name: 'WP03: Malacca Central TSS', coords: [100.500, 3.000], dist: 230, eta: '+15:45 UTC', status: 'Passed' },
          { name: 'WP04: Malacca North Exit', coords: [98.500, 4.500], dist: 410, eta: '+28:00 UTC', status: 'Passed' },
          { name: 'WP05: Andaman Sea Entry', coords: [95.300, 6.000], dist: 590, eta: '+40:20 UTC', status: 'Passed' },
          { name: 'WP06: Great Channel Deep Passage', coords: [92.500, 6.200], dist: 770, eta: '+52:45 UTC', status: 'Active' },
          { name: 'WP07: Central Bay of Bengal Calm', coords: [86.500, 8.200], dist: 1140, eta: '+78:00 UTC', status: 'Planned' },
          { name: 'WP08: Chennai Approach TSS', coords: [82.500, 11.200], dist: 1420, eta: '+97:15 UTC', status: 'Planned' },
          { name: 'WP09: Port of Chennai Fairway', coords: [80.320, 13.080], dist: 1560, eta: '08:30 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Baseline Corridor',
        shortName: 'Current Route (Route A)',
        distance: '1,595 NM',
        distanceVal: 1595,
        eta: '4d 9h',
        etaUTC: '11:00 UTC',
        fuel: '290t',
        fuelCost: '$113,100',
        savings: 'Baseline Track',
        score: 66,
        safety: 60,
        safetyScore: 60,
        etaScore: 75,
        fuelScore: 70,
        weatherScore: 55,
        trafficScore: 68,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [92.0, 7.8],
        zoom: 5.8,
        weatherSummary: 'Intersects northern Bay of Bengal squall line (4.6m swell)',
        trafficSummary: 'Dense traffic at Malacca and Andaman head',
        rationale: 'Direct track heading through gale squall bands requiring speed reduction and cargo roll caution.',
        waypoints: [
          { name: 'WP01: Singapore Departure', coords: [103.852, 1.290], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Malacca Central TSS', coords: [100.500, 3.000], dist: 230, eta: '+15:45 UTC', status: 'Passed' },
          { name: 'WP03: North Malacca Deepwater', coords: [98.500, 4.500], dist: 410, eta: '+28:00 UTC', status: 'Passed' },
          { name: 'WP04: North Andaman Entrance', coords: [95.000, 6.000], dist: 630, eta: '+43:15 UTC', status: 'Passed' },
          { name: 'WP05: Storm Squall Entrance', coords: [91.500, 7.200], dist: 860, eta: '+59:00 UTC', status: 'Hazard Zone' },
          { name: 'WP06: Heavy Sea Sector', coords: [86.500, 9.500], dist: 1220, eta: '+83:40 UTC', status: 'Hazard Zone' },
          { name: 'WP07: Port of Chennai Fairway', coords: [80.320, 13.080], dist: 1595, eta: '11:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Track',
        shortName: 'Best Shortest (Route D)',
        distance: '1,538 NM',
        distanceVal: 1538,
        eta: '4d 3h',
        etaUTC: '05:15 UTC',
        fuel: '298t',
        fuelCost: '$116,220',
        savings: '+$3,120 Surge (Opposing Current)',
        score: 59,
        safety: 54,
        safetyScore: 54,
        etaScore: 94,
        fuelScore: 62,
        weatherScore: 50,
        trafficScore: 45,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [92.0, 7.5],
        zoom: 5.8,
        weatherSummary: 'Opposing head-gale currents (+18% throttle surge)',
        trafficSummary: 'Narrow straits clearance with high fishing fleet activity',
        rationale: 'Shortest nautical distance, but requires continuous throttle surge against headwinds.',
        waypoints: [
          { name: 'WP01: Singapore Departure', coords: [103.852, 1.290], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Malacca Inshore Lane', coords: [101.200, 2.650], dist: 160, eta: '+11:00 UTC', status: 'Passed' },
          { name: 'WP03: North Strait Direct', coords: [98.200, 4.700], dist: 440, eta: '+30:00 UTC', status: 'Passed' },
          { name: 'WP04: Great Channel Direct', coords: [94.000, 6.100], dist: 740, eta: '+50:40 UTC', status: 'Chokepoint' },
          { name: 'WP05: Bay of Bengal Direct', coords: [86.800, 9.500], dist: 1160, eta: '+79:30 UTC', status: 'Planned' },
          { name: 'WP06: Port of Chennai Fairway', coords: [80.320, 13.080], dist: 1538, eta: '05:15 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_MAA_SGP',
    originCode: 'INMAA',
    destCode: 'SGSIN',
    name: 'Chennai (INMAA) ➔ Singapore (SGSIN)',
    shortName: 'Chennai ➔ Singapore',
    originPort: 'Chennai (INMAA)',
    originCountry: 'India',
    originCoords: [80.320, 13.080],
    destPort: 'Singapore (SGSIN)',
    destCountry: 'Singapore',
    destCoords: [103.852, 1.290],
    defaultCenter: [92.0, 7.5],
    defaultZoom: 5.8,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Eastbound Deepwater Fairway',
        shortName: 'Safe Route (Route C)',
        distance: '1,560 NM',
        distanceVal: 1560,
        eta: '4d 6h',
        etaUTC: '08:30 UTC',
        fuel: '272t',
        fuelCost: '$100,640',
        savings: 'Saved $12,400 vs Baseline',
        score: 95,
        safety: 96,
        safetyScore: 96,
        etaScore: 92,
        fuelScore: 94,
        weatherScore: 97,
        trafficScore: 90,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [92.0, 7.5],
        zoom: 5.8,
        weatherSummary: 'Favorable following seas eastbound toward Malacca entrance',
        trafficSummary: 'Compliant international transit corridors',
        rationale: 'Eastbound voyage departing Chennai, transiting deep equatorial waters, safely entering Sombrero Channel and navigating Malacca TSS into Singapore.',
        waypoints: [
          { name: 'WP01: Port of Chennai Departure', coords: [80.320, 13.080], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Chennai Offshore Fairway', coords: [82.500, 11.200], dist: 140, eta: '+09:05 UTC', status: 'Passed' },
          { name: 'WP03: Central Bay of Bengal Transit', coords: [86.500, 8.200], dist: 420, eta: '+27:15 UTC', status: 'Passed' },
          { name: 'WP04: Great Channel East Entry', coords: [92.500, 6.200], dist: 790, eta: '+51:20 UTC', status: 'Active' },
          { name: 'WP05: Andaman Sea Southbound', coords: [95.300, 6.000], dist: 970, eta: '+63:00 UTC', status: 'Planned' },
          { name: 'WP06: Malacca Northwest Entrance', coords: [98.500, 4.500], dist: 1150, eta: '+74:40 UTC', status: 'Planned' },
          { name: 'WP07: Malacca Central TSS', coords: [100.500, 3.000], dist: 1330, eta: '+86:20 UTC', status: 'Planned' },
          { name: 'WP08: Malacca South Corridor', coords: [102.200, 2.100], dist: 1450, eta: '+94:10 UTC', status: 'Planned' },
          { name: 'WP09: Port of Singapore PSA Arrival', coords: [103.852, 1.290], dist: 1560, eta: '08:30 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Scheduled Eastbound Baseline',
        shortName: 'Current Route (Route A)',
        distance: '1,595 NM',
        distanceVal: 1595,
        eta: '4d 9h',
        etaUTC: '11:00 UTC',
        fuel: '290t',
        fuelCost: '$113,100',
        savings: 'Baseline Track',
        score: 66,
        safety: 60,
        safetyScore: 60,
        etaScore: 75,
        fuelScore: 70,
        weatherScore: 55,
        trafficScore: 68,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [92.0, 7.8],
        zoom: 5.8,
        weatherSummary: 'Mid-Bay swell interaction',
        trafficSummary: 'Standard commercial track',
        rationale: 'Baseline track intersecting equatorial current shears.',
        waypoints: [
          { name: 'WP01: Chennai Departure', coords: [80.320, 13.080], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Bay of Bengal Crossing', coords: [86.500, 9.500], dist: 375, eta: '+24:20 UTC', status: 'Passed' },
          { name: 'WP03: North Andaman Approach', coords: [91.500, 7.200], dist: 735, eta: '+47:45 UTC', status: 'Active' },
          { name: 'WP04: Malacca North Approach', coords: [98.500, 4.500], dist: 1185, eta: '+77:00 UTC', status: 'Planned' },
          { name: 'WP05: Singapore Fairway Arrival', coords: [103.852, 1.290], dist: 1595, eta: '11:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Eastbound',
        shortName: 'Best Shortest (Route D)',
        distance: '1,538 NM',
        distanceVal: 1538,
        eta: '4d 3h',
        etaUTC: '05:15 UTC',
        fuel: '298t',
        fuelCost: '$116,220',
        savings: '+$3,120 Surge',
        score: 59,
        safety: 54,
        safetyScore: 54,
        etaScore: 94,
        fuelScore: 62,
        weatherScore: 50,
        trafficScore: 45,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [92.0, 7.5],
        zoom: 5.8,
        weatherSummary: 'Direct track through narrow channel shoals',
        trafficSummary: 'Inshore chokepoint navigation',
        rationale: 'Direct geographic track saving nautical miles.',
        waypoints: [
          { name: 'WP01: Chennai Departure', coords: [80.320, 13.080], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Central Bay Rhumb Line', coords: [86.800, 9.500], dist: 378, eta: '+24:35 UTC', status: 'Passed' },
          { name: 'WP03: Great Channel Direct East', coords: [94.000, 6.100], dist: 798, eta: '+51:50 UTC', status: 'Active' },
          { name: 'WP04: Malacca Strait Direct East', coords: [98.200, 4.700], dist: 1098, eta: '+71:20 UTC', status: 'Planned' },
          { name: 'WP05: Singapore Fairway Arrival', coords: [103.852, 1.290], dist: 1538, eta: '05:15 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_CMB_MAA',
    originCode: 'LKCMB',
    destCode: 'INMAA',
    name: 'Colombo (LKCMB) ➔ Chennai (INMAA)',
    shortName: 'Colombo ➔ Chennai',
    originPort: 'Colombo (LKCMB)',
    originCountry: 'Sri Lanka',
    originCoords: [79.820, 6.945],
    destPort: 'Chennai (INMAA)',
    destCountry: 'India',
    destCoords: [80.320, 13.080],
    defaultCenter: [81.5, 9.8],
    defaultZoom: 6.6,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Deepwater Coastal Bypass via Dondra Head',
        shortName: 'Safe Route (Route C)',
        distance: '645 NM',
        distanceVal: 645,
        eta: '1d 18h',
        etaUTC: '14:30 UTC',
        fuel: '115t',
        fuelCost: '$42,550',
        savings: 'Saved $2,590 vs Baseline',
        score: 96,
        safety: 98,
        safetyScore: 98,
        etaScore: 93,
        fuelScore: 95,
        weatherScore: 96,
        trafficScore: 94,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [81.5, 9.8],
        zoom: 6.6,
        weatherSummary: 'Sheltered leeward passage with calm swell along eastern Sri Lanka',
        trafficSummary: 'Standard commercial deep-draft container corridor',
        rationale: 'Rounds Dondra Head safely in deep water south of Sri Lanka, skirts Basses Reef and ascends deep eastern corridor clear of shallow Adam\'s Bridge.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Kalutara Coastal TSS', coords: [79.860, 6.600], dist: 22, eta: '+01:25 UTC', status: 'Passed' },
          { name: 'WP03: Galle Offing Fairway', coords: [80.160, 5.960], dist: 71, eta: '+04:35 UTC', status: 'Passed' },
          { name: 'WP04: Dondra Head TSS South Channel', coords: [80.580, 5.800], dist: 98, eta: '+06:20 UTC', status: 'Passed' },
          { name: 'WP05: Little Basses Reef Clearance', coords: [81.750, 6.050], dist: 172, eta: '+11:10 UTC', status: 'Active' },
          { name: 'WP06: Batticaloa East Offshore Pass', coords: [82.200, 7.400], dist: 260, eta: '+16:50 UTC', status: 'Planned' },
          { name: 'WP07: Trincomalee East Deep Water', coords: [82.400, 8.800], dist: 350, eta: '+22:40 UTC', status: 'Planned' },
          { name: 'WP08: Jaffna Peninsula East Fairway', coords: [81.800, 10.500], dist: 465, eta: '+30:10 UTC', status: 'Planned' },
          { name: 'WP09: Port of Chennai Inbound TSS', coords: [80.320, 13.080], dist: 645, eta: '14:30 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Eastern Coastal Shelf Baseline',
        shortName: 'Current Route (Route A)',
        distance: '658 NM',
        distanceVal: 658,
        eta: '1d 20h',
        etaUTC: '16:00 UTC',
        fuel: '122t',
        fuelCost: '$45,140',
        savings: 'Baseline Track',
        score: 71,
        safety: 66,
        safetyScore: 66,
        etaScore: 78,
        fuelScore: 74,
        weatherScore: 65,
        trafficScore: 72,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [81.5, 9.8],
        zoom: 6.6,
        weatherSummary: 'Moderate offshore sea state (2.4m swell)',
        trafficSummary: 'Inshore fishing fleet interaction',
        rationale: 'Baseline coastal track with minor traffic separation friction.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Kalutara Coastal TSS', coords: [79.860, 6.600], dist: 22, eta: '+01:25 UTC', status: 'Passed' },
          { name: 'WP03: Galle Offing Fairway', coords: [80.160, 5.960], dist: 71, eta: '+04:35 UTC', status: 'Passed' },
          { name: 'WP04: Dondra Head South Channel', coords: [80.580, 5.800], dist: 98, eta: '+06:20 UTC', status: 'Passed' },
          { name: 'WP05: Basses Reef East Exit', coords: [81.750, 6.050], dist: 172, eta: '+11:10 UTC', status: 'Active' },
          { name: 'WP06: East Coast Transit Track', coords: [82.000, 8.200], dist: 310, eta: '+20:10 UTC', status: 'Planned' },
          { name: 'WP07: Bay of Bengal Approach', coords: [81.400, 11.200], dist: 510, eta: '+33:05 UTC', status: 'Planned' },
          { name: 'WP08: Port of Chennai Inbound TSS', coords: [80.320, 13.080], dist: 658, eta: '16:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Coastal Offshore Cut',
        shortName: 'Best Shortest (Route D)',
        distance: '632 NM',
        distanceVal: 632,
        eta: '1d 16h',
        etaUTC: '12:15 UTC',
        fuel: '119t',
        fuelCost: '$44,030',
        savings: 'Saved 26 NM',
        score: 64,
        safety: 60,
        safetyScore: 60,
        etaScore: 92,
        fuelScore: 70,
        weatherScore: 58,
        trafficScore: 52,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [81.5, 9.8],
        zoom: 6.6,
        weatherSummary: 'Higher inshore wave chop',
        trafficSummary: 'Dense artisanal fishing traffic off Hambantota',
        rationale: 'Hugs closer to southern headlands to minimize total nautical miles.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Dondra Head Inshore Cut', coords: [80.580, 5.800], dist: 98, eta: '+06:20 UTC', status: 'Passed' },
          { name: 'WP03: Basses Reef Tight Pass', coords: [81.750, 6.050], dist: 172, eta: '+11:10 UTC', status: 'Active' },
          { name: 'WP04: Eastern Shelf Direct', coords: [82.100, 8.500], dist: 330, eta: '+21:20 UTC', status: 'Planned' },
          { name: 'WP05: Jaffna Direct Fairway', coords: [81.600, 10.800], dist: 480, eta: '+31:10 UTC', status: 'Planned' },
          { name: 'WP06: Chennai Arrival TSS', coords: [80.320, 13.080], dist: 632, eta: '12:15 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_MAA_CMB',
    originCode: 'INMAA',
    destCode: 'LKCMB',
    name: 'Chennai (INMAA) ➔ Colombo (LKCMB)',
    shortName: 'Chennai ➔ Colombo',
    originPort: 'Chennai (INMAA)',
    originCountry: 'India',
    originCoords: [80.320, 13.080],
    destPort: 'Colombo (LKCMB)',
    destCountry: 'Sri Lanka',
    destCoords: [79.820, 6.945],
    defaultCenter: [81.5, 9.8],
    defaultZoom: 6.6,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Southbound Deepwater Fairway via Dondra TSS',
        shortName: 'Safe Route (Route C)',
        distance: '645 NM',
        distanceVal: 645,
        eta: '1d 18h',
        etaUTC: '14:30 UTC',
        fuel: '115t',
        fuelCost: '$42,550',
        savings: 'Saved $2,590 vs Baseline',
        score: 96,
        safety: 98,
        safetyScore: 98,
        etaScore: 93,
        fuelScore: 95,
        weatherScore: 96,
        trafficScore: 94,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [81.5, 9.8],
        zoom: 6.6,
        weatherSummary: 'Smooth following swells southbound along Sri Lankan east coast',
        trafficSummary: 'Compliant international deep-water corridors',
        rationale: 'Exits Chennai TSS southbound, clears Adam\'s Bridge via deep waters east of Jaffna and Trincomalee, safely rounds Dondra Head TSS and approaches Colombo Port from south.',
        waypoints: [
          { name: 'WP01: Port of Chennai Departure', coords: [80.320, 13.080], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Jaffna Peninsula East Fairway', coords: [81.800, 10.500], dist: 180, eta: '+11:40 UTC', status: 'Passed' },
          { name: 'WP03: Trincomalee East Deepwater', coords: [82.400, 8.800], dist: 295, eta: '+19:10 UTC', status: 'Passed' },
          { name: 'WP04: Batticaloa East Offshore Pass', coords: [82.200, 7.400], dist: 385, eta: '+25:00 UTC', status: 'Active' },
          { name: 'WP05: Little Basses Reef Clearance', coords: [81.750, 6.050], dist: 473, eta: '+30:45 UTC', status: 'Planned' },
          { name: 'WP06: Dondra Head TSS Westbound Lane', coords: [80.580, 5.760], dist: 547, eta: '+35:30 UTC', status: 'Planned' },
          { name: 'WP07: Galle Offing Fairway', coords: [80.120, 5.940], dist: 577, eta: '+37:30 UTC', status: 'Planned' },
          { name: 'WP08: Kalutara Coastal TSS', coords: [79.880, 6.500], dist: 615, eta: '+40:00 UTC', status: 'Planned' },
          { name: 'WP09: Colombo Port Fairway Arrival', coords: [79.820, 6.945], dist: 645, eta: '14:30 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Scheduled Southbound Baseline',
        shortName: 'Current Route (Route A)',
        distance: '658 NM',
        distanceVal: 658,
        eta: '1d 20h',
        etaUTC: '16:00 UTC',
        fuel: '122t',
        fuelCost: '$45,140',
        savings: 'Baseline Track',
        score: 71,
        safety: 66,
        safetyScore: 66,
        etaScore: 78,
        fuelScore: 74,
        weatherScore: 65,
        trafficScore: 72,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [81.5, 9.8],
        zoom: 6.6,
        weatherSummary: 'Moderate swells off Hambantota',
        trafficSummary: 'Standard commercial passage',
        rationale: 'Baseline coastal passage around southern Sri Lanka.',
        waypoints: [
          { name: 'WP01: Chennai Departure', coords: [80.320, 13.080], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: East Coast Approach', coords: [81.400, 11.200], dist: 148, eta: '+09:35 UTC', status: 'Passed' },
          { name: 'WP03: Central East Coast Transit', coords: [82.000, 8.200], dist: 348, eta: '+22:35 UTC', status: 'Passed' },
          { name: 'WP04: Basses Reef Southbound', coords: [81.750, 6.050], dist: 486, eta: '+31:35 UTC', status: 'Active' },
          { name: 'WP05: Dondra Head TSS South', coords: [80.580, 5.800], dist: 560, eta: '+36:20 UTC', status: 'Planned' },
          { name: 'WP06: Colombo Arrival Fairway', coords: [79.820, 6.945], dist: 658, eta: '16:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Southbound',
        shortName: 'Best Shortest (Route D)',
        distance: '632 NM',
        distanceVal: 632,
        eta: '1d 16h',
        etaUTC: '12:15 UTC',
        fuel: '119t',
        fuelCost: '$44,030',
        savings: 'Saved 26 NM',
        score: 64,
        safety: 60,
        safetyScore: 60,
        etaScore: 92,
        fuelScore: 70,
        weatherScore: 58,
        trafficScore: 52,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [81.5, 9.8],
        zoom: 6.6,
        weatherSummary: 'Moderate inshore chop',
        trafficSummary: 'Hambantota traffic separation',
        rationale: 'Shortest offshore route rounding southern Sri Lanka.',
        waypoints: [
          { name: 'WP01: Chennai Departure', coords: [80.320, 13.080], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Jaffna Direct Approach', coords: [81.600, 10.800], dist: 152, eta: '+09:50 UTC', status: 'Passed' },
          { name: 'WP03: Eastern Shelf Cut', coords: [82.100, 8.500], dist: 302, eta: '+19:35 UTC', status: 'Passed' },
          { name: 'WP04: Basses Reef Offshore Pass', coords: [81.750, 6.050], dist: 460, eta: '+29:50 UTC', status: 'Active' },
          { name: 'WP05: Dondra Head Coastal Cut', coords: [80.580, 5.800], dist: 534, eta: '+34:40 UTC', status: 'Planned' },
          { name: 'WP06: Colombo Port Arrival', coords: [79.820, 6.945], dist: 632, eta: '12:15 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_CMB_DXB',
    originCode: 'LKCMB',
    destCode: 'AEJEA',
    name: 'Colombo (LKCMB) ➔ Dubai / Jebel Ali (AEJEA)',
    shortName: 'Colombo ➔ Dubai',
    originPort: 'Colombo (LKCMB)',
    originCountry: 'Sri Lanka',
    originCoords: [79.820, 6.945],
    destPort: 'Dubai Jebel Ali (AEJEA)',
    destCountry: 'UAE',
    destCoords: [55.061, 25.011],
    defaultCenter: [67.0, 16.0],
    defaultZoom: 5.2,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Central Arabian Sea Safe Lane',
        shortName: 'Safe Route (Route C)',
        distance: '1,840 NM',
        distanceVal: 1840,
        eta: '5d 0h',
        etaUTC: '12:00 UTC',
        fuel: '310t',
        fuelCost: '$114,700',
        savings: 'Saved $9,200 vs Current',
        score: 93,
        safety: 95,
        safetyScore: 95,
        etaScore: 90,
        fuelScore: 92,
        weatherScore: 94,
        trafficScore: 91,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [67.0, 16.0],
        zoom: 5.2,
        weatherSummary: 'Calm Arabian basin, following southwest monsoon swell (1.5m)',
        trafficSummary: 'Clear international transit corridor through Hormuz TSS',
        rationale: 'Deep oceanic passage safely rounding south of Cape Comorin, clear of Somali high-risk area and adverse monsoon turbulence.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Cape Comorin South Fairway', coords: [77.400, 7.400], dist: 155, eta: '+10:40 UTC', status: 'Passed' },
          { name: 'WP03: Lakshadweep Sea Passage', coords: [73.500, 9.800], dist: 430, eta: '+29:45 UTC', status: 'Active' },
          { name: 'WP04: Arabian Basin Deep Central', coords: [66.500, 16.000], dist: 960, eta: '+66:10 UTC', status: 'Planned' },
          { name: 'WP05: Gulf of Oman Entry TSS', coords: [60.000, 23.500], dist: 1510, eta: '+104:10 UTC', status: 'Planned' },
          { name: 'WP06: Strait of Hormuz Inbound Lane', coords: [56.400, 26.150], dist: 1710, eta: '+118:00 UTC', status: 'Planned' },
          { name: 'WP07: Port of Jebel Ali Fairway', coords: [55.061, 25.011], dist: 1840, eta: '12:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Coastal Makran Corridor',
        shortName: 'Current Route (Route A)',
        distance: '1,880 NM',
        distanceVal: 1880,
        eta: '5d 3h',
        etaUTC: '15:20 UTC',
        fuel: '328t',
        fuelCost: '$121,360',
        savings: 'Baseline Track',
        score: 69,
        safety: 64,
        safetyScore: 64,
        etaScore: 76,
        fuelScore: 72,
        weatherScore: 62,
        trafficScore: 68,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [67.0, 16.5],
        zoom: 5.2,
        weatherSummary: 'Moderate monsoon chop (3.2m swell)',
        trafficSummary: 'Higher coastal density and offshore oil rig safety zones',
        rationale: 'Scheduled baseline route rounding south of India into higher traffic separation lanes near the coast.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Cape Comorin South Fairway', coords: [77.200, 7.300], dist: 165, eta: '+11:25 UTC', status: 'Passed' },
          { name: 'WP03: Kerala Deep Offshore Corridor', coords: [73.800, 10.500], dist: 460, eta: '+31:50 UTC', status: 'Underway' },
          { name: 'WP04: Central Arabian Transit', coords: [67.000, 16.500], dist: 990, eta: '+68:20 UTC', status: 'Planned' },
          { name: 'WP05: Gulf of Oman Inbound', coords: [60.000, 23.500], dist: 1540, eta: '+106:15 UTC', status: 'Planned' },
          { name: 'WP06: Strait of Hormuz Lane', coords: [56.400, 26.150], dist: 1730, eta: '+119:15 UTC', status: 'Planned' },
          { name: 'WP07: Port of Jebel Ali Fairway', coords: [55.061, 25.011], dist: 1880, eta: '15:20 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Arabian Sea',
        shortName: 'Best Shortest (Route D)',
        distance: '1,815 NM',
        distanceVal: 1815,
        eta: '4d 21h',
        etaUTC: '09:40 UTC',
        fuel: '335t',
        fuelCost: '$123,950',
        savings: 'Saved 25 NM',
        score: 62,
        safety: 58,
        safetyScore: 58,
        etaScore: 94,
        fuelScore: 68,
        weatherScore: 56,
        trafficScore: 55,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [67.0, 16.0],
        zoom: 5.2,
        weatherSummary: 'High opposing winds across open Arabian Sea',
        trafficSummary: 'Direct Hormuz approach',
        rationale: 'Shortest direct rhumb line across Arabian Sea.',
        waypoints: [
          { name: 'WP01: Colombo Departure Fairway', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Cape Comorin Cut', coords: [77.300, 7.350], dist: 160, eta: '+11:00 UTC', status: 'Passed' },
          { name: 'WP03: Direct Arabian Transit', coords: [66.000, 16.500], dist: 940, eta: '+64:50 UTC', status: 'Active' },
          { name: 'WP04: Gulf of Oman Entry', coords: [59.800, 23.800], dist: 1520, eta: '+105:00 UTC', status: 'Planned' },
          { name: 'WP05: Port of Jebel Ali Fairway', coords: [55.061, 25.011], dist: 1815, eta: '09:40 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_DXB_CMB',
    originCode: 'AEJEA',
    destCode: 'LKCMB',
    name: 'Dubai / Jebel Ali (AEJEA) ➔ Colombo (LKCMB)',
    shortName: 'Dubai ➔ Colombo',
    originPort: 'Dubai Jebel Ali (AEJEA)',
    originCountry: 'UAE',
    originCoords: [55.061, 25.011],
    destPort: 'Colombo (LKCMB)',
    destCountry: 'Sri Lanka',
    destCoords: [79.820, 6.945],
    defaultCenter: [67.0, 16.0],
    defaultZoom: 5.2,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Eastbound Arabian Safe Corridor',
        shortName: 'Safe Route (Route C)',
        distance: '1,840 NM',
        distanceVal: 1840,
        eta: '5d 0h',
        etaUTC: '12:00 UTC',
        fuel: '310t',
        fuelCost: '$114,700',
        savings: 'Saved $9,200 vs Current',
        score: 93,
        safety: 95,
        safetyScore: 95,
        etaScore: 90,
        fuelScore: 92,
        weatherScore: 94,
        trafficScore: 91,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [67.0, 16.0],
        zoom: 5.2,
        weatherSummary: 'Following monsoon swell across Arabian Basin',
        trafficSummary: 'Strict Hormuz outbound separation compliance',
        rationale: 'Exits Hormuz via designated outbound separation lane, heads east across deep Arabian Sea, clears Cape Comorin and enters Colombo.',
        waypoints: [
          { name: 'WP01: Port of Jebel Ali Departure', coords: [55.061, 25.011], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Strait of Hormuz Outbound Lane', coords: [56.400, 26.150], dist: 130, eta: '+09:00 UTC', status: 'Passed' },
          { name: 'WP03: Gulf of Oman Deep Exit', coords: [60.000, 23.500], dist: 330, eta: '+22:45 UTC', status: 'Passed' },
          { name: 'WP04: Arabian Basin Deep Central', coords: [66.500, 16.000], dist: 880, eta: '+60:40 UTC', status: 'Active' },
          { name: 'WP05: Lakshadweep Sea Passage', coords: [73.500, 9.800], dist: 1410, eta: '+97:15 UTC', status: 'Planned' },
          { name: 'WP06: Cape Comorin West Fairway', coords: [77.400, 7.400], dist: 1685, eta: '+116:10 UTC', status: 'Planned' },
          { name: 'WP07: Port of Colombo Fairway Arrival', coords: [79.820, 6.945], dist: 1840, eta: '12:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Scheduled Eastbound Baseline',
        shortName: 'Current Route (Route A)',
        distance: '1,880 NM',
        distanceVal: 1880,
        eta: '5d 3h',
        etaUTC: '15:20 UTC',
        fuel: '328t',
        fuelCost: '$121,360',
        savings: 'Baseline Track',
        score: 69,
        safety: 64,
        safetyScore: 64,
        etaScore: 76,
        fuelScore: 72,
        weatherScore: 62,
        trafficScore: 68,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [67.0, 16.5],
        zoom: 5.2,
        weatherSummary: 'Coastal currents and vessel density',
        trafficSummary: 'Standard commercial track',
        rationale: 'Baseline route eastward into Colombo.',
        waypoints: [
          { name: 'WP01: Jebel Ali Departure', coords: [55.061, 25.011], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Hormuz Outbound', coords: [56.400, 26.150], dist: 150, eta: '+10:20 UTC', status: 'Passed' },
          { name: 'WP03: Gulf of Oman', coords: [60.000, 23.500], dist: 340, eta: '+23:25 UTC', status: 'Passed' },
          { name: 'WP04: Central Arabian Transit', coords: [67.000, 16.500], dist: 890, eta: '+61:20 UTC', status: 'Active' },
          { name: 'WP05: Cape Comorin Approach', coords: [77.200, 7.300], dist: 1715, eta: '+118:15 UTC', status: 'Planned' },
          { name: 'WP06: Colombo Arrival', coords: [79.820, 6.945], dist: 1880, eta: '15:20 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Eastbound Track',
        shortName: 'Best Shortest (Route D)',
        distance: '1,815 NM',
        distanceVal: 1815,
        eta: '4d 21h',
        etaUTC: '09:40 UTC',
        fuel: '335t',
        fuelCost: '$123,950',
        savings: 'Saved 25 NM',
        score: 62,
        safety: 58,
        safetyScore: 58,
        etaScore: 94,
        fuelScore: 68,
        weatherScore: 56,
        trafficScore: 55,
        riskLevel: 'HIGH',
        weatherRisk: 'HIGH',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [67.0, 16.0],
        zoom: 5.2,
        weatherSummary: 'Direct track through open swell',
        trafficSummary: 'High speed transit',
        rationale: 'Shortest direct track eastward.',
        waypoints: [
          { name: 'WP01: Jebel Ali Departure', coords: [55.061, 25.011], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Gulf of Oman Direct', coords: [59.800, 23.800], dist: 295, eta: '+20:20 UTC', status: 'Passed' },
          { name: 'WP03: Direct Arabian Transit', coords: [66.000, 16.500], dist: 875, eta: '+60:20 UTC', status: 'Active' },
          { name: 'WP04: Cape Comorin Cut', coords: [77.300, 7.350], dist: 1655, eta: '+114:05 UTC', status: 'Planned' },
          { name: 'WP05: Colombo Port Arrival', coords: [79.820, 6.945], dist: 1815, eta: '09:40 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_BOM_DXB',
    originCode: 'INBOM',
    destCode: 'AEJEA',
    name: 'Mumbai (INBOM) ➔ Dubai / Jebel Ali (AEJEA)',
    shortName: 'Mumbai ➔ Dubai',
    originPort: 'Mumbai (INBOM)',
    originCountry: 'India',
    originCoords: [72.835, 18.944],
    destPort: 'Dubai Jebel Ali (AEJEA)',
    destCountry: 'UAE',
    destCoords: [55.061, 25.011],
    defaultCenter: [64.0, 22.0],
    defaultZoom: 5.5,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — North Arabian Deepwater Fairway',
        shortName: 'Safe Route (Route C)',
        distance: '1,080 NM',
        distanceVal: 1080,
        eta: '3d 0h',
        etaUTC: '10:00 UTC',
        fuel: '185t',
        fuelCost: '$68,450',
        savings: 'Saved $5,200 vs Current',
        score: 95,
        safety: 96,
        safetyScore: 96,
        etaScore: 92,
        fuelScore: 94,
        weatherScore: 96,
        trafficScore: 92,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [64.0, 22.0],
        zoom: 5.5,
        weatherSummary: 'Calm northern Arabian Sea basin (1.4m swell)',
        trafficSummary: 'Direct Hormuz separation scheme alignment',
        rationale: 'Deep oceanic track clearing Gujarat coastal shoals and oil platforms, directly entering Gulf of Oman TSS.',
        waypoints: [
          { name: 'WP01: Mumbai JNPT Departure', coords: [72.835, 18.944], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Mumbai High Offshore Separation', coords: [70.500, 19.800], dist: 140, eta: '+09:05 UTC', status: 'Passed' },
          { name: 'WP03: North Arabian Sea Deep Transit', coords: [64.500, 22.500], dist: 510, eta: '+33:10 UTC', status: 'Active' },
          { name: 'WP04: Gulf of Oman Entry TSS', coords: [59.500, 24.200], dist: 810, eta: '+52:40 UTC', status: 'Planned' },
          { name: 'WP05: Strait of Hormuz Inbound Lane', coords: [56.400, 26.150], dist: 990, eta: '+64:20 UTC', status: 'Planned' },
          { name: 'WP06: Port of Jebel Ali Fairway', coords: [55.061, 25.011], dist: 1080, eta: '10:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Coastal Makran Inshore Lane',
        shortName: 'Current Route (Route A)',
        distance: '1,110 NM',
        distanceVal: 1110,
        eta: '3d 2h',
        etaUTC: '12:30 UTC',
        fuel: '196t',
        fuelCost: '$72,520',
        savings: 'Baseline Track',
        score: 69,
        safety: 63,
        safetyScore: 63,
        etaScore: 78,
        fuelScore: 72,
        weatherScore: 62,
        trafficScore: 65,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [64.0, 22.0],
        zoom: 5.5,
        weatherSummary: 'Near-shore wind gusts and local fishing activity',
        trafficSummary: 'Inshore commercial corridor',
        rationale: 'Baseline coastal passage running closer to Makran coast.',
        waypoints: [
          { name: 'WP01: Mumbai JNPT Departure', coords: [72.835, 18.944], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Gujarat Offshore', coords: [69.200, 20.800], dist: 230, eta: '+14:55 UTC', status: 'Passed' },
          { name: 'WP03: North Arabian Central', coords: [63.500, 23.200], dist: 570, eta: '+37:00 UTC', status: 'Active' },
          { name: 'WP04: Gulf of Oman Outer', coords: [58.800, 24.500], dist: 860, eta: '+55:50 UTC', status: 'Planned' },
          { name: 'WP05: Strait of Hormuz TSS', coords: [56.400, 26.150], dist: 1020, eta: '+66:15 UTC', status: 'Planned' },
          { name: 'WP06: Port of Jebel Ali Fairway', coords: [55.061, 25.011], dist: 1110, eta: '12:30 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Transit',
        shortName: 'Best Shortest (Route D)',
        distance: '1,055 NM',
        distanceVal: 1055,
        eta: '2d 22h',
        etaUTC: '08:15 UTC',
        fuel: '192t',
        fuelCost: '$71,040',
        savings: 'Saved 25 NM',
        score: 65,
        safety: 60,
        safetyScore: 60,
        etaScore: 94,
        fuelScore: 70,
        weatherScore: 58,
        trafficScore: 54,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [64.0, 22.0],
        zoom: 5.5,
        weatherSummary: 'Moderate offshore chop',
        trafficSummary: 'Straight line Hormuz transit',
        rationale: 'Minimum nautical distance rhumb line from Mumbai to Hormuz entrance.',
        waypoints: [
          { name: 'WP01: Mumbai JNPT Departure', coords: [72.835, 18.944], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Direct Arabian Rhumb Line', coords: [65.000, 22.200], dist: 490, eta: '+31:50 UTC', status: 'Active' },
          { name: 'WP03: Gulf of Oman Entry', coords: [59.500, 24.200], dist: 805, eta: '+52:15 UTC', status: 'Planned' },
          { name: 'WP04: Strait of Hormuz', coords: [56.400, 26.150], dist: 985, eta: '+64:00 UTC', status: 'Planned' },
          { name: 'WP05: Port of Jebel Ali Fairway', coords: [55.061, 25.011], dist: 1055, eta: '08:15 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_DXB_BOM',
    originCode: 'AEJEA',
    destCode: 'INBOM',
    name: 'Dubai / Jebel Ali (AEJEA) ➔ Mumbai (INBOM)',
    shortName: 'Dubai ➔ Mumbai',
    originPort: 'Dubai Jebel Ali (AEJEA)',
    originCountry: 'UAE',
    originCoords: [55.061, 25.011],
    destPort: 'Mumbai (INBOM)',
    destCountry: 'India',
    destCoords: [72.835, 18.944],
    defaultCenter: [64.0, 22.0],
    defaultZoom: 5.5,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Eastbound Deepwater Fairway',
        shortName: 'Safe Route (Route C)',
        distance: '1,080 NM',
        distanceVal: 1080,
        eta: '3d 0h',
        etaUTC: '10:00 UTC',
        fuel: '185t',
        fuelCost: '$68,450',
        savings: 'Saved $5,200 vs Current',
        score: 95,
        safety: 96,
        safetyScore: 96,
        etaScore: 92,
        fuelScore: 94,
        weatherScore: 96,
        trafficScore: 92,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [64.0, 22.0],
        zoom: 5.5,
        weatherSummary: 'Calm following seas eastbound toward Konkan coast',
        trafficSummary: 'Standard TSS routing',
        rationale: 'Departs Jebel Ali, transits Hormuz outbound TSS, navigates deep northern Arabian Sea, clears oil platforms and enters Mumbai JNPT fairway safely.',
        waypoints: [
          { name: 'WP01: Port of Jebel Ali Departure', coords: [55.061, 25.011], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Strait of Hormuz Outbound Lane', coords: [56.400, 26.150], dist: 90, eta: '+05:50 UTC', status: 'Passed' },
          { name: 'WP03: Gulf of Oman Entry TSS', coords: [59.500, 24.200], dist: 270, eta: '+17:30 UTC', status: 'Passed' },
          { name: 'WP04: North Arabian Sea Deep Transit', coords: [64.500, 22.500], dist: 570, eta: '+37:00 UTC', status: 'Active' },
          { name: 'WP05: Mumbai High Offshore Separation', coords: [70.500, 19.800], dist: 940, eta: '+61:00 UTC', status: 'Planned' },
          { name: 'WP06: Mumbai JNPT Fairway Arrival', coords: [72.835, 18.944], dist: 1080, eta: '10:00 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Scheduled Baseline Eastbound',
        shortName: 'Current Route (Route A)',
        distance: '1,110 NM',
        distanceVal: 1110,
        eta: '3d 2h',
        etaUTC: '12:30 UTC',
        fuel: '196t',
        fuelCost: '$72,520',
        savings: 'Baseline Track',
        score: 69,
        safety: 63,
        safetyScore: 63,
        etaScore: 78,
        fuelScore: 72,
        weatherScore: 62,
        trafficScore: 65,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [64.0, 22.0],
        zoom: 5.5,
        weatherSummary: 'Coastal currents and vessel density',
        trafficSummary: 'Standard commercial track',
        rationale: 'Baseline route eastbound into Mumbai.',
        waypoints: [
          { name: 'WP01: Jebel Ali Departure', coords: [55.061, 25.011], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Hormuz Outbound', coords: [56.400, 26.150], dist: 90, eta: '+05:50 UTC', status: 'Passed' },
          { name: 'WP03: Gulf of Oman Outer', coords: [58.800, 24.500], dist: 250, eta: '+16:15 UTC', status: 'Passed' },
          { name: 'WP04: North Arabian Central', coords: [63.500, 23.200], dist: 540, eta: '+35:05 UTC', status: 'Active' },
          { name: 'WP05: Gujarat Offshore', coords: [69.200, 20.800], dist: 880, eta: '+57:10 UTC', status: 'Planned' },
          { name: 'WP06: Mumbai JNPT Fairway', coords: [72.835, 18.944], dist: 1110, eta: '12:30 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Eastbound',
        shortName: 'Best Shortest (Route D)',
        distance: '1,055 NM',
        distanceVal: 1055,
        eta: '2d 22h',
        etaUTC: '08:15 UTC',
        fuel: '192t',
        fuelCost: '$71,040',
        savings: 'Saved 25 NM',
        score: 65,
        safety: 60,
        safetyScore: 60,
        etaScore: 94,
        fuelScore: 70,
        weatherScore: 58,
        trafficScore: 54,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [64.0, 22.0],
        zoom: 5.5,
        weatherSummary: 'Moderate offshore chop',
        trafficSummary: 'Direct transit',
        rationale: 'Direct rhumb line from Hormuz to Mumbai.',
        waypoints: [
          { name: 'WP01: Jebel Ali Departure', coords: [55.061, 25.011], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Strait of Hormuz', coords: [56.400, 26.150], dist: 70, eta: '+04:30 UTC', status: 'Passed' },
          { name: 'WP03: Gulf of Oman Entry', coords: [59.500, 24.200], dist: 250, eta: '+16:15 UTC', status: 'Passed' },
          { name: 'WP04: Direct Arabian Rhumb Line', coords: [65.000, 22.200], dist: 565, eta: '+36:40 UTC', status: 'Active' },
          { name: 'WP05: Mumbai JNPT Fairway', coords: [72.835, 18.944], dist: 1055, eta: '08:15 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_BOM_CMB',
    originCode: 'INBOM',
    destCode: 'LKCMB',
    name: 'Mumbai (INBOM) ➔ Colombo (LKCMB)',
    shortName: 'Mumbai ➔ Colombo',
    originPort: 'Mumbai (INBOM)',
    originCountry: 'India',
    originCoords: [72.835, 18.944],
    destPort: 'Colombo (LKCMB)',
    destCountry: 'Sri Lanka',
    destCoords: [79.820, 6.945],
    defaultCenter: [76.0, 13.0],
    defaultZoom: 5.8,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Deepwater Malabar Coast Fairway',
        shortName: 'Safe Route (Route C)',
        distance: '915 NM',
        distanceVal: 915,
        eta: '2d 11h',
        etaUTC: '11:30 UTC',
        fuel: '160t',
        fuelCost: '$59,200',
        savings: 'Saved $4,100 vs Current',
        score: 96,
        safety: 97,
        safetyScore: 97,
        etaScore: 93,
        fuelScore: 95,
        weatherScore: 96,
        trafficScore: 93,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [76.0, 13.0],
        zoom: 5.8,
        weatherSummary: 'Smooth coastal swell with gentle northerly sea breeze',
        trafficSummary: 'Strict clearance of Konkan and Malabar inshore fishing zones',
        rationale: 'Deep oceanic passage descending Malabar coast 45 NM offshore, safely rounding Cape Comorin into Gulf of Mannar deep channel to Colombo Port.',
        waypoints: [
          { name: 'WP01: Mumbai JNPT Departure', coords: [72.835, 18.944], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Konkan Offshore Deepwater', coords: [72.500, 16.200], dist: 168, eta: '+10:55 UTC', status: 'Passed' },
          { name: 'WP03: Goa Offshore TSS', coords: [72.600, 15.000], dist: 242, eta: '+15:40 UTC', status: 'Passed' },
          { name: 'WP04: Mangalore Deep Offing', coords: [73.200, 12.800], dist: 382, eta: '+24:45 UTC', status: 'Active' },
          { name: 'WP05: Cochin Approach TSS', coords: [74.600, 9.900], dist: 575, eta: '+37:20 UTC', status: 'Planned' },
          { name: 'WP06: Cape Comorin West Passage', coords: [76.500, 7.800], dist: 735, eta: '+47:45 UTC', status: 'Planned' },
          { name: 'WP07: Gulf of Mannar Deep Transit', coords: [78.200, 7.200], dist: 840, eta: '+54:30 UTC', status: 'Planned' },
          { name: 'WP08: Port of Colombo Fairway Arrival', coords: [79.820, 6.945], dist: 915, eta: '11:30 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Scheduled Malabar Coastal Baseline',
        shortName: 'Current Route (Route A)',
        distance: '935 NM',
        distanceVal: 935,
        eta: '2d 13h',
        etaUTC: '13:45 UTC',
        fuel: '168t',
        fuelCost: '$62,160',
        savings: 'Baseline Track',
        score: 72,
        safety: 67,
        safetyScore: 67,
        etaScore: 80,
        fuelScore: 76,
        weatherScore: 68,
        trafficScore: 70,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [76.0, 13.0],
        zoom: 5.8,
        weatherSummary: 'Moderate inshore sea state',
        trafficSummary: 'Inshore fishing traffic near Cochin',
        rationale: 'Standard commercial coastal route along western India.',
        waypoints: [
          { name: 'WP01: Mumbai JNPT Departure', coords: [72.835, 18.944], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Goa Coastal Route', coords: [73.200, 15.200], dist: 235, eta: '+15:15 UTC', status: 'Passed' },
          { name: 'WP03: Mangalore Inshore Lane', coords: [74.200, 12.800], dist: 395, eta: '+25:40 UTC', status: 'Active' },
          { name: 'WP04: Cochin Coastal TSS', coords: [75.600, 9.800], dist: 595, eta: '+38:40 UTC', status: 'Planned' },
          { name: 'WP05: Cape Comorin Rounding', coords: [77.200, 7.600], dist: 760, eta: '+49:20 UTC', status: 'Planned' },
          { name: 'WP06: Colombo Port Fairway', coords: [79.820, 6.945], dist: 935, eta: '13:45 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Offshore Line',
        shortName: 'Best Shortest (Route D)',
        distance: '898 NM',
        distanceVal: 898,
        eta: '2d 9h',
        etaUTC: '09:20 UTC',
        fuel: '164t',
        fuelCost: '$60,680',
        savings: 'Saved 17 NM',
        score: 66,
        safety: 62,
        safetyScore: 62,
        etaScore: 94,
        fuelScore: 72,
        weatherScore: 60,
        trafficScore: 56,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [76.0, 13.0],
        zoom: 5.8,
        weatherSummary: 'Deeper oceanic swell',
        trafficSummary: 'Offshore open water',
        rationale: 'Direct oceanic rhumb line saving total distance.',
        waypoints: [
          { name: 'WP01: Mumbai JNPT Departure', coords: [72.835, 18.944], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Deep Konkan Rhumb Line', coords: [72.200, 15.500], dist: 220, eta: '+14:15 UTC', status: 'Passed' },
          { name: 'WP03: Lakshadweep Sea Deep', coords: [73.500, 11.500], dist: 480, eta: '+31:10 UTC', status: 'Active' },
          { name: 'WP04: Cape Comorin Outer Pass', coords: [76.800, 7.500], dist: 770, eta: '+50:00 UTC', status: 'Planned' },
          { name: 'WP05: Colombo Port Fairway', coords: [79.820, 6.945], dist: 898, eta: '09:20 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  },
  {
    id: 'CORRIDOR_CMB_BOM',
    originCode: 'LKCMB',
    destCode: 'INBOM',
    name: 'Colombo (LKCMB) ➔ Mumbai (INBOM)',
    shortName: 'Colombo ➔ Mumbai',
    originPort: 'Colombo (LKCMB)',
    originCountry: 'Sri Lanka',
    originCoords: [79.820, 6.945],
    destPort: 'Mumbai (INBOM)',
    destCountry: 'India',
    destCoords: [72.835, 18.944],
    defaultCenter: [76.0, 13.0],
    defaultZoom: 5.8,
    routes: [
      {
        id: 'ROUTE_C',
        role: 'SAFE',
        roleLabel: '★ SAFE ROUTE (AI CHAMPION)',
        name: 'Route C — Northbound Malabar Deepwater Fairway',
        shortName: 'Safe Route (Route C)',
        distance: '915 NM',
        distanceVal: 915,
        eta: '2d 11h',
        etaUTC: '11:30 UTC',
        fuel: '160t',
        fuelCost: '$59,200',
        savings: 'Saved $4,100 vs Current',
        score: 96,
        safety: 97,
        safetyScore: 97,
        etaScore: 93,
        fuelScore: 95,
        weatherScore: 96,
        trafficScore: 93,
        riskLevel: 'LOW',
        weatherRisk: 'LOW',
        recommended: true,
        color: '#06D6A0',
        borderClass: 'border-emerald-500/60',
        bgClass: 'bg-emerald-950/80',
        tagClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        center: [76.0, 13.0],
        zoom: 5.8,
        weatherSummary: 'Smooth following swells northbound along Malabar coast',
        trafficSummary: 'Compliant deep sea TSS corridors',
        rationale: 'Departs Colombo Port, crosses Gulf of Mannar, rounds Cape Comorin into deep offshore Malabar lane and ascends to Mumbai JNPT.',
        waypoints: [
          { name: 'WP01: Port of Colombo Departure', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Gulf of Mannar Deep Transit', coords: [78.200, 7.200], dist: 75, eta: '+04:50 UTC', status: 'Passed' },
          { name: 'WP03: Cape Comorin West Passage', coords: [76.500, 7.800], dist: 180, eta: '+11:40 UTC', status: 'Passed' },
          { name: 'WP04: Cochin Approach TSS', coords: [74.600, 9.900], dist: 340, eta: '+22:05 UTC', status: 'Active' },
          { name: 'WP05: Mangalore Deep Offing', coords: [73.200, 12.800], dist: 533, eta: '+34:35 UTC', status: 'Planned' },
          { name: 'WP06: Goa Offshore TSS', coords: [72.600, 15.000], dist: 673, eta: '+43:40 UTC', status: 'Planned' },
          { name: 'WP07: Konkan Offshore Deepwater', coords: [72.500, 16.200], dist: 747, eta: '+48:30 UTC', status: 'Planned' },
          { name: 'WP08: Mumbai JNPT Fairway Arrival', coords: [72.835, 18.944], dist: 915, eta: '11:30 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_A',
        role: 'CURRENT',
        roleLabel: '⚓ CURRENT ROUTE (BASELINE CORRIDOR)',
        name: 'Route A — Scheduled Northbound Baseline',
        shortName: 'Current Route (Route A)',
        distance: '935 NM',
        distanceVal: 935,
        eta: '2d 13h',
        etaUTC: '13:45 UTC',
        fuel: '168t',
        fuelCost: '$62,160',
        savings: 'Baseline Track',
        score: 72,
        safety: 67,
        safetyScore: 67,
        etaScore: 80,
        fuelScore: 76,
        weatherScore: 68,
        trafficScore: 70,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#F59E0B',
        borderClass: 'border-amber-500/60',
        bgClass: 'bg-amber-950/80',
        tagClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        center: [76.0, 13.0],
        zoom: 5.8,
        weatherSummary: 'Coastal currents and vessel density',
        trafficSummary: 'Standard commercial track',
        rationale: 'Baseline northbound coastal route.',
        waypoints: [
          { name: 'WP01: Colombo Departure', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Cape Comorin Rounding', coords: [77.200, 7.600], dist: 175, eta: '+11:20 UTC', status: 'Passed' },
          { name: 'WP03: Cochin Coastal TSS', coords: [75.600, 9.800], dist: 340, eta: '+22:05 UTC', status: 'Active' },
          { name: 'WP04: Mangalore Inshore Lane', coords: [74.200, 12.800], dist: 540, eta: '+35:05 UTC', status: 'Planned' },
          { name: 'WP05: Goa Coastal Route', coords: [73.200, 15.200], dist: 700, eta: '+45:25 UTC', status: 'Planned' },
          { name: 'WP06: Mumbai JNPT Fairway', coords: [72.835, 18.944], dist: 935, eta: '13:45 UTC', status: 'Destination Terminal' }
        ]
      },
      {
        id: 'ROUTE_D',
        role: 'SHORTEST',
        roleLabel: '⚡ BEST SHORTEST (MIN DISTANCE)',
        name: 'Route D — Direct Rhumb Northbound',
        shortName: 'Best Shortest (Route D)',
        distance: '898 NM',
        distanceVal: 898,
        eta: '2d 9h',
        etaUTC: '09:20 UTC',
        fuel: '164t',
        fuelCost: '$60,680',
        savings: 'Saved 17 NM',
        score: 66,
        safety: 62,
        safetyScore: 62,
        etaScore: 94,
        fuelScore: 72,
        weatherScore: 60,
        trafficScore: 56,
        riskLevel: 'MEDIUM',
        weatherRisk: 'MEDIUM',
        recommended: false,
        color: '#00F0FF',
        borderClass: 'border-cyan-500/60',
        bgClass: 'bg-cyan-950/80',
        tagClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        center: [76.0, 13.0],
        zoom: 5.8,
        weatherSummary: 'Moderate offshore swell',
        trafficSummary: 'Direct transit',
        rationale: 'Direct oceanic rhumb line.',
        waypoints: [
          { name: 'WP01: Colombo Departure', coords: [79.820, 6.945], dist: 0, eta: '00:00 UTC', status: 'Source Fairway' },
          { name: 'WP02: Cape Comorin Outer Pass', coords: [76.800, 7.500], dist: 128, eta: '+08:15 UTC', status: 'Passed' },
          { name: 'WP03: Lakshadweep Sea Deep', coords: [73.500, 11.500], dist: 418, eta: '+27:10 UTC', status: 'Active' },
          { name: 'WP04: Deep Konkan Rhumb Line', coords: [72.200, 15.500], dist: 678, eta: '+44:00 UTC', status: 'Planned' },
          { name: 'WP05: Mumbai JNPT Fairway', coords: [72.835, 18.944], dist: 898, eta: '09:20 UTC', status: 'Destination Terminal' }
        ]
      }
    ]
  }
];

const BOTTOM_TABS = [
  { id: 'SOLUTION',   label: '★ Clear Solution Analysis' },
  { id: 'COMPARISON', label: 'Route Comparison Table' },
  { id: 'FUEL_CHART', label: 'Fuel & Distance ECharts' },
  { id: 'RADAR',      label: 'Multi-Objective Radar' },
];

const parseTransitHours = route => {
  if (Number.isFinite(route?.transitHours)) return route.transitHours;
  const text = String(route?.eta || '0h');
  const days = Number(text.match(/(\d+(?:\.\d+)?)d/)?.[1] || 0);
  const hours = Number(text.match(/(\d+(?:\.\d+)?)h/)?.[1] || 0);
  return days * 24 + hours;
};

const parseFuelTonnes = route => Number(String(route?.fuel || '0').replace(/[^\d.]/g, '')) || 0;

const routeRiskValue = route => {
  if (Number.isFinite(route?.routeRisk)) return route.routeRisk;
  if (route?.riskLevel === 'LOW') return 22;
  if (route?.riskLevel === 'MEDIUM') return 48;
  return 78;
};

const routeDisplayLetter = route => {
  if (route?.role === 'SHORTEST') return 'B';
  return String(route?.id || '').replace('ROUTE_', '') || '—';
};

const routeDisplayName = route => `Route ${routeDisplayLetter(route)}`;

const projectedUtcEta = hours => {
  const timestamp = new Date(Date.now() + Math.max(0, Number(hours || 0)) * 60 * 60 * 1000);
  return `${timestamp.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    hour12: false, timeZone: 'UTC',
  })} UTC`;
};

const buildRouteGraphEdges = (corridor, origin, destination) => {
  if (!corridor?.routes?.length) return [];

  return corridor.routes.flatMap(route => {
    const waypoints = route.waypoints || [];
    if (waypoints.length < 2) return [];

    const segmentDistances = waypoints.slice(1).map((waypoint, index) => {
      const previous = waypoints[index];
      return Math.max(
        haversineDistanceKm(previous.coords[1], previous.coords[0], waypoint.coords[1], waypoint.coords[0]),
        0.001,
      );
    });
    const geometryDistanceKm = segmentDistances.reduce((sum, distance) => sum + distance, 0);
    const routeDistanceKm = Math.max(Number(route.distanceVal || 0) * 1.852, geometryDistanceKm, 0.001);
    const transitHours = Math.max(parseTransitHours(route), 0.01);
    const operationalCost = Math.max(parseFuelTonnes(route) * 650, routeDistanceKm * 25);
    const riskScore = routeRiskValue(route);

    return segmentDistances.map((geometrySegmentKm, index) => {
      const start = waypoints[index];
      const end = waypoints[index + 1];
      const proportion = geometrySegmentKm / geometryDistanceKm;
      const source = index === 0 ? origin : `${route.id}:WP${index + 1}`;
      const target = index === waypoints.length - 2 ? destination : `${route.id}:WP${index + 2}`;
      return {
        source,
        destination: target,
        distance_km: Math.max(routeDistanceKm * proportion, 0.001),
        transit_hours: Math.max(transitHours * proportion, 0.001),
        risk_score: riskScore,
        operational_cost_usd: Math.max(operationalCost * proportion, 0),
        source_latitude: start.coords[1],
        source_longitude: start.coords[0],
        destination_latitude: end.coords[1],
        destination_longitude: end.coords[0],
        bidirectional: true,
      };
    });
  });
};

const toRouteVesselId = (vesselId) => String(vesselId || '').replace('VESSEL-', 'V');

const getVesselPortCode = (portNameOrCode) => {
  const value = String(portNameOrCode || '').toLowerCase();
  return ROUTE_PORTS.find(port => (
    value === port.id.toLowerCase() ||
    value.includes(port.city.toLowerCase()) ||
    value.includes(port.id.toLowerCase()) ||
    (port.id === 'AEJEA' && value.includes('jebel ali'))
  ))?.id || null;
};

const getVesselCorridorId = (vessel) => {
  const originCode = getVesselPortCode(vessel?.origin);
  const destinationCode = getVesselPortCode(vessel?.destination);
  return VOYAGE_CORRIDORS.find(corridor => (
    corridor.originCode === originCode && corridor.destCode === destinationCode
  ))?.id || null;
};

const normalizeNavigationStatus = (status) => {
  const normalized = String(status || '').toUpperCase();
  if (normalized.includes('UNDERWAY')) return 'UNDERWAY';
  if (normalized.includes('APPROACH')) return 'APPROACHING';
  if (normalized.includes('ANCHOR')) return 'ANCHORED';
  if (normalized.includes('BERTH') || normalized.includes('MOORED')) return 'BERTHED';
  return 'UNDERWAY';
};

const ROUTE_WEATHER_HAZARD = Object.freeze({
  center: [88, 8.5],
  radiusNm: 140,
  clearanceNm: 285,
});

const weatherSafeRoute = (route) => {
  const originalWaypoints = route?.waypoints || [];
  const originalCoordinates = originalWaypoints.map(waypoint => waypoint.coords);
  if (route?.role !== 'SAFE' || originalCoordinates.length < 2) return route;

  const originalClearanceNm = routeDistanceFromPointNm(originalCoordinates, ROUTE_WEATHER_HAZARD.center);
  const coordinates = originalClearanceNm >= ROUTE_WEATHER_HAZARD.clearanceNm
    ? originalCoordinates
    : buildHazardAvoidanceRoute(
      originalCoordinates[0],
      originalCoordinates.at(-1),
      ROUTE_WEATHER_HAZARD.center,
      ROUTE_WEATHER_HAZARD.clearanceNm,
    );
  const distanceVal = computeCorridorDistanceNm(coordinates);
  const lastIndex = coordinates.length - 1;
  const waypoints = coordinates.map((coords, index) => {
    if (index === 0) return { ...originalWaypoints[0], coords };
    if (index === lastIndex) return { ...originalWaypoints.at(-1), coords };
    return {
      name: `Weather clearance waypoint ${String(index).padStart(2, '0')}`,
      coords,
      status: 'Weather Avoidance',
      eta: 'Planned',
    };
  });

  return {
    ...route,
    waypoints,
    distanceVal,
    distance: `${Math.round(distanceVal).toLocaleString()} NM`,
    weatherClearanceNm: routeDistanceFromPointNm(coordinates, ROUTE_WEATHER_HAZARD.center),
    weatherRisk: 'LOW',
    riskLevel: 'LOW',
  };
};

export default function RouteOptimization() {
  const {
    vessels,
    selectedVessel,
    selectVesselRoute,
    setVesselVoyage,
    setSelectedVesselId: setSharedSelectedVesselId,
  } = useMaritime();
  const { currentRole } = useAuth();

  // Selected Origin and Destination Ports
  const [selectedOriginCode, setSelectedOriginCode] = useState('LKCMB');
  const [selectedDestCode, setSelectedDestCode]     = useState('SGSIN');
  const [selectedCorridorId, setSelectedCorridorId] = useState('CORRIDOR_CMB_SGP');
  const [selectedRouteId, setSelectedRouteId]       = useState('ROUTE_C');
  const [selectedVesselId, setSelectedVesselId]     = useState(() => toRouteVesselId(selectedVessel?.id || 'VESSEL-003'));
  const [secondsAgo, setSecondsAgo]                 = useState(3);
  const [activeBottomTab, setActiveBottomTab]       = useState('COMPARISON');
  const [appliedRoute, setAppliedRoute]             = useState('ROUTE_C');
  const [apiRoutes, setApiRoutes]                   = useState(null);
  const [routeApiState, setRouteApiState]           = useState({ loading: true, error: null });

  // Layer Visibility Toggles
  const [showSafeRoute, setShowSafeRoute]           = useState(true);
  const [showCurrentRoute, setShowCurrentRoute]     = useState(true);
  const [showShortestRoute, setShowShortestRoute]   = useState(false);
  const [showWeatherRisk, setShowWeatherRisk]       = useState(true);
  const [mapOptionsOpen, setMapOptionsOpen]         = useState(false);
  const [alternativesOpen, setAlternativesOpen]     = useState(false);

  // Route simulation state is intentionally separate from live AIS state.
  const [simulationActive, setSimulationActive]     = useState(false);
  const [isTrackingPlaying, setIsTrackingPlaying]   = useState(false);
  const [trackingProgress, setTrackingProgress]     = useState(0.0);
  const [simSpeed, setSimSpeed]                     = useState(2); // Playback multiplier
  const [simulatedSpeedKnots, setSimulatedSpeedKnots] = useState(15.4);
  const [departureOffsetHours, setDepartureOffsetHours] = useState(0);
  const [optimizationPriority, setOptimizationPriority] = useState('SAFETY');
  const [simulationApproved, setSimulationApproved] = useState(false);
  const [followVessel, setFollowVessel]             = useState(false);
  const [solutionBannerOpen, setSolutionBannerOpen] = useState(true);

  // Map camera state
  const [customCenter, setCustomCenter]   = useState([81.8, 6.4]);
  const [customZoom, setCustomZoom]       = useState(7.5);
  const [customPitch, setCustomPitch]     = useState(45);
  const [customBearing, setCustomBearing] = useState(15);
  const [cameraTrigger, setCameraTrigger] = useState(0);

  useEffect(() => {
    const ticker = setInterval(() => setSecondsAgo(p => p >= 12 ? 1 : p + 1), 1000);
    return () => clearInterval(ticker);
  }, []);

  // Resolve the existing voyage corridor before requesting optimization so its
  // real route geometry can be supplied to the backend A* engine.
  const activeCorridor = useMemo(() => {
    return VOYAGE_CORRIDORS.find(c => c.id === selectedCorridorId) ||
           VOYAGE_CORRIDORS.find(c => c.originCode === selectedOriginCode && c.destCode === selectedDestCode) ||
           VOYAGE_CORRIDORS[0];
  }, [selectedCorridorId, selectedOriginCode, selectedDestCode]);

  // A vessel's shared voyage is the source of truth when entering this page or
  // switching ships. Route controls below write back through setVesselVoyage.
  useEffect(() => {
    const sharedVessel = vessels.find(vessel => toRouteVesselId(vessel.id) === toRouteVesselId(selectedVesselId));
    const corridorId = getVesselCorridorId(sharedVessel);
    if (!corridorId || corridorId === selectedCorridorId) return;
    const corridor = VOYAGE_CORRIDORS.find(item => item.id === corridorId);
    if (!corridor) return;
    setSelectedCorridorId(corridor.id);
    setSelectedOriginCode(corridor.originCode);
    setSelectedDestCode(corridor.destCode);
    setSelectedRouteId(corridor.routes[0].id);
    setTrackingProgress(0);
    setSimulationActive(false);
  }, [selectedCorridorId, selectedVesselId, vessels]);

  useEffect(() => {
    const controller = new AbortController();
    const origin = modelPortId(selectedOriginCode);
    const destination = modelPortId(selectedDestCode);
    setRouteApiState({ loading: true, error: null });
    logisticsApi.optimizeRoutes({
      origin,
      destination,
      objective: 'all',
      vessel_id: modelVesselId(selectedVesselId),
      edges: buildRouteGraphEdges(activeCorridor, origin, destination),
    }, controller.signal)
      .then(data => { setApiRoutes(data.routes); setRouteApiState({ loading: false, error: null }); })
      .catch(error => {
        if (error.name !== 'AbortError') setRouteApiState({ loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [activeCorridor, selectedOriginCode, selectedDestCode, selectedVesselId]);

  const ROUTE_CONFIGS = useMemo(() => activeCorridor.routes.map(route => {
    const normalizedRoute = weatherSafeRoute(route);
    const objective = route.role === 'SAFE' ? 'safest' : route.role === 'SHORTEST' ? 'shortest' : route.role === 'BEST' ? 'best' : null;
    const live = objective ? apiRoutes?.[objective] : null;
    if (!live) return { ...normalizedRoute, dataProvenance: route.role === 'CURRENT' ? 'CURRENT VOYAGE' : 'EXISTING ROUTE DATA' };
    const backendDistanceNm = Number(live.distance_km || 0) * 0.539957;
    const distanceNm = route.role === 'SAFE'
      ? Number(normalizedRoute.distanceVal || backendDistanceNm)
      : backendDistanceNm;
    return {
      ...normalizedRoute,
      distance: `${distanceNm.toFixed(0)} NM`,
      distanceVal: distanceNm,
      eta: `${live.predicted_transit_hours.toFixed(1)}h`,
      score: live.objective_score,
      objectiveScore: live.objective_score,
      transitHours: live.predicted_transit_hours,
      routeRisk: live.route_risk,
      operationalCost: live.operational_cost_usd,
      algorithm: live.algorithm,
      riskLevel: live.route_risk < 35 ? 'LOW' : live.route_risk < 65 ? 'MEDIUM' : 'HIGH',
      rationale: live.explanation,
      dataProvenance: 'BACKEND A*',
      // Always render the application's detailed existing maritime geometry.
      // The backend path is calculated from these same waypoints, but its
      // internal graph node identifiers are not user-facing map labels.
      waypoints: normalizedRoute.waypoints,
    };
  }), [activeCorridor.routes, apiRoutes]);

  const activeRouteConfig = useMemo(() => {
    return ROUTE_CONFIGS.find(r => r.id === selectedRouteId) || ROUTE_CONFIGS[0];
  }, [ROUTE_CONFIGS, selectedRouteId]);

  const selectedRoute = activeRouteConfig;
  const currentRouteConfig = useMemo(
    () => ROUTE_CONFIGS.find(route => route.role === 'CURRENT') || ROUTE_CONFIGS.find(route => route.id === 'ROUTE_A') || ROUTE_CONFIGS[0],
    [ROUTE_CONFIGS],
  );
  const recommendedRouteConfig = useMemo(
    () => ROUTE_CONFIGS.find(route => route.recommended || route.role === 'SAFE') || ROUTE_CONFIGS[0],
    [ROUTE_CONFIGS],
  );

  const liveAisVessel = useMemo(() => {
    const normalizedSelectedId = toRouteVesselId(selectedVesselId);
    return vessels.find(vessel => toRouteVesselId(vessel.id) === normalizedSelectedId)
      || selectedVessel
      || vessels[0]
      || null;
  }, [selectedVessel, selectedVesselId, vessels]);

  // High-Precision Geodetic Vessel Position along Sea Waypoints
  const trackedVesselState = useMemo(() => {
    const wps = activeRouteConfig.waypoints;
    if (!wps || wps.length < 2) {
      return {
        lon: activeCorridor.originCoords[0],
        lat: activeCorridor.originCoords[1],
        heading: 165,
        nextWp: 'Destination Terminal',
        nextWpEta: '+01:30 UTC',
        traveledDistance: 0,
        totalDistance: activeRouteConfig.distanceVal || 798,
        distRem: activeRouteConfig.distanceVal || 798,
        speed: simulatedSpeedKnots,
        segIdx: 1
      };
    }

    // At progress 0: Exactly at Source (WP01 Departure)
    if (trackingProgress <= 0.0001) {
      const p1 = wps[0].coords;
      const p2 = wps[1].coords;
      const heading = calculateBearingDeg(p1[1], p1[0], p2[1], p2[0]);
      return {
        lon: p1[0],
        lat: p1[1],
        heading,
        nextWp: wps[1]?.name || 'Destination Fairway',
        nextWpEta: wps[1]?.eta || '+01:30 UTC',
        traveledDistance: 0,
        totalDistance: activeRouteConfig.distanceVal || 1000,
        distRem: activeRouteConfig.distanceVal || 1000,
        speed: simulatedSpeedKnots,
        segIdx: 1
      };
    }

    // At progress 1.0: Exactly at Destination (WP_Last Arrival)
    if (trackingProgress >= 0.9999) {
      const lastWp = wps[wps.length - 1];
      const prevWp = wps[wps.length - 2];
      const heading = calculateBearingDeg(prevWp.coords[1], prevWp.coords[0], lastWp.coords[1], lastWp.coords[0]);
      return {
        lon: lastWp.coords[0],
        lat: lastWp.coords[1],
        heading,
        nextWp: 'Arrived at Terminal',
        nextWpEta: 'Completed',
        traveledDistance: activeRouteConfig.distanceVal || 1000,
        totalDistance: activeRouteConfig.distanceVal || 1000,
        distRem: 0,
        speed: 0.0,
        segIdx: wps.length
      };
    }

    // Compute cumulative distances for all segments
    const segDistances = [];
    let cumulativeDistKm = 0;
    for (let i = 0; i < wps.length - 1; i++) {
      const p1 = wps[i].coords;
      const p2 = wps[i + 1].coords;
      const dist = haversineDistanceKm(p1[1], p1[0], p2[1], p2[0]);
      segDistances.push(dist);
      cumulativeDistKm += dist;
    }

    const targetKm = trackingProgress * cumulativeDistKm;
    let accumulated = 0;
    let segIdx = 0;
    let segFraction = 0;

    for (let i = 0; i < segDistances.length; i++) {
      const nextAccum = accumulated + segDistances[i];
      if (nextAccum >= targetKm || i === segDistances.length - 1) {
        segIdx = i;
        const segLen = segDistances[i] > 0.001 ? segDistances[i] : 0.001;
        segFraction = Math.max(0, Math.min(1, (targetKm - accumulated) / segLen));
        break;
      }
      accumulated = nextAccum;
    }

    const p1 = wps[segIdx].coords;
    const p2 = wps[segIdx + 1].coords;

    const curLon = parseFloat((p1[0] + (p2[0] - p1[0]) * segFraction).toFixed(5));
    const curLat = parseFloat((p1[1] + (p2[1] - p1[1]) * segFraction).toFixed(5));

    // Calculate true maritime heading along current nautical leg
    const heading = calculateBearingDeg(p1[1], p1[0], p2[1], p2[0]);

    const totalDistance = activeRouteConfig.distanceVal || Math.round(cumulativeDistKm * 0.539957);
    const traveledDistance = Math.round(totalDistance * trackingProgress);
    const distRem = Math.max(0, totalDistance - traveledDistance);

    return {
      lon: curLon,
      lat: curLat,
      heading,
      nextWp: wps[segIdx + 1]?.name || 'Destination Terminal',
      nextWpEta: wps[segIdx + 1]?.eta || 'On Schedule',
      traveledDistance,
      totalDistance,
      distRem,
      speed: simulatedSpeedKnots,
      segIdx: segIdx + 1
    };
  }, [activeRouteConfig, trackingProgress, activeCorridor, simulatedSpeedKnots]);

  // Route-capable vessels come directly from the shared live AIS state. Their
  // identity, voyage, position and heading stay together as one record.
  const contextualFleet = useMemo(() => {
    const liveFleet = vessels
      .filter(vessel => getVesselCorridorId(vessel))
      .map((vessel, index) => ({
        id: toRouteVesselId(vessel.id),
        name: vessel.name || 'Unknown vessel',
        flag: '🚢',
        type: vessel.type || 'Cargo Vessel',
        imo: vessel.imo || 'N/A',
        mmsi: vessel.mmsi || 'N/A',
        callSign: vessel.callSign || vessel.callsign || 'N/A',
        lat: Number(vessel.lat ?? vessel.latitude),
        lon: Number(vessel.lon ?? vessel.longitude),
        speed: Number(vessel.speed ?? vessel.sog ?? 0),
        course: Number(vessel.course ?? vessel.cog ?? 0),
        heading: Number(vessel.heading ?? vessel.course ?? vessel.cog ?? 0),
        origin: vessel.origin || 'Unknown',
        destination: vessel.destination || 'Unknown',
        status: normalizeNavigationStatus(vessel.navStatus || vessel.status),
        eta: vessel.etaPredicted || vessel.eta || '--',
        riskLevel: vessel.riskStatus || 'LOW',
        riskScore: Number(vessel.riskScore ?? 0),
        color: vessel.color || '#00F0FF',
        length: vessel.length,
        beam: vessel.width ?? vessel.beam,
        draught: vessel.draught,
        gt: vessel.grossTonnage ?? vessel.gt,
        remainingDistanceNm: Number(vessel.remainingDistanceNm ?? 0),
        progressRatio: Number(vessel.progressRatio ?? 0),
        aisAge: (secondsAgo + index) % 12,
      }))
      .sort((a, b) => Number(getVesselCorridorId(b) === activeCorridor.id) - Number(getVesselCorridorId(a) === activeCorridor.id));

    const fallbackFleet = [
      {
        id: 'V001',
        name: liveAisVessel?.name || (activeCorridor.originCode === 'LKCMB' ? 'MV PACIFIC VOYAGER' : 'MSC LONDON'),
        flag: '🇬🇧',
        type: 'Container Ship',
        imo: '9781234',
        mmsi: '235092000',
        callSign: 'GBML3',
        lat: Number(liveAisVessel?.lat ?? liveAisVessel?.latitude ?? activeCorridor.originCoords[1]),
        lon: Number(liveAisVessel?.lon ?? liveAisVessel?.longitude ?? activeCorridor.originCoords[0]),
        speed: Number(liveAisVessel?.speed ?? liveAisVessel?.sog ?? 14.2),
        course: Number(liveAisVessel?.course ?? liveAisVessel?.cog ?? 0),
        heading: Number(liveAisVessel?.heading ?? liveAisVessel?.course ?? 0),
        origin: activeCorridor.originPort.split('(')[0].trim(),
        destination: activeCorridor.destPort.split('(')[0].trim(),
        status: liveAisVessel?.navStatus || liveAisVessel?.status || 'UNDERWAY',
        eta: activeRouteConfig.etaUTC,
        riskLevel: liveAisVessel?.riskStatus || activeRouteConfig.riskLevel || 'LOW',
        color: activeRouteConfig.color,
        length: 399,
        beam: 54,
        draught: 14.5,
        gt: 198000,
        aisAge: secondsAgo
      },
      {
        id: 'V002',
        name: 'MAERSK HORIZON',
        flag: '🇩🇰',
        type: 'Container Ship',
        imo: '9303575',
        mmsi: '311028500',
        callSign: 'V7JN9',
        lat: 5.820,
        lon: 80.600,
        speed: 14.8,
        course: 115,
        heading: 115,
        origin: 'Colombo',
        destination: 'Singapore',
        status: 'UNDERWAY',
        eta: '16:30 UTC',
        riskLevel: 'LOW',
        color: '#06D6A0',
        length: 366,
        beam: 48,
        draught: 13.8,
        gt: 154000,
        aisAge: (secondsAgo + 2) % 12
      },
      {
        id: 'V003',
        name: 'CMA CGM VASCO',
        flag: '🇫🇷',
        type: 'Ultra Large Container',
        imo: '9454436',
        mmsi: '228032900',
        callSign: 'FNBV',
        lat: 6.950,
        lon: 79.800,
        speed: 15.1,
        course: 285,
        heading: 285,
        origin: 'Colombo',
        destination: 'Dubai',
        status: 'UNDERWAY',
        eta: '11:20 UTC',
        riskLevel: 'MEDIUM',
        color: '#F59E0B',
        length: 396,
        beam: 53,
        draught: 15.0,
        gt: 186000,
        aisAge: (secondsAgo + 4) % 12
      },
      {
        id: 'V004',
        name: 'EVER GIVEN',
        flag: '🇵🇦',
        type: 'Container Ship',
        imo: '9811000',
        mmsi: '353136000',
        callSign: 'H3RC',
        lat: 18.900,
        lon: 72.800,
        speed: 13.9,
        course: 310,
        heading: 310,
        origin: 'Mumbai',
        destination: 'Dubai',
        status: 'UNDERWAY',
        eta: '18:45 UTC',
        riskLevel: 'LOW',
        color: '#00F0FF',
        length: 400,
        beam: 59,
        draught: 15.7,
        gt: 220940,
        aisAge: (secondsAgo + 1) % 12
      },
      {
        id: 'V005',
        name: 'ONE APUS',
        flag: '🇯🇵',
        type: 'Container Ship',
        imo: '9806079',
        mmsi: '353166000',
        callSign: 'H9JS',
        lat: 1.300,
        lon: 103.800,
        speed: 16.2,
        course: 275,
        heading: 275,
        origin: 'Singapore',
        destination: 'Chennai',
        status: 'UNDERWAY',
        eta: '20:00 UTC',
        riskLevel: 'LOW',
        color: '#38BDF8',
        length: 364,
        beam: 51,
        draught: 14.2,
        gt: 145000,
        aisAge: (secondsAgo + 3) % 12
      }
    ];

    return liveFleet.length ? liveFleet : fallbackFleet;
  }, [activeCorridor, activeRouteConfig, liveAisVessel, secondsAgo, vessels]);

  // Active vessel object
  const activeVesselObj = useMemo(() => {
    return contextualFleet.find(v => v.id === selectedVesselId) || contextualFleet[0];
  }, [contextualFleet, selectedVesselId]);
  const currentSpeedKnots = Number(activeVesselObj?.speed || 0);

  useEffect(() => {
    if (!simulationActive && currentSpeedKnots > 0) {
      setSimulatedSpeedKnots(Math.min(22, Math.max(8, currentSpeedKnots)));
    }
  }, [activeVesselObj?.id, currentSpeedKnots, simulationActive]);

  // Multi-route overlay synchronizer for RealMaritimeMap
  const activeRoutesOverlay = useMemo(() => {
    const currentWaypoints = currentRouteConfig?.waypoints || [];
    const hazardIndexes = currentWaypoints
      .map((waypoint, index) => (/hazard|storm|gale|risk/i.test(`${waypoint.status || ''} ${waypoint.name || ''}`) ? index : -1))
      .filter(index => index >= 0);
    const firstHazard = hazardIndexes.length ? Math.max(0, hazardIndexes[0] - 1) : Math.max(0, Math.floor(currentWaypoints.length * 0.35));
    const lastHazard = hazardIndexes.length
      ? Math.min(currentWaypoints.length - 1, hazardIndexes[hazardIndexes.length - 1] + 1)
      : Math.min(currentWaypoints.length - 1, firstHazard + 3);

    return {
      originPort: activeCorridor.originPort,
      destPort: activeCorridor.destPort,
      riskSegments: showWeatherRisk && currentWaypoints.length > 1 ? [{
        id: 'CURRENT_ROUTE_WEATHER_RISK',
        name: currentRouteConfig.weatherSummary || 'Current route weather and navigation risk',
        coordinates: currentWaypoints.slice(firstHazard, lastHazard + 1).map(waypoint => waypoint.coords),
      }] : [],
      routes: (ROUTE_CONFIGS || []).filter(r => {
        if (r.id === 'ROUTE_C') return showSafeRoute;
        if (r.id === 'ROUTE_A') return showCurrentRoute;
        if (r.id === 'ROUTE_D') return showShortestRoute;
        return true;
      }).map(r => ({
        id: r.id,
        name: r.role === 'SHORTEST' ? 'Route B — Shortest' : r.name,
        role: r.role,
        coordinates: (r.waypoints || []).map(w => w.coords),
        distance: r.distance,
        eta: r.eta,
        weatherRisk: r.riskLevel || r.weatherRisk
      }))
    };
  }, [ROUTE_CONFIGS, showSafeRoute, showCurrentRoute, showShortestRoute, showWeatherRisk, activeCorridor, currentRouteConfig]);

  const simulationMetrics = useMemo(() => {
    const referenceSpeedKnots = 15.4;
    const effectiveCurrentSpeed = Math.max(currentSpeedKnots, 1);
    const vesselLength = Number(activeVesselObj?.length || 350);
    const vesselFuelScale = Math.min(1.35, Math.max(0.65, vesselLength / 350));
    const currentHours = parseTransitHours(currentRouteConfig) * referenceSpeedKnots / effectiveCurrentSpeed;
    const selectedHours = parseTransitHours(selectedRoute);
    const speedFactor = simulatedSpeedKnots > 0 ? referenceSpeedKnots / simulatedSpeedKnots : 1;
    const projectedTransitHours = Math.max(1, selectedHours * speedFactor);
    const currentFuelTonnes = parseFuelTonnes(currentRouteConfig)
      * vesselFuelScale
      * Math.pow(effectiveCurrentSpeed / referenceSpeedKnots, 2);
    const selectedFuelTonnes = parseFuelTonnes(selectedRoute);
    // Fuel varies with the square of the speed ratio; route risk remains the
    // backend/existing-route value and is never improved by an arbitrary UI factor.
    const projectedFuelTonnes = selectedFuelTonnes
      * vesselFuelScale
      * Math.pow(simulatedSpeedKnots / referenceSpeedKnots, 2);
    const projectedRisk = routeRiskValue(selectedRoute);
    const riskLabel = projectedRisk < 35 ? 'LOW' : projectedRisk < 65 ? 'MEDIUM' : 'HIGH';

    return {
      currentDistanceNm: Number(currentRouteConfig?.distanceVal || 0),
      simulatedDistanceNm: Number(selectedRoute?.distanceVal || 0),
      distanceSavedNm: Number(currentRouteConfig?.distanceVal || 0) - Number(selectedRoute?.distanceVal || 0),
      currentTransitHours: currentHours,
      projectedTransitHours,
      projectedArrivalHours: projectedTransitHours + departureOffsetHours,
      currentFuelTonnes,
      projectedFuelTonnes,
      currentRisk: activeVesselObj?.riskLevel || currentRouteConfig?.riskLevel || 'HIGH',
      projectedRisk,
      riskLabel,
    };
  }, [activeVesselObj?.length, activeVesselObj?.riskLevel, currentRouteConfig, currentSpeedKnots, departureOffsetHours, selectedRoute, simulatedSpeedKnots]);

  const routeSimulation = useMemo(() => ({
    active: simulationActive,
    routeId: selectedRoute.id,
    routeName: selectedRoute.role === 'SHORTEST' ? 'Route B — Shortest' : selectedRoute.shortName,
    routeCoordinates: (selectedRoute.waypoints || []).map(waypoint => waypoint.coords),
    position: [trackedVesselState.lon, trackedVesselState.lat],
    heading: trackedVesselState.heading,
    speedKnots: trackedVesselState.speed,
    progress: trackingProgress,
  }), [selectedRoute, simulationActive, trackedVesselState, trackingProgress]);

  // Advance ship position smoothly from Source to Destination if playing
  useEffect(() => {
    if (!simulationActive || !isTrackingPlaying) return undefined;
    // 100ms interval for fluid, continuous sailing
    const interval = setInterval(() => {
      setTrackingProgress(prev => {
        // Base step = 0.0015 per 100ms (~1.5% per second at 1x speed -> 66s full voyage)
        const step = 0.0015 * simSpeed * (simulatedSpeedKnots / 15.4);
        const next = prev + step;
        if (next >= 1.0) {
          return 1.0; // Reach Destination and complete voyage!
        }
        return next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isTrackingPlaying, simSpeed, simulatedSpeedKnots, simulationActive]);

  useEffect(() => {
    if (trackingProgress >= 0.9999 && isTrackingPlaying) setIsTrackingPlaying(false);
  }, [isTrackingPlaying, trackingProgress]);

  // Keep camera locked on vessel if follow mode is active
  useEffect(() => {
    if (followVessel && trackedVesselState) {
      setCustomCenter([trackedVesselState.lon, trackedVesselState.lat]);
      setCameraTrigger(p => p + 1);
    }
  }, [followVessel, trackedVesselState.lon, trackedVesselState.lat]);

  // 1-Click Source and Destination Switcher
  const handleSelectOrigin = (originCode) => {
    setSelectedOriginCode(originCode);
    // Find corridor with matching origin & destination, or matching origin with any destination
    const match = VOYAGE_CORRIDORS.find(c => c.originCode === originCode && c.destCode === selectedDestCode) ||
                  VOYAGE_CORRIDORS.find(c => c.originCode === originCode && c.destCode !== originCode) ||
                  VOYAGE_CORRIDORS[0];
    setSelectedDestCode(match.destCode);
    handleSelectCorridor(match.id);
  };

  const handleSelectDestination = (destCode) => {
    setSelectedDestCode(destCode);
    // Find corridor with matching origin & destination, or matching destination with any origin
    const match = VOYAGE_CORRIDORS.find(c => c.originCode === selectedOriginCode && c.destCode === destCode) ||
                  VOYAGE_CORRIDORS.find(c => c.destCode === destCode && c.originCode !== destCode) ||
                  VOYAGE_CORRIDORS[0];
    setSelectedOriginCode(match.originCode);
    handleSelectCorridor(match.id);
  };

  // 1-Click Swap Direction (Source ⇄ Destination)
  const handleSwapDirection = () => {
    const newOrigin = selectedDestCode;
    const newDest = selectedOriginCode;
    setSelectedOriginCode(newOrigin);
    setSelectedDestCode(newDest);

    // Look for reverse corridor
    const reverseCorridor = VOYAGE_CORRIDORS.find(c => c.originCode === newOrigin && c.destCode === newDest);
    if (reverseCorridor) {
      handleSelectCorridor(reverseCorridor.id);
    } else {
      handleSelectOrigin(newOrigin);
    }
  };

  const handleSelectRoute = (routeId) => {
    setSelectedRouteId(routeId);
    if (routeId === 'ROUTE_C') setShowSafeRoute(true);
    if (routeId === 'ROUTE_A') setShowCurrentRoute(true);
    if (routeId === 'ROUTE_D') setShowShortestRoute(true);

    // Reset only the independent digital-twin simulation. Live AIS is untouched.
    setTrackingProgress(0.0);
    setIsTrackingPlaying(false);
    setSimulationApproved(false);

    const target = ROUTE_CONFIGS.find(r => r.id === routeId);
    if (target?.center) {
      setCustomCenter(target.center);
      setCustomZoom(target.zoom);
      setCameraTrigger(p => p + 1);
    }
  };

  const handleSelectCorridor = (corridorId, vesselId = selectedVesselId) => {
    setSelectedCorridorId(corridorId);
    const targetCorridor = VOYAGE_CORRIDORS.find(c => c.id === corridorId) || VOYAGE_CORRIDORS[0];
    setSelectedOriginCode(targetCorridor.originCode);
    setSelectedDestCode(targetCorridor.destCode);
    setSelectedRouteId(targetCorridor.routes[0].id);

    // Vessel starts at Source (0%)
    setTrackingProgress(0.0);
    setIsTrackingPlaying(false);
    setSimulationActive(false);
    setSimulationApproved(false);

    const sharedVessel = vessels.find(vessel => toRouteVesselId(vessel.id) === toRouteVesselId(vesselId));
    if (sharedVessel) {
      setVesselVoyage(sharedVessel.id, targetCorridor.originCode, targetCorridor.destCode);
      setSharedSelectedVesselId(sharedVessel.id);
    }

    if (targetCorridor.defaultCenter) {
      setCustomCenter(targetCorridor.defaultCenter);
      setCustomZoom(targetCorridor.defaultZoom);
      setCameraTrigger(p => p + 1);
    }
  };

  const handleSelectVesselOnMap = (vessel) => {
    setSelectedVesselId(vessel.id);
    const sharedVessel = vessels.find(item => toRouteVesselId(item.id) === toRouteVesselId(vessel.id));
    if (sharedVessel) setSharedSelectedVesselId(sharedVessel.id);

    // Match both endpoints, so a ship is never attached to a route travelling
    // in the opposite direction merely because one port name happened to match.
    const corridorId = getVesselCorridorId(vessel);
    if (corridorId) handleSelectCorridor(corridorId, vessel.id);
  };

  const handleApplyRoute = () => {
    const confirmed = window.confirm(
      `Approve ${selectedRoute.shortName} as the operator-selected optimization?\n\nThis records the decision only. Live AIS and vessel navigation remain unchanged.`,
    );
    if (!confirmed) return;
    setAppliedRoute(selectedRouteId);
    setSimulationApproved(true);
    setIsTrackingPlaying(false);
  };

  const handlePriorityChange = (priority) => {
    setOptimizationPriority(priority);
    const target = priority === 'FASTEST'
      ? ROUTE_CONFIGS.find(route => route.role === 'SHORTEST')
      : priority === 'FUEL'
        ? [...ROUTE_CONFIGS].sort((a, b) => parseFuelTonnes(a) - parseFuelTonnes(b))[0]
        : recommendedRouteConfig;
    if (target) handleSelectRoute(target.id);
  };

  const handleStartSimulation = () => {
    const routeId = recommendedRouteConfig?.id || 'ROUTE_C';
    setSelectedRouteId(routeId);
    setShowSafeRoute(true);
    setShowCurrentRoute(true);
    setShowShortestRoute(false);
    setOptimizationPriority('SAFETY');
    setTrackingProgress(0);
    setSimulationApproved(false);
    setSimulationActive(true);
    setIsTrackingPlaying(true);
  };

  const handleExitSimulation = () => {
    setSimulationActive(false);
    setIsTrackingPlaying(false);
    setTrackingProgress(0);
    setFollowVessel(false);
    setSimulationApproved(false);
    setSelectedRouteId(recommendedRouteConfig.id);
    setShowShortestRoute(false);
  };

  // Restart voyage cleanly at Source Departure Fairway (0%)
  const handleRestartTracking = () => {
    setTrackingProgress(0.0);
    setIsTrackingPlaying(false);
    setSimulationApproved(false);
    const startWp = activeRouteConfig.waypoints[0].coords;
    setCustomCenter(startWp);
    setCameraTrigger(p => p + 1);
  };

  const isVoyageCompleted = trackingProgress >= 0.9999;

  const decisionMetrics = useMemo(() => {
    const route = simulationActive ? selectedRoute : recommendedRouteConfig;
    const referenceSpeedKnots = 15.4;
    const evaluationSpeed = simulationActive ? simulatedSpeedKnots : Math.max(currentSpeedKnots, 1);
    const vesselLength = Number(activeVesselObj?.length || 350);
    const vesselFuelScale = Math.min(1.35, Math.max(0.65, vesselLength / 350));
    const transitHours = simulationActive
      ? simulationMetrics.projectedTransitHours
      : parseTransitHours(route) * referenceSpeedKnots / evaluationSpeed;
    const arrivalHours = transitHours + (simulationActive ? departureOffsetHours : 0);
    const fuelTonnes = simulationActive
      ? simulationMetrics.projectedFuelTonnes
      : parseFuelTonnes(route) * vesselFuelScale * Math.pow(evaluationSpeed / referenceSpeedKnots, 2);
    const distanceNm = Number(route?.distanceVal || 0);
    return {
      route,
      transitHours,
      arrivalHours,
      fuelTonnes,
      distanceNm,
      distanceSavedNm: simulationMetrics.currentDistanceNm - distanceNm,
      timeSavedHours: simulationMetrics.currentTransitHours - transitHours,
      fuelSavedTonnes: simulationMetrics.currentFuelTonnes - fuelTonnes,
      currentEta: projectedUtcEta(simulationMetrics.currentTransitHours),
      simulatedEta: projectedUtcEta(arrivalHours),
      riskLabel: simulationActive ? simulationMetrics.riskLabel : (route?.riskLevel || 'UNKNOWN'),
    };
  }, [activeVesselObj?.length, currentSpeedKnots, departureOffsetHours, recommendedRouteConfig, selectedRoute, simulatedSpeedKnots, simulationActive, simulationMetrics]);

  const kpis = useMemo(() => {
    const currentId = routeDisplayName(currentRouteConfig);
    const simulatedId = routeDisplayName(selectedRoute);
    return [
      {
        label: 'CURRENT ROUTE',
        value: currentId,
        sub: `${simulationMetrics.currentDistanceNm.toFixed(0)} NM · ${simulationMetrics.currentRisk} RISK`,
        color: 'text-amber-300',
        icon: <RouteIcon className="w-4 h-4 text-amber-400" />,
        border: 'border-amber-500/30',
      },
      {
        label: 'OPTIMIZED ROUTE',
        value: simulationActive ? `${currentId} → ${simulatedId}` : routeDisplayName(recommendedRouteConfig),
        sub: simulationActive ? 'CURRENT → SIMULATED' : 'AI RECOMMENDED',
        color: 'text-emerald-300',
        icon: <Sparkles className="w-4 h-4 text-emerald-400" />,
        border: 'border-emerald-500/30',
      },
      {
        label: 'DISTANCE SAVED',
        value: simulationActive
          ? `${simulationMetrics.currentDistanceNm.toFixed(0)} → ${decisionMetrics.distanceNm.toFixed(0)} NM`
          : `${decisionMetrics.distanceSavedNm.toFixed(0)} NM`,
        sub: `${Math.abs(decisionMetrics.distanceSavedNm).toFixed(0)} NM ${decisionMetrics.distanceSavedNm >= 0 ? 'SAVED' : 'ADDED'}`,
        color: 'text-cyan-300',
        icon: <TrendingUp className="w-4 h-4 text-cyan-400" />,
      },
      {
        label: 'PREDICTED TRANSIT TIME',
        value: simulationActive
          ? `${simulationMetrics.currentTransitHours.toFixed(1)} → ${decisionMetrics.arrivalHours.toFixed(1)} h`
          : `${decisionMetrics.transitHours.toFixed(1)} h`,
        sub: simulationActive ? `VOYAGE + ${departureOffsetHours}H DEPARTURE` : 'BACKEND ROUTE PROJECTION',
        color: 'text-[#00F0FF]',
        icon: <Clock className="w-4 h-4 text-[#00F0FF]" />,
      },
      {
        label: 'ROUTE RISK',
        value: simulationActive ? `${simulationMetrics.currentRisk} → ${decisionMetrics.riskLabel}` : simulationMetrics.currentRisk,
        sub: simulationActive ? `SIMULATED SCORE ${simulationMetrics.projectedRisk.toFixed(0)}` : 'CURRENT FORECAST EXPOSURE',
        color: simulationActive && simulationMetrics.riskLabel === 'LOW' ? 'text-emerald-300' : 'text-red-400',
        icon: <Shield className="w-4 h-4 text-red-400" />,
        border: 'border-red-500/30',
      },
      {
        label: 'ACTIONABLE SOLUTION',
        value: simulationApproved ? 'ROUTE APPROVED' : simulationActive ? simulatedId : routeDisplayName(recommendedRouteConfig),
        sub: simulationApproved ? 'OPERATOR DECISION RECORDED' : simulationActive ? 'DIGITAL TWIN · NOT LIVE' : 'SIMULATE SOLUTION',
        color: simulationApproved ? 'text-emerald-300' : 'text-cyan-300',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
      },
    ];
  }, [currentRouteConfig, decisionMetrics, departureOffsetHours, recommendedRouteConfig, selectedRoute, simulationActive, simulationApproved, simulationMetrics]);

  const simulationRouteOptions = [
    currentRouteConfig,
    ROUTE_CONFIGS.find(route => route.role === 'SHORTEST'),
    recommendedRouteConfig,
  ].filter((route, index, routes) => route && routes.findIndex(item => item.id === route.id) === index);
  const resultRows = [
    { label: 'Route', current: routeDisplayName(currentRouteConfig), simulated: routeDisplayName(selectedRoute), improved: null },
    { label: 'Distance', current: `${simulationMetrics.currentDistanceNm.toFixed(0)} NM`, simulated: `${decisionMetrics.distanceNm.toFixed(0)} NM`, improved: decisionMetrics.distanceSavedNm >= 0 },
    { label: 'Transit Time', current: `${simulationMetrics.currentTransitHours.toFixed(1)} h`, simulated: `${decisionMetrics.transitHours.toFixed(1)} h`, improved: decisionMetrics.timeSavedHours >= 0 },
    { label: 'ETA', current: decisionMetrics.currentEta, simulated: decisionMetrics.simulatedEta, improved: decisionMetrics.arrivalHours <= simulationMetrics.currentTransitHours },
    { label: 'Fuel Consumption', current: `${simulationMetrics.currentFuelTonnes.toFixed(1)} t`, simulated: `${decisionMetrics.fuelTonnes.toFixed(1)} t`, improved: decisionMetrics.fuelSavedTonnes >= 0 },
    { label: 'Weather Risk', current: currentRouteConfig.weatherRisk || currentRouteConfig.riskLevel, simulated: selectedRoute.weatherRisk || decisionMetrics.riskLabel, improved: routeRiskValue(selectedRoute) <= routeRiskValue(currentRouteConfig) },
    { label: 'Route Risk', current: simulationMetrics.currentRisk, simulated: decisionMetrics.riskLabel, improved: simulationMetrics.projectedRisk <= routeRiskValue(currentRouteConfig) },
  ];

  const vesselRouteAnalysis = useMemo(() => buildVesselRouteAnalysis({
    vessel: activeVesselObj,
    currentRoute: currentRouteConfig,
    recommendedRoute: recommendedRouteConfig,
    decisionMetrics,
  }), [activeVesselObj, currentRouteConfig, decisionMetrics, recommendedRouteConfig]);

  return (
    <MaritimePageLayout
      title="ROUTE OPTIMIZATION & NAUTICAL SHIP TRACKING"
      subtitle={`${activeCorridor.originPort} → ${activeCorridor.destPort} | ${activeVesselObj?.name || selectedVesselId}`}
      badge={simulationActive ? '4D SIMULATION · NOT LIVE' : 'AI ROUTE PREDICTION'}
      badgeClass={simulationActive ? 'bg-cyan-950/90 border-cyan-400/70 text-cyan-200' : 'bg-emerald-950/90 border-emerald-500/60 text-emerald-300'}
      secondsAgo={secondsAgo}
      keepKpisVisibleInMapFocus={true}
      headerRight={
        <div className="flex items-center gap-1.5">
          <label className="flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-[#0B132B] px-2 py-1">
            <Anchor className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden text-[8px] font-bold text-slate-500 xl:inline">FROM</span>
            <select value={selectedOriginCode} onChange={event => handleSelectOrigin(event.target.value)} className="max-w-28 bg-transparent text-[10px] font-bold text-white outline-none">
              {ROUTE_PORTS.map(port => <option key={port.id} value={port.id} className="bg-[#070D1E]">{port.city}</option>)}
            </select>
          </label>
          <button type="button" onClick={handleSwapDirection} className="rounded-lg border border-slate-700 bg-[#0B132B] p-1.5 text-cyan-300 hover:border-cyan-500" title="Swap origin and destination"><ArrowLeftRight className="h-3.5 w-3.5" /></button>
          <label className="flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-[#0B132B] px-2 py-1">
            <Flag className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden text-[8px] font-bold text-slate-500 xl:inline">TO</span>
            <select value={selectedDestCode} onChange={event => handleSelectDestination(event.target.value)} className="max-w-28 bg-transparent text-[10px] font-bold text-white outline-none">
              {ROUTE_PORTS.map(port => <option key={port.id} value={port.id} className="bg-[#070D1E]">{port.city}</option>)}
            </select>
          </label>
        </div>
      }
      kpiStrip={<KpiStrip kpis={kpis} />}
      leftPanelTitle="VESSELS"
      leftWidth={220}
      leftPanel={
        <VesselTrackingPanel
          fleet={contextualFleet}
          selectedVesselId={selectedVesselId}
          onSelectVessel={handleSelectVesselOnMap}
          secondsAgo={secondsAgo}
        />
      }
      mapContent={
        <RealMaritimeMap
          mode="routes"
          height="100%"
          showControls={false}
          showRouteLegendRibbon={false}
          customCenter={customCenter}
          customZoom={customZoom}
          customPitch={customPitch}
          customBearing={customBearing}
          cameraTrigger={cameraTrigger}
          overrideSelectedVesselId={selectedVesselId}
          activeRoutesOverlay={activeRoutesOverlay}
          liveVesselTracking={{
            vesselId: selectedVesselId,
            vesselName: `${activeVesselObj.name || 'Selected vessel'} · LIVE AIS`,
            lon: activeVesselObj.lon,
            lat: activeVesselObj.lat,
            heading: activeVesselObj.heading,
            speed: activeVesselObj.speed,
            routeId: currentRouteConfig.id,
            routeName: currentRouteConfig.shortName,
            role: 'CURRENT',
            roleLabel: 'LIVE AIS · CURRENT ROUTE',
            nextWp: 'Live AIS position',
            color: '#F59E0B',
          }}
          routeSimulation={routeSimulation}
          showRouteWeatherRisks={showWeatherRisk}
          followVessel={followVessel}
          onSelectRoute={handleSelectRoute}
        />
      }
      mapOverlays={
        <div className="absolute right-3 top-3 pointer-events-auto font-mono">
          <button type="button" onClick={() => setMapOptionsOpen(open => !open)} className="ml-auto flex items-center gap-2 rounded-lg border border-slate-700 bg-[#070D1E]/95 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-200 shadow-xl backdrop-blur-md hover:border-cyan-500/60">
            <Layers className="h-3.5 w-3.5 text-cyan-400" /> Map Options <ChevronDown className={`h-3 w-3 transition-transform ${mapOptionsOpen ? 'rotate-180' : ''}`} />
          </button>
          {mapOptionsOpen && (
            <div className="mt-2 w-72 rounded-xl border border-slate-700 bg-[#070D1E]/97 p-3 text-[9px] shadow-2xl backdrop-blur-xl">
              <div className="mb-2 text-[10px] font-black uppercase tracking-wider text-white">Essential overlays</div>
              {[
                { label: 'Current Route A', color: 'bg-amber-400', checked: showCurrentRoute, change: setShowCurrentRoute },
                { label: 'AI Recommended Route C', color: 'bg-emerald-400', checked: showSafeRoute, change: setShowSafeRoute },
                { label: 'Weather-risk corridor', color: 'bg-red-500', checked: showWeatherRisk, change: setShowWeatherRisk },
                { label: 'Route B · Shortest alternative', color: 'bg-cyan-400', checked: showShortestRoute, change: setShowShortestRoute },
              ].map(option => (
                <label key={option.label} className="flex cursor-pointer items-center justify-between border-t border-slate-800 py-2 text-slate-300">
                  <span className="flex items-center gap-2"><span className={`h-1.5 w-4 rounded ${option.color}`} />{option.label}</span>
                  <input type="checkbox" checked={option.checked} onChange={event => option.change(event.target.checked)} className="accent-cyan-400" />
                </label>
              ))}
              <div className="mt-2 rounded-lg bg-[#0B132B] p-2 text-slate-400">
                <div className="flex justify-between"><span>Selected vessel</span><strong className="max-w-36 truncate text-white">{activeVesselObj.name}</strong></div>
                <div className="mt-1 flex justify-between"><span>Live speed</span><strong className="text-cyan-300">{currentSpeedKnots.toFixed(1)} kn</strong></div>
              </div>
              <details className="mt-2 rounded-lg border border-slate-800 bg-[#0B132B] p-2">
                <summary className="cursor-pointer font-bold text-slate-300">Waypoints and tracking</summary>
                <div className="mt-2 space-y-1 text-slate-400">
                  <div>{selectedRoute.waypoints.length} waypoints · Next: {trackedVesselState.nextWp}</div>
                  <div>{trackedVesselState.lat.toFixed(3)}°, {trackedVesselState.lon.toFixed(3)}° · {trackedVesselState.heading.toFixed(0)}°</div>
                  {simulationActive && <button type="button" onClick={() => setFollowVessel(value => !value)} className={`mt-1 w-full rounded px-2 py-1.5 font-bold ${followVessel ? 'bg-cyan-400 text-slate-950' : 'bg-cyan-950 text-cyan-300'}`}>{followVessel ? 'Following simulated vessel' : 'Follow simulated vessel'}</button>}
                </div>
              </details>
            </div>
          )}
        </div>
      }
      rightPanel={null}
      defaultBottomCollapsed={false}
      bottomHeight={simulationActive ? 390 : 300}
      bottomContent={
        <div className="mx-auto max-w-[1500px] space-y-3 font-mono text-xs">
          {!simulationActive ? (
            <div className="grid gap-3 lg:grid-cols-[0.9fr_1.1fr]">
              <section className="rounded-xl border border-red-500/30 bg-red-950/15 p-4">
                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-red-300"><AlertTriangle className="h-4 w-4" /> Cause — Why is the current route risky?</div>
                <div className="mt-3 rounded-lg bg-[#070D1E]/70 p-3">
                  <div className="text-[9px] font-bold uppercase text-slate-500">Primary cause</div>
                  <p className="mt-1 text-sm font-semibold leading-relaxed text-white">{vesselRouteAnalysis.causeTitle}</p>
                  <p className="mt-2 text-[10px] leading-relaxed text-slate-300">{vesselRouteAnalysis.causeDetail}</p>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-500">Contributing factors</div>
                    <ul className="mt-1.5 space-y-1 text-[10px] leading-relaxed text-slate-300">
                      {vesselRouteAnalysis.contributingFactors.map(factor => <li key={factor}>• {factor}</li>)}
                    </ul>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-500">Predicted impact</div>
                    <ul className="mt-1.5 space-y-1 text-[10px] text-slate-300">
                      <li>• Fuel estimate: <strong className="text-white">{simulationMetrics.currentFuelTonnes.toFixed(1)} t</strong></li>
                      <li>• Transit estimate: <strong className="text-white">{simulationMetrics.currentTransitHours.toFixed(1)} h</strong></li>
                      <li>• Route risk: <strong className="text-red-300">{simulationMetrics.currentRisk}</strong></li>
                    </ul>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-emerald-500/35 bg-emerald-950/15 p-4">
                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-emerald-300"><Sparkles className="h-4 w-4" /> AI Recommended Solution</div>
                <h3 className="mt-2 text-lg font-black uppercase text-white">{vesselRouteAnalysis.solutionTitle}</h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    ['Recommended Route', routeDisplayName(recommendedRouteConfig)],
                    ['Distance Saved', `${decisionMetrics.distanceSavedNm.toFixed(0)} NM`],
                    ['Time Saved', `${decisionMetrics.timeSavedHours.toFixed(1)} h`],
                    ['Fuel Savings', `${decisionMetrics.fuelSavedTonnes.toFixed(1)} t`],
                    ['Weather Risk', `${currentRouteConfig.weatherRisk || currentRouteConfig.riskLevel} → ${recommendedRouteConfig.weatherRisk || recommendedRouteConfig.riskLevel}`],
                    ['Expected ETA', decisionMetrics.simulatedEta],
                  ].map(([label, value]) => <div key={label} className="rounded-lg bg-[#070D1E]/75 p-2"><span className="block text-[8px] uppercase text-slate-500">{label}</span><strong className="mt-1 block text-[11px] text-emerald-200">{value}</strong></div>)}
                </div>
                <p className="mt-3 text-[10px] leading-relaxed text-slate-300">{vesselRouteAnalysis.solutionDetail}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={handleStartSimulation} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-[10px] font-black uppercase tracking-wider text-slate-950 hover:bg-cyan-300"><Play className="h-3.5 w-3.5 fill-current" /> Simulate Solution</button>
                  <button type="button" onClick={() => setAlternativesOpen(open => !open)} className="rounded-lg border border-slate-700 bg-[#0B132B] px-3 py-2.5 text-[9px] font-bold text-slate-300 hover:border-cyan-500">View Alternatives</button>
                </div>
                {alternativesOpen && <div className="mt-2 flex flex-wrap gap-2 rounded-lg bg-[#070D1E]/75 p-2">{simulationRouteOptions.map(route => <button type="button" key={route.id} onClick={() => handleSelectRoute(route.id)} className="rounded border border-slate-700 px-2 py-1.5 text-[9px] text-slate-300 hover:border-cyan-400 hover:text-white">{routeDisplayName(route)} · {route.role}</button>)}</div>}
              </section>
            </div>
          ) : (
            <section className="rounded-xl border border-cyan-500/35 bg-cyan-950/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2 text-[12px] font-black uppercase tracking-wider text-cyan-200"><Radio className="h-4 w-4 text-cyan-400" /> 4D Route Simulation — Not Live</div>
                  <p className="mt-1 text-[10px] text-slate-400">Hypothetical voyage. Live AIS data and the active route remain unchanged.</p>
                </div>
                <div className="rounded-full border border-cyan-500/40 bg-cyan-950/50 px-3 py-1 text-[9px] font-bold text-cyan-200">{Math.round(trackingProgress * 100)}% COMPLETE · {isTrackingPlaying ? 'PLAYING' : isVoyageCompleted ? 'COMPLETE' : 'PAUSED'}</div>
              </div>

              <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <div>
                  <div className="text-[9px] font-bold uppercase text-slate-500">Route selection</div>
                  <div className="mt-1 flex gap-1">
                    {simulationRouteOptions.map(route => <button type="button" key={route.id} onClick={() => { handleSelectRoute(route.id); setShowShortestRoute(route.role === 'SHORTEST'); }} className={`flex-1 rounded-lg border px-2 py-2 text-[9px] font-black ${selectedRouteId === route.id ? 'border-cyan-400 bg-cyan-400 text-slate-950' : 'border-slate-700 bg-[#0B132B] text-slate-300'}`}>{routeDisplayName(route)}<span className="block text-[7px] font-medium">{route.role === 'SAFE' ? 'AI RECOMMENDED' : route.role}</span></button>)}
                  </div>
                </div>
                <label className="text-[9px] font-bold uppercase text-slate-500">Vessel speed
                  <div className="mt-1 flex items-center justify-between text-[9px] normal-case text-slate-400"><span>Current {currentSpeedKnots.toFixed(1)} kn</span><strong className="text-cyan-300">Simulated {simulatedSpeedKnots.toFixed(1)} kn</strong></div>
                  <input type="range" min="8" max="22" step="0.1" value={simulatedSpeedKnots} onChange={event => { setSimulatedSpeedKnots(Number(event.target.value)); setSimulationApproved(false); }} className="mt-2 w-full accent-cyan-400" />
                </label>
                <label className="text-[9px] font-bold uppercase text-slate-500">Departure adjustment
                  <select value={[0, 0.5, 1].includes(departureOffsetHours) ? departureOffsetHours : 'custom'} onChange={event => setDepartureOffsetHours(event.target.value === 'custom' ? 1.5 : Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B132B] px-2 py-2 text-[10px] font-bold text-white outline-none">
                    <option value={0}>Now</option><option value={0.5}>+30 minutes</option><option value={1}>+1 hour</option><option value="custom">Custom</option>
                  </select>
                  {![0, 0.5, 1].includes(departureOffsetHours) && <input aria-label="Custom departure hours" type="number" min="0" max="72" step="0.5" value={departureOffsetHours} onChange={event => setDepartureOffsetHours(Number(event.target.value))} className="mt-1 w-full rounded border border-slate-700 bg-[#070D1E] px-2 py-1.5 text-white" />}
                </label>
                <label className="text-[9px] font-bold uppercase text-slate-500">Optimization priority
                  <select value={optimizationPriority} onChange={event => handlePriorityChange(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B132B] px-2 py-2 text-[10px] font-bold text-white outline-none">
                    <option value="SAFETY">Safety</option><option value="FASTEST">Fastest Arrival</option><option value="FUEL">Fuel Efficiency</option><option value="BALANCED">Balanced</option>
                  </select>
                </label>
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-800 bg-[#070D1E]/80 p-2">
                <button type="button" onClick={() => setIsTrackingPlaying(value => !value)} className="rounded-lg bg-cyan-500/20 p-2 text-cyan-200" title={isTrackingPlaying ? 'Pause' : 'Play'}>{isTrackingPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}</button>
                <button type="button" onClick={handleRestartTracking} className="rounded-lg bg-[#101B31] p-2 text-slate-300" title="Reset timeline"><RotateCcw className="h-4 w-4" /></button>
                <input aria-label="Simulation timeline" type="range" min="0" max="1000" value={Math.round(trackingProgress * 1000)} onChange={event => { setTrackingProgress(Number(event.target.value) / 1000); setIsTrackingPlaying(false); setSimulationApproved(false); }} className="min-w-0 flex-1 accent-cyan-400" />
                <span className="w-10 text-right text-[9px] font-bold text-cyan-300">{Math.round(trackingProgress * 100)}%</span>
                {[1, 2, 5].map(rate => <button type="button" key={rate} onClick={() => setSimSpeed(rate)} className={`rounded px-2 py-1 text-[8px] font-black ${simSpeed === rate ? 'bg-cyan-400 text-slate-950' : 'bg-[#101B31] text-slate-400'}`}>{rate}×</button>)}
              </div>

              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full min-w-[720px] border-collapse text-left text-[9px]">
                  <thead className="bg-[#0B132B] uppercase text-slate-500"><tr><th className="px-3 py-2">Metric</th><th className="px-3 py-2">Current</th><th className="px-3 py-2">Simulated</th></tr></thead>
                  <tbody>{resultRows.map(row => <tr key={row.label} className="border-t border-slate-800"><th className="px-3 py-2 font-bold text-slate-300">{row.label}</th><td className="px-3 py-2 text-slate-400">{row.current}</td><td className={`px-3 py-2 font-black ${row.improved === null ? 'text-cyan-300' : row.improved ? 'text-emerald-300' : 'text-red-300'}`}>{row.simulated}</td></tr>)}</tbody>
                </table>
              </div>

              <div className="mt-3 rounded-lg border border-cyan-500/25 bg-cyan-950/20 p-3 text-[10px] leading-relaxed text-slate-300">
                <strong className="text-cyan-200">AI simulation assessment: </strong>
                The calculation uses the selected route’s existing geometry and backend route metrics. At {simulatedSpeedKnots.toFixed(1)} kn, {routeDisplayName(selectedRoute)} projects {decisionMetrics.transitHours.toFixed(1)} hours, {decisionMetrics.fuelTonnes.toFixed(1)} tonnes of fuel, and {decisionMetrics.riskLabel.toLowerCase()} route risk. {selectedRoute.rationale}
              </div>

              <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-800 pt-3">
                <button type="button" onClick={handleApplyRoute} className={`rounded-lg px-4 py-2.5 text-[9px] font-black uppercase tracking-wider ${simulationApproved ? 'bg-emerald-950 text-emerald-300' : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'}`}>{simulationApproved ? 'Optimized Route Approved' : 'Approve Optimized Route'}</button>
                <button type="button" onClick={handleRestartTracking} className="rounded-lg border border-slate-700 bg-[#101B31] px-4 py-2.5 text-[9px] font-black uppercase text-slate-300">Reset</button>
                <button type="button" onClick={handleExitSimulation} className="rounded-lg border border-slate-700 px-4 py-2.5 text-[9px] font-black uppercase text-slate-400 hover:text-white">Exit Simulation</button>
              </div>
            </section>
          )}

          <details className="rounded-xl border border-slate-800 bg-[#080E21]">
            <summary className="cursor-pointer px-4 py-3 text-[10px] font-black uppercase tracking-wider text-slate-300">Advanced Analysis · comparison, fuel, radar and route matrix</summary>
            <div className="border-t border-slate-800 p-3">
              <div className="mb-3 flex flex-wrap gap-1">
                {BOTTOM_TABS.filter(tab => tab.id !== 'SOLUTION').map(tab => <button type="button" key={tab.id} onClick={() => setActiveBottomTab(tab.id)} className={`rounded-lg px-3 py-1.5 text-[9px] font-bold ${activeBottomTab === tab.id ? 'bg-cyan-400 text-slate-950' : 'border border-slate-700 bg-[#0B132B] text-slate-400'}`}>{tab.label}</button>)}
              </div>
              <RouteAnalyticsDrawer activeTab={activeBottomTab} onTabChange={setActiveBottomTab} hideTabs={true} selectedRouteId={selectedRouteId} onSelectRoute={handleSelectRoute} routes={ROUTE_CONFIGS} />
            </div>
          </details>
        </div>
      }
    />
  );

}

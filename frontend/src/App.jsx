import React, { Component } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { MaritimeProvider } from './context/MaritimeContext';
import Navigation from './components/Navigation';
import ProtectedRoute, { ADMIN_ROLES, LOGISTICS_ROLES, SAFETY_ROLES } from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import AccessDenied from './pages/AccessDenied';
import { useAuth } from './context/AuthContext';
import { landingPageForRole } from './components/ProtectedRoute';

// ── Error Boundary Component ──────────────────────────────────────────────────
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('MaritimeX UI Error Boundary caught an exception:', error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 m-6 glass-panel-danger rounded-2xl border border-red-500/50 text-slate-100 font-mono space-y-4 max-w-3xl mx-auto mt-12">
          <div className="flex items-center gap-3">
            <span className="text-2xl">⚠️</span>
            <h2 className="text-lg font-bold text-red-400">UI Module Recovery Fallback</h2>
          </div>
          <p className="text-xs text-slate-300">
            A temporary component render exception occurred in this module:
          </p>
          <pre className="p-3 bg-black/60 rounded text-[11px] text-red-300 overflow-x-auto border border-red-900/50">
            {this.state.error?.toString()}
          </pre>
          <button
            onClick={() => { this.setState({ hasError: false }); window.location.reload(); }}
            className="px-4 py-2 bg-maritime-accent text-maritime-dark font-bold text-xs rounded-lg hover:bg-cyan-300 transition-colors"
          >
            Reload Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ── Logistics Intelligence Pages ──────────────────────────────────────────────
import LogisticsCommandCenter from './logistics/pages/LogisticsCommandCenter';
import ETAIntelligence from './logistics/pages/ETAIntelligence';
import DelayPrediction from './logistics/pages/DelayPrediction';
import PortCongestion from './logistics/pages/PortCongestion';
import CollisionRisk from './logistics/pages/CollisionRisk';
import WeatherRisk from './logistics/pages/WeatherRisk';
import RouteOptimization from './logistics/pages/RouteOptimization';
import LogisticsDecisionCenter from './logistics/pages/LogisticsDecisionCenter';

import MasterTopBar from './components/MasterTopBar';
import MasterLogisticsOverview from './logistics/pages/MasterLogisticsOverview';

// ── Passenger Safety Intelligence Pages ───────────────────────────────────────
import SafetyCommandCenter from './passenger_safety/pages/SafetyCommandCenter';
import LifeJacketCompliance from './passenger_safety/pages/LifeJacketDetection';
import FireSmokeDetection from './passenger_safety/pages/FireSmokeDetection';
import LocalVideoConnection from './passenger_safety/components/LocalVideoConnection';
import EvacuationSimulation from './passenger_safety/pages/EvacuationSimulation';
import IncidentHistory from './passenger_safety/pages/IncidentHistory';

// ── Admin / MLOps Pages ───────────────────────────────────────────────────────
import ModelRegistry from './pages/admin/ModelRegistry';
import AuditLogs from './pages/admin/AuditLogs';

// ── Generic Placeholder (for remaining unbuilt pages) ─────────────────────────
import GenericPagePlaceholder from './pages/GenericPagePlaceholder';

const allow = (roles, element) => <ProtectedRoute roles={roles}>{element}</ProtectedRoute>;

function RoleHome() {
  const { currentRole } = useAuth();
  return <Navigate to={landingPageForRole(currentRole)} replace />;
}

function Workspace() {
  return (
          <div className="min-h-screen flex bg-maritime-dark text-slate-100 font-sans">
            {/* Dynamic Role-Filtered Sidebar Navigation */}
            <Navigation />

            {/* Main Workspace Viewport */}
            <main className="flex-1 flex flex-col h-screen overflow-hidden bg-[#070D1E] custom-scrollbar">
              {/* Universal Master Top Bar */}
              <MasterTopBar />

              <div className="flex-1 overflow-y-auto custom-scrollbar">
                <ErrorBoundary>
                  <Routes>
                    {/* Default Redirect to Passenger Safety Command Center */}
                    <Route path="/" element={<RoleHome />} />

                    {/* ── PASSENGER SAFETY INTELLIGENCE ROUTES ──────────────────────── */}
                    <Route path="/safety/command" element={allow(SAFETY_ROLES, <SafetyCommandCenter />)} />
                    <Route path="/safety/upload" element={<Navigate to="/safety/lifejacket" replace />} />
                    <Route path="/safety/tracking" element={allow(SAFETY_ROLES, <LocalVideoConnection><LifeJacketCompliance /></LocalVideoConnection>)} />
                    <Route path="/safety/lifejacket" element={allow(SAFETY_ROLES, <LocalVideoConnection><LifeJacketCompliance /></LocalVideoConnection>)} />
                    <Route path="/safety/fire" element={allow(SAFETY_ROLES, <LocalVideoConnection><FireSmokeDetection /></LocalVideoConnection>)} />
                    <Route path="/safety/evacuation" element={allow(SAFETY_ROLES, <EvacuationSimulation />)} />
                    <Route path="/safety/inference" element={<Navigate to="/safety/lifejacket" replace />} />
                    <Route path="/safety/incidents" element={allow(SAFETY_ROLES, <IncidentHistory />)} />

                    {/* ── LOGISTICS INTELLIGENCE ROUTES ─────────────────────────────── */}
                    <Route path="/logistics/master-overview" element={allow(LOGISTICS_ROLES, <MasterLogisticsOverview />)} />
                    <Route path="/logistics/command" element={allow(LOGISTICS_ROLES, <LogisticsCommandCenter />)} />
                    <Route path="/logistics/eta" element={allow(LOGISTICS_ROLES, <ETAIntelligence />)} />
                    <Route path="/logistics/delay" element={allow(LOGISTICS_ROLES, <DelayPrediction />)} />
                    <Route path="/logistics/congestion" element={allow(LOGISTICS_ROLES, <PortCongestion />)} />
                    <Route path="/logistics/collision" element={allow(LOGISTICS_ROLES, <CollisionRisk />)} />
                    <Route path="/logistics/weather" element={allow(LOGISTICS_ROLES, <WeatherRisk />)} />
                    <Route path="/logistics/routes" element={allow(LOGISTICS_ROLES, <RouteOptimization />)} />
                    <Route path="/logistics/decisions" element={allow(LOGISTICS_ROLES, <LogisticsDecisionCenter />)} />
                    <Route path="/logistics/*" element={<Navigate to="/logistics/command" replace />} />

                    {/* ── ADMIN / MLOps (Fallback) ─────────────────────────────────── */}
                    <Route path="/admin/models" element={allow(ADMIN_ROLES, <ModelRegistry />)} />
                    <Route path="/admin/audit" element={allow(ADMIN_ROLES, <AuditLogs />)} />

                    {/* ── PASSENGER SAFETY ROUTE ALIASES & 404 FALLBACK ─────────────── */}
                    <Route path="/safety/person" element={<Navigate to="/safety/tracking" replace />} />
                    <Route path="/safety/person-tracking" element={<Navigate to="/safety/tracking" replace />} />
                    <Route path="/safety/life-jacket" element={<Navigate to="/safety/lifejacket" replace />} />
                    <Route path="/safety/life-jackets" element={<Navigate to="/safety/lifejacket" replace />} />
                    <Route path="/safety/fire-smoke" element={<Navigate to="/safety/fire" replace />} />
                    <Route path="/safety/safe-path" element={<Navigate to="/safety/evacuation" replace />} />
                    <Route path="/safety/safe-simulation" element={<Navigate to="/safety/evacuation" replace />} />
                    <Route path="/safety/video" element={<Navigate to="/safety/lifejacket" replace />} />
                    <Route path="/safety/video-inference" element={<Navigate to="/safety/lifejacket" replace />} />
                    <Route path="/safety/cctv" element={<Navigate to="/safety/lifejacket" replace />} />
                    <Route path="/safety/audit" element={<Navigate to="/safety/incidents" replace />} />
                    <Route path="/safety" element={<Navigate to="/safety/command" replace />} />
                    <Route path="/passenger-safety" element={<Navigate to="/safety/command" replace />} />
                    <Route path="/passenger" element={<Navigate to="/safety/command" replace />} />
                    <Route path="*" element={<Navigate to="/safety/command" replace />} />
                  </Routes>
                </ErrorBoundary>
              </div>
            </main>
          </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/access-denied" element={<ProtectedRoute><AccessDenied /></ProtectedRoute>} />
            <Route path="/*" element={(
              <ProtectedRoute>
                <MaritimeProvider><Workspace /></MaritimeProvider>
              </ProtectedRoute>
            )} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

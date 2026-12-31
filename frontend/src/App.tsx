import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ParticleField } from './components/ParticleField';
import { DashboardLayout } from './layouts/DashboardLayout';
import { Home } from './pages/Home';
import { Overview } from './pages/Overview';
import { CustomerIntelligence } from './pages/CustomerIntelligence';
import { ChurnPrediction } from './pages/ChurnPrediction';
import { RevenueIntelligence } from './pages/RevenueIntelligence';
import { Segmentation } from './pages/Segmentation';
import { AnomalyDetection } from './pages/AnomalyDetection';
import { ModelPerformance } from './pages/ModelPerformance';
import { DataExplorer } from './pages/DataExplorer';
import { Settings } from './pages/Settings';

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#0A0A0A] text-slate-100">
        <ParticleField />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<Overview />} />
              <Route path="customers" element={<CustomerIntelligence />} />
              <Route path="churn" element={<ChurnPrediction />} />
              <Route path="revenue" element={<RevenueIntelligence />} />
              <Route path="segments" element={<Segmentation />} />
              <Route path="anomalies" element={<AnomalyDetection />} />
              <Route path="models" element={<ModelPerformance />} />
              <Route path="data" element={<DataExplorer />} />
              <Route path="settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </div>
    </MotionConfig>
  );
};

export default App;

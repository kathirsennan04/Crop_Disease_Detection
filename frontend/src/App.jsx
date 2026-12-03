import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import DiseaseDiagnosis from './pages/DiseaseDiagnosis';
import DiagnosisHistory from './pages/DiagnosisHistory';
import DiagnosisDetails from './pages/DiagnosisDetails';
import SettingsApiStatus from './pages/SettingsApiStatus';
import './styles/global.scss';
import './App.scss';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedDiagnosisId, setSelectedDiagnosisId] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleSelectDiagnosis = (id) => {
    setSelectedDiagnosisId(id);
  };

  const handleNavigate = (tab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-container">
      {/* Fixed Left Sidebar (Desktop) / Sliding Drawer (Mobile) */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
      />

      {/* Main Page Content Area */}
      <div className="main-wrapper">
        <Header
          activeTab={activeTab}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        />

        <main className="main-content">
          {activeTab === 'dashboard' && (
            <Dashboard
              onNavigate={handleNavigate}
              onSelectDiagnosis={handleSelectDiagnosis}
            />
          )}

          {activeTab === 'diagnosis' && (
            <DiseaseDiagnosis
              onNavigate={handleNavigate}
              onSelectDiagnosis={handleSelectDiagnosis}
            />
          )}

          {activeTab === 'history' && (
            <DiagnosisHistory
              onNavigate={handleNavigate}
              onSelectDiagnosis={handleSelectDiagnosis}
            />
          )}

          {activeTab === 'details' && (
            <DiagnosisDetails
              diagnosisId={selectedDiagnosisId}
              onBack={() => handleNavigate('history')}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'settings' && <SettingsApiStatus />}
        </main>
      </div>
    </div>
  );
}

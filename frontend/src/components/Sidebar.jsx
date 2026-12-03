import React from 'react';
import {
  LayoutDashboard,
  ScanEye,
  History,
  Sliders,
  Sprout,
  X,
  Server,
} from 'lucide-react';
import './Sidebar.scss';

export default function Sidebar({ activeTab, setActiveTab, isOpen, setIsOpen }) {
  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'diagnosis',
      label: 'AI Diagnosis',
      icon: ScanEye,
      badge: 'Active',
    },
    {
      id: 'history',
      label: 'Diagnosis Archive',
      icon: History,
      badge: null,
    },
    {
      id: 'settings',
      label: 'System & Status',
      icon: Sliders,
      badge: null,
    },
  ];

  const handleNavClick = (tabId) => {
    setActiveTab(tabId);
    if (setIsOpen) setIsOpen(false);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        {/* Brand Header */}
        <div className="sidebar-brand">
          <div className="brand-icon-wrapper">
            <Sprout size={18} className="brand-icon" />
          </div>
          <div className="brand-text">
            <h2>AgriVision</h2>
            <span className="brand-subtitle">Crop Pathology Lab</span>
          </div>

          <button
            className="mobile-close-btn"
            onClick={() => setIsOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="sidebar-nav">
          <div className="nav-section-title">Terminal Modules</div>
          <ul>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <li key={item.id}>
                  <button
                    className={`nav-link ${isActive ? 'active' : ''}`}
                    onClick={() => handleNavClick(item.id)}
                  >
                    <Icon size={17} className="nav-icon" />
                    <span className="nav-label">{item.label}</span>
                    {item.badge && (
                      <span className="nav-badge">{item.badge}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer Station Badge */}
        <div className="sidebar-footer">
          <div className="station-card">
            <div className="station-header">
              <span className="status-dot" />
              <span className="station-title">Station: AGRI-01</span>
            </div>
            <p className="station-meta">
              MobileNetV3 • Express • Atlas
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

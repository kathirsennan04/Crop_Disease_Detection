import React, { useEffect, useState } from 'react';
import {
  Menu,
  Bell,
  User,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import { getBackendHealth, getAiServiceHealth } from '../services/api';
import './Header.scss';

export default function Header({ activeTab, onToggleSidebar }) {
  const [backendStatus, setBackendStatus] = useState('checking');
  const [aiStatus, setAiStatus] = useState('checking');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Station notifications (realistic operational alerts)
  const notifications = [
    {
      id: 1,
      type: 'info',
      title: 'Inference Engine Ready',
      desc: 'MobileNetV3 model loaded on CPU with 38 class outputs.',
      time: 'Online',
    },
    {
      id: 2,
      type: 'alert',
      title: 'Field Diagnostic Note',
      desc: 'Verify natural lighting and sharp focus on leaf margins for best accuracy.',
      time: 'Tip',
    },
  ];

  const tabTitles = {
    dashboard: {
      category: 'Terminal Overview',
      title: 'Agronomic Dashboard',
    },
    diagnosis: {
      category: 'Inference Workspace',
      title: 'AI Disease Diagnosis',
    },
    history: {
      category: 'Database Records',
      title: 'Diagnosis Archive',
    },
    details: {
      category: 'Pathology Record',
      title: 'Diagnosis Report Details',
    },
    settings: {
      category: 'System Telemetry',
      title: 'System Status & Preferences',
    },
  };

  const currentMeta = tabTitles[activeTab] || tabTitles.dashboard;

  const checkServices = async () => {
    setIsRefreshing(true);
    try {
      const bRes = await getBackendHealth();
      setBackendStatus(bRes?.status === 'healthy' ? 'online' : 'degraded');
    } catch {
      setBackendStatus('offline');
    }

    try {
      const aRes = await getAiServiceHealth();
      setAiStatus(aRes?.status === 'healthy' ? 'online' : 'degraded');
    } catch {
      setAiStatus('offline');
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    checkServices();
    const interval = setInterval(checkServices, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="top-header">
      <div className="header-left">
        <button
          className="mobile-hamburger-btn"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation menu"
        >
          <Menu size={18} />
        </button>

        <div className="title-group">
          <span className="page-breadcrumb">{currentMeta.category}</span>
          <h1 className="page-heading">{currentMeta.title}</h1>
        </div>
      </div>

      <div className="header-right">
        {/* Status Indicators */}
        <div className="status-group">
          <div className={`status-pill ${backendStatus}`} title={`Express API: ${backendStatus}`}>
            <span className="indicator-dot" />
            <span className="pill-label">API:</span>
            <span className="pill-value">
              {backendStatus === 'online' ? 'Connected' : backendStatus === 'checking' ? 'Checking' : 'Offline'}
            </span>
          </div>

          <div className={`status-pill ${aiStatus}`} title={`PyTorch AI: ${aiStatus}`}>
            <span className="indicator-dot" />
            <span className="pill-label">AI:</span>
            <span className="pill-value">
              {aiStatus === 'online' ? 'Active' : aiStatus === 'checking' ? 'Checking' : 'Offline'}
            </span>
          </div>
        </div>

        <button
          className="header-icon-btn"
          onClick={checkServices}
          title="Refresh connectivity"
          disabled={isRefreshing}
        >
          <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
        </button>

        {/* Notifications Icon & Popover */}
        <div className="notification-wrapper">
          <button
            className={`header-icon-btn ${showNotifications ? 'active' : ''}`}
            onClick={() => setShowNotifications(!showNotifications)}
            title="System notifications"
          >
            <Bell size={15} />
            <span className="bell-badge">2</span>
          </button>

          {showNotifications && (
            <div className="notifications-popover">
              <div className="popover-header">
                <span className="popover-title">Station Alerts</span>
                <button
                  className="close-popover"
                  onClick={() => setShowNotifications(false)}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="notifications-list">
                {notifications.map((n) => (
                  <div key={n.id} className="notification-item">
                    <div className="item-icon">
                      {n.type === 'alert' ? (
                        <AlertTriangle size={14} color="#B45309" />
                      ) : (
                        <Info size={14} color="#657747" />
                      )}
                    </div>
                    <div className="item-text">
                      <span className="item-title">{n.title}</span>
                      <p className="item-desc">{n.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile / Station Operator */}
        <div className="user-profile-badge">
          <div className="user-avatar">
            <User size={14} />
          </div>
          <div className="user-info">
            <span className="user-name">Station Operator</span>
            <span className="user-role">Dept. of Agri-Tech</span>
          </div>
        </div>
      </div>
    </header>
  );
}

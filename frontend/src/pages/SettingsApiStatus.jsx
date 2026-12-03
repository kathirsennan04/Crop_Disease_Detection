import React, { useState, useEffect } from 'react';
import {
  Server,
  Cpu,
  Database,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Terminal,
  Clock,
  ShieldCheck,
  HardDrive,
  Activity,
  Layers,
  Copy,
  Check,
  User,
  Sliders,
  Save,
} from 'lucide-react';
import {
  API_BASE_URL,
  AI_SERVICE_URL,
  getBackendHealth,
  getAiServiceHealth,
} from '../services/api';
import { HealthBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import './SettingsApiStatus.scss';

export default function SettingsApiStatus() {
  const [backendData, setBackendData] = useState(null);
  const [backendError, setBackendError] = useState(null);
  const [backendPing, setBackendPing] = useState(null);

  const [aiData, setAiData] = useState(null);
  const [aiError, setAiError] = useState(null);
  const [aiPing, setAiPing] = useState(null);

  const [checking, setChecking] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  // Station preferences stored in localStorage
  const [operatorName, setOperatorName] = useState(() => {
    return localStorage.getItem('agrivision_operator_name') || 'Er. Obula';
  });
  const [stationId, setStationId] = useState(() => {
    return localStorage.getItem('agrivision_station_id') || 'AGRI-STN-01';
  });
  const [prefSaved, setPrefSaved] = useState(false);

  const runDiagnostics = async () => {
    setChecking(true);
    setBackendError(null);
    setAiError(null);

    // 1. Check Express backend
    const t0 = performance.now();
    try {
      const res = await getBackendHealth();
      setBackendPing(Math.round(performance.now() - t0));
      setBackendData(res);
    } catch (err) {
      setBackendPing(null);
      setBackendError(err);
      setBackendData(null);
    }

    // 2. Check Python AI microservice
    const t1 = performance.now();
    try {
      const res = await getAiServiceHealth();
      setAiPing(Math.round(performance.now() - t1));
      setAiData(res);
    } catch (err) {
      setAiPing(null);
      setAiError(err);
      setAiData(null);
    }

    setChecking(false);
  };

  useEffect(() => {
    runDiagnostics();
  }, []);

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSavePreferences = (e) => {
    e.preventDefault();
    localStorage.setItem('agrivision_operator_name', operatorName);
    localStorage.setItem('agrivision_station_id', stationId);
    setPrefSaved(true);
    setTimeout(() => setPrefSaved(false), 2000);
  };

  return (
    <div className="settings-page">
      {/* Top Banner */}
      <div className="settings-header card">
        <div className="header-info">
          <h3>System Telemetry &amp; Terminal Settings</h3>
          <p>
            Real-time verification of Express gateway, MongoDB Atlas cluster, and PyTorch inference engine.
          </p>
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={runDiagnostics}
          disabled={checking}
        >
          <RefreshCw size={13} className={checking ? 'animate-spin' : ''} />
          {checking ? 'Testing Services...' : 'Run Diagnostics'}
        </button>
      </div>

      {/* Services Grid */}
      <div className="services-grid">
        {/* Card 1: Express Backend Service */}
        <div className="card service-card">
          <div className="service-card-header">
            <div className="header-left">
              <div className="service-icon-box express">
                <Server size={18} />
              </div>
              <div>
                <h4>Express Backend API</h4>
                <code className="service-url font-mono">{API_BASE_URL}</code>
              </div>
            </div>
            <HealthBadge
              status={backendData?.status === 'healthy' || backendData?.database?.status === 'connected'}
              label={backendData ? 'Connected' : 'Unavailable'}
            />
          </div>

          <div className="service-body">
            {backendError ? (
              <div className="service-error-box">
                <AlertCircle size={16} />
                <div className="err-details">
                  <strong>Service Unreachable</strong>
                  <p>{backendError.message}</p>
                </div>
              </div>
            ) : backendData ? (
              <div className="status-metrics-list">
                <div className="metric-row">
                  <span className="key">API Gateway Status:</span>
                  <span className="val">{backendData.status}</span>
                </div>
                <div className="metric-row">
                  <span className="key">MongoDB Atlas Cluster:</span>
                  <span className="val highlight-green">
                    {backendData.database?.status || 'connected'}
                  </span>
                </div>
                <div className="metric-row">
                  <span className="key">Roundtrip Latency:</span>
                  <span className="val font-mono">{backendPing !== null ? `${backendPing} ms` : 'N/A'}</span>
                </div>
                <div className="metric-row">
                  <span className="key">Asset Upload Directory:</span>
                  <span className="val font-mono">{backendData.uploadDirectory || 'uploads/'}</span>
                </div>
                <div className="metric-row">
                  <span className="key">System Timestamp:</span>
                  <span className="val">{backendData.timestamp || new Date().toISOString()}</span>
                </div>
              </div>
            ) : (
              <LoadingSpinner label="Testing Express API..." />
            )}
          </div>

          {/* Quick PowerShell Startup Command */}
          <div className="service-cmd-footer">
            <div className="cmd-header">
              <Terminal size={13} color="#657747" />
              <span>Windows PowerShell Launch Command</span>
              <button
                className="copy-btn"
                onClick={() => handleCopy('cd C:\\Users\\obula\\AgriVision\\backend; node server.js', 'backend')}
                title="Copy PowerShell command"
              >
                {copiedKey === 'backend' ? <Check size={13} color="#657747" /> : <Copy size={13} />}
              </button>
            </div>
            <pre className="cmd-box">cd C:\Users\obula\AgriVision\backend; node server.js</pre>
          </div>
        </div>

        {/* Card 2: PyTorch AI FastAPI Microservice */}
        <div className="card service-card">
          <div className="service-card-header">
            <div className="header-left">
              <div className="service-icon-box ai">
                <Cpu size={18} />
              </div>
              <div>
                <h4>PyTorch AI Engine (FastAPI)</h4>
                <code className="service-url font-mono">{AI_SERVICE_URL}</code>
              </div>
            </div>
            <HealthBadge
              status={aiData?.status === 'healthy' || aiData?.model_loaded === true}
              label={aiData?.model_loaded ? 'Model Loaded' : aiData ? 'Initialized' : 'Unavailable'}
            />
          </div>

          <div className="service-body">
            {aiError ? (
              <div className="service-error-box">
                <AlertCircle size={16} />
                <div className="err-details">
                  <strong>Microservice Unreachable</strong>
                  <p>{aiError.message}</p>
                </div>
              </div>
            ) : aiData ? (
              <div className="status-metrics-list">
                <div className="metric-row">
                  <span className="key">Weights Loaded:</span>
                  <span className="val highlight-green">
                    {aiData.model_loaded ? 'Yes (best_model.pth)' : 'No Weights'}
                  </span>
                </div>
                <div className="metric-row">
                  <span className="key">Device Architecture:</span>
                  <span className="val font-mono">{aiData.device || 'cpu'}</span>
                </div>
                <div className="metric-row">
                  <span className="key">Output Classes:</span>
                  <span className="val">{aiData.num_classes || 38} Classes</span>
                </div>
                <div className="metric-row">
                  <span className="key">Roundtrip Latency:</span>
                  <span className="val font-mono">{aiPing !== null ? `${aiPing} ms` : 'N/A'}</span>
                </div>
                <div className="metric-row">
                  <span className="key">Model Network:</span>
                  <span className="val font-mono">MobileNetV3-Small</span>
                </div>
              </div>
            ) : (
              <LoadingSpinner label="Testing PyTorch microservice..." />
            )}
          </div>

          {/* Quick PowerShell Startup Command */}
          <div className="service-cmd-footer">
            <div className="cmd-header">
              <Terminal size={13} color="#657747" />
              <span>Windows PowerShell Launch Command</span>
              <button
                className="copy-btn"
                onClick={() =>
                  handleCopy(
                    'cd C:\\Users\\obula\\AgriVision\\ai-model; python -m uvicorn api:app --host 127.0.0.1 --port 8000',
                    'ai'
                  )
                }
                title="Copy PowerShell command"
              >
                {copiedKey === 'ai' ? <Check size={13} color="#657747" /> : <Copy size={13} />}
              </button>
            </div>
            <pre className="cmd-box">
              cd C:\Users\obula\AgriVision\ai-model; python -m uvicorn api:app --host 127.0.0.1 --port 8000
            </pre>
          </div>
        </div>
      </div>

      {/* Preferences & Local Configuration Grid */}
      <div className="bottom-settings-grid">
        {/* Basic Station Preferences Card */}
        <div className="card station-prefs-card">
          <div className="card-top-line">
            <Sliders size={16} color="#657747" />
            <h4>Terminal Operator Preferences</h4>
          </div>
          <p className="card-desc">
            Local operator metadata stored in browser storage for session labeling.
          </p>

          <form onSubmit={handleSavePreferences} className="prefs-form">
            <div className="form-group">
              <label htmlFor="opName">Lead Operator / Researcher:</label>
              <input
                id="opName"
                type="text"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                placeholder="e.g. Er. Obula"
              />
            </div>

            <div className="form-group">
              <label htmlFor="stId">Field Station Identifier:</label>
              <input
                id="stId"
                type="text"
                value={stationId}
                onChange={(e) => setStationId(e.target.value)}
                placeholder="e.g. AGRI-STN-01"
              />
            </div>

            <div className="form-action-row">
              <button type="submit" className="btn btn-primary btn-sm">
                <Save size={13} />
                Save Preferences
              </button>
              {prefSaved && <span className="save-confirm">Saved successfully!</span>}
            </div>
          </form>
        </div>

        {/* Environment Config Info Card */}
        <div className="card env-config-card">
          <div className="card-top-line">
            <ShieldCheck size={16} color="#657747" />
            <h4>Client Environment Parameters</h4>
          </div>
          <p className="card-desc">
            Environment definitions loaded via <code>frontend/.env</code> without exposing backend secrets.
          </p>

          <div className="config-table">
            <div className="config-row">
              <span className="key">VITE_API_BASE_URL:</span>
              <code className="val font-mono">{API_BASE_URL}</code>
            </div>
            <div className="config-row">
              <span className="key">VITE_AI_SERVICE_URL:</span>
              <code className="val font-mono">{AI_SERVICE_URL}</code>
            </div>
            <div className="config-row">
              <span className="key">Permitted Foliar Formats:</span>
              <span className="val">image/jpeg, image/png, image/webp</span>
            </div>
            <div className="config-row">
              <span className="key">Payload Threshold:</span>
              <span className="val">5.0 MB (Enforced on client &amp; Multer)</span>
            </div>
            <div className="config-row">
              <span className="key">Database Isolation:</span>
              <span className="val highlight-green">MongoDB Atlas secured behind Express</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

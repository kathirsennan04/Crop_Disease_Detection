import React, { useState, useEffect } from 'react';
import {
  ScanEye,
  FileText,
  Cpu,
  Database,
  ArrowRight,
  AlertTriangle,
  Sprout,
  CheckCircle2,
  Calendar,
  Layers,
  Activity,
  Plus,
  Eye,
  Server,
} from 'lucide-react';
import { getDiagnoses, getBackendHealth, getAiServiceHealth, getImageUrl } from '../services/api';
import { SeverityBadge, SourceBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import './Dashboard.scss';

export default function Dashboard({ onNavigate, onSelectDiagnosis }) {
  const [diagnoses, setDiagnoses] = useState([]);
  const [backendHealth, setBackendHealth] = useState(null);
  const [aiHealth, setAiHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboardData = async () => {
    setLoading(true);
    setError(null);

    try {
      const [diagRes, backRes, aiRes] = await Promise.allSettled([
        getDiagnoses(),
        getBackendHealth(),
        getAiServiceHealth(),
      ]);

      if (diagRes.status === 'fulfilled') {
        setDiagnoses(diagRes.value?.data || []);
      } else {
        setError(diagRes.reason);
      }

      if (backRes.status === 'fulfilled') {
        setBackendHealth(backRes.value);
      }

      if (aiRes.status === 'fulfilled') {
        setAiHealth(aiRes.value);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Compute metrics strictly from real database items (never fabricate)
  const totalCount = diagnoses.length;
  const healthyCount = diagnoses.filter(d => (d.predictedDisease || '').toLowerCase().includes('healthy')).length;
  const diseasedCount = totalCount - healthyCount;
  const testRecordCount = diagnoses.filter(d => d.source !== 'ai_model' && d.isTestRecord !== false).length;
  const aiInferredCount = totalCount - testRecordCount;

  // Real crop distribution breakdown
  const cropCounts = diagnoses.reduce((acc, curr) => {
    const crop = curr.cropName || 'Unspecified';
    acc[crop] = (acc[crop] || 0) + 1;
    return acc;
  }, {});

  const cropDistribution = Object.entries(cropCounts).map(([crop, count]) => ({
    crop,
    count,
    percentage: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
  }));

  // Real confidence distribution
  const highConfidence = diagnoses.filter(d => (d.confidence || 0) >= 80).length;
  const moderateConfidence = diagnoses.filter(d => (d.confidence || 0) >= 50 && (d.confidence || 0) < 80).length;
  const lowConfidence = diagnoses.filter(d => (d.confidence || 0) < 50).length;

  const recentList = diagnoses.slice(0, 5);

  return (
    <div className="dashboard-page">
      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {/* Welcome Banner */}
      <div className="welcome-banner card">
        <div className="welcome-content">
          <div className="system-tag">
            <Sprout size={13} />
            <span>AGRI-TECH RESEARCH TERMINAL</span>
          </div>
          <h2>Crop Disease Surveillance &amp; Advisory</h2>
          <p>
            Real-time pathological evaluation of foliar symptoms utilizing deep neural inference (MobileNetV3) with persistent MongoDB record tracking.
          </p>
        </div>
        <div className="welcome-action">
          <button
            className="btn btn-primary"
            onClick={() => onNavigate('diagnosis')}
          >
            <Plus size={16} />
            New Diagnosis
          </button>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="kpi-grid">
        <div className="kpi-card card">
          <div className="kpi-header">
            <span className="kpi-title">Total Records</span>
            <div className="kpi-icon-wrap neutral">
              <FileText size={16} />
            </div>
          </div>
          <div className="kpi-value">{loading ? '...' : totalCount}</div>
          <div className="kpi-caption">Indexed in MongoDB Atlas</div>
        </div>

        <div className="kpi-card card">
          <div className="kpi-header">
            <span className="kpi-title">Healthy Tissue</span>
            <div className="kpi-icon-wrap olive">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="kpi-value">{loading ? '...' : healthyCount}</div>
          <div className="kpi-caption">
            {totalCount > 0 ? `${Math.round((healthyCount / totalCount) * 100)}% of logged samples` : 'No samples logged'}
          </div>
        </div>

        <div className="kpi-card card">
          <div className="kpi-header">
            <span className="kpi-title">Pathology Alerts</span>
            <div className="kpi-icon-wrap red">
              <AlertTriangle size={16} />
            </div>
          </div>
          <div className="kpi-value">{loading ? '...' : diseasedCount}</div>
          <div className="kpi-caption">Diseased foliar specimens</div>
        </div>

        <div className="kpi-card card">
          <div className="kpi-header">
            <span className="kpi-title">AI Inferred</span>
            <div className="kpi-icon-wrap sage">
              <Cpu size={16} />
            </div>
          </div>
          <div className="kpi-value">{loading ? '...' : aiInferredCount}</div>
          <div className="kpi-caption">
            {testRecordCount > 0 ? `${testRecordCount} test / baseline records` : 'All records AI verified'}
          </div>
        </div>
      </div>

      {/* Real Crop Distribution & System Readiness Strip */}
      <div className="distribution-row">
        {/* Real Crop Diagnosis Activity */}
        <div className="distribution-card card">
          <div className="card-heading-row">
            <div>
              <h3>Crop Pathology Distribution</h3>
              <p>Breakdown based on actual {totalCount} records stored in database</p>
            </div>
            <span className="sample-badge">{totalCount} Total Samples</span>
          </div>

          {totalCount === 0 ? (
            <div className="no-data-notice">
              <Sprout size={20} color="#8D9588" />
              <span>No crop records available to compute distribution.</span>
            </div>
          ) : (
            <div className="crop-bars-list">
              {cropDistribution.map((item) => (
                <div key={item.crop} className="crop-bar-item">
                  <div className="crop-meta-line">
                    <span className="crop-label">{item.crop}</span>
                    <span className="crop-count">{item.count} samples ({item.percentage}%)</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill olive"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}

              {/* Confidence Quality Breakdown */}
              <div className="confidence-breakdown-box">
                <span className="breakdown-title">Confidence Tiering (Actual Predictions)</span>
                <div className="tiers-grid">
                  <div className="tier-col">
                    <span className="tier-tag">High (≥80%)</span>
                    <strong>{highConfidence}</strong>
                  </div>
                  <div className="tier-col">
                    <span className="tier-tag">Moderate (50-79%)</span>
                    <strong>{moderateConfidence}</strong>
                  </div>
                  <div className="tier-col">
                    <span className="tier-tag">Low / Uncertain (&lt;50%)</span>
                    <strong>{lowConfidence}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* System Connectivity Overview */}
        <div className="system-status-card card">
          <div className="card-heading-row">
            <div>
              <h3>System Telemetry</h3>
              <p>Operational health of backend and AI endpoints</p>
            </div>
            <Activity size={16} color="#657747" />
          </div>

          <div className="telemetry-list">
            <div className="telemetry-item">
              <div className="telemetry-info">
                <Server size={15} className="telemetry-icon" />
                <div>
                  <span className="service-name">Express API Gateway</span>
                  <span className="service-endpoint">http://localhost:5000</span>
                </div>
              </div>
              <span className={`status-tag ${backendHealth?.status === 'healthy' ? 'online' : 'checking'}`}>
                {backendHealth?.status === 'healthy' ? 'Active' : 'Checking'}
              </span>
            </div>

            <div className="telemetry-item">
              <div className="telemetry-info">
                <Database size={15} className="telemetry-icon" />
                <div>
                  <span className="service-name">MongoDB Atlas</span>
                  <span className="service-endpoint">agrivision cluster</span>
                </div>
              </div>
              <span className={`status-tag ${backendHealth?.database?.status === 'connected' ? 'online' : 'checking'}`}>
                {backendHealth?.database?.status || 'Checking'}
              </span>
            </div>

            <div className="telemetry-item">
              <div className="telemetry-info">
                <Cpu size={15} className="telemetry-icon" />
                <div>
                  <span className="service-name">PyTorch FastAPI Engine</span>
                  <span className="service-endpoint">MobileNetV3 (38 classes)</span>
                </div>
              </div>
              <span className={`status-tag ${aiHealth?.model_loaded ? 'online' : 'checking'}`}>
                {aiHealth?.model_loaded ? 'Model Loaded' : 'Checking'}
              </span>
            </div>
          </div>

          <div className="hardware-note">
            Inference model execution occurs on local CPU with preprocessed tensor scaling (224×224). All records persist securely in Atlas.
          </div>
        </div>
      </div>

      {/* Recent Diagnoses Table */}
      <div className="recent-card card">
        <div className="card-heading-row">
          <div>
            <h3>Recent Diagnostic Inferences</h3>
            <p>Chronological records fetched from MongoDB collection</p>
          </div>
          {totalCount > 5 && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('history')}
            >
              Browse All ({totalCount}) <ArrowRight size={13} />
            </button>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Fetching diagnosis logs from MongoDB..." />
        ) : recentList.length === 0 ? (
          <EmptyState
            title="No Diagnosis Records in Database"
            description="Upload a foliar image in the AI Disease Diagnosis module to generate the first pathological log."
            actionLabel="Scan Leaf Sample"
            onAction={() => onNavigate('diagnosis')}
          />
        ) : (
          <div className="table-responsive">
            <table className="recent-table">
              <thead>
                <tr>
                  <th>Foliar Sample</th>
                  <th>Crop &amp; Disease Class</th>
                  <th>Confidence</th>
                  <th>Classification Type</th>
                  <th>Severity</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {recentList.map((item) => {
                  const id = item._id || item.id;
                  const imgUrl = getImageUrl(item.imagePath);
                  const formattedDate = item.createdAt
                    ? new Date(item.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'N/A';

                  return (
                    <tr key={id}>
                      <td className="thumbnail-cell">
                        <div className="sample-thumbnail">
                          {imgUrl ? (
                            <img
                              src={imgUrl}
                              alt={item.cropName || 'Sample'}
                              onError={(e) => {
                                e.target.onerror = null;
                                e.target.style.display = 'none';
                              }}
                            />
                          ) : (
                            <Sprout size={16} color="#657747" />
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="crop-cell">
                          <span className="crop-name">{item.cropName || 'Unspecified'}</span>
                          <span className="disease-name">{item.predictedDisease}</span>
                          <span className="date-stamp">{formattedDate}</span>
                        </div>
                      </td>
                      <td>
                        <div className="confidence-chip">
                          {Number(item.confidence || 0).toFixed(1)}%
                        </div>
                      </td>
                      <td>
                        <SourceBadge source={item.source} isTestRecord={item.isTestRecord} />
                      </td>
                      <td>
                        <SeverityBadge severity={item.severity} />
                      </td>
                      <td className="text-right">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            if (onSelectDiagnosis) onSelectDiagnosis(id);
                            onNavigate('details');
                          }}
                          title="Inspect diagnosis report"
                        >
                          <Eye size={13} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

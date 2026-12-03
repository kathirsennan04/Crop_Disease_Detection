import React from 'react';

export function SeverityBadge({ severity }) {
  const normalized = (severity || 'unknown').toLowerCase();

  switch (normalized) {
    case 'low':
      return <span className="badge badge-success">Low Severity</span>;
    case 'medium':
      return <span className="badge badge-warning">Moderate Severity</span>;
    case 'high':
      return <span className="badge badge-danger">High Severity</span>;
    case 'critical':
      return <span className="badge badge-danger">Severe Alert</span>;
    case 'healthy':
      return <span className="badge badge-success">Healthy Tissue</span>;
    case 'unknown':
    default:
      return <span className="badge badge-neutral" title="Severity not evaluated by model">Unassessed</span>;
  }
}

export function SourceBadge({ source, isTestRecord }) {
  if (source === 'ai_model' || isTestRecord === false) {
    return (
      <span className="badge badge-success" title="Verified prediction from deep learning classification model">
        AI Inferred
      </span>
    );
  }
  return (
    <span className="badge badge-neutral" title="Baseline integration test record">
      Test Record
    </span>
  );
}

export function HealthBadge({ status, label }) {
  const isHealthy = status === 'healthy' || status === 'connected' || status === true;
  return (
    <span className={`badge ${isHealthy ? 'badge-success' : 'badge-danger'}`}>
      <span style={{
        display: 'inline-block',
        width: '5px',
        height: '5px',
        borderRadius: '50%',
        backgroundColor: isHealthy ? '#657747' : '#A84234'
      }} />
      {label || (isHealthy ? 'Operational' : 'Unavailable')}
    </span>
  );
}

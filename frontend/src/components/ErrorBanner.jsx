import React from 'react';
import { AlertCircle, X, Terminal, Cpu } from 'lucide-react';

export default function ErrorBanner({ error, onDismiss }) {
  if (!error) return null;

  const message = typeof error === 'string' ? error : error.message || 'An error occurred';
  const isUntrained = error.data?.error === 'model_not_trained' || message.includes('model_not_trained') || message.includes('best_model.pth');
  const isConnection = error.isNetworkError || message.includes('Connection refused') || message.includes('ECONNREFUSED');

  return (
    <div style={{
      backgroundColor: '#FDF2F0',
      border: '1px solid #F8C8C3',
      borderRadius: '6px',
      padding: '0.85rem 1rem',
      marginBottom: '1.25rem',
      display: 'flex',
      gap: '0.75rem',
      alignItems: 'flex-start',
    }}>
      <div style={{ color: '#A84234', flexShrink: 0, marginTop: '2px' }}>
        {isUntrained ? <Cpu size={18} /> : <AlertCircle size={18} />}
      </div>

      <div style={{ flex: 1 }}>
        <h4 style={{ color: '#82271D', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.2rem' }}>
          {isUntrained ? 'AI Model Untrained' : isConnection ? 'Service Connectivity Alert' : 'Operational Error'}
        </h4>
        <p style={{ color: '#A84234', fontSize: '0.825rem', lineHeight: 1.4 }}>
          {message}
        </p>

        {isUntrained && (
          <div style={{
            marginTop: '0.65rem',
            backgroundColor: '#FFFFFF',
            padding: '0.5rem 0.75rem',
            borderRadius: '4px',
            border: '1px solid #F8C8C3',
            fontSize: '0.775rem',
            color: '#4B5563'
          }}>
            <p style={{ fontWeight: 600, color: '#292E27', marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Terminal size={13} color="#657747" /> Train model in Windows PowerShell:
            </p>
            <code style={{ color: '#526139', fontFamily: 'monospace', fontWeight: 600 }}>
              cd C:\Users\obula\AgriVision\ai-model; python train.py
            </code>
          </div>
        )}

        {isConnection && (
          <div style={{
            marginTop: '0.65rem',
            backgroundColor: '#FFFFFF',
            padding: '0.5rem 0.75rem',
            borderRadius: '4px',
            border: '1px solid #F8C8C3',
            fontSize: '0.775rem',
            color: '#4B5563'
          }}>
            <p style={{ fontWeight: 600, color: '#292E27', marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Terminal size={13} color="#657747" /> Service start commands:
            </p>
            <code style={{ color: '#526139', fontFamily: 'monospace', display: 'block', marginBottom: '2px' }}>
              cd C:\Users\obula\AgriVision\backend; node server.js
            </code>
            <code style={{ color: '#526139', fontFamily: 'monospace', display: 'block' }}>
              cd C:\Users\obula\AgriVision\ai-model; python -m uvicorn api:app --port 8000
            </code>
          </div>
        )}
      </div>

      {onDismiss && (
        <button
          onClick={onDismiss}
          style={{
            color: '#82271D',
            padding: '2px',
            borderRadius: '4px',
            lineHeight: 1,
            cursor: 'pointer'
          }}
          title="Dismiss alert"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

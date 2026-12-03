import React from 'react';
import { Sprout } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Sprout,
  title = 'No Records Found',
  description = 'There are currently no items to display.',
  actionLabel,
  onAction,
}) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '3rem 1.5rem',
      textAlign: 'center',
      backgroundColor: '#FFFFFF',
      borderRadius: '6px',
      border: '1px dashed #D5D3C7',
      gap: '0.85rem',
      maxWidth: '480px',
      margin: '1.5rem auto'
    }}>
      <div style={{
        width: '44px',
        height: '44px',
        borderRadius: '6px',
        backgroundColor: '#EFF2EA',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#657747'
      }}>
        <Icon size={22} />
      </div>

      <div>
        <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#292E27', marginBottom: '0.25rem' }}>{title}</h3>
        <p style={{ fontSize: '0.825rem', color: '#6C7467', maxWidth: '360px', margin: '0 auto', lineHeight: 1.45 }}>
          {description}
        </p>
      </div>

      {actionLabel && onAction && (
        <button className="btn btn-primary btn-sm" onClick={onAction} style={{ marginTop: '0.25rem' }}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

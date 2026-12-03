import React from 'react';
import { Trash2, AlertTriangle, X } from 'lucide-react';

export default function DeleteModal({ isOpen, item, onConfirm, onCancel, isDeleting }) {
  if (!isOpen || !item) return null;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(41, 46, 39, 0.45)',
      backdropFilter: 'blur(2px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '1rem'
    }}>
      <div style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '6px',
        border: '1px solid #E5E4DA',
        maxWidth: '420px',
        width: '100%',
        padding: '1.5rem',
        boxShadow: '0 8px 16px rgba(41, 46, 39, 0.1)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.85rem' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '4px',
            backgroundColor: '#FDF2F0',
            color: '#A84234',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <AlertTriangle size={18} />
          </div>
          <button onClick={onCancel} style={{ color: '#8D9588', padding: '2px' }}>
            <X size={16} />
          </button>
        </div>

        <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#292E27', marginBottom: '0.4rem' }}>
          Delete Diagnosis Record?
        </h3>
        <p style={{ fontSize: '0.825rem', color: '#6C7467', lineHeight: 1.45, marginBottom: '1.25rem' }}>
          Are you sure you want to permanently delete the diagnosis for <strong>{item.cropName}</strong> (<em>{item.predictedDisease}</em>)? This record will be removed from MongoDB Atlas.
        </p>

        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onCancel}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => onConfirm(item._id || item.id)}
            disabled={isDeleting}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <Trash2 size={13} />
            {isDeleting ? 'Deleting...' : 'Delete Permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}

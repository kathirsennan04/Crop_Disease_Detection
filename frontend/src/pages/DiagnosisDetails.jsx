import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Calendar,
  Trash2,
  Sprout,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Clock,
  Shield,
  ExternalLink,
  Cpu,
  Share2,
  Plus,
} from 'lucide-react';
import { getDiagnosisById, deleteDiagnosis, getImageUrl } from '../services/api';
import { SeverityBadge, SourceBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import DeleteModal from '../components/DeleteModal';
import './DiagnosisDetails.scss';

export default function DiagnosisDetails({ diagnosisId, onBack, onNavigate }) {
  const [diagnosis, setDiagnosis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Deletion modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!diagnosisId) {
      setError(new Error('No diagnosis record selected.'));
      setLoading(false);
      return;
    }

    const fetchDetails = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getDiagnosisById(diagnosisId);
        if (res && res.data) {
          setDiagnosis(res.data);
        } else {
          throw new Error('Diagnosis record data was not found.');
        }
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [diagnosisId]);

  const handleDeleteConfirm = async (id) => {
    setIsDeleting(true);
    try {
      await deleteDiagnosis(id);
      setShowDeleteModal(false);
      if (onNavigate) {
        onNavigate('history');
      } else if (onBack) {
        onBack();
      }
    } catch (err) {
      setError(err);
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="details-page">
        <LoadingSpinner label="Fetching pathology record from MongoDB Atlas..." />
      </div>
    );
  }

  if (error || !diagnosis) {
    return (
      <div className="details-page">
        <button className="btn btn-secondary btn-sm back-nav-btn" onClick={onBack}>
          <ArrowLeft size={14} /> Back to Archive
        </button>
        <ErrorBanner error={error || new Error('Diagnosis record not found.')} />
      </div>
    );
  }

  const imgUrl = getImageUrl(diagnosis.imagePath);
  const dateFormatted = diagnosis.createdAt
    ? new Date(diagnosis.createdAt).toLocaleString(undefined, {
        dateStyle: 'full',
        timeStyle: 'medium',
      })
    : 'Not Recorded';

  const isLowConfidence = (diagnosis.confidence || 0) < 60;

  return (
    <div className="details-page">
      {/* Top Action Header */}
      <div className="details-nav-bar">
        <button className="btn btn-secondary btn-sm back-nav-btn" onClick={onBack}>
          <ArrowLeft size={14} /> Back to Archive
        </button>

        <div className="actions-right">
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate && onNavigate('diagnosis')}
          >
            <Plus size={14} /> Start New Diagnosis
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => setShowDeleteModal(true)}
          >
            <Trash2 size={14} /> Delete Record
          </button>
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {/* Main Details Grid */}
      <div className="details-grid">
        {/* Left Column: Foliar Specimen Photograph */}
        <div className="card image-display-card">
          <div className="image-frame">
            {imgUrl ? (
              <img
                src={imgUrl}
                alt={diagnosis.cropName || 'Diagnosed Leaf'}
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.style.display = 'none';
                }}
              />
            ) : (
              <div className="placeholder-box">
                <Sprout size={36} color="#657747" />
                <span>No foliar image preserved</span>
              </div>
            )}
          </div>

          <div className="image-footer-meta">
            <span className="file-path-label">Server Asset Location:</span>
            <code className="path-code font-mono">{diagnosis.imagePath || 'N/A'}</code>
          </div>
        </div>

        {/* Right Column: Complete Pathology Breakdown */}
        <div className="card report-data-card">
          <div className="report-badges">
            <SourceBadge source={diagnosis.source} isTestRecord={diagnosis.isTestRecord} />
            <SeverityBadge severity={diagnosis.severity} />
          </div>

          <div className="report-title-section">
            <span className="crop-tag">{diagnosis.cropName || 'Unspecified Crop Species'}</span>
            <h2 className="disease-heading">{diagnosis.predictedDisease}</h2>
            <div className="timestamp-badge">
              <Calendar size={13} />
              <span>{dateFormatted}</span>
            </div>
          </div>

          {/* Softmax Confidence Meter */}
          <div className="confidence-metric-panel">
            <div className="gauge-header">
              <span className="gauge-label">Softmax Confidence Score</span>
              <span className="gauge-val">{Number(diagnosis.confidence || 0).toFixed(2)}%</span>
            </div>
            <div className="gauge-track">
              <div
                className="gauge-fill"
                style={{
                  width: `${Math.min(Math.max(diagnosis.confidence || 0, 0), 100)}%`,
                  backgroundColor:
                    diagnosis.confidence >= 80 ? '#657747' : diagnosis.confidence >= 50 ? '#B45309' : '#A84234',
                }}
              />
            </div>
          </div>

          {/* Model Uncertainty Warning */}
          {isLowConfidence && (
            <div className="uncertainty-alert-box">
              <AlertTriangle size={15} color="#B45309" />
              <div>
                <strong>Low Classification Confidence:</strong> Prediction score is below 60%. Foliar features may be obscured by lighting glare or outside trained PlantVillage classes.
              </div>
            </div>
          )}

          {/* Database Specs */}
          <div className="specs-list">
            <div className="spec-row">
              <span className="spec-key">Database ObjectId:</span>
              <span className="spec-val font-mono">{diagnosis._id || diagnosis.id}</span>
            </div>
            <div className="spec-row">
              <span className="spec-key">Assessed Foliar Severity:</span>
              <span className="spec-val">
                {diagnosis.severity && diagnosis.severity !== 'unknown'
                  ? diagnosis.severity
                  : 'Unassessed by classifier'}
              </span>
            </div>
            <div className="spec-row">
              <span className="spec-key">Diagnostic Provenance:</span>
              <span className="spec-val font-mono">{diagnosis.source || 'ai_model'}</span>
            </div>
            {diagnosis.notes && (
              <div className="spec-row">
                <span className="spec-key">Inference Notes:</span>
                <span className="spec-val">{diagnosis.notes}</span>
              </div>
            )}
          </div>

          {/* Treatment Advisory Protocol */}
          <div className="treatment-recommendation-panel">
            <div className="panel-header">
              <FileText size={15} color="#657747" />
              <h4>Agronomic Treatment Protocol</h4>
            </div>
            <div className="panel-content">
              {diagnosis.treatmentRecommendation ? (
                <p>{diagnosis.treatmentRecommendation}</p>
              ) : (
                <p className="no-treatment">
                  No treatment recommendation registered for this condition in the local database.
                </p>
              )}
            </div>
          </div>

          {/* Limitations Notice */}
          <div className="limitations-notice">
            <strong>Model Limitation Statement:</strong> MobileNetV3 deep learning classification is trained on calibrated foliar datasets. Severity evaluations and field treatment strategies should be cross-verified with local agronomy extension agents.
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteModal
        isOpen={showDeleteModal}
        item={diagnosis}
        isDeleting={isDeleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileImage,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Trash2,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Zap,
  Info,
  Layers,
  ArrowRight,
  Sprout,
  Image as ImageIcon,
} from 'lucide-react';
import { analyzeLeafImage, getImageUrl } from '../services/api';
import { SeverityBadge, SourceBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import './DiseaseDiagnosis.scss';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function DiseaseDiagnosis({ onSelectDiagnosis, onNavigate }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [result, setResult] = useState(null);
  const [selectedCropFilter, setSelectedCropFilter] = useState('auto');

  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);

  const handleValidateAndSetFile = (file) => {
    setValidationError('');
    setApiError(null);
    setResult(null);

    if (!file) return;

    // Validate MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setValidationError('Unsupported format. Please select a genuine JPEG, PNG, or WebP leaf image.');
      return;
    }

    // Validate 5 MB limit
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
      setValidationError(`File size (${sizeMB} MB) exceeds the 5.0 MB limit. Please compress or crop the photo.`);
      return;
    }

    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleValidateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleValidateAndSetFile(e.target.files[0]);
    }
  };

  const handleClearSelection = () => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setValidationError('');
    setApiError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (replaceInputRef.current) replaceInputRef.current.value = '';
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;

    setIsAnalyzing(true);
    setApiError(null);
    setResult(null);

    try {
      const res = await analyzeLeafImage(selectedFile);
      if (res.success && res.data) {
        setResult(res.data);
      } else {
        throw new Error(res.message || 'Analysis did not return diagnostic data.');
      }
    } catch (err) {
      setApiError(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const isLowConfidence = result && (result.confidence || 0) < 60;

  return (
    <div className="disease-diagnosis-page">
      <ErrorBanner error={apiError} onDismiss={() => setApiError(null)} />

      {/* Main Analysis Workspace */}
      <div className="workspace-grid">
        {/* Left Card: Input & Foliar Image Upload */}
        <div className="card upload-workspace-card">
          <div className="card-top">
            <div className="title-row">
              <h3>Foliar Sample Inspection</h3>
              <span className="spec-badge">MobileNetV3 Pipeline</span>
            </div>
            <p>Upload a high-resolution foliar photograph for deep learning feature extraction</p>
          </div>

          {/* Target Crop Selection */}
          <div className="crop-selector-row">
            <label htmlFor="cropSelect" className="selector-label">Target Model Scope:</label>
            <select
              id="cropSelect"
              value={selectedCropFilter}
              onChange={(e) => setSelectedCropFilter(e.target.value)}
              className="crop-select-input"
            >
              <option value="auto">Auto-detect (Current weights: Tomato)</option>
              <option value="tomato">Tomato (10 Supported Pathology Classes)</option>
            </select>
            <span className="crop-scope-hint">
              Active model currently trained on PlantVillage <code>Tomato</code> classes.
            </span>
          </div>

          {/* Drag & Drop Area */}
          {!selectedFile ? (
            <div
              className={`dropzone ${isDragging ? 'dragging' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileInputChange}
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
              />

              <div className="dropzone-icon">
                <UploadCloud size={32} />
              </div>

              <div className="dropzone-text">
                <p className="primary-text">
                  <strong>Click to select leaf image</strong> or drag and drop here
                </p>
                <p className="secondary-text">JPEG, PNG, or WebP • Max 5.0 MB payload</p>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              >
                Browse Files
              </button>
            </div>
          ) : (
            /* Selected File Preview Box with Replace & Remove */
            <div className="preview-container">
              <input
                type="file"
                ref={replaceInputRef}
                onChange={handleFileInputChange}
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
              />

              <div className="preview-image-box">
                <img src={previewUrl} alt="Leaf Preview" />
                
                {/* Floating Preview Controls */}
                <div className="preview-actions-overlay">
                  <button
                    className="action-pill replace"
                    onClick={() => replaceInputRef.current?.click()}
                    disabled={isAnalyzing}
                    title="Replace image with another file"
                  >
                    <RefreshCw size={13} />
                    Replace
                  </button>
                  <button
                    className="action-pill remove"
                    onClick={handleClearSelection}
                    disabled={isAnalyzing}
                    title="Remove selected image"
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>
              </div>

              {/* File Metadata Bar */}
              <div className="file-metadata-bar">
                <div className="meta-details">
                  <FileImage size={16} className="file-icon" />
                  <div className="text-col">
                    <span className="file-name">{selectedFile.name}</span>
                    <span className="file-size">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • {selectedFile.type}
                    </span>
                  </div>
                </div>

                {!result && (
                  <button
                    className="btn btn-primary"
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                  >
                    {isAnalyzing ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        Inference in Progress...
                      </>
                    ) : (
                      <>
                        <Zap size={14} />
                        Analyze Image
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Validation Feedback */}
          {validationError && (
            <div className="validation-error-alert">
              <AlertCircle size={16} />
              <span>{validationError}</span>
            </div>
          )}

          {/* Scientific Photography Guidelines */}
          <div className="photography-guidelines">
            <span className="guidelines-heading">Foliar Specimen Protocol</span>
            <ul>
              <li>Center the affected leaf area under uniform, non-glare daylight.</li>
              <li>Avoid high optical blur; ensure sharp focus on lesion margins and necrotic spots.</li>
              <li>Exclude fingers, soil, and extraneous vegetation from the frame.</li>
            </ul>
          </div>
        </div>

        {/* Right Card: Pathology Diagnosis Results */}
        <div className="card result-workspace-card">
          <div className="card-top">
            <div className="title-row">
              <h3>Pathological Diagnosis</h3>
              <span className="spec-badge">PyTorch Inference</span>
            </div>
            <p>Classification certainty, disease taxonomy, and agronomic management advice</p>
          </div>

          {isAnalyzing ? (
            <div className="analyzing-state">
              <div className="state-icon-box">
                <Cpu size={32} className="animate-spin" />
              </div>
              <h4>Executing MobileNetV3 Feature Extraction</h4>
              <p>
                Rescaling foliar tensor to 224×224 and calculating Softmax classification probabilities across trained classes...
              </p>
              <LoadingSpinner />
            </div>
          ) : result ? (
            <div className="result-content">
              {/* Classification Card */}
              <div className="prediction-box">
                <div className="badges-line">
                  <SourceBadge source={result.source} isTestRecord={result.isTestRecord} />
                  <SeverityBadge severity={result.severity} />
                </div>

                <div className="disease-info">
                  <span className="crop-tag">{result.cropName || 'Identified Crop'}</span>
                  <h2 className="disease-title">{result.predictedDisease}</h2>
                </div>

                {/* Softmax Confidence Meter */}
                <div className="confidence-meter-group">
                  <div className="meter-label-row">
                    <span className="meter-label">Model Softmax Confidence</span>
                    <strong className="meter-value">{Number(result.confidence || 0).toFixed(2)}%</strong>
                  </div>
                  <div className="meter-track">
                    <div
                      className="meter-bar"
                      style={{
                        width: `${Math.min(Math.max(result.confidence || 0, 0), 100)}%`,
                        backgroundColor:
                          result.confidence >= 80 ? '#657747' : result.confidence >= 50 ? '#B45309' : '#A84234',
                      }}
                    />
                  </div>
                </div>

                {/* Uncertainty Alert if confidence < 60% */}
                {isLowConfidence && (
                  <div className="uncertainty-warning">
                    <AlertTriangle size={15} color="#B45309" />
                    <div>
                      <strong>Low Confidence Warning (&lt;60%)</strong>
                      <p>
                        The neural network classification score is below typical diagnostic thresholds. Field examination or re-imaging under diffuse lighting is recommended.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Metadata Breakdown */}
              <div className="metadata-spec-table">
                <div className="spec-item">
                  <span className="spec-k">Record ObjectId:</span>
                  <span className="spec-v font-mono">{result._id || result.id || 'N/A'}</span>
                </div>
                <div className="spec-item">
                  <span className="spec-k">Foliar Tissue Severity:</span>
                  <span className="spec-v">
                    {result.severity && result.severity !== 'unknown'
                      ? result.severity
                      : 'Unassessed (Model performs categorical classification only)'}
                  </span>
                </div>
                <div className="spec-item">
                  <span className="spec-k">Diagnostic Origin:</span>
                  <span className="spec-v font-mono">{result.source || 'ai_model'}</span>
                </div>
              </div>

              {/* Agronomic Treatment Advisory */}
              <div className="treatment-advisory-box">
                <div className="advisory-title-row">
                  <Info size={15} color="#657747" />
                  <h4>Agronomic Management Advisory</h4>
                </div>
                <div className="advisory-body">
                  {result.treatmentRecommendation ? (
                    <p>{result.treatmentRecommendation}</p>
                  ) : (
                    <p className="no-treatment">
                      No treatment entry registered for this condition in the local database. Consult a certified agronomic extension service.
                    </p>
                  )}
                </div>
              </div>

              {/* Model Scope Limitation Note */}
              <div className="model-limitation-box">
                <strong>Model Limitation Notice:</strong> Model weights are trained specifically on PlantVillage foliar benchmarks. Unusual environmental lighting or non-foliar tissue may produce anomalous classification scores.
              </div>

              {/* Action Buttons */}
              <div className="result-actions-row">
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={handleClearSelection}
                >
                  <RefreshCw size={13} />
                  New Diagnosis
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    if (onSelectDiagnosis) onSelectDiagnosis(result._id || result.id);
                    onNavigate('details');
                  }}
                >
                  Inspect Full Details
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          ) : (
            /* Awaiting Input State */
            <div className="awaiting-state">
              <div className="state-icon-box">
                <ImageIcon size={26} color="#8D9588" />
              </div>
              <h4>No Active Specimen</h4>
              <p>
                Select or drop a foliar photograph on the left panel, then click <strong>Analyze Image</strong> to run the PyTorch pathology pipeline.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

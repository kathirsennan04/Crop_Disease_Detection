import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  Trash2,
  Eye,
  RefreshCw,
  Sprout,
  Calendar,
  AlertCircle,
  FileText,
  SlidersHorizontal,
  ArrowUpDown,
} from 'lucide-react';
import { getDiagnoses, deleteDiagnosis, getImageUrl } from '../services/api';
import { SeverityBadge, SourceBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import DeleteModal from '../components/DeleteModal';
import './DiagnosisHistory.scss';

export default function DiagnosisHistory({ onSelectDiagnosis, onNavigate }) {
  const [diagnoses, setDiagnoses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all'); // all | ai_model | test_record
  const [sortOrder, setSortOrder] = useState('newest'); // newest | oldest

  // Deletion modal state
  const [itemToDelete, setItemToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getDiagnoses();
      if (res && res.data) {
        setDiagnoses(res.data);
      } else {
        setDiagnoses([]);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleDeleteConfirm = async (id) => {
    setIsDeleting(true);
    try {
      await deleteDiagnosis(id);
      setDiagnoses(prev => prev.filter(d => (d._id || d.id) !== id));
      setItemToDelete(null);
    } catch (err) {
      setError(err);
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter client-side
  const filteredRecords = diagnoses
    .filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (item.cropName && item.cropName.toLowerCase().includes(q)) ||
        (item.predictedDisease && item.predictedDisease.toLowerCase().includes(q));

      const isAi = item.source === 'ai_model' || item.isTestRecord === false;
      const matchesSource =
        sourceFilter === 'all' ||
        (sourceFilter === 'ai_model' && isAi) ||
        (sourceFilter === 'test_record' && !isAi);

      return matchesSearch && matchesSource;
    })
    .sort((a, b) => {
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

  return (
    <div className="diagnosis-history-page">
      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {/* Control Bar: Search and Filters */}
      <div className="history-controls card">
        <div className="search-box">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            placeholder="Filter records by crop or disease class..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button className="clear-search-btn" onClick={() => setSearchQuery('')}>
              ×
            </button>
          )}
        </div>

        <div className="filter-group">
          <div className="filter-item">
            <span className="filter-label">Origin:</span>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="all">All Origins</option>
              <option value="ai_model">AI Inferred Only</option>
              <option value="test_record">Test Records Only</option>
            </select>
          </div>

          <div className="filter-item">
            <span className="filter-label">Date Order:</span>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>

          <button
            className="btn btn-secondary btn-sm"
            onClick={fetchHistory}
            disabled={loading}
            title="Refresh from MongoDB"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Records Count Bar */}
      <div className="records-count-meta">
        <span>
          Showing <strong>{filteredRecords.length}</strong> of <strong>{diagnoses.length}</strong> records from MongoDB Atlas
        </span>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <LoadingSpinner label="Querying MongoDB diagnosis archive..." />
      ) : filteredRecords.length === 0 ? (
        <EmptyState
          title={searchQuery || sourceFilter !== 'all' ? 'No Matching Specimens' : 'Archive is Empty'}
          description={
            searchQuery || sourceFilter !== 'all'
              ? 'No diagnosis records match your filter criteria. Try resetting query parameters.'
              : 'No foliar diagnoses have been logged yet. Upload an image to initialize the archive.'
          }
          actionLabel={searchQuery || sourceFilter !== 'all' ? 'Reset Filters' : 'Run First Diagnosis'}
          onAction={() => {
            if (searchQuery || sourceFilter !== 'all') {
              setSearchQuery('');
              setSourceFilter('all');
              setSortOrder('newest');
            } else {
              onNavigate('diagnosis');
            }
          }}
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="history-table-container card desktop-only">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Foliar Sample</th>
                  <th>Crop &amp; Disease Class</th>
                  <th>Confidence</th>
                  <th>Classification Origin</th>
                  <th>Severity</th>
                  <th>Indexed Timestamp</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((item) => {
                  const id = item._id || item.id;
                  const imgUrl = getImageUrl(item.imagePath);
                  const dateStr = item.createdAt
                    ? new Date(item.createdAt).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Unrecorded';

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
                        <div className="crop-details">
                          <span className="crop-name">{item.cropName || 'Unspecified'}</span>
                          <span className="disease-name">{item.predictedDisease}</span>
                        </div>
                      </td>
                      <td>
                        <span className="confidence-chip">
                          {Number(item.confidence || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td>
                        <SourceBadge source={item.source} isTestRecord={item.isTestRecord} />
                      </td>
                      <td>
                        <SeverityBadge severity={item.severity} />
                      </td>
                      <td>
                        <span className="date-stamp">{dateStr}</span>
                      </td>
                      <td className="text-right actions-cell">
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
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => setItemToDelete(item)}
                          title="Delete diagnosis record"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="mobile-cards-list mobile-only">
            {filteredRecords.map((item) => {
              const id = item._id || item.id;
              const imgUrl = getImageUrl(item.imagePath);
              const dateStr = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : 'Unrecorded';

              return (
                <div key={id} className="mobile-history-card card">
                  <div className="card-top-row">
                    <div className="thumb-box">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt="Sample"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.style.display = 'none';
                          }}
                        />
                      ) : (
                        <Sprout size={18} color="#657747" />
                      )}
                    </div>
                    <div className="info-col">
                      <span className="crop-name">{item.cropName || 'Unspecified'}</span>
                      <h4 className="disease-name">{item.predictedDisease}</h4>
                      <span className="date-stamp">{dateStr}</span>
                    </div>
                    <span className="confidence-chip">
                      {Number(item.confidence || 0).toFixed(1)}%
                    </span>
                  </div>

                  <div className="card-mid-badges">
                    <SourceBadge source={item.source} isTestRecord={item.isTestRecord} />
                    <SeverityBadge severity={item.severity} />
                  </div>

                  <div className="card-footer-buttons">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        if (onSelectDiagnosis) onSelectDiagnosis(id);
                        onNavigate('details');
                      }}
                    >
                      <Eye size={13} /> View Details
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => setItemToDelete(item)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteModal
        isOpen={Boolean(itemToDelete)}
        item={itemToDelete}
        isDeleting={isDeleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setItemToDelete(null)}
      />
    </div>
  );
}

// Base API URLs configured via environment variables
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
export const AI_SERVICE_URL = import.meta.env.VITE_AI_SERVICE_URL || 'http://127.0.0.1:8000';

/**
 * Resolves full URL for an uploaded leaf image
 */
export function getImageUrl(imagePath) {
  if (!imagePath) return '';
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  const cleanPath = imagePath.replace(/^\/+/, '');
  return `${API_BASE_URL}/${cleanPath}`;
}

/**
 * Standard HTTP fetch helper with clean error normalization
 */
async function request(url, options = {}) {
  try {
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    const data = isJson ? await res.json() : await res.text();

    if (!res.ok) {
      const errorMsg = data?.message || data?.error || (typeof data === 'string' ? data : 'API request failed');
      const err = new Error(errorMsg);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      const networkError = new Error(`Connection refused: Service at ${url} is unreachable. Please verify the backend service is running.`);
      networkError.status = 503;
      networkError.isNetworkError = true;
      throw networkError;
    }
    throw error;
  }
}

/**
 * Backend Health Check
 */
export async function getBackendHealth() {
  return request(`${API_BASE_URL}/api/health`);
}

/**
 * Python AI Service Health Check
 */
export async function getAiServiceHealth() {
  return request(`${AI_SERVICE_URL}/health`);
}

/**
 * Retrieve Diagnosis History
 */
export async function getDiagnoses(params = {}) {
  const query = new URLSearchParams();
  if (params.cropName) query.append('cropName', params.cropName);
  if (params.source) query.append('source', params.source);
  if (params.severity) query.append('severity', params.severity);
  if (params.limit) query.append('limit', params.limit);

  const queryString = query.toString() ? `?${query.toString()}` : '';
  return request(`${API_BASE_URL}/api/diagnoses${queryString}`);
}

/**
 * Retrieve Single Diagnosis by ID
 */
export async function getDiagnosisById(id) {
  return request(`${API_BASE_URL}/api/diagnoses/${id}`);
}

/**
 * Delete a Diagnosis Record by ID
 */
export async function deleteDiagnosis(id) {
  return request(`${API_BASE_URL}/api/diagnoses/${id}`, {
    method: 'DELETE',
  });
}

/**
 * End-to-End Workflow: Upload plant leaf image, run AI inference, save to MongoDB
 */
export async function analyzeLeafImage(file) {
  const formData = new FormData();
  formData.append('image', file);

  return request(`${API_BASE_URL}/api/diagnoses/analyze`, {
    method: 'POST',
    body: formData,
  });
}

/**
 * Standalone Image Upload
 */
export async function uploadLeafImage(file) {
  const formData = new FormData();
  formData.append('image', file);

  return request(`${API_BASE_URL}/api/diagnoses/upload`, {
    method: 'POST',
    body: formData,
  });
}

/**
 * Run Prediction on existing image path
 */
export async function predictExistingImage(imagePath) {
  return request(`${API_BASE_URL}/api/diagnoses/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imagePath }),
  });
}

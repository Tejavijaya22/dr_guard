import axios from 'axios';
import { supabase } from './supabase';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 120000,
});

api.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const msg =
      error?.response?.data?.error ||
      error?.response?.data?.message ||
      error.message ||
      'Request failed';
    return Promise.reject(new Error(msg));
  }
);

export const healthCheck = () => api.get('/health').then((r) => r.data);
export const getMyProfile = () => api.get('/profile/me').then((r) => r.data);
export const updateMyProfile = (payload) => api.patch('/profile/me', payload).then((r) => r.data);

export const getSettings = () => api.get('/settings').then((r) => r.data);
export const updateSettings = (payload) => api.post('/settings', payload).then((r) => r.data);

// Examinations & Screening
export const createExamination = (payload = {}) => api.post('/examinations', payload).then((r) => r.data);
export const listExaminations = () => api.get('/examinations').then((r) => r.data);
export const getExamination = (examId) => api.get(`/examinations/${examId}`).then((r) => r.data);

export const uploadEyeImage = (examId, formDataOrJson, onUploadProgress) => {
  const isFormData = formDataOrJson instanceof FormData;
  return api
    .post(`/examinations/${examId}/upload`, formDataOrJson, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
      onUploadProgress,
    })
    .then((r) => r.data);
};

export const deleteEyeImage = (examId, imageId) =>
  api.delete(`/examinations/${examId}/images/${imageId}`).then((r) => r.data);

export const assessExamEyeQuality = (examId, eyeSide) =>
  api.post(`/examinations/${examId}/assess-quality`, { eye_side: eyeSide }).then((r) => r.data);

export const predictExamEye = (examId, eyeSide) =>
  api.post(`/examinations/${examId}/predict`, { eye_side: eyeSide }).then((r) => r.data);

export const getBilateralComparison = (examId) =>
  api.get(`/examinations/${examId}/bilateral`).then((r) => r.data);

export const getProgression = () => api.get('/progression').then((r) => r.data);

// Reports
export const generateReport = (examId) => api.post(`/reports/generate/${examId}`).then((r) => r.data);
export const emailReport = (examId, deliveryMode = 'attachment') =>
  api.post(`/reports/email/${examId}`, { delivery_mode: deliveryMode }).then((r) => r.data);
export const downloadReportBlob = (reportId) =>
  api.get(`/reports/${reportId}/download`, { responseType: 'blob' }).then((r) => r.data);
export const deleteReport = (reportId) =>
  api.delete(`/reports/${reportId}`).then((r) => r.data);

// Doctor
export const getDoctorCases = () => api.get('/doctor/cases').then((r) => r.data);
export const submitDoctorReview = (examId, payload) =>
  api.post(`/doctor/cases/${examId}/review`, payload).then((r) => r.data);
export const getDoctorStats = () => api.get('/doctor/stats').then((r) => r.data);

// Research (FL, DP, Model Metrics)
export const getModelMetrics = () => api.get('/research/model-metrics').then((r) => r.data);
export const getFederatedLearning = () => api.get('/research/federated-learning').then((r) => r.data);
export const runFederatedLearning = (payload) =>
  api.post('/research/federated-learning/run', payload).then((r) => r.data);
export const getDifferentialPrivacy = () => api.get('/research/differential-privacy').then((r) => r.data);

// Admin
export const getAdminStats = () => api.get('/admin/stats').then((r) => r.data);
export const getAdminUsers = (params) => api.get('/admin/users', { params }).then((r) => r.data);
export const updateAdminUser = (profileId, payload) =>
  api.patch(`/admin/users/${profileId}`, payload).then((r) => r.data);
export const provisionDoctor = (payload) => api.post('/admin/users/provision-doctor', payload).then((r) => r.data);
export const getAdminExaminations = () => api.get('/admin/examinations').then((r) => r.data);
export const getAdminAuditLogs = () => api.get('/admin/audit-logs').then((r) => r.data);

// Assistant
export const chatWithAssistant = (payload) => api.post('/assistant/chat', payload).then((r) => r.data);

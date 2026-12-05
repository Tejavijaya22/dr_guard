import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageAccessibilityProvider } from './context/LanguageAccessibilityContext';
import { ScreeningProvider } from './context/ScreeningContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import AuthPage from './pages/AuthPage';
import LandingPage from './pages/LandingPage';
import EmailVerificationPage from './pages/EmailVerificationPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import HomePage from './pages/HomePage';
import AboutPage from './pages/AboutPage';
import PatientDashboardPage from './pages/PatientDashboardPage';
import PatientProfilePage from './pages/PatientProfilePage';
import ImageUploadPage from './pages/ImageUploadPage';
import LiveCameraPage from './pages/LiveCameraPage';
import QualityAssessmentPage from './pages/QualityAssessmentPage';
import DrPredictionPage from './pages/DrPredictionPage';
import GradCamPage from './pages/GradCamPage';
import BilateralComparisonPage from './pages/BilateralComparisonPage';
import ExaminationHistoryPage from './pages/ExaminationHistoryPage';
import ProgressionTrackingPage from './pages/ProgressionTrackingPage';
import ReportsPage from './pages/ReportsPage';
import MedicalAssistantPage from './pages/MedicalAssistantPage';
import DoctorDashboardPage from './pages/DoctorDashboardPage';
import DoctorCaseReviewPage from './pages/DoctorCaseReviewPage';
import HospitalDashboardPage from './pages/HospitalDashboardPage';
import FederatedLearningPage from './pages/FederatedLearningPage';
import DifferentialPrivacyPage from './pages/DifferentialPrivacyPage';
import ModelPerformancePage from './pages/ModelPerformancePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminExaminationsPage from './pages/AdminExaminationsPage';
import AdminAuditLogsPage from './pages/AdminAuditLogsPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <LanguageAccessibilityProvider>
      <AuthProvider>
        <ScreeningProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Landing & Authentication Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<AuthPage defaultTab="login" />} />
              <Route path="/register" element={<AuthPage defaultTab="register" />} />
              <Route path="/verify-email" element={<EmailVerificationPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Authenticated Application Shell */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="home" element={<HomePage />} />
                <Route path="about" element={<AboutPage />} />
                <Route path="disclaimers" element={<AboutPage />} />

                {/* Patient & Screening Workflow */}
                <Route
                  path="patient"
                  element={
                    <ProtectedRoute allowedRoles={['patient', 'admin']}>
                      <PatientDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="profile" element={<PatientProfilePage />} />
                <Route
                  path="upload"
                  element={
                    <ProtectedRoute allowedRoles={['patient', 'admin']}>
                      <ImageUploadPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="camera"
                  element={
                    <ProtectedRoute allowedRoles={['patient', 'admin']}>
                      <LiveCameraPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="quality" element={<QualityAssessmentPage />} />
                <Route path="prediction" element={<DrPredictionPage />} />
                <Route path="gradcam" element={<GradCamPage />} />
                <Route path="bilateral" element={<BilateralComparisonPage />} />
                <Route
                  path="history"
                  element={
                    <ProtectedRoute allowedRoles={['patient', 'admin']}>
                      <ExaminationHistoryPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="progression"
                  element={
                    <ProtectedRoute allowedRoles={['patient', 'admin']}>
                      <ProgressionTrackingPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="assistant" element={<MedicalAssistantPage />} />
                <Route path="settings" element={<SettingsPage />} />

                {/* Doctor Human-in-the-Loop Routes */}
                <Route
                  path="doctor"
                  element={
                    <ProtectedRoute allowedRoles={['doctor', 'admin']}>
                      <DoctorDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="doctor/review"
                  element={
                    <ProtectedRoute allowedRoles={['doctor', 'admin']}>
                      <DoctorCaseReviewPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="doctor/review/:examId"
                  element={
                    <ProtectedRoute allowedRoles={['doctor', 'admin']}>
                      <DoctorCaseReviewPage />
                    </ProtectedRoute>
                  }
                />

                {/* Hospital / Research / Privacy-Preserving AI */}
                <Route
                  path="hospital"
                  element={
                    <ProtectedRoute allowedRoles={['hospital', 'admin']}>
                      <HospitalDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="federated-learning" element={<FederatedLearningPage />} />
                <Route path="differential-privacy" element={<DifferentialPrivacyPage />} />
                <Route
                  path="model-performance"
                  element={
                    <ProtectedRoute allowedRoles={['doctor', 'hospital', 'admin']}>
                      <ModelPerformancePage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Routes */}
                <Route
                  path="admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="admin/users"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminUsersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="admin/examinations"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminExaminationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="admin/audit-logs"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminAuditLogsPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ScreeningProvider>
      </AuthProvider>
    </LanguageAccessibilityProvider>
  );
}

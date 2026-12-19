import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './i18n/LanguageContext';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PatientDashboard from './pages/PatientDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import WorkerDashboard from './pages/WorkerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ConsultationRoomPage from './pages/ConsultationRoomPage';
import PrescriptionPrintPage from './pages/PrescriptionPrintPage';
import VerifyRxPage from './pages/VerifyRxPage';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-8 text-center text-slate-600">Loading TeleCure session...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={`/${user.role}`} replace />;
  }
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-8 text-center text-slate-600">Loading...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={`/${user.role}`} replace />;
}

function ConfiguredGoogleOAuthProvider({ children }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  return clientId ? (
    <GoogleOAuthProvider clientId={clientId}>{children}</GoogleOAuthProvider>
  ) : (
    children
  );
}

export default function App() {
  return (
    <ConfiguredGoogleOAuthProvider>
      <LanguageProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <div className="min-h-screen flex flex-col bg-slate-50">
                <Navbar />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomeRedirect />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/verify-rx/:prescriptionId" element={<VerifyRxPage />} />

                    <Route
                      path="/patient"
                      element={
                        <ProtectedRoute allowedRoles={['patient']}>
                          <PatientDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/doctor"
                      element={
                        <ProtectedRoute allowedRoles={['doctor']}>
                          <DoctorDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/worker"
                      element={
                        <ProtectedRoute allowedRoles={['worker']}>
                          <WorkerDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/consultation/:emergencyId"
                      element={
                        <ProtectedRoute allowedRoles={['patient', 'doctor', 'worker', 'admin']}>
                          <ConsultationRoomPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/prescription/:id"
                      element={
                        <ProtectedRoute allowedRoles={['patient', 'doctor', 'worker', 'admin']}>
                          <PrescriptionPrintPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>
              </div>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </LanguageProvider>
    </ConfiguredGoogleOAuthProvider>
  );
}

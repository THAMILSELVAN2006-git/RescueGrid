import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import LandingPage from '../pages/public/LandingPage';
import AuthPage from '../pages/auth/AuthPage';
import PendingVerificationPage from '../pages/auth/PendingVerificationPage';
import ReportEmergencyPage from '../pages/citizen/ReportEmergencyPage';
import MyRequestsPage from '../pages/citizen/MyRequestsPage';
import CitizenRequestDetailPage from '../pages/citizen/CitizenRequestDetailPage';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminEmergenciesPage from '../pages/admin/AdminEmergenciesPage';
import AdminEmergencyDetailPage from '../pages/admin/AdminEmergencyDetailPage';
import AdminAssignmentsPage from '../pages/admin/AdminAssignmentsPage';
import AdminAmbulancesPage from '../pages/admin/AdminAmbulancesPage';
import AdminHospitalsPage from '../pages/admin/AdminHospitalsPage';
import AdminVolunteersPage from '../pages/admin/AdminVolunteersPage';
import AdminAnalyticsPage from '../pages/admin/AdminAnalyticsPage';
import AdminUsersPage from '../pages/admin/AdminUsersPage';
import AdminAuditLogsPage from '../pages/admin/AdminAuditLogsPage';
import AmbulanceDashboardPage from '../pages/ambulance/AmbulanceDashboardPage';
import HospitalDashboardPage from '../pages/hospital/HospitalDashboardPage';
import VolunteerDashboardPage from '../pages/volunteer/VolunteerDashboardPage';
import ResourceDashboardPage from '../pages/resource/ResourceDashboardPage';
import NotificationsPage from '../pages/shared/NotificationsPage';
import ProfilePage from '../pages/shared/ProfilePage';
import { ROLES, ROLE_HOME_ROUTES } from '../utils/constants';
import { useAuth } from '../context/AuthContext';

function PendingGuard({ children }) {
  const { user, loading, isAuthenticated } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.verificationStatus === 'VERIFIED') {
    return <Navigate to={ROLE_HOME_ROUTES[user.role] || '/'} replace />;
  }
  return children;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<AuthPage defaultTab="login" />} />
      <Route path="/register" element={<AuthPage defaultTab="register" />} />
      <Route path="/onboarding" element={<AuthPage defaultTab="onboarding" />} />
      <Route
        path="/pending-verification"
        element={
          <PendingGuard>
            <PendingVerificationPage />
          </PendingGuard>
        }
      />

      {/* Citizen */}
      <Route
        path="/citizen/report"
        element={
          <ProtectedRoute allowedRoles={[ROLES.CITIZEN, ROLES.ADMIN]}>
            <ReportEmergencyPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/citizen/requests"
        element={
          <ProtectedRoute allowedRoles={[ROLES.CITIZEN, ROLES.ADMIN]}>
            <MyRequestsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/citizen/requests/:id"
        element={
          <ProtectedRoute allowedRoles={[ROLES.CITIZEN, ROLES.ADMIN]}>
            <CitizenRequestDetailPage />
          </ProtectedRoute>
        }
      />

      {/* Admin */}
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/emergencies"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminEmergenciesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/emergencies/:id"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminEmergencyDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/assignments"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminAssignmentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/ambulances"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminAmbulancesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/hospitals"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminHospitalsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/volunteers"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminVolunteersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/resources"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <ResourceDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/analytics"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminAnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminUsersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit-logs"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminAuditLogsPage />
          </ProtectedRoute>
        }
      />

      {/* Operational Role Dashboards */}
      <Route
        path="/ambulance/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.AMBULANCE]}>
            <AmbulanceDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hospital/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.HOSPITAL]}>
            <HospitalDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/volunteer/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.VOLUNTEER]}>
            <VolunteerDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/resource/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.RESOURCE_MANAGER]}>
            <ResourceDashboardPage />
          </ProtectedRoute>
        }
      />

      {/* Shared */}
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

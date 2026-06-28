import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from './store/authStore';
import { ThemeProvider } from './context/ThemeContext';
import { SocketProvider } from './context/SocketContext';

// ── Lazy imports (code-split by role) ────────────────────────────────────────
import { lazy, Suspense } from 'react';

const LandingPage        = lazy(() => import('./pages/auth/LandingPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage  = lazy(() => import('./pages/auth/ResetPasswordPage'));

// Employee
const EmployeeDashboard = lazy(() => import('./pages/employee/Dashboard'));
const SubmitComplaint   = lazy(() => import('./pages/employee/SubmitComplaint'));
const MyComplaints      = lazy(() => import('./pages/employee/MyComplaints'));
const ComplaintDetail   = lazy(() => import('./pages/shared/ComplaintDetail'));

// Department Admin
const AdminDashboard    = lazy(() => import('./pages/admin/Dashboard'));
const DeptQueue         = lazy(() => import('./pages/admin/DeptQueue'));
const AdminReports      = lazy(() => import('./pages/admin/Reports'));

// Super Admin
const SuperAdminDashboard  = lazy(() => import('./pages/superadmin/Dashboard'));
const ManageDeptHeads      = lazy(() => import('./pages/superadmin/ManageDeptHeads'));
const ComplaintsHistory    = lazy(() => import('./pages/superadmin/ComplaintsHistory'));
const ManageUsers          = lazy(() => import('./pages/superadmin/ManageUsers'));
const Reports              = lazy(() => import('./pages/superadmin/Reports'));
const SystemSettings       = lazy(() => import('./pages/superadmin/SystemSettings'));

// ── Guards ────────────────────────────────────────────────────────────────────
/**
 * PrivateRoute — blocks unauthenticated access to protected pages.
 * Redirects to the root landing page (/) so users see the modal entry point.
 */
const PrivateRoute = ({ children, allowedRoles }) => {
  const { user } = useAuthStore();
  // Must have both a persisted user object AND a live token in localStorage
  const hasValidSession = user && !!localStorage.getItem('cda_token');
  if (!hasValidSession) return <Navigate to="/" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return children;
};

/**
 * PublicRoute — prevents authenticated users from re-visiting auth pages.
 * Requires BOTH Zustand user state AND a real token in localStorage to fire
 * the dashboard redirect — this blocks stale/expired persist sessions from
 * looping when the JWT has already been invalidated by the server.
 */
const ROLE_DASHBOARDS = {
  'Employee':         '/employee/dashboard',
  'Department Admin': '/admin/dashboard',
  'Super Admin':      '/superadmin/dashboard',
};

const PublicRoute = ({ children }) => {
  const { user } = useAuthStore();
  const token = localStorage.getItem('cda_token');
  // Only redirect when BOTH the user object AND a live token exist
  if (user && token) {
    const destination = ROLE_DASHBOARDS[user.role];
    // Unrecognised role — clear guard and show landing page
    if (!destination) return children;
    return <Navigate to={destination} replace />;
  }
  return children;
};

// ── App ───────────────────────────────────────────────────────────────────────
function App() {
  return (
    <ThemeProvider>
      <SocketProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="loading-screen">Loading CDA-Insaaf...</div>}>
          <Routes>
            {/* Public */}
            {/* All auth entry points render the LandingPage — modal view is
                determined by the URL path inside LandingPage itself */}
            <Route path="/"               element={<PublicRoute><LandingPage /></PublicRoute>} />
            <Route path="/login"           element={<PublicRoute><LandingPage /></PublicRoute>} />
            <Route path="/signup"          element={<PublicRoute><LandingPage /></PublicRoute>} />
            <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
            <Route path="/reset-password/:token" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />

            {/* Employee routes */}
            <Route path="/employee/dashboard"  element={<PrivateRoute allowedRoles={['Employee']}><EmployeeDashboard /></PrivateRoute>} />
            <Route path="/employee/submit"     element={<PrivateRoute allowedRoles={['Employee']}><SubmitComplaint /></PrivateRoute>} />
            <Route path="/employee/complaints" element={<PrivateRoute allowedRoles={['Employee']}><MyComplaints /></PrivateRoute>} />

            {/* Dept Admin routes */}
            <Route path="/admin/dashboard" element={<PrivateRoute allowedRoles={['Department Admin']}><AdminDashboard /></PrivateRoute>} />
            <Route path="/admin/queue"     element={<PrivateRoute allowedRoles={['Department Admin']}><DeptQueue /></PrivateRoute>} />
            <Route path="/admin/reports"   element={<PrivateRoute allowedRoles={['Department Admin']}><AdminReports /></PrivateRoute>} />

            {/* Super Admin routes */}
            <Route path="/superadmin/dashboard"   element={<PrivateRoute allowedRoles={['Super Admin']}><SuperAdminDashboard /></PrivateRoute>} />
            <Route path="/superadmin/dept-heads"  element={<PrivateRoute allowedRoles={['Super Admin']}><ManageDeptHeads /></PrivateRoute>} />
            <Route path="/superadmin/employees"   element={<PrivateRoute allowedRoles={['Super Admin']}><ManageUsers /></PrivateRoute>} />
            <Route path="/superadmin/complaints"  element={<PrivateRoute allowedRoles={['Super Admin']}><ComplaintsHistory /></PrivateRoute>} />
            <Route path="/superadmin/users"       element={<PrivateRoute allowedRoles={['Super Admin']}><ManageUsers /></PrivateRoute>} />
            <Route path="/superadmin/reports"     element={<PrivateRoute allowedRoles={['Super Admin']}><Reports /></PrivateRoute>} />
            <Route path="/superadmin/settings"   element={<PrivateRoute allowedRoles={['Super Admin']}><SystemSettings /></PrivateRoute>} />

            {/* Shared */}
            <Route path="/complaints/:id" element={<PrivateRoute><ComplaintDetail /></PrivateRoute>} />

            {/* Default */}
            <Route path="/unauthorized" element={<div>403 — Access Denied</div>} />
            <Route path="*"             element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </SocketProvider>
    </ThemeProvider>
  );
}

export default App;

import { useContext, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./App.scss";
import { ThemeContext } from "./context/ThemeContext";
import { AuthProvider } from "./context/AuthContext";
import { SidebarProvider } from "./context/SidebarContext";
import { DARK_THEME } from "./constants/themeConstants";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminLayout from "./layout/AdminLayout";
import LoginPage from "./pages/auth/LoginPage";
import OverviewPage from "./pages/overview/OverviewPage";
import DevicesPage from "./pages/devices/DevicesPage";
import DeviceDetailPage from "./pages/devices/DeviceDetailPage";
import FirmwareOtaPage from "./pages/ota/FirmwareOtaPage";
import UsersPage from "./pages/users/UsersPage";
import UserDetailPage from "./pages/users/UserDetailPage";
import ProductsPage from "./pages/catalog/ProductsPage";
import SensorsPage from "./pages/catalog/SensorsPage";
import EnquiriesPage from "./pages/support/EnquiriesPage";
import FeedbackPage from "./pages/support/FeedbackPage";
import NotificationsPage from "./pages/notifications/NotificationsPage";
import AuditLogsPage from "./pages/audit/AuditLogsPage";
import ProfilePage from "./pages/profile/ProfilePage";
import { PageNotFound } from "./screens";

function App() {
  const { theme } = useContext(ThemeContext);

  useEffect(() => {
    if (theme === DARK_THEME) {
      document.body.classList.add("dark-mode");
    } else {
      document.body.classList.remove("dark-mode");
    }
  }, [theme]);

  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <ProtectedRoute>
                <SidebarProvider>
                  <AdminLayout />
                </SidebarProvider>
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<OverviewPage />} />
            <Route path="/devices" element={<DevicesPage />} />
            <Route path="/devices/:uid" element={<DeviceDetailPage />} />
            <Route path="/ota" element={<FirmwareOtaPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/:userId" element={<UserDetailPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/sensors" element={<SensorsPage />} />
            <Route path="/enquiries" element={<EnquiriesPage />} />
            <Route path="/feedback" element={<FeedbackPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/profile" element={<ProfilePage />} />

            {/* Legacy route redirects */}
            <Route path="/user-management" element={<Navigate to="/users" replace />} />
            <Route path="/product-management" element={<Navigate to="/products" replace />} />
            <Route path="/sensor-management" element={<Navigate to="/sensors" replace />} />
            <Route path="/user-product-management" element={<Navigate to="/devices" replace />} />
            <Route path="/reports" element={<Navigate to="/audit-logs" replace />} />

            <Route path="*" element={<PageNotFound />} />
          </Route>
        </Routes>
      </Router>
      <ToastContainer position="bottom-right" autoClose={3500} />
    </AuthProvider>
  );
}

export default App;

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./hooks/useAuth";

import Login from "./pages/Login";
import Register from "./pages/Register";
import ClientDashboard from "./pages/dashboard/ClientDashboard";
import EmpresaDashboard from "./pages/dashboard/EmpresaDashboard";
import SoporteDashboard from "./pages/dashboard/SoporteDashboard";
import AdminDashboard from "./pages/dashboard/AdminDashboard";
import Profile from "./pages/Profile";
import UserManager from "./pages/users/UserManager";
import PublicationsManager from "./pages/publications/PublicationsManager";
import PublicPreview from "./pages/publications/PublicPreview";
import Catalog from "./pages/public/Catalog";
import WebhooksManager from "./pages/webhooks/WebhooksManager";
import WebhookEvents from "./pages/webhooks/WebhookEvents";
import WebhookEventDetail from "./pages/webhooks/WebhookEventDetail";
import LeadsManager from "./pages/leads/LeadsManager";
import ModerationQueue from "./pages/moderation/ModerationQueue";
import IncidentsBoard from "./pages/support/IncidentsBoard";
import AnalyticsDashboard from "./pages/analytics/AnalyticsDashboard";
import ApiKeysManager from "./pages/apikeys/ApiKeysManager";
import PublicView from "./pages/public/PublicView";
import ProtectedRoute from "./components/ProtectedRoute";
import ChatWidget from "./components/ChatWidget";

function RoleRouter() {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;

  switch (user.role) {
    case "CLIENTE":
      return <Navigate to="/dashboard/cliente" replace />;
    case "EMPRESA":
      return <Navigate to="/dashboard/empresa" replace />;
    case "SOPORTE":
      return <Navigate to="/dashboard/soporte" replace />;
    case "ADMIN":
      return <Navigate to="/dashboard/admin" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Públicas */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protegidas */}
          <Route
            path="/dashboard/cliente"
            element={
              <ProtectedRoute>
                <ClientDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/empresa"
            element={
              <ProtectedRoute>
                <EmpresaDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/soporte"
            element={
              <ProtectedRoute>
                <SoporteDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/admin"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/users"
            element={
              <ProtectedRoute>
                <UserManager />
              </ProtectedRoute>
            }
          />

          <Route
            path="/publications"
            element={
              <ProtectedRoute>
                <PublicationsManager />
              </ProtectedRoute>
            }
          />
          <Route
            path="/publications/:id/preview"
            element={
              <ProtectedRoute>
                <PublicPreview />
              </ProtectedRoute>
            }
          />

          {/* Catálogo público (demo) */}
          <Route path="/public" element={<Catalog />} />
          <Route path="/public/view/:id" element={<PublicView />} />

          <Route
            path="/webhooks"
            element={
              <ProtectedRoute>
                <WebhooksManager />
              </ProtectedRoute>
            }
          />
          <Route
            path="/webhooks/events"
            element={
              <ProtectedRoute>
                <WebhookEvents />
              </ProtectedRoute>
            }
          />
          <Route
            path="/webhooks/events/:id"
            element={
              <ProtectedRoute>
                <WebhookEventDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leads"
            element={
              <ProtectedRoute>
                <LeadsManager />
              </ProtectedRoute>
            }
          />
          <Route
            path="/moderation"
            element={
              <ProtectedRoute>
                <ModerationQueue />
              </ProtectedRoute>
            }
          />
          <Route
            path="/incidents"
            element={
              <ProtectedRoute>
                <IncidentsBoard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <AnalyticsDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/apikeys"
            element={
              <ProtectedRoute>
                <ApiKeysManager />
              </ProtectedRoute>
            }
          />

          {/* Redirección automática */}
          <Route path="/" element={<RoleRouter />} />

          {/* 404 */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
        <ChatWidget />
      </BrowserRouter>
    </AuthProvider>
  );
}

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import Login from "./pages/Login";
import RegisterTenant from "./pages/RegisterTenant";
import Dashboard from "./pages/Dashboard";
import CalendarPage from "./pages/Calendar";
import Appointments from "./pages/Appointments";
import Clients from "./pages/Clients";
import Employees from "./pages/Employees";
import Services from "./pages/Services";
import Users from "./pages/Users";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register-tenant" element={<RegisterTenant />} />

          <Route element={<Layout />}>
            <Route element={<ErrorBoundary><ProtectedRoute roles={["admin","recepcionista","profesional"]} /></ErrorBoundary>}>
              <Route path="/" element={<Dashboard />} />
            </Route>
            <Route element={<ErrorBoundary><ProtectedRoute roles={["admin","recepcionista","profesional","cliente"]} /></ErrorBoundary>}>
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/appointments" element={<Appointments />} />
              <Route path="/services" element={<Services />} />
            </Route>
            <Route element={<ErrorBoundary><ProtectedRoute roles={["admin","recepcionista"]} /></ErrorBoundary>}>
              <Route path="/clients" element={<Clients />} />
              <Route path="/employees" element={<Employees />} />
            </Route>
            <Route element={<ErrorBoundary><ProtectedRoute roles={["admin"]} /></ErrorBoundary>}>
              <Route path="/users" element={<Users />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./components/AppLayout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Jobs from "./pages/Jobs";
import JobDetail from "./pages/JobDetail";
import Users from "./pages/Users";
import Attendance from "./pages/Attendance";
import JobRecap from "./pages/JobRecap";
import AdminActivity from "./pages/AdminActivity";
function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="grid min-h-screen place-items-center">Memuat...</div>
    );
  return (
    <Navigate
      to={user ? (user.role === "admin" ? "/admin" : "/user") : "/login"}
      replace
    />
  );
}
function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute roles={["admin"]} />}>
        <Route path="/admin" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="jobs/:id" element={<JobDetail />} />
          <Route path="users" element={<Users />} />
          <Route path="reports" element={<JobRecap />} />
          <Route path="admin-activity" element={<AdminActivity />} />
          <Route path="attendance" element={<Attendance />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={["user"]} />}>
        <Route path="/user" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="jobs/:id" element={<JobDetail />} />
          <Route path="attendance" element={<Attendance />} />
        </Route>
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
``;

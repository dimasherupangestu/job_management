import { NavLink, Outlet } from "react-router-dom";
import {
  BriefcaseBusiness,
  LayoutDashboard,
  LogOut,
  Users,
  ClipboardList,
  CalendarCheck,
  FileSpreadsheet,
  Activity,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
export default function AppLayout() {
  const { user, logout } = useAuth();
  const admin = user?.role === "admin";
  const links = admin
    ? [
        { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
        {
          to: "/admin/jobs",
          label: "Semua Pekerjaan",
          icon: BriefcaseBusiness,
        },
        { to: "/admin/users", label: "Kelola User", icon: Users },
        { to: "/admin/reports", label: "Rekap Pekerjaan", icon: FileSpreadsheet },
        { to: "/admin/admin-activity", label: "Aktivitas Admin", icon: Activity },
        { to: "/admin/attendance", label: "Rekap Absensi", icon: CalendarCheck },
      ]
    : [
        { to: "/user", label: "Dashboard", icon: LayoutDashboard },
        { to: "/user/jobs", label: "Pekerjaan Saya", icon: ClipboardList },
        { to: "/user/attendance", label: "Absensi", icon: CalendarCheck },
      ];
  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside className="bg-slate-950 p-5 text-white md:min-h-screen md:w-64">
        <div className="mb-8 flex items-center gap-3">
          <div className="rounded-xl bg-indigo-500 p-2">
            <BriefcaseBusiness size={22} />
          </div>
          <div>
            <p className="font-bold">WorkTrack</p>
            <p className="text-xs text-slate-400">Job Management</p>
          </div>
        </div>
        <nav className="space-y-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${isActive ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800"}`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-8 border-t border-slate-800 pt-4">
          <p className="font-medium">{user?.name}</p>
          <p className="mb-3 text-xs capitalize text-slate-400">{user?.role}</p>
          <button
            onClick={logout}
            className="flex items-center gap-2 text-sm text-slate-300 hover:text-white"
          >
            <LogOut size={16} /> Keluar
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}

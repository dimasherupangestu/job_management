import { useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  FileClock,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
const labels = {
  assigned: "Ditugaskan",
  in_progress: "Sedang dikerjakan",
  submitted: "Menunggu pemeriksaan",
  revision: "Perlu revisi",
  completed: "Selesai",
};
const colors = {
  assigned: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  submitted: "bg-amber-100 text-amber-800",
  revision: "bg-red-100 text-red-700",
  completed: "bg-emerald-100 text-emerald-700",
};
export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${colors[status] || "bg-slate-100 text-slate-600"}`}
    >
      {labels[status] || status}
    </span>
  );
}
export default function Dashboard() {
  const { user } = useAuth();
  const admin = user?.role === "admin";
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    api
      .get("/jobs")
      .then(({ data }) => setJobs(data.jobs))
      .catch((e) =>
        setError(e.response?.data?.message || "Gagal memuat pekerjaan."),
      )
      .finally(() => setLoading(false));
  }, []);
  const stats = [
    { label: "Total pekerjaan", value: jobs.length, icon: BriefcaseBusiness },
    {
      label: "Sedang berjalan",
      value: jobs.filter(
        (j) => j.status === "in_progress" || j.status === "assigned",
      ).length,
      icon: Clock3,
    },
    {
      label: "Menunggu pemeriksaan",
      value: jobs.filter((j) => j.status === "submitted").length,
      icon: FileClock,
    },
    {
      label: "Selesai",
      value: jobs.filter((j) => j.status === "completed").length,
      icon: CheckCircle2,
    },
  ];
  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-600">Ringkasan</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Halo, {user?.name}
          </h1>
          <p className="mt-2 text-slate-500">
            {admin
              ? "Pantau pekerjaan dan laporan tim kamu."
              : "Berikut progres pekerjaan yang ditugaskan kepada kamu."}
          </p>
        </div>
        {admin && (
          <Link
            to="/admin/jobs"
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700"
          >
            + Buat pekerjaan
          </Link>
        )}
      </div>
      {error && (
        <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{label}</p>
              <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
                <Icon size={19} />
              </span>
            </div>
            <p className="mt-4 text-3xl font-bold">{loading ? "—" : value}</p>
          </div>
        ))}
      </div>
      <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-semibold">Pekerjaan terbaru</h2>
            <p className="mt-1 text-sm text-slate-500">
              Daftar pekerjaan terbaru yang relevan dengan akunmu.
            </p>
          </div>
          <Link
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-800"
            to={admin ? "/admin/jobs" : "/user/jobs"}
          >
            Lihat semua
          </Link>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Memuat data...</p>
        ) : jobs.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Belum ada pekerjaan.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {jobs.slice(0, 6).map((job) => (
              <Link
                key={job.id}
                to={`${admin ? "/admin/jobs" : "/user/jobs"}/${job.id}`}
                className="flex flex-col gap-3 px-5 py-4 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="font-semibold text-slate-800">{job.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {admin
                      ? `Ditugaskan kepada ${job.assignee_name}`
                      : `Dibuat oleh ${job.creator_name}`}{" "}
                    · Deadline: {job.deadline || "Tidak ditentukan"}
                  </p>
                </div>
                <StatusBadge status={job.status} />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

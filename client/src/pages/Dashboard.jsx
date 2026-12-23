import { useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  FileClock,
  Plus,
  TriangleAlert,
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

function monthKey(value) {
  return value ? String(value).slice(0, 7) : "";
}

function isOverdue(job) {
  if (!job.deadline || job.status === "completed") return false;
  const deadline = new Date(String(job.deadline).replace(" ", "T"));
  return !Number.isNaN(deadline.getTime()) && deadline < new Date();
}

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${colors[status] || "bg-slate-100 text-slate-600"}`}
    >
      {labels[status] || status}
    </span>
  );
}

function MonthlyTrend({ jobs }) {
  const months = useMemo(() => {
    const now = new Date();
    const result = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      return {
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        label: new Intl.DateTimeFormat("id-ID", { month: "short" }).format(date),
        created: 0,
        completed: 0,
      };
    });
    const byMonth = new Map(result.map((month) => [month.key, month]));

    for (const job of jobs) {
      const createdMonth = byMonth.get(monthKey(job.created_at));
      if (createdMonth) createdMonth.created += 1;

      if (job.status === "completed") {
        const completedMonth = byMonth.get(monthKey(job.updated_at));
        if (completedMonth) completedMonth.completed += 1;
      }
    }

    return result;
  }, [jobs]);

  const maxValue = Math.max(
    1,
    ...months.flatMap((month) => [month.created, month.completed]),
  );

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div>
        <h2 className="font-semibold text-slate-900">Tren pekerjaan bulanan</h2>
        <p className="mt-1 text-sm text-slate-500">
          Jumlah pekerjaan dibuat dibandingkan pekerjaan yang selesai dalam enam bulan terakhir.
        </p>
      </div>
      <div className="mt-5 flex flex-wrap gap-4 text-xs font-medium text-slate-600">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />
          Dibuat
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
          Selesai
        </span>
      </div>
      <div
        role="img"
        aria-label="Grafik jumlah pekerjaan dibuat dan selesai setiap bulan"
        className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-6 sm:gap-x-5"
      >
        {months.map((month) => (
          <div key={month.key} className="min-w-0 text-center">
            <div className="flex h-36 items-end justify-center gap-2 border-b border-slate-100 pb-2">
              {[
                { label: "Dibuat", value: month.created, color: "bg-indigo-500" },
                { label: "Selesai", value: month.completed, color: "bg-emerald-500" },
              ].map((bar) => (
                <div
                  key={bar.label}
                  className="flex h-full w-8 flex-col items-center justify-end gap-1"
                  title={`${bar.label}: ${bar.value}`}
                >
                  <span className="text-xs font-medium text-slate-600">
                    {bar.value}
                  </span>
                  <div
                    className={`w-5 rounded-t-md ${bar.color}`}
                    style={{
                      height: `${Math.max(4, (bar.value / maxValue) * 96)}px`,
                    }}
                  />
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs font-medium capitalize text-slate-500">
              {month.label}
            </p>
          </div>
        ))}
      </div>
      {jobs.length === 0 && (
        <p className="mt-4 text-center text-sm text-slate-400">
          Grafik akan terisi setelah ada pekerjaan.
        </p>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const admin = user?.role === "admin";
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get("/jobs")
      .then(({ data }) => {
        if (active) setJobs(data.jobs);
      })
      .catch((e) => {
        if (active) {
          setError(e.response?.data?.message || "Gagal memuat pekerjaan.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const actionJobs = jobs
    .filter((job) =>
      admin
        ? job.status === "submitted" || isOverdue(job)
        : job.status === "assigned" ||
          job.status === "revision" ||
          isOverdue(job),
    )
    .sort((a, b) => {
      const priority = (job) => {
        if (isOverdue(job)) return 0;
        if (job.status === "submitted" || job.status === "revision") return 1;
        return 2;
      };
      return priority(a) - priority(b);
    });

  const stats = [
    { label: "Total pekerjaan", value: jobs.length, icon: BriefcaseBusiness },
    {
      label: "Belum selesai",
      value: jobs.filter((job) => job.status !== "completed").length,
      icon: Clock3,
    },
    {
      label: "Menunggu pemeriksaan",
      value: jobs.filter((job) => job.status === "submitted").length,
      icon: FileClock,
    },
    {
      label: "Selesai",
      value: jobs.filter((job) => job.status === "completed").length,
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
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus size={18} />
            Buat pekerjaan
          </Link>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <TriangleAlert size={18} className="text-amber-600" />
              <h2 className="font-semibold text-slate-900">Perlu tindakan</h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {admin
                ? "Prioritas review dan pekerjaan yang melewati deadline."
                : "Pekerjaan yang perlu dimulai, direvisi, atau sudah melewati deadline."}
            </p>
          </div>
          <Link
            to={admin ? "/admin/jobs" : "/user/jobs"}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-800"
          >
            Buka daftar pekerjaan
          </Link>
        </div>
        {loading ? (
          <p className="p-5 text-sm text-slate-500">Memuat pekerjaan...</p>
        ) : actionJobs.length === 0 ? (
          <p className="p-5 text-sm text-emerald-700">
            {error ? "Data tindakan belum dapat dimuat." : "Tidak ada pekerjaan yang perlu ditindaklanjuti."}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {actionJobs.slice(0, 4).map((job) => {
              const overdue = isOverdue(job);
              const actionLabel =
                admin && job.status === "submitted"
                  ? "Perlu diperiksa"
                  : overdue
                    ? "Lewat deadline"
                    : job.status === "revision"
                      ? "Perlu revisi"
                      : "Belum dimulai";
              return (
                <Link
                  key={job.id}
                  to={`${admin ? "/admin/jobs" : "/user/jobs"}/${job.id}`}
                  className="flex flex-col gap-2 px-5 py-3 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">
                      {job.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {admin ? `User: ${job.assignee_name}` : `Deadline: ${job.deadline || "Tidak ditentukan"}`}
                    </p>
                  </div>
                  <span
                    className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
                      overdue
                        ? "bg-red-50 text-red-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {actionLabel}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
            <p className="mt-4 text-3xl font-bold">
              {loading ? "—" : value}
            </p>
          </div>
        ))}
      </div>

      <MonthlyTrend jobs={jobs} />

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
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

import { useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  FileClock,
  FileSpreadsheet,
  Search,
} from "lucide-react";
import api from "../api/axios";
import { StatusBadge } from "./Dashboard";

const statuses = [
  { key: "assigned", label: "Ditugaskan" },
  { key: "in_progress", label: "Sedang dikerjakan" },
  { key: "submitted", label: "Menunggu pemeriksaan" },
  { key: "revision", label: "Perlu revisi" },
  { key: "completed", label: "Selesai" },
];

function emptyCounts() {
  return {
    total: 0,
    assigned: 0,
    in_progress: 0,
    submitted: 0,
    revision: 0,
    completed: 0,
  };
}

export default function JobRecap() {
  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [jobsResponse, usersResponse] = await Promise.all([
          api.get("/jobs"),
          api.get("/users"),
        ]);
        if (active) {
          setJobs(jobsResponse.data.jobs);
          setUsers(usersResponse.data.users);
        }
      } catch (e) {
        if (active) {
          setError(e.response?.data?.message || "Gagal memuat rekap pekerjaan.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const countsByUser = useMemo(() => {
    const counts = new Map(
      users.map((user) => [String(user.id), emptyCounts()]),
    );
    for (const job of jobs) {
      const userCounts = counts.get(String(job.assigned_to));
      if (userCounts) {
        userCounts.total += 1;
        if (Object.hasOwn(userCounts, job.status)) {
          userCounts[job.status] += 1;
        }
      }
    }
    return counts;
  }, [jobs, users]);

  const visibleJobs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesStatus =
        statusFilter === "all" || job.status === statusFilter;
      const matchesSearch =
        !query ||
        [job.title, job.assignee_name, job.assignee_email]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [jobs, search, statusFilter]);

  async function exportSummary() {
    setError("");
    setExporting(true);
    try {
      const { data } = await api.get("/reports/export", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `rekap-pekerjaan-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(
        e.response
          ? `Gagal mengunduh rekap Excel (HTTP ${e.response.status}).`
          : "Tidak dapat terhubung ke server untuk mengunduh rekap Excel.",
      );
    } finally {
      setExporting(false);
    }
  }

  const summaryCards = [
    {
      label: "Total pekerjaan",
      value: jobs.length,
      icon: BriefcaseBusiness,
    },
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
          <p className="text-sm font-medium text-indigo-600">Laporan Admin</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Rekap Pekerjaan
          </h1>
          <p className="mt-2 text-slate-500">
            Pantau beban dan progres pekerjaan seluruh user.
          </p>
        </div>
        <button
          type="button"
          onClick={exportSummary}
          disabled={loading || exporting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FileSpreadsheet size={18} />
          {exporting ? "Menyiapkan Excel..." : "Unduh seluruh rekap Excel"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(({ label, value, icon: Icon }) => (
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

      <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold">Rekap per User</h2>
          <p className="mt-1 text-sm text-slate-500">
            Jumlah pekerjaan berdasarkan status, termasuk user tanpa pekerjaan.
          </p>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Memuat data...</p>
        ) : users.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">Belum ada user.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Akun</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  {statuses.map((status) => (
                    <th
                      key={status.key}
                      className="px-4 py-3 text-right font-semibold"
                    >
                      {status.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => {
                  const counts = countsByUser.get(String(user.id)) || emptyCounts();
                  return (
                    <tr key={user.id}>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">{user.name}</p>
                        <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            user.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {user.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right font-semibold">
                        {counts.total}
                      </td>
                      {statuses.map((status) => (
                        <td key={status.key} className="px-4 py-4 text-right">
                          {counts[status.key]}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-5 py-4 md:flex-row md:items-end">
          <div>
            <h2 className="font-semibold">Detail Pekerjaan</h2>
            <p className="mt-1 text-sm text-slate-500">
              Menampilkan {visibleJobs.length} dari {jobs.length} pekerjaan.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative">
              <span className="sr-only">Cari pekerjaan atau user</span>
              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari pekerjaan atau user"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm sm:w-64"
              />
            </label>
            <label>
              <span className="sr-only">Filter status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:w-56"
              >
                <option value="all">Semua status</option>
                {statuses.map((status) => (
                  <option key={status.key} value={status.key}>
                    {status.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Memuat data...</p>
        ) : visibleJobs.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            {jobs.length === 0
              ? "Belum ada pekerjaan."
              : "Tidak ada pekerjaan yang cocok dengan filter."}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleJobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-slate-800">{job.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {job.assignee_name} ({job.assignee_email})
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Deadline: {job.deadline || "Tidak ditentukan"} · Dibuat:{" "}
                    {String(job.created_at).slice(0, 16)}
                  </p>
                </div>
                <StatusBadge status={job.status} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

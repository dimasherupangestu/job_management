import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  FileClock,
  FileSpreadsheet,
  ShieldCheck,
} from "lucide-react";
import api from "../api/axios";

const statuses = [
  { key: "assigned_jobs", label: "Ditugaskan" },
  { key: "in_progress_jobs", label: "Sedang dikerjakan" },
  { key: "submitted_jobs", label: "Menunggu pemeriksaan" },
  { key: "revision_jobs", label: "Perlu revisi" },
  { key: "completed_jobs", label: "Selesai" },
];

export default function AdminActivity() {
  const [admins, setAdmins] = useState([]);
  const [pendingReviews, setPendingReviews] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data } = await api.get("/reports/admin-activity");
        if (active) {
          setAdmins(data.admins);
          setPendingReviews(data.pending_reviews);
        }
      } catch (e) {
        if (active) {
          setError(e.response?.data?.message || "Gagal memuat aktivitas admin.");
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

  async function exportSummary() {
    setError("");
    setExporting(true);
    try {
      const { data } = await api.get("/reports/admin-activity/export", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `aktivitas-admin-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(
        e.response
          ? `Gagal mengunduh laporan Excel (HTTP ${e.response.status}).`
          : "Tidak dapat terhubung ke server untuk mengunduh laporan Excel.",
      );
    } finally {
      setExporting(false);
    }
  }

  const totals = admins.reduce(
    (result, admin) => ({
      jobsCreated: result.jobsCreated + admin.jobs_created,
      reportsReviewed: result.reportsReviewed + admin.reports_reviewed,
      approvedReports: result.approvedReports + admin.approved_reports,
    }),
    { jobsCreated: 0, reportsReviewed: 0, approvedReports: 0 },
  );
  const cards = [
    { label: "Admin terdaftar", value: admins.length, icon: ShieldCheck },
    { label: "Pekerjaan dibuat", value: totals.jobsCreated, icon: ClipboardList },
    { label: "Laporan diperiksa", value: totals.reportsReviewed, icon: Activity },
    { label: "Menunggu pemeriksaan", value: pendingReviews, icon: FileClock },
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-600">Laporan Admin</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Aktivitas Admin
          </h1>
          <p className="mt-2 text-slate-500">
            Bandingkan pekerjaan yang dibuat dan laporan yang diperiksa oleh admin.
          </p>
        </div>
        <button
          type="button"
          onClick={exportSummary}
          disabled={loading || exporting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FileSpreadsheet size={18} />
          {exporting ? "Menyiapkan Excel..." : "Unduh laporan Excel"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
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
          <h2 className="font-semibold">Rincian Aktivitas</h2>
          <p className="mt-1 text-sm text-slate-500">
            Pekerjaan dikelompokkan berdasarkan admin pembuat. Hasil review
            dikelompokkan berdasarkan admin yang memeriksa.
          </p>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Memuat data...</p>
        ) : admins.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">Belum ada data admin.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1450px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Admin</th>
                  <th className="px-4 py-3 font-semibold">Akun</th>
                  <th className="px-4 py-3 text-right font-semibold">Pekerjaan Dibuat</th>
                  {statuses.map((status) => (
                    <th
                      key={status.key}
                      className="px-4 py-3 text-right font-semibold"
                    >
                      {status.label}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right font-semibold">Laporan Diperiksa</th>
                  <th className="px-4 py-3 text-right font-semibold">Disetujui</th>
                  <th className="px-4 py-3 text-right font-semibold">Diminta Revisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admins.map((admin) => (
                  <tr key={admin.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-800">{admin.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{admin.email}</p>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          admin.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {admin.is_active ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right font-semibold">
                      {admin.jobs_created}
                    </td>
                    {statuses.map((status) => (
                      <td key={status.key} className="px-4 py-4 text-right">
                        {admin[status.key]}
                      </td>
                    ))}
                    <td className="px-4 py-4 text-right">
                      {admin.reports_reviewed}
                    </td>
                    <td className="px-4 py-4 text-right">
                      {admin.approved_reports}
                    </td>
                    <td className="px-4 py-4 text-right">
                      {admin.revision_reports}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
        <div className="flex items-start gap-2">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <p>
            Jumlah laporan yang menunggu pemeriksaan adalah total seluruh sistem,
            karena laporan tersebut belum memiliki admin pemeriksa.
          </p>
        </div>
      </section>
    </div>
  );
}

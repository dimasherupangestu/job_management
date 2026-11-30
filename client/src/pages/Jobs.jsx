import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { StatusBadge } from "./Dashboard";
export default function Jobs() {
  const { user } = useAuth();
  const admin = user?.role === "admin";
  const [jobs, setJobs] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    assigned_to: "",
    deadline: "",
  });
  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get("/jobs");
      setJobs(data.jobs);
      if (admin) {
        const u = await api.get("/users");
        setUsers(u.data.users.filter((x) => x.is_active));
      }
    } catch (e) {
      setError(e.response?.data?.message || "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function create(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await api.post("/jobs", {
        ...form,
        assigned_to: Number(form.assigned_to),
        deadline: form.deadline || null,
      });
      setNotice(
        "Pekerjaan berhasil dibuat. Notifikasi email akan dikirim jika SMTP telah dikonfigurasi.",
      );
      setForm({ title: "", description: "", assigned_to: "", deadline: "" });
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Gagal membuat pekerjaan.");
    }
  }
  return (
    <div className="mx-auto max-w-7xl">
      <div>
        <h1 className="text-3xl font-bold">
          {admin ? "Semua Pekerjaan" : "Pekerjaan Saya"}
        </h1>
        <p className="mt-2 text-slate-500">
          {admin
            ? "Buat penugasan dan pantau laporan pekerjaan."
            : "Lihat instruksi, deadline, dan status pekerjaan."}
        </p>
      </div>
      {error && (
        <p
          role="alert"
          className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}
      {admin && (
        <form
          onSubmit={create}
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="font-semibold">Buat pekerjaan baru</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium">
              Judul pekerjaan
              <input
                required
                maxLength="180"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
                placeholder="Contoh: Pemeriksaan area cabang"
              />
            </label>
            <label className="text-sm font-medium">
              Tugaskan kepada
              <select
                required
                value={form.assigned_to}
                onChange={(e) =>
                  setForm({ ...form, assigned_to: e.target.value })
                }
                className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal"
              >
                <option value="">Pilih user</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium md:col-span-2">
              Deskripsi / instruksi
              <textarea
                required
                rows="3"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
                placeholder="Jelaskan pekerjaan dan hasil yang diharapkan"
              />
            </label>
            <label className="text-sm font-medium">
              Deadline (opsional)
              <input
                type="datetime-local"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
              />
            </label>
          </div>
          <button className="mt-4 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Buat & tugaskan
          </button>
        </form>
      )}
      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold">
            Daftar pekerjaan{" "}
            <span className="ml-1 text-sm font-normal text-slate-400">
              ({jobs.length})
            </span>
          </h2>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Memuat data...</p>
        ) : jobs.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Belum ada pekerjaan.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {jobs.map((job) => (
              <Link
                key={job.id}
                to={`${admin ? "/admin/jobs" : "/user/jobs"}/${job.id}`}
                className="flex flex-col gap-3 px-5 py-4 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="font-semibold">{job.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {admin
                      ? `User: ${job.assignee_name}`
                      : `Dibuat oleh ${job.creator_name}`}{" "}
                    · Deadline: {job.deadline || "Tidak ditentukan"}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Dibuat: {String(job.created_at).slice(0, 16)}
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

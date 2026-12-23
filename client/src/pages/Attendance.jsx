import { useEffect, useState } from "react";
import { CalendarCheck, Download, Image as ImageIcon } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

function formatNow(value, options) {
  return new Intl.DateTimeFormat("id-ID", options).format(value);
}

export default function Attendance() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [attendances, setAttendances] = useState([]);
  const [name, setName] = useState("");
  const [image, setImage] = useState(null);
  const [clock, setClock] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadAttendance() {
    try {
      const { data } = await api.get("/attendance");
      setAttendances(data.attendances);
    } catch (e) {
      setError(e.response?.data?.message || "Gagal memuat data absensi.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) {
      loadAttendance();
      return;
    }

    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [isAdmin]);

  async function submitAttendance(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("name", name);
      form.append("image", image);
      await api.post("/attendance", form);
      setName("");
      setImage(null);
      event.target.reset();
      setNotice("Absensi berhasil dikirim.");
    } catch (e) {
      setError(e.response?.data?.message || "Gagal mengirim absensi.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadExcel() {
    setBusy(true);
    setError("");
    try {
      const response = await api.get("/attendance/export", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `absensi-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.response?.data?.message || "Gagal mengunduh rekap absensi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-600">Kehadiran</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {isAdmin ? "Rekap Absensi" : "Form Absensi"}
          </h1>
          <p className="mt-2 text-slate-500">
            {isAdmin
              ? "Pantau data absensi dan unduh rekap dalam format Excel."
              : "Isi nama dan unggah foto bukti untuk mencatat kehadiran."}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            disabled={busy}
            onClick={downloadExcel}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download size={17} />
            {busy ? "Menyiapkan..." : "Unduh Excel"}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}

      {!isAdmin && (
        <form
          onSubmit={submitAttendance}
          className="mt-6 max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7"
        >
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
              <CalendarCheck size={21} />
            </span>
            <div>
              <h2 className="font-semibold">Catat kehadiran</h2>
              <p className="text-sm text-slate-500">
                Tanggal dan jam dicatat otomatis saat absensi dikirim.
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Tanggal
              <input
                readOnly
                value={formatNow(clock, {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
                className="mt-2 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-normal text-slate-600"
              />
            </label>
            <label className="text-sm font-medium">
              Jam
              <input
                readOnly
                value={formatNow(clock, {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hour12: false,
                })}
                className="mt-2 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-normal text-slate-600"
              />
            </label>
          </div>
          <label className="mt-4 block text-sm font-medium">
            Nama
            <input
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
              placeholder="Masukkan nama lengkap"
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Foto bukti absensi
            <input
              required
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setImage(event.target.files?.[0] || null)}
              className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm font-normal"
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              Format JPG, PNG, atau WEBP; ukuran maksimal 5 MB.
            </span>
          </label>
          <button
            disabled={busy || !image}
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Mengirim..." : "Kirim absensi"}
          </button>
        </form>
      )}

      {isAdmin && (
        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold">Semua absensi</h2>
          </div>
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Memuat data absensi...</p>
          ) : attendances.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">Belum ada data absensi.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">ID User</th>
                    <th className="px-5 py-3 font-semibold">Nama</th>
                    <th className="px-5 py-3 font-semibold">Email</th>
                    <th className="px-5 py-3 font-semibold">Tanggal</th>
                    <th className="px-5 py-3 font-semibold">Jam</th>
                    <th className="px-5 py-3 font-semibold">Foto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendances.map((attendance) => (
                    <tr key={attendance.id}>
                      <td className="px-5 py-4 text-slate-600">
                        {attendance.user_id}
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-800">
                        {attendance.attendee_name}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {attendance.email}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {attendance.attendance_date}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {attendance.attendance_time}
                      </td>
                      <td className="px-5 py-4">
                        <a
                          href={attendance.image_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          <ImageIcon size={16} /> Lihat foto
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
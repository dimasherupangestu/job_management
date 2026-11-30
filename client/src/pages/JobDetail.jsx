import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Image as ImageIcon } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { StatusBadge } from "./Dashboard";
const MAX_REPORT_IMAGES = 10;
const MAX_REPORT_UPLOAD_BYTES = 10 * 1024 * 1024;
export default function JobDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const admin = user?.role === "admin";
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState("");
  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [reviewNotes, setReviewNotes] = useState({});
  async function load() {
    try {
      const r = await api.get(`/jobs/${id}`);
      setData(r.data);
    } catch (e) {
      setError(e.response?.data?.message || "Gagal memuat detail pekerjaan.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, [id]);
  async function start() {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/jobs/${id}/start`);
      setNotice("Pekerjaan ditandai sedang dikerjakan.");
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Gagal mengubah status.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    const formElement = e.currentTarget;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("notes", notes);
      images.forEach((image) => form.append("images", image));
      await api.post(`/jobs/${id}/reports`, form);
      setNotes("");
      setImages([]);
      formElement.reset();
      setNotice("Laporan berhasil dikirim ke admin.");
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Gagal mengirim laporan.");
    } finally {
      setBusy(false);
    }
  }
  function selectImages(e) {
    const selected = Array.from(e.target.files || []);
    const totalBytes = selected.reduce((total, image) => total + image.size, 0);
    if (selected.length > MAX_REPORT_IMAGES) {
      setImages([]);
      setError(`Maksimal ${MAX_REPORT_IMAGES} foto untuk satu laporan.`);
      e.target.value = "";
      return;
    }
    if (totalBytes > MAX_REPORT_UPLOAD_BYTES) {
      setImages([]);
      setError("Total ukuran semua foto maksimal 10 MB.");
      e.target.value = "";
      return;
    }
    setImages(selected);
    setError("");
  }
  async function review(reportId, decision) {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/reports/${reportId}/review`, {
        decision,
        review_note: reviewNotes[reportId] || "",
      });
      setNotice(
        decision === "approved" ? "Laporan disetujui." : "Revisi diminta.",
      );
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Gagal memproses laporan.");
    } finally {
      setBusy(false);
    }
  }
  if (loading)
    return <p className="text-slate-500">Memuat detail pekerjaan...</p>;
  if (!data)
    return (
      <div>
        <p className="text-red-700">{error || "Pekerjaan tidak ditemukan."}</p>
        <Link
          to={admin ? "/admin/jobs" : "/user/jobs"}
          className="mt-4 inline-block text-indigo-600"
        >
          Kembali
        </Link>
      </div>
    );
  const { job, reports, history } = data;
  const canSubmit =
    !admin && ["assigned", "in_progress", "revision"].includes(job.status);
  return (
    <div className="mx-auto max-w-4xl">
      <Link
        to={admin ? "/admin/jobs" : "/user/jobs"}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Kembali ke daftar
      </Link>
      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="flex flex-col justify-between gap-3 sm:flex-row">
          <div>
            <p className="text-sm text-indigo-600">Pekerjaan #{job.id}</p>
            <h1 className="mt-1 text-2xl font-bold">{job.title}</h1>
          </div>
          <StatusBadge status={job.status} />
        </div>
        <p className="mt-5 whitespace-pre-wrap leading-7 text-slate-700">
          {job.description}
        </p>
        <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <p>
            <span className="text-slate-500">Ditugaskan kepada:</span>
            <br />
            <strong>{job.assignee_name}</strong>
          </p>
          <p>
            <span className="text-slate-500">Deadline:</span>
            <br />
            <strong>{job.deadline || "Tidak ditentukan"}</strong>
          </p>
          <p>
            <span className="text-slate-500">Dibuat oleh:</span>
            <br />
            <strong>{job.creator_name}</strong>
          </p>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        {notice && (
          <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
            {notice}
          </p>
        )}
        {!admin && job.status === "assigned" && (
          <button
            disabled={busy}
            onClick={start}
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            Mulai pekerjaan
          </button>
        )}
        {canSubmit && (
          <form
            onSubmit={submit}
            className="mt-6 border-t border-slate-100 pt-6"
          >
            <h2 className="text-lg font-semibold">Kirim laporan pekerjaan</h2>
            <p className="mt-1 text-sm text-slate-500">
              Pilih hingga 10 foto JPG, PNG, atau WEBP. Total ukuran semua foto maksimal 10 MB.
            </p>
            <label className="mt-4 block text-sm font-medium">
              Catatan hasil pekerjaan
              <textarea
                required
                rows="4"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
                placeholder="Jelaskan pekerjaan yang sudah diselesaikan..."
              />
            </label>
            <label className="mt-4 block text-sm font-medium">
              Foto bukti pekerjaan
              <input
                required
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={selectImages}
                className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm font-normal"
              />
              {images.length > 0 && (
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  {images.length} foto dipilih · {(images.reduce((total, image) => total + image.size, 0) / (1024 * 1024)).toFixed(2)} MB dari 10 MB
                </span>
              )}
            </label>
            <button
              disabled={busy || images.length === 0}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Mengirim..." : "Kirim laporan"}
            </button>
          </form>
        )}
      </div>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Riwayat laporan</h2>
        {reports.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Belum ada laporan.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {reports.map((r) => (
              <article
                key={r.id}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row">
                  <div>
                    <p className="font-semibold">Laporan #{r.id}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {r.submitter_name} · {r.created_at}
                    </p>
                  </div>
                  <span
                    className={`h-fit rounded-full px-2.5 py-1 text-xs font-semibold ${r.review_status === "approved" ? "bg-emerald-100 text-emerald-700" : r.review_status === "revision" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}
                  >
                    {r.review_status === "approved"
                      ? "Disetujui"
                      : r.review_status === "revision"
                        ? "Perlu revisi"
                        : "Menunggu pemeriksaan"}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {r.notes}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {(r.image_urls || [r.image_url]).map((imageUrl, index) => (
                    <a
                      key={`${imageUrl}-${index}`}
                      href={imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600"
                    >
                      <ImageIcon size={16} /> Lihat foto bukti {index + 1}
                    </a>
                  ))}
                </div>
                {r.review_note && (
                  <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                    <strong>Catatan admin:</strong> {r.review_note}
                  </p>
                )}
                {admin && r.review_status === "pending" && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <label className="block text-sm font-medium">
                      Catatan pemeriksaan
                      <textarea
                        rows="2"
                        value={reviewNotes[r.id] || ""}
                        onChange={(e) =>
                          setReviewNotes({
                            ...reviewNotes,
                            [r.id]: e.target.value,
                          })
                        }
                        className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
                        placeholder="Wajib diisi jika meminta revisi"
                      />
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        disabled={busy}
                        onClick={() => review(r.id, "approved")}
                        className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        Setujui laporan
                      </button>
                      <button
                        disabled={busy || !(reviewNotes[r.id] || "").trim()}
                        onClick={() => review(r.id, "revision")}
                        className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        Minta revisi
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Aktivitas pekerjaan</h2>
        <div className="mt-4 space-y-4">
          {history.map((h) => (
            <div key={h.id} className="flex gap-3">
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500" />
              <div>
                <p className="text-sm font-medium">
                  {h.action.replaceAll("_", " ")} · {h.actor_name}
                </p>
                {h.details && (
                  <p className="mt-1 text-sm text-slate-500">{h.details}</p>
                )}
                <p className="mt-1 text-xs text-slate-400">{h.created_at}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

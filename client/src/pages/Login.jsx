import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { BriefcaseBusiness } from "lucide-react";
import { useAuth } from "../context/AuthContext";
export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user)
    return <Navigate to={user.role === "admin" ? "/admin" : "/user"} replace />;
  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const logged = await login(email, password);
      navigate(logged.role === "admin" ? "/admin" : "/user", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Tidak dapat login. Periksa koneksi server.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid min-h-screen bg-white md:grid-cols-2">
      <section className="hidden flex-col justify-between bg-slate-950 p-12 text-white md:flex">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-500 p-3">
            <BriefcaseBusiness />
          </div>
          <span className="text-xl font-bold">WorkTrack</span>
        </div>
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.25em] text-indigo-300">
            Work, clearly managed.
          </p>
          <h1 className="max-w-lg text-5xl font-bold leading-tight">
            Semua pekerjaan. Satu tempat.
          </h1>
          <p className="mt-5 max-w-md leading-7 text-slate-300">
            Distribusikan tugas, laporkan hasil, dan pantau progres tim dengan
            lebih teratur.
          </p>
        </div>
        <p className="text-sm text-slate-500">Job Management System</p>
      </section>
      <section className="grid place-items-center p-6">
        <form onSubmit={submit} className="w-full max-w-md">
          <div className="mb-8 md:hidden">
            <BriefcaseBusiness className="mb-4 text-indigo-600" size={36} />
            <h1 className="text-2xl font-bold">WorkTrack</h1>
          </div>
          <h2 className="text-3xl font-bold tracking-tight">Selamat datang</h2>
          <p className="mt-2 text-slate-500">
            Masuk ke akun Job Management System kamu.
          </p>
          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}
          <label className="mt-7 block text-sm font-medium">Email</label>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            placeholder="nama@perusahaan.com"
          />
          <label className="mt-5 block text-sm font-medium">Password</label>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            placeholder="Masukkan password"
          />
          <button
            disabled={busy}
            className="mt-7 w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? "Memproses..." : "Masuk"}
          </button>
          <p className="mt-5 text-center text-xs leading-5 text-slate-500">
            Akun user dibuat oleh admin. Jika belum memiliki akun, hubungi
            admin.
          </p>
        </form>
      </section>
    </div>
  );
}

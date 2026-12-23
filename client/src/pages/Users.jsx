import { useEffect, useState } from "react";
import api from "../api/axios";
export default function Users() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      const { data } = await api.get("/users");
      setUsers(data.users);
    } catch (e) {
      setError(e.response?.data?.message || "Gagal memuat user.");
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function create(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await api.post("/users", form);
      setForm({ name: "", email: "", password: "" });
      setNotice("Akun user berhasil dibuat.");
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Gagal membuat akun.");
    } finally {
      setBusy(false);
    }
  }
  async function toggle(u) {
    setError("");
    try {
      await api.patch(`/users/${u.id}/active`, { is_active: !u.is_active });
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Gagal mengubah status user.");
    }
  }
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-bold">Kelola User</h1>
      <p className="mt-2 text-slate-500">
        Buat akun user dan kelola akses ke sistem.
      </p>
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
      <form
        onSubmit={create}
        className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="font-semibold">Buat akun user</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <label className="text-sm font-medium">
            Nama
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
          </label>
          <label className="text-sm font-medium">
            Email
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
          </label>
          <label className="text-sm font-medium">
            Password (min. 8 karakter)
            <input
              required
              minLength="8"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
            />
          </label>
        </div>
        <button
          disabled={busy}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Menyimpan..." : "Buat akun"}
        </button>
      </form>
      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold">Daftar user ({users.length})</h2>
        </div>
        {users.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">Belum ada user.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-semibold">{u.name}</p>
                  <p className="mt-1 text-sm text-slate-500">{u.email}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Dibuat: {String(u.created_at).slice(0, 10)}
                  </p>
                </div>
                <button
                  onClick={() => toggle(u)}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${u.is_active ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "  bg-red-50 text-red-700 hover:bg-red-100"}`}
                >
                  {u.is_active ? " Aktifkan" : "Nonaktifkan"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

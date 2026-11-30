import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { HttpError } from '../utils/http-error.js';

export async function listUsers(req, res) {
  const [rows] = await pool.execute("SELECT id, name, email, role, is_active, created_at FROM users WHERE role = 'user' ORDER BY name");
  res.json({ users: rows });
}
export async function createUser(req, res) {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) throw new HttpError(400, 'Nama, email valid, dan password minimal 8 karakter wajib diisi.');
  const hash = await bcrypt.hash(password, 12);
  try {
    const [result] = await pool.execute("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'user')", [name, email, hash]);
    res.status(201).json({ message: 'Akun user berhasil dibuat.', user: { id: result.insertId, name, email, role: 'user' } });
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Email sudah terdaftar.'); throw e; }
}
export async function setUserActive(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, 'ID user tidak valid.');
  const active = Boolean(req.body.is_active);
  const [result] = await pool.execute("UPDATE users SET is_active = ? WHERE id = ? AND role = 'user'", [active, id]);
  if (!result.affectedRows) throw new HttpError(404, 'User tidak ditemukan.');
  res.json({ message: active ? 'User diaktifkan.' : 'User dinonaktifkan.' });
}

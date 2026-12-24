import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { HttpError } from '../utils/http-error.js';

export async function listUsers(req, res) {
  const { rows } = await pool.query("SELECT id, name, email, role, is_active, created_at FROM users WHERE role = 'user' ORDER BY name");
  res.json({ users: rows });
}
export async function createUser(req, res) {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) throw new HttpError(400, 'Nama, email valid, dan password minimal 8 karakter wajib diisi.');
  const hash = await bcrypt.hash(password, 12);
  try {
    const { rows } = await pool.query("INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'user') RETURNING id", [name, email, hash]);
    res.status(201).json({ message: 'Akun user berhasil dibuat.', user: { id: rows[0].id, name, email, role: 'user' } });
  } catch (e) { if (e.code === '23505') throw new HttpError(409, 'Email sudah terdaftar.'); throw e; }
}
export async function setUserActive(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, 'ID user tidak valid.');
  const active = Boolean(req.body.is_active);
  const { rowCount } = await pool.query("UPDATE users SET is_active = $1 WHERE id = $2 AND role = 'user'", [active, id]);
  if (!rowCount) throw new HttpError(404, 'User tidak ditemukan.');
  res.json({ message: active ? 'User diaktifkan.' : 'User dinonaktifkan.' });
}

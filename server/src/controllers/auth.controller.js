import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { HttpError } from '../utils/http-error.js';

export async function login(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) throw new HttpError(400, 'Email dan password wajib diisi.');
  const { rows } = await pool.query('SELECT id, name, email, password_hash, role, is_active FROM users WHERE email = $1 LIMIT 1', [email]);
  const user = rows[0];
  if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) throw new HttpError(401, 'Email atau password salah.');
  const token = jwt.sign({ sub: String(user.id), role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });
  res.json({ message: 'Login berhasil.', token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}
export async function me(req, res) { res.json({ user: req.user }); }

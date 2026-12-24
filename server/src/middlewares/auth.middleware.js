import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { HttpError } from '../utils/http-error.js';

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new HttpError(401, 'Silakan login terlebih dahulu.');
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query('SELECT id, name, email, role, is_active FROM users WHERE id = $1 LIMIT 1', [payload.sub]);
    const user = rows[0];
    if (!user || !user.is_active) throw new HttpError(401, 'Akun tidak ditemukan atau dinonaktifkan.');
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    next();
  } catch (error) {
    next(error instanceof HttpError ? error : new HttpError(401, 'Token tidak valid atau kedaluwarsa.'));
  }
}

import 'dotenv/config';
import app from './app.js';
import pool from './config/db.js';
const port = Number(process.env.PORT || 4000);
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET wajib diisi dengan secret acak minimal 32 karakter.'); process.exit(1);
}
try {
  await pool.query('SELECT 1');
  app.listen(port, () => console.log(`API berjalan di http://localhost:${port}`));
} catch (error) {
  console.error('Tidak dapat terhubung ke MySQL:', error.message);
  process.exit(1);
}

import "dotenv/config";
import bcrypt from "bcryptjs";
import pool from "../src/config/db.js";

const [name, emailArg, password] = process.argv.slice(2);
const email = String(emailArg || "")
  .trim()
  .toLowerCase();
if (
  !name ||
  !/^\S+@\S+\.\S+$/.test(email) ||
  !password ||
  password.length < 8
) {
  console.error(
    'Penggunaan: npm run create-admin -- "Nama Admin" admin@contoh.com PasswordMinimal8',
  );
  process.exit(1);
}
try {
  const hash = await bcrypt.hash(password, 12);
  await pool.execute(
    "INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin')",
    [name, email, hash],
  );
  console.log(`Admin berhasil dibuat: ${email}`);
} catch (e) {
  console.error(
    e.code === "ER_DUP_ENTRY" ? "Email sudah terdaftar." : e.message,
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}

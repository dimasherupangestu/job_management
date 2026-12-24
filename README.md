# Job Management System

Aplikasi job management dengan React + Vite + Tailwind CSS, Node.js + Express, PostgreSQL (Supabase), JWT, Nodemailer/SMTP, dan Cloudinary.

## Kebutuhan
- Node.js 20 LTS atau versi LTS yang masih didukung
- PostgreSQL 15+
- Akun Cloudinary
- Kredensial SMTP (opsional saat pengembangan, diperlukan untuk email sungguhan)

## 1. Siapkan database
Buat project Supabase, lalu jalankan `server/database/schema.sql` melalui SQL Editor Supabase. Untuk koneksi dari Vercel, gunakan connection string Supabase yang sesuai deployment serverless (disarankan transaction pooler).

Jika sebelumnya memakai MySQL, schema ini hanya membuat struktur PostgreSQL baru; data lama tidak dipindahkan otomatis. Ekspor dan migrasikan data secara terpisah sebelum mengalihkan aplikasi produksi.

## 2. Siapkan backend

```bash
cd server
npm install
```

Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL`, `JWT_SECRET`, Cloudinary, dan SMTP. Gunakan connection string PostgreSQL Supabase; jangan commit `.env`. JWT_SECRET harus berupa nilai acak panjang minimal 32 karakter.

Buat akun admin pertama:

```bash
npm run create-admin -- "Admin Utama" admin@contoh.com "PasswordAman123!"
```

Jalankan API:

```bash
npm run dev
```

API default: `http://localhost:4000`; health check: `http://localhost:4000/api/health`.

## 3. Siapkan frontend
Buka terminal baru:

```bash
cd client
npm install
```

Salin `client/.env.example` menjadi `client/.env`, arahkan `VITE_API_URL` ke API lokal, lalu jalankan:

```bash
npm run dev
```

Buka URL Vite yang muncul, biasanya `http://localhost:5173`.

## 4. Deploy Supabase + Vercel
1. Supabase menjadi host PostgreSQL. Jalankan schema melalui SQL Editor dan simpan connection string database sebagai `DATABASE_URL`.
2. Buat project Vercel untuk backend dengan repository yang sama dan Root Directory `server`. Vercel mendeteksi Express dari `src/app.js`; atur environment `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL`, kredensial Cloudinary, dan SMTP sesuai kebutuhan.
3. Buat project Vercel kedua untuk frontend dengan Root Directory `client`. Atur `VITE_API_URL` ke URL backend ditambah `/api`, misalnya `https://nama-api.vercel.app/api`.
4. Isi `CLIENT_URL` di project backend dengan origin frontend Vercel, tanpa path atau garis miring di akhir.
5. Setelah deploy, uji endpoint `https://nama-api.vercel.app/api/health`, login, unggah foto, absensi, dan unduh Excel.

Vercel Functions bersifat serverless dan memiliki batas request body. Upload gambar saat ini menggunakan multipart melalui API dan total foto laporan dibatasi 10 MB; uji upload pada deployment. Jika melewati batas platform, gunakan upload langsung bertanda tangan ke Cloudinary dari browser.

## 5. Endpoint utama

| Method | Endpoint | Akses | Fungsi |
|---|---|---|---|
| POST | `/api/auth/login` | Publik | Login |
| GET | `/api/auth/me` | Login | Profil sesi |
| GET/POST | `/api/users` | Admin | Daftar/buat user |
| PATCH | `/api/users/:id/active` | Admin | Aktif/nonaktif user |
| GET | `/api/jobs` | Login | Daftar pekerjaan sesuai role |
| POST | `/api/jobs` | Admin | Buat pekerjaan dan tugaskan user |
| GET | `/api/jobs/:id` | Admin/penerima | Detail, laporan, riwayat |
| PATCH | `/api/jobs/:id/start` | User penerima | Mulai pekerjaan |
| POST | `/api/jobs/:id/reports` | User penerima | Kirim laporan multipart (`notes`, hingga 10 `images`, total foto maksimal 10 MB) |
| PATCH | `/api/reports/:reportId/review` | Admin | Setujui atau minta revisi |
| POST | `/api/attendance` | User | Kirim nama dan foto absensi (multipart: `name`, `image`); ID dan waktu dicatat server |
| GET | `/api/attendance` | Login | Riwayat pribadi untuk user; seluruh data untuk admin |
| GET | `/api/attendance/export` | Admin | Unduh rekap absensi Excel (`.xlsx`) |

## 6. Alur uji manual
1. Pastikan PostgreSQL berjalan dan schema telah diimpor.
2. Isi `.env` backend dan buat akun admin.
3. Jalankan backend dan frontend pada dua terminal.
4. Login sebagai admin, buat akun user pada menu Kelola User.
5. Buat pekerjaan dan tugaskan ke user tersebut.
6. Login sebagai user di browser lain atau setelah logout, mulai pekerjaan, lalu kirim catatan dan satu atau beberapa foto bukti.
7. Login kembali sebagai admin, buka detail pekerjaan, lalu setujui atau minta revisi.
8. Pastikan email diterima setelah SMTP dikonfigurasi. Jika SMTP belum diisi, aksi aplikasi tetap tersimpan namun email dilewati dan dicatat di log server.
9. User dapat mengirim absensi dari menu Absensi. Admin dapat melihat seluruh data dan mengunduh rekap Excel dari menu Rekap Absensi.

## Catatan keamanan dan batasan versi awal
- Token JWT disimpan di localStorage pada starter ini. Untuk deployment dengan risiko tinggi, pertimbangkan sesi cookie HttpOnly/Secure/SameSite dan mitigasi CSRF.
- Gunakan HTTPS, secret unik, dan jangan commit file `.env`.
- Upload foto laporan pekerjaan menerima hingga 10 gambar JPG/PNG/WEBP dengan total ukuran maksimal 10 MB. Foto absensi tetap dibatasi satu gambar maksimal 5 MB. Untuk keamanan produksi, tambahkan pemeriksaan signature file, logging, serta kebijakan retensi file.
- Email berjalan asinkron; kegagalan SMTP dicatat di log dan tidak membatalkan transaksi pekerjaan/laporan.
- Versi awal ini belum memiliki pagination, pencarian, reset password, audit log keamanan, atau penghapusan gambar Cloudinary saat data dihapus.
- Lakukan pengujian integrasi dan keamanan sebelum deployment produksi. Kode ini belum dinyatakan sudah dijalankan atau diuji di lingkungan Anda.

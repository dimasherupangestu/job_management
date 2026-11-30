# Job Management System

Aplikasi job management dengan React + Vite + Tailwind CSS, Node.js + Express, MySQL, JWT, Nodemailer/SMTP, dan Cloudinary.

## Kebutuhan
- Node.js 20 LTS atau versi LTS yang masih didukung
- MySQL 8+
- Akun Cloudinary
- Kredensial SMTP (opsional saat pengembangan, diperlukan untuk email sungguhan)

## 1. Siapkan database
Jalankan `server/database/schema.sql` melalui MySQL Workbench atau CLI:

```bash
mysql -u root -p < server/database/schema.sql
```

## 2. Siapkan backend

```bash
cd server
npm install
```

Salin `.env.example` menjadi `.env`, lalu isi koneksi MySQL, JWT_SECRET, Cloudinary, dan SMTP. JWT_SECRET harus berupa nilai acak panjang minimal 32 karakter.
Jika database sudah dibuat, jalankan kembali `server/database/schema.sql` agar tabel absensi dan tabel foto tambahan laporan dibuat.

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

Salin `client/.env.example` menjadi `client/.env`, lalu jalankan:

```bash
npm run dev
```

Buka URL Vite yang muncul, biasanya `http://localhost:5173`.

## 4. Endpoint utama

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

## 5. Alur uji manual
1. Pastikan MySQL berjalan dan schema telah diimpor.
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

import ExcelJS from 'exceljs';
import cloudinary from '../config/cloudinary.js';
import pool from '../config/db.js';
import { HttpError } from '../utils/http-error.js';
import { addSignatureBlock } from '../utils/excel.js';
import { sendEmail } from '../services/email.service.js';

const jobStatusLabels = {
  assigned: 'Ditugaskan',
  in_progress: 'Sedang dikerjakan',
  submitted: 'Menunggu pemeriksaan',
  revision: 'Perlu revisi',
  completed: 'Selesai',
};

function formatWorksheet(worksheet) {
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: worksheet.columns.length },
  };
  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4F46E5' },
  };
}

async function getAdminActivitySummary() {
  const { rows: admins } = await pool.query(`
    SELECT a.id, a.name, a.email, a.is_active,
      COUNT(j.id) AS jobs_created,
      SUM(CASE WHEN j.status = 'assigned' THEN 1 ELSE 0 END) AS assigned_jobs,
      SUM(CASE WHEN j.status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_jobs,
      SUM(CASE WHEN j.status = 'submitted' THEN 1 ELSE 0 END) AS submitted_jobs,
      SUM(CASE WHEN j.status = 'revision' THEN 1 ELSE 0 END) AS revision_jobs,
      SUM(CASE WHEN j.status = 'completed' THEN 1 ELSE 0 END) AS completed_jobs
    FROM users a
    LEFT JOIN jobs j ON j.created_by = a.id
    WHERE a.role = 'admin'
    GROUP BY a.id, a.name, a.email, a.is_active
    ORDER BY a.name
  `);
  const { rows: reviews } = await pool.query(`
    SELECT reviewed_by AS admin_id,
      COUNT(*) AS reports_reviewed,
      SUM(CASE WHEN review_status = 'approved' THEN 1 ELSE 0 END) AS approved_reports,
      SUM(CASE WHEN review_status = 'revision' THEN 1 ELSE 0 END) AS revision_reports
    FROM reports
    WHERE reviewed_by IS NOT NULL
    GROUP BY reviewed_by
  `);
  const { rows: pendingRows } = await pool.query(
    "SELECT COUNT(*) AS pending_reviews FROM reports WHERE review_status = 'pending'",
  );
  const pending = pendingRows[0];
  const reviewsByAdmin = new Map(
    reviews.map((review) => [String(review.admin_id), review]),
  );
  const count = (value) => Number(value || 0);

  return {
    pending_reviews: count(pending.pending_reviews),
    admins: admins.map((admin) => {
      const review = reviewsByAdmin.get(String(admin.id)) || {};
      return {
        ...admin,
        is_active: Boolean(admin.is_active),
        jobs_created: count(admin.jobs_created),
        assigned_jobs: count(admin.assigned_jobs),
        in_progress_jobs: count(admin.in_progress_jobs),
        submitted_jobs: count(admin.submitted_jobs),
        revision_jobs: count(admin.revision_jobs),
        completed_jobs: count(admin.completed_jobs),
        reports_reviewed: count(review.reports_reviewed),
        approved_reports: count(review.approved_reports),
        revision_reports: count(review.revision_reports),
      };
    }),
  };
}

export async function getAdminActivity(req, res) {
  res.json(await getAdminActivitySummary());
}

export async function exportAdminActivity(req, res) {
  const { admins } = await getAdminActivitySummary();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = req.user.name;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Aktivitas Admin');
  sheet.columns = [
    { header: 'ID Admin', key: 'id', width: 14 },
    { header: 'Nama Admin', key: 'name', width: 28 },
    { header: 'Email', key: 'email', width: 32 },
    { header: 'Status Akun', key: 'account_status', width: 16 },
    { header: 'Pekerjaan Dibuat', key: 'jobs_created', width: 20 },
    { header: 'Ditugaskan', key: 'assigned_jobs', width: 16 },
    { header: 'Sedang Dikerjakan', key: 'in_progress_jobs', width: 22 },
    { header: 'Menunggu Pemeriksaan', key: 'submitted_jobs', width: 24 },
    { header: 'Perlu Revisi', key: 'revision_jobs', width: 16 },
    { header: 'Selesai', key: 'completed_jobs', width: 14 },
    { header: 'Laporan Diperiksa', key: 'reports_reviewed', width: 20 },
    { header: 'Disetujui', key: 'approved_reports', width: 14 },
    { header: 'Diminta Revisi', key: 'revision_reports', width: 18 },
  ];
  sheet.addRows(admins.map((admin) => ({
    ...admin,
    account_status: admin.is_active ? 'Aktif' : 'Nonaktif',
  })));
  formatWorksheet(sheet);
  addSignatureBlock(sheet, 'Bapak Rendra');

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `aktivitas-admin-${new Date().toISOString().slice(0, 10)}.xlsx`;
  res
    .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    .set('Content-Disposition', `attachment; filename="${filename}"`)
    .send(Buffer.from(buffer));
}

export async function exportJobSummary(req, res) {
  const { rows: users } = await pool.query(`
    SELECT u.id, u.name, u.email, u.is_active, u.created_at,
      COUNT(j.id) AS total_jobs,
      SUM(CASE WHEN j.status = 'assigned' THEN 1 ELSE 0 END) AS assigned_jobs,
      SUM(CASE WHEN j.status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_jobs,
      SUM(CASE WHEN j.status = 'submitted' THEN 1 ELSE 0 END) AS submitted_jobs,
      SUM(CASE WHEN j.status = 'revision' THEN 1 ELSE 0 END) AS revision_jobs,
      SUM(CASE WHEN j.status = 'completed' THEN 1 ELSE 0 END) AS completed_jobs
    FROM users u
    LEFT JOIN jobs j ON j.assigned_to = u.id
    WHERE u.role = 'user'
    GROUP BY u.id, u.name, u.email, u.is_active, u.created_at
    ORDER BY u.name
  `);
  const { rows: jobs } = await pool.query(`
    SELECT j.id, j.title, j.description, u.name AS assignee_name,
      u.email AS assignee_email, j.status, j.deadline, j.created_at, j.updated_at
    FROM jobs j
    JOIN users u ON u.id = j.assigned_to
    WHERE u.role = 'user'
    ORDER BY u.name, j.created_at DESC
  `);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = req.user.name;
  workbook.created = new Date();

  const userSheet = workbook.addWorksheet('Rekap User');
  userSheet.columns = [
    { header: 'ID User', key: 'id', width: 12 },
    { header: 'Nama', key: 'name', width: 28 },
    { header: 'Email', key: 'email', width: 32 },
    { header: 'Status Akun', key: 'account_status', width: 16 },
    { header: 'Tanggal Daftar', key: 'created_at', width: 22 },
    { header: 'Total Pekerjaan', key: 'total_jobs', width: 18 },
    { header: 'Ditugaskan', key: 'assigned_jobs', width: 16 },
    { header: 'Sedang Dikerjakan', key: 'in_progress_jobs', width: 22 },
    { header: 'Menunggu Pemeriksaan', key: 'submitted_jobs', width: 24 },
    { header: 'Perlu Revisi', key: 'revision_jobs', width: 16 },
    { header: 'Selesai', key: 'completed_jobs', width: 14 },
  ];
  userSheet.addRows(users.map((user) => ({
    ...user,
    account_status: user.is_active ? 'Aktif' : 'Nonaktif',
  })));
  formatWorksheet(userSheet);
  addSignatureBlock(userSheet, 'Bapak Rendra');

  const jobSheet = workbook.addWorksheet('Detail Pekerjaan');
  jobSheet.columns = [
    { header: 'ID Pekerjaan', key: 'id', width: 16 },
    { header: 'Nama User', key: 'assignee_name', width: 28 },
    { header: 'Email User', key: 'assignee_email', width: 32 },
    { header: 'Judul Pekerjaan', key: 'title', width: 36 },
    { header: 'Deskripsi', key: 'description', width: 60 },
    { header: 'Status', key: 'status', width: 24 },
    { header: 'Deadline', key: 'deadline', width: 22 },
    { header: 'Dibuat', key: 'created_at', width: 22 },
    { header: 'Terakhir Diperbarui', key: 'updated_at', width: 24 },
  ];
  jobSheet.addRows(jobs.map((job) => ({
    ...job,
    status: jobStatusLabels[job.status] || job.status,
  })));
  formatWorksheet(jobSheet);
  addSignatureBlock(jobSheet, 'Bapak Rendra');

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `rekap-pekerjaan-${new Date().toISOString().slice(0, 10)}.xlsx`;
  res
    .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    .set('Content-Disposition', `attachment; filename="${filename}"`)
    .send(Buffer.from(buffer));
}

function uploadBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: 'job-management/proofs', resource_type: 'image' }, (error, result) => error ? reject(error) : resolve(result));
    stream.end(buffer);
  });
}

async function destroyUploadedImages(images) {
  const results = await Promise.allSettled(
    images.map((image) => cloudinary.uploader.destroy(image.public_id)),
  );
  for (const result of results) {
    if (result.status === 'rejected') {
      console.error('[cloudinary] Gagal membersihkan foto laporan:', result.reason.message);
    }
  }
}

export async function submitReport(req, res) {
  const jobId = Number(req.params.id);
  const notes = String(req.body.notes || '').trim();
  if (!notes) throw new HttpError(400, 'Catatan laporan wajib diisi.');
  const files = req.files || [];
  if (files.length === 0) throw new HttpError(400, 'Minimal satu foto bukti pekerjaan wajib diunggah.');
  const { rows: jobs } = await pool.query(`SELECT j.*,u.name AS assignee_name,u.email AS assignee_email,c.email AS admin_email FROM jobs j JOIN users u ON u.id=j.assigned_to JOIN users c ON c.id=j.created_by WHERE j.id=$1`, [jobId]);
  const job = jobs[0];
  if (!job) throw new HttpError(404, 'Pekerjaan tidak ditemukan.');
  if (req.user.role !== 'user' || Number(job.assigned_to) !== Number(req.user.id)) throw new HttpError(403, 'Anda tidak memiliki akses untuk melaporkan pekerjaan ini.');
  if (!['in_progress','revision','assigned'].includes(job.status)) throw new HttpError(409, 'Pekerjaan ini tidak dapat menerima laporan pada status saat ini.');

  const uploadResults = await Promise.allSettled(files.map((file) => uploadBuffer(file.buffer)));
  const uploaded = uploadResults
    .filter((result) => result.status === 'fulfilled')
    .map((result) => result.value);
  const failedUpload = uploadResults.find((result) => result.status === 'rejected');
  if (failedUpload) {
    console.error('[cloudinary] Upload foto laporan gagal:', failedUpload.reason.message);
    await destroyUploadedImages(uploaded);
    throw new HttpError(502, 'Gagal mengunggah foto. Periksa konfigurasi Cloudinary lalu coba lagi.');
  }

  let conn;
  let reportId;
  try {
    conn = await pool.connect();
    await conn.query('BEGIN');
    const { rows } = await conn.query('INSERT INTO reports (job_id,submitted_by,notes,image_url,cloudinary_public_id) VALUES ($1,$2,$3,$4,$5) RETURNING id', [jobId, req.user.id, notes, uploaded[0].secure_url, uploaded[0].public_id]);
    reportId = rows[0].id;
    for (const [index, image] of uploaded.slice(1).entries()) {
      await conn.query(
        'INSERT INTO report_images (report_id,image_url,cloudinary_public_id,sort_order) VALUES ($1,$2,$3,$4)',
        [reportId, image.secure_url, image.public_id, index + 1],
      );
    }
    await conn.query("UPDATE jobs SET status='submitted' WHERE id=$1", [jobId]);
    await conn.query('INSERT INTO job_history (job_id,actor_id,action,details) VALUES ($1,$2,$3,$4)', [jobId, req.user.id, 'report_submitted', `Laporan #${reportId} dikirim.`]);
    await conn.query('COMMIT');
  } catch (e) {
    if (conn) {
      try {
        await conn.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('[database] Rollback laporan gagal:', rollbackError.message);
      }
    }
    await destroyUploadedImages(uploaded);
    throw e;
  } finally { conn?.release(); }

  const imageUrls = uploaded.map((image) => image.secure_url);
  sendEmail({ to: job.admin_email, subject: `Laporan pekerjaan masuk: ${job.title}`, text: `Halo Admin,

${req.user.name} telah mengirim laporan untuk pekerjaan "${job.title}".

Catatan: ${notes}
Bukti:
${imageUrls.join('\n')}

Silakan login untuk memeriksa laporan.` }).catch(e => console.error('[email] Gagal mengirim notifikasi laporan:', e.message));
  res.status(201).json({ message: 'Laporan berhasil dikirim.', report: { id: reportId, job_id: jobId, notes, image_url: imageUrls[0], image_urls: imageUrls, review_status: 'pending' } });
}
export async function reviewReport(req, res) {
  const reportId = Number(req.params.reportId);
  const decision = String(req.body.decision || '');
  const reviewNote = String(req.body.review_note || '').trim();
  if (!['approved','revision'].includes(decision)) throw new HttpError(400, 'Keputusan harus approved atau revision.');
  if (decision === 'revision' && !reviewNote) throw new HttpError(400, 'Catatan wajib diisi ketika meminta revisi.');
  const conn = await pool.connect();
  let report, job;
  try {
    await conn.query('BEGIN');
    const { rows } = await conn.query(`SELECT r.*,j.title,j.assigned_to,u.name AS assignee_name,u.email AS assignee_email FROM reports r JOIN jobs j ON j.id=r.job_id JOIN users u ON u.id=j.assigned_to WHERE r.id=$1 FOR UPDATE`, [reportId]);
    report = rows[0];
    if (!report) throw new HttpError(404, 'Laporan tidak ditemukan.');
    if (report.review_status !== 'pending') throw new HttpError(409, 'Laporan ini sudah diperiksa.');
    await conn.query('UPDATE reports SET review_status=$1,review_note=$2,reviewed_by=$3,reviewed_at=CURRENT_TIMESTAMP WHERE id=$4', [decision, reviewNote || null, req.user.id, reportId]);
    const newStatus = decision === 'approved' ? 'completed' : 'revision';
    await conn.query('UPDATE jobs SET status=$1 WHERE id=$2', [newStatus, report.job_id]);
    await conn.query('INSERT INTO job_history (job_id,actor_id,action,details) VALUES ($1,$2,$3,$4)', [report.job_id, req.user.id, decision === 'approved' ? 'report_approved' : 'revision_requested', reviewNote || 'Laporan disetujui.']);
    await conn.query('COMMIT');
    job = { title: report.title, name: report.assignee_name, email: report.assignee_email };
  } catch (e) {
    await conn.query('ROLLBACK');
    throw e;
  } finally { conn.release(); }
  sendEmail({ to: job.email, subject: `Pembaruan laporan: ${job.title}`, text: decision === 'approved' ? `Halo ${job.name}, laporan pekerjaan "${job.title}" telah disetujui admin.` : `Halo ${job.name}, laporan pekerjaan "${job.title}" perlu direvisi.

Catatan admin: ${reviewNote}

Silakan perbaiki dan kirim ulang laporan.` }).catch(e => console.error('[email] Gagal mengirim notifikasi review:', e.message));
  res.json({ message: decision === 'approved' ? 'Laporan disetujui; pekerjaan selesai.' : 'Revisi berhasil diminta.' });
}

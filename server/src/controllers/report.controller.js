import cloudinary from '../config/cloudinary.js';
import pool from '../config/db.js';
import { HttpError } from '../utils/http-error.js';
import { sendEmail } from '../services/email.service.js';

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
  const [jobs] = await pool.execute(`SELECT j.*,u.name AS assignee_name,u.email AS assignee_email,c.email AS admin_email FROM jobs j JOIN users u ON u.id=j.assigned_to JOIN users c ON c.id=j.created_by WHERE j.id=?`, [jobId]);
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
    conn = await pool.getConnection();
    await conn.beginTransaction();
    const [result] = await conn.execute('INSERT INTO reports (job_id,submitted_by,notes,image_url,cloudinary_public_id) VALUES (?,?,?,?,?)', [jobId, req.user.id, notes, uploaded[0].secure_url, uploaded[0].public_id]);
    reportId = result.insertId;
    for (const [index, image] of uploaded.slice(1).entries()) {
      await conn.execute(
        'INSERT INTO report_images (report_id,image_url,cloudinary_public_id,sort_order) VALUES (?,?,?,?)',
        [reportId, image.secure_url, image.public_id, index + 1],
      );
    }
    await conn.execute("UPDATE jobs SET status='submitted' WHERE id=?", [jobId]);
    await conn.execute('INSERT INTO job_history (job_id,actor_id,action,details) VALUES (?,?,?,?)', [jobId, req.user.id, 'report_submitted', `Laporan #${reportId} dikirim.`]);
    await conn.commit();
  } catch (e) {
    if (conn) {
      try {
        await conn.rollback();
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
  const conn = await pool.getConnection();
  let report, job;
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute(`SELECT r.*,j.title,j.assigned_to,u.name AS assignee_name,u.email AS assignee_email FROM reports r JOIN jobs j ON j.id=r.job_id JOIN users u ON u.id=j.assigned_to WHERE r.id=? FOR UPDATE`, [reportId]);
    report = rows[0];
    if (!report) throw new HttpError(404, 'Laporan tidak ditemukan.');
    if (report.review_status !== 'pending') throw new HttpError(409, 'Laporan ini sudah diperiksa.');
    await conn.execute('UPDATE reports SET review_status=?,review_note=?,reviewed_by=?,reviewed_at=NOW() WHERE id=?', [decision, reviewNote || null, req.user.id, reportId]);
    const newStatus = decision === 'approved' ? 'completed' : 'revision';
    await conn.execute('UPDATE jobs SET status=? WHERE id=?', [newStatus, report.job_id]);
    await conn.execute('INSERT INTO job_history (job_id,actor_id,action,details) VALUES (?,?,?,?)', [report.job_id, req.user.id, decision === 'approved' ? 'report_approved' : 'revision_requested', reviewNote || 'Laporan disetujui.']);
    await conn.commit();
    job = { title: report.title, name: report.assignee_name, email: report.assignee_email };
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  sendEmail({ to: job.email, subject: `Pembaruan laporan: ${job.title}`, text: decision === 'approved' ? `Halo ${job.name}, laporan pekerjaan "${job.title}" telah disetujui admin.` : `Halo ${job.name}, laporan pekerjaan "${job.title}" perlu direvisi.

Catatan admin: ${reviewNote}

Silakan perbaiki dan kirim ulang laporan.` }).catch(e => console.error('[email] Gagal mengirim notifikasi review:', e.message));
  res.json({ message: decision === 'approved' ? 'Laporan disetujui; pekerjaan selesai.' : 'Revisi berhasil diminta.' });
}

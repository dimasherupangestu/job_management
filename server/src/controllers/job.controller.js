import pool from '../config/db.js';
import { HttpError } from '../utils/http-error.js';
import { sendEmail } from '../services/email.service.js';

async function recordHistory(conn, jobId, actorId, action, details = '') {
  await conn.query('INSERT INTO job_history (job_id, actor_id, action, details) VALUES ($1,$2,$3,$4)', [jobId, actorId, action, details]);
}
export async function listJobs(req, res) {
  const isAdmin = req.user.role === 'admin';
  const { rows: jobs } = isAdmin
    ? await pool.query(`SELECT j.*, u.name AS assignee_name, u.email AS assignee_email, c.name AS creator_name,
        (SELECT COUNT(*) FROM reports r WHERE r.job_id=j.id) AS report_count
        FROM jobs j JOIN users u ON u.id=j.assigned_to JOIN users c ON c.id=j.created_by ORDER BY j.created_at DESC`)
    : await pool.query(`SELECT j.*, u.name AS assignee_name, c.name AS creator_name,
        (SELECT COUNT(*) FROM reports r WHERE r.job_id=j.id) AS report_count
        FROM jobs j JOIN users u ON u.id=j.assigned_to JOIN users c ON c.id=j.created_by WHERE j.assigned_to=$1 ORDER BY j.created_at DESC`, [req.user.id]);
  res.json({ jobs });
}
export async function getJob(req, res) {
  const id = Number(req.params.id);
  const { rows } = await pool.query(`SELECT j.*, u.name AS assignee_name, u.email AS assignee_email, c.name AS creator_name FROM jobs j JOIN users u ON u.id=j.assigned_to JOIN users c ON c.id=j.created_by WHERE j.id=$1`, [id]);
  const job = rows[0];
  if (!job) throw new HttpError(404, 'Pekerjaan tidak ditemukan.');
  if (req.user.role !== 'admin' && Number(job.assigned_to) !== Number(req.user.id)) throw new HttpError(403, 'Anda tidak memiliki akses ke pekerjaan ini.');
  const { rows: reports } = await pool.query(`SELECT r.id,r.job_id,r.submitted_by,r.notes,r.image_url,r.review_status,r.review_note,r.reviewed_at,r.created_at,u.name AS submitter_name,rv.name AS reviewer_name FROM reports r JOIN users u ON u.id=r.submitted_by LEFT JOIN users rv ON rv.id=r.reviewed_by WHERE r.job_id=$1 ORDER BY r.created_at DESC`, [id]);
  if (reports.length > 0) {
    const reportIds = reports.map((report) => report.id);
    const { rows: additionalImages } = await pool.query(
      'SELECT report_id,image_url FROM report_images WHERE report_id = ANY($1) ORDER BY report_id,sort_order,id',
      [reportIds],
    );
    const imagesByReport = new Map();
    for (const image of additionalImages) {
      const reportId = String(image.report_id);
      if (!imagesByReport.has(reportId)) imagesByReport.set(reportId, []);
      imagesByReport.get(reportId).push(image.image_url);
    }
    for (const report of reports) {
      report.image_urls = [
        report.image_url,
        ...(imagesByReport.get(String(report.id)) || []),
      ];
    }
  }
  const { rows: history } = await pool.query(`SELECT h.id,h.action,h.details,h.created_at,u.name AS actor_name FROM job_history h JOIN users u ON u.id=h.actor_id WHERE h.job_id=$1 ORDER BY h.created_at DESC`, [id]);
  res.json({ job, reports, history });
}
export async function createJob(req, res) {
  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();
  const assignedTo = Number(req.body.assigned_to);
  let deadline = req.body.deadline ? String(req.body.deadline) : null;
  if (!title || !description || !Number.isSafeInteger(assignedTo) || assignedTo < 1) throw new HttpError(400, 'Judul, deskripsi, dan user penerima wajib diisi.');
  if (deadline && Number.isNaN(Date.parse(deadline))) throw new HttpError(400, 'Format deadline tidak valid.');
  if (deadline) deadline = deadline.replace('T', ' ').slice(0, 19);
  const conn = await pool.connect();
  let jobId;
  try {
    await conn.query('BEGIN');
    const { rows: users } = await conn.query("SELECT id,name,email FROM users WHERE id=$1 AND role='user' AND is_active=TRUE", [assignedTo]);
    if (!users[0]) throw new HttpError(400, 'User penerima tidak ditemukan atau tidak aktif.');
    const { rows } = await conn.query('INSERT INTO jobs (title,description,assigned_to,created_by,deadline) VALUES ($1,$2,$3,$4,$5) RETURNING id', [title, description, assignedTo, req.user.id, deadline]);
    jobId = rows[0].id;
    await recordHistory(conn, jobId, req.user.id, 'job_created', `Pekerjaan dibuat dan ditugaskan kepada ${users[0].name}.`);
    await conn.query('COMMIT');
    sendEmail({ to: users[0].email, subject: `Pekerjaan baru: ${title}`, text: `Halo ${users[0].name},

Anda menerima pekerjaan: ${title}

${description}

Deadline: ${deadline || 'Tidak ditentukan'}

Silakan login ke Job Management System untuk melihat detail.` }).catch(e => console.error('[email] Gagal mengirim notifikasi pekerjaan:', e.message));
    res.status(201).json({ message: 'Pekerjaan berhasil dibuat dan ditugaskan.', job: { id: jobId, title, description, assigned_to: assignedTo, created_by: req.user.id, deadline, status: 'assigned' } });
  } catch (e) {
    await conn.query('ROLLBACK');
    throw e;
  } finally { conn.release(); }
}
export async function startJob(req, res) {
  const id = Number(req.params.id);
  const conn = await pool.connect();
  try {
    await conn.query('BEGIN');
    const { rows } = await conn.query('SELECT * FROM jobs WHERE id=$1 FOR UPDATE', [id]);
    const job = rows[0];
    if (!job) throw new HttpError(404, 'Pekerjaan tidak ditemukan.');
    if (req.user.role !== 'admin' && Number(job.assigned_to) !== Number(req.user.id)) throw new HttpError(403, 'Tidak memiliki akses.');
    if (req.user.role !== 'user') throw new HttpError(400, 'Hanya user penerima yang dapat memulai pekerjaan.');
    if (!['assigned','revision'].includes(job.status)) throw new HttpError(409, 'Status pekerjaan tidak dapat diubah menjadi sedang dikerjakan.');
    await conn.query("UPDATE jobs SET status='in_progress' WHERE id=$1", [id]);
    await recordHistory(conn, id, req.user.id, 'job_started', 'Pekerjaan mulai dikerjakan.');
    await conn.query('COMMIT');
    res.json({ message: 'Pekerjaan ditandai sedang dikerjakan.' });
  } catch (e) {
    await conn.query('ROLLBACK');
    throw e;
  } finally { conn.release(); }
}

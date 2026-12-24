import ExcelJS from "exceljs";
import cloudinary from "../config/cloudinary.js";
import pool from "../config/db.js";
import { HttpError } from "../utils/http-error.js";
import { addSignatureBlock } from "../utils/excel.js";

function uploadAttendanceImage(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "job-management/attendance", resource_type: "image" },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

const attendanceQuery = `
  SELECT a.id, a.user_id, a.attendee_name, a.image_url,
         TO_CHAR(a.checked_in_at, 'YYYY-MM-DD') AS attendance_date,
         TO_CHAR(a.checked_in_at, 'HH24:MI:SS') AS attendance_time,
         u.email
  FROM attendances a
  JOIN users u ON u.id = a.user_id`;

export async function createAttendance(req, res) {
  const name = String(req.body.name || "").trim();
  if (!name) throw new HttpError(400, "Nama wajib diisi.");
  if (name.length > 120)
    throw new HttpError(400, "Nama maksimal 120 karakter.");
  if (!req.file) throw new HttpError(400, "Foto absensi wajib diunggah.");

  let uploaded;
  try {
    uploaded = await uploadAttendanceImage(req.file.buffer);
  } catch (error) {
    console.error("[cloudinary] Upload foto absensi gagal:", error.message);
    throw new HttpError(
      502,
      "Gagal mengunggah foto. Periksa konfigurasi Cloudinary lalu coba lagi.",
    );
  }

  let attendanceId;
  try {
    const { rows } = await pool.query(
      `INSERT INTO attendances (user_id, attendee_name, image_url, cloudinary_public_id, checked_in_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP) RETURNING id`,
      [req.user.id, name, uploaded.secure_url, uploaded.public_id],
    );
    attendanceId = rows[0].id;
  } catch (error) {
    cloudinary.uploader.destroy(uploaded.public_id).catch((cleanupError) => {
      console.error(
        "[cloudinary] Gagal membersihkan foto absensi:",
        cleanupError.message,
      );
    });
    throw error;
  }

  res
    .status(201)
    .json({ message: "Absensi berhasil disimpan.", id: attendanceId });
}

export async function listAttendance(req, res) {
  const isAdmin = req.user.role === "admin";
  const { rows } = isAdmin
    ? await pool.query(`${attendanceQuery} ORDER BY a.checked_in_at DESC`)
    : await pool.query(
        `SELECT a.id, a.attendee_name, a.image_url,
              TO_CHAR(a.checked_in_at, 'YYYY-MM-DD') AS attendance_date,
              TO_CHAR(a.checked_in_at, 'HH24:MI:SS') AS attendance_time
       FROM attendances a
       WHERE a.user_id = $1
       ORDER BY a.checked_in_at DESC`,
        [req.user.id],
      );
  res.json({ attendances: rows });
}

export async function exportAttendance(req, res) {
  const { rows } = await pool.query(
    `${attendanceQuery} ORDER BY a.checked_in_at DESC`,
  );
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Job Management System";
  const sheet = workbook.addWorksheet("Absensi");
  sheet.columns = [
    { header: "ID User", key: "user_id", width: 14 },
    { header: "Nama", key: "attendee_name", width: 28 },
    { header: "Email", key: "email", width: 32 },
    { header: "Tanggal", key: "attendance_date", width: 16 },
    { header: "Jam", key: "attendance_time", width: 16 },
    { header: "Foto", key: "image_url", width: 22 },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.autoFilter = { from: "A1", to: "F1" };
  for (const attendance of rows) {
    const row = sheet.addRow({
      user_id: attendance.user_id,
      attendee_name: attendance.attendee_name,
      email: attendance.email,
      attendance_date: attendance.attendance_date,
      attendance_time: attendance.attendance_time,
    });
    row.getCell("image_url").value = {
      text: "Lihat foto",
      hyperlink: attendance.image_url,
    };
  }
  addSignatureBlock(sheet, "Bapak Rendra");

  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="absensi-${new Date().toISOString().slice(0, 10)}.xlsx"`,
  );
  res.send(Buffer.from(buffer));
}

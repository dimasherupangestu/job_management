import multer from 'multer';
import { HttpError } from '../utils/http-error.js';

const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_REPORT_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_REPORT_IMAGES = 10;

function createLimitedMemoryStorage(maxTotalBytes) {
  return {
    _handleFile(req, file, callback) {
      const chunks = [];
      let fileSize = 0;
      let finished = false;

      file.stream.on('data', (chunk) => {
        if (finished) return;
        const totalSize = (req.uploadedImageBytes || 0) + chunk.length;
        if (totalSize > maxTotalBytes) {
          finished = true;
          chunks.length = 0;
          callback(new HttpError(413, 'Total ukuran seluruh foto maksimal 10 MB.'));
          file.stream.resume();
          return;
        }
        req.uploadedImageBytes = totalSize;
        fileSize += chunk.length;
        chunks.push(chunk);
      });

      file.stream.on('error', (error) => {
        if (finished) return;
        finished = true;
        callback(error);
      });

      file.stream.on('end', () => {
        if (finished) return;
        finished = true;
        callback(null, { buffer: Buffer.concat(chunks, fileSize), size: fileSize });
      });
    },
    _removeFile(req, file, callback) {
      delete file.buffer;
      callback(null);
    },
  };
}

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => allowed.has(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'File harus berupa JPG, PNG, atau WEBP.'))
});

export const reportImageUploader = multer({
  storage: createLimitedMemoryStorage(MAX_REPORT_UPLOAD_BYTES),
  limits: {
    fileSize: MAX_REPORT_UPLOAD_BYTES,
    files: MAX_REPORT_IMAGES,
    fields: 1,
    parts: MAX_REPORT_IMAGES + 1,
  },
  fileFilter: (req, file, cb) => allowed.has(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'File harus berupa JPG, PNG, atau WEBP.')),
});

export { MAX_REPORT_IMAGES };
export default uploader;

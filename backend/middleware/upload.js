const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.resolve(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const userId = req.user ? req.user._id.toString() : 'anon';
    cb(null, `${userId}_${Date.now()}_${safeBase}${ext}`);
  },
});

const allowedExtensions = new Set(['.csv', '.xlsx', '.xls']);
const allowedMimes = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'application/octet-stream',
]);

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!allowedExtensions.has(ext)) {
    return cb(new Error('Invalid file type. Only .csv, .xlsx, and .xls files are permitted.'), false);
  }
  if (file.mimetype && !allowedMimes.has(file.mimetype)) {
    return cb(new Error(`Unsupported MIME type: ${file.mimetype}`), false);
  }
  cb(null, true);
};

const maxFileSizeMb = Number(process.env.MAX_FILE_SIZE_MB || 25);

const uploadDatasetFile = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxFileSizeMb * 1024 * 1024 },
});

module.exports = { uploadDatasetFile, uploadDir };

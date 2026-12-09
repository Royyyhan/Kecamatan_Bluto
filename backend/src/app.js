const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const config = require('./config/env');
const { apiRateLimiter } = require('./middlewares/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const { UPLOADS_ROOT } = require('./middlewares/upload');
const { getUploadedFileByKey } = require('./utils/fileStorage');

const authRoutes = require('./routes/authRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const suratRoutes = require('./routes/suratRoutes');
const emergencyRoutes = require('./routes/emergencyRoutes');
const complaintRoutes = require('./routes/complaintRoutes');
const publicRoutes = require('./routes/publicRoutes');
const adminRoutes = require('./admin/routes/adminRoutes');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use('/api', apiRateLimiter);

// Hanya file publik (gambar berita, produk, galeri, profil desa) yang disajikan secara statis dari database.
// Dokumen pribadi (lampiran surat, hasil surat, foto emergency) dilayani lewat endpoint terotentikasi.
app.get('/uploads/public/*', async (req, res, next) => {
  try {
    const file = await getUploadedFileByKey(req.path, 'public');
    if (!file) return next();
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.type(file.mime_type || 'application/octet-stream').send(file.file_data);
  } catch (err) {
    next(err);
  }
});
app.use('/uploads/public', express.static(path.join(UPLOADS_ROOT, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    message: 'API DesaDigital aktif',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/surat', suratRoutes);
app.use('/api/emergency', emergencyRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;


require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const connectDB = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimiter');
const { errorHandler } = require('./middleware/errorHandler');
const { seedPlatformDefaults } = require('./utils/seedData');
const { checkAnalysisHealth } = require('./services/analysisClient');

const authRoutes = require('./routes/authRoutes');
const datasetRoutes = require('./routes/datasetRoutes');
const analysisRoutes = require('./routes/analysisRoutes');
const userRoutes = require('./routes/userRoutes');
const adminRoutes = require('./routes/adminRoutes');
const publicRoutes = require('./routes/publicRoutes');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const defaultVercelOrigins = [
  'https://frontend-six-kappa-6h9cruaoew.vercel.app',
  'http://localhost:5173',
];

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      const cleanOrigin = origin.replace(/\/+$/, '');
      const isAllowed =
        allowedOrigins.includes(cleanOrigin) ||
        defaultVercelOrigins.includes(cleanOrigin) ||
        /^https:\/\/frontend-[a-z0-9-]+\.vercel\.app$/i.test(cleanOrigin);
      if (isAllowed) {
        return cb(null, true);
      }
      const err = new Error(`Origin ${origin} is not allowed by CORS policy`);
      err.statusCode = 403;
      return cb(err);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cookieParser());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/api', apiLimiter);

let initPromise = null;
const ensureInitialized = async (_req, _res, next) => {
  try {
    if (!initPromise) {
      initPromise = (async () => {
        await connectDB();
        await seedPlatformDefaults();
      })().catch((err) => {
        initPromise = null;
        throw err;
      });
    }
    await initPromise;
    next();
  } catch (err) {
    next(err);
  }
};

app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'causalhealth-backend',
    healthEndpoint: '/api/health',
  });
});

app.use('/api', ensureInitialized);

app.get('/api/health', async (_req, res) => {
  const py = await checkAnalysisHealth();
  res.json({
    status: 'ok',
    service: 'causalhealth-backend',
    analysisService: py ? 'online' : 'offline',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/datasets', datasetRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/public', publicRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

app.use(errorHandler);

const PORT = Number(process.env.PORT || 5000);

const startServer = async () => {
  try {
    await connectDB();
    await seedPlatformDefaults();
    const server = app.listen(PORT, () => {
      console.log(`CausalHealth backend API listening on http://localhost:${PORT}`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(
          `Port ${PORT} is already in use by another backend process. Stop the existing process or change PORT in backend/.env.`
        );
      } else {
        console.error('Server error:', err.message);
      }
      process.exit(1);
    });
  } catch (err) {
    console.error('Failed to start backend server:', err.message);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = app;

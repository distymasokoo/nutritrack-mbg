import express from 'express';
import cors from 'cors';
import { requireAuth } from './auth.js';
import { errorHandler } from './errors.js';
import { query } from './db.js';
import publicRoutes from './routes/public.js';
import authRoutes from './routes/auth.js';
import masterRoutes from './routes/master.js';
import requirementRoutes from './routes/requirements.js';
import productionRoutes from './routes/productions.js';
import deliveryRoutes from './routes/deliveries.js';
import { receipts, distributions } from './routes/receipts.js';
import reportRoutes from './routes/reports.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // CORS_ORIGIN: daftar asal frontend dipisah koma, mis. "https://nutritrack.vercel.app,http://localhost:5173".
  const origins = (process.env.CORS_ORIGIN || process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  app.use(cors({ origin: origins }));
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', async (req, res, next) => {
    try {
      await query('SELECT 1');
      res.json({ ok: true, db: 'connected' });
    } catch (e) {
      next(e);
    }
  });

  app.use('/api/public', publicRoutes);
  app.use('/api/auth', authRoutes);

  app.use('/api', requireAuth);
  app.use('/api', masterRoutes);
  app.use('/api/requirements', requirementRoutes);
  app.use('/api/productions', productionRoutes);
  app.use('/api/deliveries', deliveryRoutes);
  app.use('/api/receipts', receipts);
  app.use('/api/distributions', distributions);
  app.use('/api/reports', reportRoutes);

  app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan.' }));
  app.use(errorHandler);
  return app;
}

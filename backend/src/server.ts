import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import dotenv from 'dotenv';
import { createServer } from 'http';
import path from 'path';
import { setupWebSockets } from './websockets';
import { logger } from './utils/logger';
import { prisma } from './utils/prisma';

dotenv.config();

// 2.3: Fail-fast — JWT_SECRET yoksa sunucu hiç açılmıyor
if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
  throw new Error('FATAL: JWT_SECRET ve JWT_REFRESH_SECRET env değişkenleri zorunludur. Sunucu başlatılamıyor.');
}

// Routes
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import orderRoutes from './routes/orders';
import courierRoutes from './routes/couriers';
import adminRoutes from './routes/admin';

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// ─── Serve Static Uploads ──────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, '../../uploads')));

// ─── Security Middlewares ────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", process.env.FRONTEND_URL || "http://localhost:3000"],
    },
  },
  crossOriginEmbedderPolicy: false, // For easier API integration
}));
app.use(helmet.hidePoweredBy());
app.use(helmet.hsts({ maxAge: 31536000, includeSubDomains: true, preload: true }));
app.use(helmet.noSniff());
app.use(helmet.xssFilter());
app.use(cors({
  origin: true,
  credentials: true,
}));

import { globalLimiter } from './middleware/rateLimiter';

// ─── Genel Rate Limiter ──────────────────────────────────
app.use('/api/', globalLimiter);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// ─── Health Check ────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', version: 'V4', message: 'Midyevim Backend is running healthy.' });
});

app.get('/api/v1/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      message: 'API & DB is healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Health check failed', error);
    res.status(500).json({ status: 'error', message: 'DB connection failed' });
  }
});

// ─── Swagger ─────────────────────────────────────────────
const swaggerDocument = {
  openapi: '3.0.0',
  info: { title: 'Midyevim API', version: '1.0.0', description: 'Midye dolma e-ticaret API' },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/health': { get: { summary: 'Sağlık kontrolü', tags: ['System'] } },
    '/auth/csrf-token': { get: { summary: 'CSRF token al', tags: ['Auth'] } },
    '/auth/login': { post: { summary: 'Giriş yap', tags: ['Auth'] } },
    '/auth/logout': { post: { summary: 'Çıkış yap', tags: ['Auth'] } },
    '/auth/refresh': { post: { summary: 'Token yenile', tags: ['Auth'] } },
    '/auth/me': { get: { summary: 'Mevcut kullanıcı', tags: ['Auth'] } },
    '/products': { get: { summary: 'Ürün listesi', tags: ['Products'] } },
    '/orders': {
      get: { summary: 'Sipariş listesi (korumalı)', tags: ['Orders'] },
      post: { summary: 'Sipariş oluştur', tags: ['Orders'] },
    },
    '/orders/{id}': { get: { summary: 'Tekil sipariş (public)', tags: ['Orders'] } },
    '/orders/{id}/status': { patch: { summary: 'Durum güncelle', tags: ['Orders'] } },
    '/orders/{id}/assign': { patch: { summary: 'Kurye ata (admin)', tags: ['Orders'] } },
    '/couriers/location': { post: { summary: 'Kurye konumu güncelle', tags: ['Couriers'] } },
    '/admin/dashboard': { get: { summary: 'Dashboard (admin)', tags: ['Admin'] } },
    '/admin/products': { post: { summary: 'Ürün ekle (admin)', tags: ['Admin'] } },
    '/admin/couriers': {
      get: { summary: 'Kurye listesi (admin)', tags: ['Admin'] },
      post: { summary: 'Kurye ekle (admin)', tags: ['Admin'] },
    },
    '/admin/customers': { get: { summary: 'Müşteri listesi (admin)', tags: ['Admin'] } },
  },
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'accessToken' },
      csrfAuth: { type: 'apiKey', in: 'header', name: 'CSRF-Token' }
    }
  },
  security: [{ cookieAuth: [] }, { csrfAuth: [] }]
};
app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

import customerRoutes from './routes/customer';

// ─── Routes ──────────────────────────────────────────────
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/couriers', courierRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/customer', customerRoutes);

// ─── 2.6: 404 Handler ───────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Bulunamadı' });
});

// ─── 2.6: Global Error Handler ──────────────────────────
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('İşlenmeyen hata:', err);

  if (err.code === 'P2002') {
    return res.status(409).json({ error: 'Bu kayıt zaten mevcut (Çakışma Hatası).' });
  }

  res.status(500).json({ error: 'Sunucu hatası' });
});

// ─── Graceful Shutdown ───────────────────────────────────
const gracefulShutdown = async (signal: string) => {
  logger.info(`${signal} alındı. Düzgün kapatılıyor...`);
  await prisma.$disconnect();
  process.exit(0);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

const server = createServer(app);
setupWebSockets(server);

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    logger.info(`Midyevim API ${PORT} portunda çalışıyor (${process.env.NODE_ENV || 'development'})`);
  });
}

export { app };

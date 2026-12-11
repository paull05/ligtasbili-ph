import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import { env } from './config/env.js';
import { attachRequestId, errorHandler } from './middleware/errorHandler.js';
import { v1Router } from './routes/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }
  app.use(attachRequestId);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  const origins = env.CORS_ORIGIN.split(',').map((s) => s.trim().replace(/\/+$/, ''));
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || origins.includes(origin) || env.NODE_ENV !== 'production') cb(null, true);
        else cb(new Error('CORS blocked'));
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use('/api/v1', v1Router);

  app.get('/api/docs', (_req, res) => {
    res.json({
      openapi: '3.1.0',
      info: {
        title: 'LigtasBili PH API',
        version: '1.0.0',
        description:
          'Privacy-Preserving HMAC-SHA256 Pre-Payment Scam Risk Checker & SHA-256 Tamper-Evident PNP-ACG/CICC Evidence Dossier API.',
      },
      paths: {
        '/api/v1/health': { get: { summary: 'API & PostgreSQL 16 health check' } },
        '/api/v1/check': { post: { summary: 'Privacy-safe HMAC-SHA256 identifier risk lookup' } },
        '/api/v1/evidence/upload': { post: { summary: 'Magic-byte validated screenshot/PDF upload with SHA-256 hash' } },
        '/api/v1/reports': { post: { summary: 'Submit scam report & generate private Dossier Access Key' } },
        '/api/v1/reports/{id}/dossier.pdf': { get: { summary: 'Download SHA-256 sealed PNP-ACG/CICC Evidence Dossier PDF' } },
        '/api/v1/appeals': { post: { summary: 'Submit ethical right-to-reply dispute appeal' } },
        '/api/v1/moderation/reports': { get: { summary: 'Moderator verification queue (RBAC)' } },
        '/api/v1/moderation/reports/{id}/decide': { post: { summary: 'Verify/reject report & recompute risk score' } },
        '/api/v1/moderation/appeals/{id}/resolve': { post: { summary: 'Resolve dispute appeal & clear identifier if upheld' } },
        '/api/v1/admin/users': { get: { summary: 'List staff & moderators (ADMIN only)' }, post: { summary: 'Create new Moderator or Admin account (ADMIN only)' } },
        '/api/v1/admin/users/{id}/status': { patch: { summary: 'Activate or deactivate staff account & revoke tokens (ADMIN only)' } },
        '/api/v1/auth/change-password': { post: { summary: 'Change authenticated staff password' } },
      },
    });
  });

  // Serve built React frontend automatically in single-service production deployment (e.g. Render / Railway / VPS)
  const webDistDir = path.resolve(__dirname, '../../web/dist');
  const shouldServeWeb =
    env.NODE_ENV === 'production' && env.SERVE_WEB_DIST === 'true' && fs.existsSync(path.join(webDistDir, 'index.html'));

  if (shouldServeWeb) {
    console.log(`[LigtasBili API] Serving static web bundle from ${webDistDir}`);
    app.use(express.static(webDistDir, { maxAge: '1h' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(webDistDir, 'index.html'));
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } });
  });
  app.use(errorHandler);
  return app;
}

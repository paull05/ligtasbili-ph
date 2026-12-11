import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getDb } from '../db/client.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { loginRateLimiter, lookupRateLimiter, reportRateLimiter } from '../middleware/rateLimit.js';
import { loginStaff, revokeRefresh, rotateRefresh } from '../services/auth.service.js';
import {
  buildEvidenceDossierPdf,
  listAppeals,
  listReportsForModeration,
  moderateReport,
  resolveAppeal,
  submitDisputeAppeal,
  submitScamReport,
} from '../services/report.service.js';
import { getPublicStats, lookupIdentifierRisk } from '../services/risk.service.js';
import { evidenceStorage } from '../services/storage.service.js';
import {
  changeOwnPassword,
  createStaffUser,
  listStaffUsers,
  setStaffUserActive,
} from '../services/users.service.js';

export const v1Router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const REFRESH_COOKIE = 'ligtasbili_refresh';
function setCookie(res: import('express').Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
}

// --- HEALTH & PUBLIC STATS ---
v1Router.get('/health', async (_req, res) => {
  try {
    const db = getDb();
    await db.query('SELECT 1');
    res.json({ status: 'ok', service: 'ligtasbili-ph-api', dbEngine: db.mode, timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'degraded' });
  }
});

v1Router.get('/stats', async (_req, res, next) => {
  try {
    res.json({ data: await getPublicStats() });
  } catch (err) {
    next(err);
  }
});

// --- PUBLIC PRIVACY-SAFE PRE-PAYMENT CHECKER ---
const lookupSchema = z.object({
  identifier: z.string().min(4).max(200),
  identifierType: z.enum(['MOBILE_EWALLET', 'BANK_ACCOUNT', 'SHOP_URL']),
});

v1Router.post('/check', lookupRateLimiter, async (req, res, next) => {
  try {
    const parsed = lookupSchema.parse(req.body);
    const result = await lookupIdentifierRisk(parsed.identifier, parsed.identifierType);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

// --- EVIDENCE FILE UPLOAD (MAGIC-BYTE VALIDATED + SHA-256 HASHED) ---
v1Router.post('/evidence/upload', reportRateLimiter, upload.single('file'), (req, res, next) => {
  try {
    if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Please choose a screenshot or PDF.');
    const saved = evidenceStorage.saveValidated(req.file.buffer, req.file.originalname);
    res.status(201).json({ data: saved });
  } catch (err) {
    next(err);
  }
});

// --- PUBLIC SCAM REPORT & EVIDENCE DOSSIER SUBMISSION ---
const submitReportSchema = z.object({
  rawIdentifier: z.string().min(4).max(200),
  identifierType: z.enum(['MOBILE_EWALLET', 'BANK_ACCOUNT', 'SHOP_URL']),
  modusType: z.enum([
    'ONLINE_SELLING_NON_DELIVERY',
    'FAKE_PAYMENT_RECEIPT',
    'DELIVERY_RIDER_SWITCH',
    'HIJACKED_PAGE_IMPERSONATION',
    'TASK_OR_INVESTMENT_SCAM',
    'OTHER_DIGITAL_FRAUD',
  ]),
  platform: z.string().min(2).max(60),
  paymentChannel: z.string().min(2).max(60),
  transactionRefMasked: z.string().max(80).optional().nullable(),
  amountLostPhp: z.coerce.number().min(0).max(50000000),
  incidentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  incidentSummary: z.string().min(15).max(2500),
  timelineNotes: z.string().max(2500).optional().nullable(),
  reporterAlias: z.string().max(80).optional(),
  reporterContactKey: z.string().min(3).max(120).optional(),
  consentAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'You must confirm the RA 10173 Data Privacy & Truthful Report Attestation before submitting.',
    }),
  }),
  evidenceFiles: z
    .array(
      z.object({
        fileKey: z.string().min(4),
        originalFilename: z.string().min(1),
        evidenceType: z.enum([
          'PAYMENT_RECEIPT',
          'CHAT_LOG',
          'WAYBILL_DELIVERY',
          'PROFILE_SCREENSHOT',
          'OTHER',
        ]),
        mimeType: z.string(),
        sizeBytes: z.number().positive(),
        sha256Hash: z.string().length(64),
      })
    )
    .default([]),
});

v1Router.post('/reports', reportRateLimiter, async (req, res, next) => {
  try {
    const b = submitReportSchema.parse(req.body);
    const fingerprintSeed = b.reporterContactKey || `${req.ip ?? 'local'}:${b.reporterAlias ?? 'anon'}`;
    const created = await submitScamReport({
      rawIdentifier: b.rawIdentifier,
      identifierType: b.identifierType,
      modusType: b.modusType,
      platform: b.platform,
      paymentChannel: b.paymentChannel,
      transactionRefMasked: b.transactionRefMasked,
      amountLostPhp: b.amountLostPhp,
      incidentDate: b.incidentDate,
      incidentSummary: b.incidentSummary,
      timelineNotes: b.timelineNotes,
      reporterAlias: b.reporterAlias,
      reporterFingerprintSeed: fingerprintSeed,
      consentAccepted: b.consentAccepted,
      evidenceFiles: b.evidenceFiles,
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

// Download Tamper-Evident PNP-ACG / CICC Evidence Dossier PDF (Victim key OR Moderator JWT)
v1Router.get('/reports/:id/dossier.pdf', async (req, res, next) => {
  try {
    const key = typeof req.query.key === 'string' ? req.query.key : undefined;
    let isStaff = false;
    if (req.headers.authorization?.startsWith('Bearer ')) {
      try {
        await new Promise<void>((resolve, reject) => {
          requireAuth(req, res, (err?: unknown) => (err ? reject(err) : resolve()));
        });
        isStaff = true;
      } catch {
        isStaff = false;
      }
    }
    const pdf = await buildEvidenceDossierPdf({
      reportId: req.params.id,
      dossierAccessKey: key,
      isStaff,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${pdf.filename}"`);
    res.setHeader('X-Dossier-SHA256', pdf.sha256);
    res.send(pdf.buffer);
  } catch (err) {
    next(err);
  }
});

// --- PUBLIC DISPUTE / APPEAL (ETHICAL ANTI-DEFAMATION SAFEGUARD) ---
const appealSchema = z.object({
  rawIdentifier: z.string().min(4).max(200),
  identifierType: z.enum(['MOBILE_EWALLET', 'BANK_ACCOUNT', 'SHOP_URL']),
  claimantContactMasked: z.string().min(4).max(100),
  explanation: z.string().min(15).max(2500),
  consentAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'You must confirm the RA 10173 Data Privacy & Truthful Dispute Attestation before submitting.',
    }),
  }),
  proofFileKey: z.string().optional().nullable(),
  proofSha256Hash: z.string().length(64).optional().nullable(),
});

v1Router.post('/appeals', reportRateLimiter, async (req, res, next) => {
  try {
    const b = appealSchema.parse(req.body);
    const created = await submitDisputeAppeal(b);
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

// --- STAFF AUTH ---
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(6) });

v1Router.post('/auth/login', loginRateLimiter, async (req, res, next) => {
  try {
    const b = loginSchema.parse(req.body);
    const result = await loginStaff(b.email, b.password);
    setCookie(res, result.refreshToken);
    res.json({ data: { user: result.user, accessToken: result.accessToken } });
  } catch (err) {
    next(err);
  }
});

v1Router.post('/auth/refresh', async (req, res, next) => {
  try {
    const raw = req.cookies?.[REFRESH_COOKIE];
    if (!raw) throw new AppError(401, 'MISSING_REFRESH', 'Not signed in.');
    const result = await rotateRefresh(raw);
    setCookie(res, result.refreshToken);
    res.json({ data: { user: result.user, accessToken: result.accessToken } });
  } catch (err) {
    next(err);
  }
});

v1Router.post('/auth/logout', async (req, res, next) => {
  try {
    if (req.cookies?.[REFRESH_COOKIE]) await revokeRefresh(req.cookies[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8).max(128),
});

v1Router.post('/auth/change-password', requireAuth, async (req, res, next) => {
  try {
    const b = changePasswordSchema.parse(req.body);
    await changeOwnPassword(req.user!.id, b.currentPassword, b.newPassword);
    res.json({ data: { updated: true } });
  } catch (err) {
    next(err);
  }
});

// --- MODERATION & AUDIT (RBAC PROTECTED) ---
v1Router.get(
  '/moderation/reports',
  requireAuth,
  requireRole('ADMIN', 'MODERATOR'),
  async (req, res, next) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      res.json({ data: await listReportsForModeration(status) });
    } catch (err) {
      next(err);
    }
  }
);

const modDecisionSchema = z.object({
  decision: z.enum(['VERIFIED', 'REJECTED', 'RESOLVED_REMOVED']),
  moderationNote: z.string().min(5).max(500),
});

v1Router.post(
  '/moderation/reports/:id/decide',
  requireAuth,
  requireRole('ADMIN', 'MODERATOR'),
  async (req, res, next) => {
    try {
      const b = modDecisionSchema.parse(req.body);
      const updated = await moderateReport(req.params.id, b.decision, b.moderationNote, req.user!);
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/moderation/appeals',
  requireAuth,
  requireRole('ADMIN', 'MODERATOR'),
  async (_req, res, next) => {
    try {
      res.json({ data: await listAppeals() });
    } catch (err) {
      next(err);
    }
  }
);

const appealDecisionSchema = z.object({
  decision: z.enum(['UPHELD_CLEARED', 'DENIED']),
  resolutionNote: z.string().min(5).max(500),
});

v1Router.post(
  '/moderation/appeals/:id/resolve',
  requireAuth,
  requireRole('ADMIN', 'MODERATOR'),
  async (req, res, next) => {
    try {
      const b = appealDecisionSchema.parse(req.body);
      const updated = await resolveAppeal(req.params.id, b.decision, b.resolutionNote, req.user!);
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

v1Router.get(
  '/moderation/audit-logs',
  requireAuth,
  requireRole('ADMIN', 'MODERATOR'),
  async (_req, res, next) => {
    try {
      const db = getDb();
      const r = await db.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100');
      res.json({ data: r.rows });
    } catch (err) {
      next(err);
    }
  }
);

// --- ADMIN TEAM / MODERATOR MANAGEMENT (STRICT ADMIN-ONLY RBAC) ---
v1Router.get('/admin/users', requireAuth, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    res.json({ data: await listStaffUsers() });
  } catch (err) {
    next(err);
  }
});

const createStaffSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2).max(100),
  password: z.string().min(8).max(128),
  role: z.enum(['MODERATOR', 'ADMIN']).default('MODERATOR'),
});

v1Router.post('/admin/users', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const b = createStaffSchema.parse(req.body);
    const created = await createStaffUser(b, req.user!);
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

const toggleStaffSchema = z.object({
  isActive: z.boolean(),
});

v1Router.patch('/admin/users/:id/status', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const b = toggleStaffSchema.parse(req.body);
    const updated = await setStaffUserActive(req.params.id, b.isActive, req.user!);
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

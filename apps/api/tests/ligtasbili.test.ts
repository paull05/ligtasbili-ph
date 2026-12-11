import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createDatabaseClient, setDb, type DatabaseClient } from '../src/db/client.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedDatabase } from '../src/db/seed.js';

describe('LigtasBili PH — Privacy, Corroboration Risk, Forensics PDF, Appeals & RBAC', () => {
  let db: DatabaseClient;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    db = createDatabaseClient('pglite://memory');
    setDb(db);
    await runMigrations(db);
    await seedDatabase(db);
    app = createApp();
  });

  afterAll(async () => {
    await db.close();
  });

  it('canonicalizes +63 / hyphenated / 09 PH formats to identical HMAC-SHA256 hash without leaking raw PII', async () => {
    const r1 = await request(app)
      .post('/api/v1/check')
      .send({ identifier: '+63 917-000-9999', identifierType: 'MOBILE_EWALLET' });
    const r2 = await request(app)
      .post('/api/v1/check')
      .send({ identifier: '09170009999', identifierType: 'MOBILE_EWALLET' });

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.data.identifierHashPreview).toBe(r2.body.data.identifierHashPreview);
    expect(r1.body.data.riskLevel).toBe('HIGH_RISK');
    expect(r1.body.data.distinctReporterCount).toBe(3);
    expect(JSON.stringify(r1.body.data)).not.toContain('09170009999');
  });

  it('rejects disguised SVG XSS upload via magic-byte validation and hashes valid PNG evidence', async () => {
    const evil = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');
    const badRes = await request(app)
      .post('/api/v1/evidence/upload')
      .attach('file', evil, 'gcash.png');
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('UNSUPPORTED_FILE_SIGNATURE');

    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);
    const okRes = await request(app)
      .post('/api/v1/evidence/upload')
      .attach('file', validPng, 'gcash_proof.png');
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.sha256Hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('prevents unverified pending reports from affecting public risk until verified by moderator, and secures Evidence PDF', async () => {
    const targetNum = '09175551234';
    const submitRes = await request(app)
      .post('/api/v1/reports')
      .send({
        rawIdentifier: targetNum,
        identifierType: 'MOBILE_EWALLET',
        modusType: 'ONLINE_SELLING_NON_DELIVERY',
        platform: 'Facebook Marketplace',
        paymentChannel: 'GCash',
        amountLostPhp: 1500,
        incidentDate: new Date().toISOString().slice(0, 10),
        incidentSummary: 'Synthetic anti-abuse verification test report with detailed narrative.',
        reporterContactKey: 'unique-victim-1@test.ph',
        consentAccepted: true,
        evidenceFiles: [],
      });

    expect(submitRes.status).toBe(201);
    const { reportId, dossierAccessKey, dossierSha256Hash } = submitRes.body.data;

    // Before moderation -> public check must stay NO_REPORTS (anti-false-report guard!)
    const preCheck = await request(app)
      .post('/api/v1/check')
      .send({ identifier: targetNum, identifierType: 'MOBILE_EWALLET' });
    expect(preCheck.body.data.riskLevel).toBe('NO_REPORTS');

    // PDF Dossier denies wrong access key (403) and succeeds with valid victim key (200)
    const deniedPdf = await request(app).get(`/api/v1/reports/${reportId}/dossier.pdf?key=wrong`);
    expect(deniedPdf.status).toBe(403);

    const okPdf = await request(app).get(
      `/api/v1/reports/${reportId}/dossier.pdf?key=${dossierAccessKey}`
    );
    expect(okPdf.status).toBe(200);
    expect(okPdf.headers['content-type']).toContain('application/pdf');
    expect(okPdf.headers['x-dossier-sha256']).toBe(dossierSha256Hash);

    // Moderator logs in and verifies report -> public check immediately upgrades to CAUTION
    const unauthMod = await request(app).get('/api/v1/moderation/reports');
    expect(unauthMod.status).toBe(401);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'mod@ligtasbili.ph', password: 'LigtasBili@2026!' });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.accessToken as string;

    const verifyRes = await request(app)
      .post(`/api/v1/moderation/reports/${reportId}/decide`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'VERIFIED', moderationNote: 'Confirmed valid transaction narrative.' });
    expect(verifyRes.status).toBe(200);

    const postCheck = await request(app)
      .post('/api/v1/check')
      .send({ identifier: targetNum, identifierType: 'MOBILE_EWALLET' });
    expect(postCheck.body.data.riskLevel).toBe('CAUTION');
    expect(postCheck.body.data.verifiedReportCount).toBe(1);
  });

  it('clears flagged bank identifier cleanly when a moderator upholds a dispute appeal', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ligtasbili.ph', password: 'LigtasBili@2026!' });
    const token = loginRes.body.data.accessToken as string;

    const appealsRes = await request(app)
      .get('/api/v1/moderation/appeals')
      .set('Authorization', `Bearer ${token}`);
    const openAppeal = appealsRes.body.data.find((a: { status: string }) => a.status === 'OPEN');
    expect(openAppeal).toBeTruthy();

    const resolveRes = await request(app)
      .post(`/api/v1/moderation/appeals/${openAppeal.id}/resolve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'UPHELD_CLEARED', resolutionNote: 'Verified InstaPay refund receipt.' });
    expect(resolveRes.status).toBe(200);

    const checkCleared = await request(app)
      .post('/api/v1/check')
      .send({ identifier: '109900007777', identifierType: 'BANK_ACCOUNT' });
    expect(checkCleared.body.data.riskLevel).toBe('NO_REPORTS');
    expect(checkCleared.body.data.underAppeal).toBe(false);
  });

  it('enforces RA 10173 consent attestation server-side on both reports and dispute appeals', async () => {
    const noConsentReport = await request(app)
      .post('/api/v1/reports')
      .send({
        rawIdentifier: '09178884444',
        identifierType: 'MOBILE_EWALLET',
        modusType: 'ONLINE_SELLING_NON_DELIVERY',
        platform: 'Facebook Marketplace',
        paymentChannel: 'GCash',
        amountLostPhp: 950,
        incidentDate: new Date().toISOString().slice(0, 10),
        incidentSummary: 'Missing RA 10173 consent test submission that must be blocked.',
        consentAccepted: false,
      });
    expect(noConsentReport.status).toBe(400);

    const noConsentAppeal = await request(app)
      .post('/api/v1/appeals')
      .send({
        rawIdentifier: '09180005555',
        identifierType: 'MOBILE_EWALLET',
        claimantContactMasked: 'seller••••@example.ph',
        explanation: 'Missing RA 10173 consent appeal test that must be blocked.',
      });
    expect(noConsentAppeal.status).toBe(400);
  });

  it('enforces ADMIN-only RBAC for Moderator Management, password change, and instant deactivation', async () => {
    const modLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'mod@ligtasbili.ph', password: 'LigtasBili@2026!' });
    const modToken = modLogin.body.data.accessToken as string;

    // MODERATOR must receive 403 FORBIDDEN on Admin-only endpoints
    const forbiddenList = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${modToken}`);
    expect(forbiddenList.status).toBe(403);

    // ADMIN logs in and creates a new Moderator
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ligtasbili.ph', password: 'LigtasBili@2026!' });
    const adminToken = adminLogin.body.data.accessToken as string;

    const createdRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Paolo Santos',
        email: 'paolo.mod@ligtasbili.ph',
        password: 'TempPassword123!',
        role: 'MODERATOR',
      });
    expect(createdRes.status).toBe(201);
    const createdId = createdRes.body.data.id as string;

    // Newly created Moderator signs in and changes their own password
    const newModLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'paolo.mod@ligtasbili.ph', password: 'TempPassword123!' });
    expect(newModLogin.status).toBe(200);
    const newModToken = newModLogin.body.data.accessToken as string;

    const changePwRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${newModToken}`)
      .send({ currentPassword: 'TempPassword123!', newPassword: 'NewStrongPassword456!' });
    expect(changePwRes.status).toBe(200);

    // ADMIN deactivates the Moderator -> login must immediately fail with 401
    const deactivateRes = await request(app)
      .patch(`/api/v1/admin/users/${createdId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.data.isActive).toBe(false);

    const blockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'paolo.mod@ligtasbili.ph', password: 'NewStrongPassword456!' });
    expect(blockedLogin.status).toBe(401);
  });
});

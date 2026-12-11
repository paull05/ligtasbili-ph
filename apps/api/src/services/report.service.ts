import PDFDocument from 'pdfkit';
import { getDb, type DbExecutor } from '../db/client.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  canonicalizeAndHashIdentifier,
  generateSecureToken,
  hashReporterFingerprint,
  sha256Hex,
  type IdentifierType,
} from '../utils/crypto.js';
import { recomputeIdentifierRisk } from './risk.service.js';

export interface UploadedEvidenceMeta {
  fileKey: string;
  originalFilename: string;
  evidenceType: 'PAYMENT_RECEIPT' | 'CHAT_LOG' | 'WAYBILL_DELIVERY' | 'PROFILE_SCREENSHOT' | 'OTHER';
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
}

export interface SubmitReportInput {
  rawIdentifier: string;
  identifierType: IdentifierType;
  modusType:
    | 'ONLINE_SELLING_NON_DELIVERY'
    | 'FAKE_PAYMENT_RECEIPT'
    | 'DELIVERY_RIDER_SWITCH'
    | 'HIJACKED_PAGE_IMPERSONATION'
    | 'TASK_OR_INVESTMENT_SCAM'
    | 'OTHER_DIGITAL_FRAUD';
  platform: string;
  paymentChannel: string;
  transactionRefMasked?: string | null;
  amountLostPhp: number;
  incidentDate: string;
  incidentSummary: string;
  timelineNotes?: string | null;
  reporterAlias?: string;
  reporterFingerprintSeed: string;
  consentAccepted?: boolean;
  evidenceFiles: UploadedEvidenceMeta[];
}

async function nextCode(
  tx: DbExecutor,
  table: 'scam_reports' | 'dispute_appeals',
  col: 'case_code' | 'appeal_code',
  prefix: 'LBP' | 'APL'
): Promise<string> {
  const year = new Date().getFullYear();
  const base = `${prefix}-${year}-`;
  const r = await tx.query<{ c: string }>(
    `SELECT ${col} AS c FROM ${table} WHERE ${col} LIKE $1 ORDER BY ${col} DESC LIMIT 1`,
    [`${base}%`]
  );
  let seq = 1;
  if (r.rows.length > 0) {
    const n = Number.parseInt(r.rows[0].c.slice(base.length), 10);
    if (!Number.isNaN(n)) seq = n + 1;
  }
  return `${base}${String(seq).padStart(4, '0')}`;
}

export async function submitScamReport(
  input: SubmitReportInput,
  autoVerifyBy?: { id: string; email: string; note: string }
) {
  const db = getDb();

  return db.transaction(async (tx) => {
    const { hash, maskedPreview } = canonicalizeAndHashIdentifier(
      input.rawIdentifier,
      input.identifierType
    );

    // Upsert privacy-preserving hashed identifier
    const idRes = await tx.query<{ id: string }>(
      `INSERT INTO risk_identifiers (identifier_hash, identifier_type, masked_preview)
       VALUES ($1, $2, $3)
       ON CONFLICT (identifier_hash) DO UPDATE SET updated_at = NOW()
       RETURNING id`,
      [hash, input.identifierType, maskedPreview]
    );
    const identifierId = idRes.rows[0].id;

    const caseCode = await nextCode(tx, 'scam_reports', 'case_code', 'LBP');
    const dossierAccessKey = generateSecureToken(20);
    const dossierTokenHash = sha256Hex(dossierAccessKey);
    const reporterFingerprintHash = hashReporterFingerprint(input.reporterFingerprintSeed);

    const canonicalDossierData = JSON.stringify({
      caseCode,
      identifierHash: hash,
      maskedPreview,
      modusType: input.modusType,
      platform: input.platform,
      paymentChannel: input.paymentChannel,
      amountLostPhp: input.amountLostPhp,
      incidentDate: input.incidentDate,
      incidentSummary: input.incidentSummary.trim(),
      evidenceHashes: input.evidenceFiles.map((e) => ({
        file: e.originalFilename,
        type: e.evidenceType,
        sha256: e.sha256Hash,
      })),
    });
    const dossierSha256Hash = sha256Hex(canonicalDossierData);

    const status = autoVerifyBy ? 'VERIFIED' : 'PENDING';
    const reportRes = await tx.query<{ id: string }>(
      `INSERT INTO scam_reports (
         case_code, identifier_id, modus_type, platform, payment_channel,
         transaction_ref_masked, amount_lost_php, incident_date, incident_summary,
         timeline_notes, reporter_alias, reporter_fingerprint_hash, status,
         moderation_note, moderated_by, moderated_at, dossier_token_hash, dossier_sha256_hash
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       RETURNING *`,
      [
        caseCode,
        identifierId,
        input.modusType,
        input.platform.trim(),
        input.paymentChannel.trim(),
        input.transactionRefMasked?.trim() || null,
        input.amountLostPhp,
        input.incidentDate,
        input.incidentSummary.trim(),
        input.timelineNotes?.trim() || null,
        input.reporterAlias?.trim() || 'Anonymous Citizen',
        reporterFingerprintHash,
        status,
        autoVerifyBy?.note ?? null,
        autoVerifyBy?.id ?? null,
        autoVerifyBy ? new Date().toISOString() : null,
        dossierTokenHash,
        dossierSha256Hash,
      ]
    );
    const report = reportRes.rows[0];

    for (const ef of input.evidenceFiles) {
      await tx.query(
        `INSERT INTO evidence_files (report_id, file_key, original_filename, evidence_type, mime_type, size_bytes, sha256_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          report.id,
          ef.fileKey,
          ef.originalFilename,
          ef.evidenceType,
          ef.mimeType,
          ef.sizeBytes,
          ef.sha256Hash,
        ]
      );
    }

    if (autoVerifyBy) {
      await recomputeIdentifierRisk(tx, identifierId);
    }

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, 'scam_reports', $4, $5)`,
      [
        autoVerifyBy?.id ?? null,
        autoVerifyBy?.email ?? 'public_reporter',
        autoVerifyBy ? 'REPORT_SEEDED_VERIFIED' : 'REPORT_SUBMITTED_PENDING',
        report.id,
        JSON.stringify({
          caseCode,
          maskedPreview,
          modusType: input.modusType,
          dossierSha256Hash,
          ra10173ConsentAccepted: Boolean(input.consentAccepted ?? autoVerifyBy),
          consentTimestampUtc: new Date().toISOString(),
        }),
      ]
    );

    return {
      reportId: report.id,
      caseCode,
      status,
      maskedPreview,
      dossierAccessKey,
      dossierSha256Hash,
      evidenceCount: input.evidenceFiles.length,
    };
  });
}

export async function listReportsForModeration(statusFilter?: string) {
  const db = getDb();
  const where = statusFilter ? 'WHERE sr.status = $1' : '';
  const res = await db.query(
    `SELECT
       sr.id, sr.case_code, sr.modus_type, sr.platform, sr.payment_channel,
       sr.transaction_ref_masked, sr.amount_lost_php, sr.incident_date::text,
       sr.incident_summary, sr.timeline_notes, sr.reporter_alias, sr.status,
       sr.moderation_note, sr.dossier_sha256_hash, sr.created_at, sr.moderated_at,
       ri.identifier_type, ri.masked_preview, ri.risk_level, ri.risk_score,
       COALESCE(
         json_agg(
           json_build_object(
             'id', ef.id,
             'originalFilename', ef.original_filename,
             'evidenceType', ef.evidence_type,
             'mimeType', ef.mime_type,
             'sizeBytes', ef.size_bytes,
             'sha256Hash', ef.sha256_hash
           )
         ) FILTER (WHERE ef.id IS NOT NULL),
         '[]'::json
       ) AS evidence_files
     FROM scam_reports sr
     JOIN risk_identifiers ri ON ri.id = sr.identifier_id
     LEFT JOIN evidence_files ef ON ef.report_id = sr.id
     ${where}
     GROUP BY sr.id, ri.id
     ORDER BY
       CASE sr.status WHEN 'PENDING' THEN 0 ELSE 1 END,
       sr.created_at DESC`,
    statusFilter ? [statusFilter] : []
  );
  return res.rows;
}

export async function moderateReport(
  reportId: string,
  decision: 'VERIFIED' | 'REJECTED' | 'RESOLVED_REMOVED',
  moderationNote: string,
  actor: { id: string; email: string }
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const existing = await tx.query<{ id: string; case_code: string; identifier_id: string; status: string }>(
      'SELECT id, case_code, identifier_id, status FROM scam_reports WHERE id = $1 FOR UPDATE',
      [reportId]
    );
    const row = existing.rows[0];
    if (!row) throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');

    await tx.query(
      `UPDATE scam_reports
       SET status = $1, moderation_note = $2, moderated_by = $3, moderated_at = NOW()
       WHERE id = $4`,
      [decision, moderationNote.trim(), actor.id, reportId]
    );

    const updatedRisk = await recomputeIdentifierRisk(tx, row.identifier_id);

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, 'scam_reports', $4, $5)`,
      [
        actor.id,
        actor.email,
        `REPORT_${decision}`,
        reportId,
        JSON.stringify({
          caseCode: row.case_code,
          previousStatus: row.status,
          moderationNote: moderationNote.trim(),
          updatedRisk,
        }),
      ]
    );

    return { reportId, caseCode: row.case_code, status: decision, updatedRisk };
  });
}

export async function submitDisputeAppeal(input: {
  rawIdentifier: string;
  identifierType: IdentifierType;
  claimantContactMasked: string;
  explanation: string;
  consentAccepted?: boolean;
  proofFileKey?: string | null;
  proofSha256Hash?: string | null;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const { hash } = canonicalizeAndHashIdentifier(input.rawIdentifier, input.identifierType);
    const idRes = await tx.query<{ id: string; masked_preview: string }>(
      'SELECT id, masked_preview FROM risk_identifiers WHERE identifier_hash = $1',
      [hash]
    );
    const ident = idRes.rows[0];
    if (!ident) {
      throw new AppError(
        404,
        'IDENTIFIER_NOT_FLAGGED',
        'No records exist for this identifier in LigtasBili PH.'
      );
    }

    const appealCode = await nextCode(tx, 'dispute_appeals', 'appeal_code', 'APL');
    const appRes = await tx.query<{ id: string }>(
      `INSERT INTO dispute_appeals (
         appeal_code, identifier_id, claimant_contact_masked, explanation, proof_file_key, proof_sha256_hash
       ) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [
        appealCode,
        ident.id,
        input.claimantContactMasked.trim(),
        input.explanation.trim(),
        input.proofFileKey ?? null,
        input.proofSha256Hash ?? null,
      ]
    );

    await recomputeIdentifierRisk(tx, ident.id);

    await tx.query(
      `INSERT INTO audit_logs (actor_email, action, entity_type, entity_id, details)
       VALUES ('public_claimant', 'APPEAL_SUBMITTED', 'dispute_appeals', $1, $2)`,
      [
        appRes.rows[0].id,
        JSON.stringify({
          appealCode,
          maskedPreview: ident.masked_preview,
          ra10173ConsentAccepted: Boolean(input.consentAccepted ?? true),
          consentTimestampUtc: new Date().toISOString(),
        }),
      ]
    );

    return {
      appealId: appRes.rows[0].id,
      appealCode,
      maskedPreview: ident.masked_preview,
      status: 'OPEN',
    };
  });
}

export async function listAppeals() {
  const db = getDb();
  const res = await db.query(
    `SELECT da.*, ri.identifier_type, ri.masked_preview, ri.risk_level, ri.verified_report_count
     FROM dispute_appeals da
     JOIN risk_identifiers ri ON ri.id = da.identifier_id
     ORDER BY CASE da.status WHEN 'OPEN' THEN 0 ELSE 1 END, da.created_at DESC`
  );
  return res.rows;
}

export async function resolveAppeal(
  appealId: string,
  decision: 'UPHELD_CLEARED' | 'DENIED',
  resolutionNote: string,
  actor: { id: string; email: string }
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const r = await tx.query<{ id: string; appeal_code: string; identifier_id: string }>(
      'SELECT id, appeal_code, identifier_id FROM dispute_appeals WHERE id = $1 FOR UPDATE',
      [appealId]
    );
    const appeal = r.rows[0];
    if (!appeal) throw new AppError(404, 'APPEAL_NOT_FOUND', 'Appeal not found.');

    await tx.query(
      `UPDATE dispute_appeals
       SET status = $1, resolution_note = $2, reviewed_by = $3, reviewed_at = NOW()
       WHERE id = $4`,
      [decision, resolutionNote.trim(), actor.id, appealId]
    );

    // If appeal is upheld, mark verified reports under this identifier as RESOLVED_REMOVED
    if (decision === 'UPHELD_CLEARED') {
      await tx.query(
        `UPDATE scam_reports
         SET status = 'RESOLVED_REMOVED',
             moderation_note = $1,
             moderated_by = $2,
             moderated_at = NOW()
         WHERE identifier_id = $3 AND status = 'VERIFIED'`,
        [`Cleared via Appeal ${appeal.appeal_code}: ${resolutionNote.trim()}`, actor.id, appeal.identifier_id]
      );
    }

    const updatedRisk = await recomputeIdentifierRisk(tx, appeal.identifier_id);

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, 'dispute_appeals', $4, $5)`,
      [
        actor.id,
        actor.email,
        `APPEAL_${decision}`,
        appealId,
        JSON.stringify({ appealCode: appeal.appeal_code, resolutionNote, updatedRisk }),
      ]
    );

    return { appealId, appealCode: appeal.appeal_code, status: decision, updatedRisk };
  });
}

/**
 * Generates a structured, tamper-evident PNP-ACG / CICC / DTI Evidence Dossier PDF.
 * Accessible either by the victim's private dossierAccessKey OR by an authenticated Moderator/Admin.
 */
export async function buildEvidenceDossierPdf(options: {
  reportId: string;
  dossierAccessKey?: string;
  isStaff?: boolean;
}): Promise<{ buffer: Buffer; filename: string; sha256: string }> {
  const db = getDb();
  const rRes = await db.query(
    `SELECT sr.*, ri.identifier_type, ri.masked_preview, ri.identifier_hash
     FROM scam_reports sr
     JOIN risk_identifiers ri ON ri.id = sr.identifier_id
     WHERE sr.id = $1`,
    [options.reportId]
  );
  const report = rRes.rows[0];
  if (!report) throw new AppError(404, 'REPORT_NOT_FOUND', 'Case report not found.');

  if (!options.isStaff) {
    if (!options.dossierAccessKey) {
      throw new AppError(401, 'DOSSIER_KEY_REQUIRED', 'Dossier access key is required.');
    }
    if (sha256Hex(options.dossierAccessKey.trim()) !== report.dossier_token_hash) {
      throw new AppError(403, 'INVALID_DOSSIER_KEY', 'Invalid dossier access key.');
    }
  }

  const evRes = await db.query(
    'SELECT * FROM evidence_files WHERE report_id = $1 ORDER BY uploaded_at ASC',
    [report.id]
  );

  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  doc.fontSize(18).font('Helvetica-Bold').fillColor('#1C1917').text('LigtasBili PH — Digital Fraud Evidence Dossier');
  doc
    .fontSize(9.5)
    .font('Helvetica')
    .fillColor('#57534E')
    .text('Structured Incident & Chain-of-Custody Packet for PNP-ACG / CICC (Hotline 1326) / DTI / BSP Filing');
  doc.moveDown(0.8);

  doc.fillColor('#1C1917').font('Helvetica-Bold').fontSize(11).text(`Case Reference: ${report.case_code}   |   Status: ${report.status}`);
  doc.font('Helvetica').fontSize(10);
  doc.text(`Incident Date: ${String(report.incident_date).slice(0, 10)}   |   Logged UTC: ${new Date(report.created_at).toISOString()}`);
  doc.text(`Modus Classification: ${String(report.modus_type).replace(/_/g, ' ')}`);
  doc.text(`Platform: ${report.platform}   |   Payment Channel: ${report.payment_channel}`);
  doc.text(`Reported Loss: PHP ${Number(report.amount_lost_php).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`);
  doc.text(`Transaction Reference (Masked): ${report.transaction_ref_masked ?? 'Not provided'}`);
  doc.text(`Flagged Identifier (${report.identifier_type}): ${report.masked_preview}`);
  doc.text(`Reporter Alias: ${report.reporter_alias}`);
  doc.moveDown(0.6);

  doc.font('Helvetica-Bold').fontSize(9).text('Cryptographic Dossier Integrity Seal (SHA-256):');
  doc.font('Courier').fontSize(8.5).text(String(report.dossier_sha256_hash));
  doc.font('Helvetica-Bold').fontSize(9).text('Peppered Account Fingerprint (HMAC-SHA256):');
  doc.font('Courier').fontSize(8.5).text(String(report.identifier_hash));
  doc.moveDown(0.8);

  doc.font('Helvetica-Bold').fontSize(12).text('1. Incident Narrative & Chronology');
  doc.font('Helvetica').fontSize(10).text(String(report.incident_summary));
  if (report.timeline_notes) {
    doc.moveDown(0.4);
    doc.font('Helvetica-Bold').fontSize(10).text('Chronological Notes:');
    doc.font('Helvetica').fontSize(9.5).text(String(report.timeline_notes));
  }
  doc.moveDown(0.8);

  doc.font('Helvetica-Bold').fontSize(12).text(`2. Digital Evidence Inventory (${evRes.rows.length} File(s) Hashed)`);
  doc.font('Helvetica').fontSize(9);
  if (evRes.rows.length === 0) {
    doc.text('No supporting files attached to this dossier.');
  } else {
    for (const ev of evRes.rows) {
      doc.font('Helvetica-Bold').text(`• [${ev.evidence_type}] ${ev.original_filename} (${ev.mime_type}, ${ev.size_bytes} bytes)`);
      doc.font('Courier').fontSize(8).text(`  SHA-256: ${ev.sha256_hash}  |  Uploaded: ${new Date(ev.uploaded_at).toISOString()}`);
      doc.font('Helvetica').fontSize(9);
    }
  }
  doc.moveDown(0.9);

  doc.font('Helvetica-Bold').fontSize(11).text('3. Official Philippine Cybercrime Reporting Channels');
  doc.font('Helvetica').fontSize(9).fillColor('#44403C');
  doc.text('• CICC Inter-Agency Response Center (IARC): Dial 1326 (24/7 Cybercrime Hotline)');
  doc.text('• PNP Anti-Cybercrime Group (PNP-ACG): acg.pnp.gov.ph / nearest Regional ACG Office');
  doc.text('• BSP Consumer Protection (E-Wallet / Bank Disputes — RA 12010 AFASA): consumeraffairs@bsp.gov.ph');
  doc.text('• DTI Fair Trade Enforcement (Online Seller Disputes): consumercare@dti.gov.ph');
  doc.moveDown(0.6);
  doc
    .fontSize(8)
    .fillColor('#78716C')
    .text(
      'Legal & Privacy Notice (RA 10173 / RA 10175): Reporter attested that this submission is truthful, based on direct personal knowledge, and compliant with the LigtasBili PH Privacy Policy. LigtasBili PH is a community fraud-pattern and evidence-packaging tool; inclusion in a dossier does not constitute a judicial conviction. Bring original unmodified files on your device when filing with PNP-ACG/CICC.'
    );

  doc.end();
  const buffer = await done;
  return {
    buffer,
    filename: `${report.case_code}_evidence_dossier.pdf`,
    sha256: String(report.dossier_sha256_hash),
  };
}

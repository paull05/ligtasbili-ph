import { getDb, type DbExecutor } from '../db/client.js';
import { canonicalizeAndHashIdentifier, type IdentifierType } from '../utils/crypto.js';

/**
 * Deterministic, explainable anti-abuse risk scoring engine:
 * - Only VERIFIED (moderated) reports contribute to public risk scores.
 * - Deduplicates by distinct reporter_fingerprint_hash so one spammer cannot fake HIGH_RISK.
 * - Incorporates evidence attachment count, 90-day recency, and active appeal transparency.
 */
export async function recomputeIdentifierRisk(tx: DbExecutor, identifierId: string) {
  const statsRes = await tx.query<{
    verified_count: string;
    distinct_reporters: string;
    recent_90d_count: string;
    evidence_backed_count: string;
    last_verified_at: string | null;
  }>(
    `SELECT
       COUNT(*)::text AS verified_count,
       COUNT(DISTINCT sr.reporter_fingerprint_hash)::text AS distinct_reporters,
       COUNT(*) FILTER (WHERE sr.incident_date >= CURRENT_DATE - INTERVAL '90 days')::text AS recent_90d_count,
       COUNT(*) FILTER (
         WHERE EXISTS (SELECT 1 FROM evidence_files ef WHERE ef.report_id = sr.id)
       )::text AS evidence_backed_count,
       MAX(COALESCE(sr.moderated_at, sr.created_at))::text AS last_verified_at
     FROM scam_reports sr
     WHERE sr.identifier_id = $1 AND sr.status = 'VERIFIED'`,
    [identifierId]
  );

  const appealRes = await tx.query<{ open_appeals: string }>(
    `SELECT COUNT(*)::text AS open_appeals FROM dispute_appeals
     WHERE identifier_id = $1 AND status = 'OPEN'`,
    [identifierId]
  );

  const s = statsRes.rows[0];
  const verifiedCount = Number(s.verified_count);
  const distinctReporters = Number(s.distinct_reporters);
  const recent90d = Number(s.recent_90d_count);
  const evidenceBacked = Number(s.evidence_backed_count);
  const underAppeal = Number(appealRes.rows[0].open_appeals) > 0;

  let riskScore = 0;
  let riskLevel: 'NO_REPORTS' | 'CAUTION' | 'HIGH_RISK' = 'NO_REPORTS';

  if (verifiedCount > 0) {
    // Explainable additive score bounded 0..100
    riskScore = Math.min(
      98,
      25 + distinctReporters * 25 + Math.min(evidenceBacked, 3) * 8 + Math.min(recent90d, 3) * 5
    );
    if (distinctReporters >= 2 && verifiedCount >= 2) {
      riskLevel = 'HIGH_RISK';
    } else {
      riskLevel = 'CAUTION';
    }
  }

  await tx.query(
    `UPDATE risk_identifiers
     SET verified_report_count = $1,
         distinct_reporter_count = $2,
         risk_score = $3,
         risk_level = $4,
         under_appeal = $5,
         last_verified_at = $6,
         updated_at = NOW()
     WHERE id = $7`,
    [
      verifiedCount,
      distinctReporters,
      riskScore,
      riskLevel,
      underAppeal,
      s.last_verified_at,
      identifierId,
    ]
  );

  return { verifiedCount, distinctReporters, riskScore, riskLevel, underAppeal };
}

/**
 * Privacy-preserving public pre-payment lookup:
 * Never returns personal names, full phone numbers, or unverified accusations.
 */
export async function lookupIdentifierRisk(rawInput: string, type: IdentifierType) {
  const db = getDb();
  const { hash, maskedPreview } = canonicalizeAndHashIdentifier(rawInput, type);

  const idRes = await db.query<{
    id: string;
    identifier_type: IdentifierType;
    masked_preview: string;
    verified_report_count: number;
    distinct_reporter_count: number;
    risk_score: number;
    risk_level: 'NO_REPORTS' | 'CAUTION' | 'HIGH_RISK';
    under_appeal: boolean;
    last_verified_at: string | null;
  }>('SELECT * FROM risk_identifiers WHERE identifier_hash = $1', [hash]);

  const row = idRes.rows[0];
  const resultLevel = row ? row.risk_level : 'NO_REPORTS';

  // Log anonymized lookup telemetry (hash only)
  await db.query(
    `INSERT INTO lookup_logs (identifier_hash, identifier_type, result_risk_level)
     VALUES ($1, $2, $3)`,
    [hash, type, resultLevel]
  );

  if (!row || row.verified_report_count === 0) {
    return {
      found: false,
      identifierType: type,
      maskedPreview,
      identifierHashPreview: `${hash.slice(0, 12)}…`,
      riskLevel: 'NO_REPORTS' as const,
      riskScore: 0,
      verifiedReportCount: 0,
      distinctReporterCount: 0,
      underAppeal: Boolean(row?.under_appeal),
      totalReportedLossPhp: 0,
      modusBreakdown: [] as Array<{ modusType: string; count: number }>,
      platforms: [] as string[],
      lastVerifiedAt: null,
      privacyNotice:
        'Lookup performed via one-way HMAC-SHA256 hash. Zero personal names or raw identifiers are exposed publicly.',
    };
  }

  const aggRes = await db.query<{
    modus_type: string;
    cnt: string;
    total_loss: string;
  }>(
    `SELECT modus_type, COUNT(*)::text AS cnt, COALESCE(SUM(amount_lost_php), 0)::text AS total_loss
     FROM scam_reports
     WHERE identifier_id = $1 AND status = 'VERIFIED'
     GROUP BY modus_type
     ORDER BY COUNT(*) DESC`,
    [row.id]
  );

  const platRes = await db.query<{ platform: string }>(
    `SELECT DISTINCT platform FROM scam_reports
     WHERE identifier_id = $1 AND status = 'VERIFIED'
     ORDER BY platform ASC`,
    [row.id]
  );

  const totalLoss = aggRes.rows.reduce((sum, r) => sum + Number(r.total_loss), 0);

  return {
    found: true,
    identifierType: row.identifier_type,
    maskedPreview: row.masked_preview,
    identifierHashPreview: `${hash.slice(0, 12)}…`,
    riskLevel: row.risk_level,
    riskScore: row.risk_score,
    verifiedReportCount: row.verified_report_count,
    distinctReporterCount: row.distinct_reporter_count,
    underAppeal: row.under_appeal,
    totalReportedLossPhp: Number(totalLoss.toFixed(2)),
    modusBreakdown: aggRes.rows.map((r) => ({
      modusType: r.modus_type,
      count: Number(r.cnt),
    })),
    platforms: platRes.rows.map((r) => r.platform),
    lastVerifiedAt: row.last_verified_at,
    privacyNotice:
      'Pattern summary reflects moderated reports only. Personal names and raw account numbers are never published (RA 10173).',
  };
}

export async function getPublicStats() {
  const db = getDb();
  const [counts, modusRes] = await Promise.all([
    db.query<{
      verified_reports: string;
      high_risk_patterns: string;
      total_lookups: string;
      open_appeals: string;
      pending_moderation: string;
    }>(`
      SELECT
        (SELECT COUNT(*)::text FROM scam_reports WHERE status = 'VERIFIED') AS verified_reports,
        (SELECT COUNT(*)::text FROM risk_identifiers WHERE risk_level = 'HIGH_RISK') AS high_risk_patterns,
        (SELECT COUNT(*)::text FROM lookup_logs) AS total_lookups,
        (SELECT COUNT(*)::text FROM dispute_appeals WHERE status = 'OPEN') AS open_appeals,
        (SELECT COUNT(*)::text FROM scam_reports WHERE status = 'PENDING') AS pending_moderation
    `),
    db.query<{ modus_type: string; count: string; total_php: string }>(`
      SELECT modus_type, COUNT(*)::text AS count, COALESCE(SUM(amount_lost_php), 0)::text AS total_php
      FROM scam_reports
      WHERE status = 'VERIFIED'
      GROUP BY modus_type
      ORDER BY COUNT(*) DESC
    `),
  ]);

  const c = counts.rows[0];
  return {
    verifiedReports: Number(c.verified_reports),
    highRiskPatterns: Number(c.high_risk_patterns),
    totalLookups: Number(c.total_lookups),
    openAppeals: Number(c.open_appeals),
    pendingModeration: Number(c.pending_moderation),
    modusBreakdown: modusRes.rows.map((r) => ({
      modusType: r.modus_type,
      count: Number(r.count),
      totalPhp: Number(r.total_php),
    })),
  };
}

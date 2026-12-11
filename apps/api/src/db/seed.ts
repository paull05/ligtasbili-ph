import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, type DatabaseClient } from './client.js';
import { runMigrations } from './migrate.js';
import { submitDisputeAppeal, submitScamReport } from '../services/report.service.js';
import { hashPassword, sha256Hex } from '../utils/crypto.js';

const __filename = fileURLToPath(import.meta.url);

function daysAgo(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/**
 * Seeds 100% SYNTHETIC, clearly non-real test identifiers (09170009999, 09180005555, etc.)
 * so zero real individuals are accused while allowing full Capstone & UAT testing.
 */
export async function seedDatabase(db: DatabaseClient = getDb()): Promise<boolean> {
  await runMigrations(db);
  const existing = await db.query<{ c: string }>('SELECT COUNT(*)::text AS c FROM users');
  if (Number(existing.rows[0].c) > 0) return false;

  const pw = await hashPassword('LigtasBili@2026!');
  const adminRes = await db.query<{ id: string; email: string }>(
    `INSERT INTO users (email, password_hash, full_name, role)
     VALUES ('admin@ligtasbili.ph', $1, 'Mikael Cruz (Lead Admin)', 'ADMIN')
     RETURNING id, email`,
    [pw]
  );
  const modRes = await db.query<{ id: string; email: string }>(
    `INSERT INTO users (email, password_hash, full_name, role)
     VALUES ('mod@ligtasbili.ph', $1, 'Clarisse Dizon (Trust & Safety Mod)', 'MODERATOR')
     RETURNING id, email`,
    [pw]
  );

  const mod = { id: modRes.rows[0].id, email: modRes.rows[0].email, note: '[SYNTHETIC DEMO] Verified transaction proof.' };
  const admin = { id: adminRes.rows[0].id, email: adminRes.rows[0].email, note: '[SYNTHETIC DEMO] Verified evidence.' };

  // 1. HIGH RISK Synthetic Pattern: 09170009999 (3 independent verified reports with evidence!)
  await submitScamReport(
    {
      rawIdentifier: '09170009999',
      identifierType: 'MOBILE_EWALLET',
      modusType: 'ONLINE_SELLING_NON_DELIVERY',
      platform: 'Facebook Marketplace',
      paymentChannel: 'GCash',
      transactionRefMasked: 'GC-••••8821',
      amountLostPhp: 4500,
      incidentDate: daysAgo(12),
      incidentSummary:
        '[SYNTHETIC TEST CASE] Ordered second-hand mechanical keyboard on FB Marketplace. Sent full payment via GCash; seller blocked buyer immediately after confirming receipt.',
      timelineNotes: '10:15 AM inquired -> 10:42 AM paid PHP 4,500 -> 11:05 AM blocked on Messenger.',
      reporterAlias: 'Buyer_QC_01',
      reporterFingerprintSeed: 'synthetic-reporter-alpha@test',
      evidenceFiles: [
        {
          fileKey: 'demo_receipt_01.png',
          originalFilename: 'gcash_receipt_4500.png',
          evidenceType: 'PAYMENT_RECEIPT',
          mimeType: 'image/png',
          sizeBytes: 184220,
          sha256Hash: sha256Hex('synthetic-receipt-01'),
        },
      ],
    },
    mod
  );

  await submitScamReport(
    {
      rawIdentifier: '0917-000-9999',
      identifierType: 'MOBILE_EWALLET',
      modusType: 'ONLINE_SELLING_NON_DELIVERY',
      platform: 'Facebook Marketplace',
      paymentChannel: 'GCash',
      transactionRefMasked: 'GC-••••9104',
      amountLostPhp: 6200,
      incidentDate: daysAgo(7),
      incidentSummary:
        '[SYNTHETIC TEST CASE] Paid PHP 6,200 downpayment for pre-loved tablet. Seller sent fake tracking number and deactivated listing.',
      reporterAlias: 'Buyer_Cavite_02',
      reporterFingerprintSeed: 'synthetic-reporter-beta@test',
      evidenceFiles: [
        {
          fileKey: 'demo_receipt_02.png',
          originalFilename: 'gcash_transfer_6200.png',
          evidenceType: 'PAYMENT_RECEIPT',
          mimeType: 'image/png',
          sizeBytes: 210400,
          sha256Hash: sha256Hex('synthetic-receipt-02'),
        },
        {
          fileKey: 'demo_chat_02.png',
          originalFilename: 'messenger_chat_export.png',
          evidenceType: 'CHAT_LOG',
          mimeType: 'image/png',
          sizeBytes: 342100,
          sha256Hash: sha256Hex('synthetic-chat-02'),
        },
      ],
    },
    mod
  );

  await submitScamReport(
    {
      rawIdentifier: '+63 917 000 9999',
      identifierType: 'MOBILE_EWALLET',
      modusType: 'DELIVERY_RIDER_SWITCH',
      platform: 'Lalamove / Messenger',
      paymentChannel: 'GCash',
      transactionRefMasked: 'GC-••••9440',
      amountLostPhp: 3800,
      incidentDate: daysAgo(3),
      incidentSummary:
        '[SYNTHETIC TEST CASE] Middleman booked courier pickup while posing as legitimate buyer/seller; diverted item after payment confirmation.',
      reporterAlias: 'Seller_Manila_03',
      reporterFingerprintSeed: 'synthetic-reporter-gamma@test',
      evidenceFiles: [
        {
          fileKey: 'demo_waybill_03.pdf',
          originalFilename: 'courier_booking_record.pdf',
          evidenceType: 'WAYBILL_DELIVERY',
          mimeType: 'application/pdf',
          sizeBytes: 98120,
          sha256Hash: sha256Hex('synthetic-waybill-03'),
        },
      ],
    },
    admin
  );

  // 2. CAUTION Synthetic Pattern: 09180005555 (1 verified report)
  await submitScamReport(
    {
      rawIdentifier: '09180005555',
      identifierType: 'MOBILE_EWALLET',
      modusType: 'FAKE_PAYMENT_RECEIPT',
      platform: 'TikTok Shop / Viber',
      paymentChannel: 'Maya',
      transactionRefMasked: 'MY-••••4412',
      amountLostPhp: 1850,
      incidentDate: daysAgo(5),
      incidentSummary:
        '[SYNTHETIC TEST CASE] Buyer sent an edited Maya confirmation screenshot with mismatched reference digits and urged instant Lalamove release before funds cleared.',
      reporterAlias: 'ShopOwner_Cebu',
      reporterFingerprintSeed: 'synthetic-reporter-delta@test',
      evidenceFiles: [
        {
          fileKey: 'demo_fake_maya.png',
          originalFilename: 'edited_maya_screenshot.png',
          evidenceType: 'PAYMENT_RECEIPT',
          mimeType: 'image/png',
          sizeBytes: 152900,
          sha256Hash: sha256Hex('synthetic-maya-01'),
        },
      ],
    },
    mod
  );

  // 3. CAUTION + UNDER APPEAL Synthetic Pattern: 1099-0000-7777 (Bank account with active appeal)
  await submitScamReport(
    {
      rawIdentifier: '109900007777',
      identifierType: 'BANK_ACCOUNT',
      modusType: 'ONLINE_SELLING_NON_DELIVERY',
      platform: 'Instagram Shop',
      paymentChannel: 'Bank Transfer (InstaPay)',
      transactionRefMasked: 'IP-••••2201',
      amountLostPhp: 2900,
      incidentDate: daysAgo(15),
      incidentSummary:
        '[SYNTHETIC TEST CASE] Delayed delivery exceeding 14 days with no courier waybill provided after InstaPay transfer.',
      reporterAlias: 'Buyer_Davao',
      reporterFingerprintSeed: 'synthetic-reporter-epsilon@test',
      evidenceFiles: [],
    },
    mod
  );

  await submitDisputeAppeal({
    rawIdentifier: '109900007777',
    identifierType: 'BANK_ACCOUNT',
    claimantContactMasked: 'shop••••@example.ph',
    explanation:
      '[SYNTHETIC TEST APPEAL] Shipment was delayed by typhoon port disruption; full refund of PHP 2,900 was processed back to buyer via InstaPay. Requesting review and clearance.',
  });

  // 4. PENDING Moderation Queue (1 synthetic report waiting for live demo approval!)
  await submitScamReport({
    rawIdentifier: 'fb.com/demo-gadgets-express-ph',
    identifierType: 'SHOP_URL',
    modusType: 'HIJACKED_PAGE_IMPERSONATION',
    platform: 'Facebook Page',
    paymentChannel: 'GCash',
    transactionRefMasked: 'GC-••••3109',
    amountLostPhp: 5400,
    incidentDate: daysAgo(1),
    incidentSummary:
      '[SYNTHETIC PENDING CASE] Cloned page offering 70% off smartphones requiring immediate GCash reservation fee. Submitted for moderator verification.',
    reporterAlias: 'Student_Bulacan',
    reporterFingerprintSeed: 'synthetic-reporter-zeta@test',
    evidenceFiles: [
      {
        fileKey: 'demo_cloned_page.png',
        originalFilename: 'fake_promo_page.png',
        evidenceType: 'PROFILE_SCREENSHOT',
        mimeType: 'image/png',
        sizeBytes: 230110,
        sha256Hash: sha256Hex('synthetic-cloned-01'),
      },
    ],
  });

  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const db = getDb();
  seedDatabase(db)
    .then(async (didSeed) => {
      console.log(didSeed ? '[LigtasBili DB] Seeded synthetic PH dataset.' : '[LigtasBili DB] Already seeded.');
      await db.close();
    })
    .catch(async (err) => {
      console.error(err);
      await db.close();
      process.exit(1);
    });
}

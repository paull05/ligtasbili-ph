import React, { useState } from 'react';
import { CheckCircle2, Download, FileCheck2, Shield, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { API_BASE, ApiError, apiRequest } from '../lib/api';

interface UploadedFile {
  fileKey: string;
  originalFilename: string;
  evidenceType: 'PAYMENT_RECEIPT' | 'CHAT_LOG' | 'WAYBILL_DELIVERY' | 'PROFILE_SCREENSHOT' | 'OTHER';
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
}

interface CreatedReport {
  reportId: string;
  caseCode: string;
  status: string;
  maskedPreview: string;
  dossierAccessKey: string;
  dossierSha256Hash: string;
  evidenceCount: number;
}

export function ReportPage() {
  const { t } = useLang();
  const [form, setForm] = useState({
    identifierType: 'MOBILE_EWALLET' as 'MOBILE_EWALLET' | 'BANK_ACCOUNT' | 'SHOP_URL',
    rawIdentifier: '',
    modusType: 'ONLINE_SELLING_NON_DELIVERY',
    platform: 'Facebook Marketplace',
    paymentChannel: 'GCash',
    transactionRefMasked: '',
    amountLostPhp: '',
    incidentDate: new Date().toISOString().slice(0, 10),
    incidentSummary: '',
    timelineNotes: '',
    reporterAlias: '',
    reporterContactKey: '',
  });

  const [evidenceType, setEvidenceType] = useState<UploadedFile['evidenceType']>('PAYMENT_RECEIPT');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedReport | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const saved = await apiRequest<Omit<UploadedFile, 'evidenceType'>>('/evidence/upload', {
        method: 'POST',
        body: fd,
      });
      setFiles((prev) => [...prev, { ...saved, evidenceType }]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'File upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentAccepted) {
      setError(
        t(
          'Kailangang i-check muna ang RA 10173 Data Privacy & Truthful Report Attestation bago magsumite.',
          'Please confirm the RA 10173 Data Privacy & Truthful Report Attestation before submitting.'
        )
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<CreatedReport>('/reports', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          amountLostPhp: Number(form.amountLostPhp || 0),
          transactionRefMasked: form.transactionRefMasked || null,
          timelineNotes: form.timelineNotes || null,
          reporterAlias: form.reporterAlias || undefined,
          reporterContactKey: form.reporterContactKey || undefined,
          consentAccepted: true,
          evidenceFiles: files,
        }),
      });
      setCreated(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    const pdfUrl = `${API_BASE}/api/v1/reports/${created.reportId}/dossier.pdf?key=${encodeURIComponent(
      created.dossierAccessKey
    )}`;
    return (
      <div className="max-w-xl mx-auto space-y-6">
        <div className="rounded-2xl border border-stone-200 bg-white p-8 space-y-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532D] text-white shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-stone-900">
                {t('Handa na ang Evidence Dossier Mo!', 'Your Evidence Dossier Is Ready')}
              </h1>
              <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                {t(
                  'Naka-queue na ang report para sa Moderator verification bago lumabas sa public risk checker (iwas false report). Pero maaari mo nang i-download ngayon ang iyong SHA-256 PNP-ACG / CICC PDF Packet.',
                  'Your report is queued for moderator verification before affecting public risk scores (anti-abuse safeguard). You can download your SHA-256 sealed PNP-ACG/CICC Complaint PDF immediately.'
                )}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF9F6] border border-stone-200 p-4 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-stone-500">Case Reference</span>
              <span className="font-mono font-bold text-stone-900">{created.caseCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Masked Account</span>
              <span className="font-mono text-stone-800">{created.maskedPreview}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Hashed Proofs</span>
              <span className="font-medium text-stone-800">{created.evidenceCount} file(s)</span>
            </div>
            <div className="pt-2 border-t border-stone-200">
              <span className="text-[10px] uppercase tracking-wider text-stone-400 block">
                Dossier SHA-256 Integrity Seal
              </span>
              <span className="font-mono text-[11px] text-stone-700 break-all">
                {created.dossierSha256Hash}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href={pdfUrl}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F3D2E] to-[#166534] px-5 py-3 text-sm font-semibold text-white hover:from-[#0B2E22] hover:to-[#14532D] shadow-xs transition-all"
            >
              <Download className="h-4 w-4" />
              {t('I-Download ang PNP-ACG / CICC PDF', 'Download PNP-ACG / CICC PDF')}
            </a>
            <button
              type="button"
              onClick={() => {
                setCreated(null);
                setFiles([]);
                setConsentAccepted(false);
                setForm((f) => ({ ...f, rawIdentifier: '', incidentSummary: '', amountLostPhp: '' }));
              }}
              className="rounded-xl border border-stone-200 px-4 py-3 text-xs font-medium text-stone-600 hover:text-stone-950"
            >
              {t('Mag-Report Ulit', 'New Report')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">
          {t('Mag-Report & Gumawa ng Evidence PDF', 'Report Scam & Build Evidence Dossier')}
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          {t(
            'Huwag ilagay ang personal na pangalan sa narrative — i-upload ang GCash/chat proofs para mabigyan ng SHA-256 digital seal na handang i-file sa PNP-ACG o CICC (1326).',
            'Avoid posting real personal names — attach payment/chat proofs to generate a SHA-256 tamper-evident dossier ready for PNP-ACG or CICC (1326).'
          )}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-stone-200 bg-white divide-y divide-stone-100"
      >
        {/* 01 Account & Modus */}
        <div className="p-6 space-y-4 text-xs">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F3D2E]">
            01 · {t('Account & Klase ng Modus', 'Flagged Account & Modus')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Uri ng Account', 'Identifier Type')}
              </label>
              <select
                value={form.identifierType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    identifierType: e.target.value as 'MOBILE_EWALLET' | 'BANK_ACCOUNT' | 'SHOP_URL',
                  })
                }
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 focus:border-stone-900 focus:outline-none"
              >
                <option value="MOBILE_EWALLET">Mobile / GCash / Maya</option>
                <option value="BANK_ACCOUNT">Bank Account Number</option>
                <option value="SHOP_URL">Shop Link / Page URL</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Number o Shop Link (Iha-hash Agad)', 'Number or Shop Link (Hashed Instantly)')}
              </label>
              <input
                required
                minLength={4}
                value={form.rawIdentifier}
                onChange={(e) => setForm({ ...form, rawIdentifier: e.target.value })}
                placeholder="0917-xxx-xxxx"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 font-mono focus:border-stone-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block font-medium text-stone-700 mb-1">Modus</label>
              <select
                value={form.modusType}
                onChange={(e) => setForm({ ...form, modusType: e.target.value })}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
              >
                <option value="ONLINE_SELLING_NON_DELIVERY">Online Selling Non-Delivery</option>
                <option value="FAKE_PAYMENT_RECEIPT">Fake Payment Receipt</option>
                <option value="DELIVERY_RIDER_SWITCH">Delivery Rider / Fakebooking</option>
                <option value="HIJACKED_PAGE_IMPERSONATION">Hijacked / Cloned Page</option>
                <option value="TASK_OR_INVESTMENT_SCAM">Task / Investment Scam</option>
                <option value="OTHER_DIGITAL_FRAUD">Other Digital Fraud</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">Platform</label>
              <input
                required
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
                placeholder="Facebook Marketplace"
                className="w-full rounded-lg border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Halagang Nawala (₱)', 'Amount Lost (₱)')}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.amountLostPhp}
                onChange={(e) => setForm({ ...form, amountLostPhp: e.target.value })}
                placeholder="2500"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* 02 Incident Narrative */}
        <div className="p-6 space-y-4 text-xs">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#B45309]">
            02 · {t('Detalye ng Pangyayari', 'Incident Details')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Petsa ng Insidente', 'Incident Date')}
              </label>
              <input
                type="date"
                required
                value={form.incidentDate}
                onChange={(e) => setForm({ ...form, incidentDate: e.target.value })}
                className="w-full rounded-lg border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Paraan ng Bayad', 'Payment Channel')}
              </label>
              <input
                required
                value={form.paymentChannel}
                onChange={(e) => setForm({ ...form, paymentChannel: e.target.value })}
                className="w-full rounded-lg border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Ref # (Last 4 digits lang)', 'Ref # (Masked/Last 4)')}
              </label>
              <input
                value={form.transactionRefMasked}
                onChange={(e) => setForm({ ...form, transactionRefMasked: e.target.value })}
                placeholder="GC-••••8821"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-stone-700 mb-1">
              {t('Buod ng Nangyari (Huwag maglagay ng pangalan)', 'Incident Summary (No real personal names)')}
            </label>
            <textarea
              required
              minLength={15}
              rows={3}
              value={form.incidentSummary}
              onChange={(e) => setForm({ ...form, incidentSummary: e.target.value })}
              placeholder={t(
                'Hal. Nagbayad ng ₱2,500 via GCash para sa sapatos sa FB Marketplace, pagkatapos i-send ang resibo ay biglang nag-block...',
                'Describe the transaction flow, what was promised, and what happened...'
              )}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-stone-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Alias Mo (Optional)', 'Your Alias (Optional)')}
              </label>
              <input
                value={form.reporterAlias}
                onChange={(e) => setForm({ ...form, reporterAlias: e.target.value })}
                placeholder="Buyer_Bulacan"
                className="w-full rounded-lg border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Private Deduplication Key (Email/Handle — Hashed)', 'Private Reporter Key (Hashed for anti-spam)')}
              </label>
              <input
                value={form.reporterContactKey}
                onChange={(e) => setForm({ ...form, reporterContactKey: e.target.value })}
                placeholder="optional@email.com"
                className="w-full rounded-lg border border-stone-200 px-3 py-2"
              />
            </div>
          </div>
        </div>

        {/* 03 Evidence Upload with SHA-256 */}
        <div className="p-6 space-y-4 text-xs">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F3D2E]">
            03 · {t('Ebidensya (Automatic SHA-256 Chain-of-Custody)', 'Attach Evidence Proofs (Auto SHA-256)')}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={evidenceType}
              onChange={(e) => setEvidenceType(e.target.value as UploadedFile['evidenceType'])}
              className="rounded-lg border border-stone-200 bg-white px-3 py-2"
            >
              <option value="PAYMENT_RECEIPT">Payment Receipt</option>
              <option value="CHAT_LOG">Chat Screenshot</option>
              <option value="WAYBILL_DELIVERY">Delivery / Waybill</option>
              <option value="PROFILE_SCREENSHOT">Listing / Shop Screenshot</option>
              <option value="OTHER">Other Proof</option>
            </select>

            <label className="flex-1 flex items-center justify-center gap-2 cursor-pointer rounded-lg border border-dashed border-stone-300 bg-[#FAF9F6] px-4 py-2.5 hover:bg-stone-100 transition-colors">
              <Upload className="h-4 w-4 text-stone-500" />
              <span className="font-medium text-stone-700">
                {uploading
                  ? t('Sine-verify & hina-hash...', 'Validating & hashing...')
                  : t('Mag-upload ng PNG, JPG, o PDF', 'Upload PNG, JPG, or PDF')}
              </span>
              <input type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={handleUpload} className="hidden" />
            </label>
          </div>

          {files.length > 0 && (
            <div className="space-y-2">
              {files.map((f, idx) => (
                <div
                  key={`${f.fileKey}-${idx}`}
                  className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-stone-900 flex items-center gap-1.5">
                      <FileCheck2 className="h-3.5 w-3.5 text-[#14532D] shrink-0" />
                      <span className="truncate">{f.originalFilename}</span>
                      <span className="text-[10px] text-stone-400">({f.evidenceType})</span>
                    </p>
                    <p className="font-mono text-[10px] text-stone-500 mt-0.5 truncate">
                      SHA-256: {f.sha256Hash}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 04 Legal Attestation & RA 10173 Consent */}
        <div className="p-6 bg-[#FAF9F6] rounded-b-2xl space-y-4">
          <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-stone-200 bg-white p-3.5 text-[11px] text-stone-700 leading-relaxed">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#0F3D2E] shrink-0"
            />
            <span>
              <strong>{t('RA 10173 Data Privacy & Truthful Report Attestation:', 'RA 10173 Data Privacy & Truthful Report Attestation:')}</strong>{' '}
              {t(
                'Pinatutunayan kong totoo at sarili kong karanasan ang ulat na ito, walang malisya o personal na pangalan (iwas cyber-libel), at pumapayag akong i-hash ang account identifier at i-proseso ang ebidensya ayon sa ',
                'I attest in good faith that this report is truthful, based on direct personal knowledge, contains no real personal names or malice, and I consent to HMAC-SHA256 hashing and moderation review under the '
              )}
              <Link to="/legal" target="_blank" className="font-semibold text-[#0F3D2E] underline">
                {t('Privacy Policy & Terms of Use', 'Privacy Policy & Terms of Use')}
              </Link>
              .
            </span>
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-[11px] text-stone-500 flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[#14532D] shrink-0" />
              {t(
                'Nire-review muna ng moderator bago tumaas ang public risk score.',
                'Moderated before impacting public scores to prevent false accusations.'
              )}
            </p>
            <button
              type="submit"
              disabled={submitting || !consentAccepted}
              className="rounded-xl bg-gradient-to-r from-[#0F3D2E] to-[#166534] px-6 py-2.5 text-xs font-semibold text-white hover:from-[#0B2E22] hover:to-[#14532D] disabled:opacity-50 shadow-xs transition-all shrink-0"
            >
              {submitting
                ? t('Ginagawa ang Dossier...', 'Building Dossier...')
                : t('Isumite & Gumawa ng PDF', 'Submit & Build PDF')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

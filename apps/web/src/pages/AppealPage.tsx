import React, { useState } from 'react';
import { CheckCircle2, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { ApiError, apiRequest } from '../lib/api';

export function AppealPage() {
  const { t } = useLang();
  const [form, setForm] = useState({
    identifierType: 'MOBILE_EWALLET' as 'MOBILE_EWALLET' | 'BANK_ACCOUNT' | 'SHOP_URL',
    rawIdentifier: '',
    claimantContactMasked: '',
    explanation: '',
  });
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ appealCode: string; maskedPreview: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentAccepted) {
      setError(
        t(
          'Kailangang kumpirmahin muna ang RA 10173 & Truthful Dispute Attestation bago magsumite.',
          'Please confirm the RA 10173 & Truthful Dispute Attestation before submitting.'
        )
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ appealCode: string; maskedPreview: string }>('/appeals', {
        method: 'POST',
        body: JSON.stringify({ ...form, consentAccepted: true }),
      });
      setDone(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit appeal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] mb-2">
          <Scale className="h-3.5 w-3.5" />
          <span>{t('Patas na Proseso (RA 10173 Right to Rectify)', 'Fair Process (RA 10173 Right to Rectify)')}</span>
        </div>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">
          {t('Mag-Sumite ng Apela / Dispute', 'Submit Dispute Appeal')}
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          {t(
            'Kung nagkamali ng report sa iyong account o na-refund/naayos na ang transaksyon, mag-file ng apela. Agad itong lalagyan ng "Under Appeal" notice habang sinusuri ng moderator.',
            'If your account was mistakenly reported or the order has been refunded/resolved, file an appeal. An "Under Appeal" notice appears immediately during moderator review.'
          )}
        </p>
      </div>

      {done ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-7 space-y-4">
          <div className="flex items-center gap-2.5 text-[#14532D]">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-base font-semibold text-stone-900">
              {t('Natanggap ang Apela', 'Appeal Logged')} ({done.appealCode})
            </h2>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            {t(
              `Ang account ${done.maskedPreview} ay may "Under Appeal" notice na ngayon habang sinusuri ng moderator ang paliwanag mo.`,
              `Identifier ${done.maskedPreview} now displays a transparent "Under Appeal" notice pending moderator review.`
            )}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4 text-xs">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-red-700 font-medium">
              {error}
            </div>
          )}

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
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
              >
                <option value="MOBILE_EWALLET">Mobile / GCash / Maya</option>
                <option value="BANK_ACCOUNT">Bank Account</option>
                <option value="SHOP_URL">Shop Link</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Account Number / Link na Ia-apela', 'Account / Link to Dispute')}
              </label>
              <input
                required
                value={form.rawIdentifier}
                onChange={(e) => setForm({ ...form, rawIdentifier: e.target.value })}
                placeholder="09180005555"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 font-mono focus:border-stone-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-stone-700 mb-1">
              {t('Contact Email o Reference (Masked)', 'Contact Reference (Masked)')}
            </label>
            <input
              required
              minLength={4}
              value={form.claimantContactMasked}
              onChange={(e) => setForm({ ...form, claimantContactMasked: e.target.value })}
              placeholder="seller••••@gmail.com"
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-stone-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-stone-700 mb-1">
              {t('Paliwanag & Patunay ng Refund / Resolution', 'Explanation & Resolution Details')}
            </label>
            <textarea
              required
              minLength={15}
              rows={4}
              value={form.explanation}
              onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              placeholder={t(
                'Ipaliwanag kung bakit mali ang report o magbigay ng delivery/refund reference...',
                'Explain why the report is inaccurate or provide refund/delivery settlement details...'
              )}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-stone-900 focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer rounded-xl border border-stone-200 bg-[#FAF9F6] p-3 text-[11px] text-stone-700 leading-relaxed">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#0F3D2E] shrink-0"
            />
            <span>
              <strong>{t('RA 10173 & Truthful Dispute Attestation:', 'RA 10173 & Truthful Dispute Attestation:')}</strong>{' '}
              {t(
                'Pinatutunayan kong ako ang awtorisadong may-ari o kinatawan ng account na ito, totoo ang paliwanag ko, at sumasang-ayon ako sa ',
                'I attest that I am the authorized account owner or representative, that my explanation is truthful, and I agree to review under the '
              )}
              <Link to="/legal" target="_blank" className="font-semibold text-[#0F3D2E] underline">
                {t('Privacy Policy & Terms of Use', 'Privacy Policy & Terms of Use')}
              </Link>
              .
            </span>
          </label>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitting || !consentAccepted}
              className="rounded-xl bg-gradient-to-r from-[#0F3D2E] to-[#166534] px-5 py-2.5 font-semibold text-white hover:from-[#0B2E22] hover:to-[#14532D] disabled:opacity-50 shadow-xs transition-all"
            >
              {submitting ? t('Isinusumite...', 'Submitting...') : t('Isumite ang Apela', 'Submit Appeal')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

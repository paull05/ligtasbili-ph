import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { ApiError, apiRequest, formatModus, formatPhp, SHOW_DEMO_SAMPLES } from '../lib/api';

type IdType = 'MOBILE_EWALLET' | 'BANK_ACCOUNT' | 'SHOP_URL';

interface LookupResult {
  found: boolean;
  identifierType: IdType;
  maskedPreview: string;
  identifierHashPreview: string;
  riskLevel: 'NO_REPORTS' | 'CAUTION' | 'HIGH_RISK';
  riskScore: number;
  verifiedReportCount: number;
  distinctReporterCount: number;
  underAppeal: boolean;
  totalReportedLossPhp: number;
  modusBreakdown: Array<{ modusType: string; count: number }>;
  platforms: string[];
  lastVerifiedAt: string | null;
  privacyNotice: string;
}

interface PublicStats {
  verifiedReports: number;
  highRiskPatterns: number;
  totalLookups: number;
  openAppeals: number;
}

const DEMO_SAMPLES: Array<{ label: string; type: IdType; value: string; hint: string; dot: string }> = [
  { label: '09170009999', type: 'MOBILE_EWALLET', value: '09170009999', hint: 'High Risk', dot: 'bg-red-600' },
  { label: '09180005555', type: 'MOBILE_EWALLET', value: '09180005555', hint: 'Caution', dot: 'bg-amber-500' },
  { label: '109900007777', type: 'BANK_ACCOUNT', value: '109900007777', hint: 'Under Appeal', dot: 'bg-amber-600' },
  { label: '09171112222', type: 'MOBILE_EWALLET', value: '09171112222', hint: 'Safe', dot: 'bg-emerald-600' },
];

export function CheckPage() {
  const { lang, t } = useLang();
  const [identifierType, setIdentifierType] = useState<IdType>('MOBILE_EWALLET');
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<PublicStats | null>(null);

  const loadStats = () => {
    apiRequest<PublicStats>('/stats').then(setStats).catch(() => {});
  };

  useEffect(() => {
    loadStats();
  }, []);

  const executeCheck = async (val = identifier, type = identifierType) => {
    if (val.trim().length < 4) {
      setError(t('Maglagay ng kahit 4 na karakter para ma-check.', 'Enter at least 4 characters.'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<LookupResult>('/check', {
        method: 'POST',
        body: JSON.stringify({ identifier: val.trim(), identifierType: type }),
      });
      setResult(data);
      loadStats();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to check right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeCheck();
  };

  return (
    <div className="space-y-12">
      {/* Warm Modern Pinoy Hero */}
      <section className="max-w-2xl mx-auto text-center space-y-5 pt-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-1 text-[11px] font-semibold text-[#0F3D2E]">
          <Lock className="h-3 w-3 text-[#15803D]" />
          <span>
            {t(
              'Privacy-Safe · HMAC-SHA256 Lookup (Walang Name Shaming)',
              'Privacy-Safe · HMAC-SHA256 Lookup (Zero Public Doxxing)'
            )}
          </span>
        </div>

        <h1 className="text-3xl sm:text-[40px] font-bold tracking-[-0.03em] text-stone-900 leading-[1.12]">
          {t('I-check muna bago ', 'Check the account before you ')}
          <span className="text-[#0F3D2E] underline decoration-[#F59E0B] decoration-[3px] underline-offset-4">
            {t('mag-GCash o mag-transfer.', 'send GCash or transfer.')}
          </span>
        </h1>

        <p className="text-sm sm:text-[15px] text-stone-600 leading-relaxed max-w-xl mx-auto">
          {t(
            'Silipin kung may verified scam pattern ang mobile number, e-wallet, bank account, o shop link — at gumawa ng SHA-256 PNP-ACG Evidence PDF kung nabiktima ka na.',
            'Check verified fraud patterns for mobile numbers, e-wallets, bank accounts, or shop links — and build a tamper-evident PNP-ACG/CICC Evidence PDF if you were scammed.'
          )}
        </p>
      </section>

      {/* Main Checker Box */}
      <section className="max-w-2xl mx-auto space-y-5">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-md shadow-stone-900/[0.04] space-y-4">
          {/* Segmented Identifier Type */}
          <div className="inline-flex rounded-xl bg-[#F2EFE9] p-1">
            {(
              [
                ['MOBILE_EWALLET', t('Mobile / GCash / Maya', 'Mobile / E-Wallet')],
                ['BANK_ACCOUNT', t('Bank Account', 'Bank Account')],
                ['SHOP_URL', t('Shop Page / Link', 'Shop Link')],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setIdentifierType(val)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  identifierType === val
                    ? 'bg-[#0F3D2E] text-white shadow-xs'
                    : 'text-stone-600 hover:text-[#0F3D2E]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={
                  identifierType === 'MOBILE_EWALLET'
                    ? t('Hal. 0917-000-9999 o +63 917...', 'e.g. 0917-000-9999 or +63 917...')
                    : identifierType === 'BANK_ACCOUNT'
                    ? t('Hal. 1099-0000-7777', 'e.g. 1099-0000-7777')
                    : t('Hal. fb.com/shop-name', 'e.g. fb.com/shop-name')
                }
                className="w-full rounded-xl border border-stone-200 bg-[#FBF9F5] pl-10 pr-4 py-3 font-mono text-sm text-stone-900 placeholder:font-sans placeholder:text-stone-400 focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-emerald-900/10 focus:outline-none transition-all"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F3D2E] to-[#166534] px-6 py-3 text-sm font-semibold text-white hover:from-[#0B2E22] hover:to-[#14532D] disabled:opacity-50 shadow-xs transition-all shrink-0"
            >
              {loading ? t('Sinusuri...', 'Checking...') : t('I-Check Ngayon', 'Check Risk')}
              {!loading && <ArrowRight className="h-4 w-4 text-amber-300" />}
            </button>
          </form>

          {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

          {/* Color-Coded Synthetic Demo Pills (Automatically hidden in production builds) */}
          {SHOW_DEMO_SAMPLES && (
            <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-stone-500 font-medium inline-flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-[#D97706]" />
                {t('Subukan (Demo):', 'Try Demo:')}
              </span>
              {DEMO_SAMPLES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => {
                    setIdentifierType(s.type);
                    setIdentifier(s.value);
                    executeCheck(s.value, s.type);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#FBF9F5] px-2.5 py-1 font-mono text-stone-800 hover:border-[#0F3D2E] hover:bg-emerald-50/40 transition-all"
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
                  <span>{s.label}</span>
                  <span className="font-sans text-[10px] text-stone-400">· {s.hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Live Result Card with Visual Risk Meter */}
        {result && (
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-md shadow-stone-900/[0.04]">
            <div
              className={`px-6 py-5 flex items-start justify-between gap-4 ${
                result.riskLevel === 'HIGH_RISK'
                  ? 'bg-gradient-to-r from-red-800 to-red-700 text-white'
                  : result.riskLevel === 'CAUTION'
                  ? 'bg-gradient-to-r from-amber-700 to-amber-600 text-white'
                  : 'bg-gradient-to-r from-[#0F3D2E] to-[#166534] text-white'
              }`}
            >
              <div className="flex items-start gap-3">
                {result.riskLevel === 'HIGH_RISK' ? (
                  <AlertOctagon className="h-5 w-5 shrink-0 mt-0.5 text-red-200" />
                ) : result.riskLevel === 'CAUTION' ? (
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-amber-200" />
                ) : (
                  <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5 text-emerald-300" />
                )}
                <div>
                  <h2 className="text-sm font-bold tracking-tight">
                    {result.riskLevel === 'HIGH_RISK'
                      ? t(
                          'MATAAS ANG RISK — Maraming Verified Fraud Reports',
                          'HIGH RISK — Corroborated Fraud Pattern'
                        )
                      : result.riskLevel === 'CAUTION'
                      ? t(
                          'MAG-INGAT — May Verified Report sa Account na Ito',
                          'CAUTION — Verified Report Found'
                        )
                      : t('Walang Nakitang Verified Report', 'No Verified Reports Found')}
                  </h2>
                  <p className="text-xs opacity-90 mt-0.5">
                    {result.riskLevel === 'NO_REPORTS'
                      ? t(
                          'Hindi ito 100% garantiya na ligtas — gamitin pa rin ang Safety Checklist bago magbayad.',
                          'Not a 100% guarantee of safety — still follow our pre-payment checklist.'
                        )
                      : t(
                          'Huwag munang mag-send ng pera. I-verify nang mabuti o humingi ng COD / video call.',
                          'Pause before sending funds. Verify independently or require COD / live proof.'
                        )}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[10px] uppercase tracking-wider opacity-75 block">Risk Score</span>
                <span className="font-mono text-2xl font-bold">{result.riskScore}/100</span>
              </div>
            </div>

            {/* Visual Risk Bar */}
            <div className="h-1.5 w-full bg-stone-100">
              <div
                className={`h-full transition-all duration-500 ${
                  result.riskLevel === 'HIGH_RISK'
                    ? 'bg-red-600'
                    : result.riskLevel === 'CAUTION'
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
                }`}
                style={{ width: `${Math.max(result.riskScore, 6)}%` }}
              />
            </div>

            {/* Details Body */}
            <div className="p-6 space-y-5 text-xs">
              {result.underAppeal && (
                <div className="rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-amber-950">
                  <strong>{t('Paalala (Under Appeal):', 'Fairness Notice (Under Appeal):')}</strong>{' '}
                  {t(
                    'Ang may-ari ng account na ito ay nagsumite ng opisyal na apela na kasalukuyang sinusuri ng moderator.',
                    'An account claimant has filed an active dispute appeal currently under moderator review.'
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-stone-100">
                <div>
                  <p className="text-[11px] text-stone-400">Masked ID</p>
                  <p className="font-mono font-bold text-stone-900 mt-0.5">{result.maskedPreview}</p>
                </div>
                <div>
                  <p className="text-[11px] text-stone-400">HMAC-SHA256</p>
                  <p className="font-mono text-[#0F3D2E] mt-0.5">{result.identifierHashPreview}</p>
                </div>
                <div>
                  <p className="text-[11px] text-stone-400">Verified Reports</p>
                  <p className="font-semibold text-stone-900 mt-0.5 tabular-nums">
                    {result.verifiedReportCount}{' '}
                    <span className="font-normal text-stone-400">
                      ({result.distinctReporterCount} {t('nag-report', 'reporters')})
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-stone-400">{t('Kabuuang Halaga', 'Reported Loss')}</p>
                  <p className="font-semibold text-stone-900 mt-0.5 tabular-nums">
                    {formatPhp(result.totalReportedLossPhp)}
                  </p>
                </div>
              </div>

              {result.modusBreakdown.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    {t('Mga Naiulat na Modus', 'Reported Modus Patterns')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {result.modusBreakdown.map((m) => (
                      <span
                        key={m.modusType}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-1 text-amber-950 font-medium"
                      >
                        {formatModus(m.modusType, lang)}
                        <span className="font-mono text-[11px] text-amber-700 font-bold">
                          ×{m.count}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-stone-100">
                <p className="text-[11px] text-stone-400">{result.privacyNotice}</p>
                <div className="flex items-center gap-3 shrink-0 font-semibold">
                  <Link to="/report" className="text-[#0F3D2E] hover:underline">
                    {t('Mag-Report + PDF →', 'Report + PDF →')}
                  </Link>
                  {result.found && (
                    <Link to="/appeal" className="text-amber-700 hover:text-amber-900">
                      {t('Mag-Apela', 'Dispute')}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Two-Tone Live Community Telemetry Strip */}
      {stats && (
        <section className="max-w-3xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 rounded-2xl border border-emerald-900/15 bg-white divide-y sm:divide-y-0 sm:divide-x divide-stone-200/80 overflow-hidden text-center shadow-xs">
            <div className="p-5 bg-emerald-50/40">
              <p className="text-2xl font-bold tracking-tight tabular-nums text-[#0F3D2E]">
                {stats.verifiedReports}
              </p>
              <p className="text-[11px] font-medium text-stone-500 mt-1">
                {t('Verified Reports', 'Verified Reports')}
              </p>
            </div>
            <div className="p-5 bg-red-50/30">
              <p className="text-2xl font-bold tracking-tight tabular-nums text-red-700">
                {stats.highRiskPatterns}
              </p>
              <p className="text-[11px] font-medium text-stone-500 mt-1">
                {t('High-Risk Patterns', 'High-Risk Patterns')}
              </p>
            </div>
            <div className="p-5 bg-amber-50/35">
              <p className="text-2xl font-bold tracking-tight tabular-nums text-[#B45309]">
                {stats.totalLookups}
              </p>
              <p className="text-[11px] font-medium text-stone-500 mt-1">
                {t('Pre-Payment Checks', 'Pre-Payment Checks')}
              </p>
            </div>
            <div className="p-5">
              <p className="text-2xl font-bold tracking-tight tabular-nums text-stone-800">
                {stats.openAppeals}
              </p>
              <p className="text-[11px] font-medium text-stone-500 mt-1">
                {t('Active Appeals', 'Active Appeals')}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

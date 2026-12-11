import React, { useEffect, useState } from 'react';
import { Check, FileText, LogOut, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import {
  API_BASE,
  ApiError,
  apiRequest,
  formatModus,
  formatPhp,
  getAccessToken,
  SHOW_DEMO_SAMPLES,
} from '../lib/api';

interface ModReport {
  id: string;
  case_code: string;
  modus_type: string;
  platform: string;
  payment_channel: string;
  amount_lost_php: string;
  incident_date: string;
  incident_summary: string;
  status: string;
  masked_preview: string;
  identifier_type: string;
  risk_level: string;
  risk_score: number;
  evidence_files: Array<{
    id: string;
    originalFilename: string;
    evidenceType: string;
    sha256Hash: string;
  }>;
}

interface ModAppeal {
  id: string;
  appeal_code: string;
  masked_preview: string;
  claimant_contact_masked: string;
  explanation: string;
  status: string;
  risk_level: string;
}

export function ModerationPage() {
  const { user, loading, login, logout } = useAuth();
  const { lang, t } = useLang();

  const [email, setEmail] = useState(SHOW_DEMO_SAMPLES ? 'mod@ligtasbili.ph' : '');
  const [password, setPassword] = useState(SHOW_DEMO_SAMPLES ? 'LigtasBili@2026!' : '');
  const [loginErr, setLoginErr] = useState<string | null>(null);

  const [tab, setTab] = useState<'reports' | 'appeals' | 'audit'>('reports');
  const [reports, setReports] = useState<ModReport[]>([]);
  const [appeals, setAppeals] = useState<ModAppeal[]>([]);
  const [audits, setAudits] = useState<Array<Record<string, unknown>>>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = async () => {
    const [r, a, au] = await Promise.all([
      apiRequest<ModReport[]>('/moderation/reports'),
      apiRequest<ModAppeal[]>('/moderation/appeals'),
      apiRequest<Array<Record<string, unknown>>>('/moderation/audit-logs'),
    ]);
    setReports(r);
    setAppeals(a);
    setAudits(au);
  };

  useEffect(() => {
    if (user) loadAll();
  }, [user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr(null);
    try {
      await login(email, password);
    } catch (err) {
      setLoginErr(err instanceof ApiError ? err.message : 'Sign-in failed.');
    }
  };

  const decideReport = async (id: string, decision: 'VERIFIED' | 'REJECTED') => {
    setMsg(null);
    await apiRequest(`/moderation/reports/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        moderationNote:
          decision === 'VERIFIED'
            ? 'Verified transaction narrative and hashed proof attachment.'
            : 'Insufficient or uncorroborated evidence.',
      }),
    });
    setMsg(`Report marked ${decision}. Identifier risk score automatically recalculated.`);
    loadAll();
  };

  const resolveAppeal = async (id: string, decision: 'UPHELD_CLEARED' | 'DENIED') => {
    setMsg(null);
    await apiRequest(`/moderation/appeals/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        resolutionNote:
          decision === 'UPHELD_CLEARED'
            ? 'Claimant refund/resolution verified; prior reports cleared.'
            : 'Original corroborated evidence stands after review.',
      }),
    });
    setMsg(`Appeal resolved (${decision}). Public risk state updated.`);
    loadAll();
  };

  const downloadPdf = async (reportId: string, caseCode: string) => {
    const res = await fetch(`${API_BASE}/api/v1/reports/${reportId}/dossier.pdf`, {
      headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${caseCode}_dossier.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <p className="text-center text-xs text-stone-400 py-16">Loading...</p>;
  }

  if (!user) {
    return (
      <div className="max-w-sm mx-auto pt-8 space-y-6">
        <div className="text-center">
          <ShieldAlert className="h-7 w-7 text-stone-900 mx-auto" />
          <h1 className="text-xl font-semibold tracking-tight text-stone-900 mt-3">
            {t('Trust & Safety Moderation', 'Trust & Safety Moderation')}
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            {t(
              'Para sa mga authorized moderators na nagbe-verify ng reports at appeals.',
              'Authorized moderators review reports & appeals before public risk scoring.'
            )}
          </p>
        </div>

        <form onSubmit={handleLogin} className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4 text-xs">
          {loginErr && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-red-700">
              {loginErr}
            </div>
          )}
          <div>
            <label className="block font-medium text-stone-700 mb-1">Moderator Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-stone-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-stone-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-stone-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-[#0F3D2E] to-[#166534] py-2.5 font-semibold text-white hover:from-[#0B2E22] hover:to-[#14532D] shadow-xs transition-all"
          >
            Sign In
          </button>

          {SHOW_DEMO_SAMPLES && (
            <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-500">
              <span>Demo: LigtasBili@2026!</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail('mod@ligtasbili.ph');
                    setPassword('LigtasBili@2026!');
                  }}
                  className="underline hover:text-stone-900"
                >
                  Moderator
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('admin@ligtasbili.ph');
                    setPassword('LigtasBili@2026!');
                  }}
                  className="underline hover:text-stone-900"
                >
                  Admin
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">
            Moderation Console
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Signed in as <strong className="text-stone-800">{user.fullName}</strong> ({user.role})
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-600 hover:text-stone-950"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      {msg && (
        <div className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs font-medium text-[#14532D]">
          {msg}
        </div>
      )}

      <div className="inline-flex rounded-xl bg-[#F2EFE9] p-1">
        {(
          [
            ['reports', `Reports (${reports.length})`],
            ['appeals', `Appeals (${appeals.length})`],
            ['audit', `Audit Log (${audits.length})`],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              tab === k ? 'bg-[#0F3D2E] text-white shadow-2xs' : 'text-stone-600 hover:text-[#0F3D2E]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-semibold text-stone-900">{r.case_code}</span>
                  <span className="font-mono text-stone-500">{r.masked_preview}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      r.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : r.status === 'VERIFIED'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                <span className="font-semibold tabular-nums text-stone-900">
                  {formatPhp(r.amount_lost_php)} · {r.platform}
                </span>
              </div>

              <p className="text-stone-700 leading-relaxed">{r.incident_summary}</p>
              <p className="text-[11px] text-stone-400">
                {formatModus(r.modus_type, lang)} · {r.evidence_files.length} hashed proof(s)
              </p>

              <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => downloadPdf(r.id, r.case_code)}
                  className="inline-flex items-center gap-1 text-stone-600 hover:text-stone-950 font-medium"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Download Dossier PDF
                </button>

                {r.status === 'PENDING' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => decideReport(r.id, 'REJECTED')}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-1.5 font-medium text-stone-600 hover:bg-stone-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => decideReport(r.id, 'VERIFIED')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3.5 py-1.5 font-medium text-white hover:bg-emerald-900"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Verify &amp; Score
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'appeals' && (
        <div className="space-y-3">
          {appeals.map((a) => (
            <div key={a.id} className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-semibold text-stone-900">{a.appeal_code}</span>
                  <span className="font-mono text-stone-500">{a.masked_preview}</span>
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    {a.status}
                  </span>
                </div>
                <span className="text-stone-400">{a.claimant_contact_masked}</span>
              </div>
              <p className="text-stone-700 leading-relaxed">{a.explanation}</p>
              {a.status === 'OPEN' && (
                <div className="pt-2 border-t border-stone-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => resolveAppeal(a.id, 'DENIED')}
                    className="rounded-lg border border-stone-200 px-3 py-1.5 font-medium text-stone-600"
                  >
                    Deny Appeal
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveAppeal(a.id, 'UPHELD_CLEARED')}
                    className="rounded-lg bg-[#14532D] px-3.5 py-1.5 font-medium text-white"
                  >
                    Uphold &amp; Clear Record
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-[#FAF9F6] text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-3 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {audits.map((au) => (
                <tr key={String(au.id)}>
                  <td className="px-4 py-3 font-mono text-stone-600">{String(au.actor_email ?? 'system')}</td>
                  <td className="px-3 py-3 font-mono font-medium text-stone-900">{String(au.action)}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-stone-400 max-w-md truncate">
                    {au.details ? JSON.stringify(au.details) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

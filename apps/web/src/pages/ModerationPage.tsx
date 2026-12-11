import React, { useEffect, useState } from 'react';
import {
  Check,
  FileCheck2,
  FileText,
  KeyRound,
  LogOut,
  ShieldAlert,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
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

interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'MODERATOR';
  isActive: boolean;
  createdAt: string;
}

export function ModerationPage() {
  const { user, loading, login, logout } = useAuth();
  const { lang, t } = useLang();

  const [email, setEmail] = useState(SHOW_DEMO_SAMPLES ? 'mod@ligtasbili.ph' : '');
  const [password, setPassword] = useState(SHOW_DEMO_SAMPLES ? 'LigtasBili@2026!' : '');
  const [loginErr, setLoginErr] = useState<string | null>(null);

  const [tab, setTab] = useState<'reports' | 'appeals' | 'team' | 'audit' | 'security'>('reports');
  const [reports, setReports] = useState<ModReport[]>([]);
  const [appeals, setAppeals] = useState<ModAppeal[]>([]);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [audits, setAudits] = useState<Array<Record<string, unknown>>>([]);
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [appealNotes, setAppealNotes] = useState<Record<string, string>>({});

  // Admin: Add Moderator Form
  const [newStaff, setNewStaff] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'MODERATOR' as 'MODERATOR' | 'ADMIN',
  });
  const [creatingStaff, setCreatingStaff] = useState(false);

  // Self-service Change Password
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [changingPw, setChangingPw] = useState(false);

  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const requests: [
        Promise<ModReport[]>,
        Promise<ModAppeal[]>,
        Promise<Array<Record<string, unknown>>>,
        Promise<StaffUser[]> | null,
      ] = [
        apiRequest<ModReport[]>('/moderation/reports'),
        apiRequest<ModAppeal[]>('/moderation/appeals'),
        apiRequest<Array<Record<string, unknown>>>('/moderation/audit-logs'),
        user?.role === 'ADMIN' ? apiRequest<StaffUser[]>('/admin/users') : null,
      ];
      const [r, a, au, st] = await Promise.all([
        requests[0],
        requests[1],
        requests[2],
        requests[3] ?? Promise.resolve([]),
      ]);
      setReports(r);
      setAppeals(a);
      setAudits(au);
      if (user?.role === 'ADMIN') setStaff(st);
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Unable to load moderation data.');
    }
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
    setErrMsg(null);
    const customNote = reportNotes[id]?.trim();
    const moderationNote =
      customNote && customNote.length >= 5
        ? customNote
        : decision === 'VERIFIED'
        ? 'Verified transaction narrative and hashed proof attachment.'
        : 'Insufficient or uncorroborated evidence.';
    try {
      await apiRequest(`/moderation/reports/${id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision, moderationNote }),
      });
      setMsg(`Report marked ${decision}. Identifier risk score automatically recalculated.`);
      loadAll();
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Unable to update report.');
    }
  };

  const resolveAppeal = async (id: string, decision: 'UPHELD_CLEARED' | 'DENIED') => {
    setMsg(null);
    setErrMsg(null);
    const customNote = appealNotes[id]?.trim();
    const resolutionNote =
      customNote && customNote.length >= 5
        ? customNote
        : decision === 'UPHELD_CLEARED'
        ? 'Claimant refund/resolution verified; prior reports cleared.'
        : 'Original corroborated evidence stands after review.';
    try {
      await apiRequest(`/moderation/appeals/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ decision, resolutionNote }),
      });
      setMsg(`Appeal resolved (${decision}). Public risk state updated.`);
      loadAll();
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Unable to resolve appeal.');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    setCreatingStaff(true);
    try {
      const created = await apiRequest<StaffUser>('/admin/users', {
        method: 'POST',
        body: JSON.stringify(newStaff),
      });
      setMsg(
        t(
          `Naidagdag na ang bagong ${created.role}: ${created.fullName} (${created.email}).`,
          `Added new ${created.role}: ${created.fullName} (${created.email}).`
        )
      );
      setNewStaff({ fullName: '', email: '', password: '', role: 'MODERATOR' });
      loadAll();
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Unable to create staff account.');
    } finally {
      setCreatingStaff(false);
    }
  };

  const toggleStaffStatus = async (target: StaffUser) => {
    setMsg(null);
    setErrMsg(null);
    try {
      const updated = await apiRequest<StaffUser>(`/admin/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      setMsg(
        updated.isActive
          ? t(`Na-activate ulit si ${updated.fullName}.`, `Reactivated ${updated.fullName}.`)
          : t(
              `Na-deactivate si ${updated.fullName} at na-revoke ang active sessions niya.`,
              `Deactivated ${updated.fullName} and revoked active sessions.`
            )
      );
      loadAll();
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Unable to update staff status.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    if (pwForm.newPassword.length < 8) {
      setErrMsg(t('Dapat hindi bababa sa 8 characters ang bagong password.', 'New password must be at least 8 characters.'));
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setErrMsg(t('Hindi magkatugma ang bagong password at confirmation.', 'New password and confirmation do not match.'));
      return;
    }
    setChangingPw(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        }),
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMsg(
        t(
          'Napalitan na ang password mo at na-revoke ang ibang active sessions.',
          'Password updated successfully and other active sessions revoked.'
        )
      );
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Unable to change password.');
    } finally {
      setChangingPw(false);
    }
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
          <ShieldAlert className="h-7 w-7 text-[#0F3D2E] mx-auto" />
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

        <form onSubmit={handleLogin} className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4 text-xs shadow-xs">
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
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-medium text-stone-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-[#0F3D2E] focus:outline-none"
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

  const tabs: Array<{ key: typeof tab; label: string }> = [
    { key: 'reports', label: `Reports (${reports.length})` },
    { key: 'appeals', label: `Appeals (${appeals.length})` },
    ...(user.role === 'ADMIN' ? [{ key: 'team' as const, label: `${t('Team', 'Team')} (${staff.length})` }] : []),
    { key: 'audit', label: `Audit Log (${audits.length})` },
    { key: 'security', label: t('Password', 'Security') },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">
            Moderation Console
          </h1>
          <p className="text-xs text-stone-500 mt-1 flex items-center gap-2">
            <span>
              Signed in as <strong className="text-stone-800">{user.fullName}</strong>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                user.role === 'ADMIN'
                  ? 'bg-emerald-50 text-[#0F3D2E] border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {user.role}
            </span>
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
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-[#0F3D2E]">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {errMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-1 rounded-xl bg-[#F2EFE9] p-1 w-fit">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setTab(item.key);
              setMsg(null);
              setErrMsg(null);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              tab === item.key ? 'bg-[#0F3D2E] text-white shadow-2xs' : 'text-stone-600 hover:text-[#0F3D2E]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* REPORTS TAB */}
      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-xs text-stone-500">
              {t(
                'Wala pang naisumiteng scam report sa queue ngayon.',
                'No scam reports in the moderation queue yet.'
              )}
            </div>
          ) : (
            reports.map((r) => (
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
                  {formatModus(r.modus_type, lang)} · {r.payment_channel} · {r.evidence_files.length} hashed proof(s)
                </p>

                {r.evidence_files.length > 0 && (
                  <div className="rounded-xl border border-stone-100 bg-[#FAF9F6] p-3 space-y-1.5">
                    {r.evidence_files.map((ef) => (
                      <div key={ef.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-stone-800 truncate">
                          <FileCheck2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
                          {ef.originalFilename}
                          <span className="text-stone-400">({ef.evidenceType})</span>
                        </span>
                        <span className="font-mono text-[10px] text-stone-400 shrink-0">
                          {ef.sha256Hash.slice(0, 14)}…
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {r.status === 'PENDING' && (
                  <input
                    type="text"
                    value={reportNotes[r.id] ?? ''}
                    onChange={(e) => setReportNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    placeholder={t(
                      'Optional moderation note (hal. Verified GCash receipt & chat logs)...',
                      'Optional moderation note (e.g. Verified receipt & chat logs)...'
                    )}
                    className="w-full rounded-lg border border-stone-200 bg-[#FBF9F5] px-3 py-2 text-xs focus:bg-white focus:border-[#0F3D2E] focus:outline-none"
                  />
                )}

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
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E] px-3.5 py-1.5 font-medium text-white hover:bg-[#14532D]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Verify &amp; Score
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* APPEALS TAB */}
      {tab === 'appeals' && (
        <div className="space-y-3">
          {appeals.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-xs text-stone-500">
              {t('Walang active dispute appeals sa ngayon.', 'No dispute appeals submitted yet.')}
            </div>
          ) : (
            appeals.map((a) => (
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
                  <div className="space-y-2.5 pt-2 border-t border-stone-100">
                    <input
                      type="text"
                      value={appealNotes[a.id] ?? ''}
                      onChange={(e) => setAppealNotes((prev) => ({ ...prev, [a.id]: e.target.value }))}
                      placeholder={t(
                        'Optional resolution note (hal. Refund verified via InstaPay)...',
                        'Optional resolution note (e.g. Refund verified)...'
                      )}
                      className="w-full rounded-lg border border-stone-200 bg-[#FBF9F5] px-3 py-2 text-xs focus:bg-white focus:border-[#0F3D2E] focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => resolveAppeal(a.id, 'DENIED')}
                        className="rounded-lg border border-stone-200 px-3 py-1.5 font-medium text-stone-600 hover:bg-stone-50"
                      >
                        Deny Appeal
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveAppeal(a.id, 'UPHELD_CLEARED')}
                        className="rounded-lg bg-[#0F3D2E] px-3.5 py-1.5 font-medium text-white hover:bg-[#14532D]"
                      >
                        Uphold &amp; Clear Record
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TEAM / MODERATOR MANAGEMENT TAB (ADMIN ONLY) */}
      {tab === 'team' && user.role === 'ADMIN' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form
            onSubmit={handleCreateStaff}
            className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white p-5 space-y-4 text-xs h-fit"
          >
            <div className="flex items-center gap-2 text-[#0F3D2E]">
              <UserPlus className="h-4 w-4" />
              <h2 className="text-sm font-semibold text-stone-900">
                {t('Magdagdag ng Moderator / Admin', 'Add Moderator / Admin')}
              </h2>
            </div>

            <div>
              <label className="block font-medium text-stone-700 mb-1">{t('Buong Pangalan', 'Full Name')}</label>
              <input
                required
                minLength={2}
                value={newStaff.fullName}
                onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })}
                placeholder="Juan Dela Cruz"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-stone-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={newStaff.email}
                onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                placeholder="moderator@ligtasbili.ph"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-stone-700 mb-1">
                {t('Temporary Password (Min. 8 chars)', 'Temporary Password (Min. 8 chars)')}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newStaff.password}
                onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                placeholder="••••••••"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-stone-700 mb-1">Role</label>
              <select
                value={newStaff.role}
                onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value as 'MODERATOR' | 'ADMIN' })}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
              >
                <option value="MODERATOR">MODERATOR (Verify Reports &amp; Appeals)</option>
                <option value="ADMIN">ADMIN (Full Access + Team Management)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={creatingStaff}
              className="w-full rounded-xl bg-gradient-to-r from-[#0F3D2E] to-[#166534] py-2.5 font-semibold text-white hover:from-[#0B2E22] hover:to-[#14532D] disabled:opacity-50 shadow-xs transition-all"
            >
              {creatingStaff ? t('Ginagawa ang Account...', 'Creating Account...') : t('Idagdag sa Team', 'Create Staff Account')}
            </button>
          </form>

          <div className="lg:col-span-3 rounded-2xl border border-stone-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-2">
              <Users className="h-4 w-4 text-[#0F3D2E]" />
              <h2 className="text-sm font-semibold text-stone-900">
                {t('Trust & Safety Team', 'Trust & Safety Team')} ({staff.length})
              </h2>
            </div>
            <div className="divide-y divide-stone-100">
              {staff.map((member) => {
                const isSelf = member.id === user.id;
                return (
                  <div key={member.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-900">{member.fullName}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            member.role === 'ADMIN'
                              ? 'bg-emerald-50 text-[#0F3D2E] border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {member.role}
                        </span>
                        {!member.isActive && (
                          <span className="rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                            DISABLED
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[11px] text-stone-500 mt-0.5">{member.email}</p>
                    </div>

                    {isSelf ? (
                      <span className="text-[11px] font-medium text-stone-400">{t('Ikaw (Current)', 'You (Current)')}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleStaffStatus(member)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-medium transition-colors ${
                          member.isActive
                            ? 'border-red-200 text-red-700 hover:bg-red-50'
                            : 'border-emerald-200 text-[#0F3D2E] hover:bg-emerald-50'
                        }`}
                      >
                        {member.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            {t('I-Disable', 'Deactivate')}
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            {t('I-Activate', 'Reactivate')}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* AUDIT LOG TAB */}
      {tab === 'audit' && (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-x-auto">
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

      {/* ACCOUNT SECURITY / CHANGE PASSWORD TAB */}
      {tab === 'security' && (
        <form
          onSubmit={handleChangePassword}
          className="max-w-md rounded-2xl border border-stone-200 bg-white p-6 space-y-4 text-xs"
        >
          <div className="flex items-center gap-2 text-[#0F3D2E]">
            <KeyRound className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-stone-900">
              {t('Palitan ang Iyong Password', 'Change Your Password')}
            </h2>
          </div>

          <div>
            <label className="block font-medium text-stone-700 mb-1">
              {t('Kasalukuyang Password', 'Current Password')}
            </label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-stone-700 mb-1">
              {t('Bagong Password (Min. 8 characters)', 'New Password (Min. 8 characters)')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-stone-700 mb-1">
              {t('Ulitin ang Bagong Password', 'Confirm New Password')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={changingPw}
            className="rounded-xl bg-gradient-to-r from-[#0F3D2E] to-[#166534] px-5 py-2.5 font-semibold text-white hover:from-[#0B2E22] hover:to-[#14532D] disabled:opacity-50 shadow-xs transition-all"
          >
            {changingPw ? t('Ina-update...', 'Updating...') : t('I-Save ang Bagong Password', 'Update Password')}
          </button>
        </form>
      )}
    </div>
  );
}

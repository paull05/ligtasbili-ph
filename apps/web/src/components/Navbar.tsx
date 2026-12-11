import React, { useState } from 'react';
import { Menu, ShieldCheck, X } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useLang } from '../context/LangContext';

export function NavbarLayout() {
  const { lang, setLang, t } = useLang();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = [
    { to: '/', label: t('I-Check', 'Check') },
    { to: '/report', label: t('Mag-Report & PDF', 'Report & PDF') },
    { to: '/guide', label: t('Gabay Iwas-Scam', 'Safety Guide') },
    { to: '/appeal', label: t('Apela', 'Appeal') },
    { to: '/moderation', label: t('Moderation', 'Moderation') },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      {/* Signature 3px Forest Emerald -> Warm Gold Top Accent Bar */}
      <div className="h-[3px] w-full bg-gradient-to-r from-[#0F3D2E] via-[#15803D] to-[#D97706]" />

      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FBF9F5]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          {/* Two-Tone Filipino Craft Brand Mark */}
          <NavLink to="/" className="flex items-center gap-2.5 group">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F3D2E] to-[#166534] text-white shadow-xs">
              <ShieldCheck className="h-4.5 w-4.5" />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#F59E0B] ring-2 ring-[#FBF9F5]" />
            </div>
            <div className="leading-none">
              <span className="text-[15px] font-bold tracking-[-0.02em] text-[#0F3D2E]">
                LigtasBili
              </span>
              <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                PH
              </span>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 rounded-xl bg-white/80 border border-stone-200/80 p-1 shadow-2xs">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-[13px] transition-all ${
                    isActive
                      ? 'bg-[#0F3D2E] text-white font-medium shadow-2xs'
                      : 'text-stone-600 hover:text-[#0F3D2E] hover:bg-emerald-50/70 font-medium'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls: Warm Gold / Forest FIL | EN Switcher */}
          <div className="flex items-center gap-2">
            <div
              className="inline-flex rounded-xl border border-stone-200 bg-white p-0.5 text-[11px] font-semibold shadow-2xs"
              role="group"
              aria-label="Language toggle"
            >
              <button
                type="button"
                onClick={() => setLang('fil')}
                className={`rounded-lg px-2.5 py-1 transition-all ${
                  lang === 'fil'
                    ? 'bg-[#D97706] text-white shadow-2xs'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                FIL
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-lg px-2.5 py-1 transition-all ${
                  lang === 'en'
                    ? 'bg-[#0F3D2E] text-white shadow-2xs'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden rounded-lg p-1.5 text-stone-600 hover:bg-stone-200/60"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileOpen && (
          <div className="md:hidden border-t border-stone-200 bg-white px-5 py-3 space-y-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-[#0F3D2E] text-white'
                      : 'text-stone-700 hover:bg-emerald-50/70 hover:text-[#0F3D2E]'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 hero-glow">
        <div className="mx-auto w-full max-w-5xl px-5 py-10">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-stone-200/80 bg-white/70 py-6 text-xs text-stone-500">
        <div className="mx-auto max-w-5xl px-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#15803D]" />
            <span>
              <strong className="text-[#0F3D2E]">LigtasBili PH</strong> ·{' '}
              {t(
                'Walang public name shaming · Privacy-safe HMAC-SHA256 (RA 10173)',
                'Zero public shaming · Privacy-safe HMAC-SHA256 (RA 10173)'
              )}
            </span>
          </p>
          <div className="flex items-center gap-4">
            <span>
              CICC Hotline:{' '}
              <strong className="text-[#B45309] font-mono bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                1326
              </strong>
            </span>
            <NavLink to="/legal" className="hover:text-[#0F3D2E] font-medium underline underline-offset-2">
              {t('Privacy & Terms', 'Privacy & Terms')}
            </NavLink>
            <a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-[#0F3D2E] font-mono">
              OpenAPI
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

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
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917]">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF9F6]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          {/* Modern Filipino Brand Mark */}
          <NavLink to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14532D] text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="leading-none">
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-stone-900">
                LigtasBili
              </span>
              <span className="ml-1 font-mono text-[10px] font-semibold text-[#14532D]">PH</span>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-[13px] transition-colors ${
                    isActive
                      ? 'bg-stone-900 text-white font-medium'
                      : 'text-stone-600 hover:text-stone-950 hover:bg-stone-200/60 font-medium'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls: Live FIL | EN Switcher */}
          <div className="flex items-center gap-2">
            <div
              className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-[11px] font-semibold"
              role="group"
              aria-label="Language toggle"
            >
              <button
                type="button"
                onClick={() => setLang('fil')}
                className={`rounded-md px-2 py-1 transition-colors ${
                  lang === 'fil' ? 'bg-stone-900 text-white' : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                FIL
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-md px-2 py-1 transition-colors ${
                  lang === 'en' ? 'bg-stone-900 text-white' : 'text-stone-500 hover:text-stone-900'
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
                    isActive ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-100'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200/80 py-6 text-xs text-stone-400">
        <div className="mx-auto max-w-5xl px-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            LigtasBili PH ·{' '}
            {t(
              'Walang public name shaming · Privacy-safe HMAC-SHA256 (RA 10173)',
              'Zero public shaming · Privacy-safe HMAC-SHA256 (RA 10173)'
            )}
          </p>
          <div className="flex items-center gap-4">
            <span>CICC Cybercrime Hotline: <strong className="text-stone-600 font-mono">1326</strong></span>
            <a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-stone-900 font-mono">
              OpenAPI
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

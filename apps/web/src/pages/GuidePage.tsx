import React, { useState } from 'react';
import { Check, PhoneCall } from 'lucide-react';
import { useLang } from '../context/LangContext';

const CHECKLIST = [
  {
    id: 'check-hash',
    fil: 'Na-check na sa LigtasBili PH ang GCash, Maya, bank number, o shop link.',
    en: 'Checked the mobile/e-wallet, bank account, or shop link on LigtasBili PH.',
  },
  {
    id: 'video-proof',
    fil: 'Humingi ng live video o photo ng item na may sulat ng petsa at pangalan mo sa papel.',
    en: 'Requested a live video/photo of the item with today’s date and your name written on paper.',
  },
  {
    id: 'balance-not-ss',
    fil: '(Para sa Sellers) Tiningnan mismo ang pumasok na balance sa app — hindi lang umasa sa screenshot.',
    en: '(For Sellers) Verified actual cleared balance inside the banking/e-wallet app — not just a screenshot.',
  },
  {
    id: 'rider-match',
    fil: 'Tugma ang plate number at pangalan ng rider sa booking app bago iabot ang item o bayad.',
    en: 'Verified courier rider plate number and name inside the official booking app before handoff.',
  },
  {
    id: 'too-good',
    fil: 'Hindi "too good to be true" ang presyo at hindi ka minamadali ("rush sale, send now").',
    en: 'Price is realistic and seller is not pressuring you with urgency ("rush, send payment now").',
  },
];

const MODUS_CARDS = [
  {
    titleFil: 'Online Selling Non-Delivery (#1 Modus)',
    titleEn: 'Online Selling Non-Delivery (#1 Modus)',
    descFil:
      'Gumagamit ng nakaw na product photos at mababang presyo sa FB Marketplace. Pagka-send ng GCash, biglang blocked ka na.',
    descEn:
      'Uses stolen product photos and steep discounts on social marketplaces. Blocks buyer immediately after e-wallet transfer.',
  },
  {
    titleFil: 'Fake GCash / Maya Receipt',
    titleEn: 'Edited Payment Receipt Screenshot',
    descFil:
      'Nagpapadala ng edited screenshot na mukhang "Successfully Sent" at nagmamadaling ipa-Lalamove ang item bago mo mapansing walang pumasok.',
    descEn:
      'Sends doctored transfer screenshots and pressures sellers to release goods to a waiting courier before funds settle.',
  },
  {
    titleFil: 'Delivery Rider Switch (Middleman Scam)',
    titleEn: 'Delivery Rider / Middleman Fakebooking',
    descFil:
      'Nagpapanggap ang scammer na buyer sa totoong seller at seller sa totoong buyer, sabay magbo-book ng iisang courier para makuha ang pera at item.',
    descEn:
      'Scammer sits between a real buyer and real seller, booking a third-party rider so payment goes to the scammer while the item gets intercepted.',
  },
  {
    titleFil: 'Task / Like-Video Investment Scam',
    titleEn: 'Task / Micro-Deposit Investment Scam',
    descFil:
      'Magbabayad muna ng ₱100–₱300 sa simpleng pag-like ng video para makuha ang tiwala mo, tapos hihingi ng malaking "recharge deposit" na hindi na maibabalik.',
    descEn:
      'Pays small initial rewards for simple tasks to build trust, then traps victims into escalating "VIP recharge" deposits.',
  },
];

export function GuidePage() {
  const { t } = useLang();
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const toggle = (id: string) => setChecked((p) => ({ ...p, [id]: !p[id] }));
  const doneCount = Object.values(checked).filter(Boolean).length;
  const pct = Math.round((doneCount / CHECKLIST.length) * 100);

  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">
          {t('Gabay Iwas-Scam (Pinoy Online Safety)', 'Philippine Online Transaction Safety Guide')}
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          {t(
            'Gamitin ang mabilis na checklist bago mag-transfer ng pera o magpa-pickup ng item.',
            'Use this interactive checklist before transferring funds or releasing parcels.'
          )}
        </p>
      </div>

      {/* Interactive Checklist */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              {t('Pre-Payment Safety Checklist', 'Pre-Payment Safety Checklist')}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {doneCount}/{CHECKLIST.length} {t('nasuri na', 'verified')}
            </p>
          </div>
          <span
            className={`font-mono text-xs font-bold px-3 py-1 rounded-full ${
              pct === 100
                ? 'bg-[#0F3D2E] text-amber-300'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {pct}% {pct === 100 ? t('Handa', 'Ready') : ''}
          </span>
        </div>

        <div className="divide-y divide-stone-100">
          {CHECKLIST.map((item) => {
            const isOn = Boolean(checked[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggle(item.id)}
                className="w-full py-3.5 flex items-start gap-3 text-left group"
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-md border transition-colors shrink-0 ${
                    isOn
                      ? 'bg-[#14532D] border-[#14532D] text-white'
                      : 'border-stone-300 bg-white group-hover:border-stone-500'
                  }`}
                >
                  {isOn && <Check className="h-3.5 w-3.5" />}
                </span>
                <span
                  className={`text-xs leading-relaxed ${
                    isOn ? 'text-stone-400 line-through' : 'text-stone-800 font-medium'
                  }`}
                >
                  {t(item.fil, item.en)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Common PH Modus */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-stone-900">
          {t('Mga Pinakakaraniwang Modus sa Pilipinas (PNP-ACG)', 'Prevalent Philippine Scam Patterns (PNP-ACG)')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MODUS_CARDS.map((m, idx) => (
            <div
              key={m.titleEn}
              className="rounded-2xl border border-stone-200 bg-white p-5 space-y-2 shadow-2xs hover:border-[#0F3D2E]/40 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-md ${
                    idx % 2 === 0
                      ? 'bg-emerald-50 text-[#0F3D2E]'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  0{idx + 1}
                </span>
                <h3 className="text-sm font-semibold text-stone-900">{t(m.titleFil, m.titleEn)}</h3>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">{t(m.descFil, m.descEn)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Official PH Hotlines */}
      <section className="rounded-2xl border border-emerald-900/15 bg-gradient-to-br from-emerald-50/60 via-white to-amber-50/40 p-6 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 text-stone-900">
          <PhoneCall className="h-4 w-4 text-[#14532D]" />
          <h2 className="text-sm font-semibold">
            {t('Opisyal na Sumbungan sa Pilipinas', 'Official Philippine Cybercrime Channels')}
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-stone-600">
          <div className="rounded-xl bg-[#FAF9F6] p-3.5 border border-stone-100">
            <p className="font-semibold text-stone-900">CICC Cybercrime Hotline (24/7)</p>
            <p className="font-mono text-stone-700 mt-0.5">Dial 1326 · report@cicc.gov.ph</p>
          </div>
          <div className="rounded-xl bg-[#FAF9F6] p-3.5 border border-stone-100">
            <p className="font-semibold text-stone-900">PNP Anti-Cybercrime Group (PNP-ACG)</p>
            <p className="font-mono text-stone-700 mt-0.5">acg.pnp.gov.ph</p>
          </div>
          <div className="rounded-xl bg-[#FAF9F6] p-3.5 border border-stone-100">
            <p className="font-semibold text-stone-900">BSP Consumer Protection (RA 12010 AFASA)</p>
            <p className="font-mono text-stone-700 mt-0.5">consumeraffairs@bsp.gov.ph</p>
          </div>
          <div className="rounded-xl bg-[#FAF9F6] p-3.5 border border-stone-100">
            <p className="font-semibold text-stone-900">DTI Fair Trade Consumer Care</p>
            <p className="font-mono text-stone-700 mt-0.5">1-DTI (384) · consumercare@dti.gov.ph</p>
          </div>
        </div>
      </section>
    </div>
  );
}

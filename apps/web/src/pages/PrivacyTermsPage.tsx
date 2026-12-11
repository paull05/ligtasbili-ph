import React from 'react';
import { FileCheck2, Lock, Scale, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';

export function PrivacyTermsPage() {
  const { t } = useLang();

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-1 text-[11px] font-semibold text-[#0F3D2E]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
          <span>{t('RA 10173 · RA 10175 · RA 12010 Safeguards', 'RA 10173 · RA 10175 · RA 12010 Safeguards')}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-stone-900">
          {t('Privacy Policy, Terms of Use & Legal Safeguards', 'Privacy Policy, Terms of Use & Legal Safeguards')}
        </h1>
        <p className="text-sm text-stone-500 leading-relaxed">
          {t(
            'Dinisenyo ang LigtasBili PH na unahin ang privacy ng publiko at patas na proseso — walang public name shaming, walang raw phone number leaks, at may malinaw na moderation at karapatang mag-apela.',
            'LigtasBili PH is designed with privacy-by-architecture and due process — zero public name shaming, zero plaintext identifier publishing, mandatory moderation, and a right-to-reply dispute process.'
          )}
        </p>
      </div>

      {/* Section 1: Data Privacy Act (RA 10173) */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#0F3D2E]">
          <Lock className="h-4.5 w-4.5" />
          <h2 className="text-base font-semibold text-stone-900">
            1. {t('Data Privacy Compliance (RA 10173 — Data Privacy Act of 2012)', 'Data Privacy Compliance (RA 10173 — Data Privacy Act of 2012)')}
          </h2>
        </div>
        <ul className="space-y-2 text-xs text-stone-600 leading-relaxed list-disc pl-5">
          <li>
            <strong>{t('One-Way Peppered HMAC-SHA256 Hashing:', 'One-Way Peppered HMAC-SHA256 Hashing:')}</strong>{' '}
            {t(
              'Ang mobile number, e-wallet, bank account, o shop URL na sinusuri o nire-report ay agad kino-canonicalize at hina-hash gamit ang server-side peppered HMAC-SHA256. Hindi ito naka-publish nang buo sa publiko — masked preview lang (hal. 0917••••999) ang ipinapakita.',
              'Mobile numbers, e-wallets, bank accounts, and shop links are canonicalized and immediately hashed using server-side peppered HMAC-SHA256. Plaintext identifiers are never publicly listed; only masked previews (e.g., 0917••••999) are displayed.'
            )}
          </li>
          <li>
            <strong>{t('Data Minimization:', 'Data Minimization:')}</strong>{' '}
            {t(
              'Bawal maglagay ng buong personal na pangalan, tirahan, government ID, o larawan ng mukha ng sinuman sa public incident narrative. Kinokolekta lamang ang detalye ng transaksyon (halaga, modus, platform, at SHA-256 ng resibo).',
              'Submitting full legal names, home addresses, government IDs, or personal photos in public narratives is strictly prohibited. Only transaction metadata (amount, modus, platform, and evidence SHA-256 hashes) is processed.'
            )}
          </li>
          <li>
            <strong>{t('Private Dossier Access Key:', 'Private Dossier Access Key:')}</strong>{' '}
            {t(
              'Ang nabuong PNP-ACG / CICC Evidence Dossier PDF ay pribado at mada-download lamang ng mismong nag-report gamit ang kanyang secret access key, o ng authorized moderator habang nire-review ang kaso.',
              'Generated PNP-ACG / CICC Evidence Dossier PDFs are private and accessible only via the reporter’s unique access key or by an authenticated Trust & Safety moderator during verification.'
            )}
          </li>
        </ul>
      </section>

      {/* Section 2: Anti-Cyber-Libel & Moderation */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#B45309]">
          <ShieldAlert className="h-4.5 w-4.5" />
          <h2 className="text-base font-semibold text-stone-900">
            2. {t('Anti-Abuse, Moderation & Anti-Cyber-Libel Policy (RA 10175)', 'Anti-Abuse, Moderation & Anti-Cyber-Libel Policy (RA 10175)')}
          </h2>
        </div>
        <ul className="space-y-2 text-xs text-stone-600 leading-relaxed list-disc pl-5">
          <li>
            <strong>{t('Hindi Agad Nafa-flag:', 'No Instant Public Flagging:')}</strong>{' '}
            {t(
              'Lahat ng bagong report ay pumapasok muna sa PENDING status at HINDI makakaapekto sa public risk score hangga’t hindi nasusuri at na-verify ng human moderator.',
              'Every newly submitted report enters PENDING status and has zero impact on public risk scores until independently verified by a human moderator.'
            )}
          </li>
          <li>
            <strong>{t('Corroboration Deduplication:', 'Corroboration Deduplication:')}</strong>{' '}
            {t(
              'Isang beses lang binibilang ang bawat natatanging reporter fingerprint upang maiwasan ang coordinated spam o paninira ng kakumpitensya.',
              'Distinct reporter fingerprints are deduplicated so a single party cannot artificially inflate an account’s risk score through repeat submissions.'
            )}
          </li>
          <li>
            <strong>{t('Pananagutan ng Nag-report:', 'Reporter Truthfulness Attestation:')}</strong>{' '}
            {t(
              'Sa pagsusumite ng report, pinatutunayan mong totoo at sarili mong karanasan ang impormasyon, walang malisya, at sumasang-ayon kang i-log ang timestamp ng iyong pahintulot sa audit trail.',
              'By submitting a report, you attest under good faith that your statement is truthful, based on direct personal transaction knowledge, free of malice, and consent to logging your attestation timestamp.'
            )}
          </li>
        </ul>
      </section>

      {/* Section 3: Right to Reply / Rectify */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#0F3D2E]">
          <Scale className="h-4.5 w-4.5" />
          <h2 className="text-base font-semibold text-stone-900">
            3. {t('Right to Reply, Rectify & Erasure (Dispute Appeal)', 'Right to Reply, Rectify & Erasure (Dispute Appeal)')}
          </h2>
        </div>
        <p className="text-xs text-stone-600 leading-relaxed">
          {t(
            'Alinsunod sa karapatan ng data subject sa ilalim ng RA 10173, sinumang may-ari ng account na naniniwalang mali ang ulat o na-refund/naayos na ang transaksyon ay maaaring maghain ng opisyal na apela. Agad na lalabas ang transparent na "Under Appeal" notice habang sinusuri ng moderator, at kapag napatunayang naayos o mali ang report, agad na ili-clear ang record sa public risk checker.',
            'Consistent with data subject rights under RA 10173, any account claimant who believes a record is inaccurate or has refunded/settled the transaction may file a formal Dispute Appeal. A transparent "Under Appeal" notice appears immediately during review, and upheld appeals clear the associated risk record.'
          )}
        </p>
        <div>
          <Link to="/appeal" className="text-xs font-semibold text-[#0F3D2E] hover:underline">
            {t('Pumunta sa Dispute Appeal Portal →', 'Go to Dispute Appeal Portal →')}
          </Link>
        </div>
      </section>

      {/* Section 4: Non-Judicial Disclaimer */}
      <section className="rounded-2xl border border-amber-200/90 bg-amber-50/60 p-6 space-y-2.5">
        <div className="flex items-center gap-2 text-[#B45309]">
          <FileCheck2 className="h-4.5 w-4.5" />
          <h2 className="text-base font-semibold text-stone-900">
            4. {t('Non-Judicial & Informational Disclaimer', 'Non-Judicial & Informational Disclaimer')}
          </h2>
        </div>
        <p className="text-xs text-stone-700 leading-relaxed">
          {t(
            'Ang LigtasBili PH ay isang community fraud-pattern risk indicator at evidence-packaging tool lamang. Hindi ito ahensya ng gobyerno, hindi korte, at hindi nagdedeklara ng criminal guilt ng sinuman. Ang resulta na "No Verified Reports" ay hindi 100% garantiya na ligtas ang seller. Para sa opisyal na reklamo at pag-freeze ng account (RA 12010 AFASA), makipag-ugnayan nang direkta sa CICC (Hotline 1326), PNP-ACG, BSP, o DTI.',
            'LigtasBili PH is an informational fraud-pattern risk indicator and evidence-packaging tool. It is not a government agency or court of law and does not establish legal guilt. A "No Verified Reports" result is not a 100% guarantee of safety. For formal criminal complaints or account-freeze assistance under RA 12010 (AFASA), file directly with CICC (Hotline 1326), PNP-ACG, BSP, or DTI.'
          )}
        </p>
      </section>
    </div>
  );
}

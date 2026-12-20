import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { OverlayView } from '../types/navigation';

interface EditorialOverlayProps {
  activeView: OverlayView;
  onChangeView: (view: OverlayView) => void;
  onClose: () => void;
}

type NeedCategory =
  | 'Healthcare & Wellness'
  | 'Education & Scholarships'
  | 'Livelihood & Farming'
  | 'Housing & Nutrition'
  | 'Civic Rights & Legal Aid';

const SERVICE_PATHWAYS: Array<{
  category: NeedCategory;
  summary: string;
  guidance: string;
  checklist: string[];
}> = [
  {
    category: 'Healthcare & Wellness',
    summary: 'Maternal care, public hospital coverage, and essential medicine support.',
    guidance:
      'Public health protection schemes cover secondary and tertiary hospitalization, maternal nutrition, and diagnostic care at empanelled clinics.',
    checklist: [
      'Identity proof & household ration or family ID',
      'Local primary health centre (PHC) or district clinic referral',
      'Verify eligibility at your nearest public facilitation desk or national health portal',
    ],
  },
  {
    category: 'Education & Scholarships',
    summary: 'School retention grants, higher-education fellowships, and skill stipends.',
    guidance:
      'State and national scholarship portals consolidate merit, means-tested, and first-generation learner fellowships into annual application windows.',
    checklist: [
      'Enrollment confirmation from school, college, or vocational institute',
      'Income & residence certificate issued by local revenue office',
      'Active bank account seeded with student identity for direct disbursement',
    ],
  },
  {
    category: 'Livelihood & Farming',
    summary: 'Crop insurance, micro-credit access, wage guarantees, and artisan toolkits.',
    guidance:
      'Rural and urban livelihood missions offer interest-subsidized working capital, seasonal crop protection, and certified skill apprenticeships.',
    checklist: [
      'Land record, artisan registration, or self-help group membership',
      'Bank passbook and mobile number linked for direct benefit transfer',
      'Register through local panchayat, municipal centre, or CSC facilitation point',
    ],
  },
  {
    category: 'Housing & Nutrition',
    summary: 'Subsidized grain entitlements, shelter assistance, and clean energy access.',
    guidance:
      'Food security and rural/urban housing initiatives prioritize vulnerable households with portable ration access and phased housing grants.',
    checklist: [
      'Updated household member registry on state food/civil supplies portal',
      'Proof of current residence or tenancy status',
      'Submit verification at municipal ward office or gram sabha registry',
    ],
  },
  {
    category: 'Civic Rights & Legal Aid',
    summary: 'Free legal counsel, pension enrollments, disability benefits, and identity records.',
    guidance:
      'Legal Services Authorities provide free representation and mediation for eligible citizens alongside streamlined pension and disability certification.',
    checklist: [
      'Any existing supporting medical, employment, or civic notice',
      'Contact District Legal Services Authority (DLSA) or state legal helpline',
      'Request language-matched paralegal volunteer assistance for form filing',
    ],
  },
];

const LANGUAGES = ['English', 'हिन्दी', 'বাংলা', 'தமிழ்', 'मराठी'] as const;

const SECTION_TABS: Array<{ id: Exclude<OverlayView, null>; label: string }> = [
  { id: 'explore', label: 'Explore' },
  { id: 'services', label: 'Services' },
  { id: 'about', label: 'About' },
  { id: 'get-started', label: 'Get Started' },
];

export function EditorialOverlay({
  activeView,
  onChangeView,
  onClose,
}: EditorialOverlayProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<NeedCategory>(
    'Healthcare & Wellness',
  );
  const [selectedLanguage, setSelectedLanguage] = useState<string>('English');
  const [userNeedNote, setUserNeedNote] = useState('');
  const [showPathwayResult, setShowPathwayResult] = useState(false);

  useEffect(() => {
    if (!activeView) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, onClose]);

  const activePathway =
    SERVICE_PATHWAYS.find((p) => p.category === selectedCategory) ??
    SERVICE_PATHWAYS[0];

  const handleSelectService = (category: NeedCategory) => {
    setSelectedCategory(category);
    setShowPathwayResult(true);
    onChangeView('get-started');
  };

  return (
    <AnimatePresence>
      {activeView && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="SAHAYAK AI information"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.01 : 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-[#061812]/92 text-[#F5EFE2] backdrop-blur-xl"
        >
          {/* Top overlay bar */}
          <div className="flex items-center justify-between border-b border-[#E5F2EB]/10 px-6 py-6 sm:px-10 sm:py-7 lg:px-14">
            <div className="flex flex-wrap items-center gap-4 sm:gap-7">
              {SECTION_TABS.map((tab) => {
                const active = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeView(tab.id)}
                    className={`cursor-pointer text-[0.72rem] font-medium uppercase tracking-[0.2em] transition-colors duration-300 ${
                      active
                        ? 'text-[#F5EFE2]'
                        : 'text-[#E5F2EB]/55 hover:text-[#F5EFE2]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E5F2EB]/25 text-[#F5EFE2] transition-colors duration-300 hover:border-[#F5EFE2]/70 hover:bg-[#145C46]/50"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="h-4 w-4"
              >
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {/* Editorial body */}
          <motion.div
            key={activeView}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-12 sm:px-10 sm:py-16"
          >
            {activeView === 'explore' && (
              <div>
                <p className="text-[0.75rem] font-medium uppercase tracking-[0.22em] text-[#E5F2EB]/65">
                  A Helping Hand for Everyone
                </p>
                <h2 className="font-display mt-4 text-5xl leading-[0.96] font-normal text-[#F5EFE2] sm:text-7xl">
                  Essential clarity, without complexity.
                </h2>
                <p className="mt-7 max-w-2xl text-base leading-[1.8] font-light text-[#E5F2EB]/80 sm:text-lg">
                  Making essential information and public services accessible to everyone
                  through AI. SAHAYAK bridges language divides, translates dense policy
                  language into human guidance, and helps every citizen reach the support
                  meant for them.
                </p>

                <div className="mt-10 flex flex-wrap items-center gap-5">
                  <button
                    type="button"
                    onClick={() => onChangeView('get-started')}
                    className="cursor-pointer rounded-full border border-[#E5F2EB]/40 bg-[#145C46] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#F5EFE2] transition-all duration-300 hover:border-[#F5EFE2] hover:bg-[#197257]"
                  >
                    Find Your Support Pathway
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeView('services')}
                    className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em] text-[#E5F2EB]/75 underline-offset-4 transition-colors hover:text-[#F5EFE2] hover:underline"
                  >
                    View Public Services
                  </button>
                </div>
              </div>
            )}

            {activeView === 'services' && (
              <div>
                <p className="text-[0.75rem] font-medium uppercase tracking-[0.22em] text-[#E5F2EB]/65">
                  Public Assistance Pathways
                </p>
                <h2 className="font-display mt-3 text-4xl leading-[0.98] font-normal text-[#F5EFE2] sm:text-6xl">
                  Support built around real life.
                </h2>

                <div className="mt-8 divide-y divide-[#E5F2EB]/12 border-y border-[#E5F2EB]/12">
                  {SERVICE_PATHWAYS.map((item) => (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() => handleSelectService(item.category)}
                      className="group flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left transition-colors hover:text-[#F5EFE2]"
                    >
                      <div>
                        <div className="text-base font-medium tracking-wide text-[#F5EFE2] sm:text-lg">
                          {item.category}
                        </div>
                        <div className="mt-1 text-sm font-light text-[#E5F2EB]/68">
                          {item.summary}
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-sm text-[#E5F2EB]/55 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[#F5EFE2]"
                      >
                        &rarr;
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeView === 'about' && (
              <div>
                <p className="text-[0.75rem] font-medium uppercase tracking-[0.22em] text-[#E5F2EB]/65">
                  Our Mission
                </p>
                <h2 className="font-display mt-4 text-5xl leading-[0.96] font-normal text-[#F5EFE2] sm:text-7xl">
                  Dignity first. Always human.
                </h2>
                <div className="mt-7 space-y-5 text-base leading-[1.8] font-light text-[#E5F2EB]/80 sm:text-lg">
                  <p>
                    Millions of people miss vital healthcare, scholarships, and public
                    entitlements—not because support doesn&apos;t exist, but because
                    information is buried behind unfamiliar languages, fragmented portals,
                    and complex paperwork.
                  </p>
                  <p>
                    SAHAYAK AI exists to listen calmly, speak in the language you are most
                    comfortable with, and guide you step by step toward verified public
                    resources—with zero barriers.
                  </p>
                </div>
                <div className="mt-9">
                  <button
                    type="button"
                    onClick={() => onChangeView('get-started')}
                    className="cursor-pointer rounded-full border border-[#E5F2EB]/35 bg-[#145C46]/70 px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#F5EFE2] transition-colors hover:bg-[#145C46]"
                  >
                    Begin With SAHAYAK
                  </button>
                </div>
              </div>
            )}

            {activeView === 'get-started' && (
              <div>
                <p className="text-[0.75rem] font-medium uppercase tracking-[0.22em] text-[#E5F2EB]/65">
                  Guided Pathway
                </p>
                <h2 className="font-display mt-3 text-4xl leading-[0.98] font-normal text-[#F5EFE2] sm:text-6xl">
                  What support are you looking for?
                </h2>

                {!showPathwayResult ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setShowPathwayResult(true);
                    }}
                    className="mt-8 space-y-6"
                  >
                    <div>
                      <span className="block text-[0.72rem] font-medium uppercase tracking-[0.18em] text-[#E5F2EB]/65">
                        Area of Support
                      </span>
                      <div className="mt-3 flex flex-wrap gap-2.5">
                        {SERVICE_PATHWAYS.map((item) => {
                          const selected = selectedCategory === item.category;
                          return (
                            <button
                              key={item.category}
                              type="button"
                              onClick={() => setSelectedCategory(item.category)}
                              className={`cursor-pointer rounded-full border px-4 py-2 text-xs tracking-wide transition-all duration-200 ${
                                selected
                                  ? 'border-[#F5EFE2] bg-[#145C46] text-[#F5EFE2]'
                                  : 'border-[#E5F2EB]/20 bg-transparent text-[#E5F2EB]/75 hover:border-[#E5F2EB]/45 hover:text-[#F5EFE2]'
                              }`}
                            >
                              {item.category}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[0.72rem] font-medium uppercase tracking-[0.18em] text-[#E5F2EB]/65">
                        Preferred Language
                      </span>
                      <div className="mt-3 flex flex-wrap gap-2.5">
                        {LANGUAGES.map((lang) => {
                          const selected = selectedLanguage === lang;
                          return (
                            <button
                              key={lang}
                              type="button"
                              onClick={() => setSelectedLanguage(lang)}
                              className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs transition-all duration-200 ${
                                selected
                                  ? 'border-[#F5EFE2] bg-[#E5F2EB]/15 text-[#F5EFE2]'
                                  : 'border-[#E5F2EB]/18 text-[#E5F2EB]/70 hover:border-[#E5F2EB]/40'
                              }`}
                            >
                              {lang}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="sahayak-need-input"
                        className="block text-[0.72rem] font-medium uppercase tracking-[0.18em] text-[#E5F2EB]/65"
                      >
                        Describe your need briefly (optional)
                      </label>
                      <input
                        id="sahayak-need-input"
                        type="text"
                        value={userNeedNote}
                        onChange={(e) => setUserNeedNote(e.target.value)}
                        placeholder="e.g. College scholarship documents or hospital coverage"
                        className="mt-2.5 w-full border-b border-[#E5F2EB]/25 bg-transparent py-3 text-sm text-[#F5EFE2] placeholder-[#E5F2EB]/35 transition-colors focus:border-[#F5EFE2] focus:outline-none"
                      />
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        className="cursor-pointer rounded-full border border-[#E5F2EB]/45 bg-[#145C46] px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#F5EFE2] transition-all duration-300 hover:border-[#F5EFE2] hover:bg-[#197257]"
                      >
                        View Guidance
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-8 border-t border-[#E5F2EB]/15 pt-7">
                    <div className="flex flex-wrap items-center gap-3 text-[0.72rem] uppercase tracking-[0.18em] text-[#E5F2EB]/65">
                      <span>{activePathway.category}</span>
                      <span>&bull;</span>
                      <span>{selectedLanguage}</span>
                    </div>

                    {userNeedNote.trim() && (
                      <p className="mt-3 text-sm italic text-[#E5F2EB]/70">
                        &ldquo;{userNeedNote.trim()}&rdquo;
                      </p>
                    )}

                    <p className="mt-4 text-base leading-[1.75] font-light text-[#F5EFE2]/90">
                      {activePathway.guidance}
                    </p>

                    <div className="mt-6">
                      <p className="text-[0.72rem] font-medium uppercase tracking-[0.18em] text-[#E5F2EB]/65">
                        Recommended Next Steps
                      </p>
                      <ul className="mt-3 space-y-2.5 text-sm font-light text-[#E5F2EB]/85">
                        {activePathway.checklist.map((step, i) => (
                          <li key={i} className="flex items-start gap-3">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5F2EB]/75" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-8 flex flex-wrap items-center gap-5">
                      <button
                        type="button"
                        onClick={() => setShowPathwayResult(false)}
                        className="cursor-pointer rounded-full border border-[#E5F2EB]/35 bg-[#145C46]/60 px-5 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[#F5EFE2] transition-colors hover:bg-[#145C46]"
                      >
                        Adjust Selection
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em] text-[#E5F2EB]/70 transition-colors hover:text-[#F5EFE2]"
                      >
                        Return Home
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

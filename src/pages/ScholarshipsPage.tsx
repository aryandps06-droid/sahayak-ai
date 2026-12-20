import { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useAppContext } from '../contexts/AppContext';
import { api } from '../services/api';
import type { Scholarship, ScholarshipEligibilityResponse } from '../types/app';

export function ScholarshipsPage() {
  const { t, isSaved, toggleSave } = useAppContext();
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [level, setLevel] = useState('all');
  const [stateFilter, setStateFilter] = useState('Odisha');
  const [category, setCategory] = useState('all');
  const [maxIncome, setMaxIncome] = useState('');
  const [scholarshipType, setScholarshipType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Preliminary questionnaire
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizLevel, setQuizLevel] = useState('undergraduate');
  const [quizState, setQuizState] = useState('Odisha');
  const [quizCategory, setQuizCategory] = useState('all');
  const [quizIncome, setQuizIncome] = useState('250000');
  const [quizResult, setQuizResult] = useState<ScholarshipEligibilityResponse | null>(
    null,
  );

  const fetchScholarships = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listScholarships({
        q: q.trim() || undefined,
        education_level: level,
        state: stateFilter,
        category,
        max_income: maxIncome ? Number(maxIncome) : undefined,
        scholarship_type: scholarshipType,
        application_status: statusFilter,
      });
      setScholarships(list);
      if (q.trim()) {
        void api.recordHistory(q.trim(), 'scholarships').catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [
    category,
    level,
    maxIncome,
    q,
    scholarshipType,
    stateFilter,
    statusFilter,
    t.common.errorGeneric,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchScholarships();
    }, 220);
    return () => window.clearTimeout(timer);
  }, [fetchScholarships]);

  const handleQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.checkScholarshipEligibility({
        education_level: quizLevel,
        state: quizState,
        category: quizCategory,
        family_income: quizIncome ? Number(quizIncome) : null,
      });
      setQuizResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            className="text-3xl font-semibold text-[#F4EFE6] sm:text-4xl"
          >
            {t.scholarships.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#C9C3B8]">{t.scholarships.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setQuizOpen((v) => !v);
            setQuizResult(null);
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#D9603A] px-4 py-2.5 font-mono text-xs font-medium text-[#0E0B0A] hover:bg-[#FFD0B8]"
        >
          <ClipboardList className="h-4 w-4" />
          {t.scholarships.questionnaireTitle}
        </button>
      </div>

      {/* Preliminary Eligibility Questionnaire */}
      {quizOpen && (
        <div className="rounded-2xl border border-[#D9603A]/35 bg-[#161615] p-5">
          <h2
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            className="text-lg font-semibold text-[#F4EFE6]"
          >
            {t.scholarships.questionnaireTitle}
          </h2>
          <p className="mt-1 text-xs text-[#C9C3B8]">
            {t.scholarships.questionnaireNote}
          </p>

          <form
            onSubmit={handleQuizSubmit}
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div>
              <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                {t.scholarships.educationLevel}
              </label>
              <select
                value={quizLevel}
                onChange={(e) => setQuizLevel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              >
                <option value="btech">B.Tech / Engineering</option>
                <option value="undergraduate">Undergraduate / Diploma</option>
                <option value="postgraduate">Postgraduate</option>
                <option value="school">School (Class 1–12)</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                {t.scholarships.state}
              </label>
              <select
                value={quizState}
                onChange={(e) => setQuizState(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              >
                <option value="Odisha">Odisha</option>
                <option value="All India">Other State (Central NSP)</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                {t.scholarships.category}
              </label>
              <select
                value={quizCategory}
                onChange={(e) => setQuizCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              >
                <option value="all">All Categories</option>
                <option value="SC">SC</option>
                <option value="ST">ST</option>
                <option value="OBC">OBC / SEBC</option>
                <option value="Women">Girl / Women Students</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                {t.scholarships.familyIncome}
              </label>
              <input
                type="number"
                min={0}
                value={quizIncome}
                onChange={(e) => setQuizIncome(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full cursor-pointer rounded-full bg-[#D9603A] px-4 py-2 font-mono text-xs font-medium text-[#0E0B0A] hover:bg-[#FFD0B8]"
              >
                {t.scholarships.findMatches}
              </button>
            </div>
          </form>

          {quizResult && (
            <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
              <p className="text-xs font-medium text-[#F4EFE6]">
                {quizResult.disclaimer}
              </p>
              {quizResult.matches.length === 0 ? (
                <p className="text-xs text-[#C9C3B8]">
                  No direct matches found for those exact inputs. Try broadening category or income.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {quizResult.matches.map((m) => (
                    <div
                      key={m.scholarship.id}
                      className="rounded-xl border border-white/12 bg-[#1C1C1B] p-3.5"
                    >
                      <div className="text-sm font-semibold text-[#F4EFE6]">
                        {m.scholarship.name}
                      </div>
                      <p className="mt-1 text-xs text-[#A8A08A]">{m.match_note}</p>
                      <a
                        href={m.scholarship.official_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-mono text-xs font-medium text-[#FFD0B8] underline"
                      >
                        {t.scholarships.officialPortal}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <div className="rounded-2xl border border-[#262624] bg-[#161615] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A8A08A]" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.scholarships.searchPlaceholder}
            className="w-full rounded-xl border border-white/14 bg-[#111110] py-2.5 pr-4 pl-10 text-sm text-[#F4EFE6] placeholder-[#A8A08A]/65 focus:border-[#D9603A] focus:outline-none"
          />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <select
            aria-label={t.scholarships.educationLevel}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="all">All Education Levels</option>
            <option value="btech">B.Tech / Engineering</option>
            <option value="undergraduate">Undergraduate / College</option>
            <option value="postgraduate">Postgraduate</option>
            <option value="school">School</option>
          </select>

          <select
            aria-label={t.scholarships.state}
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="Odisha">Odisha (+ NSP Central)</option>
            <option value="All India">Central (NSP)</option>
            <option value="all">All</option>
          </select>

          <select
            aria-label={t.scholarships.category}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="all">All Categories</option>
            <option value="SC">SC</option>
            <option value="ST">ST</option>
            <option value="OBC">OBC / SEBC</option>
            <option value="Women">Girl / Women</option>
          </select>

          <input
            type="number"
            min={0}
            value={maxIncome}
            onChange={(e) => setMaxIncome(e.target.value)}
            placeholder="Max Income (Rs.)"
            aria-label={t.scholarships.familyIncome}
            className="min-w-0 rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6] placeholder-[#A8A08A]/60"
          />

          <select
            aria-label="Scholarship type"
            value={scholarshipType}
            onChange={(e) => setScholarshipType(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="all">All Types</option>
            <option value="Merit">Merit-cum-Means</option>
            <option value="School">School Retention</option>
            <option value="STEM">Women / Technical</option>
            <option value="Special">Special Assistance</option>
          </select>

          <select
            aria-label="Application status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="all">Any Cycle Status</option>
            <option value="Annual">Annual NSP Cycle</option>
            <option value="Odisha">Odisha Portal Cycle</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#D9603A]/45 bg-[#D9603A]/15 p-4 text-sm text-[#FFD0B8]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center font-mono text-sm text-[#A8A08A]">
          {t.common.loading}
        </div>
      ) : (
        <div className="space-y-4">
          {scholarships.map((sch) => {
            const saved = isSaved('scholarship', sch.id);
            const expanded = expandedId === sch.id;

            return (
              <article
                key={sch.id}
                className="rounded-2xl border border-[#262624] bg-[#161615] p-5 transition-colors hover:border-white/25"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-white/12 bg-[#1C1C1B] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#FFD0B8]">
                        {sch.state} • {sch.education_level}
                      </span>
                      <span className="font-mono text-[11px] text-[#A8A08A]">
                        {sch.scholarship_type}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium ${
                          sch.verification_status === 'verified'
                            ? 'text-[#A8A08A]'
                            : 'text-amber-300'
                        }`}
                      >
                        {sch.verification_status === 'verified' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )}
                        {sch.verification_status === 'verified'
                          ? t.schemes.verified
                          : sch.verification_status === 'needs_revalidation'
                            ? t.schemes.needsRevalidation
                            : t.schemes.requiresVerification}
                      </span>
                    </div>

                    <h2
                      style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                      className="mt-2.5 text-xl font-semibold text-[#F4EFE6]"
                    >
                      {sch.name}
                    </h2>
                    <p className="mt-1 text-sm text-[#C9C3B8]">{sch.benefits}</p>
                    <p className="mt-1 font-mono text-xs text-[#A8A08A]">
                      <span className="font-medium text-[#F4EFE6]">{t.scholarships.deadline}:</span>{' '}
                      {sch.deadline}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#A8A08A]">
                      {t.schemes.lastVerified}: {sch.last_verified}
                      {sch.source_url && (
                        <>
                          {' • '}
                          <a
                            href={sch.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-[#FFD0B8] underline"
                          >
                            {sch.source_info}
                          </a>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleSave('scholarship', sch.id)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-2 font-mono text-xs font-medium ${
                        saved
                          ? 'border-[#D9603A]/50 bg-[#D9603A]/16 text-[#FFD0B8]'
                          : 'border-white/16 text-[#C9C3B8] hover:border-[#D9603A]'
                      }`}
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`}
                      />
                      {saved ? t.schemes.saved : t.schemes.save}
                    </button>

                    <a
                      href={sch.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#D9603A] px-3.5 py-2 font-mono text-xs font-medium text-[#0E0B0A] hover:bg-[#FFD0B8]"
                    >
                      {t.scholarships.officialPortal}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : sch.id)}
                  className="mt-3 cursor-pointer font-mono text-xs font-medium text-[#FFD0B8] hover:underline"
                >
                  {expanded ? 'Hide details' : 'Show eligibility, documents & steps'}
                </button>

                {expanded && (
                  <div className="mt-4 grid gap-4 border-t border-white/10 pt-4 md:grid-cols-3">
                    <div>
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#A8A08A]">
                        {t.schemes.eligibility}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#C9C3B8]">
                        {sch.eligibility}
                      </p>
                    </div>
                    <div>
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#A8A08A]">
                        {t.schemes.documents}
                      </h3>
                      <ul className="mt-1.5 space-y-1 text-xs text-[#C9C3B8]">
                        {sch.required_documents.map((d, i) => (
                          <li key={i}>• {d}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#A8A08A]">
                        {t.schemes.procedure}
                      </h3>
                      <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-[#C9C3B8]">
                        {sch.application_process.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                      <p className="mt-2 font-mono text-[11px] text-[#A8A08A]">
                        Source: {sch.source_info} ({sch.last_verified})
                      </p>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

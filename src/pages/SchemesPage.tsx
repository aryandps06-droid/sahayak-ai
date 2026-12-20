import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Filter,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useAppContext } from '../contexts/AppContext';
import { api } from '../services/api';
import type { Scheme, SchemeEligibilityMatch } from '../types/app';

export function SchemesPage() {
  const { t, isSaved, toggleSave } = useAppContext();
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [stateFilter, setStateFilter] = useState('Odisha');
  const [levelFilter, setLevelFilter] = useState('all');
  const [occupationFilter, setOccupationFilter] = useState('any');
  const [ageFilter, setAgeFilter] = useState('');
  const [incomeFilter, setIncomeFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [studentOnly, setStudentOnly] = useState(false);

  const [checkerOpen, setCheckerOpen] = useState(false);
  const [checkerAge, setCheckerAge] = useState('28');
  const [checkerOccupation, setCheckerOccupation] = useState('farmer');
  const [checkerIncome, setCheckerIncome] = useState('150000');
  const [checkerGender, setCheckerGender] = useState('female');
  const [checkerStudent, setCheckerStudent] = useState(false);
  const [eligibilityMatches, setEligibilityMatches] = useState<
    SchemeEligibilityMatch[] | null
  >(null);

  const fetchSchemes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listSchemes({
        q: q.trim() || undefined,
        state: stateFilter,
        level: levelFilter,
        occupation: occupationFilter === 'any' ? undefined : occupationFilter,
        age: ageFilter ? Number(ageFilter) : undefined,
        max_income: incomeFilter ? Number(incomeFilter) : undefined,
        gender: genderFilter,
        student_only: studentOnly ? true : undefined,
      });
      setSchemes(list);
      if (q.trim()) {
        void api.recordHistory(q.trim(), 'schemes').catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [
    ageFilter,
    genderFilter,
    incomeFilter,
    levelFilter,
    occupationFilter,
    q,
    stateFilter,
    studentOnly,
    t.common.errorGeneric,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchSchemes();
    }, 220);
    return () => window.clearTimeout(timer);
  }, [fetchSchemes]);

  const handleRunEligibility = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.checkSchemeEligibility({
        state: stateFilter === 'all' ? 'Odisha' : stateFilter,
        age: Number(checkerAge) || 25,
        occupation: checkerOccupation,
        annual_income: checkerIncome ? Number(checkerIncome) : null,
        is_student: checkerStudent,
        gender: checkerGender,
      });
      setEligibilityMatches(res);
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
            {t.schemes.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#C9C3B8]">{t.schemes.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCheckerOpen((v) => !v);
            setEligibilityMatches(null);
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#D9603A] px-4 py-2.5 font-mono text-xs font-medium text-[#0E0B0A] transition-colors hover:bg-[#FFD0B8]"
        >
          <Filter className="h-4 w-4" />
          {t.schemes.checkEligibility}
        </button>
      </div>

      {/* Eligibility Checker Panel */}
      {checkerOpen && (
        <div className="rounded-2xl border border-[#D9603A]/35 bg-[#161615] p-5">
          <h2
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            className="text-lg font-semibold text-[#F4EFE6]"
          >
            {t.schemes.checkEligibility}
          </h2>
          <form
            onSubmit={handleRunEligibility}
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div>
              <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                {t.schemes.filters.age}
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={checkerAge}
                onChange={(e) => setCheckerAge(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                {t.schemes.filters.occupation}
              </label>
              <select
                value={checkerOccupation}
                onChange={(e) => setCheckerOccupation(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              >
                <option value="any">Any</option>
                <option value="farmer">Farmer</option>
                <option value="worker">Worker</option>
                <option value="homemaker">Homemaker</option>
                <option value="self_employed">Self-employed</option>
                <option value="senior">Senior Citizen</option>
                <option value="student">Student</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                {t.schemes.filters.income}
              </label>
              <input
                type="number"
                min={0}
                value={checkerIncome}
                onChange={(e) => setCheckerIncome(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                {t.schemes.filters.gender}
              </label>
              <select
                value={checkerGender}
                onChange={(e) => setCheckerGender(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              >
                <option value="prefer_not_to_say">Prefer not to say</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>

            <div className="flex flex-col justify-end gap-2">
              <label className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#F4EFE6]">
                <input
                  type="checkbox"
                  checked={checkerStudent}
                  onChange={(e) => setCheckerStudent(e.target.checked)}
                />
                {t.schemes.filters.studentOnly}
              </label>
              <button
                type="submit"
                className="cursor-pointer rounded-full bg-[#D9603A] px-4 py-2 font-mono text-xs font-medium text-[#0E0B0A] hover:bg-[#FFD0B8]"
              >
                {t.schemes.checkEligibility}
              </button>
            </div>
          </form>

          {eligibilityMatches && (
            <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
              <p className="text-xs text-[#C9C3B8]">
                {eligibilityMatches[0]?.disclaimer ??
                  'Preliminary match only. Final eligibility is verified by the relevant department.'}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {eligibilityMatches.map((m) => (
                  <div
                    key={m.scheme.id}
                    className="rounded-xl border border-white/12 bg-[#1C1C1B] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/app/schemes/${m.scheme.id}`}
                        className="text-sm font-semibold text-[#F4EFE6] hover:text-[#FFD0B8] hover:underline"
                      >
                        {m.scheme.name}
                      </Link>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                          m.status === 'likely_eligible'
                            ? 'bg-[#A8A08A]/18 text-[#E5E0D0]'
                            : 'bg-amber-500/15 text-amber-200'
                        }`}
                      >
                        {m.status === 'likely_eligible' ? 'Likely Match' : 'Verify Portal'}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs text-[#C9C3B8]">
                      {m.reasons.map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Search and filters */}
      <div className="rounded-2xl border border-[#262624] bg-[#161615] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A8A08A]" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.schemes.searchPlaceholder}
            className="w-full rounded-xl border border-white/14 bg-[#111110] py-2.5 pr-4 pl-10 text-sm text-[#F4EFE6] placeholder-[#A8A08A]/65 focus:border-[#D9603A] focus:outline-none"
          />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <select
            aria-label={t.schemes.filters.state}
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="Odisha">Odisha (+ Central)</option>
            <option value="All India">Central Only</option>
            <option value="all">All States</option>
          </select>

          <select
            aria-label={t.schemes.filters.level}
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="all">State &amp; Central</option>
            <option value="state">State Schemes</option>
            <option value="central">Central Schemes</option>
          </select>

          <select
            aria-label={t.schemes.filters.occupation}
            value={occupationFilter}
            onChange={(e) => setOccupationFilter(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="any">All Occupations</option>
            <option value="farmer">Farmer</option>
            <option value="worker">Worker</option>
            <option value="homemaker">Homemaker</option>
            <option value="self_employed">Self-employed</option>
            <option value="senior">Senior Citizen</option>
          </select>

          <input
            type="number"
            min={0}
            max={120}
            value={ageFilter}
            onChange={(e) => setAgeFilter(e.target.value)}
            placeholder={t.schemes.filters.age}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6] placeholder-[#A8A08A]/60"
          />

          <input
            type="number"
            min={0}
            value={incomeFilter}
            onChange={(e) => setIncomeFilter(e.target.value)}
            placeholder="Max Income (Rs.)"
            aria-label={t.schemes.filters.income}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6] placeholder-[#A8A08A]/60"
          />

          <select
            aria-label={t.schemes.filters.gender}
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="rounded-xl border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6]"
          >
            <option value="all">Gender: Any</option>
            <option value="female">Female-specific + All</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 font-mono text-xs text-[#C9C3B8]">
            <input
              type="checkbox"
              checked={studentOnly}
              onChange={(e) => setStudentOnly(e.target.checked)}
            />
            {t.schemes.filters.studentOnly}
          </label>

          <button
            type="button"
            onClick={() => {
              setQ('');
              setStateFilter('Odisha');
              setLevelFilter('all');
              setOccupationFilter('any');
              setAgeFilter('');
              setIncomeFilter('');
              setGenderFilter('all');
              setStudentOnly(false);
            }}
            className="cursor-pointer font-mono text-xs font-medium text-[#FFD0B8] hover:underline"
          >
            {t.schemes.filters.reset}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#D9603A]/45 bg-[#D9603A]/15 p-4 text-sm text-[#FFD0B8]">
          {error}
        </div>
      )}

      {/* Scheme cards */}
      {loading ? (
        <div className="py-12 text-center font-mono text-sm text-[#A8A08A]">
          {t.common.loading}
        </div>
      ) : schemes.length === 0 ? (
        <div className="rounded-2xl border border-[#262624] bg-[#161615] p-8 text-center text-sm text-[#C9C3B8]">
          No schemes matched these filters. Try resetting filters or broadening your search.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {schemes.map((scheme) => {
            const saved = isSaved('scheme', scheme.id);
            return (
              <article
                key={scheme.id}
                className="flex flex-col justify-between rounded-2xl border border-[#262624] bg-[#161615] p-5 transition-colors hover:border-white/25"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full border border-white/12 bg-[#1C1C1B] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#A8A08A]">
                      {scheme.state} • {scheme.category}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium ${
                        scheme.verification_status === 'verified'
                          ? 'text-[#A8A08A]'
                          : 'text-amber-300'
                      }`}
                    >
                      {scheme.verification_status === 'verified' ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t.schemes.verified}
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="h-3.5 w-3.5" />
                          {scheme.verification_status === 'needs_revalidation'
                            ? t.schemes.needsRevalidation
                            : t.schemes.requiresVerification}
                        </>
                      )}
                    </span>
                  </div>

                  <h2
                    style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                    className="mt-3 text-xl font-semibold text-[#F4EFE6]"
                  >
                    <Link to={`/app/schemes/${scheme.id}`} className="hover:text-[#FFD0B8] hover:underline">
                      {scheme.name}
                    </Link>
                  </h2>

                  <p className="mt-1.5 text-sm leading-relaxed text-[#C9C3B8]">
                    {scheme.description}
                  </p>

                  <p className="mt-2.5 font-mono text-xs text-[#A8A08A]">
                    {scheme.department} • {t.schemes.lastVerified}: {scheme.last_verified}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/app/schemes/${scheme.id}`}
                      className="rounded-full bg-[#D9603A] px-3.5 py-2 font-mono text-xs font-medium text-[#0E0B0A] hover:bg-[#FFD0B8]"
                    >
                      {t.schemes.viewDetails}
                    </Link>
                    <a
                      href={scheme.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-white/16 px-3 py-2 font-mono text-xs font-medium text-[#F4EFE6] hover:border-[#D9603A] hover:text-[#FFD0B8]"
                    >
                      {t.schemes.officialApply}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => void toggleSave('scheme', scheme.id)}
                    aria-pressed={saved}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-2 font-mono text-xs font-medium transition-colors ${
                      saved
                        ? 'border border-[#D9603A]/45 bg-[#D9603A]/16 text-[#FFD0B8]'
                        : 'text-[#A8A08A] hover:bg-white/6 hover:text-[#F4EFE6]'
                    }`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                    {saved ? t.schemes.saved : t.schemes.save}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

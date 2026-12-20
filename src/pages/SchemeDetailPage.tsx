import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import { useAppContext } from '../contexts/AppContext';
import { api } from '../services/api';
import type { Scheme } from '../types/app';

export function SchemeDetailPage() {
  const { id } = useParams();
  const { t, isSaved, toggleSave } = useAppContext();
  const [scheme, setScheme] = useState<Scheme | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getScheme(Number(id))
      .then(setScheme)
      .catch((err) =>
        setError(err instanceof Error ? err.message : t.common.errorGeneric),
      )
      .finally(() => setLoading(false));
  }, [id, t.common.errorGeneric]);

  if (loading) {
    return <div className="py-12 text-center font-mono text-sm text-[#A8A08A]">{t.common.loading}</div>;
  }

  if (error || !scheme) {
    return (
      <div className="space-y-4">
        <Link
          to="/app/schemes"
          className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#FFD0B8] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.schemes.backToSchemes}
        </Link>
        <div className="rounded-xl border border-[#D9603A]/45 bg-[#D9603A]/15 p-4 text-sm text-[#FFD0B8]">
          {error ?? 'Scheme not found.'}
        </div>
      </div>
    );
  }

  const saved = isSaved('scheme', scheme.id);

  return (
    <div className="space-y-6">
      <Link
        to="/app/schemes"
        className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#FFD0B8] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.schemes.backToSchemes}
      </Link>

      <div className="rounded-2xl border border-[#262624] bg-[#161615] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/12 bg-[#1C1C1B] px-3 py-1 font-mono text-xs font-medium text-[#FFD0B8]">
              {scheme.state} • {scheme.level.toUpperCase()}
            </span>
            <span className="rounded-full border border-white/10 bg-[#111110] px-3 py-1 font-mono text-xs text-[#A8A08A]">
              {scheme.category}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 font-mono text-xs font-medium ${
              scheme.verification_status === 'verified'
                ? 'text-[#A8A08A]'
                : 'text-amber-300'
            }`}
          >
            {scheme.verification_status === 'verified' ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                {t.schemes.verified}
              </>
            ) : (
              <>
                <ShieldAlert className="h-4 w-4" />
                {scheme.verification_status === 'needs_revalidation'
                  ? t.schemes.needsRevalidation
                  : t.schemes.requiresVerification}
              </>
            )}
          </span>
        </div>

        <h1
          style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
          className="mt-4 text-2xl font-semibold text-[#F4EFE6] sm:text-3xl"
        >
          {scheme.name}
        </h1>
        <p className="mt-1 font-mono text-xs text-[#A8A08A]">{scheme.department}</p>
        <p className="mt-4 text-base leading-relaxed text-[#C9C3B8]">
          {scheme.description}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href={scheme.official_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[#D9603A] px-5 py-2.5 font-mono text-xs font-medium text-[#0E0B0A] hover:bg-[#FFD0B8]"
          >
            {t.schemes.officialApply}
            <ExternalLink className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => void toggleSave('scheme', scheme.id)}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2.5 font-mono text-xs font-medium ${
              saved
                ? 'border-[#D9603A]/50 bg-[#D9603A]/16 text-[#FFD0B8]'
                : 'border-white/16 text-[#F4EFE6] hover:border-[#D9603A]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
            {saved ? t.schemes.saved : t.schemes.save}
          </button>
        </div>

        <div className="mt-8 grid gap-6 border-t border-white/10 pt-6 md:grid-cols-2">
          <section>
            <h2
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              className="text-lg font-semibold text-[#F4EFE6]"
            >
              {t.schemes.benefits}
            </h2>
            <ul className="mt-2.5 space-y-2 text-sm text-[#C9C3B8]">
              {scheme.benefits.map((b, i) => (
                <li key={i}>• {b}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              className="text-lg font-semibold text-[#F4EFE6]"
            >
              {t.schemes.eligibility}
            </h2>
            <ul className="mt-2.5 space-y-2 text-sm text-[#C9C3B8]">
              {scheme.eligibility.map((e, i) => (
                <li key={i}>• {e}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              className="text-lg font-semibold text-[#F4EFE6]"
            >
              {t.schemes.documents}
            </h2>
            <ul className="mt-2.5 space-y-2 text-sm text-[#C9C3B8]">
              {scheme.required_documents.map((d, i) => (
                <li key={i}>• {d}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              className="text-lg font-semibold text-[#F4EFE6]"
            >
              {t.schemes.procedure}
            </h2>
            <ol className="mt-2.5 list-decimal space-y-2 pl-5 text-sm text-[#C9C3B8]">
              {scheme.application_procedure.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ol>
          </section>
        </div>

        <div className="mt-6 rounded-xl border border-white/10 bg-[#1C1C1B] p-4 font-mono text-xs text-[#A8A08A]">
          <span className="font-semibold text-[#F4EFE6]">{t.schemes.source}:</span>{' '}
          <a
            href={scheme.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FFD0B8] underline"
          >
            {scheme.source_name}
          </a>{' '}
          • {t.schemes.lastVerified}: {scheme.last_verified}
        </div>
      </div>
    </div>
  );
}

import { ExternalLink, MapPin, Phone, X } from 'lucide-react';
import { useAppContext } from '../../contexts/AppContext';

interface HelpSupportModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpSupportModal({ open, onClose }: HelpSupportModalProps) {
  const { t } = useAppContext();

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.help.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/14 bg-[#161615] p-6 text-[#F4EFE6] shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              className="text-2xl font-semibold text-[#F4EFE6]"
            >
              {t.help.title}
            </h2>
            <p className="mt-1 text-sm text-[#C9C3B8]">{t.help.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded-lg p-2 text-[#A8A08A] transition-colors hover:bg-white/8 hover:text-[#F4EFE6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free OpenStreetMap embed (no API key required) */}
        <div className="mt-5 overflow-hidden rounded-xl border border-white/12 bg-[#1C1C1B]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 font-mono text-xs font-medium text-[#FFD0B8]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D9603A]" />
              {t.help.mapTitle}
            </span>
            <a
              href="https://www.openstreetmap.org/search?query=Common+Service+Centre+Odisha"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 underline-offset-2 hover:underline"
            >
              {t.help.openOsm}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <iframe
            title="OpenStreetMap Odisha Service Locator"
            src="https://www.openstreetmap.org/export/embed.html?bbox=85.75%2C20.21%2C85.92%2C20.34&layer=mapnik&marker=20.27%2C85.84"
            className="h-56 w-full border-0"
            loading="lazy"
          />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/12 bg-[#1C1C1B] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F4EFE6]">
              <Phone className="h-4 w-4 text-[#D9603A]" />
              National &amp; Odisha Citizen Portals
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-[#C9C3B8]">
              <li>
                Odisha Portal:{' '}
                <a
                  href="https://odisha.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#FFD0B8] underline"
                >
                  odisha.gov.in
                </a>
              </li>
              <li>
                Odisha State Scholarship:{' '}
                <a
                  href="https://scholarship.odisha.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#FFD0B8] underline"
                >
                  scholarship.odisha.gov.in
                </a>
              </li>
              <li>
                National Scholarship Portal:{' '}
                <a
                  href="https://scholarships.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#FFD0B8] underline"
                >
                  scholarships.gov.in
                </a>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-white/12 bg-[#1C1C1B] p-4">
            <div className="text-sm font-semibold text-[#F4EFE6]">
              Safe Assistance Checklist
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-[#C9C3B8]">
              <li>Never share OTPs, bank PINs, or passwords with anyone.</li>
              <li>Apply only through official .gov.in / .nic.in portals or authorized CSCs.</li>
              <li>Keep copies of your acknowledgement receipt after submitting any form.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

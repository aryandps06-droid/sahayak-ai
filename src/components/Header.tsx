import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { OverlayView } from '../types/navigation';

interface HeaderProps {
  activeView: OverlayView;
  onOpen: (view: OverlayView) => void;
  onGetStarted: () => void;
}

const NAV_ITEMS: Array<{ label: string; view: Exclude<OverlayView, null | 'get-started'> }> = [
  { label: 'Explore', view: 'explore' },
  { label: 'Services', view: 'services' },
  { label: 'About', view: 'about' },
];

export function Header({ activeView, onOpen, onGetStarted }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleNavClick = (view: OverlayView) => {
    setMobileMenuOpen(false);
    onOpen(view);
  };

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-[calc(44*var(--u))] pt-[calc(24*var(--u))] max-[820px]:px-[18px] max-[820px]:pt-[18px]">
        {/* Left brand wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick(null)}
          aria-label="SAHAYAK AI"
          className="pointer-events-auto cursor-pointer text-[calc(26*var(--u))] font-medium tracking-[-0.02em] text-[#F5EFE2] transition-opacity duration-200 hover:opacity-75 max-[820px]:text-[20px]"
        >
          SAHAYAK AI
        </button>

        {/* Desktop navigation */}
        <nav
          aria-label="Main"
          className="flex items-center gap-[calc(44*var(--u))] text-[calc(14.5*var(--u))] font-medium uppercase tracking-[0.16em] max-[820px]:gap-[12px]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNavClick(item.view)}
                className={`pointer-events-auto cursor-pointer uppercase transition-opacity duration-200 max-[820px]:hidden ${
                  isActive ? 'opacity-100 underline underline-offset-4' : 'hover:opacity-60'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {!mobileMenuOpen && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onGetStarted();
              }}
              className="pointer-events-auto inline-flex h-[calc(46*var(--u))] cursor-pointer items-center rounded-full bg-[#F5EFE2] px-[calc(26*var(--u))] uppercase text-[#0B291F] transition-all duration-250 hover:-translate-y-px hover:bg-[#E5F2EB] max-[820px]:h-[40px] max-[820px]:px-[18px] max-[820px]:text-[12px]"
            >
              Get Started
            </button>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="pointer-events-auto hidden h-10 w-10 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-full border border-[#F5EFE2]/35 bg-[#0A2C21]/50 backdrop-blur-sm max-[820px]:inline-flex"
          >
            <span
              className={`h-px w-4 bg-[#F5EFE2] transition-transform duration-300 ${
                mobileMenuOpen ? 'translate-y-[3.5px] rotate-45' : ''
              }`}
            />
            <span
              className={`h-px w-4 bg-[#F5EFE2] transition-transform duration-300 ${
                mobileMenuOpen ? '-translate-y-[3.5px] -rotate-45' : ''
              }`}
            />
          </button>
        </nav>
      </header>

      {/* Mobile full-screen navigation drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.3 }}
            className="pointer-events-auto fixed inset-0 z-25 hidden flex-col justify-center bg-[#061812]/96 px-8 backdrop-blur-xl max-[820px]:flex"
          >
            <nav aria-label="Mobile navigation">
              <ul className="flex flex-col gap-6">
                {NAV_ITEMS.map((item) => (
                  <li key={item.view}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.view)}
                      className="font-display cursor-pointer text-5xl tracking-wide text-[#F5EFE2] uppercase transition-opacity hover:opacity-70"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
                <li className="pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onGetStarted();
                    }}
                    className="inline-flex h-[44px] cursor-pointer items-center rounded-full bg-[#F5EFE2] px-6 text-xs font-medium uppercase tracking-[0.16em] text-[#0B291F]"
                  >
                    Get Started
                  </button>
                </li>
              </ul>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

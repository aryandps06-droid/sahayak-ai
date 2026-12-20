import type { OverlayView } from '../types/navigation';

interface HeroProps {
  onExplore: (view: OverlayView) => void;
  onHoverChange: (hovering: boolean) => void;
}

export function Hero({ onExplore, onHoverChange }: HeroProps) {
  return (
    <main>
      <section className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-[46%] flex-col items-center text-center max-[820px]:inset-x-[20px]">
        <h1 className="font-display text-[min(calc(138*var(--u)),10.2vw)] leading-[0.92] font-normal tracking-[-0.012em] whitespace-nowrap text-[#F5EFE2] max-[820px]:text-[clamp(56px,17.5vw,92px)] max-[820px]:whitespace-normal">
          Help, without barriers.
        </h1>

        <p className="mt-[calc(48*var(--u))] text-[calc(20*var(--u))] leading-[1.3] font-normal text-[#E5F2EB]/90 max-[820px]:mt-[32px] max-[820px]:text-[17px]">
          Discover opportunities.
          <br />
          Find the support you deserve.
        </p>

        <button
          type="button"
          id="go"
          onClick={() => {
            onHoverChange(false);
            onExplore('explore');
          }}
          onPointerEnter={() => onHoverChange(true)}
          onPointerLeave={() => onHoverChange(false)}
          aria-label="Explore SAHAYAK AI"
          className="pointer-events-auto mt-[calc(34*var(--u))] grid h-[calc(58*var(--u))] w-[calc(58*var(--u))] cursor-pointer place-items-center rounded-full border-[1.5px] border-[#F5EFE2] text-[#F5EFE2] transition-colors duration-300 hover:bg-[#F5EFE2] hover:text-[#0B291F] max-[820px]:mt-[28px] max-[820px]:h-[54px] max-[820px]:w-[54px]"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-[calc(22*var(--u))] w-[calc(22*var(--u))] max-[820px]:h-[22px] max-[820px]:w-[22px]"
          >
            <path d="M4 12h16M14 6l6 6-6 6" />
          </svg>
        </button>
      </section>
    </main>
  );
}

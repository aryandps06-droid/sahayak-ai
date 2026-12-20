import type { OverlayView } from '../types/navigation';

interface BottomBarProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onDiscover: (view: OverlayView) => void;
}

export function BottomBar({
  soundEnabled,
  onToggleSound,
  onDiscover,
}: BottomBarProps) {
  return (
    <div className="pointer-events-none absolute right-[calc(44*var(--u))] bottom-[calc(44*var(--u))] z-20 flex items-center gap-[calc(18*var(--u))] text-[calc(12.5*var(--u))] font-medium uppercase tracking-[0.16em] text-[#F5EFE2] max-[820px]:inset-x-[20px] max-[820px]:bottom-[30px] max-[820px]:justify-center max-[820px]:gap-[14px] max-[820px]:text-[11px]">
      <button
        type="button"
        onClick={() => onDiscover('explore')}
        className="pointer-events-auto cursor-pointer uppercase transition-opacity duration-200 hover:opacity-65"
      >
        Discover SAHAYAK
      </button>

      <i
        aria-hidden="true"
        className="h-[calc(26*var(--u))] w-px bg-[#F5EFE2]/45 max-[820px]:h-[20px]"
      />

      <button
        type="button"
        onClick={onToggleSound}
        aria-pressed={soundEnabled}
        aria-label="Ambient sound"
        className="pointer-events-auto grid h-[calc(28*var(--u))] w-[calc(28*var(--u))] cursor-pointer place-items-center transition-opacity duration-200 hover:opacity-75 max-[820px]:h-[40px] max-[820px]:w-[40px] max-[820px]:p-[6px]"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-full w-full"
        >
          <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5Z" />
          <path
            d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"
            className={`transition-opacity duration-300 ${
              soundEnabled ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <path
            d="m16 10 4 4m0-4-4 4"
            className={`transition-opacity duration-300 ${
              soundEnabled ? 'opacity-0' : 'opacity-100'
            }`}
          />
        </svg>
      </button>
    </div>
  );
}

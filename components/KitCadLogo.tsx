import React from 'react';
import { cn } from '@/lib/utils';

interface KitCadLogoProps {
  /** Height of the geometric CK monogram in pixels */
  size?: number;
  /** Render the vertical stacked wordmark below the signet */
  showStackedWordmark?: boolean;
  className?: string;
}

/**
 * Precision inline SVG of the final CADKit CK geometric monogram.
 * Features rounded modular outer radii on the open C-frame and K spine,
 * separated by two crisp 45-degree diagonal kerf cuts, flowing seamlessly
 * into the horizontal crossbar and angled K arms.
 * Uses `currentColor` so it renders pure white in Dark Mode and deep slate in Light Mode.
 */
export function KitCadLogo({
  size = 24,
  showStackedWordmark = false,
  className,
}: KitCadLogoProps) {
  const width = Math.round(size * (210 / 116));

  return (
    <span
      className={cn(
        'inline-flex flex-col items-center justify-center select-none',
        className
      )}
    >
      <svg
        width={width}
        height={size}
        viewBox="0 0 210 116"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="block shrink-0 text-[var(--kc-text-primary)]"
      >
        {/* Top modular C-arc segment ending in a crisp 45-degree diagonal cut */}
        <path
          d="M10 45 V34 A26 26 0 0 1 36 8 H88 A26 26 0 0 1 103.7 13.3 L83 34 H42 A6 6 0 0 0 36 40 V45 Z"
          fill="currentColor"
        />
        {/* Bottom modular C-arc segment mirroring the top 45-degree diagonal cut */}
        <path
          d="M10 71 H36 V76 A6 6 0 0 0 42 82 H83 L103.7 102.7 A26 26 0 0 1 88 108 H36 A26 26 0 0 1 10 82 Z"
          fill="currentColor"
        />
        {/* Right K-spine with dual 45-degree cuts, horizontal crossbar, smooth inner fillets & K arms */}
        <path
          d="M88 39 L108.7 18.3 A26 26 0 0 1 114 34 V46 H138 Q147 46 151.5 38.5 L168 12.5 Q171.5 8 178 8 H201 L173.5 53 Q170.5 58 173.5 63 L201 108 H178 Q171.5 108 168 103.5 L151.5 77.5 Q147 70 138 70 H114 V82 A26 26 0 0 1 108.7 97.7 L88 77 Z"
          fill="currentColor"
        />
      </svg>
      {showStackedWordmark && (
        <span className="mt-2.5 text-[11px] font-semibold tracking-[0.34em] text-[var(--kc-text-primary)] pl-[0.34em]">
          CADKIT
        </span>
      )}
    </span>
  );
}

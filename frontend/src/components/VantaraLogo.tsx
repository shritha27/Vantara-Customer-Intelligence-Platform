import React from 'react';

interface VantaraLogoProps {
  compact?: boolean;
}

export const VantaraLogo: React.FC<VantaraLogoProps> = ({ compact = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-[#007BA7]/35 via-[#0A0A0A]/80 to-[#FF2D95]/30 shadow-cerulean">
      <svg viewBox="0 0 28 28" className="h-5 w-5" fill="none">
        <path
          d="M5.5 7.5L14 21.5L22.5 7.5"
          stroke="url(#vantaraGrad)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="7.5" r="2.1" fill="#FF2D95" />
        <defs>
          <linearGradient id="vantaraGrad" x1="5" y1="7" x2="23" y2="21" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38BDF8" />
            <stop offset="0.55" stopColor="#007BA7" />
            <stop offset="1" stopColor="#FF2D95" />
          </linearGradient>
        </defs>
      </svg>
    </div>
    {!compact && (
      <div className="flex flex-col leading-none">
        <span className="font-display text-base font-bold tracking-[0.18em] text-white">
          VANTARA
        </span>
        <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.2em] text-sky-300/75">
          Intelligence
        </span>
      </div>
    )}
  </div>
);

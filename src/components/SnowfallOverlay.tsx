import React from 'react';

interface SnowflakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durSec: number;
  delaySec: number;
  opacity: number;
  driftPx: number;
}

const SNOWFLAKES: SnowflakeSpec[] = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  leftPct: Math.round(((i * 37 + 11) % 96) + 2),
  sizePx: 6 + (i % 4) * 2.5,
  durSec: 7 + (i % 5) * 1.8,
  delaySec: -((i * 1.3) % 8),
  opacity: 0.45 + (i % 3) * 0.18,
  driftPx: (i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 6),
}));

export const SnowfallOverlay: React.FC = () => {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
      aria-hidden="true"
    >
      {SNOWFLAKES.map((flake) => (
        <span
          key={flake.id}
          className="animate-snowfall absolute -top-4 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
          style={
            {
              left: `${flake.leftPct}%`,
              width: `${flake.sizePx}px`,
              height: `${flake.sizePx}px`,
              opacity: flake.opacity,
              '--snow-dur': `${flake.durSec}s`,
              '--snow-delay': `${flake.delaySec}s`,
              '--snow-drift': `${flake.driftPx}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

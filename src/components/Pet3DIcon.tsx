import React, { useState } from 'react';

interface Pet3DIconProps {
  fluent3dUrl: string;
  emoji: string;
  className?: string;
}

export const Pet3DIcon: React.FC<Pet3DIconProps> = ({
  fluent3dUrl,
  emoji,
  className = 'w-10 h-10',
}) => {
  const [imgError, setImgError] = useState(false);

  if (fluent3dUrl === 'custom:lightning_dragon') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="التنين البرقي">
        <defs>
          <radialGradient id="ld-bg" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#BAE6FD" />
            <stop offset="55%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#ld-bg)" stroke="#7DD3FC" strokeWidth="3" />
        <path d="M16 20 L26 26 L22 34" fill="none" stroke="#E0F2FE" strokeWidth="3" strokeLinecap="round" />
        <path d="M48 20 L38 26 L42 34" fill="none" stroke="#E0F2FE" strokeWidth="3" strokeLinecap="round" />
        <polygon points="35,11 22,34 31,34 28,53 43,29 33,29" fill="#FACC15" stroke="#FEF9C3" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:fire_dragon') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="التنين الناري">
        <defs>
          <radialGradient id="fd-bg" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FED7AA" />
            <stop offset="55%" stopColor="#EA580C" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#fd-bg)" stroke="#FDBA74" strokeWidth="3" />
        <path
          d="M32 10 C39 20, 48 26, 46 39 C44 48, 38 53, 32 53 C26 53, 18 47, 18 37 C18 29, 23 23, 25 19 C26 23, 28 24, 30 22 C30 17, 31 13, 32 10 Z"
          fill="#FACC15"
          stroke="#FEF08A"
          strokeWidth="2"
        />
        <path
          d="M32 28 C36 33, 38 37, 37 43 C36 47, 34 49, 32 49 C29 49, 26 46, 26 41 C26 36, 29 32, 32 28 Z"
          fill="#DC2626"
        />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:golden_lion') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="الأسد الذهبي">
        <defs>
          <radialGradient id="gl-bg" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#gl-bg)" stroke="#FDE047" strokeWidth="3" />
        <polygon points="16,42 19,20 27,29 32,16 37,29 45,20 48,42" fill="#FEF08A" stroke="#B45309" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="16" y="42" width="32" height="7" rx="3.5" fill="#FDE047" stroke="#B45309" strokeWidth="2" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:storm_dragon') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="تنين الرعد النادر">
        <defs>
          <radialGradient id="sd-bg" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#E9D5FF" />
            <stop offset="55%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#1E1B4B" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#sd-bg)" stroke="#C4B5FD" strokeWidth="3" />
        <path d="M12 36 Q24 18 32 30 Q40 18 52 36 Q40 32 32 48 Q24 32 12 36 Z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" />
        <polygon points="34,13 24,31 31,31 29,47 41,28 33,28" fill="#FDE047" stroke="#FFF" strokeWidth="1.5" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:spider_man') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="سبيدر مان">
        <defs>
          <radialGradient id="sm-bg" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="50%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </radialGradient>
        </defs>
        <ellipse cx="32" cy="32" rx="26" ry="29" fill="url(#sm-bg)" stroke="#1D4ED8" strokeWidth="3.5" />
        {/* Subtle web lines */}
        <g stroke="#111827" strokeWidth="1.2" opacity="0.55" fill="none">
          <line x1="32" y1="3" x2="32" y2="61" />
          <line x1="8" y1="20" x2="56" y2="44" />
          <line x1="56" y1="20" x2="8" y2="44" />
          <ellipse cx="32" cy="32" rx="14" ry="16" />
          <ellipse cx="32" cy="32" rx="21" ry="24" />
        </g>
        {/* Expressive heroic white lenses */}
        <path d="M13 27 Q23 23 29 33 Q22 39 13 33 Z" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M51 27 Q41 23 35 33 Q42 39 51 33 Z" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:iron_man') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="ايرون مان">
        <defs>
          <radialGradient id="im-bg" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#F87171" />
            <stop offset="55%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#450A0A" />
          </radialGradient>
          <radialGradient id="im-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </radialGradient>
        </defs>
        <path
          d="M15 16 Q32 4 49 16 L51 38 Q48 54 32 58 Q16 54 13 38 Z"
          fill="url(#im-bg)"
          stroke="#F59E0B"
          strokeWidth="3"
        />
        {/* Golden faceplate */}
        <path
          d="M20 14 L26 14 L28 20 L36 20 L38 14 L44 14 L46 37 Q42 50 32 53 Q22 50 18 37 Z"
          fill="#FBBF24"
          stroke="#92400E"
          strokeWidth="2"
        />
        {/* Glowing cyan eyes */}
        <polygon points="20,28 30,30 28,33 21,32" fill="url(#im-glow)" stroke="#0F172A" strokeWidth="1.2" />
        <polygon points="44,28 34,30 36,33 43,32" fill="url(#im-glow)" stroke="#0F172A" strokeWidth="1.2" />
        {/* Jaw line & glowing chin light */}
        <path d="M25 44 L39 44" stroke="#92400E" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="32" cy="49" r="2.6" fill="url(#im-glow)" />
      </svg>
    );
  }

  if (imgError || !fluent3dUrl) {
    return (
      <div className={`flex items-center justify-center text-2xl select-none ${className}`}>
        {emoji}
      </div>
    );
  }

  return (
    <img
      src={fluent3dUrl}
      alt="Pet 3D"
      className={`object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)] select-none ${className}`}
      onError={() => setImgError(true)}
    />
  );
};

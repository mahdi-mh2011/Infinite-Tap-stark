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

  if (fluent3dUrl === 'custom:minecraft_steve') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="ستيف ماين كرافت">
        <defs>
          <linearGradient id="mc-steve-frame" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="52" height="52" rx="10" fill="#D89E72" stroke="url(#mc-steve-frame)" strokeWidth="3.5" />
        {/* Hair */}
        <path d="M8 8 H56 V22 H48 V17 H16 V22 H8 Z" fill="#4A2E1B" />
        {/* Eyes (white + iconic blue pupils) */}
        <rect x="14" y="28" width="7" height="6" fill="#FFFFFF" />
        <rect x="21" y="28" width="7" height="6" fill="#3B82F6" />
        <rect x="36" y="28" width="7" height="6" fill="#3B82F6" />
        <rect x="43" y="28" width="7" height="6" fill="#FFFFFF" />
        {/* Nose */}
        <rect x="27" y="34" width="10" height="6" fill="#B57A54" />
        {/* Goatee / Smile */}
        <path d="M20 40 H26 V45 H38 V40 H44 V50 H20 Z" fill="#5C361E" />
        <rect x="26" y="42" width="12" height="4" fill="#9E5E44" />
        {/* Diamond accent */}
        <polygon points="52,10 56,14 52,18 48,14" fill="#67E8F9" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:minecraft_slime') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="سلايم ماين كرافت">
        <rect x="6" y="6" width="52" height="52" rx="10" fill="#86EFAC" stroke="#16A34A" strokeWidth="3.5" />
        {/* Inner translucent slime core */}
        <rect x="13" y="13" width="38" height="38" rx="6" fill="#22C55E" />
        <rect x="17" y="17" width="10" height="6" rx="2" fill="#DCFCE7" opacity="0.7" />
        {/* Blocky eyes */}
        <rect x="17" y="24" width="9" height="9" fill="#14532D" />
        <rect x="38" y="24" width="9" height="9" fill="#14532D" />
        {/* Cute square mouth */}
        <rect x="29" y="38" width="7" height="7" fill="#14532D" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:minecraft_villager') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="الفلجر ماين كرافت">
        <rect x="6" y="6" width="52" height="52" rx="10" fill="#C79067" stroke="#10B981" strokeWidth="3.5" />
        {/* Unibrow */}
        <rect x="14" y="22" width="36" height="5" fill="#4A2E1B" />
        {/* Emerald Villager eyes */}
        <rect x="16" y="27" width="10" height="6" fill="#FFFFFF" />
        <rect x="19" y="27" width="6" height="6" fill="#10B981" />
        <rect x="38" y="27" width="10" height="6" fill="#FFFFFF" />
        <rect x="39" y="27" width="6" height="6" fill="#10B981" />
        {/* Iconic Villager blocky nose */}
        <rect x="26" y="30" width="12" height="19" rx="2" fill="#B57A54" stroke="#8C5837" strokeWidth="1.5" />
        {/* Robe collar */}
        <path d="M8 50 H26 V56 H8 Z M38 50 H56 V56 H38 Z" fill="#6B4423" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:minecraft_creeper') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="كريبر ماين كرافت">
        <rect x="6" y="6" width="52" height="52" rx="10" fill="#4ADE80" stroke="#15803D" strokeWidth="3.5" />
        <rect x="10" y="10" width="12" height="10" fill="#22C55E" opacity="0.6" />
        <rect x="42" y="12" width="12" height="12" fill="#16A34A" opacity="0.5" />
        <rect x="15" y="18" width="11" height="11" fill="#0F172A" />
        <rect x="38" y="18" width="11" height="11" fill="#0F172A" />
        <rect x="26" y="29" width="12" height="10" fill="#0F172A" />
        <rect x="20" y="34" width="24" height="10" fill="#0F172A" />
        <rect x="20" y="42" width="7" height="9" fill="#0F172A" />
        <rect x="37" y="42" width="7" height="9" fill="#0F172A" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:minecraft_zombie') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="زومبي ماين كرافت">
        <rect x="6" y="6" width="52" height="52" rx="10" fill="#65A30D" stroke="#365314" strokeWidth="3.5" />
        <rect x="12" y="12" width="10" height="8" fill="#4D7C0F" />
        <rect x="42" y="10" width="12" height="10" fill="#84CC16" opacity="0.6" />
        <rect x="15" y="24" width="10" height="6" fill="#0F172A" />
        <rect x="39" y="24" width="10" height="6" fill="#0F172A" />
        <rect x="27" y="31" width="10" height="6" fill="#4D7C0F" />
        <rect x="22" y="42" width="20" height="6" fill="#3F6212" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:minecraft_skeleton') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="سكيليتون ماين كرافت">
        <rect x="6" y="6" width="52" height="52" rx="10" fill="#E2E8F0" stroke="#475569" strokeWidth="3.5" />
        <rect x="15" y="22" width="11" height="9" fill="#0F172A" />
        <rect x="38" y="22" width="11" height="9" fill="#0F172A" />
        <rect x="28" y="33" width="8" height="6" fill="#334155" />
        <rect x="16" y="43" width="32" height="7" fill="#1E293B" />
        <rect x="22" y="43" width="4" height="7" fill="#CBD5E1" />
        <rect x="30" y="43" width="4" height="7" fill="#CBD5E1" />
        <rect x="38" y="43" width="4" height="7" fill="#CBD5E1" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:minecraft_enderman') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="إندرمان ماين كرافت">
        <rect x="6" y="6" width="52" height="52" rx="10" fill="#0F172A" stroke="#A855F7" strokeWidth="3.5" />
        <rect x="12" y="26" width="15" height="6" fill="#D946EF" />
        <rect x="17" y="26" width="5" height="6" fill="#FAE8FF" />
        <rect x="37" y="26" width="15" height="6" fill="#D946EF" />
        <rect x="42" y="26" width="5" height="6" fill="#FAE8FF" />
        <circle cx="15" cy="15" r="2" fill="#E879F9" />
        <circle cx="49" cy="48" r="2" fill="#E879F9" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:minecraft_warden') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="الواردن ماين كرافت">
        <path d="M9 19 L4 7 L17 14 Z" fill="#06B6D4" stroke="#0F172A" strokeWidth="2" />
        <path d="M55 19 L60 7 L47 14 Z" fill="#06B6D4" stroke="#0F172A" strokeWidth="2" />
        <rect x="9" y="12" width="46" height="46" rx="10" fill="#0F293A" stroke="#22D3EE" strokeWidth="3" />
        <rect x="15" y="17" width="34" height="12" rx="3" fill="#B8C4B4" />
        <rect x="20" y="34" width="24" height="16" rx="4" fill="#083344" stroke="#22D3EE" strokeWidth="2" />
        <circle cx="32" cy="42" r="5" fill="#38BDF8" />
        <circle cx="32" cy="42" r="2.5" fill="#ECFEFF" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:minecraft_ender_dragon') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="تنين الإندر الأسطوري">
        <path d="M12 18 L18 6 L25 16 Z" fill="#4C1D95" stroke="#C084FC" strokeWidth="2" />
        <path d="M52 18 L46 6 L39 16 Z" fill="#4C1D95" stroke="#C084FC" strokeWidth="2" />
        <rect x="10" y="14" width="44" height="40" rx="9" fill="#18181B" stroke="#E879F9" strokeWidth="3" />
        <rect x="16" y="24" width="12" height="5" fill="#D946EF" />
        <rect x="36" y="24" width="12" height="5" fill="#D946EF" />
        <rect x="20" y="36" width="24" height="14" rx="3" fill="#27272A" stroke="#A855F7" strokeWidth="1.5" />
        <rect x="24" y="39" width="4" height="4" fill="#71717A" />
        <rect x="36" y="39" width="4" height="4" fill="#71717A" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:anime_piccolo') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="بيكولو">
        <circle cx="32" cy="32" r="29" fill="#581C87" stroke="#A855F7" strokeWidth="3" />
        <circle cx="32" cy="34" r="16" fill="#4ADE80" stroke="#166534" strokeWidth="2" />
        <path d="M16 25 Q32 10 48 25 Z" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
        <rect x="21" y="22" width="22" height="5" rx="2" fill="#7E22CE" />
        <circle cx="26" cy="34" r="2.2" fill="#0F172A" />
        <circle cx="38" cy="34" r="2.2" fill="#0F172A" />
        <path d="M27 42 Q32 45 37 42" fill="none" stroke="#14532D" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:anime_frieza') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="فريزا الذهبي">
        <defs>
          <radialGradient id="frieza-bg" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#CA8A04" />
            <stop offset="100%" stopColor="#581C87" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#frieza-bg)" stroke="#FACC15" strokeWidth="3" />
        <ellipse cx="32" cy="33" rx="15" ry="17" fill="#FACC15" stroke="#854D0E" strokeWidth="2" />
        <ellipse cx="32" cy="24" rx="9" ry="6" fill="#7E22CE" stroke="#4C1D95" strokeWidth="1.5" />
        <polygon points="21,34 29,36 27,38" fill="#DC2626" />
        <polygon points="43,34 35,36 37,38" fill="#DC2626" />
        <path d="M27 44 Q32 41 37 44" fill="none" stroke="#7E22CE" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:anime_vegeta') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="فيجيتا">
        <defs>
          <radialGradient id="veg-bg" cx="35%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#7DD3FC" />
            <stop offset="60%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#veg-bg)" stroke="#38BDF8" strokeWidth="3" />
        {/* Flame hair Super Saiyan Blue */}
        <path d="M18 30 L21 12 L28 19 L32 7 L36 19 L43 12 L46 30 Z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" strokeLinejoin="round" />
        <ellipse cx="32" cy="37" rx="12" ry="12" fill="#FDBA74" stroke="#9A3412" strokeWidth="1.5" />
        <polygon points="22,33 30,36 24,37" fill="#0EA5E9" />
        <polygon points="42,33 34,36 40,37" fill="#0EA5E9" />
        {/* Saiyan Armor */}
        <path d="M16 51 L22 45 H42 L48 51 Z" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:anime_zoro') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="رورونوا زورو">
        <defs>
          <radialGradient id="zoro-bg" cx="35%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#86EFAC" />
            <stop offset="60%" stopColor="#15803D" />
            <stop offset="100%" stopColor="#052E16" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#zoro-bg)" stroke="#4ADE80" strokeWidth="3" />
        {/* Three crossed katana blades */}
        <line x1="12" y1="50" x2="52" y2="14" stroke="#E2E8F0" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="12" y1="14" x2="52" y2="50" stroke="#E2E8F0" strokeWidth="3.2" strokeLinecap="round" />
        {/* Green moss hair + bandana */}
        <circle cx="32" cy="33" r="14" fill="#FDBA74" stroke="#78350F" strokeWidth="1.8" />
        <path d="M17 28 Q32 14 47 28 Z" fill="#16A34A" stroke="#14532D" strokeWidth="1.8" />
        <rect x="17" y="25" width="30" height="5" rx="2" fill="#064E3B" />
        {/* Eye scar */}
        <line x1="25" y1="30" x2="27" y2="39" stroke="#7F1D1D" strokeWidth="2" />
        <circle cx="38" cy="34" r="2" fill="#0F172A" />
        {/* 3rd Sword held in mouth */}
        <line x1="13" y1="42" x2="51" y2="42" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" />
        <rect x="20" y="39" width="4" height="6" fill="#FACC15" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:anime_luffy') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="لوفي ون بيس">
        <defs>
          <radialGradient id="luffy-bg" cx="35%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="55%" stopColor="#C084FC" />
            <stop offset="100%" stopColor="#4C1D95" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#luffy-bg)" stroke="#FDE047" strokeWidth="3" />
        {/* Gear 5 cloud scarf */}
        <circle cx="19" cy="44" r="7" fill="#FFFFFF" opacity="0.9" />
        <circle cx="45" cy="44" r="7" fill="#FFFFFF" opacity="0.9" />
        <circle cx="32" cy="48" r="7" fill="#FFFFFF" opacity="0.9" />
        {/* Face */}
        <circle cx="32" cy="35" r="13" fill="#FDBA74" stroke="#9A3412" strokeWidth="1.5" />
        <circle cx="27" cy="34" r="2" fill="#0F172A" />
        <circle cx="37" cy="34" r="2" fill="#0F172A" />
        <path d="M26 40 Q32 45 38 40" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        {/* Iconic Straw Hat */}
        <path d="M18 25 Q32 10 46 25 Z" fill="#FACC15" stroke="#A16207" strokeWidth="1.8" />
        <rect x="19" y="22" width="26" height="4" fill="#DC2626" />
        <ellipse cx="32" cy="26" rx="22" ry="4.5" fill="#FDE047" stroke="#A16207" strokeWidth="1.8" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:anime_goku') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="غوكو الغريزة الفائقة">
        <defs>
          <radialGradient id="goku-bg" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="55%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#goku-bg)" stroke="#E2E8F0" strokeWidth="3" />
        {/* Ultra Instinct Silver Spiky Hair */}
        <path
          d="M12 31 L20 22 L15 13 L26 17 L32 6 L38 17 L49 13 L44 22 L52 31 L43 32 L21 32 Z"
          fill="#E2E8F0"
          stroke="#94A3B8"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <ellipse cx="32" cy="38" rx="11.5" ry="11.5" fill="#FDBA74" stroke="#9A3412" strokeWidth="1.5" />
        <polygon points="24,35 30,37 25,38.5" fill="#CBD5E1" stroke="#0F172A" strokeWidth="0.8" />
        <polygon points="40,35 34,37 39,38.5" fill="#CBD5E1" stroke="#0F172A" strokeWidth="0.8" />
        {/* Orange Gi */}
        <path d="M18 52 L24 46 H40 L46 52 Z" fill="#F97316" stroke="#1D4ED8" strokeWidth="2" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:xmas_santa') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="بابا نويل">
        <defs>
          <radialGradient id="xmas-santa-bg" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FCA5A5" />
            <stop offset="55%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#xmas-santa-bg)" stroke="#FDE047" strokeWidth="2.8" />
        {/* Santa Hat */}
        <path d="M16 25 Q26 7 49 14 L46 25 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="50" cy="15" r="4.2" fill="#FFFFFF" />
        <rect x="14" y="22" width="36" height="6.5" rx="3.2" fill="#FFFFFF" />
        {/* Face */}
        <ellipse cx="32" cy="33" rx="14" ry="10" fill="#FDBA74" />
        {/* Cheeks & Eyes */}
        <circle cx="24" cy="34.5" r="2.6" fill="#FB7185" opacity="0.65" />
        <circle cx="40" cy="34.5" r="2.6" fill="#FB7185" opacity="0.65" />
        <circle cx="27" cy="31.5" r="2" fill="#0F172A" />
        <circle cx="37" cy="31.5" r="2" fill="#0F172A" />
        {/* Fluffy Beard */}
        <path d="M16 35 Q16 54 32 56 Q48 54 48 35 Q40 39 32 37 Q24 39 16 35 Z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
        {/* Mustache & Nose */}
        <ellipse cx="28" cy="37" rx="4.5" ry="2.2" fill="#F8FAFC" />
        <ellipse cx="36" cy="37" rx="4.5" ry="2.2" fill="#F8FAFC" />
        <circle cx="32" cy="34.5" r="2.6" fill="#EF4444" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:xmas_snowman') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="رجل الثلج">
        <defs>
          <radialGradient id="xmas-snow-bg" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="60%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#xmas-snow-bg)" stroke="#BAE6FD" strokeWidth="2.8" />
        {/* Lower & Upper Snowballs */}
        <circle cx="32" cy="44" r="13" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        <circle cx="32" cy="27" r="10.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        {/* Top Hat */}
        <rect x="20" y="16" width="24" height="3.5" rx="1.5" fill="#0F172A" />
        <rect x="24" y="8" width="16" height="9" rx="2" fill="#1E293B" />
        <rect x="24" y="14" width="16" height="2.2" fill="#DC2626" />
        {/* Eyes & Carrot Nose */}
        <circle cx="28.5" cy="25" r="1.7" fill="#0F172A" />
        <circle cx="35.5" cy="25" r="1.7" fill="#0F172A" />
        <polygon points="32,27 42,29 32,30.5" fill="#F97316" stroke="#C2410C" strokeWidth="0.8" />
        {/* Red Scarf */}
        <rect x="21" y="34" width="22" height="4.5" rx="2" fill="#DC2626" />
        <path d="M36 37 L41 47 L35 48 L32 38 Z" fill="#EF4444" />
        {/* Coal Buttons */}
        <circle cx="32" cy="43" r="1.6" fill="#0F172A" />
        <circle cx="32" cy="49" r="1.6" fill="#0F172A" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:xmas_reindeer') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="غزال الرنة">
        <defs>
          <radialGradient id="xmas-deer-bg" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#A7F3D0" />
            <stop offset="55%" stopColor="#15803D" />
            <stop offset="100%" stopColor="#064E3B" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#xmas-deer-bg)" stroke="#FBBF24" strokeWidth="2.8" />
        {/* Antlers */}
        <path d="M23 23 L17 11 M19 16 L13 15 M21 19 L25 13" stroke="#FEF3C7" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M41 23 L47 11 M45 16 L51 15 M43 19 L39 13" stroke="#FEF3C7" strokeWidth="2.8" strokeLinecap="round" />
        {/* Ears */}
        <ellipse cx="17" cy="27" rx="5.5" ry="3.2" transform="rotate(-22 17 27)" fill="#92400E" />
        <ellipse cx="47" cy="27" rx="5.5" ry="3.2" transform="rotate(22 47 27)" fill="#92400E" />
        {/* Head */}
        <ellipse cx="32" cy="35" rx="14" ry="15" fill="#B45309" stroke="#78350F" strokeWidth="1.5" />
        <ellipse cx="32" cy="40" rx="10" ry="8" fill="#FDE68A" />
        {/* Eyes */}
        <circle cx="26" cy="31" r="2.2" fill="#0F172A" />
        <circle cx="38" cy="31" r="2.2" fill="#0F172A" />
        {/* Glowing Red Rudolph Nose */}
        <circle cx="32" cy="38" r="4.2" fill="#EF4444" stroke="#FCA5A5" strokeWidth="1.2" />
        <circle cx="30.8" cy="36.8" r="1.2" fill="#FFFFFF" opacity="0.85" />
        {/* Jingle Bell Collar */}
        <rect x="21" y="49" width="22" height="4" rx="2" fill="#DC2626" />
        <circle cx="32" cy="52" r="3" fill="#FACC15" stroke="#B45309" strokeWidth="1" />
      </svg>
    );
  }

  if (fluent3dUrl === 'custom:xmas_gingerbread') {
    return (
      <svg viewBox="0 0 64 64" className={`drop-shadow-md select-none ${className}`} aria-label="كعكة الزنجبيل">
        <defs>
          <radialGradient id="xmas-ginger-bg" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="60%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#7C2D12" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="29" fill="url(#xmas-ginger-bg)" stroke="#FDE68A" strokeWidth="2.8" />
        {/* Gingerbread Cookie Body */}
        <circle cx="32" cy="21" r="9.5" fill="#B45309" stroke="#FDE68A" strokeWidth="1.5" />
        <path
          d="M14 31 C14 28, 22 28, 24 30 L40 30 C42 28, 50 28, 50 31 C50 35, 45 36, 41 36 L43 50 C43 53, 37 54, 35 50 L32 43 L29 50 C27 54, 21 53, 21 50 L23 36 C19 36, 14 35, 14 31 Z"
          fill="#B45309"
          stroke="#FDE68A"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Icing Eyes & Smile */}
        <circle cx="28.5" cy="19.5" r="1.7" fill="#FFFFFF" />
        <circle cx="35.5" cy="19.5" r="1.7" fill="#FFFFFF" />
        <path d="M27.5 23.5 Q32 27 36.5 23.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        {/* Festive Gumdrop Buttons */}
        <circle cx="32" cy="34" r="2.3" fill="#EF4444" />
        <circle cx="32" cy="40" r="2.3" fill="#22C55E" />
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
      alt={emoji ? `Pet ${emoji}` : 'Pet'}
      referrerPolicy="no-referrer"
      className={`object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.3)] select-none ${className}`}
      onError={() => setImgError(true)}
    />
  );
};

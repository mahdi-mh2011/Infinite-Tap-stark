import React from 'react';
import {
  Award,
  Crown,
  Flame,
  Gem,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import type { ClanEmblemColor, ClanEmblemId } from '../utils/clans';

interface ClanEmblemBadgeProps {
  emblemId: ClanEmblemId;
  emblemColor: ClanEmblemColor;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const COLOR_STYLES: Record<
  ClanEmblemColor,
  { outer: string; inner: string; trim: string; iconColor: string }
> = {
  amber: {
    outer: '#92400E',
    inner: '#F59E0B',
    trim: '#FEF08A',
    iconColor: 'text-amber-50',
  },
  sky: {
    outer: '#075985',
    inner: '#0EA5E9',
    trim: '#BAE6FD',
    iconColor: 'text-sky-50',
  },
  emerald: {
    outer: '#065F46',
    inner: '#10B981',
    trim: '#A7F3D0',
    iconColor: 'text-emerald-50',
  },
  rose: {
    outer: '#881337',
    inner: '#F43F5E',
    trim: '#FECDD3',
    iconColor: 'text-rose-50',
  },
  violet: {
    outer: '#4C1D95',
    inner: '#8B5CF6',
    trim: '#DDD6FE',
    iconColor: 'text-violet-50',
  },
  slate: {
    outer: '#0F172A',
    inner: '#334155',
    trim: '#FBBF24',
    iconColor: 'text-amber-300',
  },
};

const SIZE_MAP: Record<NonNullable<ClanEmblemBadgeProps['size']>, { box: string; icon: string }> = {
  xs: { box: 'w-7 h-7', icon: 'w-3.5 h-3.5' },
  sm: { box: 'w-10 h-10', icon: 'w-4.5 h-4.5' },
  md: { box: 'w-12 h-12', icon: 'w-5.5 h-5.5' },
  lg: { box: 'w-16 h-16', icon: 'w-7 h-7' },
};

const renderEmblemGlyph = (emblemId: ClanEmblemId, className: string) => {
  switch (emblemId) {
    case 'crown':
      return <Crown className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'sword':
      return <Swords className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'star':
      return <Sparkles className={className} />;
    case 'bolt':
      return <Zap className={className} />;
    case 'trophy':
      return <Award className={className} />;
    case 'shield':
    default:
      return <Shield className={className} />;
  }
};

export const ClanEmblemBadge: React.FC<ClanEmblemBadgeProps> = ({
  emblemId,
  emblemColor,
  size = 'md',
  className = '',
}) => {
  const palette = COLOR_STYLES[emblemColor] || COLOR_STYLES.amber;
  const dims = SIZE_MAP[size];

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims.box} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 72"
        className="w-full h-full drop-shadow-[0_3px_5px_rgba(15,23,42,0.28)]"
      >
        <path
          d="M32 3 L58 12 V34 C58 51 45.5 62.5 32 69 C18.5 62.5 6 51 6 34 V12 L32 3 Z"
          fill={palette.outer}
          stroke={palette.trim}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M32 8 L52 15.5 V34 C52 48 42 57.5 32 63 C22 57.5 12 48 12 34 V15.5 L32 8 Z"
          fill={palette.inner}
        />
        <path
          d="M32 8 L52 15.5 V34 C52 42 48.5 49 43 54.5 L32 63 Z"
          fill="#000000"
          fillOpacity="0.14"
        />
        <path
          d="M15 17 L32 10.5 L49 17"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <div className={`absolute inset-0 flex items-center justify-center pb-0.5 ${palette.iconColor}`}>
        {renderEmblemGlyph(emblemId, `${dims.icon} drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]`)}
      </div>
    </div>
  );
};

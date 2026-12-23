import React from 'react';

interface PetIconProps {
  iconType: string;
  className?: string;
  color?: string;
}

export const PetIcon: React.FC<PetIconProps> = ({ iconType, className = 'w-10 h-10', color = '#00E5FF' }) => {
  switch (iconType) {
    case 'fox':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M32 6L54 24L44 48H20L10 24L32 6Z" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 6L20 24L32 36L44 24L32 6Z" fill={color} fillOpacity="0.4" />
          <circle cx="24" cy="22" r="3" fill="#FFF" />
          <circle cx="40" cy="22" r="3" fill="#FFF" />
          <path d="M28 32C30 35 34 35 36 32" stroke="#FFF" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 20L24 10L32 20L40 10L48 20V50H16V20Z" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="24" cy="30" r="4" fill={color} />
          <circle cx="40" cy="30" r="4" fill={color} />
          <path d="M28 40H36" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <path d="M22 46L32 50L42 46" stroke={color} strokeWidth="2" />
        </svg>
      );
    case 'turtle':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="32" cy="34" rx="18" ry="14" fill={color} fillOpacity="0.3" stroke={color} strokeWidth="3" />
          <circle cx="32" cy="34" r="8" fill={color} fillOpacity="0.5" />
          <circle cx="32" cy="14" r="6" fill={color} stroke={color} strokeWidth="2" />
          <circle cx="14" cy="32" r="4" fill={color} />
          <circle cx="50" cy="32" r="4" fill={color} />
          <circle cx="22" cy="46" r="4" fill={color} />
          <circle cx="42" cy="46" r="4" fill={color} />
        </svg>
      );
    case 'wolf':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M32 4L50 20L44 56H20L14 20L32 4Z" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="3" strokeLinejoin="round" />
          <polygon points="32,16 22,28 42,28" fill={color} fillOpacity="0.5" />
          <circle cx="24" cy="36" r="3.5" fill="#FFF" />
          <circle cx="40" cy="36" r="3.5" fill="#FFF" />
          <path d="M28 46C30 49 34 49 36 46" stroke="#FFF" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'dragon':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M32 8C44 8 52 18 50 32C48 46 38 56 32 56C26 56 16 46 14 32C12 18 20 8 32 8Z" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="3" />
          <path d="M22 20L32 4L42 20" stroke={color} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="24" cy="32" r="4" fill="#FFF" />
          <circle cx="40" cy="32" r="4" fill="#FFF" />
          <path d="M26 44H38" stroke="#FFF" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'phoenix':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M32 4L44 20L58 26L44 38L48 56L32 46L16 56L20 38L6 26L20 20L32 4Z" fill={color} fillOpacity="0.3" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="32" cy="28" r="8" fill={color} fillOpacity="0.5" />
          <circle cx="32" cy="28" r="3" fill="#FFF" />
        </svg>
      );
    case 'griffin':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 24C12 14 22 8 32 8C42 8 52 14 52 24V46C52 52 46 56 40 56H24C18 56 12 52 12 46V24Z" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="3" />
          <path d="M20 20L32 12L44 20" stroke={color} strokeWidth="3" />
          <circle cx="24" cy="32" r="4" fill="#FFF" />
          <circle cx="40" cy="32" r="4" fill="#FFF" />
          <path d="M28 44H36" stroke="#FFF" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'leviathan':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="32" r="24" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="3" />
          <path d="M16 32C16 22 24 16 32 16C40 16 48 22 48 32C48 42 40 48 32 48C24 48 16 42 16 32Z" fill={color} fillOpacity="0.4" stroke={color} strokeWidth="2" />
          <circle cx="32" cy="32" r="10" fill="#FFF" fillOpacity="0.8" />
          <path d="M32 8V16M32 48V56M8 32H16M48 32H56" stroke={color} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="32" r="24" fill={color} fillOpacity="0.3" stroke={color} strokeWidth="3" />
        </svg>
      );
  }
};

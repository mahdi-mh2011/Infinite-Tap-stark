import React, { useEffect, useRef, useState } from 'react';
import { EggTier, PetDefinition } from '../types';
import { Pet3DIcon } from './Pet3DIcon';
import { soundManager } from '../utils/audio';

interface RealisticEggHatchProps {
  tier: EggTier;
  pet: PetDefinition;
  soundEnabled: boolean;
  hapticEnabled?: boolean;
  onHatchComplete: () => void;
  onProgressChange: (step: number, total: number) => void;
}

interface ShardParticle {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
  size: number;
  dur: number;
  points: string;
  color: string;
}

interface ImpactRing {
  id: number;
  x: number;
  y: number;
}

export const TOTAL_CRACK_STEPS = 5;

function getShellPalette(tierId: string) {
  switch (tierId) {
    case 'rare':
      return {
        highlight: '#E0F2FE',
        mid: '#60A5FA',
        shade: '#1D4ED8',
        speckle: '#1E3A8A',
        innerDark: '#0F172A',
        innerRim: '#BAE6FD',
        glow: '#38BDF8',
        shardColors: ['#E0F2FE', '#93C5FD', '#3B82F6', '#1E40AF'],
      };
    case 'epic':
      return {
        highlight: '#F3E8FF',
        mid: '#A855F7',
        shade: '#6B21A8',
        speckle: '#4C1D95',
        innerDark: '#1E1B4B',
        innerRim: '#E9D5FF',
        glow: '#C084FC',
        shardColors: ['#F3E8FF', '#D8B4FE', '#9333EA', '#581C87'],
      };
    case 'mythic':
      return {
        highlight: '#FEF9C3',
        mid: '#F59E0B',
        shade: '#B45309',
        speckle: '#7C2D12',
        innerDark: '#451A03',
        innerRim: '#FDE68A',
        glow: '#FACC15',
        shardColors: ['#FEF08A', '#FBBF24', '#EA580C', '#92400E'],
      };
    default:
      // Realistic warm cream-ivory speckled shell
      return {
        highlight: '#FFFDF7',
        mid: '#F3E5CE',
        shade: '#C6A982',
        speckle: '#9A7B56',
        innerDark: '#3E2F1E',
        innerRim: '#F9F1E4',
        glow: '#FDE047',
        shardColors: ['#FFFDF7', '#F3E5CE', '#DFC6A1', '#B8956A'],
      };
  }
}

const SHARD_SHAPES = [
  '2,0 11,3 9,10 1,8',
  '0,3 8,0 12,7 4,11',
  '3,0 10,2 7,12 0,7',
  '1,2 9,1 11,9 2,10',
];

const EGG_OUTLINE =
  'M100 18 C64 18, 30 78, 30 132 C30 176, 60 202, 100 202 C140 202, 170 176, 170 132 C170 78, 136 18, 100 18 Z';

// Jagged horizontal fracture splitting egg into upper cap and lower bowl
const SPLIT_LINE =
  'M29 116 L52 108 L69 124 L91 104 L111 122 L132 107 L151 121 L171 112';
const UPPER_CLIP =
  'M0 0 L200 0 L200 112 L171 112 L151 121 L132 107 L111 122 L91 104 L69 124 L52 108 L29 116 L0 116 Z';
const LOWER_CLIP =
  'M0 116 L29 116 L52 108 L69 124 L91 104 L111 122 L132 107 L151 121 L171 112 L200 112 L200 220 L0 220 Z';

export const RealisticEggHatch: React.FC<RealisticEggHatchProps> = ({
  tier,
  pet,
  soundEnabled,
  hapticEnabled = true,
  onHatchComplete,
  onProgressChange,
}) => {
  const palette = getShellPalette(tier.id);
  const [step, setStep] = useState(0);
  const [isShattering, setIsShattering] = useState(false);
  const [wobbleKey, setWobbleKey] = useState(0);
  const [shards, setShards] = useState<ShardParticle[]>([]);
  const [impacts, setImpacts] = useState<ImpactRing[]>([]);
  const shardIdRef = useRef(0);
  const lastTapRef = useRef(0);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onProgressChange(0, TOTAL_CRACK_STEPS);
    return () => {
      if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spawnShards = (originX: number, originY: number, count: number, power: number) => {
    const newParticles: ShardParticle[] = [];
    for (let i = 0; i < count; i++) {
      shardIdRef.current += 1;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = (0.55 + Math.random() * 0.85) * power;
      const dx = Math.cos(angle) * speed;
      const dy = Math.sin(angle) * speed - (28 + Math.random() * 44) + 55; // arc upward then fall
      newParticles.push({
        id: shardIdRef.current,
        x: originX,
        y: originY,
        dx,
        dy,
        rot: (Math.random() > 0.5 ? 1 : -1) * (120 + Math.random() * 260),
        size: 7 + Math.random() * (power > 90 ? 11 : 7),
        dur: 0.52 + Math.random() * 0.36,
        points: SHARD_SHAPES[Math.floor(Math.random() * SHARD_SHAPES.length)],
        color: palette.shardColors[Math.floor(Math.random() * palette.shardColors.length)],
      });
    }
    setShards(prev => [...prev.slice(-26), ...newParticles]);
    const ids = new Set(newParticles.map(p => p.id));
    window.setTimeout(() => {
      setShards(prev => prev.filter(p => !ids.has(p.id)));
    }, 950);
  };

  const spawnImpact = (originX: number, originY: number) => {
    shardIdRef.current += 1;
    const id = shardIdRef.current;
    setImpacts(prev => [...prev.slice(-4), { id, x: originX, y: originY }]);
    window.setTimeout(() => {
      setImpacts(prev => prev.filter(i => i.id !== id));
    }, 380);
  };

  const triggerCrack = (clientX?: number, clientY?: number) => {
    if (isShattering) return;

    const now = performance.now();
    if (now - lastTapRef.current < 55) return;
    lastTapRef.current = now;

    // Determine impact point relative to the stationary button box
    let ox = 104;
    let oy = 112;
    if (btnRef.current && clientX !== undefined && clientY !== undefined) {
      const rect = btnRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        ox = Math.max(40, Math.min(rect.width - 40, clientX - rect.left));
        oy = Math.max(40, Math.min(rect.height - 40, clientY - rect.top));
      }
    }

    const nextStep = step + 1;
    setStep(nextStep);
    setWobbleKey(k => k + 1);
    onProgressChange(nextStep, TOTAL_CRACK_STEPS);
    spawnImpact(ox, oy);

    if (nextStep >= TOTAL_CRACK_STEPS) {
      setIsShattering(true);
      soundManager.playShatter(soundEnabled, hapticEnabled);
      soundManager.playHatch(soundEnabled);
      spawnShards(104, 118, 16, 125);
      finishTimerRef.current = window.setTimeout(() => {
        onHatchComplete();
      }, 1050);
    } else {
      soundManager.playCrack(soundEnabled, nextStep, hapticEnabled);
      spawnShards(ox, oy, 2 + nextStep, 48 + nextStep * 12);
    }
  };

  const crackStatusText = (() => {
    if (isShattering) return 'انكسرت القشرة! يخرج الـ Pet...';
    if (step === 0) return 'اضغط على البيضة لكسر القشرة';
    if (step === 1) return 'تصدّع خفيف... استمر بالنقر!';
    if (step === 2) return 'التشققات تتوسع وتتساقط القشور!';
    if (step === 3) return 'نور داخلي يظهر من الشق!';
    return 'ضغطة أخيرة وتنكسر البيضة!';
  })();

  const gradId = `egg-grad-${tier.id}`;
  const specId = `egg-spec-${tier.id}`;
  const glowId = `egg-glow-${tier.id}`;
  const upperClipId = `egg-upper-${tier.id}`;
  const lowerClipId = `egg-lower-${tier.id}`;

  return (
    <div className="flex flex-col items-center w-full">
      <p className="text-xs font-black text-amber-900 mb-2 min-h-[18px]">
        {crackStatusText}
      </p>

      {/* Stationary tap arena for reliable mobile tapping */}
      <button
        ref={btnRef}
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          triggerCrack(e.clientX, e.clientY);
        }}
        onClick={(e) => {
          // Keyboard fallback (Enter/Space) when pointer event didn't fire
          if (e.detail === 0) triggerCrack();
        }}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="كسر البيضة"
        className={`tap-zone relative w-[208px] h-[232px] mx-auto my-1 rounded-3xl flex items-center justify-center cursor-pointer outline-none bg-gradient-to-b from-amber-100/70 via-white/40 to-amber-200/80 border-2 border-amber-300/80 shadow-inner overflow-visible ${
          wobbleKey > 0 && step >= 3 ? 'animate-card-micro-shake' : ''
        }`}
        style={{
          animationIterationCount: 1,
        }}
      >
        {/* Warm radial light leaking out when cracking / shattering */}
        {(step >= 3 || isShattering) && (
          <div
            className={`absolute w-36 h-36 rounded-full pointer-events-none blur-xl transition-opacity duration-300 ${
              isShattering ? 'animate-crack-flash opacity-95' : 'opacity-60'
            }`}
            style={{
              backgroundColor: palette.glow,
              top: '34%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
            }}
          />
        )}

        {/* Emerging pet inside the egg during final shatter */}
        {isShattering && (
          <div className="absolute top-[52px] left-1/2 -translate-x-1/2 z-10 animate-pet-rise-out pointer-events-none">
            <div className="p-3 rounded-2xl bg-white/95 border-2 border-amber-400 shadow-[0_0_24px_rgba(250,204,21,0.75)]">
              <Pet3DIcon
                fluent3dUrl={pet.fluent3dUrl}
                emoji={pet.emoji}
                className="w-16 h-16"
              />
            </div>
          </div>
        )}

        {/* Dynamic ground contact shadow */}
        <div
          className={`absolute bottom-[20px] left-1/2 -translate-x-1/2 rounded-full pointer-events-none transition-all duration-200 ${
            isShattering ? 'w-32 h-6 bg-amber-950/25' : 'w-28 h-5 bg-amber-950/30'
          }`}
          style={{ filter: 'blur(4px)' }}
        />

        {/* SVG Realistic Egg */}
        <div
          key={isShattering ? 'shatter' : wobbleKey}
          className={`relative z-20 pointer-events-none w-[190px] h-[210px] ${
            !isShattering && wobbleKey > 0
              ? step >= 3
                ? 'animate-egg-wobble-hard'
                : 'animate-egg-wobble-soft'
              : !isShattering && step >= 4
              ? 'animate-egg-tremble'
              : ''
          }`}
          style={{ transformOrigin: '50% 90%' }}
        >
          <svg
            viewBox="0 0 200 220"
            className="w-full h-full overflow-visible drop-shadow-[0_10px_14px_rgba(120,53,15,0.28)]"
          >
            <defs>
              <radialGradient id={gradId} cx="36%" cy="30%" r="70%">
                <stop offset="0%" stopColor={palette.highlight} />
                <stop offset="52%" stopColor={palette.mid} />
                <stop offset="100%" stopColor={palette.shade} />
              </radialGradient>

              <radialGradient id={specId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>

              <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFDE7" stopOpacity="1" />
                <stop offset="65%" stopColor={palette.glow} stopOpacity="0.85" />
                <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
              </radialGradient>

              <clipPath id={upperClipId}>
                <path d={UPPER_CLIP} />
              </clipPath>
              <clipPath id={lowerClipId}>
                <path d={LOWER_CLIP} />
              </clipPath>
            </defs>

            {!isShattering ? (
              <g>
                {/* Main egg body */}
                <path d={EGG_OUTLINE} fill={`url(#${gradId})`} stroke={palette.shade} strokeWidth="2.5" />

                {/* Subtle matte shell speckles for tactile realism */}
                <g opacity="0.22" fill={palette.speckle}>
                  <ellipse cx="78" cy="64" rx="2.4" ry="1.8" transform="rotate(-18 78 64)" />
                  <circle cx="122" cy="72" r="2.1" />
                  <ellipse cx="64" cy="112" rx="3" ry="2" transform="rotate(14 64 112)" />
                  <circle cx="139" cy="126" r="2.6" />
                  <ellipse cx="88" cy="158" rx="2.2" ry="1.6" />
                  <circle cx="118" cy="166" r="2.4" />
                  <circle cx="96" cy="90" r="1.6" />
                  <ellipse cx="146" cy="94" rx="2" ry="1.4" transform="rotate(24 146 94)" />
                  <circle cx="54" cy="146" r="1.8" />
                  <circle cx="126" cy="144" r="1.5" />
                  <circle cx="72" cy="178" r="1.9" />
                  <circle cx="109" cy="48" r="1.7" />
                </g>

                {/* Glossy natural highlight */}
                <ellipse
                  cx="76"
                  cy="74"
                  rx="22"
                  ry="38"
                  fill={`url(#${specId})`}
                  transform="rotate(22 76 74)"
                />
                {/* Soft rim bounce light on lower right */}
                <path
                  d="M124 188 C147 177, 160 156, 161 134"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.28"
                  strokeWidth="6"
                  strokeLinecap="round"
                />

                {/* Stage 1+: Primary realistic hairline cracks */}
                {step >= 1 && (
                  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                    {/* Inner rim highlight for physical chipped-edge thickness */}
                    <path
                      d="M91 104 L103 92 L98 78 M103 92 L117 98"
                      stroke={palette.innerRim}
                      strokeWidth="3.6"
                      opacity="0.85"
                    />
                    <path
                      d="M91 104 L103 92 L98 78 M103 92 L117 98"
                      stroke={palette.innerDark}
                      strokeWidth="2.1"
                    />
                  </g>
                )}

                {/* Stage 2+: Branching fracture lines */}
                {step >= 2 && (
                  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <path
                      d="M69 124 L82 114 L91 104 L111 122 L126 112 M82 114 L73 99 M111 122 L106 142"
                      stroke={palette.innerRim}
                      strokeWidth="4.2"
                      opacity="0.82"
                    />
                    <path
                      d="M69 124 L82 114 L91 104 L111 122 L126 112 M82 114 L73 99 M111 122 L106 142"
                      stroke={palette.innerDark}
                      strokeWidth="2.6"
                    />
                    {/* Small dark chipped triangle hole */}
                    <polygon points="90,104 97,99 95,109" fill={palette.innerDark} />
                  </g>
                )}

                {/* Stage 3+: Deep jagged split + light peeking through shell */}
                {step >= 3 && (
                  <g>
                    <path
                      d={SPLIT_LINE}
                      fill="none"
                      stroke={palette.glow}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.55"
                    />
                    <path
                      d={SPLIT_LINE}
                      fill="none"
                      stroke={palette.innerDark}
                      strokeWidth="4.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={SPLIT_LINE}
                      fill="none"
                      stroke="#FFFDE7"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.9"
                    />
                    {/* Extra side fissures */}
                    <path
                      d="M52 108 L46 92 M132 107 L140 89 M69 124 L61 144 M151 121 L147 139"
                      fill="none"
                      stroke={palette.innerDark}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </g>
                )}

                {/* Stage 4: Eggshell heavily fractured & glowing strongly */}
                {step >= 4 && (
                  <g>
                    <path
                      d={SPLIT_LINE}
                      fill="none"
                      stroke={palette.glow}
                      strokeWidth="14"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.85"
                    />
                    <path
                      d={SPLIT_LINE}
                      fill="none"
                      stroke="#FFFBEB"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Spiderweb top & bottom cracks */}
                    <path
                      d="M98 78 L112 60 L124 68 M103 92 L120 78 M106 142 L119 159 L104 176 M73 99 L58 84"
                      fill="none"
                      stroke={palette.innerDark}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <polygon points="88,105 103,95 107,111 94,116" fill="#FFFBEB" stroke={palette.innerDark} strokeWidth="1.8" />
                  </g>
                )}
              </g>
            ) : (
              /* SHATTERED STATE: Split into separate top cap & bottom bowl */
              <g>
                {/* Inner soft golden light burst */}
                <circle cx="100" cy="116" r="56" fill={`url(#${glowId})`} className="animate-crack-flash" />

                {/* Bottom Shell Bowl (stays down with recoil) */}
                <g className="animate-shell-bottom-recoil" style={{ transformOrigin: '100px 190px' }}>
                  {/* Dark interior back rim */}
                  <path
                    d="M29 116 L52 108 L69 124 L91 104 L111 122 L132 107 L151 121 L171 112 L166 126 L34 126 Z"
                    fill={palette.innerDark}
                  />
                  <g clipPath={`url(#${lowerClipId})`}>
                    <path d={EGG_OUTLINE} fill={`url(#${gradId})`} stroke={palette.shade} strokeWidth="2.5" />
                    <path
                      d="M124 188 C147 177, 160 156, 161 134"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeOpacity="0.28"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    {/* Residual bottom fracture line */}
                    <path
                      d="M69 124 L61 144 M111 122 L106 142 L119 159"
                      fill="none"
                      stroke={palette.innerDark}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </g>
                  {/* Crisp jagged white shell thickness rim */}
                  <path
                    d={SPLIT_LINE}
                    fill="none"
                    stroke={palette.innerRim}
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                </g>

                {/* Upper Shell Cap (pops up and tumbles off) */}
                <g className="animate-shell-top-fly" style={{ transformOrigin: '100px 90px' }}>
                  <g clipPath={`url(#${upperClipId})`}>
                    <path d={EGG_OUTLINE} fill={`url(#${gradId})`} stroke={palette.shade} strokeWidth="2.5" />
                    <ellipse
                      cx="76"
                      cy="74"
                      rx="22"
                      ry="38"
                      fill={`url(#${specId})`}
                      transform="rotate(22 76 74)"
                    />
                    <path
                      d="M91 104 L103 92 L98 78 M103 92 L117 98"
                      fill="none"
                      stroke={palette.innerDark}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </g>
                  <path
                    d={SPLIT_LINE}
                    fill="none"
                    stroke={palette.innerRim}
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            )}
          </svg>
        </div>

        {/* Impact rings right where user tapped */}
        {impacts.map((imp) => (
          <div
            key={imp.id}
            className="absolute z-30 w-10 h-10 rounded-full border-2 border-white/90 pointer-events-none animate-impact-ring"
            style={{ left: imp.x, top: imp.y }}
          />
        ))}

        {/* Flying jagged eggshell shards with gravity & spin */}
        {shards.map((s) => (
          <svg
            key={s.id}
            viewBox="0 0 12 12"
            className="absolute z-40 pointer-events-none animate-shard-fly"
            style={
              {
                left: s.x,
                top: s.y,
                width: s.size,
                height: s.size,
                '--dx': `${s.dx}px`,
                '--dy': `${s.dy}px`,
                '--rot': `${s.rot}deg`,
                '--dur': `${s.dur}s`,
              } as React.CSSProperties
            }
          >
            <polygon points={s.points} fill={s.color} stroke={palette.shade} strokeWidth="0.9" />
          </svg>
        ))}
      </button>

      <div className="mt-2 px-3 py-1 rounded-full bg-amber-200/80 border border-amber-400 text-[11px] font-black font-mono text-amber-950">
        {step} / {TOTAL_CRACK_STEPS}
      </div>
    </div>
  );
};

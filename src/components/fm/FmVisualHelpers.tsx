import fmMosqueBanner from '../../assets/images/fm_mosque_banner_1798028960443.jpg';
import fmRadioHero from '../../assets/images/fm_radio_hero_1798028960199.jpg';
import { Radio } from 'lucide-react';
import { sanitizeSafeHttpUrl } from '../../lib/fmTypes';

export const FM_MOSQUE_BANNER = fmMosqueBanner;
export const FM_RADIO_HERO = fmRadioHero;

export function FmSignalBars({ active = true, className = '' }: { active?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-end gap-[2.5px] h-4 ${className}`} aria-hidden="true">
      <span className={`w-[3.5px] h-1.5 rounded-sm ${active ? 'bg-[#0F7B38]' : 'bg-slate-300'}`} />
      <span className={`w-[3.5px] h-2.5 rounded-sm ${active ? 'bg-[#0F7B38]' : 'bg-slate-300'}`} />
      <span className={`w-[3.5px] h-4 rounded-sm ${active ? 'bg-[#0F7B38]' : 'bg-slate-300'}`} />
    </span>
  );
}

export function FmEqualizerBars({ playing = true, count = 6 }: { playing?: boolean; count?: number }) {
  const heights = ['h-2', 'h-3.5', 'h-5', 'h-4', 'h-2.5', 'h-4.5', 'h-3', 'h-5'];
  return (
    <span className="inline-flex items-end gap-[2px] h-5 shrink-0" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-full transition-all duration-300 ${
            i < 3 ? 'bg-[#22C55E]' : 'bg-white/60'
          } ${playing ? `${heights[i % heights.length]} animate-pulse` : 'h-1.5 opacity-60'}`}
          style={playing ? { animationDelay: `${i * 110}ms`, animationDuration: '900ms' } : undefined}
        />
      ))}
    </span>
  );
}

export function FmLiveBadge({
  variant = 'live',
  size = 'sm',
}: {
  variant?: 'live' | 'on_air' | 'paused' | 'ended';
  size?: 'xs' | 'sm' | 'md';
}) {
  const pad =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9px] gap-1'
      : size === 'md'
      ? 'px-3 py-1 text-xs gap-1.5'
      : 'px-2 py-0.5 text-[10px] gap-1';

  if (variant === 'paused') {
    return (
      <span className={`inline-flex items-center rounded-full bg-amber-500 text-white font-extrabold uppercase tracking-wider shadow-sm ${pad}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-white" />
        Paused
      </span>
    );
  }
  if (variant === 'ended') {
    return (
      <span className={`inline-flex items-center rounded-full bg-slate-600 text-white font-bold uppercase tracking-wider ${pad}`}>
        Ended
      </span>
    );
  }
  if (variant === 'on_air') {
    return (
      <span className={`inline-flex items-center rounded-full bg-[#2563EB] text-white font-extrabold uppercase tracking-wider shadow-sm ${pad}`}>
        <Radio className="w-2.5 h-2.5" />
        On Air
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center rounded-full bg-[#E11D48] text-white font-extrabold uppercase tracking-wider shadow-md ${pad}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping absolute" />
      <span className="w-1.5 h-1.5 rounded-full bg-white relative" />
      Live
    </span>
  );
}

export function FmStationLogo({
  name,
  logoUrl,
  shape = 'square',
  size = 'md',
  ring = false,
  className = '',
}: {
  name: string;
  logoUrl?: string;
  shape?: 'square' | 'circle';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  className?: string;
}) {
  const safe = sanitizeSafeHttpUrl(logoUrl);
  const dim =
    size === 'sm'
      ? 'w-11 h-11'
      : size === 'lg'
      ? 'w-20 h-20'
      : size === 'xl'
      ? 'w-24 h-24'
      : 'w-[76px] h-[76px]';
  const radius = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';
  const border = ring ? 'border-[3px] border-[#FACC15] shadow-lg' : 'border border-emerald-200/80 shadow-sm';

  if (safe) {
    return (
      <img
        src={safe}
        alt={`${name} logo`}
        className={`${dim} ${radius} ${border} object-cover bg-[#044726] shrink-0 ${className}`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
    );
  }

  return (
    <div
      className={`${dim} ${radius} ${border} relative overflow-hidden bg-gradient-to-br from-[#064E2B] via-[#0B6B38] to-[#02351C] flex flex-col items-center justify-center text-white shrink-0 ${className}`}
    >
      <img
        src={FM_MOSQUE_BANNER}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-35"
      />
      <div className="relative z-10 flex flex-col items-center justify-center px-1 text-center">
        <Radio className={size === 'sm' ? 'w-4 h-4 text-[#FACC15]' : 'w-6 h-6 text-[#FACC15]'} />
        <span className={`font-extrabold leading-tight uppercase tracking-tight text-white drop-shadow ${size === 'sm' ? 'text-[7px]' : 'text-[8.5px]'} mt-0.5 line-clamp-2`}>
          {name.slice(0, 18)}
        </span>
      </div>
    </div>
  );
}

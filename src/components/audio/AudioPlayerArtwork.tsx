import { useState } from 'react';
import { BookOpen, CheckCircle2, Headphones, Mic2 } from 'lucide-react';
import {
  getCategoryCoverUrl,
  getCountryFlag,
  type AudioCategory,
} from '../../data/audioCatalog';

export function AudioArtwork({
  src,
  category,
  alt,
  className = '',
  spin = false,
  playing = false,
  rounded = 'rounded-2xl',
}: {
  src?: string;
  category: AudioCategory;
  alt: string;
  className?: string;
  spin?: boolean;
  playing?: boolean;
  rounded?: string;
}) {
  const [failed, setFailed] = useState(false);
  const resolved = src || getCategoryCoverUrl(category);

  if (failed) {
    return (
      <div
        className={`${rounded} bg-gradient-to-br from-[#0A2540] via-[#063B25] to-[#041428] border border-amber-400/30 flex items-center justify-center text-amber-300 ${className}`}
        aria-label={alt}
      >
        {category === "Qur'an Recitation" ? (
          <BookOpen className="w-8 h-8" />
        ) : (
          <Headphones className="w-8 h-8" />
        )}
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${rounded} object-cover select-none ${
        spin ? `uc-spin-slow ${playing ? '' : 'uc-spin-paused'}` : ''
      } ${className}`}
    />
  );
}

export function ReciterMedallion({
  name,
  initials,
  photoUrl,
  size = 'md',
  verified = true,
}: {
  name: string;
  initials?: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  verified?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const dim =
    size === 'sm' ? 'w-9 h-9 text-xs' : size === 'lg' ? 'w-16 h-16 text-lg' : 'w-12 h-12 text-sm';

  const fallbackInitials =
    initials ||
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') ||
    'UC';

  return (
    <div className={`relative shrink-0 ${dim}`}>
      {photoUrl && !failed ? (
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full rounded-full object-cover border-2 border-[#FACC15]/85 shadow-md"
        />
      ) : (
        <div
          className="w-full h-full rounded-full bg-gradient-to-br from-[#0F5132] via-[#0A3A28] to-[#062238] border-2 border-[#FACC15]/85 flex flex-col items-center justify-center font-extrabold text-[#FDE68A] shadow-md"
          title={name}
        >
          {size === 'lg' && <Mic2 className="w-4 h-4 mb-0.5 text-emerald-300" />}
          <span>{fallbackInitials}</span>
        </div>
      )}
      {verified && (
        <span
          className="absolute -bottom-0.5 -right-0.5 bg-[#051226] rounded-full p-[1px]"
          title="Verified reciter / speaker"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] fill-[#051226]" />
        </span>
      )}
    </div>
  );
}

export function CountryFlagLine({
  country,
  flag,
  className = '',
}: {
  country: string;
  flag?: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-slate-200 ${className}`}>
      <span aria-hidden="true">{flag || getCountryFlag(country)}</span>
      <span>{country}</span>
    </span>
  );
}

export function AudioEqualizer({
  playing,
  bars = 4,
  className = '',
}: {
  playing: boolean;
  bars?: number;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-end gap-[2px] h-4 ${className}`}
      aria-hidden="true"
    >
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-full ${
            playing ? 'bg-[#22C55E] uc-eq-bar' : 'bg-slate-400/50 h-1.5'
          }`}
          style={
            playing
              ? {
                  height: '100%',
                  animationDelay: `${i * 140}ms`,
                  animationDuration: `${780 + i * 110}ms`,
                }
              : undefined
          }
        />
      ))}
    </div>
  );
}

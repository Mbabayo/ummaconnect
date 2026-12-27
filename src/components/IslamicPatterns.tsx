export function BrandEmblem({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ucGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F6DC7D" />
          <stop offset="100%" stopColor="#C99A2E" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#063B25" />
      <rect x="16" y="16" width="32" height="32" fill="none" stroke="url(#ucGold)" strokeWidth="1" opacity="0.35" />
      <rect x="16" y="16" width="32" height="32" fill="none" stroke="url(#ucGold)" strokeWidth="1" opacity="0.35" transform="rotate(45 32 32)" />
      <path
        d="M37 15c-8 1-14 8-14 16 0 9 7 16 16 16 4 0 8-1.5 10.5-4-2.5 5.5-8 9.5-14.5 9.5-9 0-16-7-16-16 0-8.5 6.5-15.5 14.5-16.2 1.2-.1 2.4 0 3.5.7z"
        fill="url(#ucGold)"
      />
      <polygon
        points="42,19 43.3,22.5 47,22.5 44,24.7 45.2,28.2 42,26 38.8,28.2 40,24.7 37,22.5 40.7,22.5"
        fill="url(#ucGold)"
      />
      <path d="M21 46c3.5-2.3 7.5-2.8 11-.8 3.5-2 7.5-1.5 11 .8v2c-3.5-1.9-7.5-2.3-11-.3-3.5-2-7.5-1.6-11 .3z" fill="#F8F5EA" />
    </svg>
  );
}

export function MosqueSilhouette({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 180" className={className} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="domeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F6DC7D" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#063B25" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      {/* Minarets */}
      <rect x="78" y="42" width="12" height="138" fill="url(#domeGrad)" />
      <path d="M74 42 Q84 18 94 42 Z" fill="url(#domeGrad)" />
      <rect x="190" y="58" width="10" height="122" fill="url(#domeGrad)" />
      <path d="M187 58 Q195 36 203 58 Z" fill="url(#domeGrad)" />
      <rect x="400" y="58" width="10" height="122" fill="url(#domeGrad)" />
      <path d="M397 58 Q405 36 413 58 Z" fill="url(#domeGrad)" />
      <rect x="510" y="42" width="12" height="138" fill="url(#domeGrad)" />
      <path d="M506 42 Q516 18 526 42 Z" fill="url(#domeGrad)" />
      {/* Side domes */}
      <path d="M110 180 L110 120 Q145 78 180 120 L180 180 Z" fill="url(#domeGrad)" />
      <path d="M420 180 L420 120 Q455 78 490 120 L490 180 Z" fill="url(#domeGrad)" />
      {/* Central grand dome */}
      <path d="M210 180 L210 112 Q300 22 390 112 L390 180 Z" fill="url(#domeGrad)" />
      <rect x="298" y="14" width="4" height="22" fill="#F6DC7D" opacity="0.6" />
      <circle cx="300" cy="14" r="5" fill="none" stroke="#F6DC7D" strokeWidth="2" opacity="0.7" />
      {/* Base arcade */}
      <rect x="0" y="160" width="600" height="20" fill="#063B25" opacity="0.4" />
    </svg>
  );
}

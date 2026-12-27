import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  BookOpenCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  Share2,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  fetchMushafPage,
  getCachedMushafPage,
  getFirstSurahOnPage,
  getJuzArabicLabel,
  getSurahStartPage,
  JUZ_START_PAGES,
  prefetchAdjacentMushafPages,
  stripLeadingBismillah,
  toArabicIndicDigits,
  TOTAL_MUSHAF_PAGES,
  type MushafAyah,
  type MushafPageData,
} from '../data/mushafPages';
import {
  fetchSurahWithTranslations,
  SURAHS,
  type QuranVerse,
} from '../data/quranMeta';
import { downloadShareableCard } from '../lib/pdfExport';

type PaperThemeId = 'ivory' | 'cream' | 'night';

interface PaperTheme {
  id: PaperThemeId;
  label: string;
  swatch: string;
  coverBg: string;
  coverBorder: string;
  pageBg: string;
  pageEdge: string;
  ink: string;
  inkMuted: string;
  framePrimary: string;
  frameGold: string;
  bannerBg: string;
  bannerText: string;
  ayahBadgeFill: string;
  selectedBg: string;
  spineShadow: string;
}

const PAPER_THEMES: Record<PaperThemeId, PaperTheme> = {
  ivory: {
    id: 'ivory',
    label: 'Madinah Ivory',
    swatch: '#F6EBD0',
    coverBg: 'linear-gradient(145deg, #073322 0%, #041F14 52%, #0A3B27 100%)',
    coverBorder: '#B78C2D',
    pageBg: 'linear-gradient(180deg, #FCF7E8 0%, #F8EFD8 52%, #F3E5C5 100%)',
    pageEdge: '#DDD0B0',
    ink: '#1C160E',
    inkMuted: '#6E5B3E',
    framePrimary: '#0B5D3B',
    frameGold: '#B78A2A',
    bannerBg: 'rgba(11, 93, 59, 0.08)',
    bannerText: '#09432B',
    ayahBadgeFill: 'rgba(183, 138, 42, 0.14)',
    selectedBg: 'rgba(183, 138, 42, 0.24)',
    spineShadow: 'linear-gradient(90deg, rgba(60,42,16,0) 0%, rgba(60,42,16,0.14) 86%, rgba(40,28,10,0.28) 100%)',
  },
  cream: {
    id: 'cream',
    label: 'Royal Cream',
    swatch: '#FFFCF4',
    coverBg: 'linear-gradient(145deg, #16304E 0%, #0D1E32 55%, #1D3D63 100%)',
    coverBorder: '#C09A3E',
    pageBg: 'linear-gradient(180deg, #FFFEFA 0%, #FCF9F0 55%, #F6EFE0 100%)',
    pageEdge: '#E2DAC7',
    ink: '#14120F',
    inkMuted: '#635D52',
    framePrimary: '#1D3E63',
    frameGold: '#B89030',
    bannerBg: 'rgba(29, 62, 99, 0.07)',
    bannerText: '#16304E',
    ayahBadgeFill: 'rgba(29, 62, 99, 0.08)',
    selectedBg: 'rgba(184, 144, 48, 0.22)',
    spineShadow: 'linear-gradient(90deg, rgba(20,25,35,0) 0%, rgba(20,25,35,0.11) 86%, rgba(15,20,30,0.24) 100%)',
  },
  night: {
    id: 'night',
    label: 'Night Folio',
    swatch: '#181E1A',
    coverBg: 'linear-gradient(145deg, #0D120F 0%, #070A08 55%, #111814 100%)',
    coverBorder: '#8D7234',
    pageBg: 'linear-gradient(180deg, #1B211D 0%, #161B18 55%, #121614 100%)',
    pageEdge: '#2A332D',
    ink: '#EFE7D2',
    inkMuted: '#ABA082',
    framePrimary: '#86B097',
    frameGold: '#C9A249',
    bannerBg: 'rgba(201, 162, 73, 0.1)',
    bannerText: '#F0D488',
    ayahBadgeFill: 'rgba(201, 162, 73, 0.14)',
    selectedBg: 'rgba(201, 162, 73, 0.22)',
    spineShadow: 'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.34) 86%, rgba(0,0,0,0.58) 100%)',
  },
};

const MUSHAF_THEME_KEY = 'uc_mushaf_paper_theme_v1';
const MUSHAF_LAST_PAGE_KEY = 'uc_mushaf_last_page_v1';
const MUSHAF_PAGE_BOOKMARKS_KEY = 'uc_mushaf_page_bookmarks_v1';
const MUSHAF_SPREAD_KEY = 'uc_mushaf_spread_v1';

/** Ornate inline SVG corner filigree for the illuminated Tazhib frame */
function CornerRosette({
  color,
  gold,
  position,
}: {
  color: string;
  gold: string;
  position: 'tl' | 'tr' | 'bl' | 'br';
}) {
  const transform =
    position === 'tr'
      ? 'scale(-1,1)'
      : position === 'bl'
      ? 'scale(1,-1)'
      : position === 'br'
      ? 'scale(-1,-1)'
      : undefined;
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none select-none shrink-0"
      style={{ transform }}
    >
      <path d="M1 14V4C1 2.34 2.34 1 4 1H14" stroke={gold} strokeWidth="1.4" />
      <path d="M4.5 11V5.5C4.5 4.95 4.95 4.5 5.5 4.5H11" stroke={color} strokeWidth="1" />
      <circle cx="5.5" cy="5.5" r="2" fill={gold} opacity="0.85" />
      <path d="M8.5 8.5L11.5 11.5" stroke={gold} strokeWidth="1" strokeLinecap="round" />
      <circle cx="11.8" cy="11.8" r="1" fill={color} opacity="0.7" />
    </svg>
  );
}

/** Ornamental Surah title banner crafted after classic Madinah printed Mushaf */
function SurahBanner({
  surahArabic,
  revelationType,
  ayahCount,
  theme,
}: {
  surahArabic: string;
  revelationType: 'Makki' | 'Madani';
  ayahCount: number;
  theme: PaperTheme;
}) {
  const revArabic = revelationType === 'Madani' ? 'مَدَنِيَّة' : 'مَكِّيَّة';
  return (
    <div
      className="relative my-3 sm:my-4 rounded-sm flex items-center justify-between gap-2 px-3 sm:px-5 py-2 select-none"
      style={{
        backgroundColor: theme.bannerBg,
        borderTop: `1.5px solid ${theme.frameGold}`,
        borderBottom: `1.5px solid ${theme.frameGold}`,
        borderLeft: `3px double ${theme.framePrimary}`,
        borderRight: `3px double ${theme.framePrimary}`,
      }}
      dir="rtl"
    >
      {/* Right ornamental rosette + revelation type */}
      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <path
            d="M12 2L14.9 7.1L20.7 7.1L16.8 11.6L18.9 17.1L12 14.3L5.1 17.1L7.2 11.6L3.3 7.1L9.1 7.1Z"
            fill="none"
            stroke={theme.frameGold}
            strokeWidth="1.3"
          />
          <circle cx="12" cy="10.8" r="2.2" fill={theme.framePrimary} opacity="0.85" />
        </svg>
        <span
          className="font-arabic text-[11px] sm:text-xs font-semibold hidden xs:inline whitespace-nowrap"
          style={{ color: theme.inkMuted }}
        >
          {revArabic}
        </span>
      </div>

      {/* Centered Surah Calligraphy Title */}
      <div className="text-center px-2 min-w-0">
        <span
          className="font-mushaf text-lg sm:text-2xl font-bold tracking-wide block leading-tight"
          style={{ color: theme.bannerText }}
        >
          سُورَةُ {surahArabic}
        </span>
      </div>

      {/* Left ornamental rosette + verse count */}
      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
        <span
          className="font-arabic text-[11px] sm:text-xs font-semibold hidden xs:inline whitespace-nowrap"
          style={{ color: theme.inkMuted }}
        >
          {toArabicIndicDigits(ayahCount)} آيَات
        </span>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <path
            d="M12 2L14.9 7.1L20.7 7.1L16.8 11.6L18.9 17.1L12 14.3L5.1 17.1L7.2 11.6L3.3 7.1L9.1 7.1Z"
            fill="none"
            stroke={theme.frameGold}
            strokeWidth="1.3"
          />
          <circle cx="12" cy="10.8" r="2.2" fill={theme.framePrimary} opacity="0.85" />
        </svg>
      </div>
    </div>
  );
}

/** Authentic Eastern Arabic-Indic Ayah End Medallion (e.g. ١, ٢, ٢٨٦) */
function AyahEndMarker({
  num,
  theme,
}: {
  num: number;
  theme: PaperTheme;
}) {
  const arabicNum = toArabicIndicDigits(num);
  return (
    <span
      className="inline-flex items-center justify-center align-middle mx-1.5 relative select-none"
      style={{
        minWidth: '1.65em',
        height: '1.65em',
        padding: '0 0.22em',
        fontSize: '0.6em',
        lineHeight: 1,
        color: theme.framePrimary,
        backgroundColor: theme.ayahBadgeFill,
        border: `1.25px solid ${theme.frameGold}`,
        borderRadius: '9999px',
        boxShadow: `inset 0 0 0 1.5px transparent, inset 0 0 0 2px ${theme.framePrimary}28`,
        fontFamily: "'Amiri', serif",
        fontWeight: 700,
        verticalAlign: 'middle',
      }}
      aria-label={`Verse ${num}`}
    >
      {arabicNum}
    </span>
  );
}

interface SinglePrintedPageProps {
  pageNumber: number;
  pageData: MushafPageData | null;
  loading: boolean;
  theme: PaperTheme;
  fontSize: number;
  isSpreadSide?: 'right' | 'left' | 'single';
  isBookmarked: boolean;
  selectedKey: string | null;
  turnAnimClass: string;
  onToggleBookmark: (page: number) => void;
  onSelectAyah: (ayah: MushafAyah) => void;
  onRetry: () => void;
}

function SinglePrintedPage({
  pageNumber,
  pageData,
  loading,
  theme,
  fontSize,
  isSpreadSide = 'single',
  isBookmarked,
  selectedKey,
  turnAnimClass,
  onToggleBookmark,
  onSelectAyah,
  onRetry,
}: SinglePrintedPageProps) {
  const isOpeningPage = pageNumber === 1 || pageNumber === 2;
  const primarySurah = pageData?.surahHeadersArabic[0] ?? SURAHS.find((s) => s.number === getFirstSurahOnPage(pageNumber))?.arabic ?? '';
  const juzLabel = getJuzArabicLabel(pageData?.juz ?? 1);

  // Group contiguous ayahs by Surah so mid-page Surah starts render an ornate banner + Bismillah
  const groups = useMemo(() => {
    if (!pageData) return [];
    const list: Array<{
      surahNumber: number;
      surahArabic: string;
      revelationType: 'Makki' | 'Madani';
      surahAyahCount: number;
      startsSurah: boolean;
      ayahs: MushafAyah[];
    }> = [];

    for (const a of pageData.ayahs) {
      const last = list[list.length - 1];
      if (last && last.surahNumber === a.surahNumber) {
        last.ayahs.push(a);
      } else {
        list.push({
          surahNumber: a.surahNumber,
          surahArabic: a.surahArabic,
          revelationType: a.revelationType,
          surahAyahCount: a.surahAyahCount,
          startsSurah: a.numberInSurah === 1,
          ayahs: [a],
        });
      }
    }
    return list;
  }, [pageData]);

  // Subtle physical spine shadow on the inner edge of a 2-page spread
  const spineOverlayStyle =
    isSpreadSide === 'left'
      ? { background: theme.spineShadow }
      : isSpreadSide === 'right'
      ? {
          background: theme.spineShadow.replace('90deg', '270deg'),
        }
      : undefined;

  return (
    <div
      className={`relative flex flex-col justify-between min-h-[540px] sm:min-h-[640px] lg:min-h-[700px] p-3 sm:p-5 select-text overflow-hidden ${turnAnimClass}`}
      style={{
        background: theme.pageBg,
        color: theme.ink,
        borderRadius:
          isSpreadSide === 'right'
            ? '2px 8px 8px 2px'
            : isSpreadSide === 'left'
            ? '8px 2px 2px 8px'
            : '6px',
      }}
    >
      {/* Inner binding gutter shadow when open in 2-page spread */}
      {spineOverlayStyle && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 bottom-0 w-10 z-10 ${
            isSpreadSide === 'left' ? 'right-0' : 'left-0'
          }`}
          style={spineOverlayStyle}
        />
      )}

      {/* Crimson silk bookmark ribbon */}
      {isBookmarked && (
        <button
          type="button"
          onClick={() => onToggleBookmark(pageNumber)}
          title="Remove page bookmark ribbon"
          aria-label="Remove page bookmark ribbon"
          className="absolute top-0 right-7 z-20 w-6 h-12 sm:h-14 cursor-pointer transition-transform hover:translate-y-0.5"
          style={{
            background: 'linear-gradient(180deg, #7F1D1D 0%, #991B1B 75%, #B91C1C 100%)',
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
            boxShadow: '0 3px 8px rgba(0,0,0,0.28)',
          }}
        />
      )}

      {/* Outer illuminated page frame */}
      <div
        className="relative flex-1 flex flex-col p-2 sm:p-3"
        style={{
          border: `${isOpeningPage ? '2.5px' : '1.5px'} solid ${theme.frameGold}`,
          borderRadius: '3px',
          boxShadow: isOpeningPage
            ? `inset 0 0 0 4px transparent, inset 0 0 0 5.5px ${theme.framePrimary}, inset 0 0 0 9px transparent, inset 0 0 0 10px ${theme.frameGold}`
            : `inset 0 0 0 3px transparent, inset 0 0 0 4px ${theme.framePrimary}88`,
        }}
      >
        {/* 4 Corner Rosettes */}
        <div className="pointer-events-none absolute -top-[1px] -left-[1px]">
          <CornerRosette color={theme.framePrimary} gold={theme.frameGold} position="tl" />
        </div>
        <div className="pointer-events-none absolute -top-[1px] -right-[1px]">
          <CornerRosette color={theme.framePrimary} gold={theme.frameGold} position="tr" />
        </div>
        <div className="pointer-events-none absolute -bottom-[1px] -left-[1px]">
          <CornerRosette color={theme.framePrimary} gold={theme.frameGold} position="bl" />
        </div>
        <div className="pointer-events-none absolute -bottom-[1px] -right-[1px]">
          <CornerRosette color={theme.framePrimary} gold={theme.frameGold} position="br" />
        </div>

        {/* Authentic Running Header (Surah on Right, Juz on Left) */}
        <header
          className="flex items-center justify-between px-3 sm:px-5 pt-1 pb-2 mb-2"
          style={{ borderBottom: `1px solid ${theme.frameGold}66` }}
          dir="rtl"
        >
          <span
            className="font-arabic text-xs sm:text-sm font-bold truncate"
            style={{ color: theme.framePrimary }}
          >
            سُورَةُ {primarySurah}
          </span>
          <span
            className="font-arabic text-xs sm:text-sm font-bold truncate"
            style={{ color: theme.framePrimary }}
          >
            {juzLabel}
          </span>
        </header>

        {/* Main Flowing Mushaf Body */}
        <div
          className={`flex-1 flex flex-col px-2 sm:px-5 py-1 ${
            isOpeningPage ? 'justify-center' : 'justify-start'
          }`}
        >
          {loading && !pageData ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 py-16">
              <Loader2 className="w-6 h-6 animate-spin" style={{ color: theme.framePrimary }} />
              <span className="text-xs font-medium" style={{ color: theme.inkMuted }}>
                Opening page {pageNumber}...
              </span>
            </div>
          ) : !pageData ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 py-16 text-center px-4">
              <WifiOff className="w-6 h-6" style={{ color: theme.frameGold }} />
              <p className="text-sm font-semibold">Page {pageNumber} is not cached offline yet</p>
              <p className="text-xs max-w-xs" style={{ color: theme.inkMuted }}>
                Connect once to load this exact printed Madinah Mushaf page, or open cached pages (like p. 1 or p. 604).
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.framePrimary }}
              >
                Retry Loading Page
              </button>
            </div>
          ) : (
            <div className={isOpeningPage ? 'space-y-2 py-4' : 'space-y-1'}>
              {groups.map((grp) => (
                <div key={`${pageNumber}-${grp.surahNumber}-${grp.ayahs[0].numberInSurah}`}>
                  {grp.startsSurah && (
                    <>
                      <SurahBanner
                        surahArabic={grp.surahArabic}
                        revelationType={grp.revelationType}
                        ayahCount={grp.surahAyahCount}
                        theme={theme}
                      />
                      {grp.surahNumber !== 1 && grp.surahNumber !== 9 && (
                        <p
                          dir="rtl"
                          className="font-mushaf text-center my-2 sm:my-3 leading-relaxed select-text"
                          style={{
                            fontSize: `${Math.max(20, Math.round(fontSize * 0.96))}px`,
                            color: theme.ink,
                          }}
                        >
                          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                        </p>
                      )}
                    </>
                  )}

                  <p
                    dir="rtl"
                    className={`font-mushaf mushaf-justify ${
                      isOpeningPage ? 'text-center leading-[2.45]' : 'leading-[2.3]'
                    }`}
                    style={{
                      fontSize: `${isOpeningPage ? Math.min(36, fontSize + 2) : fontSize}px`,
                      textAlignLast: isOpeningPage ? 'center' : 'center',
                      color: theme.ink,
                    }}
                  >
                    {grp.ayahs.map((ayah) => {
                      const displayText = stripLeadingBismillah(
                        ayah.text,
                        ayah.surahNumber,
                        ayah.numberInSurah
                      );
                      const aKey = `${ayah.surahNumber}:${ayah.numberInSurah}`;
                      const isSelected = selectedKey === aKey;
                      return (
                        <span
                          key={aKey}
                          role="button"
                          tabIndex={0}
                          onClick={() => onSelectAyah(ayah)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectAyah(ayah);
                            }
                          }}
                          title={`${ayah.surahName} ${ayah.surahNumber}:${ayah.numberInSurah} — tap for translation & tafsir`}
                          className="cursor-pointer rounded transition-colors duration-150 hover:opacity-80 focus-visible:outline-none focus-visible:ring-1"
                          style={{
                            backgroundColor: isSelected ? theme.selectedBg : 'transparent',
                            paddingInline: isSelected ? '2px' : undefined,
                          }}
                        >
                          {displayText}
                          {ayah.sajda && (
                            <span
                              className="mx-1 text-[0.75em] font-bold"
                              style={{ color: theme.frameGold }}
                              title="Prostration of Recitation (Sajdah)"
                            >
                              ۩
                            </span>
                          )}
                          <AyahEndMarker num={ayah.numberInSurah} theme={theme} />{' '}
                        </span>
                      );
                    })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Printed Page Footer with Ornamental Arabic-Indic Page Number */}
        <footer
          className="flex items-center justify-center gap-3 pt-2 mt-2 px-4"
          style={{ borderTop: `1px solid ${theme.frameGold}55` }}
        >
          <span className="h-[1px] flex-1 max-w-[80px]" style={{ backgroundColor: `${theme.frameGold}55` }} />
          <span
            className="inline-flex items-center justify-center min-w-[2.4rem] px-2.5 py-0.5 text-sm sm:text-base font-arabic font-bold select-none"
            style={{
              color: theme.framePrimary,
              border: `1px solid ${theme.frameGold}`,
              borderRadius: '9999px',
              backgroundColor: theme.ayahBadgeFill,
            }}
            aria-label={`Page ${pageNumber}`}
          >
            {toArabicIndicDigits(pageNumber)}
          </span>
          <span className="h-[1px] flex-1 max-w-[80px]" style={{ backgroundColor: `${theme.frameGold}55` }} />
        </footer>
      </div>
    </div>
  );
}

interface MushafBookViewProps {
  activeSurahNumber: number;
  onSurahChange: (surahNumber: number) => void;
  fontSize: number;
  onFontSizeChange: (nextSize: number) => void;
  onPlayPronunciation: (arabic: string) => void;
}

export function MushafBookView({
  activeSurahNumber,
  onSurahChange,
  fontSize,
  onFontSizeChange,
  onPlayPronunciation,
}: MushafBookViewProps) {
  const { bookmarks, addBookmark, removeBookmark, prefs, showToast } = useApp();

  const [paperId, setPaperId] = useState<PaperThemeId>(() => {
    try {
      const saved = localStorage.getItem(MUSHAF_THEME_KEY) as PaperThemeId | null;
      return saved && saved in PAPER_THEMES ? saved : 'ivory';
    } catch {
      return 'ivory';
    }
  });

  const [spreadEnabled, setSpreadEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(MUSHAF_SPREAD_KEY);
      if (saved === '0') return false;
      if (saved === '1') return true;
    } catch {
      // ignore
    }
    return typeof window !== 'undefined' && window.innerWidth >= 1024;
  });

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );

  const [currentPage, setCurrentPage] = useState<number>(() => {
    const startFromSurah = getSurahStartPage(activeSurahNumber);
    try {
      const saved = Number(localStorage.getItem(MUSHAF_LAST_PAGE_KEY));
      if (Number.isInteger(saved) && saved >= 1 && saved <= TOTAL_MUSHAF_PAGES) {
        if (getFirstSurahOnPage(saved) === activeSurahNumber) return saved;
      }
    } catch {
      // ignore
    }
    return startFromSurah;
  });

  const [pageInput, setPageInput] = useState(String(currentPage));
  const [turnDir, setTurnDir] = useState<'next' | 'prev' | null>(null);
  const [bookmarkedPages, setBookmarkedPages] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(MUSHAF_PAGE_BOOKMARKS_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? parsed.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= TOTAL_MUSHAF_PAGES)
        : [];
    } catch {
      return [];
    }
  });

  const [primaryData, setPrimaryData] = useState<MushafPageData | null>(() =>
    getCachedMushafPage(currentPage)
  );
  const [secondaryData, setSecondaryData] = useState<MushafPageData | null>(null);
  const [loadingPrimary, setLoadingPrimary] = useState<boolean>(() => !getCachedMushafPage(currentPage));
  const [loadingSecondary, setLoadingSecondary] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Selected verse drawer state (keeps the printed Mushaf pure until user taps a verse)
  const [selectedAyah, setSelectedAyah] = useState<MushafAyah | null>(null);
  const [selectedVerseFull, setSelectedVerseFull] = useState<QuranVerse | null>(null);
  const [loadingVerseDetail, setLoadingVerseDetail] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const lastSyncedSurahRef = useRef<number>(activeSurahNumber);
  const touchStartXRef = useRef<number | null>(null);
  const theme = PAPER_THEMES[paperId];

  // Track viewport width so 2-page spread automatically collapses gracefully on tablet/mobile
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showTwoPageSpread = isDesktop && spreadEnabled;

  // In a real right-to-left Arabic book, right page = odd, left page = even
  const rightPageNum = useMemo(() => {
    if (!showTwoPageSpread) return currentPage;
    return currentPage % 2 === 1 ? currentPage : Math.max(1, currentPage - 1);
  }, [currentPage, showTwoPageSpread]);

  const leftPageNum = useMemo(() => {
    if (!showTwoPageSpread) return null;
    const next = rightPageNum + 1;
    return next <= TOTAL_MUSHAF_PAGES ? next : null;
  }, [rightPageNum, showTwoPageSpread]);

  // Persist user reading preferences
  useEffect(() => {
    try {
      localStorage.setItem(MUSHAF_THEME_KEY, paperId);
    } catch {
      // ignore
    }
  }, [paperId]);

  useEffect(() => {
    try {
      localStorage.setItem(MUSHAF_SPREAD_KEY, spreadEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [spreadEnabled]);

  useEffect(() => {
    setPageInput(String(currentPage));
    try {
      localStorage.setItem(MUSHAF_LAST_PAGE_KEY, String(currentPage));
    } catch {
      // ignore
    }
  }, [currentPage]);

  // Jump page when user selects a different Surah from the sidebar / mobile dropdown
  useEffect(() => {
    if (activeSurahNumber !== lastSyncedSurahRef.current) {
      lastSyncedSurahRef.current = activeSurahNumber;
      const targetPage = getSurahStartPage(activeSurahNumber);
      setTurnDir(targetPage >= currentPage ? 'next' : 'prev');
      setCurrentPage(targetPage);
      setSelectedAyah(null);
    }
  }, [activeSurahNumber, currentPage]);

  // Fetch right/primary page
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const cached = reloadTick === 0 ? getCachedMushafPage(rightPageNum) : null;
    if (cached) {
      setPrimaryData(cached);
      setLoadingPrimary(false);
    } else {
      setLoadingPrimary(true);
    }

    fetchMushafPage(rightPageNum, {
      signal: controller.signal,
      forceNetwork: reloadTick > 0,
    }).then((res) => {
      if (!active) return;
      setPrimaryData(res);
      setLoadingPrimary(false);
      prefetchAdjacentMushafPages(rightPageNum);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [rightPageNum, reloadTick]);

  // Fetch left/secondary page when in 2-page spread mode
  useEffect(() => {
    if (!leftPageNum) {
      setSecondaryData(null);
      setLoadingSecondary(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    const cached = reloadTick === 0 ? getCachedMushafPage(leftPageNum) : null;
    if (cached) {
      setSecondaryData(cached);
      setLoadingSecondary(false);
    } else {
      setLoadingSecondary(true);
    }

    fetchMushafPage(leftPageNum, {
      signal: controller.signal,
      forceNetwork: reloadTick > 0,
    }).then((res) => {
      if (!active) return;
      setSecondaryData(res);
      setLoadingSecondary(false);
      prefetchAdjacentMushafPages(leftPageNum);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [leftPageNum, reloadTick]);

  // Load English/Hausa/Tafsir detail when user taps an ayah on the printed page
  useEffect(() => {
    if (!selectedAyah) {
      setSelectedVerseFull(null);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setLoadingVerseDetail(true);
    fetchSurahWithTranslations(selectedAyah.surahNumber, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        const found =
          res.verses.find((v) => v.numberInSurah === selectedAyah.numberInSurah) ?? null;
        setSelectedVerseFull(found);
        setLoadingVerseDetail(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadingVerseDetail(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedAyah]);

  const goToPage = useCallback(
    (target: number, explicitDir?: 'next' | 'prev') => {
      const clamped = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(target)));
      const dir = explicitDir ?? (clamped >= currentPage ? 'next' : 'prev');
      setTurnDir(dir);
      setCurrentPage(clamped);
      setSelectedAyah(null);
      const surahOnPage = getFirstSurahOnPage(clamped);
      if (surahOnPage !== lastSyncedSurahRef.current) {
        lastSyncedSurahRef.current = surahOnPage;
        onSurahChange(surahOnPage);
      }
    },
    [currentPage, onSurahChange]
  );

  const step = showTwoPageSpread ? 2 : 1;
  const goNextPage = useCallback(() => {
    const base = showTwoPageSpread ? rightPageNum : currentPage;
    if (base + step <= TOTAL_MUSHAF_PAGES) {
      goToPage(base + step, 'next');
    } else if (base < TOTAL_MUSHAF_PAGES) {
      goToPage(TOTAL_MUSHAF_PAGES, 'next');
    }
  }, [currentPage, goToPage, rightPageNum, showTwoPageSpread, step]);

  const goPrevPage = useCallback(() => {
    const base = showTwoPageSpread ? rightPageNum : currentPage;
    if (base - step >= 1) {
      goToPage(base - step, 'prev');
    } else if (base > 1) {
      goToPage(1, 'prev');
    }
  }, [currentPage, goToPage, rightPageNum, showTwoPageSpread, step]);

  // Keyboard RTL navigation: Left arrow turns to next Arabic page, Right arrow turns back
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goNextPage();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goPrevPage();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNextPage, goPrevPage]);

  const togglePageBookmark = useCallback(
    (page: number) => {
      setBookmarkedPages((prev) => {
        const exists = prev.includes(page);
        const next = exists
          ? prev.filter((p) => p !== page)
          : [...prev, page].sort((a, b) => a - b);
        try {
          localStorage.setItem(MUSHAF_PAGE_BOOKMARKS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        showToast(exists ? `Removed bookmark on page ${page}` : `Bookmarked page ${page}`);
        return next;
      });
    },
    [showToast]
  );

  const handleCopySelected = async () => {
    if (!selectedAyah) return;
    const text = [
      selectedAyah.text,
      selectedVerseFull?.english,
      selectedVerseFull?.hausa,
      `(${selectedAyah.surahName} ${selectedAyah.surahNumber}:${selectedAyah.numberInSurah}, p.${selectedAyah.page})`,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      const k = `${selectedAyah.surahNumber}:${selectedAyah.numberInSurah}`;
      setCopiedKey(k);
      showToast('Verse copied');
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      showToast('Copy unavailable in this browser');
    }
  };

  const handleShareSelected = async () => {
    if (!selectedAyah) return;
    await downloadShareableCard({
      kicker: `Surah ${selectedAyah.surahName}`,
      arabic: selectedAyah.text,
      translation:
        prefs.language === 'ha'
          ? selectedVerseFull?.hausa || selectedVerseFull?.english || ''
          : selectedVerseFull?.english || selectedVerseFull?.hausa || '',
      reference: `Qur'an ${selectedAyah.surahNumber}:${selectedAyah.numberInSurah} · Page ${selectedAyah.page}`,
    });
    showToast('Shareable verse image downloaded');
  };

  const isSelectedVerseBookmarked = selectedAyah
    ? bookmarks.find(
        (b) =>
          b.surahNumber === selectedAyah.surahNumber &&
          b.ayahNumber === selectedAyah.numberInSurah
      )
    : undefined;

  const currentJuz = primaryData?.juz ?? 1;
  const currentPageBookmarked = bookmarkedPages.includes(rightPageNum);
  const turnAnimClass =
    turnDir === 'next' ? 'mushaf-turn-next' : turnDir === 'prev' ? 'mushaf-turn-prev' : '';
  const selectedKey = selectedAyah
    ? `${selectedAyah.surahNumber}:${selectedAyah.numberInSurah}`
    : null;

  return (
    <div className="space-y-4">
      {/* Compact Printed Mushaf Toolbar */}
      <div className="uc-surface rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Juz selector + Page number jump */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={currentJuz}
            onChange={(e) => {
              const target = JUZ_START_PAGES.find((j) => j.juz === Number(e.target.value));
              if (target) goToPage(target.page);
            }}
            aria-label="Jump to Juz"
            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg uc-surface-alt border uc-border cursor-pointer"
          >
            {JUZ_START_PAGES.map((j) => (
              <option key={j.juz} value={j.juz}>
                Juz {j.juz} (p. {j.page})
              </option>
            ))}
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = Number(pageInput);
              if (Number.isInteger(parsed) && parsed >= 1 && parsed <= TOTAL_MUSHAF_PAGES) {
                goToPage(parsed);
              } else {
                setPageInput(String(currentPage));
                showToast(`Enter a page between 1 and ${TOTAL_MUSHAF_PAGES}`);
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs"
          >
            <span className="uc-text-muted">Page</span>
            <input
              type="number"
              min={1}
              max={TOTAL_MUSHAF_PAGES}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              aria-label="Go to page number"
              className="w-14 px-2 py-1 text-center font-mono-num text-xs rounded-lg uc-surface-alt border uc-border focus:outline-none"
            />
            <span className="uc-text-muted font-mono-num">/ {TOTAL_MUSHAF_PAGES}</span>
          </form>
        </div>

        {/* Right: Bookmark ribbon, Paper editions, Spread toggle, Font size */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => togglePageBookmark(rightPageNum)}
            title={currentPageBookmarked ? 'Remove bookmark ribbon' : 'Bookmark this page'}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
              currentPageBookmarked
                ? 'bg-red-800 text-amber-100 border-red-900'
                : 'uc-surface-alt uc-border hover:opacity-85'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${currentPageBookmarked ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">{currentPageBookmarked ? 'Ribbon Set' : 'Bookmark'}</span>
          </button>

          {isDesktop && (
            <button
              type="button"
              onClick={() => setSpreadEnabled((s) => !s)}
              title="Toggle single page or open 2-page book spread"
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold uc-surface-alt border uc-border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            >
              {spreadEnabled ? <BookOpenCheck className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
              {spreadEnabled ? '2 Pages' : '1 Page'}
            </button>
          )}

          {/* Paper Edition Swatches */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg uc-surface-alt border uc-border"
            role="group"
            aria-label="Paper edition"
          >
            {(Object.values(PAPER_THEMES) as PaperTheme[]).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPaperId(t.id)}
                title={t.label}
                aria-label={`${t.label} paper`}
                className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                  paperId === t.id ? 'scale-110 ring-2 ring-[#B78A2A]' : 'border-black/20 hover:scale-105'
                }`}
                style={{ backgroundColor: t.swatch }}
              />
            ))}
          </div>

          {/* Font size */}
          <div className="inline-flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => onFontSizeChange(Math.max(18, fontSize - 2))}
              aria-label="Decrease Arabic font size"
              className="w-7 h-7 rounded-lg uc-surface-alt border uc-border font-bold cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => onFontSizeChange(Math.min(42, fontSize + 2))}
              aria-label="Increase Arabic font size"
              className="w-7 h-7 rounded-lg uc-surface-alt border uc-border font-bold cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Bookmarked Pages Strip (only visible when user placed bookmark ribbons) */}
      {bookmarkedPages.length > 0 && (
        <div className="flex items-center gap-2 text-xs overflow-x-auto uc-no-scrollbar pb-0.5">
          <span className="uc-text-muted shrink-0">Saved Ribbons:</span>
          {bookmarkedPages.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => goToPage(p)}
              className={`px-2.5 py-1 rounded-md font-mono-num cursor-pointer shrink-0 transition-colors ${
                p === rightPageNum || p === leftPageNum
                  ? 'bg-red-800 text-amber-100'
                  : 'uc-surface border uc-border hover:opacity-85'
              }`}
            >
              p. {p}
            </button>
          ))}
        </div>
      )}

      {/* ============== PHYSICAL HARD-COPY LEATHER-BOUND MUSHAF ============== */}
      <div
        className="relative rounded-2xl p-2 sm:p-4 shadow-[0_24px_54px_-18px_rgba(12,24,16,0.45)]"
        style={{
          background: theme.coverBg,
          border: `1.5px solid ${theme.coverBorder}`,
        }}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
          touchStartXRef.current = null;
          // Authentic RTL book swipe: swipe right to flip forward, swipe left to flip back
          if (dx > 55) goNextPage();
          else if (dx < -55) goPrevPage();
        }}
      >
        {/* Subtle stacked page-edge thickness along outer left & right margins */}
        <div
          className="relative rounded-lg"
          style={{
            paddingInline: '6px',
            background: `repeating-linear-gradient(90deg, ${theme.pageEdge} 0px, ${theme.pageEdge} 1px, transparent 1px, transparent 2px)`,
          }}
        >
          {showTwoPageSpread ? (
            /* Authentic RTL Open Book Spread: LEFT = even page (next), RIGHT = odd page (first) */
            <div className="grid grid-cols-2 gap-0 shadow-inner rounded-lg overflow-hidden">
              {leftPageNum ? (
                <SinglePrintedPage
                  key={`L-${leftPageNum}`}
                  pageNumber={leftPageNum}
                  pageData={secondaryData}
                  loading={loadingSecondary}
                  theme={theme}
                  fontSize={Math.max(18, fontSize - 4)}
                  isSpreadSide="left"
                  isBookmarked={bookmarkedPages.includes(leftPageNum)}
                  selectedKey={selectedKey}
                  turnAnimClass={turnAnimClass}
                  onToggleBookmark={togglePageBookmark}
                  onSelectAyah={setSelectedAyah}
                  onRetry={() => setReloadTick((n) => n + 1)}
                />
              ) : (
                <div
                  className="flex flex-col items-center justify-center p-8 text-center"
                  style={{
                    background: theme.pageBg,
                    color: theme.inkMuted,
                    borderRadius: '8px 2px 2px 8px',
                  }}
                >
                  <p className="font-arabic text-2xl mb-2" style={{ color: theme.framePrimary }}>
                    صَدَقَ ٱللَّهُ ٱلْعَظِيمُ
                  </p>
                  <p className="text-xs">End of the Noble Qur&apos;an (Page 604)</p>
                </div>
              )}

              <SinglePrintedPage
                key={`R-${rightPageNum}`}
                pageNumber={rightPageNum}
                pageData={primaryData}
                loading={loadingPrimary}
                theme={theme}
                fontSize={Math.max(18, fontSize - 4)}
                isSpreadSide="right"
                isBookmarked={bookmarkedPages.includes(rightPageNum)}
                selectedKey={selectedKey}
                turnAnimClass={turnAnimClass}
                onToggleBookmark={togglePageBookmark}
                onSelectAyah={setSelectedAyah}
                onRetry={() => setReloadTick((n) => n + 1)}
              />
            </div>
          ) : (
            <SinglePrintedPage
              key={`S-${rightPageNum}`}
              pageNumber={rightPageNum}
              pageData={primaryData}
              loading={loadingPrimary}
              theme={theme}
              fontSize={fontSize}
              isSpreadSide="single"
              isBookmarked={bookmarkedPages.includes(rightPageNum)}
              selectedKey={selectedKey}
              turnAnimClass={turnAnimClass}
              onToggleBookmark={togglePageBookmark}
              onSelectAyah={setSelectedAyah}
              onRetry={() => setReloadTick((n) => n + 1)}
            />
          )}
        </div>

        {/* Center subtle instruction below the leather binding */}
        <div className="mt-2.5 flex items-center justify-between gap-2 px-2 text-[11px] text-amber-100/80">
          <button
            type="button"
            onClick={goNextPage}
            disabled={(showTwoPageSpread ? rightPageNum : currentPage) >= TOTAL_MUSHAF_PAGES}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer font-semibold whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            Next Page
          </button>

          <span className="hidden sm:inline text-center truncate">
            {showTwoPageSpread && leftPageNum
              ? `Pages ${rightPageNum}–${leftPageNum} of ${TOTAL_MUSHAF_PAGES}`
              : `Page ${rightPageNum} of ${TOTAL_MUSHAF_PAGES}`}
            {' · '}Tap any verse for translation &amp; tafsir
          </span>

          <button
            type="button"
            onClick={goPrevPage}
            disabled={(showTwoPageSpread ? rightPageNum : currentPage) <= 1}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer font-semibold whitespace-nowrap"
          >
            Previous Page
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Smooth RTL Page Scrubber (right = Page 1, left = Page 604) */}
      <div className="uc-surface rounded-2xl px-4 py-3 flex items-center gap-3 text-xs">
        <span className="font-mono-num uc-text-muted shrink-0">604</span>
        <input
          type="range"
          min={1}
          max={TOTAL_MUSHAF_PAGES}
          value={rightPageNum}
          dir="rtl"
          onChange={(e) => goToPage(Number(e.target.value))}
          aria-label="Scrub Mushaf pages"
          className="flex-1 accent-[#0B5D3B] cursor-pointer"
        />
        <span className="font-mono-num uc-text-muted shrink-0">1</span>
      </div>

      {/* ============== TAP-A-VERSE TRANSLATION & TAFSIR SHEET ============== */}
      {selectedAyah && (
        <section
          className="uc-surface rounded-2xl p-5 space-y-4 shadow-md"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--uc-primary)' }}>
                {selectedAyah.surahName} {selectedAyah.surahNumber}:{selectedAyah.numberInSurah} · Juz {selectedAyah.juz} · Page {selectedAyah.page}
              </div>
              <p className="font-arabic text-2xl mt-2 leading-[2.1] text-right" dir="rtl">
                {selectedAyah.text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedAyah(null)}
              className="p-2 rounded-lg uc-surface-alt hover:opacity-80 cursor-pointer shrink-0"
              aria-label="Close verse details"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {loadingVerseDetail && !selectedVerseFull ? (
            <div className="flex items-center gap-2 text-xs uc-text-muted">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading translation &amp; tafsir...
            </div>
          ) : (
            <div className="space-y-3 pt-2 border-t uc-border">
              {selectedVerseFull?.english && (
                <p className="text-sm leading-relaxed">
                  <span className="text-[11px] font-semibold uc-text-muted mr-2">EN</span>
                  {selectedVerseFull.english}
                </p>
              )}
              {selectedVerseFull?.hausa && (
                <p className="text-sm leading-relaxed">
                  <span className="text-[11px] font-semibold uc-gold-text mr-2">HA</span>
                  {selectedVerseFull.hausa}
                </p>
              )}
              {selectedVerseFull?.tafsirArabic && (
                <div className="p-3.5 rounded-xl uc-surface-alt space-y-1.5">
                  <div className="text-xs font-semibold uc-gold-text">Tafsir Al-Muyassar (Arabic)</div>
                  <p className="font-arabic text-lg text-right leading-loose" dir="rtl">
                    {selectedVerseFull.tafsirArabic}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t uc-border text-xs">
            <button
              type="button"
              onClick={() => onPlayPronunciation(selectedAyah.text)}
              className="px-3 py-1.5 rounded-lg uc-surface-alt border uc-border font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            >
              <Volume2 className="w-3.5 h-3.5" /> Listen
            </button>
            <button
              type="button"
              onClick={handleCopySelected}
              className="px-3 py-1.5 rounded-lg uc-surface-alt border uc-border font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            >
              {copiedKey === `${selectedAyah.surahNumber}:${selectedAyah.numberInSurah}` ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              Copy
            </button>
            <button
              type="button"
              onClick={handleShareSelected}
              className="px-3 py-1.5 rounded-lg uc-surface-alt border uc-border font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            >
              <Share2 className="w-3.5 h-3.5" /> Share Image
            </button>
            <button
              type="button"
              onClick={() => {
                if (isSelectedVerseBookmarked) {
                  removeBookmark(isSelectedVerseBookmarked.id);
                } else {
                  void addBookmark({
                    surahNumber: selectedAyah.surahNumber,
                    ayahNumber: selectedAyah.numberInSurah,
                    surahName: selectedAyah.surahName,
                    arabicText: selectedAyah.text,
                    englishText: selectedVerseFull?.english || '',
                    hausaText: selectedVerseFull?.hausa || '',
                    note: `Mushaf page ${selectedAyah.page}`,
                  });
                }
              }}
              className={`px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                isSelectedVerseBookmarked
                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40'
                  : 'uc-surface-alt uc-border hover:opacity-85'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSelectedVerseBookmarked ? 'fill-current' : ''}`} />
              {isSelectedVerseBookmarked ? 'Saved' : 'Bookmark Verse'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

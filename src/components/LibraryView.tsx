import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { BOOK_CATEGORIES, LIBRARY_BOOKS, LibraryBook } from '../data/islamicContent';
import {
  HAUSA_QURAN_EXTERNAL_URL,
  HAUSA_QURAN_MUSHAF_META,
  HAUSA_QURAN_PDF_PATH,
} from '../data/quranMeta';
import {
  LibraryPdfMode,
  LibraryPdfResult,
  generateAllLibraryBooksArabicPdf,
  generateLibraryArabicPdf,
} from '../lib/libraryBookPdf';
import { useApp } from '../context/AppContext';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface PdfViewerState {
  title: string;
  arabicTitle?: string;
  mode: LibraryPdfMode;
  book: LibraryBook | null; // null = complete anthology of allBooks
  result: LibraryPdfResult;
}

export function LibraryView() {
  const { user, showToast } = useApp();
  const [category, setCategory] = useState<string>('All');
  const [languageFilter, setLanguageFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [openBook, setOpenBook] = useState<LibraryBook | null>(null);
  const [readerMode, setReaderMode] = useState<'ar' | 'both' | 'en'>('ar');
  const [remoteBooks, setRemoteBooks] = useState<LibraryBook[]>([]);
  const [fontSize, setFontSize] = useState(20);
  const [busyPdfId, setBusyPdfId] = useState<string | null>(null);
  const [pdfViewer, setPdfViewer] = useState<PdfViewerState | null>(null);
  const pdfViewerRef = useRef<PdfViewerState | null>(null);
  pdfViewerRef.current = pdfViewer;

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const s = localStorage.getItem('uc_saved_books');
      return s ? JSON.parse(s) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    return () => {
      pdfViewerRef.current?.result.revoke();
    };
  }, []);

  useEffect(() => {
    getDocs(query(collection(db, 'libraryCatalog'), limit(30)))
      .then((snap) => {
        const items: LibraryBook[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            title: String(d.title ?? ''),
            arabicTitle: d.arabicTitle ? String(d.arabicTitle) : undefined,
            author: String(d.author ?? ''),
            arabicAuthor: d.arabicAuthor ? String(d.arabicAuthor) : undefined,
            category: String(d.category ?? 'Islamic Education'),
            language: (d.language as LibraryBook['language']) || 'English',
            year: 'Added by Admin',
            pages: 0,
            license: String(d.license ?? 'Authorised'),
            attribution: String(d.attribution ?? ''),
            summary: String(d.summary ?? ''),
            arabicSummary: d.arabicSummary ? String(d.arabicSummary) : undefined,
            chapters: [
              {
                heading: 'Overview',
                arabicHeading: d.arabicTitle ? 'نظرة عامة' : undefined,
                content: String(d.summary ?? ''),
                arabicContent: d.arabicSummary ? String(d.arabicSummary) : undefined,
              },
            ],
          };
        });
        setRemoteBooks(items);
      })
      .catch(() => null);
  }, []);

  const allBooks = useMemo(() => [...remoteBooks, ...LIBRARY_BOOKS], [remoteBooks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rawQ = search.trim();
    return allBooks.filter((b) => {
      if (category !== 'All' && b.category !== category) return false;
      if (languageFilter !== 'All' && !b.language.toLowerCase().includes(languageFilter.toLowerCase())) return false;
      if (
        q &&
        !b.title.toLowerCase().includes(q) &&
        !b.author.toLowerCase().includes(q) &&
        !b.summary.toLowerCase().includes(q) &&
        !(b.arabicTitle?.includes(rawQ)) &&
        !(b.arabicAuthor?.includes(rawQ)) &&
        !(b.arabicSummary?.includes(rawQ))
      ) {
        return false;
      }
      return true;
    });
  }, [allBooks, category, languageFilter, search]);

  const closePdfViewer = useCallback(() => {
    setPdfViewer((prev) => {
      prev?.result.revoke();
      return null;
    });
  }, []);

  useEffect(() => {
    if (!openBook && !pdfViewer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pdfViewer) {
          closePdfViewer();
        } else {
          setOpenBook(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openBook, pdfViewer, closePdfViewer]);

  const toggleSave = (id: string) => {
    const next = savedIds.includes(id) ? savedIds.filter((x) => x !== id) : [...savedIds, id];
    setSavedIds(next);
    localStorage.setItem('uc_saved_books', JSON.stringify(next));
    showToast(savedIds.includes(id) ? 'Removed from saved books' : user ? 'Book saved' : 'Saved offline on this device');
  };

  const handleDownloadBookPdf = async (book: LibraryBook, mode: LibraryPdfMode = 'ar') => {
    if (busyPdfId) return;
    setBusyPdfId(book.id);
    try {
      const result = await generateLibraryArabicPdf(book, mode);
      result.download();
      result.revoke();
      showToast(
        mode === 'both'
          ? `Downloaded bilingual PDF (${result.pageCount} pages)`
          : `Downloaded Arabic PDF (${result.pageCount} pages)`
      );
    } catch {
      showToast('Unable to generate PDF. Please try again.');
    } finally {
      setBusyPdfId(null);
    }
  };

  const handleOpenBookPdf = async (book: LibraryBook, mode: LibraryPdfMode = 'ar') => {
    if (busyPdfId) return;
    setBusyPdfId(book.id);
    try {
      const result = await generateLibraryArabicPdf(book, mode);
      setPdfViewer((prev) => {
        prev?.result.revoke();
        return {
          title: book.title,
          arabicTitle: book.arabicTitle,
          mode,
          book,
          result,
        };
      });
    } catch {
      showToast('Unable to generate Arabic PDF preview.');
    } finally {
      setBusyPdfId(null);
    }
  };

  const handleDownloadAllPdf = async (mode: LibraryPdfMode = 'ar') => {
    if (busyPdfId) return;
    setBusyPdfId('__all__');
    try {
      const result = await generateAllLibraryBooksArabicPdf(allBooks, mode);
      result.download();
      result.revoke();
      showToast(`Downloaded Complete Arabic Library PDF (${allBooks.length} books, ${result.pageCount} pages)`);
    } catch {
      showToast('Unable to generate the complete library PDF.');
    } finally {
      setBusyPdfId(null);
    }
  };

  const handleOpenAllPdf = async (mode: LibraryPdfMode = 'ar') => {
    if (busyPdfId) return;
    setBusyPdfId('__all_preview__');
    try {
      const result = await generateAllLibraryBooksArabicPdf(allBooks, mode);
      setPdfViewer((prev) => {
        prev?.result.revoke();
        return {
          title: `Complete Islamic Book Library (${allBooks.length} Books)`,
          arabicTitle: 'المكتبة الإسلامية الكاملة',
          mode,
          book: null,
          result,
        };
      });
    } catch {
      showToast('Unable to generate the complete library PDF preview.');
    } finally {
      setBusyPdfId(null);
    }
  };

  const handleSwitchViewerMode = async (mode: LibraryPdfMode) => {
    if (!pdfViewer || pdfViewer.mode === mode || busyPdfId) return;
    if (pdfViewer.book) {
      await handleOpenBookPdf(pdfViewer.book, mode);
    } else {
      await handleOpenAllPdf(mode);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <div className="text-xs text-amber-200 font-semibold mb-1">
              {allBooks.length} Books · Arabic Text PDF Downloads · Public Domain & Openly Licensed
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">Islamic Book Library</h1>
            <p className="text-sm text-emerald-50/90 mt-1 max-w-2xl">
              Read and download every book in verified Arabic text PDF format — individually or as one complete bound collection, ready for offline study.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadAllPdf('ar')}
              disabled={busyPdfId !== null}
              className="px-4 py-2.5 rounded-xl bg-amber-300 text-[#063B25] hover:bg-amber-200 text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap transition-colors"
            >
              {busyPdfId === '__all__' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Download All Books (Arabic PDF)
            </button>
            <button
              type="button"
              onClick={() => handleOpenAllPdf('ar')}
              disabled={busyPdfId !== null}
              className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap transition-colors"
            >
              {busyPdfId === '__all_preview__' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              Preview All PDF
            </button>
          </div>
        </div>
      </section>

      {/* Featured Bundled Hausa Qur'an Mushaf PDF */}
      <section className="uc-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border uc-border">
        <div className="space-y-1 max-w-3xl">
          <div className="text-xs font-semibold uc-gold-text">
            Featured Full Mushaf PDF · {HAUSA_QURAN_MUSHAF_META.editionYear} · {HAUSA_QURAN_MUSHAF_META.totalPages} Pages
          </div>
          <h2 className="font-arabic text-xl md:text-2xl font-bold leading-loose" dir="rtl">
            القرآن الكريم وترجمة معانيه إلى اللغة الهوسية
          </h2>
          <p className="text-sm font-semibold">
            {HAUSA_QURAN_MUSHAF_META.titleHausa}
          </p>
          <p className="text-xs uc-text-muted">
            {HAUSA_QURAN_MUSHAF_META.publisher} · Translated by {HAUSA_QURAN_MUSHAF_META.translator}. {HAUSA_QURAN_MUSHAF_META.waqfNotice}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={HAUSA_QURAN_PDF_PATH}
            download="ummah-connect-holy-quran-arabic-hausa.pdf"
            className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF
          </a>
          <a
            href={`${HAUSA_QURAN_PDF_PATH}#page=9`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" /> Open Full PDF
          </a>
          <a
            href={HAUSA_QURAN_EXTERNAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" /> hausaquran.net
          </a>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="uc-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 uc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search books by title, author, or topic..."
              className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
            />
          </div>
          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="px-3 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border"
          >
            <option value="All">All Languages</option>
            <option value="Arabic">Arabic</option>
            <option value="Hausa">Hausa</option>
            <option value="English">English</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {BOOK_CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                category === c ? 'bg-[#0B5D3B] text-white' : 'uc-surface-alt uc-text-muted'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {/* Book Grid */}
      {filtered.length === 0 ? (
        <div className="uc-surface rounded-2xl p-10 text-center text-sm uc-text-muted">
          No books matched your filter. Try selecting "All" categories.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((book) => {
            const saved = savedIds.includes(book.id);
            const isGeneratingThis = busyPdfId === book.id;
            return (
              <article key={book.id} className="uc-surface rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs uc-text-muted mb-2">
                    <span className="font-semibold uc-gold-text">{book.category}</span>
                    <span>{book.language}</span>
                  </div>
                  {book.arabicTitle && (
                    <h3 className="font-arabic text-xl font-bold leading-loose text-right" dir="rtl">
                      {book.arabicTitle}
                    </h3>
                  )}
                  <h4 className={`${book.arabicTitle ? 'text-xs font-semibold uc-text-muted mt-0.5' : 'text-base font-bold leading-snug'}`}>
                    {book.title}
                  </h4>
                  {book.arabicAuthor ? (
                    <p className="font-arabic text-sm uc-text-muted mt-1 text-right" dir="rtl">
                      {book.arabicAuthor}
                    </p>
                  ) : (
                    <p className="text-xs uc-text-muted mt-1">{book.author} · {book.year}</p>
                  )}
                  {book.arabicSummary ? (
                    <p className="font-arabic text-base mt-3 leading-[2] text-right line-clamp-3" dir="rtl">
                      {book.arabicSummary}
                    </p>
                  ) : (
                    <p className="text-sm mt-3 leading-relaxed line-clamp-3">{book.summary}</p>
                  )}
                </div>
                <div className="mt-5 pt-4 border-t uc-border flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setReaderMode(book.chapters.some((c) => c.arabicContent) ? 'ar' : 'en');
                        setOpenBook(book);
                      }}
                      className="px-3.5 py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> Read
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadBookPdf(book, 'ar')}
                      disabled={busyPdfId !== null}
                      className="px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap hover:border-[#0B5D3B]"
                      title="Download this book as an Arabic PDF"
                    >
                      {isGeneratingThis ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      PDF عربي
                    </button>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenBookPdf(book, 'ar')}
                      disabled={busyPdfId !== null}
                      className="p-2 rounded-xl uc-surface-alt cursor-pointer uc-text-muted disabled:opacity-60"
                      aria-label={`Preview ${book.title} Arabic PDF`}
                      title="Preview Arabic PDF"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSave(book.id)}
                      className={`p-2 rounded-xl uc-surface-alt cursor-pointer ${saved ? 'text-amber-500' : 'uc-text-muted'}`}
                      aria-label="Save book"
                    >
                      <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reader Modal */}
      {openBook && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="uc-surface rounded-3xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="p-5 border-b uc-border space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setOpenBook(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg uc-surface-alt text-xs font-semibold cursor-pointer shrink-0"
                  style={{ color: 'var(--uc-primary)' }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadBookPdf(openBook, readerMode === 'both' ? 'both' : 'ar')
                    }
                    disabled={busyPdfId !== null}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg uc-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {busyPdfId === openBook.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    {readerMode === 'both' ? 'PDF (عربي + EN)' : 'PDF (عربي)'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenBookPdf(openBook, readerMode === 'both' ? 'both' : 'ar')
                    }
                    disabled={busyPdfId !== null}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg uc-surface-alt border uc-border text-xs font-semibold cursor-pointer disabled:opacity-60"
                    title="Preview PDF"
                    aria-label="Preview PDF"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setFontSize((s) => Math.max(14, s - 2))} className="w-8 h-8 rounded-lg uc-surface-alt text-sm font-bold cursor-pointer">A−</button>
                  <button onClick={() => setFontSize((s) => Math.min(34, s + 2))} className="w-8 h-8 rounded-lg uc-surface-alt text-sm font-bold cursor-pointer">A+</button>
                  <button onClick={() => setOpenBook(null)} className="p-2 rounded-lg uc-surface-alt cursor-pointer" aria-label="Close reader">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="text-xs uc-gold-text font-semibold">{openBook.category} · {openBook.language}</div>
                  {openBook.arabicTitle && (
                    <h2 className="font-arabic text-2xl font-bold leading-loose text-right mt-0.5" dir="rtl">
                      {openBook.arabicTitle}
                    </h2>
                  )}
                  <h3 className={openBook.arabicTitle ? 'text-xs font-semibold uc-text-muted' : 'text-xl font-bold mt-0.5'}>
                    {openBook.title}
                  </h3>
                  <p className="text-xs uc-text-muted mt-0.5">
                    {openBook.arabicAuthor ? `${openBook.arabicAuthor} · ` : ''}{openBook.author} · {openBook.license}
                  </p>
                </div>
                {openBook.chapters.some((c) => c.arabicContent) && (
                  <div className="flex items-center gap-1 p-1 rounded-xl uc-surface-alt shrink-0 self-start sm:self-end">
                    {(
                      [
                        ['ar', 'العربية'],
                        ['both', 'عربي + EN'],
                        ['en', 'EN'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setReaderMode(id)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          readerMode === id ? 'bg-[#0B5D3B] text-white' : 'uc-text-muted'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="p-6 overflow-y-auto space-y-6">
              {openBook.chapters.map((ch, idx) => (
                <section key={idx} className="space-y-3 pb-5 border-b uc-border last:border-b-0 last:pb-0">
                  {(readerMode === 'ar' || readerMode === 'both') && ch.arabicContent && (
                    <div dir="rtl" className="space-y-2 text-right">
                      {ch.arabicHeading && (
                        <h3 className="font-arabic font-bold text-xl uc-gold-text leading-loose">
                          {ch.arabicHeading}
                        </h3>
                      )}
                      <p
                        className="font-arabic whitespace-pre-line leading-[2.2]"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {ch.arabicContent}
                      </p>
                    </div>
                  )}
                  {(readerMode === 'en' || readerMode === 'both' || !ch.arabicContent) && (
                    <div className={readerMode === 'both' && ch.arabicContent ? 'pt-3 border-t uc-border space-y-1.5' : 'space-y-2'}>
                      <h3 className="font-bold text-base">{ch.heading}</h3>
                      <p className="whitespace-pre-line leading-relaxed text-sm md:text-base">{ch.content}</p>
                    </div>
                  )}
                </section>
              ))}
              <div className="text-xs uc-text-muted pt-4 border-t uc-border">
                Source Attribution: {openBook.attribution || openBook.license}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* In-App Arabic PDF Preview & Download Modal */}
      {pdfViewer && (
        <div className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-3 md:p-6">
          <div className="uc-surface rounded-3xl max-w-5xl w-full h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b uc-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={closePdfViewer}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg uc-surface-alt text-xs font-semibold cursor-pointer shrink-0"
                  style={{ color: 'var(--uc-primary)' }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <div className="min-w-0">
                  {pdfViewer.arabicTitle && (
                    <div className="font-arabic text-base font-bold leading-snug truncate" dir="rtl">
                      {pdfViewer.arabicTitle}
                    </div>
                  )}
                  <div className="text-xs uc-text-muted truncate">
                    {pdfViewer.title} · {pdfViewer.result.pageCount} pages
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 p-1 rounded-xl uc-surface-alt">
                  {(
                    [
                      ['ar', 'العربية'],
                      ['both', 'عربي + EN'],
                    ] as const
                  ).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      disabled={busyPdfId !== null}
                      onClick={() => handleSwitchViewerMode(code)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                        pdfViewer.mode === code ? 'bg-[#0B5D3B] text-white' : 'uc-text-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={pdfViewer.result.download}
                  className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={closePdfViewer}
                  className="p-2 rounded-xl uc-surface-alt cursor-pointer"
                  aria-label="Close PDF preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-neutral-800 relative">
              {busyPdfId && (
                <div className="absolute inset-0 z-10 bg-black/50 flex flex-col items-center justify-center gap-2 text-white text-sm">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>Rendering Arabic PDF...</span>
                </div>
              )}
              <iframe
                key={pdfViewer.result.blobUrl}
                src={pdfViewer.result.blobUrl}
                title={pdfViewer.title}
                className="w-full h-full border-0"
              />
            </div>
            <div className="px-4 py-2.5 border-t uc-border flex items-center justify-between text-[11px] uc-text-muted">
              <span>Offline Arabic PDF · Shaped right-to-left script with full diacritics</span>
              <span className="font-mono-num truncate ml-3">{pdfViewer.result.filename}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

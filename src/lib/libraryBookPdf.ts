import { jsPDF } from 'jspdf';
import { LibraryBook } from '../data/islamicContent';

export type LibraryPdfMode = 'ar' | 'both';

export interface LibraryPdfResult {
  blobUrl: string;
  filename: string;
  pageCount: number;
  download: () => void;
  revoke: () => void;
}

// A4 portrait at crisp print resolution (~150 DPI, fast client-side rendering)
const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 96;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const HEADER_Y = 78;
const BODY_TOP_Y = 148;
const BODY_BOTTOM_Y = PAGE_H - 132;
const FOOTER_Y = PAGE_H - 64;

const EMERALD = '#0B5D3B';
const EMERALD_DARK = '#063B25';
const GOLD = '#C99E38';
const GOLD_LIGHT = '#F6DC7D';
const INK = '#162920';
const MUTED = '#54685E';
const BORDER = '#D7E1DB';

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const ARABIC_FONT = '"Amiri", "Noto Naskh Arabic", "Scheherazade New", Georgia, serif';
const LATIN_FONT = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

function hasArabic(text: string): boolean {
  return ARABIC_RE.test(text);
}

function toArabicDigits(n: number | string): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(n).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

function sanitizeFilenamePart(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'book';
}

async function ensureFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.allSettled([
      document.fonts.load(`400 32px ${ARABIC_FONT}`),
      document.fonts.load(`700 40px ${ARABIC_FONT}`),
      document.fonts.load(`400 24px ${LATIN_FONT}`),
      document.fonts.load(`700 28px ${LATIN_FONT}`),
    ]);
    await document.fonts.ready;
  } catch {
    // Continue with system fallback fonts if font loading API rejects offline
  }
}

function createCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available for PDF rendering.');
  }
  return [canvas, ctx];
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  isRtl: boolean
): string[] {
  const out: string[] = [];
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  const paragraphs = text.split('\n');

  for (const rawPara of paragraphs) {
    const para = rawPara.trim();
    if (!para) {
      out.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
      } else {
        if (line) out.push(line);
        // Handle unusually long single tokens without infinite loop
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          line = chunk;
        } else {
          line = word;
        }
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCornerDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBookCoverCanvas(book: LibraryBook, mode: LibraryPdfMode): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas();

  // Deep emerald background gradient
  const grad = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H);
  grad.addColorStop(0, '#07452C');
  grad.addColorStop(0.55, EMERALD);
  grad.addColorStop(1, '#052E1E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Subtle decorative radial glow
  const glow = ctx.createRadialGradient(PAGE_W / 2, 540, 80, PAGE_W / 2, 540, 560);
  glow.addColorStop(0, 'rgba(246, 220, 125, 0.14)');
  glow.addColorStop(1, 'rgba(246, 220, 125, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Double gold frame
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.strokeRect(48, 48, PAGE_W - 96, PAGE_H - 96);
  ctx.lineWidth = 1.8;
  ctx.strokeRect(66, 66, PAGE_W - 132, PAGE_H - 132);

  drawCornerDiamond(ctx, 66, 66, 11);
  drawCornerDiamond(ctx, PAGE_W - 66, 66, 11);
  drawCornerDiamond(ctx, 66, PAGE_H - 66, 11);
  drawCornerDiamond(ctx, PAGE_W - 66, PAGE_H - 66, 11);

  // Header brand
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `700 32px ${ARABIC_FONT}`;
  ctx.fillText('مَكْتَبَةُ تَوَاصُلِ الأُمَّةِ الإِسْلَامِيَّةِ', PAGE_W / 2, 162);

  ctx.direction = 'ltr';
  ctx.font = `700 18px ${LATIN_FONT}`;
  ctx.fillStyle = 'rgba(246, 220, 125, 0.85)';
  ctx.fillText('UMMAH CONNECT  ·  ISLAMIC BOOK LIBRARY', PAGE_W / 2, 202);

  // Gold divider
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAGE_W / 2 - 200, 232);
  ctx.lineTo(PAGE_W / 2 + 200, 232);
  ctx.stroke();

  // Bismillah
  ctx.direction = 'rtl';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 44px ${ARABIC_FONT}`;
  ctx.fillText('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', PAGE_W / 2, 342);

  // Category pill
  const catLabel = mode === 'both' ? `${book.category}  ·  عربي + EN` : `${book.category}  ·  النسخة العربية`;
  ctx.font = `600 22px ${ARABIC_FONT}`;
  const pillW = Math.min(CONTENT_W, Math.max(300, ctx.measureText(catLabel).width + 64));
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  drawRoundedRect(ctx, PAGE_W / 2 - pillW / 2, 396, pillW, 52, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,220,125,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = GOLD_LIGHT;
  ctx.fillText(catLabel, PAGE_W / 2, 430);

  // Main Arabic Title
  const primaryTitle = book.arabicTitle || book.title;
  const primaryIsRtl = hasArabic(primaryTitle);
  let y = 576;
  ctx.fillStyle = '#FFFFFF';
  ctx.direction = primaryIsRtl ? 'rtl' : 'ltr';
  ctx.font = primaryIsRtl ? `700 66px ${ARABIC_FONT}` : `700 50px ${LATIN_FONT}`;
  const titleLines = wrapTextLines(ctx, primaryTitle, CONTENT_W - 80, primaryIsRtl);
  for (const line of titleLines) {
    ctx.fillText(line, PAGE_W / 2, y);
    y += primaryIsRtl ? 104 : 68;
  }

  // Secondary English subtitle
  if (book.arabicTitle && book.title) {
    ctx.direction = 'ltr';
    ctx.fillStyle = GOLD_LIGHT;
    ctx.font = `600 28px ${LATIN_FONT}`;
    const subLines = wrapTextLines(ctx, book.title, CONTENT_W - 100, false);
    y += 10;
    for (const line of subLines) {
      ctx.fillText(line, PAGE_W / 2, y);
      y += 40;
    }
  }

  // Author
  y += 28;
  ctx.strokeStyle = 'rgba(218, 178, 76, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAGE_W / 2 - 120, y);
  ctx.lineTo(PAGE_W / 2 + 120, y);
  ctx.stroke();
  y += 58;

  const authorText = book.arabicAuthor || book.author;
  const authorIsRtl = hasArabic(authorText);
  ctx.direction = authorIsRtl ? 'rtl' : 'ltr';
  ctx.fillStyle = '#EAF7F0';
  ctx.font = authorIsRtl ? `700 34px ${ARABIC_FONT}` : `600 26px ${LATIN_FONT}`;
  ctx.fillText(authorText, PAGE_W / 2, y);
  y += 44;

  if (book.arabicAuthor && book.author) {
    ctx.direction = 'ltr';
    ctx.fillStyle = 'rgba(234, 247, 240, 0.78)';
    ctx.font = `500 21px ${LATIN_FONT}`;
    ctx.fillText(book.author, PAGE_W / 2, y);
    y += 34;
  }

  // Summary translucent box
  const summaryText = book.arabicSummary || book.summary;
  const summaryIsRtl = hasArabic(summaryText);
  ctx.font = summaryIsRtl ? `400 29px ${ARABIC_FONT}` : `400 22px ${LATIN_FONT}`;
  const sumLines = wrapTextLines(ctx, summaryText, CONTENT_W - 140, summaryIsRtl);
  const boxH = Math.max(150, sumLines.length * (summaryIsRtl ? 52 : 34) + 64);
  const boxY = Math.min(PAGE_H - 420 - boxH / 2, Math.max(y + 44, 1020));

  ctx.fillStyle = 'rgba(6, 46, 30, 0.72)';
  drawRoundedRect(ctx, MARGIN_X + 20, boxY, CONTENT_W - 40, boxH, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(218, 178, 76, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#F2FBF6';
  ctx.direction = summaryIsRtl ? 'rtl' : 'ltr';
  let sy = boxY + (summaryIsRtl ? 58 : 48);
  for (const line of sumLines) {
    ctx.fillText(line, PAGE_W / 2, sy);
    sy += summaryIsRtl ? 52 : 34;
  }

  // Footer metadata box
  const footBoxY = PAGE_H - 270;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  drawRoundedRect(ctx, MARGIN_X + 20, footBoxY, CONTENT_W - 40, 128, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,220,125,0.38)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `700 25px ${ARABIC_FONT}`;
  ctx.fillText(
    `عدد الفصول: ${toArabicDigits(book.chapters.length)}   ·   ${book.year}`,
    PAGE_W / 2,
    footBoxY + 50
  );

  ctx.direction = 'ltr';
  ctx.fillStyle = 'rgba(234,247,240,0.88)';
  ctx.font = `500 18px ${LATIN_FONT}`;
  ctx.fillText(`${book.license}  ·  Offline Downloadable Arabic Edition`, PAGE_W / 2, footBoxY + 94);

  ctx.direction = 'rtl';
  ctx.fillStyle = 'rgba(246,220,125,0.8)';
  ctx.font = `400 22px ${ARABIC_FONT}`;
  ctx.fillText('تم الإنشاء للعرض والقراءة دون اتصال عبر منصة تواصل الأمة', PAGE_W / 2, PAGE_H - 96);

  return canvas;
}

function drawLibraryAnthologyCoverCanvas(books: LibraryBook[], mode: LibraryPdfMode): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas();

  const grad = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H);
  grad.addColorStop(0, '#052E1E');
  grad.addColorStop(0.5, EMERALD);
  grad.addColorStop(1, '#07452C');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, PAGE_W - 96, PAGE_H - 96);
  ctx.lineWidth = 2;
  ctx.strokeRect(68, 68, PAGE_W - 136, PAGE_H - 136);

  drawCornerDiamond(ctx, 68, 68, 12);
  drawCornerDiamond(ctx, PAGE_W - 68, 68, 12);
  drawCornerDiamond(ctx, 68, PAGE_H - 68, 12);
  drawCornerDiamond(ctx, PAGE_W - 68, PAGE_H - 68, 12);

  ctx.textAlign = 'center';
  ctx.direction = 'ltr';
  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `700 22px ${LATIN_FONT}`;
  ctx.fillText('UMMAH CONNECT  ·  COMPLETE ISLAMIC LIBRARY', PAGE_W / 2, 180);

  ctx.direction = 'rtl';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 46px ${ARABIC_FONT}`;
  ctx.fillText('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', PAGE_W / 2, 290);

  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(PAGE_W / 2 - 220, 336);
  ctx.lineTo(PAGE_W / 2 + 220, 336);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 72px ${ARABIC_FONT}`;
  ctx.fillText('الْمَكْتَبَةُ الإِسْلَامِيَّةُ الْكَامِلَةُ', PAGE_W / 2, 470);

  ctx.fillStyle = GOLD_LIGHT;
  ctx.font = `700 38px ${ARABIC_FONT}`;
  ctx.fillText(
    mode === 'both' ? 'نسخة جامعة (عربي + إنجليزي)' : 'النسخة الجامعة الكاملة بالنص العربي',
    PAGE_W / 2,
    546
  );

  ctx.direction = 'ltr';
  ctx.fillStyle = 'rgba(234,247,240,0.88)';
  ctx.font = `600 24px ${LATIN_FONT}`;
  ctx.fillText(
    `Complete Arabic PDF Collection — ${books.length} Verified Books`,
    PAGE_W / 2,
    610
  );

  // List of included books on cover
  const listY = 696;
  const maxShow = Math.min(books.length, 12);
  const colH = 620;
  ctx.fillStyle = 'rgba(6, 46, 30, 0.72)';
  drawRoundedRect(ctx, MARGIN_X + 20, listY, CONTENT_W - 40, colH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(218, 178, 76, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let iy = listY + 60;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  const rowStep = Math.min(54, Math.floor((colH - 76) / Math.max(1, maxShow)));
  for (let i = 0; i < maxShow; i++) {
    const b = books[i];
    ctx.fillStyle = GOLD_LIGHT;
    ctx.font = `700 26px ${ARABIC_FONT}`;
    ctx.fillText(`${toArabicDigits(i + 1)}.`, PAGE_W - MARGIN_X - 60, iy);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 26px ${ARABIC_FONT}`;
    const lineTitle = b.arabicTitle || b.title;
    ctx.fillText(lineTitle.slice(0, 48), PAGE_W - MARGIN_X - 108, iy);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(246,220,125,0.8)';
    ctx.font = `400 21px ${ARABIC_FONT}`;
    ctx.fillText(b.category, MARGIN_X + 60, iy);
    ctx.textAlign = 'right';
    iy += rowStep;
  }

  if (books.length > maxShow) {
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD_LIGHT;
    ctx.font = `600 22px ${ARABIC_FONT}`;
    ctx.fillText(
      `+ ${toArabicDigits(books.length - maxShow)} كتب إضافية في الفهرس الداخلي`,
      PAGE_W / 2,
      listY + colH - 26
    );
  }

  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillStyle = 'rgba(246,220,125,0.85)';
  ctx.font = `400 24px ${ARABIC_FONT}`;
  ctx.fillText('مكتبة رقمية موثقة ومجانية لطلبة العلم — منصة تواصل الأمة', PAGE_W / 2, PAGE_H - 120);

  return canvas;
}

function paintRunningChrome(
  ctx: CanvasRenderingContext2D,
  headerRight: string,
  headerLeft: string
) {
  // Crisp parchment-white paper surface
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Subtle side hairline border
  ctx.strokeStyle = '#EAE3D2';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, PAGE_W - 64, PAGE_H - 64);

  // Running Header
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = EMERALD;
  ctx.font = `700 22px ${ARABIC_FONT}`;
  ctx.fillText(headerRight.slice(0, 56), PAGE_W - MARGIN_X, HEADER_Y);

  ctx.direction = hasArabic(headerLeft) ? 'rtl' : 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = hasArabic(headerLeft) ? `600 20px ${ARABIC_FONT}` : `600 16px ${LATIN_FONT}`;
  ctx.fillText(headerLeft.slice(0, 46), MARGIN_X, HEADER_Y);

  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, HEADER_Y + 24);
  ctx.lineTo(PAGE_W - MARGIN_X, HEADER_Y + 24);
  ctx.stroke();

  // Footer line
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, FOOTER_Y - 34);
  ctx.lineTo(PAGE_W - MARGIN_X, FOOTER_Y - 34);
  ctx.stroke();
}

function stampPageFooter(
  canvas: HTMLCanvasElement,
  pageNumber: number,
  totalPages: number,
  attributionShort: string
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = EMERALD;
  ctx.font = `700 21px ${ARABIC_FONT}`;
  ctx.fillText(
    `صفحة ${toArabicDigits(pageNumber)} من ${toArabicDigits(totalPages)}`,
    PAGE_W - MARGIN_X,
    FOOTER_Y
  );

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = `500 15px ${LATIN_FONT}`;
  ctx.fillText(attributionShort.slice(0, 72), MARGIN_X, FOOTER_Y);
}

interface ContentPageBuildResult {
  canvases: HTMLCanvasElement[];
  chapterStartOffsets: { heading: string; subHeading?: string; pageOffset: number }[];
}

function renderBookBodyPages(
  book: LibraryBook,
  mode: LibraryPdfMode,
  showBookTitleBanner: boolean
): ContentPageBuildResult {
  const canvases: HTMLCanvasElement[] = [];
  const chapterStartOffsets: { heading: string; subHeading?: string; pageOffset: number }[] = [];

  const headerRight = book.arabicTitle || book.title;
  const headerLeft = 'مكتبة تواصل الأمة';

  const firstPage = createCanvas();
  let ctx: CanvasRenderingContext2D = firstPage[1];
  paintRunningChrome(ctx, headerRight, headerLeft);
  canvases.push(firstPage[0]);
  let y = BODY_TOP_Y;

  const startPage = () => {
    const [c, context] = createCanvas();
    paintRunningChrome(context, headerRight, headerLeft);
    canvases.push(c);
    ctx = context;
    y = BODY_TOP_Y;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > BODY_BOTTOM_Y) {
      startPage();
    }
  };

  // Optional book opener banner when inside multi-book anthology PDF
  if (showBookTitleBanner) {
    const titleText = book.arabicTitle || book.title;
    const isRtl = hasArabic(titleText);
    const bannerH = book.arabicTitle && book.title ? 172 : 128;

    ctx.fillStyle = EMERALD_DARK;
    drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, bannerH, 16);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.fillStyle = GOLD_LIGHT;
    ctx.font = `600 21px ${ARABIC_FONT}`;
    ctx.fillText(`${book.category}  ·  ${book.arabicAuthor || book.author}`, PAGE_W / 2, y + 42);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = isRtl ? `700 44px ${ARABIC_FONT}` : `700 32px ${LATIN_FONT}`;
    ctx.fillText(titleText.slice(0, 52), PAGE_W / 2, y + 104);

    if (book.arabicTitle && book.title) {
      ctx.direction = 'ltr';
      ctx.fillStyle = 'rgba(246, 220, 125, 0.9)';
      ctx.font = `500 19px ${LATIN_FONT}`;
      ctx.fillText(book.title.slice(0, 74), PAGE_W / 2, y + 144);
    }

    y += bannerH + 34;

    if (book.arabicSummary || book.summary) {
      const sum = book.arabicSummary || book.summary;
      const sRtl = hasArabic(sum);
      ctx.font = sRtl ? `400 28px ${ARABIC_FONT}` : `400 20px ${LATIN_FONT}`;
      ctx.fillStyle = MUTED;
      ctx.textAlign = sRtl ? 'right' : 'left';
      ctx.direction = sRtl ? 'rtl' : 'ltr';
      const lines = wrapTextLines(ctx, sum, CONTENT_W - 20, sRtl);
      for (const l of lines) {
        ensureSpace(50);
        ctx.fillText(l, sRtl ? PAGE_W - MARGIN_X - 10 : MARGIN_X + 10, y);
        y += sRtl ? 48 : 30;
      }
      y += 20;
    }
  }

  book.chapters.forEach((ch, idx) => {
    const chArabic = ch.arabicContent?.trim();
    const chHeading = ch.arabicHeading || ch.heading;
    const headingIsRtl = hasArabic(chHeading);

    // Ensure enough room for chapter header + first couple of lines
    ensureSpace(190);

    // Record TOC offset relative to this book's body pages (0-indexed)
    chapterStartOffsets.push({
      heading: chHeading,
      subHeading: mode === 'both' && ch.arabicHeading ? ch.heading : undefined,
      pageOffset: canvases.length - 1,
    });

    // Emerald chapter header strip
    const stripH = 88;
    ctx.fillStyle = '#EEF5F1';
    drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, stripH, 12);
    ctx.fill();
    ctx.fillStyle = EMERALD;
    drawRoundedRect(ctx, PAGE_W - MARGIN_X - 12, y, 12, stripH, 6);
    ctx.fill();

    // Number badge
    ctx.textAlign = 'right';
    ctx.direction = 'rtl';
    ctx.fillStyle = GOLD;
    ctx.font = `700 21px ${ARABIC_FONT}`;
    ctx.fillText(`المبحث ${toArabicDigits(idx + 1)}`, PAGE_W - MARGIN_X - 32, y + 32);

    ctx.fillStyle = EMERALD_DARK;
    ctx.font = headingIsRtl ? `700 32px ${ARABIC_FONT}` : `700 24px ${LATIN_FONT}`;
    ctx.direction = headingIsRtl ? 'rtl' : 'ltr';
    ctx.textAlign = headingIsRtl ? 'right' : 'left';
    const headingX = headingIsRtl ? PAGE_W - MARGIN_X - 32 : MARGIN_X + 24;
    ctx.fillText(chHeading.slice(0, 62), headingX, y + 70);

    y += stripH + 40;

    // Arabic body content (primary)
    const primaryBody = chArabic || ch.content;
    const bodyIsRtl = hasArabic(primaryBody);
    const bodyFontSize = bodyIsRtl ? 34 : 23;
    const lineHeight = bodyIsRtl ? 64 : 38;

    ctx.font = bodyIsRtl ? `400 ${bodyFontSize}px ${ARABIC_FONT}` : `400 ${bodyFontSize}px ${LATIN_FONT}`;
    ctx.fillStyle = INK;
    ctx.direction = bodyIsRtl ? 'rtl' : 'ltr';
    ctx.textAlign = bodyIsRtl ? 'right' : 'left';

    const bodyLines = wrapTextLines(ctx, primaryBody, CONTENT_W - 12, bodyIsRtl);
    for (const line of bodyLines) {
      if (line === '') {
        y += Math.round(lineHeight * 0.45);
        continue;
      }
      ensureSpace(lineHeight + 8);
      ctx.font = bodyIsRtl ? `400 ${bodyFontSize}px ${ARABIC_FONT}` : `400 ${bodyFontSize}px ${LATIN_FONT}`;
      ctx.fillStyle = INK;
      ctx.direction = bodyIsRtl ? 'rtl' : 'ltr';
      ctx.textAlign = bodyIsRtl ? 'right' : 'left';
      ctx.fillText(line, bodyIsRtl ? PAGE_W - MARGIN_X : MARGIN_X, y);
      y += lineHeight;
    }

    // Optional English translation section when bilingual mode is selected
    if (mode === 'both' && chArabic && ch.content?.trim()) {
      ensureSpace(90);
      y += 14;
      ctx.strokeStyle = BORDER;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y);
      ctx.lineTo(PAGE_W - MARGIN_X, y);
      ctx.stroke();
      y += 38;

      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = EMERALD;
      ctx.font = `700 22px ${LATIN_FONT}`;
      ctx.fillText(ch.heading, MARGIN_X, y);
      y += 36;

      ctx.fillStyle = '#33483E';
      ctx.font = `400 21px ${LATIN_FONT}`;
      const enLines = wrapTextLines(ctx, ch.content, CONTENT_W - 12, false);
      for (const el of enLines) {
        if (el === '') {
          y += 16;
          continue;
        }
        ensureSpace(40);
        ctx.direction = 'ltr';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#33483E';
        ctx.font = `400 21px ${LATIN_FONT}`;
        ctx.fillText(el, MARGIN_X, y);
        y += 34;
      }
    }

    y += 42;
  });

  // Attribution / Source block at end of book
  ensureSpace(120);
  ctx.fillStyle = '#F7F3E9';
  drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 92, 12);
  ctx.fill();
  ctx.strokeStyle = '#DFD4B8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = EMERALD;
  ctx.font = `700 22px ${ARABIC_FONT}`;
  ctx.fillText('المصدر والتوثيق والترخيص:', PAGE_W - MARGIN_X - 24, y + 36);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = `500 17px ${LATIN_FONT}`;
  ctx.fillText(
    `${book.attribution || book.license}  ·  ${book.license}`.slice(0, 92),
    MARGIN_X + 24,
    y + 68
  );

  return { canvases, chapterStartOffsets };
}

function drawTocCanvases(
  titleAr: string,
  subtitleEn: string,
  entries: { label: string; subLabel?: string; pageNumber: number }[],
  headerRight: string
): HTMLCanvasElement[] {
  const canvases: HTMLCanvasElement[] = [];
  let [canvas, ctx] = createCanvas();
  paintRunningChrome(ctx, headerRight, 'فهرس المحتويات');
  canvases.push(canvas);

  let y = BODY_TOP_Y + 12;

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = EMERALD_DARK;
  ctx.font = `700 44px ${ARABIC_FONT}`;
  ctx.fillText(titleAr, PAGE_W - MARGIN_X, y + 26);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = `600 18px ${LATIN_FONT}`;
  ctx.fillText(subtitleEn, MARGIN_X, y + 26);

  y += 58;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();
  y += 52;

  entries.forEach((entry, idx) => {
    const rowH = entry.subLabel ? 86 : 62;
    if (y + rowH > BODY_BOTTOM_Y) {
      [canvas, ctx] = createCanvas();
      paintRunningChrome(ctx, headerRight, 'فهرس المحتويات (تابع)');
      canvases.push(canvas);
      y = BODY_TOP_Y + 24;
    }

    // Alternating subtle row tint
    if (idx % 2 === 0) {
      ctx.fillStyle = 'rgba(11, 93, 59, 0.035)';
      drawRoundedRect(ctx, MARGIN_X, y - 34, CONTENT_W, rowH - 8, 8);
      ctx.fill();
    }

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = GOLD;
    ctx.font = `700 25px ${ARABIC_FONT}`;
    ctx.fillText(`${toArabicDigits(idx + 1)}.`, PAGE_W - MARGIN_X - 18, y + 2);

    ctx.fillStyle = INK;
    ctx.font = hasArabic(entry.label) ? `700 27px ${ARABIC_FONT}` : `600 21px ${LATIN_FONT}`;
    ctx.fillText(entry.label.slice(0, 56), PAGE_W - MARGIN_X - 66, y + 2);

    ctx.direction = 'rtl';
    ctx.textAlign = 'left';
    ctx.fillStyle = EMERALD;
    ctx.font = `700 25px ${ARABIC_FONT}`;
    ctx.fillText(toArabicDigits(entry.pageNumber), MARGIN_X + 20, y + 2);

    if (entry.subLabel) {
      ctx.direction = 'ltr';
      ctx.textAlign = 'right';
      ctx.fillStyle = MUTED;
      ctx.font = `400 16px ${LATIN_FONT}`;
      ctx.fillText(entry.subLabel.slice(0, 72), PAGE_W - MARGIN_X - 66, y + 32);
    }

    y += rowH;
  });

  return canvases;
}

function assemblePdfFromCanvases(
  allCanvases: HTMLCanvasElement[],
  filename: string
): LibraryPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pdfW = doc.internal.pageSize.getWidth();
  const pdfH = doc.internal.pageSize.getHeight();

  allCanvases.forEach((canvas, idx) => {
    if (idx > 0) doc.addPage();
    const imgData = canvas.toDataURL('image/jpeg', idx === 0 ? 0.93 : 0.89);
    doc.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });

  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  return {
    blobUrl,
    filename,
    pageCount: allCanvases.length,
    download: () => {
      doc.save(filename);
    },
    revoke: () => {
      URL.revokeObjectURL(blobUrl);
    },
  };
}

/**
 * Generates a print-ready, RTL-shaped Arabic (or Arabic + English bilingual)
 * PDF for any Library book using Canvas font shaping so every Arabic letter
 * and harakah renders accurately offline.
 */
export async function generateLibraryArabicPdf(
  book: LibraryBook,
  mode: LibraryPdfMode = 'ar'
): Promise<LibraryPdfResult> {
  await ensureFontsLoaded();

  const coverCanvas = drawBookCoverCanvas(book, mode);
  const bodyResult = renderBookBodyPages(book, mode, false);

  // Build TOC once to know how many TOC pages there are, then stamp accurate page numbers
  const tentativeEntries = bodyResult.chapterStartOffsets.map((c) => ({
    label: c.heading,
    subLabel: c.subHeading,
    pageNumber: 0,
  }));
  const tocPageCount = drawTocCanvases(
    'فهرس المحتويات',
    'TABLE OF CONTENTS',
    tentativeEntries,
    book.arabicTitle || book.title
  ).length;

  const firstBodyPageNumber = 1 + tocPageCount + 1; // 1-based page number after cover + TOC
  const resolvedEntries = bodyResult.chapterStartOffsets.map((c) => ({
    label: c.heading,
    subLabel: c.subHeading,
    pageNumber: firstBodyPageNumber + c.pageOffset,
  }));

  const tocCanvases = drawTocCanvases(
    'فهرس المحتويات',
    'TABLE OF CONTENTS',
    resolvedEntries,
    book.arabicTitle || book.title
  );

  const allCanvases = [coverCanvas, ...tocCanvases, ...bodyResult.canvases];
  const totalPages = allCanvases.length;

  for (let i = 1; i < totalPages; i++) {
    stampPageFooter(
      allCanvases[i],
      i + 1,
      totalPages,
      `UMMAH CONNECT · ${book.title} · ${book.license}`
    );
  }

  const suffix = mode === 'both' ? 'arabic-english' : 'arabic';
  const filename = `ummah-connect-${sanitizeFilenamePart(book.id)}-${suffix}.pdf`;
  return assemblePdfFromCanvases(allCanvases, filename);
}

/**
 * Combines ALL library books into a single beautifully bound downloadable
 * Arabic (or Arabic + English) anthology PDF with a master cover & index.
 */
export async function generateAllLibraryBooksArabicPdf(
  books: LibraryBook[],
  mode: LibraryPdfMode = 'ar'
): Promise<LibraryPdfResult> {
  await ensureFontsLoaded();

  const coverCanvas = drawLibraryAnthologyCoverCanvas(books, mode);
  const bookBodySets = books.map((book) => ({
    book,
    result: renderBookBodyPages(book, mode, true),
  }));

  const tentativeEntries = bookBodySets.map(({ book }) => ({
    label: book.arabicTitle || book.title,
    subLabel: `${book.title} · ${book.category}`,
    pageNumber: 0,
  }));
  const tocPageCount = drawTocCanvases(
    'فهرس كتب المكتبة',
    `COMPLETE LIBRARY INDEX (${books.length} BOOKS)`,
    tentativeEntries,
    'المكتبة الإسلامية الكاملة'
  ).length;

  let runningPage = 1 + tocPageCount + 1;
  const resolvedEntries = bookBodySets.map(({ book, result }) => {
    const startPage = runningPage;
    runningPage += result.canvases.length;
    return {
      label: book.arabicTitle || book.title,
      subLabel: `${book.title} · ${book.category}`,
      pageNumber: startPage,
    };
  });

  const tocCanvases = drawTocCanvases(
    'فهرس كتب المكتبة',
    `COMPLETE LIBRARY INDEX (${books.length} BOOKS)`,
    resolvedEntries,
    'المكتبة الإسلامية الكاملة'
  );

  const allCanvases = [
    coverCanvas,
    ...tocCanvases,
    ...bookBodySets.flatMap((s) => s.result.canvases),
  ];
  const totalPages = allCanvases.length;

  for (let i = 1; i < totalPages; i++) {
    stampPageFooter(
      allCanvases[i],
      i + 1,
      totalPages,
      'UMMAH CONNECT · Complete Arabic Islamic Book Library'
    );
  }

  const suffix = mode === 'both' ? 'bilingual' : 'arabic';
  const filename = `ummah-connect-complete-library-${suffix}.pdf`;
  return assemblePdfFromCanvases(allCanvases, filename);
}

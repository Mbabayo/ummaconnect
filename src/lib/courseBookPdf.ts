import { jsPDF } from 'jspdf';
import { IslamicCourse } from '../data/expansionContent';

export type CourseBookLanguage = 'en' | 'ha' | 'both';

/**
 * Standard PDF built-in Helvetica does not contain Hausa hooked glyphs
 * (ɓ, ɗ, ƙ, ƴ) or typographic punctuation. Convert them cleanly for PDF text
 * while keeping authentic Hausa orthography inside DOM and Canvas views.
 */
function sanitizeForPdf(text: string): string {
  return text
    .replace(/ɓ/g, 'b')
    .replace(/Ɓ/g, 'B')
    .replace(/ɗ/g, 'd')
    .replace(/Ɗ/g, 'D')
    .replace(/ƙ/g, 'k')
    .replace(/Ƙ/g, 'K')
    .replace(/ƴ/g, 'y')
    .replace(/Ƴ/g, 'Y')
    .replace(/ʼ|’|‘/g, "'")
    .replace(/“|”/g, '"')
    .replace(/—|–/g, '-')
    .replace(/…/g, '...')
    .replace(/ﷺ/g, '(SAW)')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

export interface GeneratedPdfResult {
  blobUrl: string;
  filename: string;
  download: () => void;
}

export function generateCourseBookPdf(
  course: IslamicCourse,
  language: CourseBookLanguage
): GeneratedPdfResult {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageW - margin * 2;

  const langLabel =
    language === 'ha'
      ? 'Hausa Edition (Bugun Hausa)'
      : language === 'both'
      ? 'Bilingual Edition (English & Hausa)'
      : 'English Edition';

  // ---- COVER PAGE ----
  doc.setFillColor(11, 93, 59);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Gold ornamental double border
  doc.setDrawColor(218, 178, 76);
  doc.setLineWidth(1.4);
  doc.rect(10, 10, pageW - 20, pageH - 20);
  doc.setLineWidth(0.4);
  doc.rect(13.5, 13.5, pageW - 27, pageH - 27);

  // Header badge
  doc.setTextColor(246, 220, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('UMMAH CONNECT  |  ISLAMIC STUDIES TEXTBOOK', pageW / 2, 34, { align: 'center' });

  doc.setDrawColor(218, 178, 76);
  doc.line(pageW / 2 - 42, 40, pageW / 2 + 42, 40);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'normal');
  doc.text(`Discipline: ${course.discipline}   |   Level: ${course.level}`, pageW / 2, 54, {
    align: 'center',
  });

  // Main Book Title
  let coverY = 88;
  doc.setFont('helvetica', 'bold');
  if (language === 'en' || language === 'both') {
    doc.setFontSize(26);
    const titleLines = doc.splitTextToSize(sanitizeForPdf(course.title), contentW - 14);
    doc.text(titleLines, pageW / 2, coverY, { align: 'center' });
    coverY += titleLines.length * 11 + 6;
  }
  if (language === 'ha' || language === 'both') {
    doc.setFontSize(language === 'both' ? 18 : 25);
    doc.setTextColor(246, 220, 125);
    const haTitleLines = doc.splitTextToSize(sanitizeForPdf(course.titleHa), contentW - 14);
    doc.text(haTitleLines, pageW / 2, coverY, { align: 'center' });
    coverY += haTitleLines.length * 9 + 10;
  }

  doc.setTextColor(232, 245, 238);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  const coverDesc =
    language === 'ha'
      ? course.descriptionHa
      : course.description;
  const descLines = doc.splitTextToSize(sanitizeForPdf(coverDesc), contentW - 24);
  doc.text(descLines, pageW / 2, Math.max(coverY + 4, 134), { align: 'center' });

  // Cover metadata footer card
  doc.setFillColor(7, 68, 43);
  doc.roundedRect(24, pageH - 86, pageW - 48, 46, 3, 3, 'F');
  doc.setDrawColor(218, 178, 76);
  doc.setLineWidth(0.5);
  doc.roundedRect(24, pageH - 86, pageW - 48, 46, 3, 3, 'S');

  doc.setTextColor(246, 220, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(langLabel.toUpperCase(), pageW / 2, pageH - 73, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(sanitizeForPdf(`Author / Compiler: ${course.bookAuthor}`), pageW / 2, pageH - 63, { align: 'center' });
  doc.text(sanitizeForPdf(`${course.bookEdition}  |  ${course.lessons.length} Chapters  |  ${course.quiz.length} Review Questions`), pageW / 2, pageH - 54, { align: 'center' });
  doc.text(`Estimated Study Time: ${course.estimatedTime}`, pageW / 2, pageH - 46, { align: 'center' });

  doc.setTextColor(210, 232, 221);
  doc.setFontSize(9);
  doc.text('Generated offline by UMMAH CONNECT Learning Academy', pageW / 2, pageH - 22, { align: 'center' });

  // ---- CONTENT HELPERS ----
  let y = 24;

  const startNewPage = () => {
    doc.addPage();
    y = 24;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 20) {
      startNewPage();
    }
  };

  const drawParagraph = (text: string, fontSize = 10.5, isItalic = false, color: [number, number, number] = [28, 38, 33]) => {
    const clean = sanitizeForPdf(text);
    doc.setFont('helvetica', isItalic ? 'italic' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(clean, contentW);
    for (const line of lines) {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += fontSize * 0.48;
    }
    y += 3;
  };

  const drawSubHeading = (label: string, accent: [number, number, number] = [11, 93, 59]) => {
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(accent[0], accent[1], accent[2]);
    const lines = doc.splitTextToSize(sanitizeForPdf(label), contentW);
    doc.text(lines, margin, y);
    y += lines.length * 5.2 + 1.5;
  };

  const drawDivider = () => {
    ensureSpace(6);
    doc.setDrawColor(210, 222, 215);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageW - margin, y);
    y += 5;
  };

  // ---- TABLE OF CONTENTS & INTRODUCTION ----
  startNewPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(11, 93, 59);
  doc.text(language === 'ha' ? 'Abubuwan da Ke Ciki (Contents)' : 'Table of Contents', margin, y);
  y += 8;
  drawDivider();

  course.lessons.forEach((lesson, idx) => {
    ensureSpace(8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(28, 38, 33);
    const chapterTitle =
      language === 'ha'
        ? `${idx + 1}. ${lesson.titleHa}`
        : language === 'both'
        ? `${idx + 1}. ${lesson.title} / ${lesson.titleHa}`
        : `${idx + 1}. ${lesson.title}`;
    const wrapped = doc.splitTextToSize(sanitizeForPdf(chapterTitle), contentW - 22);
    doc.text(wrapped, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(95, 110, 102);
    doc.text(lesson.duration, pageW - margin, y, { align: 'right' });
    y += wrapped.length * 5 + 2;
  });

  ensureSpace(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(28, 38, 33);
  doc.text(
    language === 'ha'
      ? `Tambayoyin Gwaji (${course.quiz.length} MCQs)`
      : `Course Review & Multiple-Choice Questions (${course.quiz.length} MCQs)`,
    margin,
    y
  );
  y += 10;

  // Introduction
  doc.setFillColor(238, 245, 240);
  doc.rect(margin, y - 4, contentW, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(11, 93, 59);
  doc.text(language === 'ha' ? 'Gabatarwa (Introduction)' : 'Introduction', margin + 3, y + 3);
  y += 12;

  if (language === 'en' || language === 'both') {
    if (language === 'both') drawSubHeading('English', [150, 112, 22]);
    for (const para of course.bookIntroEn.split('\n\n')) {
      drawParagraph(para);
    }
  }
  if (language === 'ha' || language === 'both') {
    if (language === 'both') drawSubHeading('Hausa', [150, 112, 22]);
    for (const para of course.bookIntroHa.split('\n\n')) {
      drawParagraph(para);
    }
  }

  // ---- CHAPTERS / LESSONS ----
  course.lessons.forEach((lesson, idx) => {
    startNewPage();
    doc.setFillColor(11, 93, 59);
    doc.roundedRect(margin, y - 5, contentW, 18, 2, 2, 'F');
    doc.setTextColor(246, 220, 125);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(
      language === 'ha'
        ? `BABI NA ${idx + 1}  |  ${lesson.duration}`
        : `CHAPTER ${idx + 1}  |  ${lesson.duration}`,
      margin + 4,
      y + 1
    );
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13.5);
    const chHeading =
      language === 'ha' ? lesson.titleHa : lesson.title;
    doc.text(sanitizeForPdf(chHeading).slice(0, 74), margin + 4, y + 9);
    y += 20;

    if (language === 'both') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(150, 112, 22);
      doc.text(sanitizeForPdf(lesson.titleHa), margin, y);
      y += 7;
    }

    if (language === 'en' || language === 'both') {
      if (language === 'both') drawSubHeading('English Reading', [11, 93, 59]);
      drawParagraph(lesson.summary, 10.5, true, [45, 72, 58]);
      for (const para of lesson.bodyEn) {
        drawParagraph(para, 10.5);
      }
      drawSubHeading(language === 'both' ? 'Key Takeaways (EN)' : 'Key Takeaways', [150, 112, 22]);
      for (const pt of lesson.keyPoints) {
        drawParagraph(`- ${pt}`, 10);
      }
    }

    if (language === 'ha' || language === 'both') {
      if (language === 'both') drawDivider();
      if (language === 'both') drawSubHeading('Karatun Hausa', [11, 93, 59]);
      drawParagraph(lesson.summaryHa, 10.5, true, [45, 72, 58]);
      for (const para of lesson.bodyHa) {
        drawParagraph(para, 10.5);
      }
      drawSubHeading(language === 'both' ? 'Muhimman Darussa (HA)' : 'Muhimman Darussa', [150, 112, 22]);
      for (const pt of lesson.keyPointsHa) {
        drawParagraph(`- ${pt}`, 10);
      }
    }

    drawDivider();
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(90, 105, 96);
    doc.text(
      sanitizeForPdf(`${language === 'ha' ? 'Madogara' : 'Primary Reference'}: ${lesson.reference}`),
      margin,
      y
    );
    y += 6;
  });

  // ---- CONCLUSION ----
  startNewPage();
  doc.setFillColor(238, 245, 240);
  doc.rect(margin, y - 4, contentW, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(11, 93, 59);
  doc.text(language === 'ha' ? 'Kammalawa (Conclusion)' : 'Conclusion & Action Steps', margin + 3, y + 3);
  y += 12;

  if (language === 'en' || language === 'both') {
    if (language === 'both') drawSubHeading('English', [150, 112, 22]);
    drawParagraph(course.bookConclusionEn);
  }
  if (language === 'ha' || language === 'both') {
    if (language === 'both') drawSubHeading('Hausa', [150, 112, 22]);
    drawParagraph(course.bookConclusionHa);
  }

  // ---- PRACTICE QUIZ SECTION ----
  y += 4;
  drawDivider();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(11, 93, 59);
  doc.text(
    language === 'ha'
      ? 'Tambayoyin Gwaji (Multiple-Choice Review)'
      : 'Multiple-Choice Review Questions',
    margin,
    y
  );
  y += 8;

  course.quiz.forEach((q, qi) => {
    ensureSpace(26);
    const qText = language === 'ha' ? q.questionHa : q.question;
    drawSubHeading(`${qi + 1}. ${qText}`, [22, 42, 32]);
    const opts = language === 'ha' ? q.optionsHa : q.options;
    opts.forEach((opt, oi) => {
      const letter = String.fromCharCode(65 + oi);
      drawParagraph(`   ${letter}) ${opt}`, 9.8);
    });
    if (language === 'both') {
      drawParagraph(`Hausa: ${q.questionHa}`, 9.5, true, [75, 92, 83]);
    }
    y += 1.5;
  });

  // Answer Key Summary
  ensureSpace(24);
  drawDivider();
  drawSubHeading(language === 'ha' ? 'Makullin Amsoshi (Answer Key)' : 'Answer Key', [150, 112, 22]);
  const keyLine = course.quiz
    .map((q, i) => `${i + 1}: ${String.fromCharCode(65 + q.correctIndex)}`)
    .join('   |   ');
  drawParagraph(keyLine, 10, false, [11, 93, 59]);

  // ---- PAGE HEADERS & FOOTERS (SKIP COVER PAGE 1) ----
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 134, 126);
    doc.text(
      sanitizeForPdf(`UMMAH CONNECT · ${course.discipline}: ${language === 'ha' ? course.titleHa : course.title}`).slice(0, 88),
      margin,
      12
    );
    doc.setDrawColor(220, 228, 223);
    doc.setLineWidth(0.25);
    doc.line(margin, 14, pageW - margin, 14);
    doc.text(`Page ${p - 1} of ${totalPages - 1}`, pageW - margin, pageH - 10, { align: 'right' });
    doc.text('Authentic Offline Study Edition', margin, pageH - 10);
  }

  const filename = `ummah-connect-${course.id}-${language}.pdf`;
  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  return {
    blobUrl,
    filename,
    download: () => {
      doc.save(filename);
    },
  };
}

export interface CertificateOptions {
  recipientName: string;
  coursesCompleted: number;
  totalCourses: number;
  averageScore: number;
  certificateId: string;
  dateStr: string;
  language: 'en' | 'ha';
}

/**
 * Renders a crisp, print-ready landscape Certificate of Completion via Canvas
 * (preserving full Hausa hooked letters and Arabic calligraphy) and embeds it
 * into a downloadable landscape PDF.
 */
export function buildCertificateAssets(opts: CertificateOptions): {
  previewDataUrl: string;
  downloadPdf: () => void;
  downloadPng: () => void;
} {
  const w = 1600;
  const h = 1131; // A4 landscape ratio
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich ivory parchment background
    const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, 960);
    bgGrad.addColorStop(0, '#FFFDF7');
    bgGrad.addColorStop(1, '#F2EBDC');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric corner accents
    ctx.strokeStyle = '#0B5D3B';
    ctx.lineWidth = 18;
    ctx.strokeRect(36, 36, w - 72, h - 72);

    ctx.strokeStyle = '#C99E38';
    ctx.lineWidth = 4;
    ctx.strokeRect(62, 62, w - 124, h - 124);

    ctx.strokeStyle = '#0B5D3B';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(74, 74, w - 148, h - 148);

    // Corner gold diamonds
    const corners: [number, number][] = [
      [74, 74],
      [w - 74, 74],
      [74, h - 74],
      [w - 74, h - 74],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = '#C99E38';
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top emerald ribbon banner
    ctx.fillStyle = '#0B5D3B';
    ctx.fillRect(w / 2 - 260, 106, 520, 56);
    ctx.fillStyle = '#F6DC7D';
    ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UMMAH CONNECT ACADEMY', w / 2, 143);

    // Bismillah
    ctx.fillStyle = '#0B5D3B';
    ctx.font = '600 38px "Amiri", Georgia, serif';
    ctx.fillText('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', w / 2, 232);

    // Certificate Title
    ctx.fillStyle = '#11251B';
    ctx.font = '700 58px Georgia, serif';
    ctx.fillText(
      opts.language === 'ha' ? 'Takardar Shaidar Kammala Karatu' : 'Certificate of Completion',
      w / 2,
      320
    );

    ctx.fillStyle = '#9C7620';
    ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      opts.language === 'ha'
        ? 'DARUSSAN ILIMIN MUSULUNCI — AQEEDAH · FIQH · HADITH · TAFSIR · ARABIC'
        : 'ISLAMIC STUDIES CURRICULUM — AQEEDAH · FIQH · HADITH · TAFSIR · ARABIC',
      w / 2,
      366
    );

    // Gold separator
    ctx.strokeStyle = '#C99E38';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 220, 396);
    ctx.lineTo(w / 2 + 220, 396);
    ctx.stroke();

    // Presentation line
    ctx.fillStyle = '#4B5D53';
    ctx.font = '400 28px Georgia, serif';
    ctx.fillText(
      opts.language === 'ha'
        ? 'Ana bayar da wannan takardar shaida ga'
        : 'This certifies with honour that',
      w / 2,
      462
    );

    // Student Name
    ctx.fillStyle = '#0B5D3B';
    ctx.font = '700 66px Georgia, serif';
    ctx.fillText(opts.recipientName.trim() || 'Dedicated Student', w / 2, 558);

    // Underline under name
    ctx.strokeStyle = '#C99E38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 340, 580);
    ctx.lineTo(w / 2 + 340, 580);
    ctx.stroke();

    // Achievement statement
    ctx.fillStyle = '#24352C';
    ctx.font = '400 26px "Plus Jakarta Sans", system-ui, sans-serif';
    const line1 =
      opts.language === 'ha'
        ? `ya/ta kammala dukkan darussa ${opts.coursesCompleted} cikin ${opts.totalCourses} tare da gwajin tambayoyi`
        : `has successfully completed all ${opts.coursesCompleted} of ${opts.totalCourses} foundational Islamic courses`;
    const line2 =
      opts.language === 'ha'
        ? `da matsakaicin makin gwaji na ${opts.averageScore}% a dandalin UMMAH CONNECT.`
        : `and attempted every course assessment with an average quiz score of ${opts.averageScore}%.`;
    ctx.fillText(line1, w / 2, 650);
    ctx.fillText(line2, w / 2, 694);

    // Official Seal Badge (center bottom)
    const sealX = w / 2;
    const sealY = 855;
    ctx.fillStyle = '#0B5D3B';
    ctx.beginPath();
    ctx.arc(sealX, sealY, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E2BA57';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sealX, sealY, 64, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F6DC7D';
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('VERIFIED', sealX, sealY - 8);
    ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${opts.averageScore}%`, sealX, sealY + 26);

    // Bottom Left: Date
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#6B7D72';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(150, 910);
    ctx.lineTo(470, 910);
    ctx.stroke();
    ctx.fillStyle = '#11251B';
    ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(opts.dateStr, 150, 895);
    ctx.fillStyle = '#5B6E63';
    ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(opts.language === 'ha' ? 'Ranar Kammala' : 'Date of Completion', 150, 940);

    // Bottom Right: Certificate ID & Issuer
    ctx.textAlign = 'right';
    ctx.beginPath();
    ctx.moveTo(w - 470, 910);
    ctx.lineTo(w - 150, 910);
    ctx.stroke();
    ctx.fillStyle = '#11251B';
    ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('UMMAH CONNECT Platform', w - 150, 895);
    ctx.fillStyle = '#5B6E63';
    ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`Certificate ID: ${opts.certificateId}`, w - 150, 940);

    // Disclaimer footer
    ctx.textAlign = 'center';
    ctx.fillStyle = '#738279';
    ctx.font = '400 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      opts.language === 'ha'
        ? 'Wannan takardar shaida ce ta kammala karatun kai-da-kai a manhajar UMMAH CONNECT (ba ijazah ta malamai ba).'
        : 'Issued as a digital completion record for self-paced study on UMMAH CONNECT (distinct from formal scholarly Ijazah).',
      w / 2,
      1020
    );
  }

  const previewDataUrl = canvas.toDataURL('image/png');

  return {
    previewDataUrl,
    downloadPdf: () => {
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      pdf.addImage(previewDataUrl, 'PNG', 0, 0, 297, 210);
      pdf.save(`ummah-connect-certificate-${opts.certificateId.toLowerCase()}.pdf`);
    },
    downloadPng: () => {
      const link = document.createElement('a');
      link.download = `ummah-connect-certificate-${opts.certificateId.toLowerCase()}.png`;
      link.href = previewDataUrl;
      link.click();
    },
  };
}

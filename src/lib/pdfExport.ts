import { jsPDF } from 'jspdf';
import { InheritanceReport } from './inheritanceEngine';
import { ZakatResult } from './zakatEngine';

export function exportInheritancePdf(report: InheritanceReport, currency: string) {
  const doc = new jsPDF();
  doc.setFillColor(11, 93, 59);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('UMMAH CONNECT — Islamic Inheritance Report', 14, 13);
  doc.setFontSize(9);
  doc.text('Ilm al-Fara\'id Calculation (Surah An-Nisa 4:11, 4:12, 4:176)', 14, 20);

  doc.setTextColor(20, 36, 27);
  doc.setFontSize(10);
  let y = 36;
  const fmt = (n: number) => `${currency} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  doc.text(`Gross Estate: ${fmt(report.grossEstate)}`, 14, y); y += 6;
  doc.text(`Funeral Expenses: ${fmt(report.funeralExpenses)}`, 14, y); y += 6;
  doc.text(`Outstanding Debts: ${fmt(report.debts)}`, 14, y); y += 6;
  doc.text(`Allowed Wasiyyah: ${fmt(report.allowedWasiyyah)}${report.wasiyyahCapped ? ' (capped at 1/3)' : ''}`, 14, y); y += 6;
  doc.setFont('helvetica', 'bold');
  doc.text(`Net Distributable Estate: ${fmt(report.netDistributableEstate)}`, 14, y); y += 6;
  doc.setFont('helvetica', 'normal');
  doc.text(`Case Classification: ${report.caseType} (Base: ${report.baseDenominator} -> Final: ${report.finalDenominator})`, 14, y); y += 10;

  doc.setFillColor(238, 243, 238);
  doc.rect(14, y - 5, 182, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.text('Beneficiary', 16, y);
  doc.text('Qty', 76, y);
  doc.text('Share', 92, y);
  doc.text('%', 118, y);
  doc.text('Total Amount', 140, y);
  y += 7;
  doc.setFont('helvetica', 'normal');

  for (const h of report.heirs) {
    if (y > 270) { doc.addPage(); y = 20; }
    doc.text(h.beneficiary, 16, y);
    doc.text(String(h.count), 76, y);
    doc.text(h.fractionLabel, 92, y);
    doc.text(`${h.percentage.toFixed(2)}%`, 118, y);
    doc.text(fmt(h.totalAmount), 140, y);
    y += 6;
  }

  if (report.excludedHeirs.length > 0) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.text('Excluded Heirs (Hijab):', 14, y); y += 6;
    doc.setFont('helvetica', 'normal');
    for (const ex of report.excludedHeirs) {
      if (y > 275) { doc.addPage(); y = 20; }
      doc.text(`- ${ex.beneficiary} (${ex.count}): ${ex.excludedReason ?? 'Excluded'}`, 16, y);
      y += 6;
    }
  }

  y += 8;
  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 90);
  const disclaimer = 'Disclaimer: Complex inheritance cases (including disputes, unborn heirs, missing persons, or non-standard family structures) must be reviewed by a qualified Islamic inheritance scholar or Shari\'ah court.';
  doc.text(doc.splitTextToSize(disclaimer, 182), 14, y);

  doc.save('ummah-connect-inheritance-report.pdf');
}

export function exportZakatPdf(result: ZakatResult, currency: string) {
  const doc = new jsPDF();
  doc.setFillColor(11, 93, 59);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('UMMAH CONNECT — Zakat Calculation Report', 14, 13);
  doc.setFontSize(9);
  doc.text(`Generated ${new Date().toLocaleDateString()}`, 14, 20);

  const fmt = (n: number) => `${currency} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  doc.setTextColor(20, 36, 27);
  doc.setFontSize(10);
  let y = 38;
  doc.text(`Nisab Threshold (${result.nisabGrams}g): ${fmt(result.nisabThreshold)}`, 14, y); y += 6;
  doc.text(`Gross Zakatable Wealth: ${fmt(result.grossMonetaryWealth)}`, 14, y); y += 6;
  doc.text(`Deductible Debts: ${fmt(result.deductedDebts)}`, 14, y); y += 6;
  doc.text(`Net Zakatable Wealth: ${fmt(result.netZakatableWealth)} (${result.isAboveNisab ? 'Above Nisab' : 'Below Nisab'})`, 14, y); y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text(`Standard 2.5% Zakat Payable: ${fmt(result.standardZakatPayable)}`, 14, y); y += 6;
  doc.text(`Agricultural Zakat (${result.agricultureRateLabel}): ${fmt(result.agricultureZakatValue)}`, 14, y); y += 6;
  doc.text(`Total Monetary Zakat Payable: ${fmt(result.totalMonetaryZakatPayable)}`, 14, y); y += 10;

  doc.setFont('helvetica', 'normal');
  doc.text(`Livestock — Camels: ${result.livestockObligations.camels}`, 14, y); y += 6;
  doc.text(`Livestock — Cattle: ${result.livestockObligations.cattle}`, 14, y); y += 6;
  doc.text(`Livestock — Sheep/Goats: ${result.livestockObligations.sheepAndGoats}`, 14, y); y += 10;

  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 90);
  doc.text('Reference: Surah At-Tawbah 9:60 & 9:103, Surah Al-An\'am 6:141. Confirm nuanced business/debt cases with a scholar.', 14, y);
  doc.save('ummah-connect-zakat-report.pdf');
}

export function exportAiAnswerPdf(entry: {
  question: string;
  ruling: string;
  quranEvidence: string;
  hadithEvidence: string;
  ijma: string;
  scholarlyOpinions: string;
  conclusion: string;
}) {
  const doc = new jsPDF();
  doc.setFillColor(11, 93, 59);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('UMMAH CONNECT — Ask the Ummah AI Summary', 14, 14);
  doc.setTextColor(20, 36, 27);
  doc.setFontSize(10);

  let y = 34;
  const addSection = (title: string, body: string) => {
    if (!body) return;
    if (y > 265) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold');
    doc.text(title, 14, y); y += 5;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(body, 182);
    doc.text(lines, 14, y);
    y += lines.length * 5 + 4;
  };

  addSection('Question', entry.question);
  addSection('Ruling / Explanation', entry.ruling);
  addSection('Qur\'anic Evidence', entry.quranEvidence);
  addSection('Hadith Evidence', entry.hadithEvidence);
  addSection('Ijma\' (Consensus)', entry.ijma);
  addSection('Scholarly Opinions', entry.scholarlyOpinions);
  addSection('Conclusion', entry.conclusion);

  doc.save('ummah-connect-islamic-qa.pdf');
}

export async function downloadShareableCard(opts: {
  kicker: string;
  arabic: string;
  translation: string;
  reference: string;
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
  grad.addColorStop(0, '#0E6B44');
  grad.addColorStop(1, '#053823');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1080);

  // Subtle gold frame
  ctx.strokeStyle = '#E2BA57';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 984, 984);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 64, 952, 952);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F6DC7D';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(opts.kicker.toUpperCase(), 540, 148);

  // Wrap helper
  const wrap = (text: string, maxW: number, font: string) => {
    ctx.font = font;
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  };

  ctx.fillStyle = '#FFFFFF';
  const arLines = wrap(opts.arabic, 860, '700 44px "Amiri", serif');
  let y = 320;
  for (const line of arLines.slice(0, 6)) {
    ctx.fillText(line, 540, y);
    y += 72;
  }

  ctx.fillStyle = '#E8EFEA';
  const trLines = wrap(`"${opts.translation}"`, 820, '400 30px "Plus Jakarta Sans", sans-serif');
  y = Math.max(y + 44, 600);
  for (const line of trLines.slice(0, 6)) {
    ctx.fillText(line, 540, y);
    y += 46;
  }

  ctx.fillStyle = '#F6DC7D';
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(opts.reference, 540, 910);

  ctx.fillStyle = '#C2D4C9';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('UMMAH CONNECT · One Ummah, One Platform', 540, 972);

  const link = document.createElement('a');
  link.download = 'ummah-connect-daily.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

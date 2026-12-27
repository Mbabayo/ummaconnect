import { useMemo, useState } from 'react';
import { Download, Printer, Save, Share2, AlertCircle } from 'lucide-react';
import {
  calculateInheritance,
  InheritanceInput,
  RaddRule,
  ScholarlySchool,
} from '../lib/inheritanceEngine';
import { exportInheritancePdf } from '../lib/pdfExport';
import { useApp } from '../context/AppContext';

const DEFAULT_INPUT: InheritanceInput = {
  currency: 'NGN',
  totalEstate: 10000000,
  funeralExpenses: 250000,
  debts: 750000,
  wasiyyah: 500000,
  deceasedGender: 'male',
  husband: 0,
  wives: 1,
  sons: 2,
  daughters: 1,
  father: 0,
  mother: 1,
  grandfather: 0,
  grandmother: 0,
  fullBrothers: 0,
  fullSisters: 0,
  paternalBrothers: 0,
  paternalSisters: 0,
  maternalBrothers: 0,
  maternalSisters: 0,
  school: 'majority',
  raddRule: 'majority_no_spouse',
};

export function InheritanceView() {
  const { saveCalculation, showToast } = useApp();
  const [form, setForm] = useState<InheritanceInput>(DEFAULT_INPUT);

  const report = useMemo(() => calculateInheritance(form), [form]);

  const setNum = (field: keyof InheritanceInput, val: string) => {
    setForm((prev) => ({ ...prev, [field]: Math.max(0, Number(val) || 0) }));
  };

  const fmt = (n: number) =>
    `${form.currency} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleSave = async () => {
    const summary = report.heirs
      .map((h) => `${h.beneficiary} (${h.count}): ${h.fractionLabel} [${h.percentage.toFixed(1)}%]`)
      .join('; ');
    await saveCalculation({
      type: 'inheritance',
      title: `Inheritance — ${fmt(report.netDistributableEstate)}`,
      currency: form.currency,
      totalValue: report.netDistributableEstate,
      resultSummary: `${report.caseType} | ${summary}`.slice(0, 950),
      payload: { ...form, caseType: report.caseType, baseDen: report.baseDenominator, finalDen: report.finalDenominator },
    });
  };

  const handleShare = async () => {
    const text =
      `UMMAH CONNECT — Inheritance Report (Ilm al-Fara'id)\nNet Estate: ${fmt(report.netDistributableEstate)}\nCase: ${report.caseType}\n\n` +
      report.heirs.map((h) => `${h.beneficiary} (x${h.count}): ${h.fractionLabel} (${h.percentage.toFixed(2)}%) = ${fmt(h.totalAmount)}`).join('\n');
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Islamic Inheritance Report', text });
      } else {
        await navigator.clipboard.writeText(text);
        showToast('Report summary copied to clipboard');
      }
    } catch {
      showToast('Share cancelled');
    }
  };

  const counterField = (label: string, key: keyof InheritanceInput, max = 20) => (
    <div className="flex items-center justify-between gap-2 py-2 border-b uc-border">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setForm((p) => ({ ...p, [key]: Math.max(0, Number(p[key]) - 1) }))}
          className="w-8 h-8 rounded-lg uc-surface-alt font-bold cursor-pointer"
        >
          −
        </button>
        <span className="font-mono-num text-sm w-6 text-center">{String(form[key])}</span>
        <button
          type="button"
          onClick={() => setForm((p) => ({ ...p, [key]: Math.min(max, Number(p[key]) + 1) }))}
          className="w-8 h-8 rounded-lg uc-surface-alt font-bold cursor-pointer"
        >
          +
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden no-print">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 max-w-3xl">
          <div className="text-xs text-amber-200 font-semibold mb-1">
            Ilm al-Fara'id · Exact Rational Arithmetic Engine
          </div>
          <h1 className="text-2xl md:text-3xl font-bold">Islamic Inheritance Calculator</h1>
          <p className="text-sm text-emerald-50/90 mt-2">
            Computes Qur'anic fixed shares (Ashab al-Furud), residuaries (Asabah), Hijab exclusions, Awl, Radd, Umariyyatayn, polygamous marriages, and Grandfather + Siblings scholarly views using exact fractions (Surah An-Nisa 4:11, 4:12, 4:176).
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Form Inputs */}
        <section className="xl:col-span-5 uc-surface rounded-2xl p-6 space-y-5 no-print">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
              >
                {['NGN', 'USD', 'GBP', 'EUR', 'SAR'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Deceased</label>
              <select
                value={form.deceasedGender}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    deceasedGender: e.target.value as 'male' | 'female',
                    husband: e.target.value === 'female' ? 1 : 0,
                    wives: e.target.value === 'male' ? 1 : 0,
                  }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
              >
                <option value="male">Male (may leave Wives)</option>
                <option value="female">Female (may leave Husband)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Total Estate Value</label>
              <input type="number" value={form.totalEstate} onChange={(e) => setNum('totalEstate', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Funeral Expenses</label>
              <input type="number" value={form.funeralExpenses} onChange={(e) => setNum('funeralExpenses', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Outstanding Debts</label>
              <input type="number" value={form.debts} onChange={(e) => setNum('debts', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Valid Wasiyyah (max 1/3)</label>
              <input type="number" value={form.wasiyyah} onChange={(e) => setNum('wasiyyah', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t uc-border">
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Grandfather + Siblings Rule</label>
              <select
                value={form.school}
                onChange={(e) => setForm((p) => ({ ...p, school: e.target.value as ScholarlySchool }))}
                className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border focus:outline-none"
              >
                <option value="majority">Majority (Maliki / Shafi'i / Hanbali)</option>
                <option value="hanafi">Hanafi (Grandfather excludes siblings)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Radd (Return) Approach</label>
              <select
                value={form.raddRule}
                onChange={(e) => setForm((p) => ({ ...p, raddRule: e.target.value as RaddRule }))}
                className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border focus:outline-none"
              >
                <option value="majority_no_spouse">Majority (Spouse excluded from Radd)</option>
                <option value="spouse_included">Include Spouse in Radd</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t uc-border">
            <h3 className="text-sm font-bold mb-2">Surviving Eligible Heirs</h3>
            {form.deceasedGender === 'male'
              ? counterField('Wives (up to 4)', 'wives', 4)
              : counterField('Husband', 'husband', 1)}
            {counterField('Sons', 'sons')}
            {counterField('Daughters', 'daughters')}
            {counterField('Father', 'father', 1)}
            {counterField('Mother', 'mother', 1)}
            {counterField('Paternal Grandfather', 'grandfather', 1)}
            {counterField('Grandmothers', 'grandmother', 2)}
            {counterField('Full Brothers', 'fullBrothers')}
            {counterField('Full Sisters', 'fullSisters')}
            {counterField('Paternal Brothers', 'paternalBrothers')}
            {counterField('Paternal Sisters', 'paternalSisters')}
            {counterField('Maternal Brothers', 'maternalBrothers')}
            {counterField('Maternal Sisters', 'maternalSisters')}
          </div>
        </section>

        {/* Report Output */}
        <section className="xl:col-span-7 uc-surface rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uc-gold-text">{report.caseType}</div>
              <h2 className="text-xl font-bold mt-0.5">Distribution Report</h2>
              <p className="text-xs uc-text-muted mt-0.5">
                Net Distributable Estate: <strong className="font-mono-num">{fmt(report.netDistributableEstate)}</strong> · Base {report.baseDenominator} → Final {report.finalDenominator}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 no-print">
              <button onClick={() => exportInheritancePdf(report, form.currency)} className="px-3 py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
              <button onClick={() => window.print()} className="px-3 py-2 rounded-xl uc-surface-alt text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button onClick={handleShare} className="px-3 py-2 rounded-xl uc-surface-alt text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Share2 className="w-3.5 h-3.5" /> Share
              </button>
              <button onClick={handleSave} className="px-3 py-2 rounded-xl uc-surface-alt text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            </div>
          </div>

          {/* Deduction summary row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl uc-surface-alt">
              <div className="uc-text-muted">Gross Estate</div>
              <div className="font-mono-num font-bold mt-0.5">{fmt(report.grossEstate)}</div>
            </div>
            <div className="p-3 rounded-xl uc-surface-alt">
              <div className="uc-text-muted">Funeral & Debts</div>
              <div className="font-mono-num font-bold mt-0.5">{fmt(report.funeralExpenses + report.debts)}</div>
            </div>
            <div className="p-3 rounded-xl uc-surface-alt">
              <div className="uc-text-muted">Wasiyyah{report.wasiyyahCapped ? ' (capped ⅓)' : ''}</div>
              <div className="font-mono-num font-bold mt-0.5">{fmt(report.allowedWasiyyah)}</div>
            </div>
            <div className="p-3 rounded-xl uc-surface-alt">
              <div className="uc-text-muted">Remaining</div>
              <div className="font-mono-num font-bold mt-0.5">{fmt(report.remainingEstate)}</div>
            </div>
          </div>

          {/* Beneficiaries Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b uc-border text-xs uc-text-muted text-left">
                  <th className="py-2.5 pr-3">Beneficiary</th>
                  <th className="py-2.5 px-2 text-center">Qty</th>
                  <th className="py-2.5 px-2 text-center">Share</th>
                  <th className="py-2.5 px-2 text-right">%</th>
                  <th className="py-2.5 pl-3 text-right">Total Amount</th>
                  <th className="py-2.5 pl-3 text-right">Each</th>
                </tr>
              </thead>
              <tbody className="divide-y uc-border">
                {report.heirs.map((h) => (
                  <tr key={h.key}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold flex items-center gap-2">
                        <span>{h.beneficiary}</span>
                        <span className="font-arabic text-sm uc-text-muted">{h.arabicTitle}</span>
                      </div>
                      <div className="text-[11px] uc-text-muted">{h.basis}</div>
                    </td>
                    <td className="py-3 px-2 text-center font-mono-num">{h.count}</td>
                    <td className="py-3 px-2 text-center font-mono-num font-semibold" style={{ color: 'var(--uc-primary)' }}>
                      {h.fractionLabel}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-num">{h.percentage.toFixed(2)}%</td>
                    <td className="py-3 pl-3 text-right font-mono-num font-semibold">{fmt(h.totalAmount)}</td>
                    <td className="py-3 pl-3 text-right font-mono-num text-xs uc-text-muted">{fmt(h.perPersonAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {report.excludedHeirs.length > 0 && (
            <div className="pt-4 border-t uc-border">
              <h3 className="text-sm font-bold mb-2">Excluded Heirs (Hijab)</h3>
              <ul className="space-y-1 text-xs uc-text-muted">
                {report.excludedHeirs.map((ex) => (
                  <li key={ex.key}>
                    <strong>{ex.beneficiary} ({ex.count}):</strong> {ex.excludedReason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.notes.length > 0 && (
            <div className="p-4 rounded-xl uc-surface-alt space-y-1.5 text-xs">
              {report.notes.map((n, i) => (
                <p key={i}>• {n}</p>
              ))}
            </div>
          )}

          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>Qur'anic References:</strong> {report.references.join(' · ')}.<br />
              <strong>Disclaimer:</strong> Complicated inheritance cases (including unborn heirs, missing persons, concurrent deaths, or disputed wills) must be reviewed by qualified Islamic inheritance scholars or a Shari'ah court.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

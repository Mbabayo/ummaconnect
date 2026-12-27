import { useEffect, useMemo, useState } from 'react';
import { Download, Printer, Save, Bell } from 'lucide-react';
import {
  calculateZakat,
  DebtMethod,
  IrrigationType,
  NisabStandard,
  ZakatCurrency,
  ZakatInput,
} from '../lib/zakatEngine';
import { exportZakatPdf } from '../lib/pdfExport';
import { useApp } from '../context/AppContext';

export function ZakatView() {
  const { saveCalculation, showToast } = useApp();
  const [form, setForm] = useState<ZakatInput>({
    currency: 'NGN',
    nisabStandard: 'gold',
    goldPricePerGram: 152000,
    silverPricePerGram: 1800,
    hawlCompleted: true,
    debtMethod: 'immediate_due',
    cashAndBank: 5000000,
    goldGrams: 0,
    silverGrams: 0,
    businessInventory: 0,
    investments: 0,
    receivables: 0,
    otherZakatable: 0,
    deductibleDebts: 0,
    agricultureKg: 0,
    agricultureValue: 0,
    irrigationType: 'rain',
    camels: 0,
    cattle: 0,
    sheepAndGoats: 0,
  });

  const [metalRates, setMetalRates] = useState<Record<string, { goldPerGram: number; silverPerGram: number }> | null>(null);
  const [annualReminderDate, setAnnualReminderDate] = useState('');

  useEffect(() => {
    fetch('/api/zakat/metals')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setMetalRates(data);
      })
      .catch(() => null);
  }, []);

  const result = useMemo(() => calculateZakat(form), [form]);

  const changeCurrency = (currency: ZakatCurrency) => {
    const rate = metalRates?.[currency];
    setForm((p) => ({
      ...p,
      currency,
      goldPricePerGram: rate?.goldPerGram ?? p.goldPricePerGram,
      silverPricePerGram: rate?.silverPerGram ?? p.silverPricePerGram,
    }));
  };

  const setNum = (field: keyof ZakatInput, val: string) => {
    setForm((p) => ({ ...p, [field]: Math.max(0, Number(val) || 0) }));
  };

  const fmt = (n: number) =>
    `${form.currency} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleSave = async () => {
    await saveCalculation({
      type: 'zakat',
      title: `Zakat — ${fmt(result.totalMonetaryZakatPayable)} payable`,
      currency: form.currency,
      totalValue: result.netZakatableWealth,
      resultSummary: `Nisab (${form.nisabStandard}): ${fmt(result.nisabThreshold)} | Total Due: ${fmt(result.totalMonetaryZakatPayable)}`,
      payload: { ...form, standardZakatPayable: result.standardZakatPayable, agricultureZakatValue: result.agricultureZakatValue },
    });
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden no-print">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 max-w-3xl">
          <div className="text-xs text-amber-200 font-semibold mb-1">
            Surah At-Tawbah 9:60 & 9:103 · Complete Wealth, Agriculture & Livestock
          </div>
          <h1 className="text-2xl md:text-3xl font-bold">Comprehensive Zakat Calculator</h1>
          <p className="text-sm text-emerald-50/90 mt-2">
            Automatically evaluates Nisab (85g gold or 595g silver), Hawl completion, 2.5% zakatable assets, agricultural Ushr (10% / 5% / 7.5%), and Hadith livestock thresholds.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Input Form */}
        <section className="xl:col-span-7 uc-surface rounded-2xl p-6 space-y-6 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Currency</label>
              <select value={form.currency} onChange={(e) => changeCurrency(e.target.value as ZakatCurrency)} className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none">
                {['NGN', 'USD', 'GBP', 'EUR', 'SAR'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Nisab Standard</label>
              <select value={form.nisabStandard} onChange={(e) => setForm((p) => ({ ...p, nisabStandard: e.target.value as NisabStandard }))} className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none">
                <option value="gold">Gold (85 grams)</option>
                <option value="silver">Silver (595 grams)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Debt Rule</label>
              <select value={form.debtMethod} onChange={(e) => setForm((p) => ({ ...p, debtMethod: e.target.value as DebtMethod }))} className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none">
                <option value="immediate_due">Immediate Due Debts</option>
                <option value="full_current">Full Current Liabilities</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Gold Price / Gram ({form.currency})</label>
              <input type="number" value={form.goldPricePerGram} onChange={(e) => setNum('goldPricePerGram', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border" />
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Silver Price / Gram ({form.currency})</label>
              <input type="number" value={form.silverPricePerGram} onChange={(e) => setNum('silverPricePerGram', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border" />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input type="checkbox" checked={form.hawlCompleted} onChange={(e) => setForm((p) => ({ ...p, hawlCompleted: e.target.checked }))} className="w-4 h-4 accent-[#0B5D3B]" />
            <span>One lunar year (Hawl) has passed on wealth above Nisab</span>
          </label>

          <div className="pt-4 border-t uc-border space-y-3">
            <h2 className="text-base font-bold">Zakatable Wealth (2.5% Standard)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                ['Cash & Bank Savings', 'cashAndBank'],
                ['Gold Weight (grams)', 'goldGrams'],
                ['Silver Weight (grams)', 'silverGrams'],
                ['Business Merchandise', 'businessInventory'],
                ['Investment Assets', 'investments'],
                ['Money Owed to You', 'receivables'],
                ['Other Zakatable Assets', 'otherZakatable'],
                ['Deductible Debts', 'deductibleDebts'],
              ].map(([label, key]) => (
                <div key={key}>
                  <label className="block text-xs font-medium uc-text-muted mb-1">{label}</label>
                  <input type="number" value={String(form[key as keyof ZakatInput])} onChange={(e) => setNum(key as keyof ZakatInput, e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border" />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t uc-border space-y-3">
            <h2 className="text-base font-bold">Agricultural Produce (Nisab: 653 kg · No Hawl)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium uc-text-muted mb-1">Harvest Weight (kg)</label>
                <input type="number" value={form.agricultureKg} onChange={(e) => setNum('agricultureKg', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border" />
              </div>
              <div>
                <label className="block text-xs font-medium uc-text-muted mb-1">Harvest Value ({form.currency})</label>
                <input type="number" value={form.agricultureValue} onChange={(e) => setNum('agricultureValue', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border" />
              </div>
              <div>
                <label className="block text-xs font-medium uc-text-muted mb-1">Irrigation Method</label>
                <select value={form.irrigationType} onChange={(e) => setForm((p) => ({ ...p, irrigationType: e.target.value as IrrigationType }))} className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border">
                  <option value="rain">Rain / Natural (10%)</option>
                  <option value="irrigated">Irrigated (5%)</option>
                  <option value="mixed">Mixed (7.5%)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t uc-border space-y-3">
            <h2 className="text-base font-bold">Livestock (Free-Grazing Count)</h2>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium uc-text-muted mb-1">Camels</label>
                <input type="number" value={form.camels} onChange={(e) => setNum('camels', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border" />
              </div>
              <div>
                <label className="block text-xs font-medium uc-text-muted mb-1">Cattle</label>
                <input type="number" value={form.cattle} onChange={(e) => setNum('cattle', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border" />
              </div>
              <div>
                <label className="block text-xs font-medium uc-text-muted mb-1">Sheep / Goats</label>
                <input type="number" value={form.sheepAndGoats} onChange={(e) => setNum('sheepAndGoats', e.target.value)} className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border" />
              </div>
            </div>
          </div>
        </section>

        {/* Summary Output */}
        <section className="xl:col-span-5 uc-surface rounded-2xl p-6 space-y-5 xl:sticky xl:top-20">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uc-gold-text">
                {result.isAboveNisab ? 'Above Nisab' : 'Below Nisab'}
              </div>
              <h2 className="text-xl font-bold">Zakat Payable</h2>
            </div>
            <div className="flex gap-1.5 no-print">
              <button onClick={() => exportZakatPdf(result, form.currency)} className="p-2 rounded-xl uc-btn-primary cursor-pointer" title="Download PDF">
                <Download className="w-4 h-4" />
              </button>
              <button onClick={() => window.print()} className="p-2 rounded-xl uc-surface-alt cursor-pointer" title="Print">
                <Printer className="w-4 h-4" />
              </button>
              <button onClick={handleSave} className="p-2 rounded-xl uc-surface-alt cursor-pointer" title="Save Calculation">
                <Save className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-5 rounded-2xl uc-hero-grad text-white">
            <div className="text-xs text-amber-200">Total Monetary Zakat Due</div>
            <div className="font-mono-num text-2xl md:text-3xl font-bold mt-1">
              {fmt(result.totalMonetaryZakatPayable)}
            </div>
            <div className="text-xs text-emerald-100 mt-2">
              Nisab ({result.nisabGrams}g {form.nisabStandard}): {fmt(result.nisabThreshold)}
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-1.5 border-b uc-border">
              <span className="uc-text-muted">Gross Monetary Wealth</span>
              <span className="font-mono-num font-semibold">{fmt(result.grossMonetaryWealth)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b uc-border">
              <span className="uc-text-muted">Deductible Debts</span>
              <span className="font-mono-num">− {fmt(result.deductedDebts)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b uc-border">
              <span className="uc-text-muted">Net Zakatable Wealth</span>
              <span className="font-mono-num font-bold">{fmt(result.netZakatableWealth)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b uc-border">
              <span className="uc-text-muted">Standard Wealth (2.5%)</span>
              <span className="font-mono-num font-semibold">{fmt(result.standardZakatPayable)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b uc-border">
              <span className="uc-text-muted">Agriculture ({result.agricultureRateLabel})</span>
              <span className="font-mono-num font-semibold">{fmt(result.agricultureZakatValue)}</span>
            </div>
          </div>

          <div className="p-4 rounded-xl uc-surface-alt space-y-1.5 text-xs">
            <div className="font-bold text-sm mb-1">Livestock Obligations</div>
            <div><strong>Camels:</strong> {result.livestockObligations.camels}</div>
            <div><strong>Cattle:</strong> {result.livestockObligations.cattle}</div>
            <div><strong>Sheep / Goats:</strong> {result.livestockObligations.sheepAndGoats}</div>
          </div>

          <div className="pt-3 border-t uc-border space-y-2 no-print">
            <label className="text-xs font-semibold uc-text-muted flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" /> Annual Zakat Reminder Date
            </label>
            <div className="flex gap-2">
              <input
                type="date"
                value={annualReminderDate}
                onChange={(e) => setAnnualReminderDate(e.target.value)}
                className="flex-1 px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
              />
              <button
                onClick={() => {
                  if (!annualReminderDate) return;
                  localStorage.setItem('uc_zakat_reminder', annualReminderDate);
                  showToast(`Annual Zakat reminder saved for ${annualReminderDate}`);
                }}
                className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer"
              >
                Set
              </button>
            </div>
          </div>

          <p className="text-[11px] uc-text-muted">
            Reference: Surah At-Tawbah 9:60, 9:103 & Surah Al-An'am 6:141. Gold/silver rates are configurable reference benchmarks—confirm your local dealer's spot price before paying Zakat.
          </p>
        </section>
      </div>
    </div>
  );
}

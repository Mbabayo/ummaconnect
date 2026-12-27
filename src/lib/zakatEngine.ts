export type ZakatCurrency = 'NGN' | 'USD' | 'GBP' | 'EUR' | 'SAR';
export type NisabStandard = 'gold' | 'silver';
export type DebtMethod = 'full_current' | 'immediate_due';
export type IrrigationType = 'rain' | 'irrigated' | 'mixed';

export interface ZakatInput {
  currency: ZakatCurrency;
  nisabStandard: NisabStandard;
  goldPricePerGram: number;
  silverPricePerGram: number;
  hawlCompleted: boolean;
  debtMethod: DebtMethod;
  // Wealth categories (2.5%)
  cashAndBank: number;
  goldGrams: number;
  silverGrams: number;
  businessInventory: number;
  investments: number;
  receivables: number;
  otherZakatable: number;
  deductibleDebts: number;
  // Agriculture
  agricultureKg: number;
  agricultureValue: number;
  irrigationType: IrrigationType;
  // Livestock
  camels: number;
  cattle: number;
  sheepAndGoats: number;
}

export interface ZakatBreakdownItem {
  label: string;
  amount: number;
  rate: string;
  payable: number;
  note: string;
}

export interface ZakatResult {
  nisabGrams: number;
  nisabThreshold: number;
  goldNisabValue: number;
  silverNisabValue: number;
  grossMonetaryWealth: number;
  deductedDebts: number;
  netZakatableWealth: number;
  isAboveNisab: boolean;
  standardZakatPayable: number;
  agricultureRateLabel: string;
  agricultureEligible: boolean;
  agricultureZakatValue: number;
  agricultureZakatKg: number;
  livestockObligations: {
    camels: string;
    cattle: string;
    sheepAndGoats: string;
  };
  totalMonetaryZakatPayable: number;
  breakdown: ZakatBreakdownItem[];
}

export const GOLD_NISAB_GRAMS = 85;
export const SILVER_NISAB_GRAMS = 595;
export const AGRICULTURE_NISAB_KG = 653; // 5 Awsuq (approx. 653 kg)

export function calculateCamelZakat(count: number): string {
  const c = Math.floor(Math.max(0, count));
  if (c < 5) return 'No Zakat due (minimum 5 camels)';
  if (c <= 9) return '1 sheep or goat (Shah)';
  if (c <= 14) return '2 sheep or goats';
  if (c <= 19) return '3 sheep or goats';
  if (c <= 24) return '4 sheep or goats';
  if (c <= 35) return '1 Bint Makhad (1-year-old she-camel)';
  if (c <= 45) return '1 Bint Labun (2-year-old she-camel)';
  if (c <= 60) return '1 Hiqqah (3-year-old she-camel)';
  if (c <= 75) return '1 Jadha\'ah (4-year-old she-camel)';
  if (c <= 90) return '2 Bint Labun (2-year-old she-camels)';
  if (c <= 120) return '2 Hiqqah (3-year-old she-camels)';
  // Above 120: 1 Bint Labun per 40, or 1 Hiqqah per 50
  const hiqqahs = Math.floor(c / 50);
  const rem = c % 50;
  const bintLabun = Math.floor(rem / 40);
  return `${hiqqahs} Hiqqah${bintLabun > 0 ? ` + ${bintLabun} Bint Labun` : ''} (verify exact mix with scholar for 120+)`;
}

export function calculateCattleZakat(count: number): string {
  const c = Math.floor(Math.max(0, count));
  if (c < 30) return 'No Zakat due (minimum 30 cattle)';
  if (c <= 39) return '1 Tabi\' (1-year-old calf)';
  if (c <= 59) return '1 Musinnah (2-year-old cow)';
  const musinnah = Math.floor(c / 40);
  const rem = c % 40;
  const tabi = Math.floor(rem / 30);
  if (rem === 0) return `${musinnah} Musinnah (2-year-old)`;
  if (c % 30 === 0) return `${c / 30} Tabi' (1-year-old)`;
  return `${musinnah} Musinnah + ${tabi || 1} Tabi' (approx. per 30/40 rule)`;
}

export function calculateSheepZakat(count: number): string {
  const c = Math.floor(Math.max(0, count));
  if (c < 40) return 'No Zakat due (minimum 40 sheep/goats)';
  if (c <= 120) return '1 sheep or goat';
  if (c <= 200) return '2 sheep or goats';
  if (c <= 399) return '3 sheep or goats';
  return `${Math.floor(c / 100)} sheep or goats (1 per 100)`;
}

export function calculateZakat(input: ZakatInput): ZakatResult {
  const goldVal = Math.max(0, input.goldGrams) * Math.max(0, input.goldPricePerGram);
  const silverVal = Math.max(0, input.silverGrams) * Math.max(0, input.silverPricePerGram);
  const goldNisabValue = GOLD_NISAB_GRAMS * Math.max(0, input.goldPricePerGram);
  const silverNisabValue = SILVER_NISAB_GRAMS * Math.max(0, input.silverPricePerGram);

  const nisabGrams = input.nisabStandard === 'gold' ? GOLD_NISAB_GRAMS : SILVER_NISAB_GRAMS;
  const nisabThreshold = input.nisabStandard === 'gold' ? goldNisabValue : silverNisabValue;

  const grossMonetaryWealth =
    Math.max(0, input.cashAndBank) +
    goldVal +
    silverVal +
    Math.max(0, input.businessInventory) +
    Math.max(0, input.investments) +
    Math.max(0, input.receivables) +
    Math.max(0, input.otherZakatable);

  const deductedDebts = Math.max(0, input.deductibleDebts);
  const netZakatableWealth = Math.max(0, grossMonetaryWealth - deductedDebts);
  const isAboveNisab = nisabThreshold > 0 && netZakatableWealth >= nisabThreshold;
  const standardZakatPayable = isAboveNisab && input.hawlCompleted ? netZakatableWealth * 0.025 : 0;

  // Agricultural produce (no Hawl required — due at harvest per Surah Al-An'am 6:141)
  const agriRate = input.irrigationType === 'rain' ? 0.1 : input.irrigationType === 'irrigated' ? 0.05 : 0.075;
  const agricultureRateLabel =
    input.irrigationType === 'rain' ? '10% (Ushr)' : input.irrigationType === 'irrigated' ? '5% (Half-Ushr)' : '7.5% (Mixed)';
  const agricultureEligible = Math.max(0, input.agricultureKg) >= AGRICULTURE_NISAB_KG;
  const agricultureZakatKg = agricultureEligible ? input.agricultureKg * agriRate : 0;
  const agricultureZakatValue = agricultureEligible ? Math.max(0, input.agricultureValue) * agriRate : 0;

  const breakdown: ZakatBreakdownItem[] = [
    { label: 'Cash & Bank Savings', amount: Math.max(0, input.cashAndBank), rate: '2.5%', payable: isAboveNisab && input.hawlCompleted ? input.cashAndBank * 0.025 : 0, note: 'On hand and in accounts' },
    { label: `Gold (${input.goldGrams}g)`, amount: goldVal, rate: '2.5%', payable: isAboveNisab && input.hawlCompleted ? goldVal * 0.025 : 0, note: 'Bullion & zakatable jewelry' },
    { label: `Silver (${input.silverGrams}g)`, amount: silverVal, rate: '2.5%', payable: isAboveNisab && input.hawlCompleted ? silverVal * 0.025 : 0, note: 'Market valuation' },
    { label: 'Business Merchandise', amount: Math.max(0, input.businessInventory), rate: '2.5%', payable: isAboveNisab && input.hawlCompleted ? input.businessInventory * 0.025 : 0, note: 'Trade inventory held for sale' },
    { label: 'Investments & Shares', amount: Math.max(0, input.investments), rate: '2.5%', payable: isAboveNisab && input.hawlCompleted ? input.investments * 0.025 : 0, note: 'Zakatable portion' },
    { label: 'Receivables', amount: Math.max(0, input.receivables), rate: '2.5%', payable: isAboveNisab && input.hawlCompleted ? input.receivables * 0.025 : 0, note: 'Expected collectable debts' },
    { label: 'Other Zakatable Assets', amount: Math.max(0, input.otherZakatable), rate: '2.5%', payable: isAboveNisab && input.hawlCompleted ? input.otherZakatable * 0.025 : 0, note: 'Eligible liquid assets' },
  ];

  return {
    nisabGrams,
    nisabThreshold: Number(nisabThreshold.toFixed(2)),
    goldNisabValue: Number(goldNisabValue.toFixed(2)),
    silverNisabValue: Number(silverNisabValue.toFixed(2)),
    grossMonetaryWealth: Number(grossMonetaryWealth.toFixed(2)),
    deductedDebts: Number(deductedDebts.toFixed(2)),
    netZakatableWealth: Number(netZakatableWealth.toFixed(2)),
    isAboveNisab,
    standardZakatPayable: Number(standardZakatPayable.toFixed(2)),
    agricultureRateLabel,
    agricultureEligible,
    agricultureZakatValue: Number(agricultureZakatValue.toFixed(2)),
    agricultureZakatKg: Number(agricultureZakatKg.toFixed(2)),
    livestockObligations: {
      camels: calculateCamelZakat(input.camels),
      cattle: calculateCattleZakat(input.cattle),
      sheepAndGoats: calculateSheepZakat(input.sheepAndGoats),
    },
    totalMonetaryZakatPayable: Number((standardZakatPayable + agricultureZakatValue).toFixed(2)),
    breakdown,
  };
}

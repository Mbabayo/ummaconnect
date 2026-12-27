/**
 * Verified Exact-Fraction Islamic Inheritance (Ilm al-Fara'id) Engine
 * Uses BigInt rational arithmetic (zero floating-point approximation).
 * Covers Surah An-Nisa 4:11, 4:12, 4:176, Hijab, Awl, Radd, Umariyyatayn,
 * polygamous wives, and Grandfather + Siblings scholarly options.
 */

export type ScholarlySchool = 'majority' | 'hanafi';
export type RaddRule = 'majority_no_spouse' | 'spouse_included';

export interface InheritanceInput {
  currency: string;
  totalEstate: number;
  funeralExpenses: number;
  debts: number;
  wasiyyah: number; // Valid Islamic will (capped at 1/3 of estate after funeral & debts)
  deceasedGender: 'male' | 'female';
  husband: number; // 0 or 1 (when deceased is female)
  wives: number; // 0..4 (when deceased is male)
  sons: number;
  daughters: number;
  father: number; // 0 or 1
  mother: number; // 0 or 1
  grandfather: number; // paternal grandfather, 0 or 1
  grandmother: number; // 0..2
  fullBrothers: number;
  fullSisters: number;
  paternalBrothers: number;
  paternalSisters: number;
  maternalBrothers: number;
  maternalSisters: number;
  school: ScholarlySchool;
  raddRule: RaddRule;
}

export interface HeirShareResult {
  key: string;
  beneficiary: string;
  arabicTitle: string;
  count: number;
  ruleType: 'Fixed (Fard)' | 'Residuary (Asabah)' | 'Fixed + Residuary' | 'Excluded (Hijab)';
  fractionLabel: string;
  perPersonFractionLabel: string;
  percentage: number;
  perPersonPercentage: number;
  totalAmount: number;
  perPersonAmount: number;
  basis: string;
  excludedReason?: string;
}

export interface InheritanceReport {
  grossEstate: number;
  funeralExpenses: number;
  debts: number;
  requestedWasiyyah: number;
  allowedWasiyyah: number;
  wasiyyahCapped: boolean;
  netDistributableEstate: number;
  baseDenominator: number;
  finalDenominator: number;
  caseType: 'Balanced (Adilah)' | 'Awl (Proportional Reduction)' | 'Radd (Proportional Return)' | 'Special (Umariyyatayn)' | 'Residuary Only' | 'Bayt al-Mal / Dhawu al-Arham';
  totalAssignedPercentage: number;
  remainingEstate: number;
  heirs: HeirShareResult[];
  excludedHeirs: HeirShareResult[];
  notes: string[];
  references: string[];
}

// Exact BigInt rational arithmetic
interface Frac {
  n: bigint;
  d: bigint;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

function lcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 1n;
  return (a / gcd(a, b)) * b;
}

function f(n: bigint | number, d: bigint | number = 1n): Frac {
  const nb = BigInt(n);
  const db = BigInt(d);
  if (db === 0n) throw new Error('Division by zero in Faraid fraction');
  if (nb === 0n) return { n: 0n, d: 1n };
  const g = gcd(nb, db);
  return db < 0n ? { n: -nb / g, d: -db / g } : { n: nb / g, d: db / g };
}

function add(a: Frac, b: Frac): Frac {
  return f(a.n * b.d + b.n * a.d, a.d * b.d);
}
function sub(a: Frac, b: Frac): Frac {
  return f(a.n * b.d - b.n * a.d, a.d * b.d);
}
function mul(a: Frac, b: Frac): Frac {
  return f(a.n * b.n, a.d * b.d);
}
function div(a: Frac, b: Frac): Frac {
  return f(a.n * b.d, a.d * b.n);
}
function gt(a: Frac, b: Frac): boolean {
  return a.n * b.d > b.n * a.d;
}
function toNumber(a: Frac): number {
  return Number(a.n) / Number(a.d);
}
function fracStr(a: Frac): string {
  if (a.n === 0n) return '0';
  if (a.d === 1n) return a.n.toString();
  return `${a.n}/${a.d}`;
}

interface InternalHeir {
  key: string;
  beneficiary: string;
  arabicTitle: string;
  count: number;
  isSpouse: boolean;
  fixed: Frac;
  residuary: Frac;
  basis: string;
}

export function calculateInheritance(input: InheritanceInput): InheritanceReport {
  const gross = Math.max(0, Number(input.totalEstate) || 0);
  const funeral = Math.max(0, Number(input.funeralExpenses) || 0);
  const debts = Math.max(0, Number(input.debts) || 0);
  const afterFuneralAndDebts = Math.max(0, gross - funeral - debts);
  const reqWasiyyah = Math.max(0, Number(input.wasiyyah) || 0);
  const maxWasiyyah = afterFuneralAndDebts / 3;
  const allowedWasiyyah = Math.min(reqWasiyyah, maxWasiyyah);
  const wasiyyahCapped = reqWasiyyah > maxWasiyyah + 0.005;
  const net = Math.max(0, afterFuneralAndDebts - allowedWasiyyah);

  const husband = input.deceasedGender === 'female' ? (input.husband > 0 ? 1 : 0) : 0;
  const wives = input.deceasedGender === 'male' ? Math.min(4, Math.max(0, Math.floor(input.wives))) : 0;
  const sons = Math.max(0, Math.floor(input.sons));
  const daughters = Math.max(0, Math.floor(input.daughters));
  const father = input.father > 0 ? 1 : 0;
  const mother = input.mother > 0 ? 1 : 0;
  const grandfather = input.grandfather > 0 ? 1 : 0;
  const grandmother = Math.min(2, Math.max(0, Math.floor(input.grandmother)));
  const fullBro = Math.max(0, Math.floor(input.fullBrothers));
  const fullSis = Math.max(0, Math.floor(input.fullSisters));
  const patBro = Math.max(0, Math.floor(input.paternalBrothers));
  const patSis = Math.max(0, Math.floor(input.paternalSisters));
  const matBro = Math.max(0, Math.floor(input.maternalBrothers));
  const matSis = Math.max(0, Math.floor(input.maternalSisters));

  const hasChildren = sons > 0 || daughters > 0;
  const hasMaleDescendant = sons > 0;
  const totalSiblings = fullBro + fullSis + patBro + patSis + matBro + matSis;
  const matSibTotal = matBro + matSis;

  const active: InternalHeir[] = [];
  const excluded: HeirShareResult[] = [];
  const notes: string[] = [];
  const references = [
    'Surah An-Nisa 4:11 (Children and Parents)',
    'Surah An-Nisa 4:12 (Spouses and Maternal Siblings)',
    'Surah An-Nisa 4:176 (Kalalah — Full & Paternal Siblings)',
  ];

  const pushExcluded = (key: string, beneficiary: string, arabicTitle: string, count: number, reason: string) => {
    if (count > 0) {
      excluded.push({
        key,
        beneficiary,
        arabicTitle,
        count,
        ruleType: 'Excluded (Hijab)',
        fractionLabel: '0',
        perPersonFractionLabel: '0',
        percentage: 0,
        perPersonPercentage: 0,
        totalAmount: 0,
        perPersonAmount: 0,
        basis: reason,
        excludedReason: reason,
      });
    }
  };

  if (wasiyyahCapped) {
    notes.push('The requested Wasiyyah exceeded 1/3 of the estate after funeral expenses and debts, so it was capped at 1/3 per authentic Sunnah (Sahih al-Bukhari).');
  }

  // 1. Check Hijab (Exclusions)
  const effectiveGrandfather = grandfather > 0 && father === 0 ? 1 : 0;
  if (grandfather > 0 && father === 1) {
    pushExcluded('grandfather', 'Paternal Grandfather', 'الجد', grandfather, 'Excluded by the living Father (Hijab Hirman).');
  }

  const effectiveGrandmother = grandmother > 0 && mother === 0 ? grandmother : 0;
  if (grandmother > 0 && mother === 1) {
    pushExcluded('grandmother', 'Grandmother', 'الجدة', grandmother, 'Excluded by the living Mother (Hijab Hirman).');
  }

  // Maternal siblings excluded by any child, father, or grandfather
  const matSibExcluded = hasChildren || father === 1 || effectiveGrandfather === 1;
  if (matSibExcluded) {
    const r = hasChildren ? 'Excluded by direct descendants (children).' : 'Excluded by living Father/Paternal Grandfather.';
    pushExcluded('maternalBrothers', 'Maternal Brother', 'الأخ لأم', matBro, r);
    pushExcluded('maternalSisters', 'Maternal Sister', 'الأخت لأم', matSis, r);
  }

  // Full siblings excluded by son or father (and grandfather in Hanafi school)
  const fullSibExcludedByMaleAsc = hasMaleDescendant || father === 1 || (input.school === 'hanafi' && effectiveGrandfather === 1);
  if (fullSibExcludedByMaleAsc) {
    const r = hasMaleDescendant
      ? 'Excluded by the living Son.'
      : father === 1
        ? 'Excluded by the living Father.'
        : 'Excluded by the Paternal Grandfather (Hanafi school).';
    pushExcluded('fullBrothers', 'Full Brother', 'الأخ الشقيق', fullBro, r);
    pushExcluded('fullSisters', 'Full Sister', 'الأخت الشقيقة', fullSis, r);
  }

  // Paternal siblings excluded by son, father, full brother, or (full sister as Asabah ma'a Ghayrihi) or Hanafi grandfather
  const fullSisterAsabahWithDaughter = !fullSibExcludedByMaleAsc && daughters > 0 && sons === 0 && fullBro === 0 && fullSis > 0;
  const patSibExcluded =
    fullSibExcludedByMaleAsc ||
    fullBro > 0 ||
    fullSisterAsabahWithDaughter;
  if (patSibExcluded) {
    const r = hasMaleDescendant
      ? 'Excluded by the living Son.'
      : father === 1
        ? 'Excluded by the living Father.'
        : fullBro > 0
          ? 'Excluded by the living Full Brother.'
          : fullSisterAsabahWithDaughter
            ? 'Excluded because Full Sister(s) become Asabah with Daughter(s).'
            : 'Excluded by the Paternal Grandfather (Hanafi school).';
    pushExcluded('paternalBrothers', 'Paternal Brother', 'الأخ لأب', patBro, r);
    pushExcluded('paternalSisters', 'Paternal Sister', 'الأخت لأب', patSis, r);
  }

  // Check Umariyyatayn (Spouse + Mother + Father only, no children, <2 siblings)
  const isUmariyyatayn =
    !hasChildren &&
    (husband === 1 || wives > 0) &&
    father === 1 &&
    mother === 1 &&
    totalSiblings < 2;

  // 2. Assign Fixed Shares (Ashab al-Furud)
  if (husband === 1) {
    active.push({
      key: 'husband',
      beneficiary: 'Husband',
      arabicTitle: 'الزوج',
      count: 1,
      isSpouse: true,
      fixed: hasChildren ? f(1, 4) : f(1, 2),
      residuary: f(0),
      basis: hasChildren ? '1/4 with children (An-Nisa 4:12)' : '1/2 with no children (An-Nisa 4:12)',
    });
  }

  if (wives > 0) {
    active.push({
      key: 'wives',
      beneficiary: wives > 1 ? 'Wives (shared equally)' : 'Wife',
      arabicTitle: wives > 1 ? 'الزوجات' : 'الزوجة',
      count: wives,
      isSpouse: true,
      fixed: hasChildren ? f(1, 8) : f(1, 4),
      residuary: f(0),
      basis: hasChildren
        ? '1/8 shared equally with children (An-Nisa 4:12)'
        : '1/4 shared equally with no children (An-Nisa 4:12)',
    });
  }

  let specialCaseLabel: InheritanceReport['caseType'] | null = null;
  if (isUmariyyatayn) {
    const spouseShare = husband === 1 ? f(1, 2) : f(1, 4);
    const remAfterSpouse = sub(f(1), spouseShare);
    const motherUmari = mul(remAfterSpouse, f(1, 3));
    active.push({
      key: 'mother',
      beneficiary: 'Mother',
      arabicTitle: 'الأم',
      count: 1,
      isSpouse: false,
      fixed: motherUmari,
      residuary: f(0),
      basis: 'Umariyyatayn: 1/3 of remainder after spouse share.',
    });
    specialCaseLabel = 'Special (Umariyyatayn)';
    notes.push('Umariyyatayn applied: The Mother receives 1/3 of the remainder after the spouse\'s fixed share, preserving the 2:1 ratio with the Father (Ijma\' of the Companions).');
  } else if (mother === 1) {
    const getsSixth = hasChildren || totalSiblings >= 2;
    active.push({
      key: 'mother',
      beneficiary: 'Mother',
      arabicTitle: 'الأم',
      count: 1,
      isSpouse: false,
      fixed: getsSixth ? f(1, 6) : f(1, 3),
      residuary: f(0),
      basis: getsSixth
        ? '1/6 with children or 2+ siblings (An-Nisa 4:11)'
        : '1/3 with no children and fewer than 2 siblings (An-Nisa 4:11)',
    });
  } else if (effectiveGrandmother > 0) {
    active.push({
      key: 'grandmother',
      beneficiary: effectiveGrandmother > 1 ? 'Grandmothers (shared)' : 'Grandmother',
      arabicTitle: 'الجدة',
      count: effectiveGrandmother,
      isSpouse: false,
      fixed: f(1, 6),
      residuary: f(0),
      basis: '1/6 shared in absence of the Mother (Sunnah).',
    });
  }

  // Father
  if (father === 1) {
    if (hasMaleDescendant) {
      active.push({
        key: 'father',
        beneficiary: 'Father',
        arabicTitle: 'الأب',
        count: 1,
        isSpouse: false,
        fixed: f(1, 6),
        residuary: f(0),
        basis: '1/6 fixed share with surviving son(s) (An-Nisa 4:11)',
      });
    } else if (daughters > 0) {
      active.push({
        key: 'father',
        beneficiary: 'Father',
        arabicTitle: 'الأب',
        count: 1,
        isSpouse: false,
        fixed: f(1, 6),
        residuary: f(0),
        basis: '1/6 fixed + residuary with daughter(s) (An-Nisa 4:11)',
      });
    } else {
      active.push({
        key: 'father',
        beneficiary: 'Father',
        arabicTitle: 'الأب',
        count: 1,
        isSpouse: false,
        fixed: f(0),
        residuary: f(0),
        basis: 'Residuary (Asabah bi-Nafsihi) in absence of children.',
      });
    }
  }

  // Daughters (fixed share only when no sons)
  if (daughters > 0 && sons === 0) {
    active.push({
      key: 'daughters',
      beneficiary: daughters > 1 ? 'Daughters' : 'Daughter',
      arabicTitle: daughters > 1 ? 'البنات' : 'البنت',
      count: daughters,
      isSpouse: false,
      fixed: daughters === 1 ? f(1, 2) : f(2, 3),
      residuary: f(0),
      basis: daughters === 1 ? '1/2 for a single daughter (An-Nisa 4:11)' : '2/3 shared equally for 2+ daughters (An-Nisa 4:11)',
    });
  }

  // Maternal siblings (when not excluded)
  if (!matSibExcluded && matSibTotal > 0) {
    const share = matSibTotal === 1 ? f(1, 6) : f(1, 3);
    const basis =
      matSibTotal === 1
        ? '1/6 in Kalalah (An-Nisa 4:12)'
        : '1/3 shared equally by males & females (An-Nisa 4:12)';
    const perMat = div(share, f(matSibTotal));
    if (matBro > 0) {
      active.push({
        key: 'maternalBrothers',
        beneficiary: matBro > 1 ? 'Maternal Brothers' : 'Maternal Brother',
        arabicTitle: 'الأخ لأم',
        count: matBro,
        isSpouse: false,
        fixed: mul(perMat, f(matBro)),
        residuary: f(0),
        basis,
      });
    }
    if (matSis > 0) {
      active.push({
        key: 'maternalSisters',
        beneficiary: matSis > 1 ? 'Maternal Sisters' : 'Maternal Sister',
        arabicTitle: 'الأخت لأم',
        count: matSis,
        isSpouse: false,
        fixed: mul(perMat, f(matSis)),
        residuary: f(0),
        basis,
      });
    }
  }

  // Check Grandfather + Siblings (Muqasamah under Majority when grandfather alive & no father/son)
  const gfWithSiblingsMajority =
    input.school === 'majority' &&
    effectiveGrandfather === 1 &&
    !hasMaleDescendant &&
    (!fullSibExcludedByMaleAsc && (fullBro > 0 || fullSis > 0 || (!patSibExcluded && (patBro > 0 || patSis > 0))));

  if (effectiveGrandfather === 1 && !gfWithSiblingsMajority) {
    if (hasMaleDescendant) {
      active.push({
        key: 'grandfather',
        beneficiary: 'Paternal Grandfather',
        arabicTitle: 'الجد',
        count: 1,
        isSpouse: false,
        fixed: f(1, 6),
        residuary: f(0),
        basis: '1/6 fixed share (replaces absent Father).',
      });
    } else if (daughters > 0) {
      active.push({
        key: 'grandfather',
        beneficiary: 'Paternal Grandfather',
        arabicTitle: 'الجد',
        count: 1,
        isSpouse: false,
        fixed: f(1, 6),
        residuary: f(0),
        basis: '1/6 fixed + residuary with daughter(s).',
      });
    } else {
      active.push({
        key: 'grandfather',
        beneficiary: 'Paternal Grandfather',
        arabicTitle: 'الجد',
        count: 1,
        isSpouse: false,
        fixed: f(0),
        residuary: f(0),
        basis: 'Residuary (replaces absent Father).',
      });
    }
  }

  // Full Sisters fixed shares (only when no sons, no father, no full brothers, no daughters, not gf-muqasamah)
  if (!fullSibExcludedByMaleAsc && !gfWithSiblingsMajority && fullSis > 0 && fullBro === 0 && !hasChildren) {
    active.push({
      key: 'fullSisters',
      beneficiary: fullSis > 1 ? 'Full Sisters' : 'Full Sister',
      arabicTitle: fullSis > 1 ? 'الأخوات الشقيقات' : 'الأخت الشقيقة',
      count: fullSis,
      isSpouse: false,
      fixed: fullSis === 1 ? f(1, 2) : f(2, 3),
      residuary: f(0),
      basis: fullSis === 1 ? '1/2 in Kalalah (An-Nisa 4:176)' : '2/3 shared in Kalalah (An-Nisa 4:176)',
    });
  }

  // Paternal Sisters fixed shares (when not excluded, no patBro, no children, no fullSis >= 2)
  if (!patSibExcluded && !gfWithSiblingsMajority && patSis > 0 && patBro === 0 && !hasChildren) {
    if (fullSis === 1 && fullBro === 0) {
      active.push({
        key: 'paternalSisters',
        beneficiary: patSis > 1 ? 'Paternal Sisters' : 'Paternal Sister',
        arabicTitle: 'الأخت لأب',
        count: patSis,
        isSpouse: false,
        fixed: f(1, 6),
        residuary: f(0),
        basis: '1/6 completing the 2/3 sisters\' share alongside 1 Full Sister.',
      });
    } else if (fullSis === 0 && fullBro === 0) {
      active.push({
        key: 'paternalSisters',
        beneficiary: patSis > 1 ? 'Paternal Sisters' : 'Paternal Sister',
        arabicTitle: 'الأخت لأب',
        count: patSis,
        isSpouse: false,
        fixed: patSis === 1 ? f(1, 2) : f(2, 3),
        residuary: f(0),
        basis: patSis === 1 ? '1/2 in Kalalah (An-Nisa 4:176)' : '2/3 shared in Kalalah (An-Nisa 4:176)',
      });
    } else if (fullSis >= 2 && fullBro === 0) {
      pushExcluded('paternalSisters', 'Paternal Sister', 'الأخت لأب', patSis, 'Exhausted 2/3 share by 2+ Full Sisters with no Paternal Brother.');
    }
  }

  // Compute sum of fixed shares & base denominator (Asl al-Mas'alah)
  let baseDen = 1n;
  for (const h of active) {
    if (h.fixed.n > 0n) baseDen = lcm(baseDen, h.fixed.d);
  }
  const totalFixed = active.reduce((acc, h) => add(acc, h.fixed), f(0));
  let remainder = sub(f(1), totalFixed);

  let caseType: InheritanceReport['caseType'] = specialCaseLabel ?? 'Balanced (Adilah)';
  let finalDen = baseDen;

  // 3. Handle Awl if fixed shares exceed 1
  if (gt(totalFixed, f(1))) {
    caseType = 'Awl (Proportional Reduction)';
    const sumNumerators = active.reduce((acc, h) => acc + (h.fixed.n * baseDen) / h.fixed.d, 0n);
    finalDen = sumNumerators;
    for (const h of active) {
      if (h.fixed.n > 0n) {
        const scaledN = (h.fixed.n * baseDen) / h.fixed.d;
        h.fixed = f(scaledN, sumNumerators);
      }
    }
    remainder = f(0);
    notes.push(`Awl occurred: Fixed shares exceeded 1 (${fracStr(totalFixed)}). The base denominator increased from ${baseDen.toString()} to ${sumNumerators.toString()} to reduce shares proportionally.`);
  } else if (gt(remainder, f(0))) {
    // 4. Assign Residuary (Asabah)
    let assignedResiduary = false;

    if (sons > 0) {
      const units = BigInt(sons * 2 + daughters);
      const unitShare = div(remainder, f(units));
      active.push({
        key: 'sons',
        beneficiary: sons > 1 ? 'Sons' : 'Son',
        arabicTitle: sons > 1 ? 'الأبناء' : 'الابن',
        count: sons,
        isSpouse: false,
        fixed: f(0),
        residuary: mul(unitShare, f(sons * 2)),
        basis: daughters > 0 ? 'Residuary 2:1 with Daughter(s) (An-Nisa 4:11)' : 'Residuary (Asabah) — entire remainder.',
      });
      if (daughters > 0) {
        active.push({
          key: 'daughters',
          beneficiary: daughters > 1 ? 'Daughters' : 'Daughter',
          arabicTitle: daughters > 1 ? 'البنات' : 'البنت',
          count: daughters,
          isSpouse: false,
          fixed: f(0),
          residuary: mul(unitShare, f(daughters)),
          basis: 'Residuary 1:2 with Son(s) (An-Nisa 4:11)',
        });
      }
      assignedResiduary = true;
    } else if (father === 1) {
      const fHeir = active.find((h) => h.key === 'father');
      if (fHeir) {
        fHeir.residuary = add(fHeir.residuary, remainder);
        assignedResiduary = true;
      }
    } else if (gfWithSiblingsMajority) {
      // Majority (Maliki/Shafi'i/Hanbali): Grandfather shares remainder with full/paternal siblings via Muqasamah (min 1/6 if better, or 1/3 of remainder)
      const sibBro = fullBro > 0 || fullSis > 0 ? fullBro : patBro;
      const sibSis = fullBro > 0 || fullSis > 0 ? fullSis : patSis;
      const useFull = fullBro > 0 || fullSis > 0;
      const totalUnits = BigInt(2 + sibBro * 2 + sibSis);
      const muqasamahShare = mul(remainder, f(2, totalUnits));
      const oneThirdRem = mul(remainder, f(1, 3));
      const oneSixthTotal = f(1, 6);

      let gfShare = muqasamahShare;
      let gfBasis = 'Majority (Muqasamah): Shares remainder with siblings (2 units for Grandfather).';
      if (gt(oneThirdRem, gfShare)) {
        gfShare = oneThirdRem;
        gfBasis = 'Majority: 1/3 of remainder (more favorable than Muqasamah).';
      }
      if (gt(oneSixthTotal, gfShare) && !gt(oneSixthTotal, remainder)) {
        gfShare = oneSixthTotal;
        gfBasis = 'Majority: Minimum 1/6 of total estate (more favorable).';
      }
      active.push({
        key: 'grandfather',
        beneficiary: 'Paternal Grandfather',
        arabicTitle: 'الجد',
        count: 1,
        isSpouse: false,
        fixed: f(0),
        residuary: gfShare,
        basis: gfBasis,
      });
      const sibRem = sub(remainder, gfShare);
      const sibUnits = BigInt(sibBro * 2 + sibSis);
      if (gt(sibRem, f(0)) && sibUnits > 0n) {
        if (sibBro > 0) {
          active.push({
            key: useFull ? 'fullBrothers' : 'paternalBrothers',
            beneficiary: useFull ? (sibBro > 1 ? 'Full Brothers' : 'Full Brother') : sibBro > 1 ? 'Paternal Brothers' : 'Paternal Brother',
            arabicTitle: useFull ? 'الأخ الشقيق' : 'الأخ لأب',
            count: sibBro,
            isSpouse: false,
            fixed: f(0),
            residuary: mul(sibRem, f(sibBro * 2, sibUnits)),
            basis: 'Residuary sharing remainder with Paternal Grandfather.',
          });
        }
        if (sibSis > 0) {
          active.push({
            key: useFull ? 'fullSisters' : 'paternalSisters',
            beneficiary: useFull ? (sibSis > 1 ? 'Full Sisters' : 'Full Sister') : sibSis > 1 ? 'Paternal Sisters' : 'Paternal Sister',
            arabicTitle: useFull ? 'الأخت الشقيقة' : 'الأخت لأب',
            count: sibSis,
            isSpouse: false,
            fixed: f(0),
            residuary: mul(sibRem, f(sibSis, sibUnits)),
            basis: 'Residuary sharing remainder with Paternal Grandfather.',
          });
        }
      }
      notes.push('Scholarly choice applied: Majority view (Maliki, Shafi\'i, Hanbali) allowing Paternal Grandfather to share with siblings (Muqasamah or best of 1/3 remainder / 1/6 estate). Switch to Hanafi for comparison.');
      assignedResiduary = true;
    } else if (effectiveGrandfather === 1) {
      const gfHeir = active.find((h) => h.key === 'grandfather');
      if (gfHeir) {
        gfHeir.residuary = add(gfHeir.residuary, remainder);
        assignedResiduary = true;
      }
    } else if (!fullSibExcludedByMaleAsc && fullBro > 0) {
      const units = BigInt(fullBro * 2 + fullSis);
      const unitShare = div(remainder, f(units));
      active.push({
        key: 'fullBrothers',
        beneficiary: fullBro > 1 ? 'Full Brothers' : 'Full Brother',
        arabicTitle: 'الأخ الشقيق',
        count: fullBro,
        isSpouse: false,
        fixed: f(0),
        residuary: mul(unitShare, f(fullBro * 2)),
        basis: fullSis > 0 ? 'Residuary 2:1 with Full Sister(s) (An-Nisa 4:176)' : 'Residuary (Asabah bi-Nafsihi).',
      });
      if (fullSis > 0) {
        active.push({
          key: 'fullSisters',
          beneficiary: fullSis > 1 ? 'Full Sisters' : 'Full Sister',
          arabicTitle: 'الأخت الشقيقة',
          count: fullSis,
          isSpouse: false,
          fixed: f(0),
          residuary: mul(unitShare, f(fullSis)),
          basis: 'Residuary 1:2 with Full Brother(s) (An-Nisa 4:176)',
        });
      }
      assignedResiduary = true;
    } else if (fullSisterAsabahWithDaughter) {
      active.push({
        key: 'fullSisters',
        beneficiary: fullSis > 1 ? 'Full Sisters' : 'Full Sister',
        arabicTitle: 'الأخت الشقيقة',
        count: fullSis,
        isSpouse: false,
        fixed: f(0),
        residuary: remainder,
        basis: 'Asabah ma\'a Ghayrihi: Takes remainder alongside surviving Daughter(s).',
      });
      assignedResiduary = true;
    } else if (!patSibExcluded && patBro > 0) {
      const units = BigInt(patBro * 2 + patSis);
      const unitShare = div(remainder, f(units));
      active.push({
        key: 'paternalBrothers',
        beneficiary: patBro > 1 ? 'Paternal Brothers' : 'Paternal Brother',
        arabicTitle: 'الأخ لأب',
        count: patBro,
        isSpouse: false,
        fixed: f(0),
        residuary: mul(unitShare, f(patBro * 2)),
        basis: patSis > 0 ? 'Residuary 2:1 with Paternal Sister(s).' : 'Residuary (Asabah bi-Nafsihi).',
      });
      if (patSis > 0) {
        active.push({
          key: 'paternalSisters',
          beneficiary: patSis > 1 ? 'Paternal Sisters' : 'Paternal Sister',
          arabicTitle: 'الأخت لأب',
          count: patSis,
          isSpouse: false,
          fixed: f(0),
          residuary: mul(unitShare, f(patSis)),
          basis: 'Residuary 1:2 with Paternal Brother(s).',
        });
      }
      assignedResiduary = true;
    } else if (!patSibExcluded && daughters > 0 && patSis > 0) {
      active.push({
        key: 'paternalSisters',
        beneficiary: patSis > 1 ? 'Paternal Sisters' : 'Paternal Sister',
        arabicTitle: 'الأخت لأب',
        count: patSis,
        isSpouse: false,
        fixed: f(0),
        residuary: remainder,
        basis: 'Asabah ma\'a Ghayrihi: Takes remainder alongside Daughter(s).',
      });
      assignedResiduary = true;
    }

    if (assignedResiduary) {
      remainder = f(0);
      if (totalFixed.n === 0n) caseType = 'Residuary Only';
    } else {
      // 5. Handle Radd (Return)
      const raddPool = active.filter((h) => (input.raddRule === 'spouse_included' ? true : !h.isSpouse) && h.fixed.n > 0n);
      if (raddPool.length > 0) {
        const poolTotal = raddPool.reduce((acc, h) => add(acc, h.fixed), f(0));
        for (const h of raddPool) {
          const extra = mul(remainder, div(h.fixed, poolTotal));
          h.fixed = add(h.fixed, extra);
        }
        remainder = f(0);
        caseType = 'Radd (Proportional Return)';
        notes.push(
          input.raddRule === 'majority_no_spouse'
            ? 'Radd applied: Remainder returned proportionally to eligible fixed-share blood heirs (excluding spouses, per the Majority view).'
            : 'Radd applied including spouse share proportionally (minority/modern statutory option).'
        );
      } else {
        caseType = 'Bayt al-Mal / Dhawu al-Arham';
        notes.push('A remaining portion has no standard Asabah or Radd blood heir. Per classical jurisprudence, it passes to Dhawu al-Arham (distant relatives) or Bayt al-Mal (Islamic public treasury). Please consult a qualified scholar.');
      }
    }
  }

  // Build final exact result list
  const heirs: HeirShareResult[] = active.map((h) => {
    const total = add(h.fixed, h.residuary);
    const perPerson = div(total, f(h.count));
    const pct = toNumber(total) * 100;
    const perPct = toNumber(perPerson) * 100;
    const ruleType: HeirShareResult['ruleType'] =
      h.fixed.n > 0n && h.residuary.n > 0n
        ? 'Fixed + Residuary'
        : h.residuary.n > 0n
          ? 'Residuary (Asabah)'
          : 'Fixed (Fard)';
    return {
      key: h.key,
      beneficiary: h.beneficiary,
      arabicTitle: h.arabicTitle,
      count: h.count,
      ruleType,
      fractionLabel: fracStr(total),
      perPersonFractionLabel: fracStr(perPerson),
      percentage: Number(pct.toFixed(4)),
      perPersonPercentage: Number(perPct.toFixed(4)),
      totalAmount: Number((net * toNumber(total)).toFixed(2)),
      perPersonAmount: Number((net * toNumber(perPerson)).toFixed(2)),
      basis: h.basis,
    };
  });

  // Update final denominator from exact results
  for (const h of heirs) {
    const parts = h.fractionLabel.split('/');
    if (parts.length === 2) finalDen = lcm(finalDen, BigInt(parts[1]));
  }

  const totalAssignedPct = heirs.reduce((s, h) => s + h.percentage, 0);
  const remainingEstate = Math.max(0, Number((net * toNumber(remainder)).toFixed(2)));

  return {
    grossEstate: gross,
    funeralExpenses: funeral,
    debts,
    requestedWasiyyah: reqWasiyyah,
    allowedWasiyyah: Number(allowedWasiyyah.toFixed(2)),
    wasiyyahCapped,
    netDistributableEstate: Number(net.toFixed(2)),
    baseDenominator: Number(baseDen),
    finalDenominator: Number(finalDen),
    caseType,
    totalAssignedPercentage: Number(totalAssignedPct.toFixed(4)),
    remainingEstate,
    heirs,
    excludedHeirs: excluded,
    notes,
    references,
  };
}

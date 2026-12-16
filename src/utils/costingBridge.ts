export const COSTING_STORAGE_KEY = 'edelveis_costing_workspace_v3';
export const COSTING_UPDATED_EVENT = 'edelveis-costing-updated';

interface StoredMachine {
  id: string;
  qty?: string;
  replacementCost?: string;
  amortMonths?: string;
  serviceMonthly?: string;
  consumablesMonthly?: string;
  clickOrUnitCost?: string;
  powerKw?: string;
  areaSqm?: string;
  operatorSalary?: string;
  realHoursMonth?: string;
  realSpeedPerHour?: string;
  setupMinutes?: string;
}

interface StoredMaterial {
  id: string;
  buyPrice?: string;
  wastePct?: string;
  makereadyUnits?: string;
}

interface StoredOverhead {
  id: string;
  group?: string;
  monthlyCost?: string;
  applyEsv?: boolean;
}

interface StoredPostpress {
  id: string;
  ratePerUnitOr1000?: string;
  consumableCost?: string;
  minOrderFee?: string;
}

interface StoredFinance {
  totalPlantAreaSqm?: string;
  electricityTariff?: string;
  esvPct?: string;
  plannedDirectCostMonth?: string;
  vatPct?: string;
  defectReservePct?: string;
  paymentDelayCostPct?: string;
  marginMass?: string;
  marginBase?: string;
  marginComplex?: string;
  marginRollLabel?: string;
  minFloorMargin?: string;
}

export interface LiveCostingModel {
  hasLiveData: boolean;
  facilityPerSqm: number;
  totalOverheadsMonth: number;
  overheadPct: number;
  defectReservePct: number;
  vatPct: number;
  a1PrecutPer1000: number;
  a1PrecutMinFee: number;
  paperPriceKgOverrides: Record<string, number>;
  paperPriceSqmOverrides: Record<string, number>;
  tariffOverrides: Partial<{
    ctpPlateB2: number;
    makereadyB2Color: number;
    makereadyB2Bw: number;
    runB2Color: number;
    runB2Bw: number;
    sra3ClickColor: number;
    sra3ClickBw: number;
    sra3ClickBwEcon: number;
    runA1Bw: number;
    makereadyA1Bw: number;
    wfPrintSqm: number;
    lamination1C: number;
    folding1C: number;
    creasing1C: number;
    staple1C: number;
    kbs1C: number;
    hardcover1C: number;
    trimming1C: number;
    packPerBox1C: number;
  }>;
  summaryMetrics: {
    bhrC7090: number;
    bhrDominant: number;
    bhrPerforma: number;
    clickC7090Total: number;
    ctpPrice: number;
  };
}

const num = (v?: string): number => {
  if (!v) return 0;
  const n = parseFloat(String(v).replace(',', '.').replace(/\s+/g, ''));
  return isNaN(n) ? 0 : n;
};

export function loadLiveCostingModel(): LiveCostingModel | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(COSTING_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const machines: StoredMachine[] = data.machines || [];
    const materials: StoredMaterial[] = data.materials || [];
    const overheads: StoredOverhead[] = data.overheads || [];
    const postpress: StoredPostpress[] = data.postpress || [];
    const fin: StoredFinance = data.finance || {};

    const esvMult = 1 + (num(fin.esvPct) || 22) / 100;
    const elecTariff = num(fin.electricityTariff);
    const totalArea = Math.max(1, num(fin.totalPlantAreaSqm) || 2500);

    let facilityTotal = 0;
    let totalOverheadsMonth = 0;
    overheads.forEach(o => {
      const base = num(o.monthlyCost);
      const val = o.applyEsv ? base * esvMult : base;
      totalOverheadsMonth += val;
      if (o.group === 'Приміщення та комуналка') {
        facilityTotal += val;
      }
    });

    const facilityPerSqm = facilityTotal / totalArea;
    const plannedDirect = num(fin.plannedDirectCostMonth);
    const overheadPct = plannedDirect > 0 ? Number(((totalOverheadsMonth / plannedDirect) * 100).toFixed(1)) : 0;
    const defectReservePct = num(fin.defectReservePct);
    const vatPct = num(fin.vatPct) || 20;

    const calcM = (id: string) => {
      const m = machines.find(x => x.id === id);
      if (!m) return { bhr: 0, runCost: 0, setupCost: 0 };
      const repl = num(m.replacementCost);
      const amortM = num(m.amortMonths);
      const amort = repl > 0 && amortM > 0 ? repl / amortM : 0;
      const hours = num(m.realHoursMonth);
      const elec = num(m.powerKw) * elecTariff * hours;
      const space = num(m.areaSqm) * facilityPerSqm;
      const salary = num(m.operatorSalary) * esvMult;
      const monthly = amort + num(m.serviceMonthly) + num(m.consumablesMonthly) + elec + space + salary;
      const bhr = hours > 0 ? monthly / hours : 0;
      const speed = num(m.realSpeedPerHour);
      const runCost = speed > 0 ? bhr / speed + num(m.clickOrUnitCost) : num(m.clickOrUnitCost);
      const setupCost = bhr > 0 && num(m.setupMinutes) > 0 ? bhr * (num(m.setupMinutes) / 60) : 0;
      return { bhr, runCost, setupCost };
    };

    const mC7090 = calcM('m-c7090');
    const m958 = calcM('m-958');
    const mC368 = calcM('m-c368');
    const mDom = calcM('m-dom744');
    const mPerf = calcM('m-performa');
    const mPlaneta = calcM('m-planeta');
    const mRol = calcM('m-roland');
    const mMimaki = calcM('m-mimaki');

    const matPrice = (id: string) => num(materials.find(x => x.id === id)?.buyPrice);
    const ppRow = (id: string) => postpress.find(x => x.id === id);

    const paperPriceKgOverrides: Record<string, number> = {};
    if (matPrice('mat-off70') > 0) paperPriceKgOverrides['off_70'] = matPrice('mat-off70');
    if (matPrice('mat-off80') > 0) {
      paperPriceKgOverrides['off_80'] = matPrice('mat-off80');
      paperPriceKgOverrides['off_100'] = matPrice('mat-off80') + 2;
    }
    if (matPrice('mat-coat130') > 0) {
      paperPriceKgOverrides['coat_115'] = matPrice('mat-coat130');
      paperPriceKgOverrides['coat_130'] = matPrice('mat-coat130');
    }
    if (matPrice('mat-coat170') > 0) {
      paperPriceKgOverrides['coat_150'] = matPrice('mat-coat170');
      paperPriceKgOverrides['coat_170'] = matPrice('mat-coat170');
    }
    if (matPrice('mat-coat250') > 0) {
      paperPriceKgOverrides['coat_200'] = matPrice('mat-coat250');
      paperPriceKgOverrides['coat_250'] = matPrice('mat-coat250');
      paperPriceKgOverrides['coat_300'] = matPrice('mat-coat250') + 2;
    }
    if (matPrice('mat-coat350') > 0) paperPriceKgOverrides['coat_350'] = matPrice('mat-coat350');

    const paperPriceSqmOverrides: Record<string, number> = {};
    if (matPrice('mat-wf-banner') > 0) paperPriceSqmOverrides['banner_440'] = matPrice('mat-wf-banner');
    if (matPrice('mat-wf-oracal') > 0) paperPriceSqmOverrides['citylight_150'] = matPrice('mat-wf-oracal');

    const tariffOverrides: LiveCostingModel['tariffOverrides'] = {};
    if (matPrice('mat-ctp') > 0) tariffOverrides.ctpPlateB2 = matPrice('mat-ctp');
    if (mDom.setupCost > 0) tariffOverrides.makereadyB2Color = Math.round(mDom.setupCost);
    if (mRol.setupCost > 0) tariffOverrides.makereadyB2Bw = Math.round(mRol.setupCost);
    if (mDom.runCost > 0) tariffOverrides.runB2Color = Number(mDom.runCost.toFixed(4));
    if (mRol.runCost > 0) tariffOverrides.runB2Bw = Number(mRol.runCost.toFixed(4));

    const clickColMat = matPrice('mat-click-col');
    const clickBwMat = matPrice('mat-click-bw');
    const c7090PerSheet = mC7090.runCost > 0 ? mC7090.runCost : clickColMat;
    if (c7090PerSheet > 0) tariffOverrides.sra3ClickColor = Number(c7090PerSheet.toFixed(2));
    const bwPerSheet = m958.runCost > 0 ? m958.runCost : clickBwMat;
    if (bwPerSheet > 0) tariffOverrides.sra3ClickBw = Number(bwPerSheet.toFixed(2));
    if (mC368.runCost > 0) tariffOverrides.sra3ClickBwEcon = Number(mC368.runCost.toFixed(2));
    if (mPlaneta.runCost > 0) tariffOverrides.runA1Bw = Number(mPlaneta.runCost.toFixed(4));
    if (mPlaneta.setupCost > 0) tariffOverrides.makereadyA1Bw = Math.round(mPlaneta.setupCost);
    if (mMimaki.runCost > 0) tariffOverrides.wfPrintSqm = Math.round(mMimaki.runCost);

    const ppFold = ppRow('pp-fold');
    if (ppFold && num(ppFold.ratePerUnitOr1000) > 0) tariffOverrides.folding1C = Number((num(ppFold.ratePerUnitOr1000) / 1000).toFixed(4));
    const ppCrease = ppRow('pp-crease');
    if (ppCrease && num(ppCrease.ratePerUnitOr1000) > 0) tariffOverrides.creasing1C = Number((num(ppCrease.ratePerUnitOr1000) / 1000).toFixed(4));
    const ppStaple = ppRow('pp-staple');
    if (ppStaple && num(ppStaple.ratePerUnitOr1000) > 0) tariffOverrides.staple1C = Number((num(ppStaple.ratePerUnitOr1000) + num(ppStaple.consumableCost)).toFixed(3));
    const ppKbs = ppRow('pp-kbs');
    if (ppKbs && num(ppKbs.ratePerUnitOr1000) > 0) tariffOverrides.kbs1C = Number((num(ppKbs.ratePerUnitOr1000) + num(ppKbs.consumableCost)).toFixed(3));
    const pp7bc = ppRow('pp-7bc');
    if (pp7bc && num(pp7bc.ratePerUnitOr1000) > 0) tariffOverrides.hardcover1C = Number((num(pp7bc.ratePerUnitOr1000) + num(pp7bc.consumableCost)).toFixed(2));
    const ppPack = ppRow('pp-pack');
    if (ppPack && num(ppPack.ratePerUnitOr1000) > 0) tariffOverrides.packPerBox1C = Number((num(ppPack.ratePerUnitOr1000) + num(ppPack.consumableCost)).toFixed(2));
    const ppCut = ppRow('pp-cut');
    if (ppCut && num(ppCut.ratePerUnitOr1000) > 0) tariffOverrides.trimming1C = Number((num(ppCut.ratePerUnitOr1000) / 1000).toFixed(4));

    const ppA1 = ppRow('pp-precut-a1');
    const a1PrecutPer1000 = ppA1 ? num(ppA1.ratePerUnitOr1000) : 0;
    const a1PrecutMinFee = ppA1 ? num(ppA1.minOrderFee) : 0;

    return {
      hasLiveData: true,
      facilityPerSqm,
      totalOverheadsMonth,
      overheadPct,
      defectReservePct,
      vatPct,
      a1PrecutPer1000,
      a1PrecutMinFee,
      paperPriceKgOverrides,
      paperPriceSqmOverrides,
      tariffOverrides,
      summaryMetrics: {
        bhrC7090: Math.round(mC7090.bhr),
        bhrDominant: Math.round(mDom.bhr),
        bhrPerforma: Math.round(mPerf.bhr),
        clickC7090Total: Number(c7090PerSheet.toFixed(2)),
        ctpPrice: matPrice('mat-ctp')
      }
    };
  } catch {
    return null;
  }
}

// ============================================================================
// PRODUCTION MACHINE ROUTING ENGINE (ТОВ «Альфа і Омега» / «Едельвейс і К»)
// ============================================================================

export type PressMachineId =
  | 'm-planeta'
  | 'm-dom744'
  | 'm-performa'
  | 'm-c7090'
  | 'm-958'
  | 'm-c368'
  | 'm-mimaki'
  | 'm-al400';

export type PressTechSheet = 'A1' | 'B2' | 'SRA3' | 'WF' | 'FLEXO';
export type PressColorMode = '4+4' | '4+0' | '5+0' | '1+1' | '1+0';

export interface PressMachineProfile {
  id: PressMachineId;
  shortName: string;
  fullName: string;
  sheetMode: PressTechSheet;
  maxW: number;
  maxH: number;
  minSheets: number;
  maxColors: number;
  supportsColor: boolean;
  supportsBw: boolean;
  colorAutoEnabled: boolean;
  badgeText: string;
  ruleSummary: string;
}

export const PRESS_MACHINES: Record<PressMachineId, PressMachineProfile> = {
  'm-planeta': {
    id: 'm-planeta',
    shortName: 'Planeta 1+1 (A1)',
    fullName: 'Planeta (Планєта 1+1, формат A1)',
    sheetMode: 'A1',
    maxW: 640,
    maxH: 900,
    minSheets: 500,
    maxColors: 1,
    supportsColor: false,
    supportsBw: true,
    colorAutoEnabled: false,
    badgeText: 'Офсет A1 · 1+1 · від 500 арк.',
    ruleSummary: 'Тільки формат A1, ч/б 1+1, від 500 друкарських аркушів A1'
  },
  'm-dom744': {
    id: 'm-dom744',
    shortName: 'Dominant 744 (B2)',
    fullName: 'Dominant 744 (Домінант 4+4, 500×700)',
    sheetMode: 'B2',
    maxW: 500,
    maxH: 700,
    minSheets: 500,
    maxColors: 4,
    supportsColor: true,
    supportsBw: false,
    colorAutoEnabled: true,
    badgeText: 'Офсет B2 · 4+4 · від 500 шт',
    ruleSummary: 'Формат до 500×700 мм, 4+4 (4 фарби), тираж від 500 шт'
  },
  'm-performa': {
    id: 'm-performa',
    shortName: 'Performa (5 фарб)',
    fullName: 'Performa (Перформа 5 фарб, 500×700)',
    sheetMode: 'B2',
    maxW: 500,
    maxH: 700,
    minSheets: 100,
    maxColors: 5,
    supportsColor: true,
    supportsBw: true,
    colorAutoEnabled: true,
    badgeText: 'Офсет B2 · 5 фарб · від 100 шт',
    ruleSummary: 'Формат 500×700 мм, до 5 фарб (CMYK + Pantone/лак), тираж від 100 шт'
  },
  'm-c7090': {
    id: 'm-c7090',
    shortName: 'Konica C7090',
    fullName: 'Konica Minolta AccurioPress C7090 (Цифра колір)',
    sheetMode: 'SRA3',
    maxW: 320,
    maxH: 450,
    minSheets: 1,
    maxColors: 4,
    supportsColor: true,
    supportsBw: false,
    colorAutoEnabled: true,
    badgeText: 'Цифра SRA3 · колір · малі тиражі',
    ruleSummary: 'Усі менші кольорові тиражі (формат до SRA3 320×450 мм)'
  },
  'm-958': {
    id: 'm-958',
    shortName: 'Konica PRO 958',
    fullName: 'Konica Minolta bizhub PRO 958 (Цифра Ч/Б)',
    sheetMode: 'SRA3',
    maxW: 320,
    maxH: 450,
    minSheets: 1,
    maxColors: 1,
    supportsColor: false,
    supportsBw: true,
    colorAutoEnabled: false,
    badgeText: 'Цифра SRA3 · ч/б · малі тиражі',
    ruleSummary: 'Усі малі ч/б тиражі (1+0 / 1+1, формат до SRA3)'
  },
  'm-c368': {
    id: 'm-c368',
    shortName: 'Konica C368 (Ч/Б економ)',
    fullName: 'Konica Minolta bizhub C368 (Ч/Б економ)',
    sheetMode: 'SRA3',
    maxW: 320,
    maxH: 450,
    minSheets: 1,
    maxColors: 1,
    supportsColor: false, // Колір технічно дешевий, але поки не використовуємо в прорахунках
    supportsBw: true,
    colorAutoEnabled: false,
    badgeText: 'Цифра SRA3 · дешевий ч/б',
    ruleSummary: 'Малі бюджетні ч/б тиражі (колір дешевий — поки у резерві)'
  },
  'm-mimaki': {
    id: 'm-mimaki',
    shortName: 'Mimaki (1600 мм)',
    fullName: 'Mimaki (Широкоформатний друк до 1600 мм)',
    sheetMode: 'WF',
    maxW: 1600,
    maxH: 10000,
    minSheets: 1,
    maxColors: 4,
    supportsColor: true,
    supportsBw: true,
    colorAutoEnabled: true,
    badgeText: 'Широкоформат · до 1600 мм',
    ruleSummary: 'Плакати, банери, афіші, самоклейка (рулон до 1600 мм)'
  },
  'm-al400': {
    id: 'm-al400',
    shortName: 'AccurioLabel 400',
    fullName: 'Konica Minolta AccurioLabel 400 + Scorpio (Рулонна етикетка)',
    sheetMode: 'FLEXO',
    maxW: 330,
    maxH: 1000,
    minSheets: 1,
    maxColors: 4,
    supportsColor: true,
    supportsBw: true,
    colorAutoEnabled: true,
    badgeText: 'Рулонна етикетка · 330 мм',
    ruleSummary: 'Цифровий рулонний друк етикетки на втулці (полотно 330 мм)'
  }
};

export interface MachineRoutingInput {
  productTech: PressTechSheet;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  quantity: number;
  pages: number;
  isMultipage: boolean;
  colorMode: PressColorMode;
  manualMachineId?: PressMachineId | 'auto';
}

export interface MachineRoutingResult {
  machine: PressMachineProfile;
  recommendedId: PressMachineId;
  isManualOverride: boolean;
  reason: string;
  warning?: string;
  eligibleIds: PressMachineId[];
  estimatedB2Sheets: number;
  estimatedA1Sheets: number;
}

function fitsSheet(w: number, h: number, maxW: number, maxH: number): boolean {
  const minSide = Math.min(w, h);
  const maxSide = Math.max(w, h);
  const sheetMin = Math.min(maxW, maxH);
  const sheetMax = Math.max(maxW, maxH);
  return minSide <= sheetMin && maxSide <= sheetMax;
}

function estimatePressSheetsPerRun(
  widthMm: number,
  heightMm: number,
  bleedMm: number,
  quantity: number,
  isMultipage: boolean,
  sheetW: number,
  sheetH: number
): number {
  const itemW = widthMm + bleedMm * 2;
  const itemH = heightMm + bleedMm * 2;
  const usableW = Math.max(10, sheetW - 16);
  const usableH = Math.max(10, sheetH - 20);
  const per0 = Math.floor(usableW / itemW) * Math.floor(usableH / itemH);
  const per90 = Math.floor(usableW / itemH) * Math.floor(usableH / itemW);
  const perSheet = Math.max(1, per0, per90);
  // Для багатошпальтних виробів (журнали/книги): 1 спуск (1 комплект форм / 1 зошит) = quantity друкарських аркушів.
  // Для листової продукції (листівки/візитівки/буклети): на 1 друкарський аркуш лягає perSheet виробів, які потім ріжемо → Math.ceil(quantity / perSheet).
  if (isMultipage) {
    return Math.max(1, quantity);
  }
  return Math.max(1, Math.ceil(quantity / perSheet));
}

export function selectOptimalMachine(input: MachineRoutingInput): MachineRoutingResult {
  const { productTech, widthMm, heightMm, bleedMm, quantity, isMultipage, colorMode, manualMachineId } = input;

  const estB2 = estimatePressSheetsPerRun(widthMm, heightMm, bleedMm, quantity, isMultipage, 500, 700);
  const estA1 = estimatePressSheetsPerRun(widthMm, heightMm, bleedMm, quantity, isMultipage, 620, 880);

  // 1. Special technologies (Wide Format & Roll Labels)
  if (productTech === 'WF') {
    const m = PRESS_MACHINES['m-mimaki'];
    return {
      machine: m,
      recommendedId: 'm-mimaki',
      isManualOverride: false,
      reason: 'Широкоформатна продукція → Mimaki (до 1600 мм)',
      eligibleIds: ['m-mimaki'],
      estimatedB2Sheets: estB2,
      estimatedA1Sheets: estA1
    };
  }
  if (productTech === 'FLEXO') {
    const m = PRESS_MACHINES['m-al400'];
    return {
      machine: m,
      recommendedId: 'm-al400',
      isManualOverride: false,
      reason: 'Рулонна етикетка на втулці → AccurioLabel 400 + Scorpio',
      eligibleIds: ['m-al400'],
      estimatedB2Sheets: estB2,
      estimatedA1Sheets: estA1
    };
  }

  const itemW = widthMm + bleedMm * 2;
  const itemH = heightMm + bleedMm * 2;
  const fitsSRA3 = fitsSheet(itemW, itemH, 310, 440);
  const fitsB2 = fitsSheet(itemW, itemH, 488, 682);
  const isBw = colorMode === '1+1' || colorMode === '1+0';
  const isFiveColor = colorMode === '5+0';

  let recommendedId: PressMachineId = 'm-c7090';
  let reason = '';
  let warning: string | undefined;
  const eligibleIds: PressMachineId[] = [];

  if (isBw) {
    // Ч/Б маршрутизація: Planeta (тільки А1 від 500 арк.) vs Konica PRO 958 та C368 (малі ч/б тиражі)
    if (estA1 >= 500 || (!fitsB2 && quantity >= 500)) {
      recommendedId = 'm-planeta';
      reason = `Ч/Б (${colorMode}), ~${estA1.toLocaleString('uk-UA')} друк. арк. A1 (≥ 500) → Planeta 1+1 (A1)`;
    } else if (fitsSRA3) {
      recommendedId = 'm-958';
      reason = `Малий Ч/Б тираж (${colorMode}, ~${estA1} арк. A1 < 500) → Konica PRO 958 (або економ C368)`;
    } else if (fitsB2 && quantity >= 100) {
      recommendedId = 'm-performa';
      reason = `Ч/Б формат понад SRA3 (до 500×700), тираж ${quantity} шт → Performa (від 100 шт)`;
    } else {
      recommendedId = 'm-planeta';
      reason = `Великий формат A1 (${colorMode}) → Planeta 1+1`;
      if (estA1 < 500) {
        warning = `Увага: для Planeta A1 рекомендовано від 500 друк. арк. A1 (зараз ~${estA1} арк.)`;
      }
    }

    if (fitsSRA3) {
      eligibleIds.push('m-958', 'm-c368');
    }
    eligibleIds.push('m-planeta');
    if (fitsB2) eligibleIds.push('m-performa');
  } else if (isFiveColor) {
    // 5 фарб → тільки Performa (500×700, від 100 шт)
    recommendedId = 'm-performa';
    reason = `Друк у 5 фарб (5+0 / Pantone, 500×700) → Performa (від 100 шт)`;
    if (quantity < 100) {
      warning = `Увага: мінімальний рекомендований тираж для Performa — від 100 шт (зараз ${quantity} шт)`;
    }
    eligibleIds.push('m-performa');
  } else {
    // Кольоровий друк 4+4 або 4+0:
    // Dominant 744: до 500×700, 4+4, від 500 шт
    // Performa: до 500×700, 5 фарб, від 100 шт
    // Konica C7090: усі менші кольорові тиражі (SRA3)
    if (!fitsSRA3) {
      // Формат більший за SRA3 (наприклад А2, великі коробки, пакети, плакати B2)
      if (quantity >= 500 || estB2 >= 500) {
        recommendedId = 'm-dom744';
        reason = `Формат понад SRA3 (до 500×700), ${colorMode}, тираж ≥ 500 → Dominant 744`;
      } else {
        recommendedId = 'm-performa';
        reason = `Формат понад SRA3 (до 500×700), ${colorMode}, тираж ${quantity} шт (100–499) → Performa`;
        if (quantity < 100) {
          warning = `Формат більший за SRA3: Performa стартує від 100 шт (для ${quantity} шт розгляньте широкоформат Mimaki)`;
        }
      }
    } else {
      // Формат поміщається на SRA3 (візитівки, листівки, буклети, журнали А4/А5 тощо)
      if (estB2 >= 500) {
        recommendedId = 'm-dom744';
        reason = `Кольоровий тираж (${colorMode}), ${estB2.toLocaleString('uk-UA')} арк. B2 (≥ 500) → Dominant 744 (4+4)`;
      } else if (estB2 >= 100 && (isMultipage || quantity >= 500)) {
        recommendedId = 'm-performa';
        reason = `Середній офсетний тираж (${colorMode}, ${estB2} арк. B2, від 100 шт) → Performa (500×700)`;
      } else {
        recommendedId = 'm-c7090';
        reason = `Менший кольоровий тираж (${colorMode}, ${estB2} арк. B2) → цифрова Konica C7090`;
      }
    }

    if (fitsSRA3) eligibleIds.push('m-c7090');
    if (fitsB2) eligibleIds.push('m-performa', 'm-dom744');
    if (!fitsB2) eligibleIds.push('m-mimaki');
  }

  const chosenId: PressMachineId =
    manualMachineId && manualMachineId !== 'auto' && PRESS_MACHINES[manualMachineId]
      ? manualMachineId
      : recommendedId;

  const isManualOverride = Boolean(
    manualMachineId && manualMachineId !== 'auto' && chosenId !== recommendedId
  );

  // Add gentle threshold warning when user manually picks an offset machine below its minimum run
  let finalWarning = warning;
  if (isManualOverride) {
    if (chosenId === 'm-planeta' && estA1 < 500) {
      finalWarning = `Ручний вибір Planeta A1: розрахунково ~${estA1} арк. A1 (норма від 500 арк.)`;
    } else if (chosenId === 'm-dom744' && estB2 < 500 && quantity < 500) {
      finalWarning = `Ручний вибір Dominant 744: тираж ${quantity} шт (норма від 500 шт)`;
    } else if (chosenId === 'm-performa' && quantity < 100) {
      finalWarning = `Ручний вибір Performa: тираж ${quantity} шт (норма від 100 шт)`;
    } else if (chosenId === 'm-c368') {
      finalWarning = undefined;
    }
  }

  return {
    machine: PRESS_MACHINES[chosenId],
    recommendedId,
    isManualOverride,
    reason: isManualOverride
      ? `Ручний вибір: ${PRESS_MACHINES[chosenId].shortName} (автопідбір радив ${PRESS_MACHINES[recommendedId].shortName})`
      : reason,
    warning: finalWarning,
    eligibleIds: Array.from(new Set(eligibleIds)),
    estimatedB2Sheets: estB2,
    estimatedA1Sheets: estA1
  };
}

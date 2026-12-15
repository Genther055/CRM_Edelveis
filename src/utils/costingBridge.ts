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
    const mDom = calcM('m-dom744');
    const mPerf = calcM('m-performa');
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

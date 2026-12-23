import React, { useState, useEffect, useMemo } from 'react';
import ExcelJS from 'exceljs';
import { parseCrmUrl, syncCrmUrl } from '../utils/seoIntegration';
import { COSTING_UPDATED_EVENT } from '../utils/costingBridge';
import {
  Plus,
  Trash2,
  Save,
  Download,
  RotateCcw,
  Check,
  History,
  Cpu,
  Package,
  Building2,
  Scissors,
  Percent,
  Calculator
} from 'lucide-react';

type CostingSubTab = 'machines' | 'materials' | 'overheads' | 'postpress' | 'taxes' | 'summary';

interface MachineRow {
  id: string;
  group: 'Цифровий друк' | 'Рулонна етикетка' | 'Офсетний друк' | 'Широкоформат' | 'Постдрук і палітурка';
  name: string;
  spec: string;
  qty: string;
  replacementCost: string;     // Вартість заміни, грн
  amortMonths: string;         // Строк амортизації, міс
  serviceMonthly: string;      // Сервіс і запчастини, грн/міс
  consumablesMonthly: string;  // Розхідники / тонер / хімія, грн/міс (або 0 якщо клік)
  clickOrUnitCost: string;     // Клік / витратник на 1 арк. або 1 м, грн
  powerKw: string;             // Споживання, кВт
  areaSqm: string;             // Площа під машину + зона обслуговування, м²
  operatorSalary: string;      // ЗП оператора (на руки/брутто), грн/міс
  realHoursMonth: string;      // Реальні продуктивні год/міс (OEE)
  realSpeedPerHour: string;    // Реальна швидкість (арк/год або м/год)
  setupMinutes: string;        // Середній час приладки, хв
}

interface MaterialRow {
  id: string;
  group: 'Папір (офсет / крейда)' | 'Картон та 7БЦ' | 'Рулонна етикетка (330 мм)' | 'Широкоформат (Mimaki)' | 'Витратні (CTP, плівка, клей, тара)';
  name: string;
  unit: string;
  buyPrice: string;            // Закупівельна ціна, грн
  wastePct: string;            // Норма техвідходу, %
  makereadyUnits: string;      // Приладка (арк / м / шт)
  supplierNote: string;
}

interface OverheadRow {
  id: string;
  group: 'Приміщення та комуналка' | 'Офіс та управління (ЗП)' | 'Комерційні та резерви';
  name: string;
  unit: string;
  monthlyCost: string;
  applyEsv?: boolean;
  note: string;
}

interface PostpressRow {
  id: string;
  name: string;
  machineRef: string;
  setupMin: string;
  speedPerHour: string;
  ratePerUnitOr1000: string;
  rateUnit: string;
  consumableCost: string;
  wastePct: string;
  minOrderFee: string;
}

interface FinanceSettings {
  totalPlantAreaSqm: string;       // Загальна площа виробництва (напр. 2500 м²)
  electricityTariff: string;       // Тариф на електроенергію, грн/кВт·год
  esvPct: string;                  // ЄСВ, % (стандарт 22)
  plannedMonthlyRevenue: string;   // Плановий місячний обсяг виробництва (для розрахунку % ЗВР)
  plannedDirectCostMonth: string;  // Планові прямі витрати цеху / міс
  vatPct: string;                  // ПДВ, %
  profitTaxPct: string;            // Податок на прибуток / ЄП, %
  managerCommissionPct: string;    // Комісія менеджера (% від маржі)
  defectReservePct: string;        // Резерв на брак та переробки, %
  paymentDelayCostPct: string;     // Вартість відстрочки платежу (тендери / B2B), %
  marginMass: string;              // Цільова маржа: масові/конкурентні (листівки, візитки)
  marginBase: string;              // Цільова маржа: базова комерція (журнали, каталоги, бланки)
  marginComplex: string;           // Цільова маржа: складні / книги 7БЦ
  marginRollLabel: string;         // Цільова маржа: рулонна етикетка / термінові
  minFloorMargin: string;          // Мінімальний поріг маржі для знижки менеджера, %
}

interface CostingSnapshot {
  id: string;
  savedAt: string;
  note: string;
  machines: MachineRow[];
  materials: MaterialRow[];
  overheads: OverheadRow[];
  postpress: PostpressRow[];
  finance: FinanceSettings;
}

const STORAGE_KEY = 'edelveis_costing_workspace_v3';
const SNAPSHOTS_KEY = 'edelveis_costing_snapshots_v1';

// Pre-populated with REAL equipment park of ТОВ «Альфа і Омега» + realistic 2026 Ukrainian market benchmark numbers (fully editable)
const MARKET_MACHINES: MachineRow[] = [
  {
    id: 'm-c7090',
    group: 'Цифровий друк',
    name: 'Konica Minolta AccurioPress C7090 / Enhanced (IQ-501)',
    spec: 'SRA3 / банер 330×1300 мм • 52–400 г/м² • 2 машини',
    qty: '2',
    replacementCost: '2800000',
    amortMonths: '60',
    serviceMonthly: '12000',
    consumablesMonthly: '0',
    clickOrUnitCost: '2.10',
    powerKw: '4.5',
    areaSqm: '18',
    operatorSalary: '26000',
    realHoursMonth: '120',
    realSpeedPerHour: '2400',
    setupMinutes: '5'
  },
  {
    id: 'm-958',
    group: 'Цифровий друк',
    name: 'Konica Minolta bizhub PRO 958 (ч/б блоки)',
    spec: 'Швидкісний монохромний друк книжкових блоків • 3 машини',
    qty: '3',
    replacementCost: '650000',
    amortMonths: '60',
    serviceMonthly: '4500',
    consumablesMonthly: '0',
    clickOrUnitCost: '0.28',
    powerKw: '2.2',
    areaSqm: '10',
    operatorSalary: '22000',
    realHoursMonth: '125',
    realSpeedPerHour: '4500',
    setupMinutes: '3'
  },
  {
    id: 'm-c368',
    group: 'Цифровий друк',
    name: 'Konica Minolta bizhub C368 (ч/б економ)',
    spec: 'Дешевий ч/б друк малих тиражів (також підтримує дешевий колір — у резерві)',
    qty: '1',
    replacementCost: '190000',
    amortMonths: '60',
    serviceMonthly: '1800',
    consumablesMonthly: '0',
    clickOrUnitCost: '0.18',
    powerKw: '1.5',
    areaSqm: '6',
    operatorSalary: '20000',
    realHoursMonth: '110',
    realSpeedPerHour: '2100',
    setupMinutes: '2'
  },
  {
    id: 'm-al400',
    group: 'Рулонна етикетка',
    name: 'Konica Minolta AccurioLabel 400',
    spec: 'Цифровий рулонний друк етикетки • полотно 330 мм',
    qty: '1',
    replacementCost: '7500000',
    amortMonths: '72',
    serviceMonthly: '28000',
    consumablesMonthly: '0',
    clickOrUnitCost: '9.80',
    powerKw: '7.5',
    areaSqm: '35',
    operatorSalary: '32000',
    realHoursMonth: '115',
    realSpeedPerHour: '1400',
    setupMinutes: '15'
  },
  {
    id: 'm-scorpio',
    group: 'Рулонна етикетка',
    name: 'Scorpio Vorey VD 3350 (фінішний плотер)',
    spec: 'Контурна висічка, ламінація, зняття облою, порізка струмків',
    qty: '1',
    replacementCost: '1650000',
    amortMonths: '60',
    serviceMonthly: '8500',
    consumablesMonthly: '4000',
    clickOrUnitCost: '0.90',
    powerKw: '2.5',
    areaSqm: '20',
    operatorSalary: '26000',
    realHoursMonth: '115',
    realSpeedPerHour: '650',
    setupMinutes: '12'
  },
  {
    id: 'm-dom744',
    group: 'Офсетний друк',
    name: 'Dominant 744 (Домінант)',
    spec: '4 фарби • макс. формат 700×500 мм (B2) • від 500 шт',
    qty: '1',
    replacementCost: '1800000',
    amortMonths: '84',
    serviceMonthly: '18000',
    consumablesMonthly: '22000',
    clickOrUnitCost: '0.14',
    powerKw: '14',
    areaSqm: '45',
    operatorSalary: '32000',
    realHoursMonth: '110',
    realSpeedPerHour: '5500',
    setupMinutes: '35'
  },
  {
    id: 'm-performa',
    group: 'Офсетний друк',
    name: 'Performa (Перформа)',
    spec: '5 фарб (CMYK + Pantone/лак) • макс. 700×500 мм (B2) • від 100 шт',
    qty: '1',
    replacementCost: '3400000',
    amortMonths: '84',
    serviceMonthly: '24000',
    consumablesMonthly: '28000',
    clickOrUnitCost: '0.18',
    powerKw: '18',
    areaSqm: '55',
    operatorSalary: '36000',
    realHoursMonth: '115',
    realSpeedPerHour: '7500',
    setupMinutes: '30'
  },
  {
    id: 'm-planeta',
    group: 'Офсетний друк',
    name: 'Planeta (Планєта)',
    spec: '1+1 • формат A1 • від 500 друк. арк. A1 (індивід. під замовлення)',
    qty: '1',
    replacementCost: '1500000',
    amortMonths: '96',
    serviceMonthly: '15000',
    consumablesMonthly: '14000',
    clickOrUnitCost: '0.09',
    powerKw: '16',
    areaSqm: '65',
    operatorSalary: '30000',
    realHoursMonth: '100',
    realSpeedPerHour: '4500',
    setupMinutes: '40'
  },
  {
    id: 'm-roland',
    group: 'Офсетний друк',
    name: 'Roland (монохромна офсетна)',
    spec: 'Великі тиражі 1+1 (книжкові блоки, бланки, підручники)',
    qty: '1',
    replacementCost: '1100000',
    amortMonths: '96',
    serviceMonthly: '12000',
    consumablesMonthly: '10000',
    clickOrUnitCost: '0.08',
    powerKw: '11',
    areaSqm: '40',
    operatorSalary: '28000',
    realHoursMonth: '105',
    realSpeedPerHour: '5000',
    setupMinutes: '30'
  },
  {
    id: 'm-mimaki',
    group: 'Широкоформат',
    name: 'Mimaki (екосольвентні плотерні лінії)',
    spec: 'Ширина до 1600 мм • банер, холст, Oracal, One Way Vision',
    qty: '1',
    replacementCost: '750000',
    amortMonths: '60',
    serviceMonthly: '7000',
    consumablesMonthly: '18000',
    clickOrUnitCost: '32',
    powerKw: '2.0',
    areaSqm: '22',
    operatorSalary: '24000',
    realHoursMonth: '110',
    realSpeedPerHour: '14',
    setupMinutes: '10'
  },
  {
    id: 'm-horizon',
    group: 'Постдрук і палітурка',
    name: 'Книжковий комплекс Horizon (підбір / шиття)',
    spec: 'Автоматична підбирально-зшивальна лінія з оптичним контролем',
    qty: '1',
    replacementCost: '2200000',
    amortMonths: '84',
    serviceMonthly: '11000',
    consumablesMonthly: '3500',
    clickOrUnitCost: '0.05',
    powerKw: '4.5',
    areaSqm: '35',
    operatorSalary: '25000',
    realHoursMonth: '110',
    realSpeedPerHour: '2200',
    setupMinutes: '20'
  },
  {
    id: 'm-7bc',
    group: 'Постдрук і палітурка',
    name: 'Лінія твердої палітурки 7БЦ + ниткошвейка',
    spec: 'Ниткозшивні верстати + блоковставне обладнання 7БЦ',
    qty: '1',
    replacementCost: '2900000',
    amortMonths: '84',
    serviceMonthly: '14000',
    consumablesMonthly: '6000',
    clickOrUnitCost: '0.85',
    powerKw: '6.0',
    areaSqm: '50',
    operatorSalary: '27000',
    realHoursMonth: '105',
    realSpeedPerHour: '350',
    setupMinutes: '40'
  },
  {
    id: 'm-kbs',
    group: 'Постдрук і палітурка',
    name: 'Термоклейова машина КБС (EVA / PUR)',
    spec: 'Безшвейне клейове скріплення журналів та каталогів',
    qty: '1',
    replacementCost: '1350000',
    amortMonths: '72',
    serviceMonthly: '8000',
    consumablesMonthly: '7500',
    clickOrUnitCost: '0.95',
    powerKw: '5.5',
    areaSqm: '24',
    operatorSalary: '24000',
    realHoursMonth: '105',
    realSpeedPerHour: '600',
    setupMinutes: '25'
  },
  {
    id: 'm-lam',
    group: 'Постдрук і палітурка',
    name: 'Автоматичний ламінатор + прес тиснення (Kurz)',
    spec: 'Ламінація глянець / мат / Soft-Touch, гаряче тиснення фольгою',
    qty: '1',
    replacementCost: '850000',
    amortMonths: '72',
    serviceMonthly: '5500',
    consumablesMonthly: '3000',
    clickOrUnitCost: '0.25',
    powerKw: '4.0',
    areaSqm: '18',
    operatorSalary: '22000',
    realHoursMonth: '110',
    realSpeedPerHour: '1200',
    setupMinutes: '15'
  },
  {
    id: 'm-cutter',
    group: 'Постдрук і палітурка',
    name: 'Гільйотина (різак) + фальцювальна / біговка',
    spec: 'Розпуск A1, фінішна порізка, фальцювання, біговка',
    qty: '1',
    replacementCost: '950000',
    amortMonths: '84',
    serviceMonthly: '6500',
    consumablesMonthly: '2000',
    clickOrUnitCost: '0.02',
    powerKw: '5.0',
    areaSqm: '28',
    operatorSalary: '24000',
    realHoursMonth: '120',
    realSpeedPerHour: '6000',
    setupMinutes: '10'
  }
];

const MARKET_MATERIALS: MaterialRow[] = [
  { id: 'mat-off80', group: 'Папір (офсет / крейда)', name: 'Офсетний папір 80 г/м²', unit: 'грн/кг', buyPrice: '56', wastePct: '4', makereadyUnits: '150', supplierNote: 'Середньоринкова Україна (A1)' },
  { id: 'mat-off70', group: 'Папір (офсет / крейда)', name: 'Офсетний папір 70 г/м²', unit: 'грн/кг', buyPrice: '54', wastePct: '4.5', makereadyUnits: '150', supplierNote: 'Середньоринкова Україна (A1)' },
  { id: 'mat-coat130', group: 'Папір (офсет / крейда)', name: 'Крейдований папір 130 г/м² (мат/глян)', unit: 'грн/кг', buyPrice: '62', wastePct: '4', makereadyUnits: '180', supplierNote: 'Середньоринкова Україна' },
  { id: 'mat-coat170', group: 'Папір (офсет / крейда)', name: 'Крейдований папір 170 г/м²', unit: 'грн/кг', buyPrice: '62', wastePct: '4', makereadyUnits: '180', supplierNote: 'Середньоринкова Україна' },
  { id: 'mat-coat250', group: 'Папір (офсет / крейда)', name: 'Крейдований папір 250–300 г/м²', unit: 'грн/кг', buyPrice: '65', wastePct: '4.5', makereadyUnits: '150', supplierNote: 'Обкладинки / каталоги' },
  { id: 'mat-coat350', group: 'Папір (офсет / крейда)', name: 'Крейдований папір 350 г/м² (візитки/обкл)', unit: 'грн/кг', buyPrice: '68', wastePct: '5', makereadyUnits: '120', supplierNote: '' },
  { id: 'mat-ncr', group: 'Папір (офсет / крейда)', name: 'Самокопіювальний папір (CB/CFB/CF)', unit: 'грн/пачка', buyPrice: '420', wastePct: '5', makereadyUnits: '50', supplierNote: '500 арк. A4 екв.' },
  { id: 'mat-card7bc', group: 'Картон та 7БЦ', name: 'Палітурний картон 2.0–3.0 мм (7БЦ)', unit: 'грн/арк', buyPrice: '68', wastePct: '6', makereadyUnits: '10', supplierNote: 'Лист 700×1000 мм' },
  { id: 'mat-cover7bc', group: 'Картон та 7БЦ', name: 'Покривний матеріал (балакрон / оксамит / тканина)', unit: 'грн/м²', buyPrice: '240', wastePct: '8', makereadyUnits: '5', supplierNote: 'Середній по преміум-лінійці' },
  { id: 'mat-roll-pp-w', group: 'Рулонна етикетка (330 мм)', name: 'Білий глянцевий / матовий поліпропілен (PP, 330 мм)', unit: 'грн/пог. м', buyPrice: '14.50', wastePct: '5', makereadyUnits: '20', supplierNote: '~44 ₴/м² на ширині 330 мм' },
  { id: 'mat-roll-pp-t', group: 'Рулонна етикетка (330 мм)', name: 'Прозорий / металізований поліпропілен (330 мм)', unit: 'грн/пог. м', buyPrice: '17.80', wastePct: '5', makereadyUnits: '20', supplierNote: '~54 ₴/м² на ширині 330 мм' },
  { id: 'mat-roll-paper', group: 'Рулонна етикетка (330 мм)', name: 'Самоклейний напівглянцевий папір (Raflatac / Fasson)', unit: 'грн/пог. м', buyPrice: '11.80', wastePct: '5', makereadyUnits: '20', supplierNote: '~36 ₴/м² на ширині 330 мм' },
  { id: 'mat-roll-core', group: 'Рулонна етикетка (330 мм)', name: 'Втулка картонна (40 / 76 мм) + пакування рулонів', unit: 'грн/шт', buyPrice: '14', wastePct: '2', makereadyUnits: '2', supplierNote: '' },
  { id: 'mat-wf-banner', group: 'Широкоформат (Mimaki)', name: 'Банер литий 440 г/м²', unit: 'грн/м²', buyPrice: '95', wastePct: '8', makereadyUnits: '2', supplierNote: '' },
  { id: 'mat-wf-oracal', group: 'Широкоформат (Mimaki)', name: 'Плівка Oracal / One Way Vision / полотно', unit: 'грн/м²', buyPrice: '135', wastePct: '8', makereadyUnits: '2', supplierNote: '' },
  { id: 'mat-ctp', group: 'Витратні (CTP, плівка, клей, тара)', name: 'CTP-пластина офсетна B2 (з виведенням)', unit: 'грн/шт', buyPrice: '175', wastePct: '2', makereadyUnits: '0', supplierNote: '1 форма на 1 фарбу' },
  { id: 'mat-click-col', group: 'Витратні (CTP, плівка, клей, тара)', name: 'Клік Konica Minolta C7090 (колір SRA3 = 2×A4 = 0.04284 €)', unit: 'грн/клік SRA3', buyPrice: '2.10', wastePct: '2', makereadyUnits: '5', supplierNote: 'Договір №OAN_SM-05 (0.02142 €/A4 × 2, база НБУ 49.0285)' },
  { id: 'mat-click-bw', group: 'Витратні (CTP, плівка, клей, тара)', name: 'Клік bizhub PRO 958 (ч/б A4 / SRA3)', unit: 'грн/клік', buyPrice: '0.28', wastePct: '1.5', makereadyUnits: '5', supplierNote: 'Книжкові ч/б блоки' },
  { id: 'mat-click-roll', group: 'Витратні (CTP, плівка, клей, тара)', name: 'Клік / тонер AccurioLabel 400 (за 1 пог. м)', unit: 'грн/пог. м', buyPrice: '9.80', wastePct: '3', makereadyUnits: '15', supplierNote: 'CMYK + білий при потребі' },
  { id: 'mat-lam-film', group: 'Витратні (CTP, плівка, клей, тара)', name: 'Плівка для ламінації (глян / мат / Soft-Touch)', unit: 'грн/м²', buyPrice: '14.50', wastePct: '7', makereadyUnits: '5', supplierNote: 'Мат/глян 11–14, Soft-Touch ~22' },
  { id: 'mat-glue-box', group: 'Витратні (CTP, плівка, клей, тара)', name: 'Клей EVA / PUR, фольга Kurz, скоби, гофрокороби', unit: 'грн/од', buyPrice: '18', wastePct: '3', makereadyUnits: '2', supplierNote: 'Усереднено на короб / блок' }
];

const MARKET_OVERHEADS: OverheadRow[] = [
  // Приміщення та комуналка (орієнтир на 2 500 м², Вінниця)
  { id: 'ov-rent', group: 'Приміщення та комуналка', name: 'Оренда приміщення (цех + офіс + склад)', unit: 'грн/міс', monthlyCost: '175000', note: 'Орієнтир ~70 ₴/м² на 2 500 м²' },
  { id: 'ov-gas', group: 'Приміщення та комуналка', name: 'Газ / Опалення (середньомісячно з урахуванням зими)', unit: 'грн/міс', monthlyCost: '45000', note: 'Середнє за 12 міс.' },
  { id: 'ov-water', group: 'Приміщення та комуналка', name: 'Вода та каналізація', unit: 'грн/міс', monthlyCost: '6500', note: 'Господарські та технологічні потреби' },
  { id: 'ov-elec-gen', group: 'Приміщення та комуналка', name: 'Електроенергія загальна (освітлення, вентиляція, офіс, комп’ютери)', unit: 'грн/міс', monthlyCost: '28000', note: 'Окрім прямого споживання верстатів' },
  { id: 'ov-sec', group: 'Приміщення та комуналка', name: 'Охорона, інтернет, вивіз сміття/макулатури, госптовари', unit: 'грн/міс', monthlyCost: '14000', note: '' },
  // Офіс та управління (реальний штат: 43 співробітники + дирекція)
  { id: 'ov-sal-dir', group: 'Офіс та управління (ЗП)', name: 'Керівництво / Дирекція (адмін-доступ)', unit: 'грн/міс', monthlyCost: '110000', applyEsv: true, note: 'Автоматично додасть ЄСВ 22%' },
  { id: 'ov-sal-mgr', group: 'Офіс та управління (ЗП)', name: 'Менеджери та юрист (7 ос.)', unit: 'грн/міс', monthlyCost: '175000', applyEsv: true, note: 'Нетребич, Олефіренко, Пилипенко, Постоюк Т., Ратушняк, Соловйова, Дончик' },
  { id: 'ov-sal-pre', group: 'Офіс та управління (ЗП)', name: 'Дизайнери / Prepress (5 ос.)', unit: 'грн/міс', monthlyCost: '125000', applyEsv: true, note: 'Бабій, Колесніченко Д., Плеканчук, Спиця, Фаренюк' },
  { id: 'ov-sal-tech', group: 'Офіс та управління (ЗП)', name: 'Технологи виробництва та рулонки (3 ос.)', unit: 'грн/міс', monthlyCost: '90000', applyEsv: true, note: 'Іванюк В., Костенюк Н., Тимчишин А.' },
  { id: 'ov-sal-acc', group: 'Офіс та управління (ЗП)', name: 'Бухгалтерія (3 ос.)', unit: 'грн/міс', monthlyCost: '78000', applyEsv: true, note: 'Бальзан М.В., Дробович Н.І., Петрик М.А.' },
  { id: 'ov-sal-bind', group: 'Офіс та управління (ЗП)', name: 'Палітурний цех — палітурниці (10 ос.)', unit: 'грн/міс', monthlyCost: '190000', applyEsv: true, note: 'Бойчук, Бондар, Бондаренко, Гаврилюк, Забіяка, Зубко, Одажий, Савченко, Стасенко, Тадля' },
  { id: 'ov-sal-log', group: 'Офіс та управління (ЗП)', name: 'Склад, водії та прибирання (6 ос.)', unit: 'грн/міс', monthlyCost: '126000', applyEsv: true, note: 'Мороз (зав. складу), Козаченко, Постоюк С., Горобець, Островський, Коваль' },
  // Комерційні та резерви
  { id: 'ov-soft', group: 'Комерційні та резерви', name: 'ПЗ, CRM, 1С, хостинг, телефонія, ліцензії', unit: 'грн/міс', monthlyCost: '12000', note: '' },
  { id: 'ov-mkt', group: 'Комерційні та резерви', name: 'Маркетинг, сайт, реклама, тендерні майданчики', unit: 'грн/міс', monthlyCost: '22000', note: '' },
  { id: 'ov-fuel', group: 'Комерційні та резерви', name: 'Паливо, авто, безкоштовна доставка по місту', unit: 'грн/міс', monthlyCost: '18000', note: '' },
  { id: 'ov-bank', group: 'Комерційні та резерви', name: 'Банківське обслуговування, РКО, еквайринг', unit: 'грн/міс', monthlyCost: '6500', note: '' }
];

const MARKET_POSTPRESS: PostpressRow[] = [
  { id: 'pp-prepress', name: 'Додрукарська підготовка (Prepress / спуск / перевірка)', machineRef: 'Prepress', setupMin: '15', speedPerHour: '4', ratePerUnitOr1000: '250', rateUnit: 'грн/макет', consumableCost: '0', wastePct: '0', minOrderFee: '150' },
  { id: 'pp-precut-a1', name: 'Попередня порізка (розпуск) аркушів A1 на друкарський формат (B2 / SRA3 / під машину)', machineRef: 'Гільйотина (до друку)', setupMin: '10', speedPerHour: '3000', ratePerUnitOr1000: '140', rateUnit: 'грн/1000 арк A1', consumableCost: '0', wastePct: '1', minOrderFee: '120' },
  { id: 'pp-cut', name: 'Фінішна порізка готової продукції на гільйотині', machineRef: 'Гільйотина (після друку)', setupMin: '10', speedPerHour: '4000', ratePerUnitOr1000: '180', rateUnit: 'грн/1000 арк', consumableCost: '0', wastePct: '1.5', minOrderFee: '150' },
  { id: 'pp-fold', name: 'Фальцювання (1–3 згини)', machineRef: 'Фальцювальна', setupMin: '15', speedPerHour: '5000', ratePerUnitOr1000: '160', rateUnit: 'грн/1000 зг.', consumableCost: '0', wastePct: '2', minOrderFee: '200' },
  { id: 'pp-crease', name: 'Біговка / перфорація', machineRef: 'Бігувальник', setupMin: '12', speedPerHour: '3500', ratePerUnitOr1000: '220', rateUnit: 'грн/1000 уд.', consumableCost: '0', wastePct: '2', minOrderFee: '200' },
  { id: 'pp-lam', name: 'Ламінація (1+0 / 1+1)', machineRef: 'Ламінатор', setupMin: '15', speedPerHour: '1200', ratePerUnitOr1000: '18', rateUnit: 'грн/м²', consumableCost: '14.50', wastePct: '3', minOrderFee: '250' },
  { id: 'pp-diecut', name: 'Висічка (плотерна Scorpio Vorey / тигельна)', machineRef: 'Scorpio Vorey', setupMin: '12', speedPerHour: '650', ratePerUnitOr1000: '4.50', rateUnit: 'грн/пог. м', consumableCost: '0.90', wastePct: '3', minOrderFee: '350' },
  { id: 'pp-staple', name: 'Підбір та шиття на 2 скоби (Horizon)', machineRef: 'Horizon', setupMin: '20', speedPerHour: '2200', ratePerUnitOr1000: '1.80', rateUnit: 'грн/прим.', consumableCost: '0.12', wastePct: '2', minOrderFee: '350' },
  { id: 'pp-kbs', name: 'Термоклей КБС (EVA / PUR)', machineRef: 'КБС', setupMin: '25', speedPerHour: '600', ratePerUnitOr1000: '5.50', rateUnit: 'грн/прим.', consumableCost: '0.95', wastePct: '3', minOrderFee: '600' },
  { id: 'pp-7bc', name: 'Тверда палітурка 7БЦ (кришка + ниткошвейка + вставка)', machineRef: 'Лінія 7БЦ', setupMin: '45', speedPerHour: '300', ratePerUnitOr1000: '42', rateUnit: 'грн/книгу', consumableCost: '18', wastePct: '4', minOrderFee: '1500' },
  { id: 'pp-foil', name: 'Тиснення фольгою (Kurz) / конгрев', machineRef: 'Прес тиснення', setupMin: '30', speedPerHour: '400', ratePerUnitOr1000: '3.20', rateUnit: 'грн/уд.', consumableCost: '1.50', wastePct: '3', minOrderFee: '650' },
  { id: 'pp-pack', name: 'Пакування (термозбіжка, гофрокороби, палетування)', machineRef: 'Ручна дільниця', setupMin: '5', speedPerHour: '80', ratePerUnitOr1000: '25', rateUnit: 'грн/пачка', consumableCost: '18', wastePct: '1', minOrderFee: '100' }
];

const MARKET_FINANCE: FinanceSettings = {
  totalPlantAreaSqm: '2500',
  electricityTariff: '9.20',
  esvPct: '22',
  plannedMonthlyRevenue: '2400000',
  plannedDirectCostMonth: '1400000',
  vatPct: '20',
  profitTaxPct: '18',
  managerCommissionPct: '8',
  defectReservePct: '3',
  paymentDelayCostPct: '2.5',
  marginMass: '100',
  marginBase: '120',
  marginComplex: '150',
  marginRollLabel: '140',
  minFloorMargin: '100'
};

const EMPTY_MACHINES: MachineRow[] = MARKET_MACHINES.map(m => ({
  ...m,
  replacementCost: '',
  amortMonths: '',
  serviceMonthly: '',
  consumablesMonthly: '',
  clickOrUnitCost: '',
  powerKw: '',
  areaSqm: '',
  operatorSalary: '',
  realHoursMonth: '',
  realSpeedPerHour: '',
  setupMinutes: ''
}));

const EMPTY_MATERIALS: MaterialRow[] = MARKET_MATERIALS.map(m => ({
  ...m,
  buyPrice: '',
  wastePct: '',
  makereadyUnits: '',
  supplierNote: ''
}));

const EMPTY_OVERHEADS: OverheadRow[] = MARKET_OVERHEADS.map(o => ({ ...o, monthlyCost: '' }));

const EMPTY_POSTPRESS: PostpressRow[] = MARKET_POSTPRESS.map(p => ({
  ...p,
  setupMin: '',
  speedPerHour: '',
  ratePerUnitOr1000: '',
  consumableCost: '',
  wastePct: '',
  minOrderFee: ''
}));

const EMPTY_FINANCE: FinanceSettings = {
  totalPlantAreaSqm: '2500',
  electricityTariff: '',
  esvPct: '22',
  plannedMonthlyRevenue: '',
  plannedDirectCostMonth: '',
  vatPct: '20',
  profitTaxPct: '18',
  managerCommissionPct: '',
  defectReservePct: '',
  paymentDelayCostPct: '',
  marginMass: '',
  marginBase: '',
  marginComplex: '',
  marginRollLabel: '',
  minFloorMargin: ''
};

const DEFAULT_MACHINES = MARKET_MACHINES;
const DEFAULT_MATERIALS = MARKET_MATERIALS;
const DEFAULT_OVERHEADS = MARKET_OVERHEADS;
const DEFAULT_POSTPRESS = MARKET_POSTPRESS;
const DEFAULT_FINANCE = MARKET_FINANCE;

const toNum = (v: string | undefined): number => {
  if (!v) return 0;
  const n = parseFloat(String(v).replace(',', '.').replace(/\s+/g, ''));
  return isNaN(n) ? 0 : n;
};

export const CostingWorkspace: React.FC = () => {
  const [subTab, setSubTab] = useState<CostingSubTab>(() => parseCrmUrl().costingSubTab);

  useEffect(() => {
    const titles: Record<CostingSubTab, string> = {
      machines: 'Обладнання (BHR) — Розрахунки собівартості',
      materials: 'Матеріали (Закупка) — Розрахунки собівартості',
      overheads: 'Комуналка, Оренда, ЗП — Розрахунки собівартості',
      postpress: 'Постдрук та розпуск A1 — Розрахунки собівартості',
      taxes: 'Податки та Маржа — Розрахунки собівартості',
      summary: 'Зведена формула та фіксація — Розрахунки собівартості'
    };
    syncCrmUrl(`/calculator/costing/${subTab}`, `${titles[subTab]} — Альфа і Омега ERP`);
  }, [subTab]);

  useEffect(() => {
    const onPop = () => {
      const parsed = parseCrmUrl();
      if (parsed.calcMode === 'costing') {
        setSubTab(parsed.costingSubTab);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const [machines, setMachines] = useState<MachineRow[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.machines?.length) {
        const defaultById = new Map(DEFAULT_MACHINES.map(d => [d.id, d]));
        const merged = saved.machines.map((m: MachineRow) => {
          const def = defaultById.get(m.id);
          return def && ['m-dom744', 'm-performa', 'm-planeta'].includes(m.id)
            ? { ...m, spec: def.spec }
            : m;
        });
        const existingIds = new Set(merged.map((m: MachineRow) => m.id));
        const missingDefaults = DEFAULT_MACHINES.filter(d => !existingIds.has(d.id));
        return [...merged, ...missingDefaults];
      }
      return DEFAULT_MACHINES;
    } catch {
      return DEFAULT_MACHINES;
    }
  });
  const [materials, setMaterials] = useState<MaterialRow[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return saved?.materials?.length ? saved.materials : DEFAULT_MATERIALS;
    } catch {
      return DEFAULT_MATERIALS;
    }
  });
  const [overheads, setOverheads] = useState<OverheadRow[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return saved?.overheads?.length ? saved.overheads : DEFAULT_OVERHEADS;
    } catch {
      return DEFAULT_OVERHEADS;
    }
  });
  const [postpress, setPostpress] = useState<PostpressRow[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.postpress?.length) {
        const existingIds = new Set(saved.postpress.map((p: PostpressRow) => p.id));
        const missingDefaults = DEFAULT_POSTPRESS.filter(d => !existingIds.has(d.id));
        if (missingDefaults.length > 0) {
          return [saved.postpress[0], ...missingDefaults, ...saved.postpress.slice(1)];
        }
        return saved.postpress;
      }
      return DEFAULT_POSTPRESS;
    } catch {
      return DEFAULT_POSTPRESS;
    }
  });
  const [finance, setFinance] = useState<FinanceSettings>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.finance) {
        const merged = { ...DEFAULT_FINANCE, ...saved.finance };
        const clampMin100 = (val: string, fallback: string) => {
          if (!val) return '';
          const n = parseFloat(String(val).replace(',', '.'));
          return !isNaN(n) && n > 0 && n < 100 ? fallback : val;
        };
        merged.marginMass = clampMin100(merged.marginMass, '100');
        merged.marginBase = clampMin100(merged.marginBase, '120');
        merged.marginComplex = clampMin100(merged.marginComplex, '150');
        merged.marginRollLabel = clampMin100(merged.marginRollLabel, '140');
        merged.minFloorMargin = clampMin100(merged.minFloorMargin, '100');
        return merged;
      }
      return DEFAULT_FINANCE;
    } catch {
      return DEFAULT_FINANCE;
    }
  });

  const [snapshots, setSnapshots] = useState<CostingSnapshot[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(SNAPSHOTS_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [snapshotNote, setSnapshotNote] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  // Auto-save working draft to localStorage & notify Calculator live
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ machines, materials, overheads, postpress, finance }));
      window.dispatchEvent(new Event(COSTING_UPDATED_EVENT));
    } catch {
      // ignore storage quota errors
    }
  }, [machines, materials, overheads, postpress, finance]);

  useEffect(() => {
    try {
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots));
    } catch {
      // ignore
    }
  }, [snapshots]);

  // --- LIVE FINANCIAL CALCULATIONS ---
  const esvMult = 1 + toNum(finance.esvPct) / 100;
  const elecTariff = toNum(finance.electricityTariff);
  const totalArea = Math.max(1, toNum(finance.totalPlantAreaSqm));

  const overheadStats = useMemo(() => {
    let facilityTotal = 0;
    let officeStaffTotal = 0;
    let commercialTotal = 0;

    overheads.forEach(row => {
      const raw = toNum(row.monthlyCost);
      const val = row.applyEsv ? raw * esvMult : raw;
      if (row.group === 'Приміщення та комуналка') facilityTotal += val;
      else if (row.group === 'Офіс та управління (ЗП)') officeStaffTotal += val;
      else commercialTotal += val;
    });

    const grandTotal = facilityTotal + officeStaffTotal + commercialTotal;
    const facilityPerSqm = facilityTotal / totalArea;
    const plannedDirect = toNum(finance.plannedDirectCostMonth);
    const overheadPct = plannedDirect > 0 ? (grandTotal / plannedDirect) * 100 : 0;

    return { facilityTotal, officeStaffTotal, commercialTotal, grandTotal, facilityPerSqm, overheadPct };
  }, [overheads, esvMult, totalArea, finance.plannedDirectCostMonth]);

  const calcMachineMetrics = (m: MachineRow) => {
    const qty = Math.max(1, toNum(m.qty) || 1);
    const repl = toNum(m.replacementCost);
    const amortM = toNum(m.amortMonths);
    const amortMonthly = repl > 0 && amortM > 0 ? repl / amortM : 0;
    const service = toNum(m.serviceMonthly);
    const cons = toNum(m.consumablesMonthly);
    const realHours = toNum(m.realHoursMonth);
    const elecMonthly = toNum(m.powerKw) * elecTariff * realHours;
    const spaceMonthly = toNum(m.areaSqm) * overheadStats.facilityPerSqm;
    const salaryMonthly = toNum(m.operatorSalary) * esvMult;

    const totalMonthlyOne = amortMonthly + service + cons + elecMonthly + spaceMonthly + salaryMonthly;
    const bhr = realHours > 0 ? totalMonthlyOne / realHours : 0;
    const speed = toNum(m.realSpeedPerHour);
    const runCost = speed > 0 ? bhr / speed + toNum(m.clickOrUnitCost) : toNum(m.clickOrUnitCost);
    const setupCost = bhr > 0 && toNum(m.setupMinutes) > 0 ? bhr * (toNum(m.setupMinutes) / 60) : 0;

    return {
      qty,
      amortMonthly,
      elecMonthly,
      spaceMonthly,
      salaryMonthly,
      totalMonthlyOne,
      bhr,
      runCost,
      setupCost
    };
  };

  const machineTotals = useMemo(() => {
    let filledMachines = 0;
    let totalMonthlyPark = 0;
    machines.forEach(m => {
      const calc = calcMachineMetrics(m);
      if (calc.bhr > 0) filledMachines++;
      totalMonthlyPark += calc.totalMonthlyOne * calc.qty;
    });
    return { filledMachines, totalMonthlyPark };
  }, [machines, elecTariff, overheadStats.facilityPerSqm, esvMult]);

  const materialsFilledCount = useMemo(() => materials.filter(m => toNum(m.buyPrice) > 0).length, [materials]);
  const overheadsFilledCount = useMemo(() => overheads.filter(o => toNum(o.monthlyCost) > 0).length, [overheads]);
  const postpressFilledCount = useMemo(() => postpress.filter(p => toNum(p.ratePerUnitOr1000) > 0 || toNum(p.minOrderFee) > 0).length, [postpress]);

  // --- ACTIONS ---
  const handleSaveSnapshot = () => {
    const snap: CostingSnapshot = {
      id: `snap-${Date.now()}`,
      savedAt: new Date().toLocaleString('uk-UA'),
      note: snapshotNote.trim() || `Фіксація тарифів (${new Date().toLocaleDateString('uk-UA')})`,
      machines: JSON.parse(JSON.stringify(machines)),
      materials: JSON.parse(JSON.stringify(materials)),
      overheads: JSON.parse(JSON.stringify(overheads)),
      postpress: JSON.parse(JSON.stringify(postpress)),
      finance: { ...finance }
    };
    setSnapshots(prev => [snap, ...prev].slice(0, 20));
    setSnapshotNote('');
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleRestoreSnapshot = (snap: CostingSnapshot) => {
    if (!confirm(`Відновити зафіксовану версію «${snap.note}» від ${snap.savedAt}?`)) return;
    setMachines(snap.machines);
    setMaterials(snap.materials);
    setOverheads(snap.overheads);
    setPostpress(snap.postpress);
    setFinance(snap.finance);
  };

  const handleResetEmpty = () => {
    if (!confirm('Очистити всі введені цифри та зробити комірки порожніми? (Збережені версії в історії залишаться)')) return;
    setMachines(EMPTY_MACHINES);
    setMaterials(EMPTY_MATERIALS);
    setOverheads(EMPTY_OVERHEADS);
    setPostpress(EMPTY_POSTPRESS);
    setFinance(EMPTY_FINANCE);
  };

  const handleLoadMarketExample = () => {
    if (!confirm('Підставити ринковий приклад тарифів по Україні? Поточні цифри будуть замінені.')) return;
    setMachines(MARKET_MACHINES);
    setMaterials(MARKET_MATERIALS);
    setOverheads(MARKET_OVERHEADS);
    setPostpress(MARKET_POSTPRESS);
    setFinance(MARKET_FINANCE);
  };

  const handleExportExcel = async () => {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Едельвейс / Альфа і Омега ERP';

    // Sheet 1: Machines BHR
    const ws1 = wb.addWorksheet('1. Обладнання (BHR)');
    ws1.addRow([
      'Дільниця', 'Обладнання', 'К-сть', 'Вартість заміни (₴)', 'Аморт. (міс)',
      'Сервіс (₴/міс)', 'Розхідники (₴/міс)', 'Клік/од (₴)', 'кВт', 'Площа (м²)',
      'ЗП оператора (₴)', 'Реальні год/міс', 'Швидкість/год', 'Приладка (хв)',
      'Витрати/міс (₴)', 'Машино-година BHR (₴/год)', 'Собів. прогону (₴)'
    ]);
    machines.forEach(m => {
      const c = calcMachineMetrics(m);
      ws1.addRow([
        m.group, m.name, toNum(m.qty) || 1, toNum(m.replacementCost) || '', toNum(m.amortMonths) || '',
        toNum(m.serviceMonthly) || '', toNum(m.consumablesMonthly) || '', toNum(m.clickOrUnitCost) || '',
        toNum(m.powerKw) || '', toNum(m.areaSqm) || '', toNum(m.operatorSalary) || '',
        toNum(m.realHoursMonth) || '', toNum(m.realSpeedPerHour) || '', toNum(m.setupMinutes) || '',
        Math.round(c.totalMonthlyOne), Number(c.bhr.toFixed(2)), Number(c.runCost.toFixed(4))
      ]);
    });

    // Sheet 2: Materials
    const ws2 = wb.addWorksheet('2. Матеріали');
    ws2.addRow(['Категорія', 'Матеріал', 'Одиниця', 'Закупівельна ціна (₴)', 'Техвідхід (%)', 'Приладка', 'Примітка']);
    materials.forEach(m => {
      ws2.addRow([m.group, m.name, m.unit, toNum(m.buyPrice) || '', toNum(m.wastePct) || '', toNum(m.makereadyUnits) || '', m.supplierNote]);
    });

    // Sheet 3: Overheads
    const ws3 = wb.addWorksheet('3. Комуналка, Оренда, ЗП');
    ws3.addRow(['Категорія', 'Стаття витрат', 'Одиниця', 'Сума/міс (₴)', 'З ЄСВ (₴/міс)', 'Примітка']);
    overheads.forEach(o => {
      const raw = toNum(o.monthlyCost);
      ws3.addRow([o.group, o.name, o.unit, raw || '', raw ? Math.round(o.applyEsv ? raw * esvMult : raw) : '', o.note]);
    });
    ws3.addRow([]);
    ws3.addRow(['РАЗОМ ПОСТІЙНІ ВИТРАТИ / МІС', '', '', '', Math.round(overheadStats.grandTotal), `Вартість 1 м²: ${overheadStats.facilityPerSqm.toFixed(2)} ₴/м²`]);

    // Sheet 4: Postpress
    const ws4 = wb.addWorksheet('4. Постдрук');
    ws4.addRow(['Операція', 'Вузол', 'Приладка (хв)', 'Швидкість/год', 'Тариф (₴)', 'Одиниця', 'Витратник (₴)', 'Відхід (%)', 'Мін. вартість (₴)']);
    postpress.forEach(p => {
      ws4.addRow([p.name, p.machineRef, toNum(p.setupMin) || '', toNum(p.speedPerHour) || '', toNum(p.ratePerUnitOr1000) || '', p.rateUnit, toNum(p.consumableCost) || '', toNum(p.wastePct) || '', toNum(p.minOrderFee) || '']);
    });

    [ws1, ws2, ws3, ws4].forEach(ws => {
      ws.getRow(1).font = { bold: true };
      ws.columns.forEach(col => { col.width = 18; });
      ws.getColumn(2).width = 36;
    });

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Розрахунки_Собівартості_Альфа_Омега_${new Date().toISOString().split('T')[0]}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- INLINE ROW HELPERS ---
  const updateMachine = (id: string, field: keyof MachineRow, val: string) => {
    setMachines(prev => prev.map(m => (m.id === id ? { ...m, [field]: val } : m)));
  };
  const addMachine = () => {
    setMachines(prev => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        group: 'Постдрук і палітурка',
        name: 'Нове обладнання',
        spec: '',
        qty: '1',
        replacementCost: '',
        amortMonths: '',
        serviceMonthly: '',
        consumablesMonthly: '',
        clickOrUnitCost: '',
        powerKw: '',
        areaSqm: '',
        operatorSalary: '',
        realHoursMonth: '',
        realSpeedPerHour: '',
        setupMinutes: ''
      }
    ]);
  };

  const updateMaterial = (id: string, field: keyof MaterialRow, val: string) => {
    setMaterials(prev => prev.map(m => (m.id === id ? { ...m, [field]: val } : m)));
  };
  const addMaterial = () => {
    setMaterials(prev => [
      ...prev,
      {
        id: `mat-${Date.now()}`,
        group: 'Папір (офсет / крейда)',
        name: 'Новий матеріал',
        unit: 'грн/кг',
        buyPrice: '',
        wastePct: '',
        makereadyUnits: '',
        supplierNote: ''
      }
    ]);
  };

  const updateOverhead = (id: string, field: keyof OverheadRow, val: string) => {
    setOverheads(prev => prev.map(o => (o.id === id ? { ...o, [field]: val } : o)));
  };
  const addOverhead = () => {
    setOverheads(prev => [
      ...prev,
      {
        id: `ov-${Date.now()}`,
        group: 'Комерційні та резерви',
        name: 'Нова стаття витрат',
        unit: 'грн/міс',
        monthlyCost: '',
        note: ''
      }
    ]);
  };

  const updatePostpress = (id: string, field: keyof PostpressRow, val: string) => {
    setPostpress(prev => prev.map(p => (p.id === id ? { ...p, [field]: val } : p)));
  };
  const addPostpress = () => {
    setPostpress(prev => [
      ...prev,
      {
        id: `pp-${Date.now()}`,
        name: 'Нова операція постдруку',
        machineRef: 'Цех',
        setupMin: '',
        speedPerHour: '',
        ratePerUnitOr1000: '',
        rateUnit: 'грн/1000',
        consumableCost: '',
        wastePct: '',
        minOrderFee: ''
      }
    ]);
  };

  const cellInputStyle: React.CSSProperties = {
    width: '100%',
    height: '30px',
    minHeight: '30px',
    padding: '0 7px',
    fontSize: '12px',
    fontFamily: 'var(--font-mono)',
    backgroundColor: 'var(--bg-input)',
    color: 'var(--text-dark)',
    border: '1px solid var(--border-strong)',
    borderRadius: '5px',
    textAlign: 'right'
  };

  const textCellStyle: React.CSSProperties = {
    ...cellInputStyle,
    fontFamily: 'var(--font-sans)',
    textAlign: 'left'
  };

  const tabs: Array<{ id: CostingSubTab; label: string; badge?: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'machines', label: '1. Обладнання (BHR)', badge: `${machineTotals.filledMachines}/${machines.length}`, icon: Cpu },
    { id: 'materials', label: '2. Матеріали', badge: `${materialsFilledCount}/${materials.length}`, icon: Package },
    { id: 'overheads', label: '3. Комуналка, Оренда, ЗП', badge: `${overheadsFilledCount}/${overheads.length}`, icon: Building2 },
    { id: 'postpress', label: '4. Постдрук', badge: `${postpressFilledCount}/${postpress.length}`, icon: Scissors },
    { id: 'taxes', label: '5. Податки та Маржа', icon: Percent },
    { id: 'summary', label: '6. Формула та Фіксація', badge: snapshots.length > 0 ? `${snapshots.length}` : undefined, icon: Calculator }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%', maxWidth: '1440px' }}>
      {/* Top Executive Action Bar */}
      <div
        className="ios-card"
        style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 600, color: 'var(--text-dark)', letterSpacing: '-0.02em' }}>
            Економічна модель та розрахунки собівартості
          </h2>
          <p style={{ margin: '3px 0 0 0', fontSize: '12.5px', color: 'var(--text-medium)' }}>
            Вносьте фактичні ціни в порожні комірки — система автоматично рахує машино-годину (BHR), накладні на м² та собівартість. Зміни зберігаються автоматично.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Коментар версії (напр. Узгодження 15.12)"
            value={snapshotNote}
            onChange={e => setSnapshotNote(e.target.value)}
            style={{ width: '240px', height: '32px', fontSize: '12px' }}
          />
          <button type="button" onClick={handleSaveSnapshot} className="ios-btn ios-btn-primary" style={{ height: '32px', fontSize: '12px' }}>
            {savedToast ? <Check size={14} /> : <Save size={14} />}
            <span>{savedToast ? 'Зафіксовано' : 'Зафіксувати ціни'}</span>
          </button>
          <button type="button" onClick={handleExportExcel} className="ios-btn ios-btn-secondary" style={{ height: '32px', fontSize: '12px' }}>
            <Download size={14} />
            <span>Excel (.xlsx)</span>
          </button>
          <button type="button" onClick={handleLoadMarketExample} className="ios-btn ios-btn-secondary" style={{ height: '32px', fontSize: '12px' }} title="Заповнити середньоринковим прикладом">
            <span>Ринковий приклад</span>
          </button>
          <button type="button" onClick={handleResetEmpty} className="ios-btn ios-btn-secondary" style={{ height: '32px', fontSize: '12px' }} title="Очистити всі комірки">
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      {/* Live KPI Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
        <div className="ios-card" style={{ padding: '12px 16px' }}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-medium)' }}>Постійні витрати / міс (оренда, газ, вода, ЗП)</div>
          <div style={{ fontSize: '18px', fontWeight: 600, fontFamily: 'var(--font-mono)', marginTop: '3px', color: 'var(--text-dark)' }}>
            {Math.round(overheadStats.grandTotal).toLocaleString('uk-UA')} ₴
          </div>
        </div>
        <div className="ios-card" style={{ padding: '12px 16px' }}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-medium)' }}>Утримання 1 м² приміщення ({totalArea} м²)</div>
          <div style={{ fontSize: '18px', fontWeight: 600, fontFamily: 'var(--font-mono)', marginTop: '3px', color: 'var(--text-dark)' }}>
            {overheadStats.facilityPerSqm.toFixed(2)} ₴/м²
          </div>
        </div>
        <div className="ios-card" style={{ padding: '12px 16px' }}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-medium)' }}>Утримання парку обладнання / міс</div>
          <div style={{ fontSize: '18px', fontWeight: 600, fontFamily: 'var(--font-mono)', marginTop: '3px', color: 'var(--text-dark)' }}>
            {Math.round(machineTotals.totalMonthlyPark).toLocaleString('uk-UA')} ₴
          </div>
        </div>
        <div className="ios-card" style={{ padding: '12px 16px' }}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-medium)' }}>Розрахунковий коефіцієнт ЗВР (оверхед)</div>
          <div style={{ fontSize: '18px', fontWeight: 600, fontFamily: 'var(--font-mono)', marginTop: '3px', color: 'var(--text-dark)' }}>
            {overheadStats.overheadPct > 0 ? `${overheadStats.overheadPct.toFixed(1)}%` : '—'}
          </div>
        </div>
      </div>

      {/* Clean Underline Sub-Tabs */}
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-light)' }}>
        {tabs.map(t => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                height: '38px',
                padding: '0 14px',
                border: 'none',
                borderBottom: active ? '2px solid var(--text-dark)' : '2px solid transparent',
                marginBottom: '-1px',
                backgroundColor: 'transparent',
                color: active ? 'var(--text-dark)' : 'var(--text-medium)',
                fontSize: '12.5px',
                fontWeight: active ? 600 : 500,
                cursor: 'pointer'
              }}
            >
              <Icon size={14} />
              <span>{t.label}</span>
              {t.badge && (
                <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', padding: '1px 6px', borderRadius: '999px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', color: 'var(--text-medium)' }}>
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: MACHINES & BHR (BY MACHINE & LINE)                           */}
      {/* =================================================================== */}
      {subTab === 'machines' && (
        <div className="ios-card" style={{ padding: '16px', overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
                Парк обладнання «Альфа і Омега» — розрахунок машино-години (BHR)
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-medium)' }}>
                BHR = (Амортизація + Сервіс + Розхідники + Електрика + Площа + ЗП×(1+ЄСВ)) ÷ Реальні робочі год/міс · Штат операторів (9 ос.): друкарі Бурдига, Горобчук, Кириленко, Колесніченко Є., Молдаховський, Чернов; різальник Маркович; рулонка Шиндирук, Перегончук.
              </div>
            </div>
            <button type="button" onClick={addMachine} className="ios-btn ios-btn-secondary ios-btn-small">
              <Plus size={13} />
              <span>Додати машину</span>
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '1240px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-light)', color: 'var(--text-medium)', textAlign: 'left', fontSize: '11px' }}>
                  <th style={{ padding: '8px 6px', minWidth: '210px' }}>Обладнання / Дільниця</th>
                  <th style={{ padding: '8px 4px', width: '52px', textAlign: 'right' }}>Шт</th>
                  <th style={{ padding: '8px 4px', width: '98px', textAlign: 'right' }}>Вартість (₴)</th>
                  <th style={{ padding: '8px 4px', width: '66px', textAlign: 'right' }}>Аморт. міс</th>
                  <th style={{ padding: '8px 4px', width: '90px', textAlign: 'right' }}>Сервіс / міс</th>
                  <th style={{ padding: '8px 4px', width: '90px', textAlign: 'right' }}>Розхідн. / міс</th>
                  <th style={{ padding: '8px 4px', width: '78px', textAlign: 'right' }}>Клік / од.</th>
                  <th style={{ padding: '8px 4px', width: '58px', textAlign: 'right' }}>кВт</th>
                  <th style={{ padding: '8px 4px', width: '58px', textAlign: 'right' }}>м²</th>
                  <th style={{ padding: '8px 4px', width: '90px', textAlign: 'right' }}>ЗП опер. / міс</th>
                  <th style={{ padding: '8px 4px', width: '70px', textAlign: 'right' }}>Год / міс</th>
                  <th style={{ padding: '8px 4px', width: '76px', textAlign: 'right' }}>Швидк. / год</th>
                  <th style={{ padding: '8px 4px', width: '64px', textAlign: 'right' }}>Прил. хв</th>
                  <th style={{ padding: '8px 6px', width: '104px', textAlign: 'right', backgroundColor: 'var(--bg-card-subtle)' }}>BHR (₴/год)</th>
                  <th style={{ padding: '8px 6px', width: '92px', textAlign: 'right', backgroundColor: 'var(--bg-card-subtle)' }}>1 прогін (₴)</th>
                  <th style={{ width: '32px' }} />
                </tr>
              </thead>
              <tbody>
                {machines.map(m => {
                  const calc = calcMachineMetrics(m);
                  return (
                    <tr key={m.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                      <td style={{ padding: '8px 6px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '2px' }}>{m.group}</div>
                        <input
                          type="text"
                          value={m.name}
                          onChange={e => updateMachine(m.id, 'name', e.target.value)}
                          style={{ ...textCellStyle, fontWeight: 500, height: '28px', minHeight: '28px' }}
                        />
                        {m.spec && <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>{m.spec}</div>}
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="1" value={m.qty} onChange={e => updateMachine(m.id, 'qty', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="₴" value={m.replacementCost} onChange={e => updateMachine(m.id, 'replacementCost', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="72" value={m.amortMonths} onChange={e => updateMachine(m.id, 'amortMonths', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="₴/міс" value={m.serviceMonthly} onChange={e => updateMachine(m.id, 'serviceMonthly', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="₴/міс" value={m.consumablesMonthly} onChange={e => updateMachine(m.id, 'consumablesMonthly', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="₴/од" value={m.clickOrUnitCost} onChange={e => updateMachine(m.id, 'clickOrUnitCost', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="кВт" value={m.powerKw} onChange={e => updateMachine(m.id, 'powerKw', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="м²" value={m.areaSqm} onChange={e => updateMachine(m.id, 'areaSqm', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="₴/міс" value={m.operatorSalary} onChange={e => updateMachine(m.id, 'operatorSalary', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="120" value={m.realHoursMonth} onChange={e => updateMachine(m.id, 'realHoursMonth', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="од/год" value={m.realSpeedPerHour} onChange={e => updateMachine(m.id, 'realSpeedPerHour', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 4px' }}>
                        <input type="text" placeholder="хв" value={m.setupMinutes} onChange={e => updateMachine(m.id, 'setupMinutes', e.target.value)} style={cellInputStyle} />
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600, backgroundColor: 'var(--bg-card-subtle)', color: 'var(--text-dark)' }}>
                        {calc.bhr > 0 ? `${calc.bhr.toFixed(0)} ₴` : '—'}
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600, backgroundColor: 'var(--bg-card-subtle)', color: 'var(--text-dark)' }}>
                        {calc.runCost > 0 ? `${calc.runCost.toFixed(3)} ₴` : '—'}
                      </td>
                      <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setMachines(prev => prev.filter(x => x.id !== m.id))}
                          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}
                          title="Видалити рядок"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: MATERIALS (EMPTY INPUT CELLS FOR PURCHASE PRICES)            */}
      {/* =================================================================== */}
      {subTab === 'materials' && (
        <div className="ios-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
                Закупівельні ціни матеріалів та витратників
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-medium)' }}>
                Впишіть актуальні ціни постачальників, відсоток техвідходу та норму приладки — можна оновлювати при кожній зміні курсу чи прайсу.
              </div>
            </div>
            <button type="button" onClick={addMaterial} className="ios-btn ios-btn-secondary ios-btn-small">
              <Plus size={13} />
              <span>Додати матеріал</span>
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '880px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-light)', color: 'var(--text-medium)', textAlign: 'left', fontSize: '11px' }}>
                  <th style={{ padding: '8px 6px', width: '190px' }}>Категорія</th>
                  <th style={{ padding: '8px 6px' }}>Назва матеріалу / витратника</th>
                  <th style={{ padding: '8px 6px', width: '130px' }}>Одиниця виміру</th>
                  <th style={{ padding: '8px 6px', width: '120px', textAlign: 'right' }}>Ціна закупівлі (₴)</th>
                  <th style={{ padding: '8px 6px', width: '95px', textAlign: 'right' }}>Відхід (%)</th>
                  <th style={{ padding: '8px 6px', width: '105px', textAlign: 'right' }}>Приладка</th>
                  <th style={{ padding: '8px 6px', width: '180px' }}>Постачальник / примітка</th>
                  <th style={{ width: '32px' }} />
                </tr>
              </thead>
              <tbody>
                {materials.map(m => (
                  <tr key={m.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                    <td style={{ padding: '6px', color: 'var(--text-medium)', fontSize: '11.5px' }}>{m.group}</td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" value={m.name} onChange={e => updateMaterial(m.id, 'name', e.target.value)} style={textCellStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" value={m.unit} onChange={e => updateMaterial(m.id, 'unit', e.target.value)} style={textCellStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="введіть ₴" value={m.buyPrice} onChange={e => updateMaterial(m.id, 'buyPrice', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="%" value={m.wastePct} onChange={e => updateMaterial(m.id, 'wastePct', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="арк / м" value={m.makereadyUnits} onChange={e => updateMaterial(m.id, 'makereadyUnits', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="Постачальник..." value={m.supplierNote} onChange={e => updateMaterial(m.id, 'supplierNote', e.target.value)} style={textCellStyle} />
                    </td>
                    <td style={{ padding: '6px', textAlign: 'center' }}>
                      <button type="button" onClick={() => setMaterials(prev => prev.filter(x => x.id !== m.id))} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: OVERHEADS (RENT, GAS, WATER, ELECTRICITY, STAFF, OFFICE)     */}
      {/* =================================================================== */}
      {subTab === 'overheads' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Base Utility & Area Parameters */}
          <div className="ios-card" style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
            <div>
              <label className="ios-label">Загальна площа виробництва (м²)</label>
              <input type="text" placeholder="2500" value={finance.totalPlantAreaSqm} onChange={e => setFinance(p => ({ ...p, totalPlantAreaSqm: e.target.value }))} style={cellInputStyle} />
            </div>
            <div>
              <label className="ios-label">Тариф на електроенергію (₴ / кВт·год)</label>
              <input type="text" placeholder="напр. 8.50" value={finance.electricityTariff} onChange={e => setFinance(p => ({ ...p, electricityTariff: e.target.value }))} style={cellInputStyle} />
            </div>
            <div>
              <label className="ios-label">Ставка ЄСВ на фонд оплати праці (%)</label>
              <input type="text" placeholder="22" value={finance.esvPct} onChange={e => setFinance(p => ({ ...p, esvPct: e.target.value }))} style={cellInputStyle} />
            </div>
            <div>
              <label className="ios-label">Планові прямі витрати цеху / міс (₴)</label>
              <input type="text" placeholder="для розрахунку % ЗВР" value={finance.plannedDirectCostMonth} onChange={e => setFinance(p => ({ ...p, plannedDirectCostMonth: e.target.value }))} style={cellInputStyle} />
            </div>
          </div>

          <div className="ios-card" style={{ padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
                  Постійні місячні витрати підприємства (Оренда, Газ, Вода, ЗП, Офіс)
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-medium)' }}>
                  Витрати на приміщення автоматично діляться на площу ({totalArea} м²) і підтягуються у машино-годину кожної машини.
                </div>
              </div>
              <button type="button" onClick={addOverhead} className="ios-btn ios-btn-secondary ios-btn-small">
                <Plus size={13} />
                <span>Додати статтю</span>
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '820px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-light)', color: 'var(--text-medium)', textAlign: 'left', fontSize: '11px' }}>
                    <th style={{ padding: '8px 6px', width: '190px' }}>Група витрат</th>
                    <th style={{ padding: '8px 6px' }}>Стаття витрат</th>
                    <th style={{ padding: '8px 6px', width: '130px', textAlign: 'right' }}>Сума / міс (₴)</th>
                    <th style={{ padding: '8px 6px', width: '130px', textAlign: 'right', backgroundColor: 'var(--bg-card-subtle)' }}>Разом із ЄСВ (₴)</th>
                    <th style={{ padding: '8px 6px', width: '220px' }}>Примітка</th>
                    <th style={{ width: '32px' }} />
                  </tr>
                </thead>
                <tbody>
                  {overheads.map(o => {
                    const raw = toNum(o.monthlyCost);
                    const total = o.applyEsv ? raw * esvMult : raw;
                    return (
                      <tr key={o.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                        <td style={{ padding: '6px', color: 'var(--text-medium)', fontSize: '11.5px' }}>{o.group}</td>
                        <td style={{ padding: '6px' }}>
                          <input type="text" value={o.name} onChange={e => updateOverhead(o.id, 'name', e.target.value)} style={textCellStyle} />
                        </td>
                        <td style={{ padding: '6px' }}>
                          <input type="text" placeholder="₴/міс" value={o.monthlyCost} onChange={e => updateOverhead(o.id, 'monthlyCost', e.target.value)} style={cellInputStyle} />
                        </td>
                        <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600, backgroundColor: 'var(--bg-card-subtle)' }}>
                          {total > 0 ? `${Math.round(total).toLocaleString('uk-UA')} ₴` : '—'}
                        </td>
                        <td style={{ padding: '6px' }}>
                          <input type="text" placeholder="Примітка..." value={o.note} onChange={e => updateOverhead(o.id, 'note', e.target.value)} style={textCellStyle} />
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center' }}>
                          <button type="button" onClick={() => setOverheads(prev => prev.filter(x => x.id !== o.id))} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: POSTPRESS & FINISHING OPERATIONS                             */}
      {/* =================================================================== */}
      {subTab === 'postpress' && (
        <div className="ios-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
                Постдрук, палітурка та ручні операції
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-medium)' }}>
                Задайте приладку, змінний тариф, витратник і мінімальну вартість запуску кожної операції.
              </div>
            </div>
            <button type="button" onClick={addPostpress} className="ios-btn ios-btn-secondary ios-btn-small">
              <Plus size={13} />
              <span>Додати операцію</span>
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '920px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-light)', color: 'var(--text-medium)', textAlign: 'left', fontSize: '11px' }}>
                  <th style={{ padding: '8px 6px' }}>Операція</th>
                  <th style={{ padding: '8px 6px', width: '125px' }}>Дільниця / вузол</th>
                  <th style={{ padding: '8px 6px', width: '80px', textAlign: 'right' }}>Прил. (хв)</th>
                  <th style={{ padding: '8px 6px', width: '90px', textAlign: 'right' }}>Швидк./год</th>
                  <th style={{ padding: '8px 6px', width: '105px', textAlign: 'right' }}>Тариф (₴)</th>
                  <th style={{ padding: '8px 6px', width: '100px' }}>Одиниця</th>
                  <th style={{ padding: '8px 6px', width: '95px', textAlign: 'right' }}>Витратн. (₴)</th>
                  <th style={{ padding: '8px 6px', width: '75px', textAlign: 'right' }}>Відхід %</th>
                  <th style={{ padding: '8px 6px', width: '100px', textAlign: 'right' }}>Мін. сума (₴)</th>
                  <th style={{ width: '32px' }} />
                </tr>
              </thead>
              <tbody>
                {postpress.map(p => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                    <td style={{ padding: '6px' }}>
                      <input type="text" value={p.name} onChange={e => updatePostpress(p.id, 'name', e.target.value)} style={textCellStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" value={p.machineRef} onChange={e => updatePostpress(p.id, 'machineRef', e.target.value)} style={textCellStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="хв" value={p.setupMin} onChange={e => updatePostpress(p.id, 'setupMin', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="шт/год" value={p.speedPerHour} onChange={e => updatePostpress(p.id, 'speedPerHour', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="₴" value={p.ratePerUnitOr1000} onChange={e => updatePostpress(p.id, 'ratePerUnitOr1000', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" value={p.rateUnit} onChange={e => updatePostpress(p.id, 'rateUnit', e.target.value)} style={textCellStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="₴/од" value={p.consumableCost} onChange={e => updatePostpress(p.id, 'consumableCost', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="%" value={p.wastePct} onChange={e => updatePostpress(p.id, 'wastePct', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px' }}>
                      <input type="text" placeholder="₴" value={p.minOrderFee} onChange={e => updatePostpress(p.id, 'minOrderFee', e.target.value)} style={cellInputStyle} />
                    </td>
                    <td style={{ padding: '6px', textAlign: 'center' }}>
                      <button type="button" onClick={() => setPostpress(prev => prev.filter(x => x.id !== p.id))} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: TAXES, RESERVES & MARKET MARGIN CORRIDORS                    */}
      {/* =================================================================== */}
      {subTab === 'taxes' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
          <div className="ios-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-dark)' }}>Податки, резерви та мотивація</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label className="ios-label">ПДВ (%)</label>
                <input type="text" placeholder="20" value={finance.vatPct} onChange={e => setFinance(p => ({ ...p, vatPct: e.target.value }))} style={cellInputStyle} />
              </div>
              <div>
                <label className="ios-label">Податок на прибуток / ЄП (%)</label>
                <input type="text" placeholder="18 або 5" value={finance.profitTaxPct} onChange={e => setFinance(p => ({ ...p, profitTaxPct: e.target.value }))} style={cellInputStyle} />
              </div>
              <div>
                <label className="ios-label">Резерв на брак / переробку (%)</label>
                <input type="text" placeholder="напр. 3" value={finance.defectReservePct} onChange={e => setFinance(p => ({ ...p, defectReservePct: e.target.value }))} style={cellInputStyle} />
              </div>
              <div>
                <label className="ios-label">Вартість відстрочки платежу (%)</label>
                <input type="text" placeholder="напр. 2.5" value={finance.paymentDelayCostPct} onChange={e => setFinance(p => ({ ...p, paymentDelayCostPct: e.target.value }))} style={cellInputStyle} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="ios-label">Комісія менеджера (% від валової маржі)</label>
                <input type="text" placeholder="напр. 10" value={finance.managerCommissionPct} onChange={e => setFinance(p => ({ ...p, managerCommissionPct: e.target.value }))} style={cellInputStyle} />
              </div>
            </div>
          </div>

          <div className="ios-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-dark)' }}>Диференційована маржа по сегментах ринку (%)</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label className="ios-label">Масові / конкурентні (листівки, візитки)</label>
                <input type="text" placeholder="напр. 20%" value={finance.marginMass} onChange={e => setFinance(p => ({ ...p, marginMass: e.target.value }))} style={cellInputStyle} />
              </div>
              <div>
                <label className="ios-label">Базова комерція (журнали, каталоги, бланки)</label>
                <input type="text" placeholder="напр. 40%" value={finance.marginBase} onChange={e => setFinance(p => ({ ...p, marginBase: e.target.value }))} style={cellInputStyle} />
              </div>
              <div>
                <label className="ios-label">Складні / книги 7БЦ / Horizon</label>
                <input type="text" placeholder="напр. 50%" value={finance.marginComplex} onChange={e => setFinance(p => ({ ...p, marginComplex: e.target.value }))} style={cellInputStyle} />
              </div>
              <div>
                <label className="ios-label">Рулонна етикетка / термінові</label>
                <input type="text" placeholder="напр. 65%" value={finance.marginRollLabel} onChange={e => setFinance(p => ({ ...p, marginRollLabel: e.target.value }))} style={cellInputStyle} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="ios-label">Мінімальний поріг маржі (дно для знижки менеджера, %)</label>
                <input type="text" placeholder="напр. 12%" value={finance.minFloorMargin} onChange={e => setFinance(p => ({ ...p, minFloorMargin: e.target.value }))} style={cellInputStyle} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: FORMULA ARCHITECTURE & SAVED VERSION SNAPSHOTS               */}
      {/* =================================================================== */}
      {subTab === 'summary' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px', alignItems: 'start' }}>
          <div className="ios-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
              Повна формула ціноутворення (для узгодження з директорами)
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', padding: '12px', backgroundColor: 'var(--bg-card-subtle)', borderRadius: '6px', border: '1px solid var(--border-light)', lineHeight: 1.65 }}>
              <div><strong>1. Матеріали + розпуск A1</strong> = (Тираж / На_арк + Приладка + Відхід%) × Ціна + Розпуск_A1</div>
              <div><strong>2. Друк (BHR)</strong> = (Час_прил + Тираж / Швидк.) × BHR_машини + Кліки/CTP</div>
              <div><strong>3. Постдрук</strong> = Σ max(Мін_сума, Приладка + Тираж × Тариф + Витратник)</div>
              <div><strong>4. Повна собівартість (Дно)</strong> = (1 + 2 + 3) × (1 + Брак%) + (2 + 3) × ЗВР%</div>
              <div><strong>5. Ціна продажу</strong> = Дно × (1 + Маржа_сегменту% + Відстрочка%) × (1 + ПДВ%)</div>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-medium)', lineHeight: 1.55 }}>
              <strong>Тонкощі маршрутизації машин:</strong><br />
              • <strong>Performa</strong>: 5 фарб, макс. 700×500 мм (B2), від 100 арк.<br />
              • <strong>Dominant 744</strong>: 4+4 (4 фарби), макс. 700×500 мм (B2), від 500 арк.<br />
              • <strong>Planeta</strong>: 1+1 (ч/б), тільки формат A1, від 500 друк. арк. A1.<br />
              • <strong>Konica C7090</strong>: усі менші кольорові тиражі (SRA3).<br />
              • <strong>Konica PRO 958 / C368</strong>: малі ч/б тиражі (C368 — економний ч/б друк; колір у резерві).<br />
              • Базові аркуші <strong>A1</strong> перед друком на B2 / SRA3 обов’язково проходять <strong>попередню порізку (розпуск)</strong> — ця операція винесена окремим рядком у вкладці «4. Постдрук».
            </div>
          </div>

          <div className="ios-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
              <History size={15} />
              <span>Історія зафіксованих версій ({snapshots.length})</span>
            </div>
            {snapshots.length === 0 ? (
              <div style={{ fontSize: '12.5px', color: 'var(--text-medium)', padding: '14px 0' }}>
                Поки немає зафіксованих версій. Заповніть тарифи та натисніть <strong>«Зафіксувати ціни»</strong> зверху, щоб зберегти точку відліку.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
                {snapshots.map(s => (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '10px 12px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card-subtle)'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-dark)' }}>{s.note}</div>
                      <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{s.savedAt}</div>
                    </div>
                    <button type="button" onClick={() => handleRestoreSnapshot(s)} className="ios-btn ios-btn-secondary ios-btn-small">
                      Відновити
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

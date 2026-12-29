import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import html2pdf from 'html2pdf.js';
import { RollLabels } from './RollLabels';
import { CostingWorkspace } from './CostingWorkspace';
import { DigitalPriceTab } from './DigitalPriceTab';
import { ProductVisualMockup } from './ProductVisualMockup';
import { analyzeClientDocument, type AnalyzedDocumentResult } from '../utils/documentAnalyzer';
import { parseCrmUrl, syncCrmUrl } from '../utils/seoIntegration';
import {
  loadLiveCostingModel,
  COSTING_UPDATED_EVENT,
  selectOptimalMachine,
  PRESS_MACHINES,
  type LiveCostingModel,
  type PressMachineId
} from '../utils/costingBridge';
import {
  loadCachedNbuRates,
  loadNbuPegConfig,
  saveNbuPegConfig,
  fetchDailyNbuRates,
  computeNbuFxIndex,
  type NbuRatesSnapshot,
  type NbuPegConfig
} from '../utils/nbuRates';
import {
  Search,
  RotateCcw,
  Download,
  Check,
  Copy,
  SlidersHorizontal,
  Grid,
  FileSpreadsheet,
  ChevronDown,
  X,
  Upload,
  FileCheck2,
  Loader2
} from 'lucide-react';

type TechMode = 'A1' | 'B2' | 'SRA3' | 'WF' | 'FLEXO';
type BindingType = 'none' | 'fold1' | 'fold2' | 'staple' | 'kbs' | 'thread_7bc' | 'spring' | 'diecut';
type LamType = 'none' | 'matte_1' | 'gloss_1' | 'matte_2' | 'gloss_2' | 'softtouch_2';
type ColorMode = '4+4' | '4+0' | '5+0' | '1+1' | '1+0';

interface StudioProductDef {
  id: string;
  shortLabel?: string;
  name: string;
  group: string;
  tech: TechMode;
  w: number;
  h: number;
  isMultipage: boolean;
  defaultPages: number;
  defaultQty: number;
  defaultPaper: string;
  defaultCoverPaper: string;
  defaultColor: ColorMode;
  defaultBinding: BindingType;
  defaultLam: LamType;
}

const STUDIO_PRODUCTS: StudioProductDef[] = [
  // 1. Багатошпальтні видання
  { id: 'magazines', shortLabel: 'Журнали', name: 'Журнали', group: 'Багатошпальтні', tech: 'B2', w: 210, h: 297, isMultipage: true, defaultPages: 32, defaultQty: 1000, defaultPaper: 'off_80', defaultCoverPaper: 'coat_250', defaultColor: '4+4', defaultBinding: 'staple', defaultLam: 'matte_1' },
  { id: 'catalogs', shortLabel: 'Каталоги', name: 'Брошури та каталоги', group: 'Багатошпальтні', tech: 'B2', w: 210, h: 297, isMultipage: true, defaultPages: 48, defaultQty: 1000, defaultPaper: 'coat_130', defaultCoverPaper: 'coat_250', defaultColor: '4+4', defaultBinding: 'kbs', defaultLam: 'matte_1' },
  { id: 'books', shortLabel: 'Книги', name: 'Книжкова продукція (7БЦ / м’яка)', group: 'Багатошпальтні', tech: 'B2', w: 148, h: 210, isMultipage: true, defaultPages: 160, defaultQty: 500, defaultPaper: 'off_80', defaultCoverPaper: 'coat_150', defaultColor: '1+1', defaultBinding: 'thread_7bc', defaultLam: 'matte_1' },

  // 2. Листовий та рекламний друк
  { id: 'flyers', shortLabel: 'Листівки / Флаєри', name: 'Листівки та флаєри', group: 'Листовий та рекламний', tech: 'B2', w: 99, h: 210, isMultipage: false, defaultPages: 2, defaultQty: 1000, defaultPaper: 'coat_130', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'none', defaultLam: 'none' },
  { id: 'bizcards', shortLabel: 'Візитівки', name: 'Візитівки (90×50 / 85×55)', group: 'Листовий та рекламний', tech: 'SRA3', w: 90, h: 50, isMultipage: false, defaultPages: 2, defaultQty: 500, defaultPaper: 'coat_350', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'none', defaultLam: 'matte_2' },
  { id: 'booklets', shortLabel: 'Буклети', name: 'Буклети та ліфлети (1–3 фальці)', group: 'Листовий та рекламний', tech: 'B2', w: 210, h: 297, isMultipage: false, defaultPages: 2, defaultQty: 1000, defaultPaper: 'coat_150', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'fold2', defaultLam: 'none' },
  { id: 'hangers', name: 'Хенгери для дверей', group: 'Листовий та рекламний', tech: 'B2', w: 99, h: 210, isMultipage: false, defaultPages: 2, defaultQty: 1000, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'diecut', defaultLam: 'none' },
  { id: 'wobblers', name: 'Воблери та шельфтокери (POS)', group: 'Листовий та рекламний', tech: 'SRA3', w: 120, h: 120, isMultipage: false, defaultPages: 1, defaultQty: 500, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'diecut', defaultLam: 'gloss_1' },
  { id: 'invitations', name: 'Листівки вітальні та запрошення', group: 'Листовий та рекламний', tech: 'SRA3', w: 148, h: 210, isMultipage: false, defaultPages: 2, defaultQty: 200, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'fold1', defaultLam: 'matte_1' },
  { id: 'menu', name: 'Меню для ресторанів (HoReCa)', group: 'Листовий та рекламний', tech: 'SRA3', w: 210, h: 297, isMultipage: true, defaultPages: 12, defaultQty: 100, defaultPaper: 'coat_250', defaultCoverPaper: 'coat_350', defaultColor: '4+4', defaultBinding: 'spring', defaultLam: 'gloss_2' },

  // 3. Ділова поліграфія
  { id: 'blanks', shortLabel: 'Бланки', name: 'Фірмові бланки та листи', group: 'Ділова поліграфія', tech: 'B2', w: 210, h: 297, isMultipage: false, defaultPages: 1, defaultQty: 2000, defaultPaper: 'off_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'none' },
  { id: 'ledgers', name: 'Книги та журнали обліку', group: 'Ділова поліграфія', tech: 'B2', w: 210, h: 297, isMultipage: true, defaultPages: 96, defaultQty: 300, defaultPaper: 'off_80', defaultCoverPaper: 'card_250', defaultColor: '1+1', defaultBinding: 'thread_7bc', defaultLam: 'none' },
  { id: 'school_journals', name: 'Шкільні журнали та реєстри', group: 'Ділова поліграфія', tech: 'B2', w: 210, h: 297, isMultipage: true, defaultPages: 96, defaultQty: 1000, defaultPaper: 'off_80', defaultCoverPaper: 'card_250', defaultColor: '1+1', defaultBinding: 'thread_7bc', defaultLam: 'none' },
  { id: 'certificates', name: 'Сертифікати та дипломи', group: 'Ділова поліграфія', tech: 'SRA3', w: 210, h: 297, isMultipage: false, defaultPages: 1, defaultQty: 100, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'matte_1' },
  { id: 'thesis_bind', name: 'Тверда палітурка дипломних робіт', group: 'Ділова поліграфія', tech: 'SRA3', w: 210, h: 297, isMultipage: true, defaultPages: 80, defaultQty: 20, defaultPaper: 'off_80', defaultCoverPaper: 'card_250', defaultColor: '1+0', defaultBinding: 'thread_7bc', defaultLam: 'none' },
  { id: 'ncr_blanks', name: 'Самокопіювальні бланки (2–4 шари)', group: 'Ділова поліграфія', tech: 'B2', w: 148, h: 210, isMultipage: false, defaultPages: 1, defaultQty: 1000, defaultPaper: 'ncr_55', defaultCoverPaper: 'none', defaultColor: '1+0', defaultBinding: 'none', defaultLam: 'none' },
  { id: 'notebooks', name: 'Блокноти фірмові', group: 'Ділова поліграфія', tech: 'B2', w: 148, h: 210, isMultipage: true, defaultPages: 80, defaultQty: 500, defaultPaper: 'off_80', defaultCoverPaper: 'coat_300', defaultColor: '1+1', defaultBinding: 'spring', defaultLam: 'matte_1' },
  { id: 'kubariks', name: 'Листи для запису (Кубарики 90×90)', group: 'Ділова поліграфія', tech: 'B2', w: 90, h: 90, isMultipage: false, defaultPages: 1, defaultQty: 500, defaultPaper: 'off_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'kbs', defaultLam: 'none' },
  { id: 'folders', name: 'Папки для документів (висічні А4)', group: 'Ділова поліграфія', tech: 'B2', w: 450, h: 315, isMultipage: false, defaultPages: 1, defaultQty: 500, defaultPaper: 'coat_350', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'diecut', defaultLam: 'matte_1' },
  { id: 'envelopes', name: 'Фірмові конверти (DL / C5 / C4)', group: 'Ділова поліграфія', tech: 'B2', w: 220, h: 110, isMultipage: false, defaultPages: 1, defaultQty: 1000, defaultPaper: 'off_100', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'none' },
  { id: 'ids_passes', name: 'Посвідчення та перепустки', group: 'Ділова поліграфія', tech: 'SRA3', w: 95, h: 65, isMultipage: false, defaultPages: 2, defaultQty: 100, defaultPaper: 'card_250', defaultCoverPaper: 'none', defaultColor: '1+0', defaultBinding: 'thread_7bc', defaultLam: 'none' },

  // 4. Календарі
  { id: 'cal_quarter', name: 'Квартальні календарі (1–3 пружини)', group: 'Календарі', tech: 'B2', w: 297, h: 210, isMultipage: false, defaultPages: 1, defaultQty: 300, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'spring', defaultLam: 'gloss_1' },
  { id: 'cal_tent', name: 'Настільні календарі-«Будиночки»', group: 'Календарі', tech: 'B2', w: 210, h: 100, isMultipage: true, defaultPages: 12, defaultQty: 300, defaultPaper: 'coat_170', defaultCoverPaper: 'coat_300', defaultColor: '4+4', defaultBinding: 'spring', defaultLam: 'none' },
  { id: 'cal_wall', name: 'Настінні перекидні календарі А3/А2', group: 'Календарі', tech: 'B2', w: 297, h: 420, isMultipage: true, defaultPages: 14, defaultQty: 200, defaultPaper: 'coat_170', defaultCoverPaper: 'coat_250', defaultColor: '4+0', defaultBinding: 'spring', defaultLam: 'none' },
  { id: 'cal_pocket', name: 'Календарики кишенькові (70×100)', group: 'Календарі', tech: 'B2', w: 70, h: 100, isMultipage: false, defaultPages: 2, defaultQty: 1000, defaultPaper: 'coat_350', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'none', defaultLam: 'gloss_2' },
  { id: 'cal_grids', name: 'Календарні сітки (квартальні блоки)', group: 'Календарі', tech: 'B2', w: 297, h: 140, isMultipage: true, defaultPages: 24, defaultQty: 500, defaultPaper: 'off_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'none' },

  // 5. Етикетка та упаковка
  { id: 'roll_label', name: 'Рулонна етикетка (на втулці)', shortLabel: 'Рулонна етикетка', group: 'Етикетка та упаковка', tech: 'FLEXO', w: 80, h: 50, isMultipage: false, defaultPages: 1, defaultQty: 5000, defaultPaper: 'raflatac_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'diecut', defaultLam: 'none' },
  { id: 'sheet_label', name: 'Аркушева етикетка (Raflatac)', group: 'Етикетка та упаковка', tech: 'SRA3', w: 90, h: 50, isMultipage: false, defaultPages: 1, defaultQty: 1000, defaultPaper: 'raflatac_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'none' },
  { id: 'stickers', name: 'Стікери та наліпки поштучні', group: 'Етикетка та упаковка', tech: 'SRA3', w: 60, h: 60, isMultipage: false, defaultPages: 1, defaultQty: 500, defaultPaper: 'raflatac_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'diecut', defaultLam: 'matte_1' },
  { id: 'tags', name: 'Бирки та товарні ярлики', group: 'Етикетка та упаковка', tech: 'SRA3', w: 50, h: 90, isMultipage: false, defaultPages: 2, defaultQty: 1000, defaultPaper: 'coat_350', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'diecut', defaultLam: 'matte_2' },
  { id: 'boxes', name: 'Картонні коробки та упаковка', group: 'Етикетка та упаковка', tech: 'B2', w: 320, h: 240, isMultipage: false, defaultPages: 1, defaultQty: 500, defaultPaper: 'card_300', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'diecut', defaultLam: 'matte_1' },
  { id: 'bags', name: 'Брендовані паперові пакети', group: 'Етикетка та упаковка', tech: 'B2', w: 350, h: 250, isMultipage: false, defaultPages: 1, defaultQty: 300, defaultPaper: 'coat_200', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'diecut', defaultLam: 'matte_1' },

  // 6. Широкоформат
  { id: 'posters', name: 'Плакати, постери та афіші (А3–А0)', group: 'Широкоформат', tech: 'WF', w: 420, h: 594, isMultipage: false, defaultPages: 1, defaultQty: 100, defaultPaper: 'citylight_150', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'none' },
  { id: 'banners', name: 'Банери та сітілайти (Frontlit/Mesh)', group: 'Широкоформат', tech: 'WF', w: 2000, h: 1000, isMultipage: false, defaultPages: 1, defaultQty: 5, defaultPaper: 'banner_440', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'none' },

  // 7. Mental Health
  { id: 'workbooks', name: 'Воркбуки, щоденники, трекери, МАК', group: 'Mental Health', tech: 'B2', w: 148, h: 210, isMultipage: true, defaultPages: 64, defaultQty: 500, defaultPaper: 'off_100', defaultCoverPaper: 'coat_300', defaultColor: '4+4', defaultBinding: 'spring', defaultLam: 'softtouch_2' }
];

const QUICK_PRODUCT_IDS = ['magazines', 'catalogs', 'books', 'flyers', 'booklets', 'bizcards', 'blanks', 'roll_label'];

interface PaperSpec {
  id: string;
  name: string;
  gsm: number;
  caliperMm: number;
  priceKg: number;
  priceSqm?: number;
}

const PAPER_CATALOG: PaperSpec[] = [
  { id: 'off_70', name: 'Офсетний 70 г/м²', gsm: 70, caliperMm: 0.088, priceKg: 54 },
  { id: 'off_80', name: 'Офсетний 80 г/м² (Стандарт)', gsm: 80, caliperMm: 0.100, priceKg: 61 },
  { id: 'off_100', name: 'Офсетний 100 г/м²', gsm: 100, caliperMm: 0.125, priceKg: 58 },
  { id: 'ncr_55', name: 'Самокопіювальний 55 г/м² (3 шари)', gsm: 165, caliperMm: 0.180, priceKg: 118 },
  { id: 'coat_115', name: 'Крейда 115 г/м²', gsm: 115, caliperMm: 0.095, priceKg: 62 },
  { id: 'coat_130', name: 'Крейда 130 г/м²', gsm: 130, caliperMm: 0.108, priceKg: 62 },
  { id: 'coat_150', name: 'Крейда 150 г/м²', gsm: 150, caliperMm: 0.125, priceKg: 62 },
  { id: 'coat_170', name: 'Крейда 170 г/м²', gsm: 170, caliperMm: 0.145, priceKg: 62 },
  { id: 'coat_200', name: 'Крейда 200 г/м²', gsm: 200, caliperMm: 0.170, priceKg: 64 },
  { id: 'coat_250', name: 'Крейда 250 г/м² (Стандарт)', gsm: 250, caliperMm: 0.220, priceKg: 62 },
  { id: 'coat_300', name: 'Крейда 300 г/м²', gsm: 300, caliperMm: 0.270, priceKg: 66 },
  { id: 'coat_350', name: 'Крейда 350 г/м²', gsm: 350, caliperMm: 0.320, priceKg: 68 },
  { id: 'card_250', name: 'Картон целюлозний 250 г/м²', gsm: 250, caliperMm: 0.330, priceKg: 86 },
  { id: 'card_300', name: 'Картон пакувальний 300 г/м²', gsm: 300, caliperMm: 0.410, priceKg: 88 },
  { id: 'raflatac_80', name: 'Самоклейка Raflatac (напівглянець)', gsm: 180, caliperMm: 0.160, priceKg: 145, priceSqm: 38 },
  { id: 'citylight_150', name: 'Папір Citylight 150 г/м²', gsm: 150, caliperMm: 0.140, priceKg: 90, priceSqm: 145 },
  { id: 'banner_440', name: 'Банер Frontlit 440 г/м² (литий)', gsm: 440, caliperMm: 0.380, priceKg: 120, priceSqm: 260 }
];

interface StudioTariffs {
  ctpPlateB2: number;        // Пластина CTP B2 (матеріал): 170.00 ₴/шт
  ctpCopy1C: number;         // 1С #1: Копіювання форм: 4.0000 ₴/форму
  ctpMount1C: number;        // 1С #2: Монтаж плівок (лавсан): 3.1200 ₴/форму
  makereadyB2Color: number;  // Приладка B2 (4+4 / 4+0): 400.00 ₴
  makereadyB2Bw: number;     // Приладка B2 (1+1 / 1+0): 250.00 ₴
  runB2Color: number;        // Листопрогін B2 (колір): 0.3600 ₴/арк
  runB2Bw: number;           // Листопрогін B2 (ч/б): 0.2200 ₴/арк
  sra3ClickColor: number;    // Цифровий клік SRA3 (4+0): 4.80 ₴
  sra3ClickBw: number;       // Цифровий клік SRA3 (1+0): 1.40 ₴
  wfPrintSqm: number;        // Широкоформатний друк: 210.00 ₴/м²
  lamination1C: number;      // 1С #3: Ламінування: 0.5750 ₴/арк
  lamSoftTouch: number;      // Ламінація SoftTouch: 1.4500 ₴/арк
  diecut1C: number;          // 1С #4: Висічка: 0.0390 ₴/удар
  embossing1C: number;       // 1С #5: Тиснення складне: 2.5300 ₴/відт
  creasing1C: number;        // 1С #6: Бігування: 0.1231 ₴/біг
  folding1C: number;         // 1С #7: Фальцювання: 0.1200 ₴/згин
  gathering1C: number;       // Листопідбір зошитів: 0.1500 ₴/зош
  staple1C: number;          // Скріплення на скобу (1С цех): 0.1010 ₴/прим
  kbs1C: number;             // Термоклей КБС (1С цех): 2.0000 ₴/прим
  thread1C: number;          // Ниткошвейка (1С цех): 3.5000 ₴/прим
  hardcover1C: number;       // 1С #8,9,10: Тверда 7БЦ (0.9427+0.2517+0.5751): 1.7695 ₴/прим
  boardKg1C: number;         // Палітурний картон 7БЦ: 85.00 ₴/кг
  springCopy: number;        // Скріплення на пружину: 4.50 ₴/прим
  trimming1C: number;        // 1С #11: Фінішна обрізка / пресування: 0.1660 ₴/прим
  packPerBox1C: number;      // Пакування (1 пачка / 25 прим.): 1.50 ₴/пачку
}

const DEFAULT_TARIFFS: StudioTariffs = {
  ctpPlateB2: 170.0,
  ctpCopy1C: 4.0,
  ctpMount1C: 3.12,
  makereadyB2Color: 400.0,
  makereadyB2Bw: 250.0,
  runB2Color: 0.36,
  runB2Bw: 0.22,
  sra3ClickColor: 2.1,
  sra3ClickBw: 1.0,
  wfPrintSqm: 210.0,
  lamination1C: 0.575,
  lamSoftTouch: 1.45,
  diecut1C: 0.039,
  embossing1C: 2.53,
  creasing1C: 0.1231,
  folding1C: 0.12,
  gathering1C: 0.15,
  staple1C: 0.101,
  kbs1C: 2.0,
  thread1C: 3.5,
  hardcover1C: 1.7695,
  boardKg1C: 85.0,
  springCopy: 4.5,
  trimming1C: 0.166,
  packPerBox1C: 1.5
};

const TARIFF_LABELS: Record<keyof StudioTariffs, { label: string; code: string; unit: string }> = {
  ctpPlateB2: { label: 'Офсетна пластина CTP B2 (матеріал)', code: 'Матеріал', unit: '₴ / шт' },
  ctpCopy1C: { label: 'Копіювання форм (експонування)', code: '1С #1', unit: '₴ / форму' },
  ctpMount1C: { label: 'Монтаж плівок (лавсанових)', code: '1С #2', unit: '₴ / форму' },
  makereadyB2Color: { label: 'Приладка Heidelberg B2 (4+4 / 4+0)', code: '1С цех', unit: '₴ / зошит' },
  makereadyB2Bw: { label: 'Приладка Heidelberg B2 (1+1 / 1+0)', code: '1С цех', unit: '₴ / зошит' },
  runB2Color: { label: 'Листопрогін B2 (повноколір)', code: 'Цех B2', unit: '₴ / арк' },
  runB2Bw: { label: 'Листопрогін B2 (ч/б 1+1)', code: 'Цех B2', unit: '₴ / арк' },
  sra3ClickColor: { label: 'Цифровий клік SRA3 (4+0 CMYK)', code: 'Цифра', unit: '₴ / стор.' },
  sra3ClickBw: { label: 'Цифровий клік SRA3 (1+0 Ч/Б)', code: 'Цифра', unit: '₴ / стор.' },
  wfPrintSqm: { label: 'Широкоформатний друк', code: 'WF', unit: '₴ / м²' },
  lamination1C: { label: 'Ламінування (мат / глянець)', code: '1С #3', unit: '₴ / арк' },
  lamSoftTouch: { label: 'Ламінування SoftTouch', code: 'Постпрес', unit: '₴ / арк' },
  diecut1C: { label: 'Висічка тиражна', code: '1С #4', unit: '₴ / удар' },
  embossing1C: { label: 'Тиснення складне (фольга/конгрев)', code: '1С #5', unit: '₴ / відт.' },
  creasing1C: { label: 'Бігування обкладинки / буклету', code: '1С #6', unit: '₴ / біг' },
  folding1C: { label: 'Фальцювання зошитів / згинів', code: '1С #7', unit: '₴ / згин' },
  gathering1C: { label: 'Листопідбір зошитів', code: '1С цех', unit: '₴ / зошит' },
  staple1C: { label: 'Скріплення на скобу (2 шт., ВШРА)', code: '1С цех', unit: '₴ / прим' },
  kbs1C: { label: 'Термоклейове скріплення (КБС)', code: '1С цех', unit: '₴ / прим' },
  thread1C: { label: 'Ниткошвейне скріплення блоку', code: '1С цех', unit: '₴ / прим' },
  hardcover1C: { label: 'Кришка (0.9427) + Блок (0.2517) + Вставка (0.5751)', code: '1С #8-10', unit: '₴ / прим' },
  boardKg1C: { label: 'Палітурний картон (7БЦ)', code: 'Матеріал', unit: '₴ / кг' },
  springCopy: { label: 'Скріплення на металеву пружину', code: 'Постпрес', unit: '₴ / прим' },
  trimming1C: { label: 'Фінішна обрізка / пресування', code: '1С #11', unit: '₴ / прим' },
  packPerBox1C: { label: 'Пакування в крафт (пачка 25 прим.)', code: 'Склад', unit: '₴ / пачку' }
};

function getSheetSpec(tm: TechMode, widthMm: number, heightMm: number) {
  if (tm === 'A1') return { name: 'A1 Офсет (620×880 мм · Planeta)', w: 620, h: 880, gripper: 14, margin: 8 };
  if (tm === 'SRA3') return { name: 'SRA3 (320×450 мм)', w: 320, h: 450, gripper: 5, margin: 5 };
  if (tm === 'WF') return { name: 'Рулон WF (1600 мм)', w: Math.max(widthMm + 20, 1600), h: Math.max(heightMm + 20, 1000), gripper: 10, margin: 10 };
  if (tm === 'FLEXO') return { name: 'Рулон Flexo (330 мм)', w: 330, h: 300, gripper: 0, margin: 4 };
  return { name: 'B2 Офсет (500×700 мм)', w: 500, h: 700, gripper: 12, margin: 6 };
}

function computeImposition(widthMm: number, heightMm: number, bleedMm: number, tm: TechMode) {
  const sheet = getSheetSpec(tm, widthMm, heightMm);
  const itemW = widthMm + bleedMm * 2;
  const itemH = heightMm + bleedMm * 2;
  const usableW = Math.max(10, sheet.w - sheet.margin * 2);
  const usableH = Math.max(10, sheet.h - sheet.gripper - sheet.margin);

  const cols0 = Math.max(0, Math.floor(usableW / itemW));
  const rows0 = Math.max(0, Math.floor(usableH / itemH));
  const count0 = cols0 * rows0;

  const cols90 = Math.max(0, Math.floor(usableW / itemH));
  const rows90 = Math.max(0, Math.floor(usableH / itemW));
  const count90 = cols90 * rows90;

  const rotated = count90 > count0;
  const cols = Math.max(1, rotated ? cols90 : cols0);
  const rows = Math.max(1, rotated ? rows90 : rows0);
  const perSheet = Math.max(1, rotated ? count90 : count0);
  const drawW = rotated ? itemH : itemW;
  const drawH = rotated ? itemW : itemH;

  const usedArea = perSheet * (widthMm * heightMm);
  const sheetArea = sheet.w * sheet.h;
  const efficiencyPct = Math.min(99, Number(((usedArea / Math.max(1, sheetArea)) * 100).toFixed(1)));

  return { sheet, cols, rows, perSheet, drawW, drawH, rotated, efficiencyPct };
}

interface RunCalcParams {
  product: StudioProductDef;
  techMode: TechMode;
  machineId?: PressMachineId;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  quantity: number;
  pages: number;
  paperId: string;
  coverPaperId: string;
  colorMode: ColorMode;
  binding: BindingType;
  lamination: LamType;
  makereadySheets: number;
  overheadPct: number;
  marginPct: number;
  includeVat: boolean;
  tariffs: StudioTariffs;
  liveCosting?: LiveCostingModel | null;
  fxMultiplier?: number;
}

function runEngineeringCalculation(p: RunCalcParams) {
  const imp = computeImposition(p.widthMm, p.heightMm, p.bleedMm, p.techMode);
  const fx = p.fxMultiplier && p.fxMultiplier > 0 ? p.fxMultiplier : 1;
  const basePaper = PAPER_CATALOG.find(x => x.id === p.paperId) || PAPER_CATALOG[1];
  const rawPaperPriceKg = p.liveCosting?.paperPriceKgOverrides[basePaper.id] ?? basePaper.priceKg;
  const rawPaperPriceSqm = p.liveCosting?.paperPriceSqmOverrides[basePaper.id] ?? basePaper.priceSqm;
  const paper: PaperSpec = {
    ...basePaper,
    priceKg: Number((rawPaperPriceKg * fx).toFixed(2)),
    priceSqm: rawPaperPriceSqm ? Number((rawPaperPriceSqm * fx).toFixed(2)) : undefined
  };
  const baseCoverPaper = PAPER_CATALOG.find(x => x.id === p.coverPaperId);
  const coverPaper: PaperSpec | undefined = baseCoverPaper
    ? {
        ...baseCoverPaper,
        priceKg: Number(((p.liveCosting?.paperPriceKgOverrides[baseCoverPaper.id] ?? baseCoverPaper.priceKg) * fx).toFixed(2)),
        priceSqm: (p.liveCosting?.paperPriceSqmOverrides[baseCoverPaper.id] ?? baseCoverPaper.priceSqm)
          ? Number((((p.liveCosting?.paperPriceSqmOverrides[baseCoverPaper.id] ?? baseCoverPaper.priceSqm) || 0) * fx).toFixed(2))
          : undefined
      }
    : undefined;
  const isMulti = p.product.isMultipage;
  const isOffset = p.techMode === 'B2' || p.techMode === 'A1';
  const isDuplex = p.colorMode === '4+4' || p.colorMode === '1+1';
  const isColor = p.colorMode === '4+4' || p.colorMode === '4+0' || p.colorMode === '5+0';
  const isHardcover = p.binding === 'thread_7bc';

  const qty = Math.max(1, p.quantity);
  const effPages = isMulti ? Math.max(4, Math.round(p.pages / 4) * 4) : (isDuplex ? 2 : 1);

  // 1C Signature Decomposition (A4: 16p/sig B2 / 32p A1, A5: 32p/sig B2 / 64p A1)
  const isA5 = p.widthMm <= 155 && p.heightMm <= 220;
  const isA6 = p.widthMm <= 115 && p.heightMm <= 155;
  const sigPages = p.techMode === 'A1'
    ? (isA6 ? 128 : isA5 ? 64 : 32)
    : p.techMode === 'B2'
      ? (isA6 ? 64 : isA5 ? 32 : 16)
      : Math.max(2, imp.perSheet * 2);
  const full16Sig = Math.floor(effPages / 16);
  const remPages = effPages % 16;
  const signatures = isMulti
    ? Math.max(1, full16Sig + (remPages >= 8 ? 1 : 0) + ((remPages % 8) >= 4 ? 1 : 0))
    : 1;

  const netBlockSheets = isMulti
    ? Math.ceil(qty * (effPages / Math.max(2, sigPages)))
    : Math.ceil(qty / imp.perSheet);

  const effMakeready = isOffset ? p.makereadySheets : p.techMode === 'SRA3' ? 5 : 2;
  const wasteBlockSheets = isOffset ? signatures * effMakeready : effMakeready;
  const grossBlockSheets = netBlockSheets + wasteBlockSheets;

  const hasSeparateCover = isMulti && p.coverPaperId !== 'none' && !!coverPaper;
  const coversPerSheet = isOffset ? (isA6 ? 8 : isA5 ? 4 : 2) : Math.max(1, Math.floor(imp.perSheet / 2));
  const netCoverSheets = hasSeparateCover ? Math.ceil(qty / coversPerSheet) : 0;
  const wasteCoverSheets = hasSeparateCover ? (isOffset ? Math.max(20, Math.round(effMakeready * 0.7)) : 3) : 0;
  const grossCoverSheets = netCoverSheets + wasteCoverSheets;
  const wasteSheets = wasteBlockSheets + wasteCoverSheets;

  const spineMm = isMulti
    ? Number(((effPages / 2) * paper.caliperMm + (isHardcover ? 3.0 : hasSeparateCover && coverPaper ? coverPaper.caliperMm * 2 : 0)).toFixed(2))
    : 0;

  // 1C Paper Weight Formula (A1 = 0.576 m2, B2 = 0.35 m2 / base 0.7 m2, SRA3 exact sheet area)
  const sheetAreaM2 = p.techMode === 'A1' ? 0.576 : p.techMode === 'B2' ? 0.7 : (imp.sheet.w / 1000) * (imp.sheet.h / 1000);
  const totalSqmWf = ((p.widthMm / 1000) * (p.heightMm / 1000)) * qty;

  const blockWeightKg = Number((grossBlockSheets * sheetAreaM2 * (paper.gsm / 1000)).toFixed(1));
  const coverWeightKg = hasSeparateCover && coverPaper
    ? Number((grossCoverSheets * sheetAreaM2 * (coverPaper.gsm / 1000)).toFixed(1))
    : 0;
  const totalWeightKg = Number((blockWeightKg + coverWeightKg).toFixed(1));

  const costBlockPaper = p.techMode === 'WF' && paper.priceSqm
    ? Math.round(totalSqmWf * paper.priceSqm)
    : Math.round(blockWeightKg * paper.priceKg);

  const costCoverPaper = hasSeparateCover && coverPaper
    ? Math.round(coverWeightKg * coverPaper.priceKg)
    : 0;

  const costBoard = isHardcover ? Math.round(qty * 0.15 * p.tariffs.boardKg1C * fx) : 0;

  // 1C CTP Plates (5 plates for 5+0 Performa, 4 plates for 4+4/4+0, 1 plate for 1+1/1+0)
  const platesPerBlockSig = p.colorMode === '5+0' ? 5 : isColor ? 4 : 1;
  const blockPlates = isOffset ? signatures * platesPerBlockSig : 0;
  const coverPlates = isOffset && hasSeparateCover ? 4 : 0;
  const totalPlates = blockPlates + coverPlates;

  const costCtpPlate = Math.round(totalPlates * p.tariffs.ctpPlateB2 * fx);
  const costCtpCopy = Math.round(totalPlates * p.tariffs.ctpCopy1C);
  const costCtpMount = Math.round(totalPlates * p.tariffs.ctpMount1C);

  const totalMakereadies = isOffset ? signatures + (hasSeparateCover ? 1 : 0) : 0;
  const makereadyRate = p.techMode === 'A1'
    ? (p.liveCosting?.tariffOverrides.makereadyA1Bw || Math.round(p.tariffs.makereadyB2Bw * 1.25))
    : isColor
      ? p.tariffs.makereadyB2Color
      : p.tariffs.makereadyB2Bw;
  const costMakeready = Math.round(totalMakereadies * makereadyRate);

  const totalPressSheets = grossBlockSheets + grossCoverSheets;
  // Попередній розпуск базових аркушів A1 на друкарський формат (для A1 Planeta порізка не потрібна; B2 = 2 шт з A1, SRA3 = 4 шт з A1)
  const a1BaseSheets = (p.techMode === 'B2' || p.techMode === 'SRA3')
    ? Math.ceil(totalPressSheets / (p.techMode === 'B2' ? 2 : 4))
    : 0;
  const costA1Precut = (a1BaseSheets > 0 && p.liveCosting && (p.liveCosting.a1PrecutPer1000 > 0 || p.liveCosting.a1PrecutMinFee > 0))
    ? Math.max(
        Math.round(p.liveCosting.a1PrecutMinFee),
        Math.round((a1BaseSheets / 1000) * p.liveCosting.a1PrecutPer1000)
      )
    : 0;

  let costPrintRun = 0;
  let printRunFormula = '';
  let printRunTariffKey: keyof StudioTariffs | null = null;
  let printRunTariffVal = 0;

  if (p.techMode === 'A1') {
    const runRate = p.liveCosting?.tariffOverrides.runA1Bw || Number((p.tariffs.runB2Bw * 1.15).toFixed(4));
    costPrintRun = Math.round(totalPressSheets * runRate);
    printRunFormula = `${totalPressSheets.toLocaleString('uk-UA')} арк. A1 (Planeta 1+1)`;
    printRunTariffKey = 'runB2Bw';
    printRunTariffVal = runRate;
  } else if (p.techMode === 'B2') {
    const runRate = isColor ? p.tariffs.runB2Color : p.tariffs.runB2Bw;
    costPrintRun = Math.round(totalPressSheets * runRate);
    const mName = p.machineId ? PRESS_MACHINES[p.machineId].shortName : 'Офсет B2';
    printRunFormula = `${totalPressSheets.toLocaleString('uk-UA')} арк. B2 (${mName})`;
    printRunTariffKey = isColor ? 'runB2Color' : 'runB2Bw';
    printRunTariffVal = runRate;
  } else if (p.techMode === 'SRA3') {
    const isEconBw = p.machineId === 'm-c368' && !isColor;
    const baseClick = isColor
      ? p.tariffs.sra3ClickColor
      : isEconBw
        ? (p.liveCosting?.tariffOverrides.sra3ClickBwEcon || Number((p.tariffs.sra3ClickBw * 0.68).toFixed(2)))
        : p.tariffs.sra3ClickBw;
    const clickRate = Number((baseClick * fx).toFixed(2));
    const sides = isDuplex ? 2 : 1;
    costPrintRun = Math.round(totalPressSheets * sides * clickRate);
    const mName = p.machineId ? PRESS_MACHINES[p.machineId].shortName : 'SRA3';
    printRunFormula = `${(totalPressSheets * sides).toLocaleString('uk-UA')} кліків (${mName})`;
    printRunTariffKey = isColor ? 'sra3ClickColor' : 'sra3ClickBw';
    printRunTariffVal = clickRate;
  } else if (p.techMode === 'WF') {
    const wfRate = Math.round(p.tariffs.wfPrintSqm * fx);
    costPrintRun = Math.round(totalSqmWf * wfRate);
    printRunFormula = `${totalSqmWf.toFixed(2)} м²`;
    printRunTariffKey = 'wfPrintSqm';
    printRunTariffVal = wfRate;
  } else {
    costPrintRun = Math.round((qty / 1000) * 650 + 900);
    printRunFormula = `Флексо-тираж ${qty.toLocaleString('uk-UA')} шт`;
  }

  // 1C Postpress Operations (#3 Lamination, #4 Diecut, #6 Creasing, #7 Folding, Gathering, Binding, #8-10 Hardcover, #11 Trimming)
  const foldsCount = isMulti ? qty * signatures : (p.binding === 'fold1' ? qty : p.binding === 'fold2' ? qty * 2 : 0);
  const costFolding = Math.round(foldsCount * p.tariffs.folding1C);

  const gatheringCount = isMulti ? qty * signatures : 0;
  const costGathering = Math.round(gatheringCount * p.tariffs.gathering1C);

  const creasesCount = isMulti ? qty * (p.binding === 'staple' ? 2 : 4) : 0;
  const costCreasing = Math.round(creasesCount * p.tariffs.creasing1C);

  // Ринкові стартові / прогрівні пороги (поки не замінені на власні точні):
  // • Prepress (перевірка файлу, спуск, прогрів машини): 250 ₴
  // • Ламінатор (плівка + прогрів): мін. 250 ₴
  // • Гільйотина (порізка під формат): мін. 150 ₴
  const costPrepressStart = p.techMode === 'SRA3' || isOffset ? 250 : 150;

  const lamSides = p.lamination.endsWith('_2') ? 2 : p.lamination === 'none' ? 0 : 1;
  const lamUnits = isMulti ? (hasSeparateCover ? qty : 0) : grossBlockSheets;
  const lamRate = p.lamination.startsWith('softtouch') ? p.tariffs.lamSoftTouch : p.tariffs.lamination1C;
  const lamFilmPerSheet = p.lamination.startsWith('softtouch') ? 3.5 * fx : 2.2 * fx;
  const costLam = lamSides > 0
    ? Math.max(250, Math.round(lamUnits * lamSides * (lamRate + lamFilmPerSheet)))
    : 0;

  let costBinding = 0;
  let bindingLabel = '';
  let bindingTariffKey: keyof StudioTariffs | null = null;
  let bindingTariffVal = 0;

  if (p.binding === 'staple') {
    costBinding = Math.round(qty * p.tariffs.staple1C);
    bindingLabel = 'Скріплення на скобу (2 шт., ВШРА)';
    bindingTariffKey = 'staple1C';
    bindingTariffVal = p.tariffs.staple1C;
  } else if (p.binding === 'kbs') {
    costBinding = Math.round(qty * p.tariffs.kbs1C);
    bindingLabel = 'Термоклейове скріплення (КБС)';
    bindingTariffKey = 'kbs1C';
    bindingTariffVal = p.tariffs.kbs1C;
  } else if (p.binding === 'thread_7bc') {
    costBinding = Math.round(qty * p.tariffs.thread1C);
    bindingLabel = 'Ниткошвейне скріплення блоку';
    bindingTariffKey = 'thread1C';
    bindingTariffVal = p.tariffs.thread1C;
  } else if (p.binding === 'spring') {
    costBinding = Math.round(qty * p.tariffs.springCopy);
    bindingLabel = 'Скріплення на металеву пружину';
    bindingTariffKey = 'springCopy';
    bindingTariffVal = p.tariffs.springCopy;
  } else if (p.binding === 'diecut') {
    costBinding = Math.round(qty * p.tariffs.diecut1C);
    bindingLabel = 'Висічка тиражна';
    bindingTariffKey = 'diecut1C';
    bindingTariffVal = p.tariffs.diecut1C;
  }

  const costHardcover = isHardcover ? Math.round(qty * p.tariffs.hardcover1C) : 0;
  const costTrimming = p.techMode === 'WF' ? 0 : Math.max(150, Math.round(qty * p.tariffs.trimming1C));

  const packsCount = Math.max(1, Math.ceil(qty / 25));
  const costPacking = Math.round(packsCount * p.tariffs.packPerBox1C);

  const ledger = [
    { id: 'paper_block', section: 'Матеріал', name: `Папір блоку: ${paper.name}`, detail: p.techMode === 'WF' ? `${totalSqmWf.toFixed(2)} м²` : `${grossBlockSheets.toLocaleString('uk-UA')} арк (${blockWeightKg} кг)`, tariffKey: null as keyof StudioTariffs | null, tariffVal: p.techMode === 'WF' ? (paper.priceSqm || 0) : paper.priceKg, sum: costBlockPaper },
    ...(hasSeparateCover && coverPaper ? [{ id: 'paper_cover', section: 'Матеріал', name: `Папір обкладинки: ${coverPaper.name}`, detail: `${grossCoverSheets.toLocaleString('uk-UA')} арк (${coverWeightKg} кг)`, tariffKey: null as keyof StudioTariffs | null, tariffVal: coverPaper.priceKg, sum: costCoverPaper }] : []),
    ...(isHardcover ? [{ id: 'board', section: 'Матеріал', name: 'Палітурний картон (7БЦ)', detail: `${qty} прим × 0.15 кг`, tariffKey: 'boardKg1C' as keyof StudioTariffs, tariffVal: p.tariffs.boardKg1C, sum: costBoard }] : []),
    ...(totalPlates > 0 ? [{ id: 'ctp', section: 'Матеріал', name: 'Офсетні пластини CTP B2', detail: `${blockPlates} блок + ${coverPlates} обкл.`, tariffKey: 'ctpPlateB2' as keyof StudioTariffs, tariffVal: p.tariffs.ctpPlateB2, sum: costCtpPlate }] : []),
    ...(totalPlates > 0 ? [{ id: 'ctp_copy', section: '1С #1', name: 'Копіювання форм (експонування)', detail: `${totalPlates} форм`, tariffKey: 'ctpCopy1C' as keyof StudioTariffs, tariffVal: p.tariffs.ctpCopy1C, sum: costCtpCopy }] : []),
    ...(totalPlates > 0 ? [{ id: 'ctp_mount', section: '1С #2', name: 'Монтаж плівок (лавсанових)', detail: `${totalPlates} форм`, tariffKey: 'ctpMount1C' as keyof StudioTariffs, tariffVal: p.tariffs.ctpMount1C, sum: costCtpMount }] : []),
    { id: 'prepress_start', section: 'Ринок (старт)', name: 'Prepress: перевірка файлу, спуск, запуск машини', detail: 'фікс. мінімум', tariffKey: null as keyof StudioTariffs | null, tariffVal: costPrepressStart, sum: costPrepressStart },
    ...(costA1Precut > 0 ? [{ id: 'a1_precut', section: 'Розпуск A1', name: 'Попередня порізка аркушів A1 на формат машини', detail: `${a1BaseSheets.toLocaleString('uk-UA')} арк A1 → ${p.techMode}`, tariffKey: null, tariffVal: p.liveCosting?.a1PrecutPer1000 || 0, sum: costA1Precut }] : []),
    ...(totalMakereadies > 0 ? [{ id: 'makeready', section: '1С цех', name: 'Приладка офсетної машини B2', detail: `${signatures} зош. + ${hasSeparateCover ? 1 : 0} обкл.`, tariffKey: (isColor ? 'makereadyB2Color' : 'makereadyB2Bw') as keyof StudioTariffs, tariffVal: makereadyRate, sum: costMakeready }] : []),
    { id: 'print_run', section: 'Цех', name: `Тиражні листопрогони (${p.techMode}, ${p.colorMode})`, detail: printRunFormula, tariffKey: printRunTariffKey, tariffVal: printRunTariffVal, sum: costPrintRun },
    ...(costFolding > 0 ? [{ id: 'fold', section: '1С #7', name: 'Фальцювання зошитів / згинів', detail: `${foldsCount.toLocaleString('uk-UA')} згинів`, tariffKey: 'folding1C' as keyof StudioTariffs, tariffVal: p.tariffs.folding1C, sum: costFolding }] : []),
    ...(costGathering > 0 ? [{ id: 'gather', section: '1С цех', name: 'Листопідбір зошитів', detail: `${gatheringCount.toLocaleString('uk-UA')} зош.`, tariffKey: 'gathering1C' as keyof StudioTariffs, tariffVal: p.tariffs.gathering1C, sum: costGathering }] : []),
    ...(costCreasing > 0 ? [{ id: 'crease', section: '1С #6', name: 'Бігування обкладинки', detail: `${creasesCount.toLocaleString('uk-UA')} бігів`, tariffKey: 'creasing1C' as keyof StudioTariffs, tariffVal: p.tariffs.creasing1C, sum: costCreasing }] : []),
    ...(costLam > 0 ? [{ id: 'lam', section: '1С #3', name: `Ламінування (${p.lamination})`, detail: `${(lamUnits * lamSides).toLocaleString('uk-UA')} арк`, tariffKey: (p.lamination.startsWith('softtouch') ? 'lamSoftTouch' : 'lamination1C') as keyof StudioTariffs, tariffVal: lamRate, sum: costLam }] : []),
    ...(costBinding > 0 ? [{ id: 'bind', section: p.binding === 'diecut' ? '1С #4' : '1С цех', name: bindingLabel, detail: `${qty.toLocaleString('uk-UA')} прим.`, tariffKey: bindingTariffKey, tariffVal: bindingTariffVal, sum: costBinding }] : []),
    ...(costHardcover > 0 ? [{ id: 'hardcover', section: '1С #8-10', name: 'Кришка + Блок + Вставка (7БЦ)', detail: `${qty.toLocaleString('uk-UA')} прим.`, tariffKey: 'hardcover1C' as keyof StudioTariffs, tariffVal: p.tariffs.hardcover1C, sum: costHardcover }] : []),
    ...(costTrimming > 0 ? [{ id: 'trim', section: '1С #11', name: 'Фінішна обрізка / пресування', detail: `${qty.toLocaleString('uk-UA')} прим.`, tariffKey: 'trimming1C' as keyof StudioTariffs, tariffVal: p.tariffs.trimming1C, sum: costTrimming }] : []),
    { id: 'pack', section: 'Склад', name: 'Пакування в крафт (пачка 25 прим.)', detail: `${packsCount} пачок (${totalWeightKg} кг)`, tariffKey: 'packPerBox1C' as keyof StudioTariffs, tariffVal: p.tariffs.packPerBox1C, sum: costPacking }
  ];

  const materialsSum = costBlockPaper + costCoverPaper + costBoard + costCtpPlate;
  const prepressSum = costCtpCopy + costCtpMount + costMakeready + costA1Precut + costPrepressStart;
  const postpressSum = costFolding + costGathering + costCreasing + costLam + costBinding + costHardcover + costTrimming + costPacking;
  const directCost = materialsSum + prepressSum + costPrintRun + postpressSum;
  const defectReservePct = p.liveCosting ? p.liveCosting.defectReservePct : 0;
  const defectReserveCost = defectReservePct > 0 ? Math.round(directCost * (defectReservePct / 100)) : 0;
  // Коли активна модель «Розрахунки», ЗВР накладається на додану вартість цеху (друк + препрес + постдрук), а не на дорогий папір
  const valueAddedBase = prepressSum + costPrintRun + postpressSum;
  const effectiveOverheadPct = p.liveCosting && p.liveCosting.overheadPct > 0 ? p.liveCosting.overheadPct : p.overheadPct;
  const overheadCost = p.liveCosting && p.liveCosting.overheadPct > 0
    ? Math.round(valueAddedBase * (effectiveOverheadPct / 100))
    : Math.round(directCost * (effectiveOverheadPct / 100));
  const factoryCost = directCost + defectReserveCost + overheadCost;
  const safeMarginPct = Math.max(100, p.marginPct);
  const marginAmount = Math.round(factoryCost * (safeMarginPct / 100));
  const priceNoVat = factoryCost + marginAmount;
  const vatRate = p.liveCosting ? p.liveCosting.vatPct / 100 : 0.2;
  const vatAmount = p.includeVat ? Math.round(priceNoVat * vatRate) : 0;
  const finalPrice = priceNoVat + vatAmount;
  const unitPrice = Number((finalPrice / qty).toFixed(2));

  return {
    imp,
    paper,
    coverPaper,
    effPages,
    signatures,
    wasteSheets,
    totalPressSheets,
    totalPlates,
    spineMm,
    totalWeightKg,
    packsCount,
    ledger,
    materialsSum,
    prepressSum,
    costPrintRun,
    postpressSum,
    directCost,
    overheadCost,
    factoryCost,
    marginAmount,
    vatAmount,
    finalPrice,
    unitPrice
  };
}

export const PrintStudioCalculator: React.FC<{ accessMode?: 'admin' | 'user' }> = ({
  accessMode = 'admin'
}) => {
  const isUserMode = accessMode === 'user';
  const { clients, addOrder } = useApp();

  const [selectedProdId, setSelectedProdId] = useState<string>('magazines');
  const [showCatalogPopover, setShowCatalogPopover] = useState<boolean>(false);
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [bottomTab, setBottomTab] = useState<'ledger' | 'blueprint' | 'tariffs'>('ledger');
  const [unlock1cEdit, setUnlock1cEdit] = useState<boolean>(false);

  // Client document upload & auto-classification state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isAnalyzingDoc, setIsAnalyzingDoc] = useState<boolean>(false);
  const [analyzedDoc, setAnalyzedDoc] = useState<AnalyzedDocumentResult | null>(null);
  const [isDragOverDoc, setIsDragOverDoc] = useState<boolean>(false);

  const activeProduct = useMemo(
    () => STUDIO_PRODUCTS.find(p => p.id === selectedProdId) || STUDIO_PRODUCTS[0],
    [selectedProdId]
  );

  // Editable 1C Tariffs (auto-migrates legacy 4.80/1.40 click rates to real Konica C7090 contract 2.10/1.00)
  const [tariffs, setTariffs] = useState<StudioTariffs>(() => {
    try {
      const saved = localStorage.getItem('edelveis_studio_tariffs_1c_v2');
      if (saved) {
        const parsed = { ...DEFAULT_TARIFFS, ...JSON.parse(saved) };
        if (parsed.sra3ClickColor === 4.8) parsed.sra3ClickColor = 2.1;
        if (parsed.sra3ClickBw === 1.4) parsed.sra3ClickBw = 1.0;
        return parsed;
      }
      return DEFAULT_TARIFFS;
    } catch {
      return DEFAULT_TARIFFS;
    }
  });

  useEffect(() => {
    localStorage.setItem('edelveis_studio_tariffs_1c_v2', JSON.stringify(tariffs));
  }, [tariffs]);

  // Job Parameters
  const [manualMachineId, setManualMachineId] = useState<PressMachineId | 'auto'>('auto');
  const [widthMm, setWidthMm] = useState<number>(activeProduct.w);
  const [heightMm, setHeightMm] = useState<number>(activeProduct.h);
  const [bleedMm, setBleedMm] = useState<number>(2);
  const [quantity, setQuantity] = useState<number>(activeProduct.defaultQty);
  const [pages, setPages] = useState<number>(activeProduct.defaultPages);
  const [paperId, setPaperId] = useState<string>(activeProduct.defaultPaper);
  const [coverPaperId, setCoverPaperId] = useState<string>(activeProduct.defaultCoverPaper);
  const [colorMode, setColorMode] = useState<ColorMode>(activeProduct.defaultColor);
  const [binding, setBinding] = useState<BindingType>(activeProduct.defaultBinding);
  const [lamination, setLamination] = useState<LamType>(activeProduct.defaultLam);

  const [calcTopMode, setCalcTopMode] = useState<'products' | 'ledger_1c' | 'costing' | 'digital_price'>(() => parseCrmUrl().calcMode);

  useEffect(() => {
    const onPop = () => {
      const parsed = parseCrmUrl();
      if (parsed.tab === 'calculator') {
        setCalcTopMode(parsed.calcMode);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleSwitchCalcMode = (mode: 'products' | 'ledger_1c' | 'costing') => {
    setCalcTopMode(mode);
    if (mode === 'costing') {
      syncCrmUrl('/calculator/costing/machines', 'Розрахунки собівартості та тарифів — Альфа і Омега ERP');
    } else if (mode === 'ledger_1c') {
      syncCrmUrl('/calculator', 'Кошторис і собівартість (1С) — Альфа і Омега ERP');
    } else {
      syncCrmUrl('/calculator', 'Калькулятор виробів — Альфа і Омега ERP');
    }
  };
  const [makereadySheets, setMakereadySheets] = useState<number>(70);
  const [overheadPct, setOverheadPct] = useState<number>(5);
  const [marginPct, setMarginPct] = useState<number>(100);
  const [includeVat, setIncludeVat] = useState<boolean>(false);
  const [copiedSpec, setCopiedSpec] = useState<boolean>(false);
  const [turnaroundId, setTurnaroundId] = useState<'economy' | 'standard' | 'express' | 'urgent'>('standard');
  const [kpCompany, setKpCompany] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('studio_kp_company');
      return saved === 'ТОВ «Альфа і Омега»' ? saved : 'ТОВ «Едельвейс і К»';
    } catch {
      return 'ТОВ «Едельвейс і К»';
    }
  });

  // Daily NBU Currency Indexing (EUR / USD)
  const [nbuRates, setNbuRates] = useState<NbuRatesSnapshot>(() => loadCachedNbuRates());
  const [nbuPeg, setNbuPeg] = useState<NbuPegConfig>(() => loadNbuPegConfig());
  const [nbuLoading, setNbuLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    fetchDailyNbuRates(false).then(snap => {
      if (active) setNbuRates(snap);
    });
    return () => {
      active = false;
    };
  }, []);

  const updateNbuPeg = (patch: Partial<NbuPegConfig>) => {
    setNbuPeg(prev => {
      const next = { ...prev, ...patch };
      saveNbuPegConfig(next);
      return next;
    });
  };

  const handleRefreshNbu = async () => {
    setNbuLoading(true);
    try {
      const snap = await fetchDailyNbuRates(true);
      setNbuRates(snap);
    } finally {
      setNbuLoading(false);
    }
  };

  const nbuFx = useMemo(() => computeNbuFxIndex(nbuRates, nbuPeg), [nbuRates, nbuPeg]);

  const handleSelectProduct = (prod: StudioProductDef) => {
    setSelectedProdId(prod.id);
    setManualMachineId('auto');
    setWidthMm(prod.w);
    setHeightMm(prod.h);
    setQuantity(prod.defaultQty);
    setPages(prod.defaultPages);
    setPaperId(prod.defaultPaper);
    setCoverPaperId(prod.defaultCoverPaper);
    setColorMode(prod.defaultColor);
    setBinding(prod.defaultBinding);
    setLamination(prod.defaultLam);
    setMakereadySheets(prod.tech === 'B2' ? 70 : prod.tech === 'SRA3' ? 5 : 2);
    setShowCatalogPopover(false);
  };

  const handleAnalyzeUploadedFile = async (file: File | undefined) => {
    if (!file) return;
    setIsAnalyzingDoc(true);
    try {
      const res = await analyzeClientDocument(file);
      setAnalyzedDoc(res);
      const matchedProd = STUDIO_PRODUCTS.find(p => p.id === res.detectedProductId) || STUDIO_PRODUCTS[0];
      setSelectedProdId(matchedProd.id);
      setManualMachineId('auto');
      setWidthMm(res.widthMm);
      setHeightMm(res.heightMm);
      if (matchedProd.isMultipage) {
        const roundedPages = Math.max(4, Math.ceil(res.pages / 4) * 4);
        setPages(roundedPages);
      } else {
        setPages(res.pages);
      }
      setColorMode(res.detectedColorMode);
      setBinding(res.recommendedBinding);
      setPaperId(res.recommendedPaperId);
      setCoverPaperId(res.recommendedCoverPaperId);
      setCalcTopMode('products');
    } catch (err) {
      console.error('Document analysis error:', err);
      alert('Не вдалося прочитати файл. Перевірте формат (PDF, DOCX, PNG, JPG).');
    } finally {
      setIsAnalyzingDoc(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const [useLiveCosting, setUseLiveCosting] = useState<boolean>(false);
  const [liveCosting, setLiveCosting] = useState<LiveCostingModel | null>(() => loadLiveCostingModel());

  useEffect(() => {
    const refresh = () => setLiveCosting(loadLiveCostingModel());
    window.addEventListener(COSTING_UPDATED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(COSTING_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const activeLiveCosting = useLiveCosting ? liveCosting : null;
  const effectiveTariffs: StudioTariffs = useMemo(
    () => (activeLiveCosting ? { ...tariffs, ...activeLiveCosting.tariffOverrides } : tariffs),
    [tariffs, activeLiveCosting]
  );

  // Automatic Production Machine Routing (Planeta A1, Dominant B2, Performa 5-col, C7090, PRO 958, C368)
  const routing = useMemo(
    () =>
      selectOptimalMachine({
        productTech: activeProduct.tech,
        widthMm,
        heightMm,
        bleedMm,
        quantity,
        pages,
        isMultipage: activeProduct.isMultipage,
        colorMode,
        manualMachineId
      }),
    [activeProduct, widthMm, heightMm, bleedMm, quantity, pages, colorMode, manualMachineId]
  );

  const techMode: TechMode = routing.machine.sheetMode;

  // Primary calculation
  const calc = useMemo(
    () =>
      runEngineeringCalculation({
        product: activeProduct,
        techMode,
        machineId: routing.machine.id,
        widthMm,
        heightMm,
        bleedMm,
        quantity,
        pages,
        paperId,
        coverPaperId,
        colorMode,
        binding,
        lamination,
        makereadySheets,
        overheadPct,
        marginPct,
        includeVat,
        tariffs: effectiveTariffs,
        liveCosting: activeLiveCosting,
        fxMultiplier: nbuFx.multiplier
      }),
    [activeProduct, techMode, routing.machine.id, widthMm, heightMm, bleedMm, quantity, pages, paperId, coverPaperId, colorMode, binding, lamination, makereadySheets, overheadPct, marginPct, includeVat, effectiveTariffs, activeLiveCosting, nbuFx.multiplier]
  );

  // Live Comparison across ALL eligible real machines for this order
  const machineComparisons = useMemo(() => {
    if (activeProduct.tech === 'WF' || activeProduct.tech === 'FLEXO') return [];
    const base = {
      product: activeProduct,
      widthMm,
      heightMm,
      bleedMm,
      quantity,
      pages,
      paperId,
      coverPaperId,
      colorMode,
      binding,
      lamination,
      makereadySheets,
      overheadPct,
      marginPct,
      includeVat,
      tariffs: effectiveTariffs,
      liveCosting: activeLiveCosting,
      fxMultiplier: nbuFx.multiplier
    };
    return routing.eligibleIds.map(id => {
      const profile = PRESS_MACHINES[id];
      const data = runEngineeringCalculation({
        ...base,
        techMode: profile.sheetMode,
        machineId: id
      });
      return { profile, data };
    });
  }, [activeProduct, routing.eligibleIds, widthMm, heightMm, bleedMm, quantity, pages, paperId, coverPaperId, colorMode, binding, lamination, makereadySheets, overheadPct, marginPct, includeVat, effectiveTariffs, activeLiveCosting, nbuFx.multiplier]);

  // 5-Tier Quantity Pricing Grid (each tier auto-selects its own optimal machine!)
  const tierMatrix = useMemo(() => {
    const tiers = techMode === 'WF' ? [5, 10, 25, 50, 100] : [100, 250, 500, 1000, 2500, 5000];
    return tiers.map(q => {
      const tierRoute = selectOptimalMachine({
        productTech: activeProduct.tech,
        widthMm,
        heightMm,
        bleedMm,
        quantity: q,
        pages,
        isMultipage: activeProduct.isMultipage,
        colorMode,
        manualMachineId
      });
      const res = runEngineeringCalculation({
        product: activeProduct,
        techMode: tierRoute.machine.sheetMode,
        machineId: tierRoute.machine.id,
        widthMm,
        heightMm,
        bleedMm,
        quantity: q,
        pages,
        paperId,
        coverPaperId,
        colorMode,
        binding,
        lamination,
        makereadySheets,
        overheadPct,
        marginPct,
        includeVat,
        tariffs: effectiveTariffs,
        liveCosting: activeLiveCosting,
        fxMultiplier: nbuFx.multiplier
      });
      return {
        qty: q,
        unitPrice: res.unitPrice,
        finalPrice: res.finalPrice,
        factoryCost: res.factoryCost,
        machineShort: tierRoute.machine.shortName
      };
    });
  }, [activeProduct, techMode, manualMachineId, widthMm, heightMm, bleedMm, pages, paperId, coverPaperId, colorMode, binding, lamination, makereadySheets, overheadPct, marginPct, includeVat, effectiveTariffs, activeLiveCosting, nbuFx.multiplier]);

  // Grouped catalog for popover
  const groupedCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const groups: Record<string, StudioProductDef[]> = {};
    for (const p of STUDIO_PRODUCTS) {
      if (q && !p.name.toLowerCase().includes(q) && !p.group.toLowerCase().includes(q)) continue;
      if (!groups[p.group]) groups[p.group] = [];
      groups[p.group].push(p);
    }
    return groups;
  }, [catalogSearch]);

  const handleCreateOrder = () => {
    addOrder({
      name: `${activeProduct.name} (${widthMm}×${heightMm} мм, ${quantity} шт)`,
      clientId: clients && clients.length > 0 ? clients[0].id : '1',
      category: activeProduct.group,
      quantity,
      packingCount: calc.packsCount,
      paperType: paperId.startsWith('coat') ? 'coated' : 'offset',
      colors: colorMode,
      isSamNaSebe: false,
      designCost: 0,
      margin: marginPct,
      machine: routing.machine.fullName,
      format: `${widthMm}×${heightMm} мм`,
      physicalSheets: calc.totalPressSheets,
      itemsPerSheet: calc.imp.perSheet,
      subtotal: calc.factoryCost,
      marginAmount: calc.marginAmount,
      finalPrice: calc.finalPrice,
      unitPrice: calc.unitPrice,
      paymentStatus: 'unpaid',
      prepayment: 0,
      notes: `Машина: ${routing.machine.fullName} (${techMode}). Папір: ${calc.paper.name}. Колір: ${colorMode}. Сторінок: ${calc.effPages}. Вага: ${calc.totalWeightKg} кг.`
    });
    alert(`Замовлення створено в CRM!\nВиріб: ${activeProduct.name}\nМашина: ${routing.machine.shortName}\nТираж: ${quantity.toLocaleString('uk-UA')} шт\nСума: ${calc.finalPrice.toLocaleString('uk-UA')} ₴`);
  };

  const turnaroundTiers = [
    { id: 'economy' as const, label: 'Економ', days: '5–6 роб. днів', badge: '−5%', multiplier: 0.95 },
    { id: 'standard' as const, label: 'Стандарт', days: '3–4 роб. дні', badge: 'Базовий', multiplier: 1.0 },
    { id: 'express' as const, label: 'Експрес', days: '1–2 роб. дні', badge: '+15%', multiplier: 1.15 },
    { id: 'urgent' as const, label: 'Терміново', days: 'Сьогодні / Завтра', badge: '+30%', multiplier: 1.3 },
  ];
  const activeTurnaround = turnaroundTiers.find(t => t.id === turnaroundId) || turnaroundTiers[1];
  const turnaroundFinalPrice = Math.round(calc.finalPrice * activeTurnaround.multiplier);
  const turnaroundUnitPrice = Number((turnaroundFinalPrice / Math.max(1, quantity)).toFixed(2));

  const handleCopySpec = () => {
    const tiersText = tierMatrix
      .map(t => `• ${t.qty.toLocaleString('uk-UA')} шт (${t.machineShort}) — ${t.unitPrice.toFixed(2)} ₴/шт (${t.finalPrice.toLocaleString('uk-UA')} ₴)`)
      .join('\n');
    const text = `КОМЕРЦІЙНА ПРОПОЗИЦІЯ — ${kpCompany.toUpperCase()}\nВиріб: ${activeProduct.name}\nФормат: ${widthMm}×${heightMm} мм | Машина: ${routing.machine.shortName} (${techMode}) | Друк: ${colorMode}\nПапір: ${calc.paper.name}${activeProduct.isMultipage ? ` | Обсяг: ${calc.effPages} стор. (корінець ~${calc.spineMm} мм)` : ''}\nТермін відправки: ${activeTurnaround.label} (${activeTurnaround.days})\n\nТИРАЖНА СІТКА (${includeVat ? 'з ПДВ 20%' : 'без ПДВ'}):\n${tiersText}\n\nВідправник: ${kpCompany}`;
    navigator.clipboard?.writeText(text);
    setCopiedSpec(true);
    setTimeout(() => setCopiedSpec(false), 2200);
  };

  const handleExportPdf = () => {
    const el = document.getElementById('studio-ledger-pdf');
    if (!el) return;
    html2pdf()
      .set({
        margin: [10, 10, 10, 10],
        filename: `TechCard_${activeProduct.id}_${quantity}pcs.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      })
      .from(el)
      .save();
  };

  // SVG Blueprint geometry
  const svgW = 580;
  const svgH = 290;
  const pad = 28;
  const scale = Math.min((svgW - pad * 2) / calc.imp.sheet.w, (svgH - pad * 2) / calc.imp.sheet.h);
  const drawSheetW = calc.imp.sheet.w * scale;
  const drawSheetH = calc.imp.sheet.h * scale;
  const ox = (svgW - drawSheetW) / 2;
  const oy = (svgH - drawSheetH) / 2;

  return (
    <div style={{ width: '100%', padding: '18px 24px 44px 24px', boxSizing: 'border-box', backgroundColor: 'var(--bg-system)', color: 'var(--text-dark)' }}>
      {/* TOP MODE SWITCHER (Admin sees all 3 tabs; User sees only clean calculator) */}
      {!isUserMode && (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '16px', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
        <div style={{ display: 'inline-flex', gap: '4px', padding: '3px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', borderRadius: '8px' }}>
          <button
            type="button"
            onClick={() => handleSwitchCalcMode('products')}
            style={{
              height: '30px',
              padding: '0 14px',
              borderRadius: '6px',
              border: calcTopMode === 'products' ? '1px solid var(--border-strong)' : '1px solid transparent',
              backgroundColor: calcTopMode === 'products' ? 'var(--bg-card)' : 'transparent',
              color: calcTopMode === 'products' ? 'var(--text-dark)' : 'var(--text-medium)',
              fontSize: '12.5px',
              fontWeight: calcTopMode === 'products' ? 600 : 500,
              cursor: 'pointer'
            }}
          >
            Калькулятор виробів
          </button>
          <button
            type="button"
            onClick={() => handleSwitchCalcMode('ledger_1c')}
            style={{
              height: '30px',
              padding: '0 14px',
              borderRadius: '6px',
              border: calcTopMode === 'ledger_1c' ? '1px solid var(--border-strong)' : '1px solid transparent',
              backgroundColor: calcTopMode === 'ledger_1c' ? 'var(--bg-card)' : 'transparent',
              color: calcTopMode === 'ledger_1c' ? 'var(--text-dark)' : 'var(--text-medium)',
              fontSize: '12.5px',
              fontWeight: calcTopMode === 'ledger_1c' ? 600 : 500,
              cursor: 'pointer'
            }}
          >
            Кошторис
          </button>
          <button
            type="button"
            onClick={() => handleSwitchCalcMode('costing')}
            style={{
              height: '30px',
              padding: '0 14px',
              borderRadius: '6px',
              border: calcTopMode === 'costing' ? '1px solid var(--border-strong)' : '1px solid transparent',
              backgroundColor: calcTopMode === 'costing' ? 'var(--bg-card)' : 'transparent',
              color: calcTopMode === 'costing' ? 'var(--text-dark)' : 'var(--text-medium)',
              fontSize: '12.5px',
              fontWeight: calcTopMode === 'costing' ? 600 : 500,
              cursor: 'pointer'
            }}
          >
            Розрахунки
          </button>
          <button
            type="button"
            onClick={() => setCalcTopMode('digital_price')}
            style={{
              height: '30px',
              padding: '0 14px',
              borderRadius: '6px',
              border: calcTopMode === 'digital_price' ? '1px solid var(--border-strong)' : '1px solid transparent',
              backgroundColor: calcTopMode === 'digital_price' ? 'var(--bg-card)' : 'transparent',
              color: calcTopMode === 'digital_price' ? 'var(--text-dark)' : 'var(--text-medium)',
              fontSize: '12.5px',
              fontWeight: calcTopMode === 'digital_price' ? 600 : 500,
              cursor: 'pointer'
            }}
          >
            Прайс на цифру
          </button>
        </div>
      </div>
      )}

      {calcTopMode === 'digital_price' ? (
        <DigitalPriceTab />
      ) : !isUserMode && calcTopMode === 'costing' ? (
        <CostingWorkspace />
      ) : !isUserMode && calcTopMode === 'ledger_1c' ? (
        /* ================================================================= */
        /* DEDICATED INTERNAL TAB: 1C COST LEDGER, MARGIN (100%+), NBU FX    */
        /* ================================================================= */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {liveCosting && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                padding: '8px 14px',
                borderRadius: '6px',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card-subtle)',
                fontSize: '12px'
              }}
            >
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 500, color: 'var(--text-dark)' }}>
                <input
                  type="checkbox"
                  checked={useLiveCosting}
                  onChange={e => setUseLiveCosting(e.target.checked)}
                />
                <span>Перезаписувати тарифи 1С даними з вкладки «Розрахунки» (вимкнено = чисті дані 1С)</span>
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-medium)' }}>
                <span>Модель: <strong style={{ color: 'var(--text-dark)' }}>{useLiveCosting ? 'Розрахунки цеху' : 'Тарифи 1С'}</strong></span>
              </div>
            </div>
          )}

          {/* TOP SUMMARY ROW: 4-BLOCK COST WATERFALL + MARGIN (100%+) + NBU FX */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
              <div style={{ fontSize: '10.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px', color: 'var(--text-medium)', marginBottom: '2px' }}>
                Собівартість (1С) · {quantity.toLocaleString('uk-UA')} шт · {routing.machine.shortName}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-medium)' }}>I. Матеріали (папір, картон, CTP):</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{calc.materialsSum.toLocaleString('uk-UA')} ₴</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-medium)' }}>II. Препрес та приладка:</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{calc.prepressSum.toLocaleString('uk-UA')} ₴</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-medium)' }}>III. Друк тиражу ({routing.machine.shortName}):</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{calc.costPrintRun.toLocaleString('uk-UA')} ₴</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-medium)' }}>IV. Післядрук та пакування:</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{calc.postpressSum.toLocaleString('uk-UA')} ₴</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '6px', borderTop: '1px dashed var(--border-light)' }}>
                <span style={{ color: 'var(--text-dark)', fontWeight: 600 }}>Виробнича собівартість (з ЗВР {overheadPct}%):</span>
                <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '13.5px' }}>{calc.factoryCost.toLocaleString('uk-UA')} ₴</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-medium)' }}>Маржа (+{Math.max(100, marginPct)}%):</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>+{calc.marginAmount.toLocaleString('uk-UA')} ₴</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '6px', borderTop: '1px solid var(--border-heavy)' }}>
                <span style={{ fontWeight: 700 }}>Кінцева ціна клієнта ({calc.unitPrice.toFixed(2)} ₴/шт):</span>
                <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '14px' }}>{calc.finalPrice.toLocaleString('uk-UA')} ₴</strong>
              </div>
            </div>

            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '10.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px', color: 'var(--text-medium)' }}>Націнка друкарні (мін. 100%)</span>
                <div style={{ display: 'flex', gap: '3px' }}>
                  {[100, 120, 150, 180, 200].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMarginPct(Math.max(100, m))}
                      style={{
                        padding: '2px 6px',
                        fontSize: '10px',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: marginPct === m ? 700 : 500,
                        borderRadius: '2px',
                        border: marginPct === m ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: marginPct === m ? 'var(--bg-active)' : 'var(--bg-control)',
                        color: marginPct === m ? 'var(--text-on-active)' : 'var(--text-medium)',
                        cursor: 'pointer'
                      }}
                    >
                      {m}%
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="range"
                  min={100}
                  max={300}
                  value={Math.max(100, marginPct)}
                  onChange={e => setMarginPct(Math.max(100, Number(e.target.value) || 100))}
                  style={{ flex: 1 }}
                />
                <input
                  type="number"
                  min={100}
                  max={500}
                  value={Math.max(100, marginPct)}
                  onChange={e => setMarginPct(Math.max(100, Number(e.target.value) || 100))}
                  style={{ width: '60px', height: '26px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '11.5px' }}
                />
                <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-medium)' }}>%</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' }}>
                <div>
                  <label style={{ fontSize: '10.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Приладка (арк.)</label>
                  <input type="number" min={0} value={makereadySheets} onChange={e => setMakereadySheets(Math.max(0, Number(e.target.value) || 0))} style={{ fontFamily: 'var(--font-mono)' }} />
                </div>
                <div>
                  <label style={{ fontSize: '10.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>ЗВР цеху (%)</label>
                  <input type="number" min={0} max={50} value={overheadPct} onChange={e => setOverheadPct(Math.max(0, Number(e.target.value) || 0))} style={{ fontFamily: 'var(--font-mono)' }} />
                </div>
              </div>
            </div>

            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: 'var(--text-dark)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={nbuPeg.enabled}
                    onChange={e => updateNbuPeg({ enabled: e.target.checked })}
                  />
                  <span>Щоденна прив&apos;язка до НБУ ({nbuRates.exchangeDate || 'сьогодні'})</span>
                </label>
                <button
                  type="button"
                  onClick={handleRefreshNbu}
                  disabled={nbuLoading}
                  style={{
                    padding: '2px 8px',
                    fontSize: '10.5px',
                    fontFamily: 'var(--font-mono)',
                    borderRadius: '2px',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-panel)',
                    color: 'var(--text-dark)',
                    cursor: 'pointer'
                  }}
                >
                  {nbuLoading ? '...' : 'Оновити НБУ'}
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', fontFamily: 'var(--font-mono)' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {(['EUR', 'USD'] as const).map(cur => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => updateNbuPeg({ currency: cur })}
                      style={{
                        padding: '3px 8px',
                        fontSize: '11px',
                        fontWeight: nbuPeg.currency === cur ? 700 : 500,
                        borderRadius: '2px',
                        border: nbuPeg.currency === cur ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: nbuPeg.currency === cur ? 'var(--bg-active)' : 'var(--bg-panel)',
                        color: nbuPeg.currency === cur ? 'var(--text-on-active)' : 'var(--text-medium)',
                        cursor: 'pointer'
                      }}
                    >
                      {cur}: {(cur === 'EUR' ? nbuRates.eur : nbuRates.usd).toFixed(2)} ₴
                    </button>
                  ))}
                </div>
                <strong style={{ fontSize: '11.5px', color: 'var(--text-dark)' }}>
                  {nbuPeg.enabled ? `×${nbuFx.multiplier.toFixed(3)} (${nbuFx.deltaPct >= 0 ? '+' : ''}${nbuFx.deltaPct}%)` : 'вимк.'}
                </strong>
              </div>
              {nbuPeg.enabled && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', fontSize: '11px', color: 'var(--text-medium)' }}>
                  <span>Базовий курс прайсу ({nbuPeg.currency}):</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <input
                      type="number"
                      step="0.1"
                      min={1}
                      value={nbuPeg.currency === 'EUR' ? nbuPeg.baseEur : nbuPeg.baseUsd}
                      onChange={e => {
                        const val = Math.max(1, Number(e.target.value) || 1);
                        updateNbuPeg(nbuPeg.currency === 'EUR' ? { baseEur: val } : { baseUsd: val });
                      }}
                      style={{ width: '70px', height: '24px', fontSize: '11px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}
                    />
                    <span>₴</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* FULL 1C TECHNOLOGICAL COST LEDGER | SVG BLUEPRINT | 1C TARIFFS */}
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', backgroundColor: 'var(--bg-panel)', borderBottom: '1px solid var(--border-light)', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '4px' }}>
                {[
                  { id: 'ledger', label: 'Технологічний кошторис замовлення (1С)', icon: FileSpreadsheet },
                  { id: 'blueprint', label: 'Схема спуску на аркуш (SVG)', icon: Grid },
                  { id: 'tariffs', label: 'Довідник усіх тарифів 1С', icon: SlidersHorizontal }
                ].map(t => {
                  const Icon = t.icon;
                  const act = bottomTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBottomTab(t.id as any)}
                      style={{
                        height: '26px',
                        padding: '0 10px',
                        borderRadius: '2px',
                        border: act ? '1px solid var(--border-heavy)' : '1px solid transparent',
                        backgroundColor: act ? 'var(--bg-active)' : 'transparent',
                        color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                        fontSize: '11.5px',
                        fontWeight: act ? 700 : 500,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer'
                      }}
                    >
                      <Icon size={13} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {bottomTab === 'tariffs' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setUnlock1cEdit(v => !v)}
                    className="studio-tool-btn"
                    style={{
                      border: '1px solid var(--border-light)',
                      backgroundColor: unlock1cEdit ? 'var(--bg-active)' : 'var(--bg-card)',
                      color: unlock1cEdit ? 'var(--text-on-active)' : 'var(--text-dark)'
                    }}
                  >
                    <span>{unlock1cEdit ? 'Заблокувати 1С' : 'Змінити фікс. 1С'}</span>
                  </button>
                  {unlock1cEdit && (
                    <button type="button" onClick={() => setTariffs(DEFAULT_TARIFFS)} className="studio-tool-btn">
                      <RotateCcw size={12} />
                      <span>Скинути на базу 1С</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {bottomTab === 'ledger' && (
              <div id="studio-ledger-pdf" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-panel)', borderBottom: '1px solid var(--border-light)', textAlign: 'left', color: 'var(--text-light)', fontSize: '10.5px', textTransform: 'uppercase' }}>
                      <th style={{ padding: '8px 12px', width: '34px' }}>№</th>
                      <th style={{ padding: '8px 10px' }}>Технологічна операція / Матеріал</th>
                      <th style={{ padding: '8px 10px', width: '90px' }}>Джерело</th>
                      <th style={{ padding: '8px 10px' }}>Кількість / Норма</th>
                      <th style={{ padding: '8px 10px', width: '110px', textAlign: 'right' }}>Тариф (₴)</th>
                      <th style={{ padding: '8px 12px', width: '110px', textAlign: 'right' }}>Сума (₴)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.ledger.map((row, idx) => (
                      <tr key={row.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '7px 12px', fontFamily: 'var(--font-mono)', color: 'var(--text-light)' }}>{idx + 1}</td>
                        <td style={{ padding: '7px 10px', fontWeight: 600 }}>{row.name}</td>
                        <td style={{ padding: '7px 10px', fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-medium)' }}>{row.section}</td>
                        <td style={{ padding: '7px 10px', color: 'var(--text-medium)', fontSize: '11.5px' }}>{row.detail}</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right' }}>
                          {row.tariffKey && (row.tariffKey === 'ctpPlateB2' || row.tariffKey === 'boardKg1C') ? (
                            <input
                              type="number"
                              step="1"
                              value={tariffs[row.tariffKey]}
                              onChange={e =>
                                setTariffs(prev => ({
                                  ...prev,
                                  [row.tariffKey!]: Math.max(0, Number(e.target.value) || 0)
                                }))
                              }
                              title="Змінна закупівельна ціна матеріалу"
                              style={{ width: '82px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '11.5px', height: '24px' }}
                            />
                          ) : (
                            <span
                              style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-medium)', fontWeight: 500 }}
                              title="Фіксований тариф 1С (лише для перегляду)"
                            >
                              {row.tariffVal}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '7px 12px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                          {row.sum.toLocaleString('uk-UA')} ₴
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {bottomTab === 'blueprint' && (
              <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <svg width="100%" viewBox={`0 0 ${svgW} ${svgH}`} style={{ maxWidth: '640px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-light)', borderRadius: '2px' }}>
                  <rect x={ox} y={oy} width={drawSheetW} height={drawSheetH} fill="var(--bg-card)" stroke="var(--border-heavy)" strokeWidth="1.5" />
                  <rect x={ox} y={oy + drawSheetH - calc.imp.sheet.gripper * scale} width={drawSheetW} height={calc.imp.sheet.gripper * scale} fill="var(--bg-hover)" />
                  {Array.from({ length: calc.imp.rows }).map((_, r) =>
                    Array.from({ length: calc.imp.cols }).map((__, c) => {
                      const ix = ox + (calc.imp.sheet.margin + c * calc.imp.drawW) * scale;
                      const iy = oy + (calc.imp.sheet.margin + r * calc.imp.drawH) * scale;
                      const iw = Math.max(2, calc.imp.drawW * scale - 1.5);
                      const ih = Math.max(2, calc.imp.drawH * scale - 1.5);
                      return (
                        <g key={`${r}-${c}`}>
                          <rect x={ix} y={iy} width={iw} height={ih} fill="var(--bg-panel)" stroke="var(--text-dark)" strokeWidth="0.8" />
                          {iw > 24 && ih > 16 && (
                            <text x={ix + iw / 2} y={iy + ih / 2 + 3} textAnchor="middle" fill="var(--text-medium)" fontSize="9" fontFamily="Fira Code, monospace">
                              {r * calc.imp.cols + c + 1}
                            </text>
                          )}
                        </g>
                      );
                    })
                  )}
                  <text x={ox + drawSheetW / 2} y={oy - 10} textAnchor="middle" fill="var(--text-dark)" fontSize="10" fontFamily="Fira Code, monospace">
                    {calc.imp.sheet.w} × {calc.imp.sheet.h} мм ({calc.imp.sheet.name}) • На аркуші: {calc.imp.perSheet} шт • ККД: {calc.imp.efficiencyPct}%
                  </text>
                </svg>
              </div>
            )}

            {bottomTab === 'tariffs' && (
              <div style={{ padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))', gap: '8px' }}>
                {(Object.keys(TARIFF_LABELS) as (keyof StudioTariffs)[]).map(key => (
                  <div
                    key={key}
                    style={{
                      padding: '8px 10px',
                      backgroundColor: 'var(--bg-panel)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '2px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <span style={{ fontSize: '9.5px', fontFamily: 'var(--font-mono)', fontWeight: 700, padding: '1px 4px', borderRadius: '2px', backgroundColor: 'var(--bg-control)', border: '1px solid var(--border-light)', color: 'var(--text-medium)' }}>
                          {TARIFF_LABELS[key].code}
                        </span>
                        <span style={{ fontSize: '11.5px', fontWeight: 600 }}>{TARIFF_LABELS[key].label}</span>
                      </div>
                      <div style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-light)', marginTop: '2px' }}>{TARIFF_LABELS[key].unit}</div>
                    </div>
                    {key === 'ctpPlateB2' || key === 'boardKg1C' || unlock1cEdit ? (
                      <input
                        type="number"
                        step={key === 'ctpPlateB2' || key === 'boardKg1C' ? '1' : '0.01'}
                        value={tariffs[key]}
                        onChange={e => setTariffs(prev => ({ ...prev, [key]: Math.max(0, Number(e.target.value) || 0) }))}
                        style={{ width: '80px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}
                      />
                    ) : (
                      <span
                        style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '12px', color: 'var(--text-dark)', padding: '0 6px' }}
                        title="Фіксований тариф 1С"
                      >
                        {tariffs[key]} ₴
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
      <>

      {/* TOP PRODUCT SELECTOR STRIP */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '8px 12px',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          borderRadius: '12px',
          boxShadow: 'var(--shadow-sm)',
          marginBottom: '16px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowCatalogPopover(!showCatalogPopover)}
            className="studio-tool-btn primary"
            style={{ height: '30px', padding: '0 12px', fontSize: '12px', borderRadius: '8px' }}
          >
            <span>Усі вироби</span>
            <ChevronDown size={13} style={{ transform: showCatalogPopover ? 'rotate(180deg)' : 'none', transition: '0.15s' }} />
          </button>

          <span style={{ width: '1px', height: '18px', backgroundColor: 'var(--border-light)', margin: '0 4px' }} />

          {QUICK_PRODUCT_IDS.map(pid => {
            const prod = STUDIO_PRODUCTS.find(p => p.id === pid)!;
            const act = activeProduct.id === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => handleSelectProduct(prod)}
                style={{
                  height: '30px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: act ? '1px solid var(--border-heavy)' : '1px solid transparent',
                  backgroundColor: act ? 'var(--bg-active)' : 'transparent',
                  color: act ? 'var(--text-on-active)' : 'var(--text-medium)',
                  fontSize: '12.5px',
                  fontWeight: act ? 600 : 500,
                  cursor: 'pointer',
                  transition: 'all 0.14s ease'
                }}
              >
                {prod.shortLabel || prod.name}
              </button>
            );
          })}
        </div>

        {/* Smart Client Document Upload Trigger (PDF / DOCX / PNG / JPG) */}
        <div
          onDragOver={e => {
            e.preventDefault();
            setIsDragOverDoc(true);
          }}
          onDragLeave={() => setIsDragOverDoc(false)}
          onDrop={e => {
            e.preventDefault();
            setIsDragOverDoc(false);
            handleAnalyzeUploadedFile(e.dataTransfer.files?.[0]);
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.webp"
            style={{ display: 'none' }}
            onChange={e => handleAnalyzeUploadedFile(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={isAnalyzingDoc}
            onClick={() => fileInputRef.current?.click()}
            title="Завантажте PDF, DOCX або зображення з Telegram / провідника — система сама визначить тип виробу, формат і кількість сторінок"
            style={{
              height: '32px',
              padding: '0 12px',
              borderRadius: '8px',
              border: isDragOverDoc ? '1.5px dashed var(--primary)' : '1px solid #bfdbfe',
              backgroundColor: isDragOverDoc ? '#dbeafe' : '#eff6ff',
              color: '#1d4ed8',
              fontSize: '12px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              transition: 'all 0.14s ease'
            }}
          >
            {isAnalyzingDoc ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            <span>{isAnalyzingDoc ? 'Аналіз документа…' : 'Завантажити файл клієнта'}</span>
          </button>
        </div>

        {/* FULL 35-PRODUCT CATALOG POPOVER */}
        {showCatalogPopover && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              left: 0,
              right: 0,
              zIndex: 80,
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-heavy)',
              borderRadius: '3px',
              padding: '14px 16px',
              boxShadow: '0 16px 40px rgba(0,0,0,0.18)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '12px', paddingBottom: '10px', borderBottom: '1px solid var(--border-light)' }}>
              <div style={{ position: 'relative', flex: '1 1 320px', maxWidth: '420px' }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-light)' }} />
                <input
                  type="text"
                  autoFocus
                  value={catalogSearch}
                  onChange={e => setCatalogSearch(e.target.value)}
                  placeholder="Швидкий пошук серед 35 затверджених виробів..."
                  style={{ width: '100%', paddingLeft: '30px', height: '30px' }}
                />
              </div>
              <button type="button" onClick={() => setShowCatalogPopover(false)} className="studio-tool-btn">
                <X size={13} />
                <span>Закрити</span>
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px', maxHeight: '60vh', overflowY: 'auto' }}>
              {Object.entries(groupedCatalog).map(([grp, list]) => (
                <div key={grp}>
                  <div style={{ fontSize: '10.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-light)', paddingBottom: '5px', marginBottom: '5px', borderBottom: '1px solid var(--border-subtle)' }}>
                    {grp} ({list.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {list.map(p => {
                      const act = p.id === activeProduct.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectProduct(p)}
                          style={{
                            padding: '5px 8px',
                            borderRadius: '2px',
                            border: 'none',
                            backgroundColor: act ? 'var(--bg-active)' : 'transparent',
                            color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                            fontSize: '12px',
                            fontWeight: act ? 700 : 500,
                            textAlign: 'left',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer'
                          }}
                        >
                          <span>{p.name}</span>
                          {(p.tech === 'WF' || p.tech === 'FLEXO') && (
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9.5px', opacity: 0.65 }}>
                              {p.tech === 'WF' ? 'Широкоформат' : 'Рулонка'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* CLEAN 2-COLUMN WORKSPACE (OR FULL ROLL-PRINT CAD FOR ROLL LABELS) */}
      {/* ================================================================= */}
      {activeProduct.id === 'roll_label' ? (
        <RollLabels embedded />
      ) : (
      <>
      {/* AUTO-DETECTED CLIENT DOCUMENT CLARIFICATION CARD */}
      {analyzedDoc && (
        <div
          style={{
            marginBottom: '16px',
            padding: '14px 16px',
            borderRadius: '12px',
            border: '1px solid #bfdbfe',
            background: 'linear-gradient(135deg, #f8fbff 0%, #eff6ff 100%)',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <FileCheck2 size={17} style={{ color: '#2563eb', flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                  Розпізнано: {analyzedDoc.detectedProductLabel} · {analyzedDoc.widthMm}×{analyzedDoc.heightMm} мм
                  {analyzedDoc.pages > 1 ? ` · ${analyzedDoc.pages} стор.` : ''} · {analyzedDoc.isColor ? 'Кольоровий' : 'Ч/Б'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#475569' }}>
                  Файл: <strong>{analyzedDoc.fileName}</strong> ({analyzedDoc.fileSizeKb} КБ) — {analyzedDoc.confidenceNote}. Уточніть тип та щільність паперу нижче:
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAnalyzedDoc(null)}
              title="Приховати картку аналізу"
              style={{
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475569',
                borderRadius: '6px',
                padding: '4px 8px',
                fontSize: '11px',
                fontWeight: 500,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer'
              }}
            >
              <X size={12} />
              <span>Прибрати</span>
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '10px', alignItems: 'start' }}>
            {/* Quick Q1: Confirm or change product type */}
            <div>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#475569', marginBottom: '5px' }}>
                1. Що це за виріб?
              </div>
              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                {[analyzedDoc.detectedProductId, ...analyzedDoc.alternativeProductIds]
                  .map(id => STUDIO_PRODUCTS.find(p => p.id === id))
                  .filter((p): p is StudioProductDef => Boolean(p))
                  .map(p => {
                    const act = activeProduct.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedProdId(p.id);
                          setManualMachineId('auto');
                        }}
                        style={{
                          padding: '4px 9px',
                          borderRadius: '7px',
                          fontSize: '11.5px',
                          fontWeight: act ? 600 : 500,
                          border: act ? '1px solid #2563eb' : '1px solid #cbd5e1',
                          backgroundColor: act ? '#2563eb' : '#ffffff',
                          color: act ? '#ffffff' : '#334155',
                          cursor: 'pointer'
                        }}
                      >
                        {p.shortLabel || p.name}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Quick Q2: Paper thickness / density */}
            <div>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#475569', marginBottom: '5px' }}>
                2. Якої товщини / щільності папір?
              </div>
              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                {[
                  { id: 'off_80', label: 'Офсет 80г' },
                  { id: 'coat_130', label: 'Крейда 130г' },
                  { id: 'coat_170', label: 'Крейда 170г' },
                  { id: 'coat_250', label: 'Крейда 250г' },
                  { id: 'coat_300', label: 'Крейда 300г' },
                  { id: 'card_300', label: 'Картон 300г' }
                ].map(pp => {
                  const act = paperId === pp.id;
                  return (
                    <button
                      key={pp.id}
                      type="button"
                      onClick={() => setPaperId(pp.id)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '7px',
                        fontSize: '11.5px',
                        fontWeight: act ? 600 : 500,
                        border: act ? '1px solid #2563eb' : '1px solid #cbd5e1',
                        backgroundColor: act ? '#2563eb' : '#ffffff',
                        color: act ? '#ffffff' : '#334155',
                        cursor: 'pointer'
                      }}
                    >
                      {pp.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* TURNAROUND / SHIPPING SPEED PRICING (Printstore Group style) */}
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '14px',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-sm)',
              marginTop: '14px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dark)' }}>
                Терміни відправки
              </span>
              <span style={{ fontSize: '11.5px', color: 'var(--text-light)' }}>
                Тираж {quantity.toLocaleString('uk-UA')} шт · {activeTurnaround.days}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
              {turnaroundTiers.map(tier => {
                const act = tier.id === turnaroundId;
                const tPrice = Math.round(calc.finalPrice * tier.multiplier);
                const tUnit = Number((tPrice / Math.max(1, quantity)).toFixed(2));
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setTurnaroundId(tier.id)}
                    style={{
                      padding: '10px 8px',
                      borderRadius: '10px',
                      border: act ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                      backgroundColor: act ? 'var(--bg-active)' : 'var(--bg-panel)',
                      color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.14s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700 }}>{tier.label}</span>
                      <span style={{ fontSize: '10px', opacity: 0.78, fontFamily: 'var(--font-mono)' }}>{tier.badge}</span>
                    </div>
                    <div style={{ fontSize: '11px', opacity: 0.72 }}>{tier.days}</div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
                      {tPrice.toLocaleString('uk-UA')} ₴
                    </div>
                    <div style={{ fontSize: '10.5px', opacity: 0.72, fontFamily: 'var(--font-mono)' }}>
                      {tUnit.toFixed(2)} ₴/шт
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: '16px', alignItems: 'start' }}>
        {/* LEFT COLUMN: BREATHABLE PARAMETER CARDS + B2/SRA3 + MATRIX + LEDGER */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          {/* STEP 1 & 2: PARAMETERS GRID */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' }}>
            {/* CARD 1: FORMAT & QUANTITY */}
            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '12px', boxShadow: 'var(--shadow-sm)', padding: '16px 18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dark)' }}>
                  Формат і тираж
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-medium)' }}>
                  {widthMm} × {heightMm} мм
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px', marginBottom: '10px' }}>
                {[
                  { label: 'A4', sub: '210×297', w: 210, h: 297 },
                  { label: 'A5', sub: '148×210', w: 148, h: 210 },
                  { label: 'A6', sub: '105×148', w: 105, h: 148 },
                  { label: 'Євро', sub: '99×210', w: 99, h: 210 }
                ].map(f => {
                  const act = widthMm === f.w && heightMm === f.h;
                  return (
                    <button
                      key={f.label}
                      type="button"
                      onClick={() => { setWidthMm(f.w); setHeightMm(f.h); }}
                      style={{
                        padding: '7px 4px',
                        borderRadius: '8px',
                        border: act ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: act ? 'var(--bg-active)' : 'var(--bg-panel)',
                        color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all 0.14s ease'
                      }}
                    >
                      <div style={{ fontSize: '12px', fontWeight: 700 }}>{f.label}</div>
                      <div style={{ fontSize: '9.5px', fontFamily: 'var(--font-mono)', opacity: 0.75 }}>{f.sub}</div>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 72px', gap: '8px', marginBottom: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Ширина (мм)</label>
                  <input type="number" min={20} value={widthMm} onChange={e => setWidthMm(Math.max(20, Number(e.target.value) || 20))} style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Висота (мм)</label>
                  <input type="number" min={20} value={heightMm} onChange={e => setHeightMm(Math.max(20, Number(e.target.value) || 20))} style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Виліт</label>
                  <input type="number" min={0} max={10} value={bleedMm} onChange={e => setBleedMm(Math.max(0, Number(e.target.value) || 0))} style={{ fontFamily: 'var(--font-mono)' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: activeProduct.isMultipage ? '1fr 1fr' : '1fr', gap: '8px', marginBottom: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Тираж (примірників)</label>
                  <input type="number" min={1} value={quantity} onChange={e => setQuantity(Math.max(1, Number(e.target.value) || 1))} style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px' }} />
                </div>
                {activeProduct.isMultipage && (
                  <div>
                    <label style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Сторінок у блоці (кратно 4)</label>
                    <input type="number" step={4} min={4} value={pages} onChange={e => setPages(Math.max(4, Number(e.target.value) || 4))} style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px' }} />
                  </div>
                )}
              </div>

              {activeProduct.isMultipage && (
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {[16, 24, 32, 48, 64, 96, 128, 160].map(pg => (
                    <button
                      key={pg}
                      type="button"
                      onClick={() => setPages(pg)}
                      style={{
                        padding: '3px 7px',
                        fontSize: '10.5px',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: pages === pg ? 700 : 500,
                        borderRadius: '2px',
                        border: pages === pg ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: pages === pg ? 'var(--bg-active)' : 'var(--bg-control)',
                        color: pages === pg ? 'var(--text-on-active)' : 'var(--text-medium)',
                        cursor: 'pointer'
                      }}
                    >
                      {pg} с.
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* CARD 2: MATERIALS, COLOR & POSTPRESS */}
            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '12px', boxShadow: 'var(--shadow-sm)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dark)' }}>
                  Матеріали та оздоблення
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', color: 'var(--text-medium)' }}>{colorMode}</span>
              </div>

              <div>
                <label style={{ fontSize: '11.5px', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Основний папір</label>
                <select value={paperId} onChange={e => setPaperId(e.target.value)}>
                  {PAPER_CATALOG.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {activeProduct.isMultipage && (
                <div>
                  <label style={{ fontSize: '11.5px', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Папір обкладинки</label>
                  <select value={coverPaperId} onChange={e => setCoverPaperId(e.target.value)}>
                    <option value="none">Своя обкладинка (папір блоку)</option>
                    {PAPER_CATALOG.filter(p => p.gsm >= 150).map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label style={{ fontSize: '11.5px', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Кольоровість друку</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
                  {(['4+4', '4+0', '5+0', '1+1', '1+0'] as ColorMode[]).map(cm => (
                    <button
                      key={cm}
                      type="button"
                      onClick={() => {
                        setColorMode(cm);
                        setManualMachineId('auto');
                      }}
                      title={cm === '5+0' ? '5 фарб (CMYK + Pantone / лак) — Performa від 100 шт' : undefined}
                      style={{
                        height: '30px',
                        fontSize: '12px',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: colorMode === cm ? 700 : 500,
                        borderRadius: '8px',
                        border: colorMode === cm ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: colorMode === cm ? 'var(--bg-active)' : 'var(--bg-panel)',
                        color: colorMode === cm ? 'var(--text-on-active)' : 'var(--text-dark)',
                        cursor: 'pointer',
                        transition: 'all 0.14s ease'
                      }}
                    >
                      {cm}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '2px' }}>
              <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 500, whiteSpace: 'nowrap' }}>Фірма для КП:</span>
              <select
                value={kpCompany}
                onChange={(e) => {
                  const val = e.target.value;
                  setKpCompany(val);
                  try { localStorage.setItem('studio_kp_company', val); } catch {}
                }}
                style={{
                  flex: 1,
                  height: '30px',
                  borderRadius: '7px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-dark)',
                  fontSize: '12px',
                  fontWeight: 500,
                  padding: '0 8px',
                  cursor: 'pointer'
                }}
              >
                <option value="ТОВ «Едельвейс і К»">ТОВ «Едельвейс і К»</option>
                <option value="ТОВ «Альфа і Омега»">ТОВ «Альфа і Омега»</option>
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Скріплення / Постпрес</label>
                  <select value={binding} onChange={e => setBinding(e.target.value as BindingType)}>
                    <option value="none">Без скріплення</option>
                    <option value="fold1">Фальц (1 згин)</option>
                    <option value="fold2">Фальц (2 згини)</option>
                    <option value="staple">Скоба (ВШРА)</option>
                    <option value="kbs">Термоклей КБС</option>
                    <option value="thread_7bc">Тверда палітурка 7БЦ</option>
                    <option value="spring">Металева пружина</option>
                    <option value="diecut">Висічка (штанцформа)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Ламінація</label>
                  <select value={lamination} onChange={e => setLamination(e.target.value as LamType)}>
                    <option value="none">Без ламінації</option>
                    <option value="matte_1">Матова 1+0</option>
                    <option value="gloss_1">Глянцева 1+0</option>
                    <option value="matte_2">Матова 1+1</option>
                    <option value="gloss_2">Глянцева 1+1</option>
                    <option value="softtouch_2">SoftTouch 1+1</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* REAL EQUIPMENT ROUTING & COMPARISON */}
          {machineComparisons.length > 0 && (
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                borderRadius: '12px',
                boxShadow: 'var(--shadow-sm)',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dark)' }}>
                  Обладнання друку
                </span>
                {routing.isManualOverride && (
                  <button
                    type="button"
                    onClick={() => setManualMachineId('auto')}
                    style={{
                      fontSize: '11px',
                      fontWeight: 500,
                      padding: '3px 9px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-panel)',
                      color: 'var(--text-dark)',
                      cursor: 'pointer'
                    }}
                  >
                    Автопідбір
                  </button>
                )}
              </div>

              {routing.warning && (
                <div style={{ fontSize: '11.5px', color: '#b45309', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '6px 10px' }}>
                  {routing.warning}
                </div>
              )}

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.min(3, machineComparisons.length)}, minmax(0, 1fr))`,
                  gap: '8px'
                }}
              >
                {machineComparisons.map(({ profile, data }) => {
                  const isSelected = routing.machine.id === profile.id;
                  const isRecommended = routing.recommendedId === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => setManualMachineId(profile.id === routing.recommendedId ? 'auto' : profile.id)}
                      title={profile.ruleSummary}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                        backgroundColor: isSelected ? 'var(--bg-active)' : 'var(--bg-card)',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        transition: 'all 0.14s ease'
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
                            {profile.shortName}
                          </span>
                          {isRecommended && (
                            <span style={{ fontSize: '9.5px', fontWeight: 600, padding: '1px 6px', borderRadius: '999px', backgroundColor: 'var(--bg-active)', color: 'var(--text-on-active)' }}>
                              Авто
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-light)', marginTop: '2px' }}>{profile.badgeText}</div>
                      </div>
                      <div style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                        <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-dark)' }}>{data.unitPrice.toFixed(2)} ₴</div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-light)' }}>{data.finalPrice.toLocaleString('uk-UA')} ₴</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TIER QUANTITY PRICING MATRIX */}
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '12px', boxShadow: 'var(--shadow-sm)', padding: '14px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dark)' }}>
                Тиражна сітка
              </span>
              <span style={{ fontSize: '11.5px', color: 'var(--text-light)' }}>
                {routing.machine.shortName} {includeVat ? '· з ПДВ' : '· без ПДВ'}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tierMatrix.length}, 1fr)`, gap: '8px' }}>
              {tierMatrix.map(t => {
                const act = t.qty === quantity;
                return (
                  <button
                    key={t.qty}
                    type="button"
                    onClick={() => setQuantity(t.qty)}
                    style={{
                      padding: '10px 6px',
                      borderRadius: '10px',
                      border: act ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                      backgroundColor: act ? 'var(--bg-active)' : 'var(--bg-panel)',
                      color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                      cursor: 'pointer',
                      textAlign: 'center',
                      fontFamily: 'var(--font-mono)',
                      transition: 'all 0.14s ease'
                    }}
                  >
                    <div style={{ fontSize: '11px', opacity: 0.72 }}>{t.qty.toLocaleString('uk-UA')} шт</div>
                    <div style={{ fontSize: '14px', fontWeight: 700, margin: '3px 0' }}>{t.unitPrice.toFixed(2)} ₴</div>
                    <div style={{ fontSize: '10.5px', opacity: 0.72 }}>{t.finalPrice.toLocaleString('uk-UA')} ₴</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TURNAROUND / SHIPPING SPEED PRICING (Printstore Group style) */}
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '14px',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-sm)',
              marginTop: '14px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dark)' }}>
                Терміни відправки
              </span>
              <span style={{ fontSize: '11.5px', color: 'var(--text-light)' }}>
                Тираж {quantity.toLocaleString('uk-UA')} шт · {activeTurnaround.days}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
              {turnaroundTiers.map(tier => {
                const act = tier.id === turnaroundId;
                const tPrice = Math.round(calc.finalPrice * tier.multiplier);
                const tUnit = Number((tPrice / Math.max(1, quantity)).toFixed(2));
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setTurnaroundId(tier.id)}
                    style={{
                      padding: '10px 8px',
                      borderRadius: '10px',
                      border: act ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                      backgroundColor: act ? 'var(--bg-active)' : 'var(--bg-panel)',
                      color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.14s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700 }}>{tier.label}</span>
                      <span style={{ fontSize: '10px', opacity: 0.78, fontFamily: 'var(--font-mono)' }}>{tier.badge}</span>
                    </div>
                    <div style={{ fontSize: '11px', opacity: 0.72 }}>{tier.days}</div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
                      {tPrice.toLocaleString('uk-UA')} ₴
                    </div>
                    <div style={{ fontSize: '10.5px', opacity: 0.72, fontFamily: 'var(--font-mono)' }}>
                      {tUnit.toFixed(2)} ₴/шт
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT STICKY SUMMARY PANEL */}
        <aside
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-light)',
            borderRadius: '14px',
            boxShadow: 'var(--shadow-md)',
            padding: '18px',
            position: 'sticky',
            top: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}
        >
          {/* Live 3D Visual Product Mockup */}
          <ProductVisualMockup
            productId={activeProduct.id}
            productName={activeProduct.name}
            widthMm={widthMm}
            heightMm={heightMm}
            isMultipage={activeProduct.isMultipage}
            pages={calc.effPages}
            spineMm={calc.spineMm}
            binding={binding}
            lamination={lamination}
            colorMode={colorMode}
            paperName={calc.paper.name}
            coverPreviewUrl={analyzedDoc?.previewDataUrl || null}
          />

          {/* Clean Executive Price Hero */}
          <div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-dark)', lineHeight: 1.3 }}>
              {activeProduct.name}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-light)', marginTop: '2px' }}>
              {widthMm}×{heightMm} мм · {colorMode} · {quantity.toLocaleString('uk-UA')} шт
            </div>

            <div
              style={{
                marginTop: '12px',
                padding: '16px',
                background: 'linear-gradient(135deg, #f8fbff 0%, #edf4ff 100%)',
                border: '1px solid #bfdbfe',
                color: '#0f172a',
                borderRadius: '12px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '12px', color: '#475569', fontWeight: 500 }}>Ціна за 1 од.</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '26px', fontWeight: 700, color: '#1d4ed8', letterSpacing: '-0.02em' }}>
                  {turnaroundUnitPrice.toFixed(2)} ₴
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #dbeafe' }}>
                <span style={{ fontSize: '12px', color: '#475569' }}>Разом{includeVat ? ' (з ПДВ)' : ''}:</span>
                <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                  {turnaroundFinalPrice.toLocaleString('uk-UA')} ₴
                </strong>
              </div>
            </div>
          </div>

          {/* Compact Technical Specs */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {[
              { k: 'Спуск', v: `${calc.imp.perSheet} шт/арк` },
              { k: 'Аркуші', v: `${calc.totalPressSheets.toLocaleString('uk-UA')} арк.` },
              { k: 'Вага', v: `${calc.totalWeightKg} кг` },
              { k: 'Пакування', v: `${calc.packsCount} пач.` },
              ...(activeProduct.isMultipage
                ? [
                    { k: 'Обсяг', v: `${calc.effPages} стор.` },
                    { k: 'Корінець', v: `~${calc.spineMm} мм` }
                  ]
                : [])
            ].map(m => (
              <div key={m.k} style={{ padding: '8px 10px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
                <div style={{ fontSize: '10.5px', color: 'var(--text-light)' }}>{m.k}</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '12px', color: 'var(--text-dark)', marginTop: '2px' }}>{m.v}</div>
              </div>
            ))}
          </div>

          {/* Client-Safe VAT Toggle Only (cost, margin & NBU are in «Кошторис і собівартість (1С)») */}
          <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border-light)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: 'var(--text-medium)', cursor: 'pointer' }}>
              <input type="checkbox" checked={includeVat} onChange={e => setIncludeVat(e.target.checked)} />
              <span>Додати ПДВ 20% ({calc.vatAmount.toLocaleString('uk-UA')} ₴)</span>
            </label>
          </div>

          {/* Primary Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '6px' }}>
            <button
              type="button"
              onClick={handleCreateOrder}
              style={{
                width: '100%',
                height: '38px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: 'var(--primary)',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(37, 99, 235, 0.22)'
              }}
            >
              <Check size={14} />
              <span>Створити замовлення в CRM</span>
            </button>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '2px' }}>
              <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 500, whiteSpace: 'nowrap' }}>Фірма для КП:</span>
              <select
                value={kpCompany}
                onChange={(e) => {
                  const val = e.target.value;
                  setKpCompany(val);
                  try { localStorage.setItem('studio_kp_company', val); } catch {}
                }}
                style={{
                  flex: 1,
                  height: '30px',
                  borderRadius: '7px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-dark)',
                  fontSize: '12px',
                  fontWeight: 500,
                  padding: '0 8px',
                  cursor: 'pointer'
                }}
              >
                <option value="ТОВ «Едельвейс і К»">ТОВ «Едельвейс і К»</option>
                <option value="ТОВ «Альфа і Омега»">ТОВ «Альфа і Омега»</option>
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                onClick={handleCopySpec}
                style={{
                  height: '34px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-dark)',
                  fontSize: '12px',
                  fontWeight: 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer'
                }}
              >
                {copiedSpec ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedSpec ? 'Скопійовано' : 'Копіювати КП'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                style={{
                  height: '34px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-dark)',
                  fontSize: '12px',
                  fontWeight: 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer'
                }}
              >
                <Download size={13} />
                <span>Техкарта PDF</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
      </>
      )}
      </>
      )}
    </div>
  );
};

import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import html2pdf from 'html2pdf.js';
import {
  Search,
  RotateCcw,
  Download,
  Check,
  Copy,
  SlidersHorizontal,
  Layers,
  Grid,
  FileSpreadsheet
} from 'lucide-react';

type TechMode = 'B2' | 'SRA3' | 'WF' | 'FLEXO';
type BindingType = 'none' | 'fold1' | 'fold2' | 'staple' | 'kbs' | 'thread_7bc' | 'spring' | 'diecut';
type LamType = 'none' | 'matte_1' | 'gloss_1' | 'matte_2' | 'gloss_2' | 'softtouch_2';
type ColorMode = '4+4' | '4+0' | '1+1' | '1+0';

interface StudioProductDef {
  id: string;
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
  { id: 'magazines', name: 'Журнали (Офсетні та глянцеві)', group: 'Багатошпальтні', tech: 'B2', w: 210, h: 297, isMultipage: true, defaultPages: 32, defaultQty: 1000, defaultPaper: 'off_80', defaultCoverPaper: 'coat_250', defaultColor: '4+4', defaultBinding: 'staple', defaultLam: 'matte_1' },
  { id: 'catalogs', name: 'Брошури та каталоги', group: 'Багатошпальтні', tech: 'B2', w: 210, h: 297, isMultipage: true, defaultPages: 48, defaultQty: 1000, defaultPaper: 'coat_130', defaultCoverPaper: 'coat_250', defaultColor: '4+4', defaultBinding: 'kbs', defaultLam: 'matte_1' },
  { id: 'books', name: 'Книжкова продукція (7БЦ / м’яка)', group: 'Багатошпальтні', tech: 'B2', w: 148, h: 210, isMultipage: true, defaultPages: 160, defaultQty: 500, defaultPaper: 'off_80', defaultCoverPaper: 'coat_150', defaultColor: '1+1', defaultBinding: 'thread_7bc', defaultLam: 'matte_1' },

  // 2. Листовий та рекламний друк
  { id: 'flyers', name: 'Листівки та флаєри', group: 'Листовий та рекламний', tech: 'B2', w: 99, h: 210, isMultipage: false, defaultPages: 2, defaultQty: 1000, defaultPaper: 'coat_130', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'none', defaultLam: 'none' },
  { id: 'bizcards', name: 'Візитівки (90×50 / 85×55)', group: 'Листовий та рекламний', tech: 'SRA3', w: 90, h: 50, isMultipage: false, defaultPages: 2, defaultQty: 500, defaultPaper: 'coat_350', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'none', defaultLam: 'matte_2' },
  { id: 'booklets', name: 'Буклети та ліфлети (1–3 фальці)', group: 'Листовий та рекламний', tech: 'B2', w: 210, h: 297, isMultipage: false, defaultPages: 2, defaultQty: 1000, defaultPaper: 'coat_150', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'fold2', defaultLam: 'none' },
  { id: 'hangers', name: 'Хенгери для дверей', group: 'Листовий та рекламний', tech: 'B2', w: 99, h: 210, isMultipage: false, defaultPages: 2, defaultQty: 1000, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'diecut', defaultLam: 'none' },
  { id: 'wobblers', name: 'Воблери та шельфтокери (POS)', group: 'Листовий та рекламний', tech: 'SRA3', w: 120, h: 120, isMultipage: false, defaultPages: 1, defaultQty: 500, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'diecut', defaultLam: 'gloss_1' },
  { id: 'invitations', name: 'Листівки вітальні та запрошення', group: 'Листовий та рекламний', tech: 'SRA3', w: 148, h: 210, isMultipage: false, defaultPages: 2, defaultQty: 200, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+4', defaultBinding: 'fold1', defaultLam: 'matte_1' },
  { id: 'menu', name: 'Меню для ресторанів (HoReCa)', group: 'Листовий та рекламний', tech: 'SRA3', w: 210, h: 297, isMultipage: true, defaultPages: 12, defaultQty: 100, defaultPaper: 'coat_250', defaultCoverPaper: 'coat_350', defaultColor: '4+4', defaultBinding: 'spring', defaultLam: 'gloss_2' },

  // 3. Ділова поліграфія
  { id: 'ledgers', name: 'Книги та журнали обліку', group: 'Ділова поліграфія', tech: 'B2', w: 210, h: 297, isMultipage: true, defaultPages: 96, defaultQty: 300, defaultPaper: 'off_80', defaultCoverPaper: 'card_250', defaultColor: '1+1', defaultBinding: 'thread_7bc', defaultLam: 'none' },
  { id: 'school_journals', name: 'Шкільні журнали та реєстри', group: 'Ділова поліграфія', tech: 'B2', w: 210, h: 297, isMultipage: true, defaultPages: 96, defaultQty: 1000, defaultPaper: 'off_80', defaultCoverPaper: 'card_250', defaultColor: '1+1', defaultBinding: 'thread_7bc', defaultLam: 'none' },
  { id: 'certificates', name: 'Сертифікати та дипломи', group: 'Ділова поліграфія', tech: 'SRA3', w: 210, h: 297, isMultipage: false, defaultPages: 1, defaultQty: 100, defaultPaper: 'coat_300', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'matte_1' },
  { id: 'thesis_bind', name: 'Тверда палітурка дипломних робіт', group: 'Ділова поліграфія', tech: 'SRA3', w: 210, h: 297, isMultipage: true, defaultPages: 80, defaultQty: 20, defaultPaper: 'off_80', defaultCoverPaper: 'card_250', defaultColor: '1+0', defaultBinding: 'thread_7bc', defaultLam: 'none' },
  { id: 'blanks', name: 'Фірмові бланки та листи', group: 'Ділова поліграфія', tech: 'B2', w: 210, h: 297, isMultipage: false, defaultPages: 1, defaultQty: 2000, defaultPaper: 'off_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'none' },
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
  { id: 'roll_label', name: 'Рулонна етикетка (на втулці)', group: 'Етикетка та упаковка', tech: 'FLEXO', w: 80, h: 50, isMultipage: false, defaultPages: 1, defaultQty: 5000, defaultPaper: 'raflatac_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'diecut', defaultLam: 'none' },
  { id: 'sheet_label', name: 'Аркушева етикетка (Raflatac SRA3)', group: 'Етикетка та упаковка', tech: 'SRA3', w: 90, h: 50, isMultipage: false, defaultPages: 1, defaultQty: 1000, defaultPaper: 'raflatac_80', defaultCoverPaper: 'none', defaultColor: '4+0', defaultBinding: 'none', defaultLam: 'none' },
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

interface PaperSpec {
  id: string;
  name: string;
  gsm: number;
  caliperMm: number;
  priceKg: number;     // for sheet papers (UAH/kg)
  priceSqm?: number;   // for wide-format / adhesive (UAH/m2)
}

const PAPER_CATALOG: PaperSpec[] = [
  { id: 'off_70', name: 'Офсетний 70 г/м²', gsm: 70, caliperMm: 0.088, priceKg: 54 },
  { id: 'off_80', name: 'Офсетний 80 г/м² (Стандарт)', gsm: 80, caliperMm: 0.100, priceKg: 56 },
  { id: 'off_100', name: 'Офсетний 100 г/м²', gsm: 100, caliperMm: 0.125, priceKg: 58 },
  { id: 'ncr_55', name: 'Самокопіювальний 55 г/м² (3 шари)', gsm: 165, caliperMm: 0.180, priceKg: 118 },
  { id: 'coat_115', name: 'Крейда 115 г/м²', gsm: 115, caliperMm: 0.095, priceKg: 62 },
  { id: 'coat_130', name: 'Крейда 130 г/м²', gsm: 130, caliperMm: 0.108, priceKg: 62 },
  { id: 'coat_150', name: 'Крейда 150 г/м²', gsm: 150, caliperMm: 0.125, priceKg: 62 },
  { id: 'coat_170', name: 'Крейда 170 г/м²', gsm: 170, caliperMm: 0.145, priceKg: 62 },
  { id: 'coat_200', name: 'Крейда 200 г/м²', gsm: 200, caliperMm: 0.170, priceKg: 64 },
  { id: 'coat_250', name: 'Крейда 250 г/м²', gsm: 250, caliperMm: 0.220, priceKg: 64 },
  { id: 'coat_300', name: 'Крейда 300 г/м²', gsm: 300, caliperMm: 0.270, priceKg: 66 },
  { id: 'coat_350', name: 'Крейда 350 г/м²', gsm: 350, caliperMm: 0.320, priceKg: 68 },
  { id: 'card_250', name: 'Картон целюлозний 250 г/м²', gsm: 250, caliperMm: 0.330, priceKg: 86 },
  { id: 'card_300', name: 'Картон пакувальний 300 г/м²', gsm: 300, caliperMm: 0.410, priceKg: 88 },
  { id: 'raflatac_80', name: 'Самоклейка Raflatac (напівглянець)', gsm: 180, caliperMm: 0.160, priceKg: 145, priceSqm: 38 },
  { id: 'citylight_150', name: 'Папір Citylight 150 г/м²', gsm: 150, caliperMm: 0.140, priceKg: 90, priceSqm: 145 },
  { id: 'banner_440', name: 'Банер Frontlit 440 г/м² (литий)', gsm: 440, caliperMm: 0.380, priceKg: 120, priceSqm: 260 }
];

interface StudioTariffs {
  ctpPlateB2: number;        // грн / пластину CTP B2
  makereadyB2: number;       // грн / приладку форми B2
  runB2Per1000: number;      // грн / 1000 фарбопрогонів B2
  sra3ClickColor: number;    // грн / клік SRA3 4+0
  sra3ClickBw: number;       // грн / клік SRA3 1+0
  wfPrintSqm: number;        // грн / м2 широкоформатний друк
  lamMatteSheet: number;     // грн / арк B2 ламінація мат/глян
  lamSoftTouchSheet: number; // грн / арк B2 SoftTouch
  foldPer1000: number;       // грн / 1000 фальців
  staplePerCopy: number;     // грн / прим скоба
  kbsPerCopy: number;        // грн / прим термоклей КБС
  hardcover7bcCopy: number;  // грн / прим тверда палітурка 7БЦ
  springPerCopy: number;     // грн / прим пружина
  diecutSetup: number;       // грн / приладка висічки + штамп
  diecutPer1000: number;     // грн / 1000 ударів висічки
  cuttingPer1000: number;    // грн / 1000 арк порізка Polar
  packPerBox: number;        // грн / пачку пакування
}

const DEFAULT_TARIFFS: StudioTariffs = {
  ctpPlateB2: 195,
  makereadyB2: 380,
  runB2Per1000: 420,
  sra3ClickColor: 4.8,
  sra3ClickBw: 1.4,
  wfPrintSqm: 210,
  lamMatteSheet: 3.4,
  lamSoftTouchSheet: 6.8,
  foldPer1000: 180,
  staplePerCopy: 1.65,
  kbsPerCopy: 5.4,
  hardcover7bcCopy: 38.0,
  springPerCopy: 6.5,
  diecutSetup: 1400,
  diecutPer1000: 480,
  cuttingPer1000: 140,
  packPerBox: 18
};

const TARIFF_LABELS: Record<keyof StudioTariffs, { label: string; unit: string }> = {
  ctpPlateB2: { label: 'Пластина CTP B2 (з виводом)', unit: '₴ / шт' },
  makereadyB2: { label: 'Приладка офсету Heidelberg B2', unit: '₴ / спуск' },
  runB2Per1000: { label: 'Тиражний прогін B2 (Heidelberg)', unit: '₴ / 1000 арк' },
  sra3ClickColor: { label: 'Цифровий клік SRA3 (4+0 CMYK)', unit: '₴ / сторона' },
  sra3ClickBw: { label: 'Цифровий клік SRA3 (1+0 Ч/Б)', unit: '₴ / сторона' },
  wfPrintSqm: { label: 'Широкоформатний друк', unit: '₴ / м²' },
  lamMatteSheet: { label: 'Ламінація матова / глянцева B2', unit: '₴ / арк' },
  lamSoftTouchSheet: { label: 'Ламінація SoftTouch B2', unit: '₴ / арк' },
  foldPer1000: { label: 'Фальцювання / біговка', unit: '₴ / 1000 зг' },
  staplePerCopy: { label: 'Скріплення на скобу (ВШРА)', unit: '₴ / прим' },
  kbsPerCopy: { label: 'Термоклейове скріплення (КБС)', unit: '₴ / прим' },
  hardcover7bcCopy: { label: 'Тверда палітурка 7БЦ (кришка+вставка)', unit: '₴ / прим' },
  springPerCopy: { label: 'Скріплення на металеву пружину', unit: '₴ / прим' },
  diecutSetup: { label: 'Приладка висічки (штанцформа)', unit: '₴ / замовлення' },
  diecutPer1000: { label: 'Тиражна висічка', unit: '₴ / 1000 арк' },
  cuttingPer1000: { label: 'Порізка на гільйотині Polar 115', unit: '₴ / 1000 арк' },
  packPerBox: { label: 'Пакування (крафт / короб)', unit: '₴ / пачку' }
};

export const PrintStudioCalculator: React.FC = () => {
  const { clients, addOrder } = useApp();

  // Outliner & Active Product
  const [outlinerQuery, setOutlinerQuery] = useState('');
  const [selectedProdId, setSelectedProdId] = useState<string>('magazines');
  const activeProduct = useMemo(
    () => STUDIO_PRODUCTS.find(p => p.id === selectedProdId) || STUDIO_PRODUCTS[0],
    [selectedProdId]
  );

  // Center Viewport Sub-tab
  const [viewportTab, setViewportTab] = useState<'blueprint' | 'ledger' | 'tariffs'>('blueprint');

  // Editable Tariffs (Persisted locally since no 1C export)
  const [tariffs, setTariffs] = useState<StudioTariffs>(() => {
    try {
      const saved = localStorage.getItem('edelveis_studio_tariffs_v1');
      return saved ? { ...DEFAULT_TARIFFS, ...JSON.parse(saved) } : DEFAULT_TARIFFS;
    } catch {
      return DEFAULT_TARIFFS;
    }
  });

  useEffect(() => {
    localStorage.setItem('edelveis_studio_tariffs_v1', JSON.stringify(tariffs));
  }, [tariffs]);

  // Inspector Parameters
  const [techMode, setTechMode] = useState<TechMode>(activeProduct.tech);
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

  // Waste & Financial Parameters
  const [makereadySheets, setMakereadySheets] = useState<number>(70);
  const [overheadPct, setOverheadPct] = useState<number>(5);
  const [marginPct, setMarginPct] = useState<number>(40);
  const [includeVat, setIncludeVat] = useState<boolean>(false);
  const [copiedSpec, setCopiedSpec] = useState<boolean>(false);

  const handleSelectProduct = (prod: StudioProductDef) => {
    setSelectedProdId(prod.id);
    setTechMode(prod.tech);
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
  };

  // Group products for Outliner Tree
  const groupedProducts = useMemo(() => {
    const q = outlinerQuery.trim().toLowerCase();
    const groups: Record<string, StudioProductDef[]> = {};
    for (const p of STUDIO_PRODUCTS) {
      if (q && !p.name.toLowerCase().includes(q) && !p.group.toLowerCase().includes(q) && !p.tech.toLowerCase().includes(q)) {
        continue;
      }
      if (!groups[p.group]) groups[p.group] = [];
      groups[p.group].push(p);
    }
    return groups;
  }, [outlinerQuery]);

  // Press Sheet Dimensions
  const sheetSpec = useMemo(() => {
    if (techMode === 'SRA3') return { name: 'SRA3 (320×450 мм)', w: 320, h: 450, gripper: 5, margin: 5 };
    if (techMode === 'WF') return { name: 'Рулон WF (1600 мм)', w: Math.max(widthMm + 20, 1600), h: Math.max(heightMm + 20, 1000), gripper: 10, margin: 10 };
    if (techMode === 'FLEXO') return { name: 'Рулон Flexo (330 мм)', w: 330, h: 300, gripper: 0, margin: 4 };
    return { name: 'B2 Офсет (520×740 мм)', w: 520, h: 740, gripper: 12, margin: 6 };
  }, [techMode, widthMm, heightMm]);

  // Engineering Imposition Calculation (0° vs 90° optimal nesting)
  const imposition = useMemo(() => {
    const itemW = widthMm + bleedMm * 2;
    const itemH = heightMm + bleedMm * 2;
    const usableW = Math.max(10, sheetSpec.w - sheetSpec.margin * 2);
    const usableH = Math.max(10, sheetSpec.h - sheetSpec.gripper - sheetSpec.margin);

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
    const sheetArea = sheetSpec.w * sheetSpec.h;
    const efficiencyPct = Math.min(99, Number(((usedArea / Math.max(1, sheetArea)) * 100).toFixed(1)));

    return { cols, rows, perSheet, drawW, drawH, rotated, efficiencyPct };
  }, [widthMm, heightMm, bleedMm, sheetSpec]);

  // Full Engineering Cost Engine
  const calc = useMemo(() => {
    const paper = PAPER_CATALOG.find(p => p.id === paperId) || PAPER_CATALOG[1];
    const coverPaper = PAPER_CATALOG.find(p => p.id === coverPaperId);
    const isMulti = activeProduct.isMultipage;
    const isDuplex = colorMode === '4+4' || colorMode === '1+1';
    const isColor = colorMode === '4+4' || colorMode === '4+0';

    const qty = Math.max(1, quantity);
    const effPages = isMulti ? Math.max(4, Math.round(pages / 4) * 4) : (isDuplex ? 2 : 1);

    // Signatures & Sheets
    const pagesPerSheet = imposition.perSheet * 2; // front + back
    const signatures = isMulti ? Math.max(1, Math.ceil(effPages / Math.max(2, pagesPerSheet))) : 1;

    const netBlockSheets = isMulti
      ? Math.ceil((qty * effPages) / Math.max(2, pagesPerSheet))
      : Math.ceil(qty / imposition.perSheet);

    const wasteSheets = techMode === 'B2' ? signatures * makereadySheets : Math.max(2, makereadySheets);
    const grossBlockSheets = netBlockSheets + wasteSheets;

    // Cover sheets (if multipage + separate cover)
    const hasSeparateCover = isMulti && coverPaperId !== 'none' && !!coverPaper;
    const coverPerSheet = Math.max(1, Math.floor(imposition.perSheet / 2));
    const netCoverSheets = hasSeparateCover ? Math.ceil(qty / coverPerSheet) : 0;
    const grossCoverSheets = hasSeparateCover ? netCoverSheets + (techMode === 'B2' ? makereadySheets : 3) : 0;

    // Spine thickness (mm)
    const spineMm = isMulti
      ? Number(((effPages / 2) * paper.caliperMm + (binding === 'thread_7bc' ? 3.2 : hasSeparateCover && coverPaper ? coverPaper.caliperMm * 2 : 0)).toFixed(2))
      : 0;

    // Weights & Material Costs
    const sheetAreaM2 = (sheetSpec.w / 1000) * (sheetSpec.h / 1000);
    const totalSqmWf = ((widthMm / 1000) * (heightMm / 1000)) * qty;

    const blockWeightKg = Number((grossBlockSheets * sheetAreaM2 * (paper.gsm / 1000)).toFixed(2));
    const coverWeightKg = hasSeparateCover && coverPaper
      ? Number((grossCoverSheets * sheetAreaM2 * (coverPaper.gsm / 1000)).toFixed(2))
      : 0;
    const totalWeightKg = Number((blockWeightKg + coverWeightKg).toFixed(2));

    const costBlockPaper = techMode === 'WF' && paper.priceSqm
      ? Math.round(totalSqmWf * paper.priceSqm)
      : Math.round(blockWeightKg * paper.priceKg);

    const costCoverPaper = hasSeparateCover && coverPaper
      ? Math.round(coverWeightKg * coverPaper.priceKg)
      : 0;

    // Printing & CTP
    const platesPerSig = isColor ? (isDuplex ? 8 : 4) : (isDuplex ? 2 : 1);
    const blockPlates = techMode === 'B2' ? signatures * platesPerSig : 0;
    const coverPlates = techMode === 'B2' && hasSeparateCover ? 4 : 0;
    const totalPlates = blockPlates + coverPlates;

    const costCtp = totalPlates * tariffs.ctpPlateB2;
    const totalMakereadies = techMode === 'B2' ? signatures + (hasSeparateCover ? 1 : 0) : 0;
    const costMakeready = totalMakereadies * tariffs.makereadyB2;

    const totalPressSheets = grossBlockSheets + grossCoverSheets;
    let costPrintRun = 0;
    let printRunFormula = '';
    if (techMode === 'B2') {
      const sidesMultiplier = isDuplex ? 2 : 1;
      costPrintRun = Math.round(((totalPressSheets * sidesMultiplier) / 1000) * tariffs.runB2Per1000);
      printRunFormula = `${(totalPressSheets * sidesMultiplier).toLocaleString('uk-UA')} прог. B2`;
    } else if (techMode === 'SRA3') {
      const clickRate = isColor ? tariffs.sra3ClickColor : tariffs.sra3ClickBw;
      const sides = isDuplex ? 2 : 1;
      costPrintRun = Math.round(totalPressSheets * sides * clickRate);
      printRunFormula = `${(totalPressSheets * sides).toLocaleString('uk-UA')} кліків SRA3`;
    } else if (techMode === 'WF') {
      costPrintRun = Math.round(totalSqmWf * tariffs.wfPrintSqm);
      printRunFormula = `${totalSqmWf.toFixed(2)} м²`;
    } else {
      costPrintRun = Math.round((qty / 1000) * 650 + 900);
      printRunFormula = `Флексо-тираж ${qty.toLocaleString('uk-UA')} шт`;
    }

    // Lamination
    const lamSheets = hasSeparateCover ? grossCoverSheets : grossBlockSheets;
    const lamSides = lamination.endsWith('_2') ? 2 : lamination === 'none' ? 0 : 1;
    const lamRate = lamination.startsWith('softtouch') ? tariffs.lamSoftTouchSheet : tariffs.lamMatteSheet;
    const costLam = lamSides > 0 ? Math.round(lamSheets * lamSides * lamRate) : 0;

    // Binding / Postpress
    let costBinding = 0;
    let bindingLabel = 'Без скріплення';
    if (binding === 'fold1') {
      costBinding = Math.round((qty / 1000) * tariffs.foldPer1000);
      bindingLabel = 'Фальцювання (1 згин)';
    } else if (binding === 'fold2') {
      costBinding = Math.round(((qty * 2) / 1000) * tariffs.foldPer1000);
      bindingLabel = 'Фальцювання (2 згини)';
    } else if (binding === 'staple') {
      costBinding = Math.round(qty * tariffs.staplePerCopy);
      bindingLabel = 'Шиття на скобу (ВШРА)';
    } else if (binding === 'kbs') {
      costBinding = Math.round(qty * tariffs.kbsPerCopy);
      bindingLabel = 'Термоклейове скріплення (КБС)';
    } else if (binding === 'thread_7bc') {
      costBinding = Math.round(qty * tariffs.hardcover7bcCopy);
      bindingLabel = 'Тверда палітурка 7БЦ';
    } else if (binding === 'spring') {
      costBinding = Math.round(qty * tariffs.springPerCopy);
      bindingLabel = 'Скріплення на пружину';
    } else if (binding === 'diecut') {
      costBinding = Math.round(tariffs.diecutSetup + (totalPressSheets / 1000) * tariffs.diecutPer1000);
      bindingLabel = 'Фігурна висічка + штамп';
    }

    // Cutting & Packaging
    const costCutting = techMode === 'WF' ? 0 : Math.max(80, Math.round((totalPressSheets / 1000) * tariffs.cuttingPer1000));
    const packsCount = Math.max(1, Math.ceil(totalWeightKg / 8));
    const costPacking = packsCount * tariffs.packPerBox;

    // Ledger Rows
    const ledger = [
      { id: 'paper_block', name: `Папір основний: ${paper.name}`, detail: techMode === 'WF' ? `${totalSqmWf.toFixed(2)} м²` : `${grossBlockSheets.toLocaleString('uk-UA')} арк (${blockWeightKg} кг)`, qtyLabel: techMode === 'WF' ? `${totalSqmWf.toFixed(1)} м²` : `${blockWeightKg} кг`, tariffKey: null as keyof StudioTariffs | null, tariffVal: techMode === 'WF' ? (paper.priceSqm || 0) : paper.priceKg, sum: costBlockPaper },
      ...(hasSeparateCover && coverPaper ? [{ id: 'paper_cover', name: `Папір обкладинки: ${coverPaper.name}`, detail: `${grossCoverSheets.toLocaleString('uk-UA')} арк (${coverWeightKg} кг)`, qtyLabel: `${coverWeightKg} кг`, tariffKey: null as keyof StudioTariffs | null, tariffVal: coverPaper.priceKg, sum: costCoverPaper }] : []),
      ...(totalPlates > 0 ? [{ id: 'ctp', name: 'Офсетні пластини CTP B2 (вивід)', detail: `${blockPlates} блок + ${coverPlates} обкл.`, qtyLabel: `${totalPlates} шт`, tariffKey: 'ctpPlateB2' as keyof StudioTariffs, tariffVal: tariffs.ctpPlateB2, sum: costCtp }] : []),
      ...(totalMakereadies > 0 ? [{ id: 'makeready', name: 'Приладка друкарської машини B2', detail: `${signatures} зош./спусків`, qtyLabel: `${totalMakereadies} прил.`, tariffKey: 'makereadyB2' as keyof StudioTariffs, tariffVal: tariffs.makereadyB2, sum: costMakeready }] : []),
      { id: 'print_run', name: `Друк тиражу (${techMode}, ${colorMode})`, detail: printRunFormula, qtyLabel: printRunFormula, tariffKey: (techMode === 'B2' ? 'runB2Per1000' : techMode === 'SRA3' ? (isColor ? 'sra3ClickColor' : 'sra3ClickBw') : techMode === 'WF' ? 'wfPrintSqm' : null) as keyof StudioTariffs | null, tariffVal: techMode === 'B2' ? tariffs.runB2Per1000 : techMode === 'SRA3' ? (isColor ? tariffs.sra3ClickColor : tariffs.sra3ClickBw) : tariffs.wfPrintSqm, sum: costPrintRun },
      ...(costLam > 0 ? [{ id: 'lam', name: `Ламінація (${lamination})`, detail: `${lamSheets} арк × ${lamSides} стор.`, qtyLabel: `${lamSheets * lamSides} арк`, tariffKey: (lamination.startsWith('softtouch') ? 'lamSoftTouchSheet' : 'lamMatteSheet') as keyof StudioTariffs, tariffVal: lamRate, sum: costLam }] : []),
      ...(costBinding > 0 ? [{ id: 'bind', name: bindingLabel, detail: `${qty.toLocaleString('uk-UA')} прим.`, qtyLabel: `${qty} шт`, tariffKey: (binding === 'staple' ? 'staplePerCopy' : binding === 'kbs' ? 'kbsPerCopy' : binding === 'thread_7bc' ? 'hardcover7bcCopy' : binding === 'spring' ? 'springPerCopy' : null) as keyof StudioTariffs | null, tariffVal: binding === 'staple' ? tariffs.staplePerCopy : binding === 'kbs' ? tariffs.kbsPerCopy : binding === 'thread_7bc' ? tariffs.hardcover7bcCopy : tariffs.springPerCopy, sum: costBinding }] : []),
      ...(costCutting > 0 ? [{ id: 'cut', name: 'Порізка на гільйотині Polar 115', detail: `${totalPressSheets.toLocaleString('uk-UA')} арк`, qtyLabel: `${totalPressSheets} арк`, tariffKey: 'cuttingPer1000' as keyof StudioTariffs, tariffVal: tariffs.cuttingPer1000, sum: costCutting }] : []),
      { id: 'pack', name: 'Пакування та маркування', detail: `~8 кг / пачка (${totalWeightKg} кг)`, qtyLabel: `${packsCount} пач.`, tariffKey: 'packPerBox' as keyof StudioTariffs, tariffVal: tariffs.packPerBox, sum: costPacking }
    ];

    const directCost = ledger.reduce((s, row) => s + row.sum, 0);
    const overheadCost = Math.round(directCost * (overheadPct / 100));
    const factoryCost = directCost + overheadCost;
    const marginAmount = Math.round(factoryCost * (marginPct / 100));
    const priceNoVat = factoryCost + marginAmount;
    const vatAmount = includeVat ? Math.round(priceNoVat * 0.2) : 0;
    const finalPrice = priceNoVat + vatAmount;
    const unitPrice = Number((finalPrice / qty).toFixed(2));

    return {
      paper,
      coverPaper,
      effPages,
      signatures,
      netBlockSheets,
      wasteSheets,
      grossBlockSheets,
      grossCoverSheets,
      totalPressSheets,
      totalPlates,
      spineMm,
      totalWeightKg,
      packsCount,
      ledger,
      directCost,
      overheadCost,
      factoryCost,
      marginAmount,
      vatAmount,
      finalPrice,
      unitPrice
    };
  }, [
    activeProduct,
    techMode,
    widthMm,
    heightMm,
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
    tariffs,
    imposition,
    sheetSpec
  ]);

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
      machine: techMode === 'B2' ? 'Heidelberg Speedmaster SM 74 (B2)' : techMode === 'SRA3' ? 'Konica Minolta AccurioPress' : 'Wide-Format Plotter',
      format: `${widthMm}×${heightMm} мм`,
      physicalSheets: calc.totalPressSheets,
      itemsPerSheet: imposition.perSheet,
      subtotal: calc.factoryCost,
      marginAmount: calc.marginAmount,
      finalPrice: calc.finalPrice,
      unitPrice: calc.unitPrice,
      paymentStatus: 'unpaid',
      prepayment: 0,
      notes: `Технологія: ${techMode}. Папір: ${calc.paper.name}. Колір: ${colorMode}. Сторінок: ${calc.effPages}. Вага: ${calc.totalWeightKg} кг.`
    });
    alert(`Замовлення додано в систему CRM.\nВиріб: ${activeProduct.name}\nТираж: ${quantity.toLocaleString('uk-UA')} шт\nСума: ${calc.finalPrice.toLocaleString('uk-UA')} ₴`);
  };

  const handleCopySpec = () => {
    const text = `ТЕХНІЧНА СПЕЦИФІКАЦІЯ — ЕДЕЛЬВЕЙС | АЛЬФА\nВиріб: ${activeProduct.name}\nФормат: ${widthMm}×${heightMm} мм (${techMode}, ${imposition.perSheet} шт/арк)\nТираж: ${quantity.toLocaleString('uk-UA')} шт${activeProduct.isMultipage ? ` | Обсяг: ${calc.effPages} стор. (корінець ~${calc.spineMm} мм)` : ''}\nПапір: ${calc.paper.name} | Друк: ${colorMode}\nЦіна за 1 од.: ${calc.unitPrice.toFixed(2)} ₴\nРазом: ${calc.finalPrice.toLocaleString('uk-UA')} ₴${includeVat ? ' (з ПДВ 20%)' : ' (без ПДВ)'}`;
    navigator.clipboard?.writeText(text);
    setCopiedSpec(true);
    setTimeout(() => setCopiedSpec(false), 2000);
  };

  const handleExportPdf = () => {
    const el = document.getElementById('studio-cost-ledger-export');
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

  // SVG Blueprint geometry scaling
  const svgW = 540;
  const svgH = 310;
  const pad = 28;
  const scale = Math.min((svgW - pad * 2) / sheetSpec.w, (svgH - pad * 2) / sheetSpec.h);
  const drawSheetW = sheetSpec.w * scale;
  const drawSheetH = sheetSpec.h * scale;
  const ox = (svgW - drawSheetW) / 2;
  const oy = (svgH - drawSheetH) / 2;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '240px minmax(0, 1fr) 330px',
        width: '100%',
        minHeight: 'calc(100vh - 58px)',
        backgroundColor: 'var(--bg-workspace)',
        color: 'var(--text-dark)'
      }}
    >
      {/* ================================================================= */}
      {/* PANE 1 (LEFT): BLENDER-STYLE PRODUCT OUTLINER (35 PRODUCTS)       */}
      {/* ================================================================= */}
      <aside
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderRight: '1px solid var(--border-light)',
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(100vh - 58px)',
          position: 'sticky',
          top: '34px'
        }}
      >
        <div style={{ padding: '8px', borderBottom: '1px solid var(--border-light)' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-light)', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
            <span>Номенклатура (35)</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>OUTLINER</span>
          </div>
          <div style={{ position: 'relative' }}>
            <Search size={12} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-light)' }} />
            <input
              type="text"
              value={outlinerQuery}
              onChange={e => setOutlinerQuery(e.target.value)}
              placeholder="Фільтр виробів..."
              style={{ width: '100%', paddingLeft: '24px', height: '26px', fontSize: '11px' }}
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '6px' }}>
          {Object.entries(groupedProducts).map(([groupName, items]) => (
            <div key={groupName} style={{ marginBottom: '10px' }}>
              <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-light)', padding: '3px 6px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '3px', display: 'flex', justifyContent: 'space-between' }}>
                <span>{groupName}</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{items.length}</span>
              </div>
              {items.map(prod => {
                const isSel = prod.id === activeProduct.id;
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleSelectProduct(prod)}
                    style={{
                      width: '100%',
                      minHeight: '25px',
                      padding: '4px 6px',
                      marginBottom: '1px',
                      borderRadius: '2px',
                      border: isSel ? '1px solid var(--border-heavy)' : '1px solid transparent',
                      backgroundColor: isSel ? 'var(--bg-active)' : 'transparent',
                      color: isSel ? 'var(--text-on-active)' : 'var(--text-medium)',
                      fontSize: '11px',
                      fontWeight: isSel ? 600 : 400,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '6px',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {prod.name}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', opacity: isSel ? 0.9 : 0.6, flexShrink: 0 }}>
                      {prod.tech}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </aside>

      {/* ================================================================= */}
      {/* PANE 2 (CENTER): CAD IMPOSITION VIEWPORT + COST LEDGER            */}
      {/* ================================================================= */}
      <main style={{ display: 'flex', flexDirection: 'column', minWidth: 0, padding: '10px 14px 28px 14px', gap: '10px' }}>
        {/* Viewport Header Strip (Exact Diffic.io Style) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            padding: '6px 10px',
            backgroundColor: 'var(--bg-panel)',
            border: '1px solid var(--border-light)',
            borderRadius: '2px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-dark)' }}>{activeProduct.name}</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-medium)' }}>
              {widthMm}×{heightMm} мм | {techMode} | {colorMode}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '2px', backgroundColor: 'var(--bg-system)', padding: '2px', border: '1px solid var(--border-light)', borderRadius: '2px' }}>
            {[
              { id: 'blueprint', label: 'Спуск на аркуш', icon: Grid },
              { id: 'ledger', label: 'Технологічний кошторис', icon: FileSpreadsheet },
              { id: 'tariffs', label: 'База тарифів цеху', icon: SlidersHorizontal }
            ].map(tab => {
              const Icon = tab.icon;
              const act = viewportTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewportTab(tab.id as any)}
                  style={{
                    height: '22px',
                    padding: '0 9px',
                    fontSize: '10.5px',
                    fontWeight: act ? 700 : 500,
                    borderRadius: '2px',
                    border: 'none',
                    backgroundColor: act ? 'var(--bg-active)' : 'transparent',
                    color: act ? 'var(--text-on-active)' : 'var(--text-medium)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer'
                  }}
                >
                  <Icon size={12} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* VIEW 1: LIVE CAD IMPOSITION BLUEPRINT + COMPACT LEDGER */}
        {viewportTab === 'blueprint' && (
          <>
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                borderRadius: '2px',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              {/* Subtle CAD Engineering Grid */}
              <div
                style={{
                  backgroundImage:
                    'linear-gradient(to right, var(--border-subtle) 1px, transparent 1px), linear-gradient(to bottom, var(--border-subtle) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                  padding: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center'
                }}
              >
                <svg width="100%" height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} style={{ maxWidth: '680px', display: 'block' }}>
                  {/* Press Sheet Outer Boundary */}
                  <rect
                    x={ox}
                    y={oy}
                    width={drawSheetW}
                    height={drawSheetH}
                    fill="var(--bg-panel)"
                    stroke="var(--text-medium)"
                    strokeWidth="1.2"
                  />

                  {/* Gripper Margin (Клапан) */}
                  {sheetSpec.gripper > 0 && (
                    <rect
                      x={ox}
                      y={oy + drawSheetH - sheetSpec.gripper * scale}
                      width={drawSheetW}
                      height={sheetSpec.gripper * scale}
                      fill="rgba(229, 128, 36, 0.18)"
                      stroke="rgba(229, 128, 36, 0.55)"
                      strokeWidth="0.7"
                      strokeDasharray="3 2"
                    />
                  )}

                  {/* Imposed Items Grid */}
                  {Array.from({ length: Math.min(imposition.rows, 14) }).map((_, r) =>
                    Array.from({ length: Math.min(imposition.cols, 14) }).map((__, c) => {
                      const ix = ox + sheetSpec.margin * scale + c * (imposition.drawW * scale);
                      const iy = oy + sheetSpec.margin * scale + r * (imposition.drawH * scale);
                      const iw = Math.max(4, imposition.drawW * scale - 1);
                      const ih = Math.max(4, imposition.drawH * scale - 1);
                      return (
                        <g key={`${r}-${c}`}>
                          <rect
                            x={ix}
                            y={iy}
                            width={iw}
                            height={ih}
                            fill="var(--bg-control)"
                            stroke="var(--text-dark)"
                            strokeWidth="0.8"
                          />
                          {iw > 26 && ih > 16 && (
                            <text
                              x={ix + iw / 2}
                              y={iy + ih / 2 + 3}
                              textAnchor="middle"
                              fill="var(--text-medium)"
                              fontSize="8.5"
                              fontFamily="Fira Code, monospace"
                            >
                              {r * imposition.cols + c + 1}
                            </text>
                          )}
                        </g>
                      );
                    })
                  )}

                  {/* Top Width Dimension Line */}
                  <line x1={ox} y1={oy - 10} x2={ox + drawSheetW} y2={oy - 10} stroke="var(--text-light)" strokeWidth="0.8" />
                  <text x={ox + drawSheetW / 2} y={oy - 14} textAnchor="middle" fill="var(--text-medium)" fontSize="9.5" fontFamily="Fira Code, monospace">
                    {sheetSpec.w} мм ({sheetSpec.name})
                  </text>

                  {/* Left Height Dimension */}
                  <text
                    x={ox - 12}
                    y={oy + drawSheetH / 2}
                    textAnchor="middle"
                    fill="var(--text-medium)"
                    fontSize="9.5"
                    fontFamily="Fira Code, monospace"
                    transform={`rotate(-90 ${ox - 12} ${oy + drawSheetH / 2})`}
                  >
                    {sheetSpec.h} мм
                  </text>
                </svg>
              </div>

              {/* Viewport Telemetry Strip */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
                  borderTop: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-panel)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10.5px'
                }}
              >
                {[
                  { k: 'На аркуші', v: `${imposition.perSheet} шт (${imposition.cols}×${imposition.rows})` },
                  { k: 'ККД аркуша', v: `${imposition.efficiencyPct}%` },
                  { k: 'Аркушів (брутто)', v: `${calc.totalPressSheets.toLocaleString('uk-UA')} арк` },
                  { k: 'Приладка / Брак', v: `${calc.wasteSheets} арк` },
                  ...(activeProduct.isMultipage
                    ? [
                        { k: 'Зошитів / Корінець', v: `${calc.signatures} зош / ${calc.spineMm} мм` }
                      ]
                    : [{ k: 'Форми CTP', v: `${calc.totalPlates} шт` }]),
                  { k: 'Вага тиражу', v: `${calc.totalWeightKg} кг` }
                ].map((m, idx) => (
                  <div key={m.k} style={{ padding: '7px 10px', borderLeft: idx > 0 ? '1px solid var(--border-subtle)' : 'none' }}>
                    <div style={{ fontSize: '9px', textTransform: 'uppercase', color: 'var(--text-light)' }}>{m.k}</div>
                    <div style={{ fontWeight: 700, color: 'var(--text-dark)', marginTop: '2px' }}>{m.v}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Compact Cost Ledger directly under Blueprint */}
            <div id="studio-cost-ledger-export" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '2px' }}>
              <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-panel)' }}>
                <span style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-medium)' }}>
                  Технологічний кошторис (пряме редагування тарифів)
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-medium)' }}>
                  Прямі витрати: <strong style={{ color: 'var(--text-dark)' }}>{calc.directCost.toLocaleString('uk-UA')} ₴</strong>
                </span>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="ios-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '32px' }}>#</th>
                      <th>Операція / Матеріал</th>
                      <th>Розрахунок</th>
                      <th style={{ textAlign: 'right', width: '110px' }}>Тариф (₴)</th>
                      <th style={{ textAlign: 'right', width: '110px' }}>Сума (₴)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.ledger.map((row, idx) => (
                      <tr key={row.id}>
                        <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-light)' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>{row.name}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-medium)' }}>{row.detail}</td>
                        <td style={{ textAlign: 'right' }}>
                          {row.tariffKey ? (
                            <input
                              type="number"
                              step="0.1"
                              value={tariffs[row.tariffKey]}
                              onChange={e =>
                                setTariffs(prev => ({
                                  ...prev,
                                  [row.tariffKey!]: Math.max(0, Number(e.target.value) || 0)
                                }))
                              }
                              style={{ width: '78px', textAlign: 'right', fontFamily: 'var(--font-mono)', minHeight: '22px', padding: '2px 5px' }}
                            />
                          ) : (
                            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-medium)' }}>{row.tariffVal}</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                          {row.sum.toLocaleString('uk-UA')} ₴
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* VIEW 2: FULL LEDGER VIEW */}
        {viewportTab === 'ledger' && (
          <div id="studio-cost-ledger-export" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '2px', padding: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '10px', marginBottom: '12px', borderBottom: '1px solid var(--border-light)' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700 }}>Технологічна карта: {activeProduct.name}</div>
                <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-medium)', marginTop: '2px' }}>
                  {widthMm}×{heightMm} мм • Тираж: {quantity.toLocaleString('uk-UA')} шт • {calc.paper.name} • {colorMode} • Вага: {calc.totalWeightKg} кг
                </div>
              </div>
              <button type="button" onClick={handleExportPdf} className="studio-tool-btn primary">
                <Download size={12} />
                <span>Експорт PDF</span>
              </button>
            </div>
            <table className="ios-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Операція / Матеріал</th>
                  <th>Кількість / Норма</th>
                  <th style={{ textAlign: 'right' }}>Тариф (₴)</th>
                  <th style={{ textAlign: 'right' }}>Сума (₴)</th>
                </tr>
              </thead>
              <tbody>
                {calc.ledger.map((row, idx) => (
                  <tr key={row.id}>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{row.name}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-medium)' }}>{row.detail}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{row.tariffVal}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{row.sum.toLocaleString('uk-UA')} ₴</td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: 'var(--bg-panel)' }}>
                  <td colSpan={4} style={{ fontWeight: 700, textAlign: 'right' }}>Прямі витрати цеху:</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{calc.directCost.toLocaleString('uk-UA')} ₴</td>
                </tr>
                <tr>
                  <td colSpan={4} style={{ textAlign: 'right', color: 'var(--text-medium)' }}>Загальновиробничі витрати ({overheadPct}%):</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{calc.overheadCost.toLocaleString('uk-UA')} ₴</td>
                </tr>
                <tr style={{ backgroundColor: 'var(--bg-panel)' }}>
                  <td colSpan={4} style={{ fontWeight: 800, textAlign: 'right' }}>Виробнича собівартість (Cost):</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800 }}>{calc.factoryCost.toLocaleString('uk-UA')} ₴</td>
                </tr>
                <tr>
                  <td colSpan={4} style={{ textAlign: 'right', color: 'var(--text-medium)' }}>Маржа підприємства (+{marginPct}%):</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>+{calc.marginAmount.toLocaleString('uk-UA')} ₴</td>
                </tr>
                <tr style={{ backgroundColor: 'var(--bg-active)', color: 'var(--text-on-active)' }}>
                  <td colSpan={4} style={{ fontWeight: 800, textAlign: 'right', color: 'var(--text-on-active)' }}>ВІДПУСКНА ЦІНА ТИРАЖУ ({calc.unitPrice.toFixed(2)} ₴/шт):</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--text-on-active)' }}>{calc.finalPrice.toLocaleString('uk-UA')} ₴</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 3: EDITABLE FACTORY TARIFFS MASTER TABLE */}
        {viewportTab === 'tariffs' && (
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '2px', padding: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '10px', marginBottom: '12px', borderBottom: '1px solid var(--border-light)' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700 }}>Власні тарифи операцій цеху (автозбереження)</div>
                <div style={{ fontSize: '11px', color: 'var(--text-medium)' }}>Змінюйте будь-яку ставку — усі прорахунки перераховуються миттєво без 1С</div>
              </div>
              <button
                type="button"
                onClick={() => setTariffs(DEFAULT_TARIFFS)}
                className="studio-tool-btn"
              >
                <RotateCcw size={12} />
                <span>Скинути до базових</span>
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '8px' }}>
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
                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dark)' }}>{TARIFF_LABELS[key].label}</div>
                    <div style={{ fontSize: '9.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-light)' }}>{TARIFF_LABELS[key].unit}</div>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    value={tariffs[key]}
                    onChange={e => setTariffs(prev => ({ ...prev, [key]: Math.max(0, Number(e.target.value) || 0) }))}
                    style={{ width: '82px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* ================================================================= */}
      {/* PANE 3 (RIGHT): DIFFIC.IO / BLENDER PROPERTIES INSPECTOR (330px)  */}
      {/* ================================================================= */}
      <aside
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderLeft: '1px solid var(--border-light)',
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(100vh - 58px)',
          position: 'sticky',
          top: '34px',
          overflowY: 'auto'
        }}
      >
        <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-light)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Layers size={12} />
            <span>Інспектор параметрів</span>
          </span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--text-medium)' }}>PROPERTIES</span>
        </div>

        <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* SECTION 1: GEOMETRY & PRESS */}
          <div>
            <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-light)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px', marginBottom: '7px' }}>
              01. Геометрія та обладнання
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3px', marginBottom: '7px' }}>
              {[
                { label: 'A4', w: 210, h: 297 },
                { label: 'A5', w: 148, h: 210 },
                { label: 'A6', w: 105, h: 148 },
                { label: 'DL', w: 99, h: 210 }
              ].map(p => {
                const act = widthMm === p.w && heightMm === p.h;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => { setWidthMm(p.w); setHeightMm(p.h); }}
                    style={{
                      height: '24px',
                      fontSize: '10.5px',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: act ? 700 : 500,
                      borderRadius: '2px',
                      border: act ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                      backgroundColor: act ? 'var(--bg-active)' : 'var(--bg-control)',
                      color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                      cursor: 'pointer'
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 64px', gap: '5px', marginBottom: '7px' }}>
              <div>
                <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Ширина (мм)</label>
                <input type="number" min={20} value={widthMm} onChange={e => setWidthMm(Math.max(20, Number(e.target.value) || 20))} style={{ fontFamily: 'var(--font-mono)' }} />
              </div>
              <div>
                <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Висота (мм)</label>
                <input type="number" min={20} value={heightMm} onChange={e => setHeightMm(Math.max(20, Number(e.target.value) || 20))} style={{ fontFamily: 'var(--font-mono)' }} />
              </div>
              <div>
                <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Вильоти</label>
                <input type="number" min={0} max={10} value={bleedMm} onChange={e => setBleedMm(Math.max(0, Number(e.target.value) || 0))} style={{ fontFamily: 'var(--font-mono)' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3px' }}>
              {(['B2', 'SRA3', 'WF', 'FLEXO'] as TechMode[]).map(tm => {
                const act = techMode === tm;
                return (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => {
                      setTechMode(tm);
                      setMakereadySheets(tm === 'B2' ? 70 : tm === 'SRA3' ? 5 : 2);
                    }}
                    style={{
                      height: '23px',
                      fontSize: '10px',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: act ? 700 : 500,
                      borderRadius: '2px',
                      border: act ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                      backgroundColor: act ? 'var(--bg-active)' : 'var(--bg-control)',
                      color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                      cursor: 'pointer'
                    }}
                  >
                    {tm}
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: QUANTITY & PAGES */}
          <div>
            <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-light)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px', marginBottom: '7px' }}>
              02. Тираж та обсяг
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: activeProduct.isMultipage ? '1fr 1fr' : '1fr', gap: '6px', marginBottom: '6px' }}>
              <div>
                <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Тираж (прим.)</label>
                <input type="number" min={1} value={quantity} onChange={e => setQuantity(Math.max(1, Number(e.target.value) || 1))} style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }} />
              </div>
              {activeProduct.isMultipage && (
                <div>
                  <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Сторінок блоку</label>
                  <input type="number" step={4} min={4} value={pages} onChange={e => setPages(Math.max(4, Number(e.target.value) || 4))} style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }} />
                </div>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '3px' }}>
              {[100, 250, 500, 1000, 2500, 5000].map(q => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuantity(q)}
                  style={{
                    height: '22px',
                    fontSize: '9.5px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: quantity === q ? 700 : 500,
                    borderRadius: '2px',
                    border: quantity === q ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                    backgroundColor: quantity === q ? 'var(--bg-active)' : 'var(--bg-control)',
                    color: quantity === q ? 'var(--text-on-active)' : 'var(--text-medium)',
                    cursor: 'pointer'
                  }}
                >
                  {q >= 1000 ? `${q / 1000}к` : q}
                </button>
              ))}
            </div>
          </div>

          {/* SECTION 3: MATERIALS, COLOR, POSTPRESS */}
          <div>
            <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-light)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px', marginBottom: '7px' }}>
              03. Матеріали, друк та оздоблення
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Основний матеріал / блок</label>
                <select value={paperId} onChange={e => setPaperId(e.target.value)}>
                  {PAPER_CATALOG.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.priceSqm ? `${p.priceSqm} ₴/м²` : `${p.priceKg} ₴/кг`})
                    </option>
                  ))}
                </select>
              </div>

              {activeProduct.isMultipage && (
                <div>
                  <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Обкладинка</label>
                  <select value={coverPaperId} onChange={e => setCoverPaperId(e.target.value)}>
                    <option value="none">Своя обкладинка (папір блоку)</option>
                    {PAPER_CATALOG.filter(p => p.gsm >= 150).map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.priceKg} ₴/кг)</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Кольоровість</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3px' }}>
                  {(['4+4', '4+0', '1+1', '1+0'] as ColorMode[]).map(cm => (
                    <button
                      key={cm}
                      type="button"
                      onClick={() => setColorMode(cm)}
                      style={{
                        height: '23px',
                        fontSize: '10.5px',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: colorMode === cm ? 700 : 500,
                        borderRadius: '2px',
                        border: colorMode === cm ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: colorMode === cm ? 'var(--bg-active)' : 'var(--bg-control)',
                        color: colorMode === cm ? 'var(--text-on-active)' : 'var(--text-dark)',
                        cursor: 'pointer'
                      }}
                    >
                      {cm}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <div>
                  <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Скріплення / Постпрес</label>
                  <select value={binding} onChange={e => setBinding(e.target.value as BindingType)}>
                    <option value="none">Без скріплення</option>
                    <option value="fold1">Фальц (1 згин)</option>
                    <option value="fold2">Фальц (2 згини)</option>
                    <option value="staple">Скоба (ВШРА)</option>
                    <option value="kbs">Термоклей КБС</option>
                    <option value="thread_7bc">Тверда 7БЦ</option>
                    <option value="spring">Пружина</option>
                    <option value="diecut">Висічка</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Ламінація</label>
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

          {/* SECTION 4: WASTE & OVERHEAD */}
          <div>
            <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-light)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px', marginBottom: '7px' }}>
              04. Нормування та націнка
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '8px' }}>
              <div>
                <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>Приладка (арк/спуск)</label>
                <input type="number" min={0} value={makereadySheets} onChange={e => setMakereadySheets(Math.max(0, Number(e.target.value) || 0))} style={{ fontFamily: 'var(--font-mono)' }} />
              </div>
              <div>
                <label style={{ fontSize: '9.5px', color: 'var(--text-light)', display: 'block', marginBottom: '2px' }}>ЗВР цеху (%)</label>
                <input type="number" min={0} max={50} value={overheadPct} onChange={e => setOverheadPct(Math.max(0, Number(e.target.value) || 0))} style={{ fontFamily: 'var(--font-mono)' }} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', marginBottom: '3px' }}>
              <span style={{ color: 'var(--text-medium)' }}>Націнка (Маржа):</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>+{marginPct}%</strong>
            </div>
            <input type="range" min={5} max={150} value={marginPct} onChange={e => setMarginPct(Number(e.target.value))} style={{ width: '100%', marginBottom: '6px' }} />

            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-medium)', cursor: 'pointer' }}>
              <input type="checkbox" checked={includeVat} onChange={e => setIncludeVat(e.target.checked)} />
              <span>Включати ПДВ 20% у відпускну ціну</span>
            </label>
          </div>

          {/* SECTION 5: FINAL PRICE BLOCK (MONOCHROME ENGINEERING READOUT) */}
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-heavy)', borderRadius: '2px', padding: '10px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', paddingBottom: '8px', marginBottom: '8px', borderBottom: '1px solid var(--border-subtle)', fontSize: '10.5px' }}>
              <div>
                <div style={{ color: 'var(--text-light)', fontSize: '9.5px' }}>Собівартість (Cost)</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{calc.factoryCost.toLocaleString('uk-UA')} ₴</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: 'var(--text-light)', fontSize: '9.5px' }}>Прибуток (+{marginPct}%)</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--success)' }}>+{calc.marginAmount.toLocaleString('uk-UA')} ₴</div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '3px' }}>
              <span style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--text-light)', fontWeight: 700 }}>За 1 одиницю</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '18px', fontWeight: 800, color: 'var(--text-dark)' }}>
                {calc.unitPrice.toFixed(2)} ₴
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '10px' }}>
              <span style={{ fontSize: '10px', color: 'var(--text-medium)' }}>Тираж ({quantity.toLocaleString('uk-UA')} шт){includeVat ? ' з ПДВ' : ''}:</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', fontWeight: 700 }}>
                {calc.finalPrice.toLocaleString('uk-UA')} ₴
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <button
                type="button"
                onClick={handleCreateOrder}
                className="studio-tool-btn primary"
                style={{ width: '100%', height: '30px', justifyContent: 'center', fontSize: '11.5px' }}
              >
                <Check size={13} />
                <span>Запустити у виробництво</span>
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                <button type="button" onClick={handleCopySpec} className="studio-tool-btn" style={{ height: '26px', justifyContent: 'center' }}>
                  {copiedSpec ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedSpec ? 'Скопійовано' : 'Копіювати КП'}</span>
                </button>
                <button type="button" onClick={handleExportPdf} className="studio-tool-btn" style={{ height: '26px', justifyContent: 'center' }}>
                  <Download size={12} />
                  <span>Техкарта PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};

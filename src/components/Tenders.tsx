import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import html2pdf from 'html2pdf.js';
import {
  Search,
  Plus,
  ExternalLink,
  ShieldAlert,
  FileText,
  Landmark,
  Check,
  Download,
  Lock,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Upload,
  Trash2,
  X,
  TrendingDown,
  Layers,
  Users,
  Briefcase,
  RefreshCw,
  Copy
} from 'lucide-react';
import {
  type TenderItem,
  type TenderPlatform,
  type TenderStatus,
  type TenderCertificate,
  type TenderAnalogContract,
  type TenderGuarantee,
  type TenderLineItem,
  type TenderActivityEvent,
  PRINTING_CPV_CODES,
  INITIAL_TENDERS,
  INITIAL_CERTIFICATES,
  INITIAL_EQUIPMENT,
  INITIAL_TENDER_STAFF,
  INITIAL_ANALOG_CONTRACTS,
  INITIAL_GUARANTEES,
  INITIAL_TENDER_EVENTS,
  getProzorroPlatformFee
} from '../data/tendersData';

type TenderTab = 'register' | 'tz_matcher' | 'floor' | 'docs' | 'guarantees';

const STATUS_META: Record<TenderStatus, { label: string; step: number }> = {
  new: { label: 'Новий лот (оцінка ТЗ)', step: 1 },
  evaluating: { label: 'Розрахунок цінового дна', step: 2 },
  preparing: { label: 'Збірка пакету документів', step: 3 },
  submitted: { label: 'Подано на торги', step: 4 },
  auction: { label: 'Йде аукціон', step: 4 },
  qualification: { label: 'Кваліфікація переможця', step: 4 },
  won: { label: 'Виграно / У виконанні', step: 5 },
  lost: { label: 'Програно', step: 0 },
  skipped: { label: 'Пропущено (No-Go)', step: 0 }
};

/**
 * Deterministic engineering parser for Ukrainian tender specs (Додаток 2 Prozorro/Zakupivli.Pro).
 * Extracts product type, format, pages, paper GSM, color, and quantity from raw pasted text.
 */
function parseTenderSpecLines(raw: string): TenderLineItem[] {
  const lines = raw
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 3);

  return lines.map((line, idx) => {
    const low = line.toLowerCase();
    // Format detection
    let format = '210×297 мм (А4)';
    if (low.includes('а5') || low.includes('a5') || low.includes('148')) format = '148×210 мм (А5)';
    else if (low.includes('а6') || low.includes('a6') || low.includes('105')) format = '105×148 мм (А6)';
    else if (low.includes('а3') || low.includes('a3') || low.includes('297×420')) format = '297×420 мм (А3)';
    else if (low.includes('євро') || low.includes('99×210') || low.includes('dl')) format = '99×210 мм (Євро)';
    else if (low.includes('90×50') || low.includes('візит')) format = '90×50 мм';

    // Quantity detection (e.g. "2000 шт", "3 500 прим", "5000 екз")
    const qtyMatch = line.match(/(\d[\d\s]{0,7})\s*(шт|прим|екз|од|компл)/i);
    const qty = qtyMatch ? Math.max(10, Number(qtyMatch[1].replace(/\s+/g, ''))) : 1000;

    // Pages detection (e.g. "48 стор", "96 с.")
    const pagesMatch = line.match(/(\d{1,3})\s*(стор|стр|с\.)/i);
    const pages = pagesMatch ? Math.max(4, Number(pagesMatch[1])) : (low.includes('журнал') || low.includes('книг') || low.includes('каталог') || low.includes('брошур') ? 32 : 2);

    // Paper detection
    const gsmMatch = line.match(/(\d{2,3})\s*(г\/м|г\b|гр)/i);
    const gsm = gsmMatch ? Number(gsmMatch[1]) : (low.includes('бланк') || low.includes('реєстр') || low.includes('журнал') ? 80 : 130);
    const paperKind = low.includes('крейд') ? 'Крейда' : low.includes('картон') ? 'Картон' : 'Офсет';
    const paper = `${paperKind} ${gsm} г/м²`;

    // Engineering unit cost estimate calibrated to 1C Edelveis rates
    const isColor = !low.includes('1+1') && !low.includes('1+0') && !low.includes('ч/б') && !low.includes('чб');
    const isHard = low.includes('тверд') || low.includes('7бц');
    const areaFactor = format.includes('А5') ? 0.52 : format.includes('А6') ? 0.28 : format.includes('А3') ? 1.9 : format.includes('90×50') ? 0.12 : 1.0;
    const baseSheetCost = (gsm / 80) * areaFactor * (isColor ? 0.62 : 0.34);
    const variablePerUnit = (pages / 2) * baseSheetCost + (isHard ? 14.5 : pages > 4 ? 1.85 : 0.18);
    const fixedSetup = (isColor ? 2400 : 1100) + (pages > 16 ? Math.ceil(pages / 16) * 1100 : 0);
    const unitCost = Number((variablePerUnit + fixedSetup / qty).toFixed(2));
    const unitPrice = Number((unitCost * 1.28).toFixed(2));

    return {
      id: `tz-${Date.now()}-${idx}`,
      name: line.length > 85 ? `${line.slice(0, 82)}...` : line,
      format,
      paper,
      qty,
      shippedQty: 0,
      unitCost,
      unitPrice
    };
  });
}

export const Tenders: React.FC = () => {
  const { orders, clients, addOrder } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<TenderTab>('register');

  // Persisted State
  const [tenders, setTenders] = useState<TenderItem[]>(() => {
    try {
      const saved = localStorage.getItem('crm_tenders_list_v2');
      return saved ? JSON.parse(saved) : INITIAL_TENDERS;
    } catch {
      return INITIAL_TENDERS;
    }
  });

  const [certificates] = useState<TenderCertificate[]>(() => {
    try {
      const saved = localStorage.getItem('crm_tenders_certs_v1');
      return saved ? JSON.parse(saved) : INITIAL_CERTIFICATES;
    } catch {
      return INITIAL_CERTIFICATES;
    }
  });

  const [analogContracts, setAnalogContracts] = useState<TenderAnalogContract[]>(() => {
    try {
      const saved = localStorage.getItem('crm_tenders_contracts_v1');
      return saved ? JSON.parse(saved) : INITIAL_ANALOG_CONTRACTS;
    } catch {
      return INITIAL_ANALOG_CONTRACTS;
    }
  });

  const [guarantees, setGuarantees] = useState<TenderGuarantee[]>(() => {
    try {
      const saved = localStorage.getItem('crm_tenders_guarantees_v1');
      return saved ? JSON.parse(saved) : INITIAL_GUARANTEES;
    } catch {
      return INITIAL_GUARANTEES;
    }
  });

  const [events, setEvents] = useState<TenderActivityEvent[]>(() => {
    try {
      const saved = localStorage.getItem('crm_tenders_events_v1');
      return saved ? JSON.parse(saved) : INITIAL_TENDER_EVENTS;
    } catch {
      return INITIAL_TENDER_EVENTS;
    }
  });

  useEffect(() => { localStorage.setItem('crm_tenders_list_v2', JSON.stringify(tenders)); }, [tenders]);
  useEffect(() => { localStorage.setItem('crm_tenders_contracts_v1', JSON.stringify(analogContracts)); }, [analogContracts]);
  useEffect(() => { localStorage.setItem('crm_tenders_guarantees_v1', JSON.stringify(guarantees)); }, [guarantees]);
  useEffect(() => { localStorage.setItem('crm_tenders_events_v1', JSON.stringify(events)); }, [events]);

  const pushEvent = (text: string, severity: TenderActivityEvent['severity'] = 'info', tenderId?: string) => {
    const now = new Date();
    const ts = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setEvents(prev => [{ id: `ev-${Date.now()}`, timestamp: ts, text, severity, tenderId }, ...prev].slice(0, 25));
  };

  // Register filters & expanded row
  const [expandedTenderId, setExpandedTenderId] = useState<string | null>(tenders[0]?.id || null);
  const [selectedTenderId, setSelectedTenderId] = useState<string>(tenders[0]?.id || '');
  const selectedTender = useMemo(
    () => tenders.find(t => t.id === selectedTenderId) || tenders[0],
    [tenders, selectedTenderId]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | TenderPlatform>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TenderStatus>('all');
  const [showAddTenderModal, setShowAddTenderModal] = useState(false);
  const [prozorroImportId, setProzorroImportId] = useState('');
  const [importStatusMsg, setImportStatusMsg] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Manual New Tender Form
  const [newTenderForm, setNewTenderForm] = useState({
    prozorroId: '',
    platform: 'Prozorro' as TenderPlatform,
    title: '',
    organizer: '',
    organizerEdrpou: '',
    region: 'Вінницька область',
    cpvCode: '22110000-4',
    expectedValue: 180000,
    minStepPct: 0.5,
    quantityDesc: '',
    estimatedProdHours: 24,
    submissionDeadline: '2026-12-18 18:00',
    auctionDate: '2026-12-19 11:00',
    deliveryDeadline: '2026-12-30',
    guaranteeRequired: false,
    guaranteeAmount: 0,
    notes: ''
  });

  // TZ Auto-Matcher State (b2b.vn.ua /tenders workflow)
  const [tzOrganizer, setTzOrganizer] = useState('Департамент освіти Вінницької міської ради');
  const [tzProzorroId, setTzProzorroId] = useState('UA-2026-12-11-009412-a');
  const [tzRawInput, setTzRawInput] = useState(
    'Класний журнал А4, 96 стор., офсет 80 г/м², 1+1, тверда палітурка 7БЦ — 2500 шт\n' +
    'Журнал обліку відвідування А4, 48 стор., офсет 80 г/м², 1+1 — 600 шт\n' +
    'Буклет інформаційний А4 (2 фальці), крейда 150 г/м², 4+4 — 5000 шт\n' +
    'Бланки сертифікатів А4, крейда 300 г/м², 4+0 — 1200 шт'
  );
  const [tzParsedItems, setTzParsedItems] = useState<TenderLineItem[]>(() =>
    parseTenderSpecLines(
      'Класний журнал А4, 96 стор., офсет 80 г/м², 1+1, тверда палітурка 7БЦ — 2500 шт\n' +
      'Журнал обліку відвідування А4, 48 стор., офсет 80 г/м², 1+1 — 600 шт\n' +
      'Буклет інформаційний А4 (2 фальці), крейда 150 г/м², 4+4 — 5000 шт\n' +
      'Бланки сертифікатів А4, крейда 300 г/м², 4+0 — 1200 шт'
    )
  );
  const [tzMarginPct, setTzMarginPct] = useState<number>(28);
  const [tzWithVat, setTzWithVat] = useState<boolean>(true);

  const tzTotals = useMemo(() => {
    const directCost = tzParsedItems.reduce((s, i) => s + Math.round(i.unitCost * i.qty), 0);
    const vatCost = tzWithVat ? Math.round(directCost * 0.2) : 0;
    const hardFloor = directCost + vatCost;
    const bidTotal = Math.round(hardFloor * (1 + tzMarginPct / 100));
    return { directCost, vatCost, hardFloor, bidTotal };
  }, [tzParsedItems, tzMarginPct, tzWithVat]);

  // Floor Price Calculator State
  const [paperCost, setPaperCost] = useState<number>(78400);
  const [ctpCost, setCtpCost] = useState<number>(6200);
  const [inkCost, setInkCost] = useState<number>(4800);
  const [printPostpressCost, setPrintPostpressCost] = useState<number>(68500);
  const [deliveryCost, setDeliveryCost] = useState<number>(3500);
  const [guaranteeFee, setGuaranteeFee] = useState<number>(1800);
  const [includeVat, setIncludeVat] = useState<boolean>(true);
  const [targetMarginPct, setTargetMarginPct] = useState<number>(28);
  const [simulatedBid, setSimulatedBid] = useState<number>(250000);
  const [floorSavedToast, setFloorSavedToast] = useState(false);

  useEffect(() => {
    if (!selectedTender) return;
    if (selectedTender.floorCalc) {
      setPaperCost(selectedTender.floorCalc.paperCost);
      setCtpCost(selectedTender.floorCalc.ctpAndPrepressCost);
      setInkCost(selectedTender.floorCalc.inkAndChemCost);
      setPrintPostpressCost(selectedTender.floorCalc.printAndPostpressCost);
      setDeliveryCost(selectedTender.floorCalc.deliveryCost);
      setGuaranteeFee(selectedTender.floorCalc.guaranteeFee);
      setIncludeVat(selectedTender.floorCalc.includeVat);
      setTargetMarginPct(selectedTender.floorCalc.targetMarginPct);
      setSimulatedBid(selectedTender.floorCalc.recommendedBid);
    } else {
      const estDirect = Math.round(selectedTender.expectedValue * 0.56);
      setPaperCost(Math.round(estDirect * 0.45));
      setCtpCost(Math.round(estDirect * 0.05));
      setInkCost(Math.round(estDirect * 0.04));
      setPrintPostpressCost(Math.round(estDirect * 0.42));
      setDeliveryCost(Math.round(estDirect * 0.04));
      setGuaranteeFee(selectedTender.guaranteeRequired ? Math.max(1500, Math.round(selectedTender.guaranteeAmount * 0.2)) : 0);
      setIncludeVat(selectedTender.withVat);
      setTargetMarginPct(26);
      setSimulatedBid(Math.round(selectedTender.expectedValue * 0.88));
    }
  }, [selectedTender?.id]);

  // Docs Checklist & Contracts State
  const [st17Checks, setSt17Checks] = useState<Record<string, boolean>>({
    edr: true, pdv: true, statut: true, st17: true, noRussia: true,
    mtb: true, staff: true, analog: true, certs: true, kep: false
  });
  const [showAddContract, setShowAddContract] = useState(false);
  const [newContract, setNewContract] = useState({
    contractNumber: '', date: new Date().toISOString().split('T')[0],
    clientName: '', clientEdrpou: '', subject: '', amount: 100000
  });

  // Guarantees Form State
  const [showAddGuarantee, setShowAddGuarantee] = useState(false);
  const [copiedDemandId, setCopiedDemandId] = useState<string | null>(null);
  const [newGuarantee, setNewGuarantee] = useState({
    prozorroId: '', tenderTitle: '', platform: 'Prozorro' as TenderPlatform,
    type: 'bid_guarantee' as TenderGuarantee['type'],
    bankOrProvider: 'АТ КБ «ПриватБанк» (Електронна БГ з КЕП)',
    amount: 5000, commissionCost: 1500,
    issueDate: new Date().toISOString().split('T')[0],
    returnDeadline: '2026-12-30', notes: ''
  });

  // Workshop Load Analysis (from CRM orders)
  const activeOrdersInShop = useMemo(() => (orders || []).filter(o => o.status !== 'ready'), [orders]);
  const currentShopLoadHours = useMemo(
    () => activeOrdersInShop.reduce((acc, o) => acc + Math.min(24, Math.max(2, Math.round((o.quantity || 100) / 250))), 0),
    [activeOrdersInShop]
  );

  const getWorkshopPassability = (tender: TenderItem) => {
    const daysLeft = Math.max(1, Math.ceil((new Date(tender.deliveryDeadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
    const availableHours = Math.round(daysLeft * 5.7);
    const utilizationPct = Math.round(((currentShopLoadHours + tender.estimatedProdHours) / Math.max(1, availableHours)) * 100);
    if (utilizationPct <= 75) return { level: 'ok', label: `Цех проходить (${utilizationPct}%)` };
    if (utilizationPct <= 105) return { level: 'tight', label: `Щільний графік (${utilizationPct}%)` };
    return { level: 'risk', label: `Перевантаження (${utilizationPct}%)` };
  };

  // Action-First Urgent Items ("Потребує вашої дії" from b2b.vn.ua)
  const urgentActions = useMemo(() => {
    const list: Array<{ id: string; title: string; subtitle: string; btnLabel: string; accent: 'danger' | 'warning'; onAction: () => void }> = [];

    guarantees
      .filter(g => g.status === 'overdue')
      .forEach(g => {
        list.push({
          id: `act-g-${g.id}`,
          title: `Протерміновано повернення застави — ${g.amount.toLocaleString('uk-UA')} ₴`,
          subtitle: `${g.tenderTitle} · строк до ${g.returnDeadline}`,
          btnLabel: 'Перейти до гарантій',
          accent: 'danger',
          onAction: () => setActiveSubTab('guarantees')
        });
      });

    tenders
      .filter(t => !t.floorCalc && !['won', 'lost', 'skipped'].includes(t.status))
      .slice(0, 2)
      .forEach(t => {
        list.push({
          id: `act-f-${t.id}`,
          title: `Не зафіксовано «цінове дно» — ${t.prozorroId}`,
          subtitle: `${t.organizer} · бюджет ${t.expectedValue.toLocaleString('uk-UA')} ₴ · подача до ${t.submissionDeadline}`,
          btnLabel: 'Розрахувати дно',
          accent: 'warning',
          onAction: () => {
            setSelectedTenderId(t.id);
            setActiveSubTab('floor');
          }
        });
      });

    return list.slice(0, 3);
  }, [tenders, guarantees]);

  // Floor Price Math
  const platformFee = useMemo(() => getProzorroPlatformFee(selectedTender?.expectedValue || 200000), [selectedTender?.expectedValue]);
  const floorMath = useMemo(() => {
    const directNoVat = paperCost + ctpCost + inkCost + printPostpressCost + deliveryCost + platformFee + guaranteeFee;
    const vatAmount = includeVat ? Math.round(directNoVat * 0.2) : 0;
    const hardFloor = directNoVat + vatAmount;
    const recommendedBid = Math.round(hardFloor * (1 + targetMarginPct / 100));
    const expectedVal = selectedTender?.expectedValue || 0;
    const stepValue = Math.round(expectedVal * ((selectedTender?.minStepPct || 0.5) / 100));
    const isBelowFloor = simulatedBid < hardFloor;
    const simulatedProfit = simulatedBid - hardFloor;
    const simulatedMarginPct = hardFloor > 0 ? Number(((simulatedProfit / hardFloor) * 100).toFixed(1)) : 0;
    const fitsExpectedBudget = expectedVal === 0 || hardFloor <= expectedVal;
    return { directNoVat, vatAmount, hardFloor, recommendedBid, stepValue, isBelowFloor, simulatedProfit, simulatedMarginPct, fitsExpectedBudget };
  }, [paperCost, ctpCost, inkCost, printPostpressCost, deliveryCost, platformFee, guaranteeFee, includeVat, targetMarginPct, simulatedBid, selectedTender]);

  const docsReadinessPct = useMemo(() => {
    const vals = Object.values(st17Checks);
    return Math.round((vals.filter(Boolean).length / vals.length) * 100);
  }, [st17Checks]);

  const filteredTenders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenders.filter(t => {
      if (platformFilter !== 'all' && t.platform !== platformFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (q) {
        return (
          t.title.toLowerCase().includes(q) ||
          t.organizer.toLowerCase().includes(q) ||
          t.prozorroId.toLowerCase().includes(q) ||
          t.cpvCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tenders, searchQuery, platformFilter, statusFilter]);

  // Handlers
  const handleToggleChecklist = (tenderId: string, key: keyof TenderItem['checklist']) => {
    setTenders(prev => prev.map(t => (t.id === tenderId ? { ...t, checklist: { ...t.checklist, [key]: !t.checklist[key] } } : t)));
  };

  const handleChangeTenderStatus = (tenderId: string, status: TenderStatus) => {
    const t = tenders.find(x => x.id === tenderId);
    setTenders(prev => prev.map(item => (item.id === tenderId ? { ...item, status } : item)));
    if (t) pushEvent(`Статус ${t.prozorroId} змінено на «${STATUS_META[status].label}»`, status === 'won' ? 'success' : 'info', tenderId);
  };

  const handleShipLineItem = (tenderId: string, lineId: string, delta: number) => {
    setTenders(prev =>
      prev.map(t => {
        if (t.id !== tenderId || !t.lineItems) return t;
        return {
          ...t,
          lineItems: t.lineItems.map(li =>
            li.id === lineId ? { ...li, shippedQty: Math.min(li.qty, Math.max(0, li.shippedQty + delta)) } : li
          )
        };
      })
    );
    pushEvent(`Оновлено часткове відвантаження по тендеру`, 'success', tenderId);
  };

  const handleSaveFloorToTender = () => {
    if (!selectedTender) return;
    setTenders(prev =>
      prev.map(t =>
        t.id === selectedTender.id
          ? {
              ...t,
              status: t.status === 'new' ? 'evaluating' : t.status,
              floorCalc: {
                paperCost, ctpAndPrepressCost: ctpCost, inkAndChemCost: inkCost,
                printAndPostpressCost: printPostpressCost, deliveryCost, platformFee, guaranteeFee,
                includeVat, targetMarginPct,
                floorPriceNoVat: floorMath.directNoVat,
                floorPriceWithVat: floorMath.hardFloor,
                recommendedBid: floorMath.recommendedBid
              }
            }
          : t
      )
    );
    pushEvent(`Зафіксовано «цінове дно» ${floorMath.hardFloor.toLocaleString('uk-UA')} ₴ для ${selectedTender.prozorroId}`, 'info', selectedTender.id);
    setFloorSavedToast(true);
    setTimeout(() => setFloorSavedToast(false), 2500);
  };

  const handleCreateTenderFromTz = () => {
    if (tzParsedItems.length === 0) return;
    const pid = tzProzorroId.trim() || `UA-2026-12-11-${Math.floor(100000 + Math.random() * 899999)}-a`;
    const newItem: TenderItem = {
      id: `tnd-${Date.now()}`,
      prozorroId: pid,
      platform: 'Prozorro',
      title: `Підбір за ТЗ (${tzParsedItems.length} поз.): ${tzParsedItems[0].name.slice(0, 55)}`,
      organizer: tzOrganizer.trim() || 'Замовник (підбір за ТЗ)',
      organizerEdrpou: '—',
      region: 'Вінницька область',
      cpvCode: '22000000-0',
      cpvName: 'Друкована продукція',
      expectedValue: tzTotals.bidTotal,
      minStepPct: 0.5,
      withVat: tzWithVat,
      quantityDesc: `${tzParsedItems.length} позицій · загалом ${tzParsedItems.reduce((s, i) => s + i.qty, 0).toLocaleString('uk-UA')} од.`,
      estimatedProdHours: Math.max(12, tzParsedItems.length * 10),
      submissionDeadline: '2026-12-18 18:00',
      auctionDate: '2026-12-19 11:00',
      deliveryDeadline: '2026-12-30',
      guaranteeRequired: false,
      guaranteeAmount: 0,
      status: 'preparing',
      notes: 'Сформовано автоматично через модуль «Підбір за ТЗ».',
      checklist: { paperInStock: true, formatFitsEquipment: true, deadlineRealistic: true, noDiscriminatoryReqs: true, paymentTermsSafe: true },
      floorCalc: {
        paperCost: Math.round(tzTotals.directCost * 0.45),
        ctpAndPrepressCost: Math.round(tzTotals.directCost * 0.08),
        inkAndChemCost: Math.round(tzTotals.directCost * 0.05),
        printAndPostpressCost: Math.round(tzTotals.directCost * 0.38),
        deliveryCost: Math.round(tzTotals.directCost * 0.04),
        platformFee: getProzorroPlatformFee(tzTotals.bidTotal),
        guaranteeFee: 0,
        includeVat: tzWithVat,
        targetMarginPct: tzMarginPct,
        floorPriceNoVat: tzTotals.directCost,
        floorPriceWithVat: tzTotals.hardFloor,
        recommendedBid: tzTotals.bidTotal
      },
      lineItems: tzParsedItems,
      prozorroUrl: `https://prozorro.gov.ua/tender/${pid}`,
      zakupivliUrl: `https://zakupivli.pro/gov/tenders/${pid}`
    };
    setTenders(prev => [newItem, ...prev]);
    setExpandedTenderId(newItem.id);
    setSelectedTenderId(newItem.id);
    pushEvent(`Створено тендер ${pid} із підбору за ТЗ (${tzParsedItems.length} поз., дно ${tzTotals.hardFloor.toLocaleString('uk-UA')} ₴)`, 'success', newItem.id);
    setActiveSubTab('register');
  };

  const handleTzFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (content.trim()) {
        setTzRawInput(content);
        setTzParsedItems(parseTenderSpecLines(content));
      }
    };
    reader.readAsText(file);
  };

  const handleFetchProzorroId = async () => {
    const cleanId = prozorroImportId.trim();
    if (!cleanId) return;
    setIsImporting(true);
    setImportStatusMsg('Пошук закупівлі у відкритому API Prozorro...');
    try {
      if (/^[a-f0-9]{32}$/i.test(cleanId)) {
        const res = await fetch(`https://public.api.openprocurement.org/api/2.5/tenders/${cleanId}`);
        if (res.ok) {
          const d = (await res.json())?.data;
          if (d) {
            setNewTenderForm(prev => ({
              ...prev,
              prozorroId: d.tenderID || cleanId,
              title: d.title || prev.title,
              organizer: d.procuringEntity?.name || prev.organizer,
              organizerEdrpou: d.procuringEntity?.identifier?.id || prev.organizerEdrpou,
              expectedValue: d.value?.amount || prev.expectedValue,
              cpvCode: d.items?.[0]?.classification?.id || prev.cpvCode
            }));
            setImportStatusMsg('Дані закупівлі завантажено з Prozorro API.');
            setIsImporting(false);
            return;
          }
        }
      }
      setNewTenderForm(prev => ({ ...prev, prozorroId: cleanId }));
      setImportStatusMsg('Ідентифікатор підставлено. Сформовано прямі посилання на Prozorro та Zakupivli.Pro.');
    } catch {
      setNewTenderForm(prev => ({ ...prev, prozorroId: cleanId }));
      setImportStatusMsg('Ідентифікатор підставлено (заповніть назву та очікувану вартість вручну).');
    } finally {
      setIsImporting(false);
    }
  };

  const handleAddTender = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenderForm.title.trim()) return;
    const pid = newTenderForm.prozorroId.trim() || `UA-2026-12-11-${Math.floor(100000 + Math.random() * 899999)}-a`;
    const cpvObj = PRINTING_CPV_CODES.find(c => c.code === newTenderForm.cpvCode);
    const created: TenderItem = {
      id: `tnd-${Date.now()}`,
      prozorroId: pid,
      platform: newTenderForm.platform,
      title: newTenderForm.title.trim(),
      organizer: newTenderForm.organizer.trim() || 'Замовник (уточнити)',
      organizerEdrpou: newTenderForm.organizerEdrpou.trim() || '—',
      region: newTenderForm.region,
      cpvCode: newTenderForm.cpvCode,
      cpvName: cpvObj ? cpvObj.name : 'Друкована продукція',
      expectedValue: Number(newTenderForm.expectedValue) || 0,
      minStepPct: Number(newTenderForm.minStepPct) || 0.5,
      withVat: true,
      quantityDesc: newTenderForm.quantityDesc.trim() || 'Згідно з ТЗ',
      estimatedProdHours: Number(newTenderForm.estimatedProdHours) || 16,
      submissionDeadline: newTenderForm.submissionDeadline,
      auctionDate: newTenderForm.auctionDate,
      deliveryDeadline: newTenderForm.deliveryDeadline,
      guaranteeRequired: newTenderForm.guaranteeRequired,
      guaranteeAmount: newTenderForm.guaranteeRequired ? Number(newTenderForm.guaranteeAmount) || 0 : 0,
      status: 'new',
      notes: newTenderForm.notes,
      checklist: { paperInStock: false, formatFitsEquipment: true, deadlineRealistic: true, noDiscriminatoryReqs: false, paymentTermsSafe: false },
      prozorroUrl: `https://prozorro.gov.ua/tender/${pid}`,
      zakupivliUrl: `https://zakupivli.pro/gov/tenders/${pid}`
    };
    setTenders(prev => [created, ...prev]);
    setExpandedTenderId(created.id);
    setSelectedTenderId(created.id);
    pushEvent(`Додано новий тендер ${pid} (${created.expectedValue.toLocaleString('uk-UA')} ₴)`, 'info', created.id);
    setShowAddTenderModal(false);
  };

  const handleTransferToProduction = (tender: TenderItem) => {
    const finalSum = tender.floorCalc?.recommendedBid || tender.expectedValue;
    const costSum = tender.floorCalc?.floorPriceWithVat || Math.round(finalSum * 0.72);
    addOrder({
      name: `[ТЕНДЕР ${tender.prozorroId}] ${tender.title.slice(0, 65)}`,
      clientId: clients && clients.length > 0 ? clients[0].id : '1',
      category: 'Журнали',
      quantity: tender.lineItems ? tender.lineItems.reduce((s, i) => s + i.qty, 0) : 1000,
      packingCount: 25,
      paperType: 'offset',
      colors: '4+4',
      isSamNaSebe: false,
      designCost: 0,
      margin: tender.floorCalc?.targetMarginPct || 25,
      machine: 'Heidelberg Speedmaster SM 74 (B2)',
      format: 'Згідно з ТЗ тендеру',
      physicalSheets: 2500,
      itemsPerSheet: 1,
      subtotal: costSum,
      marginAmount: Math.max(0, finalSum - costSum),
      finalPrice: finalSum,
      unitPrice: Number((finalSum / 1000).toFixed(2)),
      paymentStatus: 'unpaid',
      prepayment: 0,
      notes: `Тендер ${tender.platform} (${tender.prozorroId}). Замовник: ${tender.organizer} (ЄДРПОУ ${tender.organizerEdrpou}). Дедлайн поставки: ${tender.deliveryDeadline}. ${tender.quantityDesc}`
    });
    pushEvent(`Тендер ${tender.prozorroId} передано у виробництво (Угоди / Цех)`, 'success', tender.id);
    alert(`Тендер ${tender.prozorroId} передано у модуль «Виробництво / Угоди».`);
  };

  const handleExportPdf = (elementId: string, filename: string) => {
    const el = document.getElementById(elementId);
    if (!el) return;
    html2pdf()
      .set({ margin: [10, 10, 10, 10], filename, image: { type: 'jpeg', quality: 0.98 }, html2canvas: { scale: 2 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } })
      .from(el)
      .save();
  };

  const handleCopyReturnDemand = (g: TenderGuarantee) => {
    const letter = `ВИМОГА ПРО ПОВЕРНЕННЯ ЗАБЕЗПЕЧЕННЯ\nЗакупівля: ${g.prozorroId} (${g.tenderTitle})\nСума забезпечення: ${g.amount.toLocaleString('uk-UA')} ₴\n\nВідповідно до ч. 4 ст. 25 / ст. 27 Закону України «Про публічні закупівлі», просимо невідкладно повернути суму забезпечення у розмірі ${g.amount.toLocaleString('uk-UA')} ₴ на розрахунковий рахунок ТОВ «Едельвейс і К» у зв’язку з виконанням зобов’язань та спливом 5-денного строку (${g.returnDeadline}).`;
    navigator.clipboard?.writeText(letter);
    setCopiedDemandId(g.id);
    setTimeout(() => setCopiedDemandId(null), 2200);
  };

  return (
    <div style={{ width: '100%', padding: '14px 18px 36px 18px', boxSizing: 'border-box', backgroundColor: 'var(--bg-workspace)', color: 'var(--text-dark)' }}>
      {/* TOP BAR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', paddingBottom: '12px', marginBottom: '14px', borderBottom: '1px solid var(--border-light)' }}>
        <div>
          <h1 style={{ fontSize: '17px', fontWeight: 800, margin: 0, letterSpacing: '-0.2px' }}>
            Тендери та B2B-закупівлі (Prozorro / Zakupivli.Pro)
          </h1>
          <div style={{ fontSize: '11.5px', color: 'var(--text-medium)', marginTop: '2px' }}>
            Підбір за ТЗ · Контроль цінового дна · Пакет документів · Спліт-відвантаження · Гарантії
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setActiveSubTab('tz_matcher')}
            className="studio-tool-btn"
            style={{ height: '28px' }}
          >
            <Upload size={12} />
            <span>Підбір за ТЗ</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddTenderModal(true)}
            className="studio-tool-btn primary"
            style={{ height: '28px' }}
          >
            <Plus size={13} />
            <span>Додати тендер</span>
          </button>
        </div>
      </div>

      {/* ACTION-FIRST BLOCK ("ПОТРЕБУЄ ВАШОЇ ДІЇ" — EXACT B2B.VN.UA PATTERN) */}
      {urgentActions.length > 0 && (
        <div style={{ marginBottom: '16px' }}>
          <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-light)', marginBottom: '7px' }}>
            Потребує вашої дії · {urgentActions.length}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '10px' }}>
            {urgentActions.map(act => (
              <div
                key={act.id}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  borderTop: `3px solid ${act.accent === 'danger' ? 'var(--danger)' : 'var(--warning)'}`,
                  borderRadius: '3px',
                  padding: '11px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px'
                }}
              >
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-dark)' }}>{act.title}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-medium)' }}>{act.subtitle}</div>
                <div style={{ marginTop: '4px' }}>
                  <button type="button" onClick={act.onAction} className="studio-tool-btn primary" style={{ height: '24px', fontSize: '11px' }}>
                    {act.btnLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MONOCHROME SEGMENTED MODULE TABS */}
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', padding: '4px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', marginBottom: '14px' }}>
        {[
          { id: 'register', label: `Реєстр тендерів (${tenders.length})` },
          { id: 'tz_matcher', label: 'Підбір за ТЗ (Додаток 2)' },
          { id: 'floor', label: 'Цінове дно (Аукціон)' },
          { id: 'docs', label: `Пакет документів (${docsReadinessPct}%)` },
          { id: 'guarantees', label: `Гарантії та депозити (${guarantees.length})` }
        ].map(tab => {
          const act = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id as TenderTab)}
              style={{
                height: '28px',
                padding: '0 12px',
                borderRadius: '2px',
                border: act ? '1px solid var(--border-heavy)' : '1px solid transparent',
                backgroundColor: act ? 'var(--bg-active)' : 'transparent',
                color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                fontSize: '11.5px',
                fontWeight: act ? 700 : 500,
                cursor: 'pointer'
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* MAIN 2-COLUMN COMMERCIAL WORKSPACE (1.65fr MAIN + 330px RIGHT ACTIVITY RAIL) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.65fr) 320px', gap: '16px', alignItems: 'start' }}>
        {/* LEFT MAIN STAGE */}
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* =============================================================== */}
          {/* TAB 1: COMMERCIAL REGISTER WITH 5-SEGMENT EXPANDABLE ROWS       */}
          {/* =============================================================== */}
          {activeSubTab === 'register' && (
            <>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: '1 1 240px' }}>
                  <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-light)' }} />
                  <input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Пошук за UA-ID, замовником, CPV або назвою..."
                    style={{ width: '100%', paddingLeft: '30px', height: '30px' }}
                  />
                </div>
                <select value={platformFilter} onChange={e => setPlatformFilter(e.target.value as any)} style={{ width: '150px', height: '30px' }}>
                  <option value="all">Усі майданчики</option>
                  <option value="Prozorro">Prozorro</option>
                  <option value="Zakupivli.Pro">Zakupivli.Pro</option>
                  <option value="SmartTender">SmartTender</option>
                  <option value="E-Tender">E-Tender</option>
                </select>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)} style={{ width: '180px', height: '30px' }}>
                  <option value="all">Усі статуси</option>
                  {Object.entries(STATUS_META).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>

              <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', overflow: 'hidden' }}>
                {filteredTenders.map((tender, idx) => {
                  const isExp = expandedTenderId === tender.id;
                  const meta = STATUS_META[tender.status];
                  const pass = getWorkshopPassability(tender);
                  const totalQty = tender.lineItems ? tender.lineItems.reduce((s, i) => s + i.qty, 0) : 0;
                  const shippedQty = tender.lineItems ? tender.lineItems.reduce((s, i) => s + i.shippedQty, 0) : 0;

                  return (
                    <div key={tender.id} style={{ borderTop: idx > 0 ? '1px solid var(--border-light)' : 'none' }}>
                      {/* COMPACT CLICKABLE ROW (b2b.vn.ua CabinetOrderRow) */}
                      <button
                        type="button"
                        onClick={() => setExpandedTenderId(isExp ? null : tender.id)}
                        style={{
                          width: '100%',
                          padding: '11px 14px',
                          backgroundColor: isExp ? 'var(--bg-panel)' : 'transparent',
                          border: 'none',
                          display: 'grid',
                          gridTemplateColumns: '140px minmax(0, 1.4fr) 190px 115px 20px',
                          gap: '12px',
                          alignItems: 'center',
                          textAlign: 'left',
                          cursor: 'pointer',
                          color: 'var(--text-dark)'
                        }}
                      >
                        <div>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700 }}>{tender.prozorroId.slice(-11)}</div>
                          <div style={{ fontSize: '10px', color: 'var(--text-medium)', marginTop: '2px' }}>{tender.platform} · {tender.cpvCode}</div>
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '12.5px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {tender.organizer}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-medium)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '1px' }}>
                            {tender.title}
                          </div>
                          {tender.lineItems && (
                            <div style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', color: shippedQty === totalQty && totalQty > 0 ? 'var(--success)' : 'var(--text-light)', marginTop: '2px' }}>
                              Відвантажено: {shippedQty.toLocaleString('uk-UA')} з {totalQty.toLocaleString('uk-UA')} шт ({tender.lineItems.length} поз.)
                            </div>
                          )}
                        </div>

                        {/* 5-SEGMENT PROGRESS BAR */}
                        <div>
                          <div style={{ display: 'flex', gap: '3px', marginBottom: '4px' }}>
                            {[1, 2, 3, 4, 5].map(seg => {
                              const filled = meta.step >= seg;
                              const isCurrent = meta.step === seg;
                              return (
                                <span
                                  key={seg}
                                  style={{
                                    height: '5px',
                                    flex: 1,
                                    borderRadius: '1px',
                                    backgroundColor: filled
                                      ? isCurrent && seg < 5
                                        ? 'var(--warning)'
                                        : 'var(--text-dark)'
                                      : 'var(--border-light)'
                                  }}
                                />
                              );
                            })}
                          </div>
                          <div style={{ fontSize: '10.5px', color: 'var(--text-medium)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {meta.label}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                          <div style={{ fontSize: '12.5px', fontWeight: 800 }}>{tender.expectedValue.toLocaleString('uk-UA')} ₴</div>
                          <div style={{ fontSize: '10px', color: tender.floorCalc ? 'var(--danger)' : 'var(--text-light)' }}>
                            {tender.floorCalc ? `Дно: ${tender.floorCalc.floorPriceWithVat.toLocaleString('uk-UA')} ₴` : 'Дно не задано'}
                          </div>
                        </div>

                        <div style={{ color: 'var(--text-light)' }}>
                          {isExp ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </div>
                      </button>

                      {/* EXPANDED INLINE DETAIL PANEL */}
                      {isExp && (
                        <div style={{ padding: '12px 14px 14px 14px', borderTop: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-panel)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '8px', fontSize: '11px' }}>
                            <div style={{ padding: '6px 8px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '2px' }}>
                              <div style={{ color: 'var(--text-light)', fontSize: '9.5px', textTransform: 'uppercase' }}>Подача / Аукціон</div>
                              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, marginTop: '2px' }}>{tender.submissionDeadline}</div>
                            </div>
                            <div style={{ padding: '6px 8px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '2px' }}>
                              <div style={{ color: 'var(--text-light)', fontSize: '9.5px', textTransform: 'uppercase' }}>Поставка до</div>
                              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, marginTop: '2px' }}>{tender.deliveryDeadline}</div>
                            </div>
                            <div style={{ padding: '6px 8px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '2px' }}>
                              <div style={{ color: 'var(--text-light)', fontSize: '9.5px', textTransform: 'uppercase' }}>Прохідність цеху</div>
                              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, marginTop: '2px', color: pass.level === 'risk' ? 'var(--danger)' : pass.level === 'tight' ? 'var(--warning)' : 'var(--success)' }}>
                                {pass.label}
                              </div>
                            </div>
                            <div style={{ padding: '6px 8px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '2px' }}>
                              <div style={{ color: 'var(--text-light)', fontSize: '9.5px', textTransform: 'uppercase' }}>Статус процедури</div>
                              <select
                                value={tender.status}
                                onChange={e => handleChangeTenderStatus(tender.id, e.target.value as TenderStatus)}
                                style={{ marginTop: '2px', minHeight: '22px', padding: '1px 5px', fontSize: '11px' }}
                              >
                                {Object.entries(STATUS_META).map(([k, v]) => (
                                  <option key={k} value={k}>{v.label}</option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div style={{ fontSize: '11.5px', padding: '8px 10px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '2px' }}>
                            <strong>Специфікація ТЗ:</strong> {tender.quantityDesc}
                            {tender.notes && <div style={{ color: 'var(--text-medium)', marginTop: '3px' }}>{tender.notes}</div>}
                          </div>

                          {/* Line Items & Partial Shipment Controls */}
                          {tender.lineItems && tender.lineItems.length > 0 && (
                            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '2px', overflowX: 'auto' }}>
                              <table className="ios-table" style={{ width: '100%' }}>
                                <thead>
                                  <tr>
                                    <th>Позиція лоту</th>
                                    <th>Формат / Папір</th>
                                    <th style={{ textAlign: 'right' }}>Тираж</th>
                                    <th style={{ textAlign: 'right' }}>Відвантажено</th>
                                    <th style={{ textAlign: 'right' }}>Дія</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {tender.lineItems.map(li => (
                                    <tr key={li.id}>
                                      <td style={{ fontWeight: 600 }}>{li.name}</td>
                                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-medium)' }}>{li.format} · {li.paper}</td>
                                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{li.qty.toLocaleString('uk-UA')}</td>
                                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: li.shippedQty >= li.qty ? 'var(--success)' : 'var(--text-dark)' }}>
                                        {li.shippedQty.toLocaleString('uk-UA')} / {li.qty.toLocaleString('uk-UA')}
                                      </td>
                                      <td style={{ textAlign: 'right' }}>
                                        <button
                                          type="button"
                                          onClick={() => handleShipLineItem(tender.id, li.id, Math.min(li.qty - li.shippedQty, Math.max(100, Math.round(li.qty / 4))))}
                                          disabled={li.shippedQty >= li.qty}
                                          className="studio-tool-btn"
                                          style={{ height: '21px', fontSize: '10px' }}
                                        >
                                          + Відвантажити партію
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {/* Go / No-Go Checklist */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                            {[
                              { key: 'paperInStock', label: 'Папір у наявності' },
                              { key: 'formatFitsEquipment', label: 'Формат під Heidelberg B2' },
                              { key: 'deadlineRealistic', label: 'Реальні строки' },
                              { key: 'noDiscriminatoryReqs', label: 'Без дискримінації' },
                              { key: 'paymentTermsSafe', label: 'Безпечна оплата' }
                            ].map(c => {
                              const ok = tender.checklist[c.key as keyof TenderItem['checklist']];
                              return (
                                <button
                                  key={c.key}
                                  type="button"
                                  onClick={() => handleToggleChecklist(tender.id, c.key as keyof TenderItem['checklist'])}
                                  style={{
                                    height: '24px',
                                    padding: '0 8px',
                                    fontSize: '10.5px',
                                    fontWeight: ok ? 700 : 500,
                                    borderRadius: '2px',
                                    border: ok ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                                    backgroundColor: ok ? 'var(--bg-active)' : 'var(--bg-card)',
                                    color: ok ? 'var(--text-on-active)' : 'var(--text-medium)',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px'
                                  }}
                                >
                                  {ok && <Check size={11} />}
                                  <span>{c.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Row Action Buttons */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <a href={tender.prozorroUrl} target="_blank" rel="noreferrer" className="studio-tool-btn" style={{ textDecoration: 'none' }}>
                                <ExternalLink size={11} />
                                <span>Prozorro</span>
                              </a>
                              <a href={tender.zakupivliUrl} target="_blank" rel="noreferrer" className="studio-tool-btn" style={{ textDecoration: 'none' }}>
                                <ExternalLink size={11} />
                                <span>Zakupivli.Pro</span>
                              </a>
                            </div>

                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => { setSelectedTenderId(tender.id); setActiveSubTab('floor'); }}
                                className="studio-tool-btn primary"
                              >
                                <ShieldAlert size={12} />
                                <span>Цінове дно</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => { setSelectedTenderId(tender.id); setActiveSubTab('docs'); }}
                                className="studio-tool-btn"
                              >
                                <FileText size={12} />
                                <span>Документи</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTransferToProduction(tender)}
                                className="studio-tool-btn"
                              >
                                <ArrowRight size={12} />
                                <span>В Угоди / Цех</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* =============================================================== */}
          {/* TAB 2: ПІДБІР ЗА ТЗ (B2B.VN.UA /TENDERS AUTO-MATCHER)           */}
          {/* =============================================================== */}
          {activeSubTab === 'tz_matcher' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 800 }}>Автоматичний підбір та розрахунок за ТЗ тендеру (Додаток 2)</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-medium)' }}>Вставте список позицій із Prozorro / Zakupivli.Pro або завантажте файл `.txt / .csv` — система розрахує собівартість, цінове дно та ставку по кожній позиції</div>
                  </div>
                  <label className="studio-tool-btn" style={{ cursor: 'pointer' }}>
                    <Upload size={12} />
                    <span>Завантажити файл ТЗ</span>
                    <input type="file" accept=".txt,.csv" onChange={handleTzFileUpload} style={{ display: 'none' }} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '8px' }}>
                  <div>
                    <label style={{ fontSize: '10.5px', color: 'var(--text-medium)', display: 'block', marginBottom: '2px' }}>Організатор торгів</label>
                    <input value={tzOrganizer} onChange={e => setTzOrganizer(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: '10.5px', color: 'var(--text-medium)', display: 'block', marginBottom: '2px' }}>Ідентифікатор Prozorro (UA-ID)</label>
                    <input value={tzProzorroId} onChange={e => setTzProzorroId(e.target.value)} style={{ fontFamily: 'var(--font-mono)' }} />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '10.5px', color: 'var(--text-medium)', display: 'block', marginBottom: '2px' }}>Специфікація позицій (1 рядок = 1 виріб)</label>
                  <textarea rows={4} value={tzRawInput} onChange={e => setTzRawInput(e.target.value)} style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px' }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <span>Маржа (%):</span>
                      <input type="number" min={5} max={100} value={tzMarginPct} onChange={e => setTzMarginPct(Math.max(0, Number(e.target.value) || 0))} style={{ width: '64px', fontFamily: 'var(--font-mono)' }} />
                    </label>
                    <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                      <input type="checkbox" checked={tzWithVat} onChange={e => setTzWithVat(e.target.checked)} />
                      <span>ПДВ 20%</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTzParsedItems(parseTenderSpecLines(tzRawInput))}
                    className="studio-tool-btn primary"
                    style={{ height: '28px' }}
                  >
                    <RefreshCw size={12} />
                    <span>Розібрати та прорахувати ТЗ</span>
                  </button>
                </div>
              </div>

              {/* Parsed Multi-Line Specification Table */}
              <div id="tz-proposal-pdf" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-panel)', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 700 }}>
                    Результат підбору ({tzParsedItems.length} позицій) · {tzOrganizer}
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={() => handleExportPdf('tz-proposal-pdf', `TZ_Proposal_${tzProzorroId}.pdf`)} className="studio-tool-btn">
                      <Download size={12} />
                      <span>Кошторис PDF</span>
                    </button>
                    <button type="button" onClick={handleCreateTenderFromTz} className="studio-tool-btn primary">
                      <Check size={12} />
                      <span>Створити тендер із підбору</span>
                    </button>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table className="ios-table" style={{ width: '100%' }}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Позиція з ТЗ</th>
                        <th>Формат / Папір</th>
                        <th style={{ textAlign: 'right' }}>Тираж</th>
                        <th style={{ textAlign: 'right' }}>Собів. / од.</th>
                        <th style={{ textAlign: 'right' }}>Ставка / од.</th>
                        <th style={{ textAlign: 'right' }}>Сума (₴)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tzParsedItems.map((item, i) => {
                        const rowBidUnit = Number((item.unitCost * (tzWithVat ? 1.2 : 1) * (1 + tzMarginPct / 100)).toFixed(2));
                        const rowBidTotal = Math.round(rowBidUnit * item.qty);
                        return (
                          <tr key={item.id}>
                            <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-light)' }}>{i + 1}</td>
                            <td style={{ fontWeight: 600 }}>{item.name}</td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-medium)' }}>{item.format} · {item.paper}</td>
                            <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{item.qty.toLocaleString('uk-UA')}</td>
                            <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-medium)' }}>{item.unitCost.toFixed(2)} ₴</td>
                            <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{rowBidUnit.toFixed(2)} ₴</td>
                            <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800 }}>{rowBidTotal.toLocaleString('uk-UA')} ₴</td>
                          </tr>
                        );
                      })}
                      <tr style={{ backgroundColor: 'var(--bg-panel)' }}>
                        <td colSpan={6} style={{ textAlign: 'right', fontWeight: 700, color: 'var(--danger)' }}>
                          ЦІНОВЕ ДНО ЛОТУ (0% прибутку{tzWithVat ? ', з ПДВ' : ''}):
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--danger)' }}>
                          {tzTotals.hardFloor.toLocaleString('uk-UA')} ₴
                        </td>
                      </tr>
                      <tr style={{ backgroundColor: 'var(--bg-active)', color: 'var(--text-on-active)' }}>
                        <td colSpan={6} style={{ textAlign: 'right', fontWeight: 800, color: 'var(--text-on-active)' }}>
                          РЕКОМЕНДОВАНА ПРОПОЗИЦІЯ (+{tzMarginPct}% маржа):
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--text-on-active)' }}>
                          {tzTotals.bidTotal.toLocaleString('uk-UA')} ₴
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 3: FLOOR PRICE & AUCTION LOSS PROTECTION SHIELD             */}
          {/* =============================================================== */}
          {activeSubTab === 'floor' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 800 }}>Калькулятор «Цінового дна» та симулятор аукціону</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-medium)' }}>Математичний поріг беззбитковості для обраного лоту</div>
                  </div>
                  <select value={selectedTender?.id || ''} onChange={e => setSelectedTenderId(e.target.value)} style={{ maxWidth: '280px' }}>
                    {tenders.map(t => (
                      <option key={t.id} value={t.id}>{t.prozorroId} — {t.organizer.slice(0, 26)}</option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
                  {[
                    { label: 'Папір + приладка (₴)', val: paperCost, set: setPaperCost },
                    { label: 'CTP-пластини та препрес (₴)', val: ctpCost, set: setCtpCost },
                    { label: 'Фарба, хімія, клей (₴)', val: inkCost, set: setInkCost },
                    { label: 'Друк + післядрук (₴)', val: printPostpressCost, set: setPrintPostpressCost },
                    { label: 'Доставка / пакування (₴)', val: deliveryCost, set: setDeliveryCost },
                    { label: 'Комісія банку за БГ (₴)', val: guaranteeFee, set: setGuaranteeFee }
                  ].map(f => (
                    <div key={f.label}>
                      <label style={{ fontSize: '10.5px', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>{f.label}</label>
                      <input type="number" min={0} value={f.val} onChange={e => f.set(Math.max(0, Number(e.target.value) || 0))} style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }} />
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '8px 10px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-subtle)', borderRadius: '2px', fontSize: '11.5px' }}>
                  <span>Комісія майданчика (КМУ №166): <strong style={{ fontFamily: 'var(--font-mono)' }}>{platformFee} ₴</strong></span>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: 600 }}>
                    <input type="checkbox" checked={includeVat} onChange={e => setIncludeVat(e.target.checked)} />
                    <span>ПДВ 20% ({floorMath.vatAmount.toLocaleString('uk-UA')} ₴)</span>
                  </label>
                </div>

                {/* Hard Floor + Simulator Split */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div style={{ padding: '12px 14px', border: '1.5px solid var(--danger)', borderRadius: '2px', backgroundColor: 'var(--bg-panel)' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--danger)' }}>
                      Червона лінія · Цінове дно (0% прибутку)
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '24px', fontWeight: 800, color: 'var(--danger)', margin: '4px 0' }}>
                      {floorMath.hardFloor.toLocaleString('uk-UA')} ₴
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-medium)' }}>
                      Рекомендована ставка (+{targetMarginPct}%): <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>{floorMath.recommendedBid.toLocaleString('uk-UA')} ₴</strong>
                    </div>
                    {!floorMath.fitsExpectedBudget && (
                      <div style={{ marginTop: '6px', fontSize: '11px', fontWeight: 700, color: 'var(--danger)' }}>
                        Очікуваний бюджет ({selectedTender?.expectedValue.toLocaleString('uk-UA')} ₴) нижчий за собівартість (No-Go).
                      </div>
                    )}
                  </div>

                  <div style={{ padding: '12px 14px', border: '1px solid var(--border-heavy)', borderRadius: '2px', backgroundColor: 'var(--bg-panel)' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-medium)', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' }}>
                      <TrendingDown size={13} />
                      <span>Перевірка ставки раунду (₴)</span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                      <input
                        type="number"
                        value={simulatedBid}
                        onChange={e => setSimulatedBid(Math.max(0, Number(e.target.value) || 0))}
                        style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '14px' }}
                      />
                      <button
                        type="button"
                        onClick={() => setSimulatedBid(prev => Math.max(0, prev - Math.max(1000, floorMath.stepValue)))}
                        className="studio-tool-btn"
                      >
                        -1 крок
                      </button>
                    </div>
                    {floorMath.isBelowFloor ? (
                      <div style={{ padding: '7px 9px', borderRadius: '2px', backgroundColor: 'var(--danger)', color: '#ffffff', fontSize: '11px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Lock size={13} />
                        <span>ЗАБОРОНЕНО: збиток {floorMath.simulatedProfit.toLocaleString('uk-UA')} ₴ ({floorMath.simulatedMarginPct}%)</span>
                      </div>
                    ) : (
                      <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--success)' }}>
                        Безпечна ставка · Прибуток: +{floorMath.simulatedProfit.toLocaleString('uk-UA')} ₴ (+{floorMath.simulatedMarginPct}%)
                      </div>
                    )}
                  </div>
                </div>

                <button type="button" onClick={handleSaveFloorToTender} className="studio-tool-btn primary" style={{ height: '32px', justifyContent: 'center' }}>
                  {floorSavedToast ? <Check size={14} /> : <Lock size={13} />}
                  <span>{floorSavedToast ? 'Цінове дно зафіксовано в картці тендеру' : 'Зафіксувати «Цінове дно» в картці тендеру'}</span>
                </button>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: DOCUMENT PACKAGE (1.3)                                   */}
          {/* =============================================================== */}
          {activeSubTab === 'docs' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 800 }}>Обов’язковий пакет учасника (ст. 17 + МТБ + Штат + Аналоги)</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-medium)' }}>Готовність пакету: <strong style={{ fontFamily: 'var(--font-mono)' }}>{docsReadinessPct}%</strong></div>
                  </div>
                  <button type="button" onClick={() => handleExportPdf('tender-mtb-printable', 'Dovidka_MTB_Shtat_Edelveis.pdf')} className="studio-tool-btn primary">
                    <Download size={12} />
                    <span>Експорт МТБ + Штат (PDF)</span>
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '6px' }}>
                  {[
                    { key: 'edr', label: 'Витяг з ЄДР' },
                    { key: 'pdv', label: 'Витяг платника ПДВ' },
                    { key: 'statut', label: 'Статут та наказ директора' },
                    { key: 'st17', label: 'Довідка за ст. 17 Закону' },
                    { key: 'noRussia', label: 'Відсутність зв’язків з рф/рб' },
                    { key: 'mtb', label: 'Довідка про МТБ' },
                    { key: 'staff', label: 'Довідка про кваліфікацію' },
                    { key: 'analog', label: 'Аналогічні договори + акти' },
                    { key: 'certs', label: 'Сертифікати на папір/фарби' },
                    { key: 'kep', label: 'Накладено КЕП директора' }
                  ].map(item => (
                    <label
                      key={item.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '7px',
                        padding: '6px 9px',
                        borderRadius: '2px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: st17Checks[item.key] ? 'var(--bg-panel)' : 'transparent',
                        fontSize: '11.5px',
                        fontWeight: st17Checks[item.key] ? 700 : 500,
                        cursor: 'pointer'
                      }}
                    >
                      <input type="checkbox" checked={st17Checks[item.key]} onChange={() => setSt17Checks(p => ({ ...p, [item.key]: !p[item.key] }))} />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Certificates */}
              <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', overflowX: 'auto' }}>
                <div style={{ padding: '9px 14px', backgroundColor: 'var(--bg-panel)', borderBottom: '1px solid var(--border-light)', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-medium)' }}>
                  Чинні сертифікати якості (папір, фарби, ISO)
                </div>
                <table className="ios-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Документ</th>
                      <th>Файл</th>
                      <th>Дійсний до</th>
                    </tr>
                  </thead>
                  <tbody>
                    {certificates.map(c => (
                      <tr key={c.id}>
                        <td style={{ fontWeight: 600 }}>{c.name}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-medium)' }}>{c.fileName}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{c.validUntil}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Printable MTB + Staff */}
              <div id="tender-mtb-printable" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '12px' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 800, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Layers size={13} />
                    <span>Довідка про МТБ (Обладнання цеху)</span>
                  </div>
                  <table className="ios-table" style={{ width: '100%' }}>
                    <tbody>
                      {INITIAL_EQUIPMENT.map(eq => (
                        <tr key={eq.id}>
                          <td><strong>{eq.name}</strong><div style={{ fontSize: '10px', color: 'var(--text-medium)' }}>{eq.type}</div></td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px' }}>{eq.format}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '12px' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 800, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Users size={13} />
                    <span>Кваліфікація працівників та стаж</span>
                  </div>
                  <table className="ios-table" style={{ width: '100%' }}>
                    <tbody>
                      {INITIAL_TENDER_STAFF.map(st => (
                        <tr key={st.id}>
                          <td><strong>{st.fullName}</strong><div style={{ fontSize: '10px', color: 'var(--text-medium)' }}>{st.position}</div></td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{st.experienceYears} р.</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Analog Contracts */}
              <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ padding: '9px 14px', backgroundColor: 'var(--bg-panel)', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-medium)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Briefcase size={13} />
                    <span>Реєстр аналогічних виконаних договорів (3 роки)</span>
                  </span>
                  <button type="button" onClick={() => setShowAddContract(!showAddContract)} className="studio-tool-btn">
                    <Plus size={12} />
                    <span>Додати</span>
                  </button>
                </div>

                {showAddContract && (
                  <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-light)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '6px' }}>
                    <input placeholder="№ договору" value={newContract.contractNumber} onChange={e => setNewContract({ ...newContract, contractNumber: e.target.value })} />
                    <input type="date" value={newContract.date} onChange={e => setNewContract({ ...newContract, date: e.target.value })} />
                    <input placeholder="Замовник" value={newContract.clientName} onChange={e => setNewContract({ ...newContract, clientName: e.target.value })} />
                    <input placeholder="Предмет" value={newContract.subject} onChange={e => setNewContract({ ...newContract, subject: e.target.value })} />
                    <input type="number" placeholder="Сума" value={newContract.amount} onChange={e => setNewContract({ ...newContract, amount: Number(e.target.value) })} />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newContract.clientName.trim()) return;
                        setAnalogContracts(prev => [{ ...newContract, id: `ac-${Date.now()}`, hasAct: true, hasReviewLetter: true }, ...prev]);
                        setShowAddContract(false);
                      }}
                      className="studio-tool-btn primary"
                    >
                      Зберегти
                    </button>
                  </div>
                )}

                <table className="ios-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>№ / Дата</th>
                      <th>Замовник</th>
                      <th>Предмет</th>
                      <th style={{ textAlign: 'right' }}>Сума</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analogContracts.map(c => (
                      <tr key={c.id}>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{c.contractNumber}<div style={{ color: 'var(--text-light)' }}>{c.date}</div></td>
                        <td style={{ fontWeight: 600 }}>{c.clientName}</td>
                        <td>{c.subject}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{c.amount.toLocaleString('uk-UA')} ₴</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 5: BANK GUARANTEES & PLATFORM DEPOSITS (1.7)                */}
          {/* =============================================================== */}
          {activeSubTab === 'guarantees' && (
            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-panel)', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Landmark size={14} />
                  <span>Банківські гарантії та депозити майданчиків</span>
                </span>
                <button type="button" onClick={() => setShowAddGuarantee(!showAddGuarantee)} className="studio-tool-btn primary">
                  <Plus size={12} />
                  <span>Додати запис</span>
                </button>
              </div>

              {showAddGuarantee && (
                <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-light)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '6px' }}>
                  <input placeholder="UA-ID тендеру" value={newGuarantee.prozorroId} onChange={e => setNewGuarantee({ ...newGuarantee, prozorroId: e.target.value })} />
                  <input placeholder="Призначення / Тендер" value={newGuarantee.tenderTitle} onChange={e => setNewGuarantee({ ...newGuarantee, tenderTitle: e.target.value })} />
                  <input type="number" placeholder="Сума (₴)" value={newGuarantee.amount} onChange={e => setNewGuarantee({ ...newGuarantee, amount: Number(e.target.value) })} />
                  <input type="date" value={newGuarantee.returnDeadline} onChange={e => setNewGuarantee({ ...newGuarantee, returnDeadline: e.target.value })} />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newGuarantee.tenderTitle.trim()) return;
                      setGuarantees(prev => [{ ...newGuarantee, id: `gr-${Date.now()}`, tenderId: `tnd-${Date.now()}`, status: 'active' }, ...prev]);
                      pushEvent(`Додано гарантію ${newGuarantee.amount.toLocaleString('uk-UA')} ₴ (${newGuarantee.prozorroId})`, 'info');
                      setShowAddGuarantee(false);
                    }}
                    className="studio-tool-btn primary"
                  >
                    Зберегти
                  </button>
                </div>
              )}

              <div style={{ overflowX: 'auto' }}>
                <table className="ios-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Тендер / Призначення</th>
                      <th style={{ textAlign: 'right' }}>Сума</th>
                      <th>Повернення до</th>
                      <th>Статус</th>
                      <th style={{ textAlign: 'right' }}>Дії</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guarantees.map(g => {
                      const isOverdue = g.status === 'overdue';
                      const isReturned = g.status === 'returned';
                      return (
                        <tr key={g.id}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{g.tenderTitle}</div>
                            <div style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-light)' }}>{g.prozorroId} · {g.bankOrProvider}</div>
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800 }}>{g.amount.toLocaleString('uk-UA')} ₴</td>
                          <td style={{ fontFamily: 'var(--font-mono)', color: isOverdue ? 'var(--danger)' : 'var(--text-dark)', fontWeight: isOverdue ? 700 : 500 }}>{g.returnDeadline}</td>
                          <td style={{ fontSize: '11px', fontWeight: 700, color: isOverdue ? 'var(--danger)' : isReturned ? 'var(--success)' : 'var(--warning)' }}>
                            {isOverdue ? 'Протерміновано' : isReturned ? 'Повернуто' : 'Активна'}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '4px' }}>
                              {isOverdue && (
                                <button type="button" onClick={() => handleCopyReturnDemand(g)} className="studio-tool-btn">
                                  <Copy size={11} />
                                  <span>{copiedDemandId === g.id ? 'Скопійовано' : 'Вимога'}</span>
                                </button>
                              )}
                              {!isReturned ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGuarantees(prev => prev.map(x => (x.id === g.id ? { ...x, status: 'returned' } : x)));
                                    pushEvent(`Повернуто заставу ${g.amount.toLocaleString('uk-UA')} ₴ (${g.prozorroId})`, 'success');
                                  }}
                                  className="studio-tool-btn"
                                >
                                  Повернуто
                                </button>
                              ) : (
                                <button type="button" onClick={() => setGuarantees(prev => prev.filter(x => x.id !== g.id))} className="studio-tool-btn">
                                  <Trash2 size={11} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT RAIL: LIVE EVENT FEED ("ЩО НОВОГО") + CPV QUICK LAUNCH + FEES */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '12px', position: 'sticky', top: '46px' }}>
          {/* LIVE ACTIVITY FEED (exact b2b.vn.ua "Що нового") */}
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ padding: '9px 12px', backgroundColor: 'var(--bg-panel)', borderBottom: '1px solid var(--border-light)', fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-light)' }}>
              Що нового (Журнал подій)
            </div>
            <div>
              {events.slice(0, 7).map((ev, i) => (
                <div
                  key={ev.id}
                  style={{
                    padding: '9px 12px',
                    borderTop: i > 0 ? '1px solid var(--border-subtle)' : 'none',
                    display: 'grid',
                    gridTemplateColumns: '8px 1fr',
                    gap: '9px',
                    fontSize: '11.5px'
                  }}
                >
                  <span
                    style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      marginTop: '5px',
                      backgroundColor: ev.severity === 'warning' ? 'var(--danger)' : ev.severity === 'success' ? 'var(--success)' : 'var(--text-dark)'
                    }}
                  />
                  <div>
                    <div style={{ color: 'var(--text-dark)', lineHeight: 1.35 }}>{ev.text}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--text-light)', marginTop: '2px' }}>{ev.timestamp}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CPV QUICK SEARCH LAUNCHER */}
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '10px 12px' }}>
            <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-light)', marginBottom: '8px' }}>
              Пошук лотів за CPV-кодами
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {PRINTING_CPV_CODES.map(c => (
                <div key={c.code} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', padding: '4px 6px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-subtle)', borderRadius: '2px', fontSize: '10.5px' }}>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{c.code}</strong>
                    <div style={{ fontSize: '9.5px', color: 'var(--text-medium)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                    <a href={c.prozorroSearch} target="_blank" rel="noreferrer" className="studio-tool-btn" style={{ height: '20px', padding: '0 5px', fontSize: '9.5px', textDecoration: 'none' }}>Prozorro</a>
                    <a href={c.zakupivliSearch} target="_blank" rel="noreferrer" className="studio-tool-btn" style={{ height: '20px', padding: '0 5px', fontSize: '9.5px', textDecoration: 'none' }}>ZP</a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* COMPACT KMU №166 FEE REFERENCE */}
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '3px', padding: '10px 12px', fontSize: '11px' }}>
            <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-light)', marginBottom: '6px' }}>
              Тарифи Zakupivli.Pro (КМУ №166)
            </div>
            {[
              ['до 50 тис. ₴', '17 – 119 ₴'],
              ['50 – 200 тис. ₴', '340 ₴'],
              ['200 тис. – 1 млн ₴', '510 ₴'],
              ['1 – 4 млн ₴', '1 700 ₴'],
              ['понад 4 млн ₴', '3 400 ₴']
            ].map(([r, v]) => (
              <div key={r} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <span style={{ color: 'var(--text-medium)' }}>{r}</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{v}</strong>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* ADD TENDER MODAL */}
      {showAddTenderModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-heavy)', borderRadius: '3px', width: '100%', maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto', padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid var(--border-light)' }}>
              <span style={{ fontSize: '14px', fontWeight: 800 }}>Додати тендер (Prozorro / Zakupivli.Pro)</span>
              <button type="button" onClick={() => setShowAddTenderModal(false)} className="studio-tool-btn"><X size={14} /></button>
            </div>

            <div style={{ padding: '10px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-light)', borderRadius: '2px', marginBottom: '12px' }}>
              <label style={{ fontSize: '10.5px', fontWeight: 700, display: 'block', marginBottom: '5px' }}>Імпорт за ID Prozorro (UA-2026-...):</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input value={prozorroImportId} onChange={e => setProzorroImportId(e.target.value)} placeholder="UA-2026-12-11-005412-a" style={{ fontFamily: 'var(--font-mono)' }} />
                <button type="button" onClick={handleFetchProzorroId} disabled={isImporting} className="studio-tool-btn primary">
                  {isImporting ? 'Пошук...' : 'Підтягнути'}
                </button>
              </div>
              {importStatusMsg && <div style={{ fontSize: '10.5px', color: 'var(--text-medium)', marginTop: '5px' }}>{importStatusMsg}</div>}
            </div>

            <form onSubmit={handleAddTender} style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <select value={newTenderForm.platform} onChange={e => setNewTenderForm({ ...newTenderForm, platform: e.target.value as TenderPlatform })}>
                  <option value="Prozorro">Prozorro</option>
                  <option value="Zakupivli.Pro">Zakupivli.Pro</option>
                  <option value="SmartTender">SmartTender</option>
                  <option value="E-Tender">E-Tender</option>
                </select>
                <select value={newTenderForm.cpvCode} onChange={e => setNewTenderForm({ ...newTenderForm, cpvCode: e.target.value })}>
                  {PRINTING_CPV_CODES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                </select>
              </div>
              <input required placeholder="Назва закупівлі *" value={newTenderForm.title} onChange={e => setNewTenderForm({ ...newTenderForm, title: e.target.value })} />
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '8px' }}>
                <input placeholder="Організатор" value={newTenderForm.organizer} onChange={e => setNewTenderForm({ ...newTenderForm, organizer: e.target.value })} />
                <input placeholder="ЄДРПОУ" value={newTenderForm.organizerEdrpou} onChange={e => setNewTenderForm({ ...newTenderForm, organizerEdrpou: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input type="number" placeholder="Очікувана вартість (₴)" value={newTenderForm.expectedValue} onChange={e => setNewTenderForm({ ...newTenderForm, expectedValue: Number(e.target.value) })} />
                <input type="date" value={newTenderForm.deliveryDeadline} onChange={e => setNewTenderForm({ ...newTenderForm, deliveryDeadline: e.target.value })} />
              </div>
              <input placeholder="Специфікація (тираж, формат, папір)" value={newTenderForm.quantityDesc} onChange={e => setNewTenderForm({ ...newTenderForm, quantityDesc: e.target.value })} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" onClick={() => setShowAddTenderModal(false)} className="studio-tool-btn">Скасувати</button>
                <button type="submit" className="studio-tool-btn primary">Зберегти тендер</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

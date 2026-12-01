import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import html2pdf from 'html2pdf.js';
import {
  Gavel,
  Search,
  Plus,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  FileText,
  Landmark,
  BookOpen,
  CheckCircle2,
  Download,
  Copy,
  Check,
  TrendingDown,
  Lock,
  Layers,
  Users,
  Briefcase,
  FileSpreadsheet,
  Send,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Trash2,
  X
} from 'lucide-react';
import {
  type TenderItem,
  type TenderPlatform,
  type TenderStatus,
  type TenderCertificate,
  type TenderAnalogContract,
  type TenderGuarantee,
  PRINTING_CPV_CODES,
  INITIAL_TENDERS,
  INITIAL_CERTIFICATES,
  INITIAL_EQUIPMENT,
  INITIAL_TENDER_STAFF,
  INITIAL_ANALOG_CONTRACTS,
  INITIAL_GUARANTEES,
  getProzorroPlatformFee
} from '../data/tendersData';

type TenderTab = 'monitoring' | 'floor' | 'docs' | 'guarantees' | 'kp' | 'guide';

const STATUS_META: Record<TenderStatus, { label: string; bg: string; color: string; border: string }> = {
  new: { label: 'Новий лот', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  evaluating: { label: 'Оцінка ТЗ / Дно', bg: '#fefce8', color: '#a16207', border: '#fef08a' },
  preparing: { label: 'Збірка документів', bg: '#f3e8ff', color: '#7e22ce', border: '#e9d5ff' },
  submitted: { label: 'Подано на торги', bg: '#ecfeff', color: '#0e7490', border: '#a5f3fc' },
  auction: { label: 'Йде аукціон', bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
  qualification: { label: 'Кваліфікація', bg: '#eef2ff', color: '#4338ca', border: '#c7d2fe' },
  won: { label: 'Виграно / Договір', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
  lost: { label: 'Програно', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  skipped: { label: 'Пропущено (No-Go)', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' }
};

export const Tenders: React.FC = () => {
  const { orders, clients, addOrder, theme } = useApp();
  const isDark = theme === 'dark';

  const [activeSubTab, setActiveSubTab] = useState<TenderTab>('monitoring');

  // Persisted State
  const [tenders, setTenders] = useState<TenderItem[]>(() => {
    try {
      const saved = localStorage.getItem('crm_tenders_list_v1');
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

  useEffect(() => {
    localStorage.setItem('crm_tenders_list_v1', JSON.stringify(tenders));
  }, [tenders]);

  useEffect(() => {
    localStorage.setItem('crm_tenders_contracts_v1', JSON.stringify(analogContracts));
  }, [analogContracts]);

  useEffect(() => {
    localStorage.setItem('crm_tenders_guarantees_v1', JSON.stringify(guarantees));
  }, [guarantees]);

  // Selected tender for Floor Price & Docs tabs
  const [selectedTenderId, setSelectedTenderId] = useState<string>(tenders[0]?.id || '');
  const selectedTender = useMemo(
    () => tenders.find(t => t.id === selectedTenderId) || tenders[0],
    [tenders, selectedTenderId]
  );

  // Filters for Tab 1 (Monitoring)
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | TenderPlatform>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TenderStatus>('all');
  const [showAddTenderModal, setShowAddTenderModal] = useState(false);
  const [prozorroImportId, setProzorroImportId] = useState('');
  const [importStatusMsg, setImportStatusMsg] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // New Tender Manual Form
  const [newTenderForm, setNewTenderForm] = useState({
    prozorroId: '',
    platform: 'Prozorro' as TenderPlatform,
    title: '',
    organizer: '',
    organizerEdrpou: '',
    region: 'Вінницька область',
    cpvCode: '22110000-4',
    expectedValue: 150000,
    minStepPct: 0.5,
    quantityDesc: '',
    estimatedProdHours: 24,
    submissionDeadline: '2026-12-15 18:00',
    auctionDate: '2026-12-16 11:00',
    deliveryDeadline: '2026-12-30',
    guaranteeRequired: false,
    guaranteeAmount: 0,
    notes: ''
  });

  // Tab 2: Floor Price Calculator State (synced with selectedTender)
  const [paperCost, setPaperCost] = useState<number>(78400);
  const [ctpCost, setCtpCost] = useState<number>(6200);
  const [inkCost, setInkCost] = useState<number>(4800);
  const [printPostpressCost, setPrintPostpressCost] = useState<number>(68500);
  const [deliveryCost, setDeliveryCost] = useState<number>(3500);
  const [guaranteeFee, setGuaranteeFee] = useState<number>(1800);
  const [includeVat, setIncludeVat] = useState<boolean>(true);
  const [targetMarginPct, setTargetMarginPct] = useState<number>(25);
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
      const estDirect = Math.round(selectedTender.expectedValue * 0.58);
      setPaperCost(Math.round(estDirect * 0.45));
      setCtpCost(Math.round(estDirect * 0.05));
      setInkCost(Math.round(estDirect * 0.04));
      setPrintPostpressCost(Math.round(estDirect * 0.42));
      setDeliveryCost(Math.round(estDirect * 0.04));
      setGuaranteeFee(selectedTender.guaranteeRequired ? Math.max(1500, Math.round(selectedTender.guaranteeAmount * 0.2)) : 0);
      setIncludeVat(selectedTender.withVat);
      setTargetMarginPct(25);
      setSimulatedBid(Math.round(selectedTender.expectedValue * 0.9));
    }
  }, [selectedTender?.id]);

  // Tab 3: Docs Checklist & Add Analog Contract
  const [st17Checks, setSt17Checks] = useState<Record<string, boolean>>({
    edr: true,
    pdv: true,
    statut: true,
    st17: true,
    noRussia: true,
    mtb: true,
    staff: true,
    analog: true,
    certs: true,
    kep: false
  });
  const [showAddContract, setShowAddContract] = useState(false);
  const [newContract, setNewContract] = useState({
    contractNumber: '',
    date: new Date().toISOString().split('T')[0],
    clientName: '',
    clientEdrpou: '',
    subject: '',
    amount: 100000
  });

  // Tab 4: Add Guarantee Form
  const [showAddGuarantee, setShowAddGuarantee] = useState(false);
  const [newGuarantee, setNewGuarantee] = useState({
    prozorroId: '',
    tenderTitle: '',
    platform: 'Prozorro' as TenderPlatform,
    type: 'bid_guarantee' as TenderGuarantee['type'],
    bankOrProvider: 'АТ КБ «ПриватБанк» (Електронна БГ з КЕП)',
    amount: 5000,
    commissionCost: 1500,
    issueDate: new Date().toISOString().split('T')[0],
    returnDeadline: '2026-12-30',
    notes: ''
  });

  // Tab 5: Commercial Proposal (КП) Generator State
  const [kpClientName, setKpClientName] = useState('ПрАТ «МХП» (Тендерний відділ)');
  const [kpProductTitle, setKpProductTitle] = useState('Корпоративний журнал А4, 48 стор. + обкладинка');
  const [kpSpecs, setKpSpecs] = useState('Формат А4 (210×297 мм), блок крейда 130 г/м² (4+4), обкладинка 250 г/м² (4+4) + матова ламінація, скріплення КБС');
  const [kpBaseUnitCost1000, setKpBaseUnitCost1000] = useState<number>(68);
  const [kpMarginPct, setKpMarginPct] = useState<number>(28);
  const [kpDeliveryDays, setKpDeliveryDays] = useState<number>(7);
  const [kpPaymentTerms, setKpPaymentTerms] = useState('50% передоплата / 50% по факту відвантаження (з ПДВ 20%)');
  const [kpCopied, setKpCopied] = useState(false);
  const [kpLinkCopied, setKpLinkCopied] = useState(false);

  // Workshop Load Analysis (real-time from CRM orders!)
  const activeOrdersInShop = useMemo(
    () => (orders || []).filter(o => o.status !== 'ready'),
    [orders]
  );
  const currentShopLoadHours = useMemo(() => {
    return activeOrdersInShop.reduce((acc, o) => {
      const qtyFactor = Math.max(2, Math.round((o.quantity || 100) / 250));
      return acc + Math.min(24, qtyFactor);
    }, 0);
  }, [activeOrdersInShop]);

  const getWorkshopPassability = (tender: TenderItem) => {
    const today = new Date();
    const delivery = new Date(tender.deliveryDeadline);
    const daysLeft = Math.max(1, Math.ceil((delivery.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
    // Assuming 1 shift = 8 productive hours/day, 5 working days/week (~5.7 hrs/calendar day)
    const availableHours = Math.round(daysLeft * 5.7);
    const totalNeeded = currentShopLoadHours + tender.estimatedProdHours;
    const utilizationPct = Math.round((totalNeeded / Math.max(1, availableHours)) * 100);

    if (utilizationPct <= 75) {
      return {
        level: 'green' as const,
        label: 'Цех проходить вільно',
        detail: `Завантаження ${utilizationPct}% (${daysLeft} дн. до здачі)`,
        bg: '#f0fdf4',
        color: '#15803d',
        border: '#86efac'
      };
    }
    if (utilizationPct <= 105) {
      return {
        level: 'yellow' as const,
        label: 'Щільний графік (2-га зміна)',
        detail: `Завантаження ${utilizationPct}% (${daysLeft} дн. до здачі)`,
        bg: '#fefce8',
        color: '#a16207',
        border: '#fde047'
      };
    }
    return {
      level: 'red' as const,
      label: 'Ризик зриву терміну!',
      detail: `Перевантаження ${utilizationPct}% (${daysLeft} дн.)`,
      bg: '#fef2f2',
      color: '#b91c1c',
      border: '#fca5a5'
    };
  };

  // Floor Price Computations
  const platformFee = useMemo(
    () => getProzorroPlatformFee(selectedTender?.expectedValue || 200000),
    [selectedTender?.expectedValue]
  );

  const floorMath = useMemo(() => {
    const directNoVat =
      paperCost +
      ctpCost +
      inkCost +
      printPostpressCost +
      deliveryCost +
      platformFee +
      guaranteeFee;
    const vatAmount = includeVat ? Math.round(directNoVat * 0.2) : 0;
    const hardFloor = directNoVat + vatAmount;
    const recommendedBid = Math.round(hardFloor * (1 + targetMarginPct / 100));
    const expectedVal = selectedTender?.expectedValue || 0;
    const stepValue = Math.round(expectedVal * ((selectedTender?.minStepPct || 0.5) / 100));

    const isBelowFloor = simulatedBid < hardFloor;
    const simulatedProfit = simulatedBid - hardFloor;
    const simulatedMarginPct = hardFloor > 0 ? Number(((simulatedProfit / hardFloor) * 100).toFixed(1)) : 0;
    const fitsExpectedBudget = expectedVal === 0 || hardFloor <= expectedVal;

    return {
      directNoVat,
      vatAmount,
      hardFloor,
      recommendedBid,
      stepValue,
      isBelowFloor,
      simulatedProfit,
      simulatedMarginPct,
      fitsExpectedBudget
    };
  }, [
    paperCost,
    ctpCost,
    inkCost,
    printPostpressCost,
    deliveryCost,
    platformFee,
    guaranteeFee,
    includeVat,
    targetMarginPct,
    simulatedBid,
    selectedTender
  ]);

  // KPI Metrics
  const kpiStats = useMemo(() => {
    const active = tenders.filter(t => !['won', 'lost', 'skipped'].includes(t.status));
    const activeSum = active.reduce((s, t) => s + t.expectedValue, 0);
    const won = tenders.filter(t => t.status === 'won');
    const wonSum = won.reduce((s, t) => s + t.expectedValue, 0);
    const frozenGuarantees = guarantees
      .filter(g => g.status === 'active' || g.status === 'pending_return' || g.status === 'overdue')
      .reduce((s, g) => s + g.amount, 0);
    const overdueGuarantees = guarantees.filter(g => g.status === 'overdue').length;
    return { activeCount: active.length, activeSum, wonCount: won.length, wonSum, frozenGuarantees, overdueGuarantees };
  }, [tenders, guarantees]);

  // Filtered Tenders List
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
    setTenders(prev =>
      prev.map(t =>
        t.id === tenderId
          ? { ...t, checklist: { ...t.checklist, [key]: !t.checklist[key] } }
          : t
      )
    );
  };

  const handleChangeTenderStatus = (tenderId: string, status: TenderStatus) => {
    setTenders(prev => prev.map(t => (t.id === tenderId ? { ...t, status } : t)));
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
                paperCost,
                ctpAndPrepressCost: ctpCost,
                inkAndChemCost: inkCost,
                printAndPostpressCost: printPostpressCost,
                deliveryCost,
                platformFee,
                guaranteeFee,
                includeVat,
                targetMarginPct,
                floorPriceNoVat: floorMath.directNoVat,
                floorPriceWithVat: floorMath.hardFloor,
                recommendedBid: floorMath.recommendedBid
              }
            }
          : t
      )
    );
    setFloorSavedToast(true);
    setTimeout(() => setFloorSavedToast(false), 3000);
  };

  const handleFetchProzorroId = async () => {
    const cleanId = prozorroImportId.trim();
    if (!cleanId) return;
    setIsImporting(true);
    setImportStatusMsg('Пошук закупівлі у відкритому API Prozorro...');
    try {
      // Attempt public OpenProcurement lookup if user passes 32-char hash or UA-ID
      const isHash = /^[a-f0-9]{32}$/i.test(cleanId);
      if (isHash) {
        const res = await fetch(`https://public.api.openprocurement.org/api/2.5/tenders/${cleanId}`);
        if (res.ok) {
          const json = await res.json();
          const d = json.data;
          if (d) {
            setNewTenderForm(prev => ({
              ...prev,
              prozorroId: d.tenderID || cleanId,
              title: d.title || prev.title,
              organizer: d.procuringEntity?.name || prev.organizer,
              organizerEdrpou: d.procuringEntity?.identifier?.id || prev.organizerEdrpou,
              expectedValue: d.value?.amount || prev.expectedValue,
              cpvCode: d.items?.[0]?.classification?.id || prev.cpvCode,
              submissionDeadline: d.tenderPeriod?.endDate ? d.tenderPeriod.endDate.slice(0, 16).replace('T', ' ') : prev.submissionDeadline
            }));
            setImportStatusMsg('✅ Дані закупівлі успішно завантажено з Prozorro API!');
            setIsImporting(false);
            return;
          }
        }
      }
      // Standard UA-ID autofill with direct links
      setNewTenderForm(prev => ({
        ...prev,
        prozorroId: cleanId
      }));
      setImportStatusMsg('✅ Номер тендеру підставлено! Автоматично сформовано прямі посилання на Prozorro та Zakupivli.Pro.');
    } catch {
      setNewTenderForm(prev => ({ ...prev, prozorroId: cleanId }));
      setImportStatusMsg('ℹ️ Номер підставлено (браузер обмежив прямий API-запит). Заповніть назву та бюджет вручну.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleAddTender = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenderForm.title.trim()) return;
    const pid = newTenderForm.prozorroId.trim() || `UA-2026-12-01-${Math.floor(100000 + Math.random() * 899999)}-a`;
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
      quantityDesc: newTenderForm.quantityDesc.trim() || 'Уточнюється згідно з ТЗ',
      estimatedProdHours: Number(newTenderForm.estimatedProdHours) || 16,
      submissionDeadline: newTenderForm.submissionDeadline,
      auctionDate: newTenderForm.auctionDate,
      deliveryDeadline: newTenderForm.deliveryDeadline,
      guaranteeRequired: newTenderForm.guaranteeRequired,
      guaranteeAmount: newTenderForm.guaranteeRequired ? Number(newTenderForm.guaranteeAmount) || 0 : 0,
      status: 'new',
      notes: newTenderForm.notes,
      checklist: {
        paperInStock: false,
        formatFitsEquipment: true,
        deadlineRealistic: true,
        noDiscriminatoryReqs: false,
        paymentTermsSafe: false
      },
      prozorroUrl: `https://prozorro.gov.ua/tender/${pid}`,
      zakupivliUrl: `https://zakupivli.pro/gov/tenders/${pid}`
    };

    setTenders(prev => [created, ...prev]);
    setSelectedTenderId(created.id);
    setShowAddTenderModal(false);
    setProzorroImportId('');
    setImportStatusMsg(null);
    setNewTenderForm({
      prozorroId: '',
      platform: 'Prozorro',
      title: '',
      organizer: '',
      organizerEdrpou: '',
      region: 'Вінницька область',
      cpvCode: '22110000-4',
      expectedValue: 150000,
      minStepPct: 0.5,
      quantityDesc: '',
      estimatedProdHours: 24,
      submissionDeadline: '2026-12-15 18:00',
      auctionDate: '2026-12-16 11:00',
      deliveryDeadline: '2026-12-30',
      guaranteeRequired: false,
      guaranteeAmount: 0,
      notes: ''
    });
  };

  const handleTransferToProduction = (tender: TenderItem) => {
    const finalSum = tender.floorCalc?.recommendedBid || tender.expectedValue;
    const costSum = tender.floorCalc?.floorPriceWithVat || Math.round(finalSum * 0.72);
    addOrder({
      name: `[ТЕНДЕР ${tender.prozorroId}] ${tender.title.slice(0, 65)}`,
      clientId: clients && clients.length > 0 ? clients[0].id : '1',
      category: 'Журнали',
      quantity: 1000,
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
    alert(`Тендер ${tender.prozorroId} успішно передано у модуль «Угоди / Виробництво»!`);
  };

  const handleExportPdfElement = (elementId: string, filename: string) => {
    const el = document.getElementById(elementId);
    if (!el) return;
    html2pdf()
      .set({
        margin: [10, 10, 10, 10],
        filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      })
      .from(el)
      .save();
  };

  // KP Tiered Grid Calculation (500, 1000, 2500, 5000)
  const kpTiers = useMemo(() => {
    const tiers = [
      { qty: 500, coef: 1.32 },
      { qty: 1000, coef: 1.0 },
      { qty: 2500, coef: 0.78 },
      { qty: 5000, coef: 0.66 }
    ];
    return tiers.map(t => {
      const unitCost = kpBaseUnitCost1000 * t.coef;
      const unitPrice = Number((unitCost * (1 + kpMarginPct / 100)).toFixed(2));
      const total = Math.round(unitPrice * t.qty);
      return { qty: t.qty, unitPrice, total };
    });
  }, [kpBaseUnitCost1000, kpMarginPct]);

  const handleCopyKpText = () => {
    const lines = kpTiers
      .map(t => `• Наклад ${t.qty.toLocaleString('uk-UA')} шт: ${t.unitPrice.toFixed(2)} ₴/шт (Разом: ${t.total.toLocaleString('uk-UA')} ₴)`)
      .join('\n');
    const text = `КОМЕРЦІЙНА ПРОПОЗИЦІЯ — ДРУКАРНЯ «ЕДЕЛЬВЕЙС І К»\nКому: ${kpClientName}\nВиріб: ${kpProductTitle}\nСпецифікація: ${kpSpecs}\n\nТИРАЖНА СІТКА (з ПДВ):\n${lines}\n\nТермін виготовлення: ${kpDeliveryDays} роб. днів\nУмови оплати: ${kpPaymentTerms}\nКонтакт: +38 (067) 840-97-81 | м. Вінниця, вул. 600-річчя, 17`;
    navigator.clipboard?.writeText(text);
    setKpCopied(true);
    setTimeout(() => setKpCopied(false), 2500);
  };

  const handleCopyKpLink = () => {
    const shareUrl = `${window.location.origin}/kp/edelveis-${Date.now().toString(36)}`;
    navigator.clipboard?.writeText(shareUrl);
    setKpLinkCopied(true);
    setTimeout(() => setKpLinkCopied(false), 2500);
  };

  // Document Readiness %
  const docsReadinessPct = useMemo(() => {
    const vals = Object.values(st17Checks);
    const done = vals.filter(Boolean).length;
    return Math.round((done / vals.length) * 100);
  }, [st17Checks]);

  const cardBg = isDark ? '#1e293b' : '#ffffff';
  const subBg = isDark ? '#0f172a' : '#f8fafc';
  const borderCol = isDark ? '#334155' : 'var(--border-light)';

  return (
    <div
      className="main-content"
      style={{
        backgroundColor: 'var(--bg-system)',
        width: '100%',
        minHeight: '100%',
        padding: '20px 24px 48px 24px',
        boxSizing: 'border-box'
      }}
    >
      {/* TOP HEADER */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          paddingBottom: '16px',
          marginBottom: '18px',
          borderBottom: `1px solid ${borderCol}`
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '11px',
                background: 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
              }}
            >
              <Gavel size={20} />
            </div>
            <div>
              <h1 style={{ fontSize: '20px', fontWeight: '900', color: 'var(--text-dark)', margin: 0, letterSpacing: '-0.3px' }}>
                Тендери: Prozorro & Zakupivli.Pro
              </h1>
              <p style={{ fontSize: '12px', color: 'var(--text-medium)', margin: '2px 0 0 0' }}>
                Моніторинг торгів • Оцінка ТЗ • Захист «цінового дна» • Автозбірка документів • Гарантії
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <a
            href="https://prozorro.gov.ua/search/tender?cpv=22000000-0"
            target="_blank"
            rel="noreferrer"
            className="ios-btn ios-btn-secondary"
            style={{ fontSize: '12px', padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
          >
            <ExternalLink size={13} />
            <span>Prozorro (CPV 22)</span>
          </a>
          <a
            href="https://zakupivli.pro/gov/tenders?cpv=22000000-0"
            target="_blank"
            rel="noreferrer"
            className="ios-btn ios-btn-secondary"
            style={{ fontSize: '12px', padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px', textDecoration: 'none', borderColor: '#93c5fd', color: '#1d4ed8' }}
          >
            <ExternalLink size={13} />
            <span>Zakupivli.Pro</span>
          </a>
          <button
            type="button"
            onClick={() => setActiveSubTab('guide')}
            className="ios-btn ios-btn-secondary"
            style={{ fontSize: '12px', padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#fefce8', borderColor: '#fde047', color: '#854d0e' }}
          >
            <BookOpen size={13} />
            <span>Гід для старту</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddTenderModal(true)}
            className="ios-btn ios-btn-primary"
            style={{ fontSize: '12px', padding: '7px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Plus size={14} />
            <span>Додати тендер</span>
          </button>
        </div>
      </div>

      {/* KPI SUMMARY CARDS */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '12px',
          marginBottom: '18px'
        }}
      >
        <div className="ios-card" style={{ backgroundColor: cardBg, padding: '14px 16px', border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', textTransform: 'uppercase' }}>
            Активні торги в роботі
          </div>
          <div style={{ fontSize: '22px', fontWeight: '900', color: '#2563eb', marginTop: '4px' }}>
            {kpiStats.activeCount} лотів
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-medium)', marginTop: '2px' }}>
            Сума: <strong>{kpiStats.activeSum.toLocaleString('uk-UA')} ₴</strong>
          </div>
        </div>

        <div className="ios-card" style={{ backgroundColor: cardBg, padding: '14px 16px', border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', textTransform: 'uppercase' }}>
            Виграні тендери
          </div>
          <div style={{ fontSize: '22px', fontWeight: '900', color: '#16a34a', marginTop: '4px' }}>
            {kpiStats.wonCount} договорів
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-medium)', marginTop: '2px' }}>
            Обсяг: <strong>{kpiStats.wonSum.toLocaleString('uk-UA')} ₴</strong>
          </div>
        </div>

        <div className="ios-card" style={{ backgroundColor: cardBg, padding: '14px 16px', border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', textTransform: 'uppercase' }}>
            Заморожено в гарантіях / депозитах
          </div>
          <div style={{ fontSize: '22px', fontWeight: '900', color: kpiStats.overdueGuarantees > 0 ? '#dc2626' : '#d97706', marginTop: '4px' }}>
            {kpiStats.frozenGuarantees.toLocaleString('uk-UA')} ₴
          </div>
          <div style={{ fontSize: '11.5px', color: kpiStats.overdueGuarantees > 0 ? '#dc2626' : 'var(--text-medium)', marginTop: '2px', fontWeight: kpiStats.overdueGuarantees > 0 ? '700' : '500' }}>
            {kpiStats.overdueGuarantees > 0 ? `⚠️ Протерміновано повернення: ${kpiStats.overdueGuarantees}` : 'Всі повернення в межах строків'}
          </div>
        </div>

        <div className="ios-card" style={{ backgroundColor: cardBg, padding: '14px 16px', border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', textTransform: 'uppercase' }}>
            Готовність тендерного пакету
          </div>
          <div style={{ fontSize: '22px', fontWeight: '900', color: docsReadinessPct >= 90 ? '#16a34a' : '#2563eb', marginTop: '4px' }}>
            {docsReadinessPct}%
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-medium)', marginTop: '2px' }}>
            Сертифікати, МТБ, штат, аналоги
          </div>
        </div>
      </div>

      {/* SUB-NAVIGATION TABS (MATCHING ARCHITECTURE BLOCKS 1.1 – 1.7) */}
      <div
        style={{
          display: 'flex',
          gap: '6px',
          flexWrap: 'wrap',
          backgroundColor: cardBg,
          padding: '6px',
          borderRadius: '14px',
          border: `1px solid ${borderCol}`,
          marginBottom: '18px'
        }}
      >
        {[
          { id: 'monitoring', label: '1.1 Моніторинг & ТЗ', icon: Search, badge: `${tenders.length}` },
          { id: 'floor', label: '1.2 Цінове дно (Аукціон)', icon: ShieldAlert, badge: 'Захист' },
          { id: 'docs', label: '1.3 Автозбірка документів', icon: FileText, badge: `${docsReadinessPct}%` },
          { id: 'guarantees', label: '1.7 Гарантії та депозити', icon: Landmark, badge: kpiStats.overdueGuarantees > 0 ? `!${kpiStats.overdueGuarantees}` : `${guarantees.length}` },
          { id: 'kp', label: '1.6 Генератор КП', icon: FileSpreadsheet, badge: 'PDF' },
          { id: 'guide', label: '🎓 Старт у Prozorro', icon: BookOpen, badge: 'Гід' }
        ].map(tab => {
          const Icon = tab.icon;
          const isAct = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id as TenderTab)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 14px',
                borderRadius: '10px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '12.5px',
                fontWeight: isAct ? '800' : '600',
                backgroundColor: isAct ? '#2563eb' : 'transparent',
                color: isAct ? '#ffffff' : 'var(--text-dark)',
                transition: 'all 0.15s ease'
              }}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: '800',
                  padding: '1px 6px',
                  borderRadius: '99px',
                  backgroundColor: isAct ? 'rgba(255,255,255,0.22)' : 'rgba(37,99,235,0.1)',
                  color: isAct ? '#ffffff' : '#2563eb'
                }}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: 1.1 ТЕНДЕРНИЙ МОНІТОРИНГ & ОЦІНКА ТЗ                           */}
      {/* ===================================================================== */}
      {activeSubTab === 'monitoring' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Quick CPV Search Bar for Prozorro & Zakupivli.Pro */}
          <div className="ios-card" style={{ backgroundColor: cardBg, padding: '14px 18px', border: `1px solid ${borderCol}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', textTransform: 'uppercase', color: 'var(--text-medium)', letterSpacing: '0.04em' }}>
                Швидкий пошук нових поліграфічних лотів за CPV-кодами (відкривається на майданчику)
              </span>
              <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '700' }}>
                Поточне завантаження цеху в CRM: {activeOrdersInShop.length} активних замовлень (~{currentShopLoadHours} год.)
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {PRINTING_CPV_CODES.map(cpv => (
                <div
                  key={cpv.code}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 10px',
                    borderRadius: '9px',
                    backgroundColor: subBg,
                    border: `1px solid ${borderCol}`,
                    fontSize: '11.5px'
                  }}
                >
                  <strong style={{ color: '#2563eb', fontFamily: 'monospace' }}>{cpv.code}</strong>
                  <span style={{ color: 'var(--text-dark)', maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={cpv.name}>
                    {cpv.name}
                  </span>
                  <a href={cpv.prozorroSearch} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontWeight: '700', textDecoration: 'none', fontSize: '10.5px', padding: '2px 5px', borderRadius: '5px', backgroundColor: '#eff6ff' }}>
                    Prozorro ↗
                  </a>
                  <a href={cpv.zakupivliSearch} target="_blank" rel="noreferrer" style={{ color: '#7e22ce', fontWeight: '700', textDecoration: 'none', fontSize: '10.5px', padding: '2px 5px', borderRadius: '5px', backgroundColor: '#f3e8ff' }}>
                    Zakupivli ↗
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Search & Filters */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 280px' }}>
              <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-medium)' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Пошук за назвою, замовником, UA-ID або CPV..."
                style={{
                  width: '100%',
                  padding: '9px 12px 9px 36px',
                  borderRadius: '10px',
                  border: `1px solid ${borderCol}`,
                  backgroundColor: cardBg,
                  color: 'var(--text-dark)',
                  fontSize: '12.5px',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <select
              value={platformFilter}
              onChange={e => setPlatformFilter(e.target.value as any)}
              style={{ padding: '9px 12px', borderRadius: '10px', border: `1px solid ${borderCol}`, backgroundColor: cardBg, color: 'var(--text-dark)', fontSize: '12.5px', fontWeight: '600' }}
            >
              <option value="all">Усі майданчики</option>
              <option value="Prozorro">Prozorro (Держторги)</option>
              <option value="Zakupivli.Pro">Zakupivli.Pro (Комерція + Держ)</option>
              <option value="SmartTender">SmartTender</option>
              <option value="E-Tender">E-Tender</option>
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              style={{ padding: '9px 12px', borderRadius: '10px', border: `1px solid ${borderCol}`, backgroundColor: cardBg, color: 'var(--text-dark)', fontSize: '12.5px', fontWeight: '600' }}
            >
              <option value="all">Усі статуси</option>
              {Object.entries(STATUS_META).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>

          {/* Tenders Cards List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {filteredTenders.map(tender => {
              const st = STATUS_META[tender.status];
              const pass = getWorkshopPassability(tender);
              const checkCount = Object.values(tender.checklist).filter(Boolean).length;
              const isGo = checkCount >= 4 && pass.level !== 'red';

              return (
                <div
                  key={tender.id}
                  className="ios-card"
                  style={{
                    backgroundColor: cardBg,
                    padding: '18px 20px',
                    border: selectedTender?.id === tender.id ? '1.5px solid #2563eb' : `1px solid ${borderCol}`,
                    transition: 'all 0.15s ease'
                  }}
                >
                  {/* Top Row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
                    <div style={{ flex: '1 1 460px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: '800',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            backgroundColor: tender.platform === 'Zakupivli.Pro' ? '#f3e8ff' : '#eff6ff',
                            color: tender.platform === 'Zakupivli.Pro' ? '#7e22ce' : '#1d4ed8',
                            border: tender.platform === 'Zakupivli.Pro' ? '1px solid #d8b4fe' : '1px solid #bfdbfe'
                          }}
                        >
                          {tender.platform}
                        </span>
                        <span style={{ fontSize: '11px', fontFamily: 'monospace', fontWeight: '700', color: 'var(--text-medium)' }}>
                          {tender.prozorroId}
                        </span>
                        <span style={{ fontSize: '10.5px', color: 'var(--text-medium)', backgroundColor: subBg, padding: '2px 7px', borderRadius: '6px', border: `1px solid ${borderCol}` }}>
                          CPV {tender.cpvCode}
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: '800',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            backgroundColor: pass.bg,
                            color: pass.color,
                            border: `1px solid ${pass.border}`
                          }}
                          title={pass.detail}
                        >
                          🏭 {pass.label}
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: '800',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            backgroundColor: isGo ? '#f0fdf4' : '#fff7ed',
                            color: isGo ? '#15803d' : '#c2410c',
                            border: isGo ? '1px solid #86efac' : '1px solid #fdba74'
                          }}
                        >
                          {isGo ? `✅ GO (${checkCount}/5 ТЗ)` : `⚠️ Перевірити ТЗ (${checkCount}/5)`}
                        </span>
                      </div>

                      <h3 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-dark)', margin: '0 0 4px 0', lineHeight: '1.35' }}>
                        {tender.title}
                      </h3>
                      <div style={{ fontSize: '12px', color: 'var(--text-medium)' }}>
                        <strong>{tender.organizer}</strong> (ЄДРПОУ {tender.organizerEdrpou}) • {tender.region}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-dark)', marginTop: '6px', padding: '7px 10px', borderRadius: '8px', backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
                        📦 <strong>Специфікація ТЗ:</strong> {tender.quantityDesc}
                      </div>
                    </div>

                    {/* Right Price & Status Block */}
                    <div style={{ minWidth: '220px', textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' }}>
                      <div>
                        <div style={{ fontSize: '10px', fontWeight: '700', color: 'var(--text-medium)', textTransform: 'uppercase' }}>
                          Очікувана вартість ({tender.withVat ? 'з ПДВ' : 'без ПДВ'})
                        </div>
                        <div style={{ fontSize: '21px', fontWeight: '900', color: '#2563eb', fontFamily: 'var(--font-mono)' }}>
                          {tender.expectedValue.toLocaleString('uk-UA')} ₴
                        </div>
                        {tender.floorCalc && (
                          <div style={{ fontSize: '11px', fontWeight: '700', color: '#dc2626' }}>
                            🛡️ Цінове дно: {tender.floorCalc.floorPriceWithVat.toLocaleString('uk-UA')} ₴
                          </div>
                        )}
                      </div>

                      <select
                        value={tender.status}
                        onChange={e => handleChangeTenderStatus(tender.id, e.target.value as TenderStatus)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '8px',
                          fontSize: '11.5px',
                          fontWeight: '800',
                          backgroundColor: st.bg,
                          color: st.color,
                          border: `1px solid ${st.border}`,
                          cursor: 'pointer'
                        }}
                      >
                        {Object.entries(STATUS_META).map(([k, v]) => (
                          <option key={k} value={k}>{v.label}</option>
                        ))}
                      </select>

                      <div style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span>⏳ Подача до: <strong>{tender.submissionDeadline}</strong></span>
                        <span>🔨 Аукціон: <strong>{tender.auctionDate}</strong></span>
                        <span>🚚 Поставка до: <strong>{tender.deliveryDeadline}</strong></span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Technical Requirements Checklist (Go / No-Go) */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      backgroundColor: subBg,
                      border: `1px solid ${borderCol}`,
                      marginBottom: '12px'
                    }}
                  >
                    <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-medium)', width: '100%' }}>
                      Оцінка ТЗ перед участю (натисніть для відмітки):
                    </span>
                    {[
                      { key: 'paperInStock', label: 'Папір є на складі / у постачальника' },
                      { key: 'formatFitsEquipment', label: 'Формат підходить під Heidelberg B2' },
                      { key: 'deadlineRealistic', label: 'Терміни поставки реальні' },
                      { key: 'noDiscriminatoryReqs', label: 'Немає дискримінаційних вимог' },
                      { key: 'paymentTermsSafe', label: 'Безпечні умови оплати' }
                    ].map(chk => {
                      const val = tender.checklist[chk.key as keyof TenderItem['checklist']];
                      return (
                        <button
                          key={chk.key}
                          type="button"
                          onClick={() => handleToggleChecklist(tender.id, chk.key as keyof TenderItem['checklist'])}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '4px 9px',
                            borderRadius: '7px',
                            fontSize: '11px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            border: val ? '1px solid #86efac' : `1px solid ${borderCol}`,
                            backgroundColor: val ? '#f0fdf4' : cardBg,
                            color: val ? '#15803d' : 'var(--text-medium)'
                          }}
                        >
                          <CheckCircle2 size={12} />
                          <span>{chk.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Bottom Actions Row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-medium)', maxWidth: '520px' }}>
                      {tender.guaranteeRequired && (
                        <span style={{ color: '#b45309', fontWeight: '700', marginRight: '10px' }}>
                          🏦 Потрібна БГ: {tender.guaranteeAmount.toLocaleString('uk-UA')} ₴
                        </span>
                      )}
                      <span>{tender.notes}</span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <a
                        href={tender.prozorroUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="ios-btn ios-btn-secondary"
                        style={{ fontSize: '11.5px', padding: '6px 10px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        <ExternalLink size={12} />
                        <span>Prozorro</span>
                      </a>
                      <a
                        href={tender.zakupivliUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="ios-btn ios-btn-secondary"
                        style={{ fontSize: '11.5px', padding: '6px 10px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        <ExternalLink size={12} />
                        <span>Zakupivli.Pro</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenderId(tender.id);
                          setActiveSubTab('floor');
                        }}
                        className="ios-btn ios-btn-primary"
                        style={{ fontSize: '11.5px', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                      >
                        <ShieldAlert size={13} />
                        <span>Цінове дно</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenderId(tender.id);
                          setActiveSubTab('docs');
                        }}
                        className="ios-btn ios-btn-secondary"
                        style={{ fontSize: '11.5px', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                      >
                        <FileText size={13} />
                        <span>Пакет документів</span>
                      </button>
                      {tender.status === 'won' && (
                        <button
                          type="button"
                          onClick={() => handleTransferToProduction(tender)}
                          className="ios-btn"
                          style={{ fontSize: '11.5px', padding: '6px 12px', backgroundColor: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                        >
                          <ArrowRight size={13} />
                          <span>В Угоди / Цех</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: 1.2 РОЗРАХУНОК «ЦІНОВОГО ДНА» ДЛЯ АУКЦІОНУ                     */}
      {/* ===================================================================== */}
      {activeSubTab === 'floor' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(320px, 1fr)', gap: '16px', alignItems: 'start' }}>
          {/* LEFT: COST INPUTS */}
          <div className="ios-card" style={{ backgroundColor: cardBg, padding: '20px', border: `1px solid ${borderCol}`, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: `1px solid ${borderCol}`, paddingBottom: '12px' }}>
              <div>
                <h2 style={{ fontSize: '16px', fontWeight: '900', color: 'var(--text-dark)', margin: 0 }}>
                  Калькулятор «Цінового дна» (Точка беззбитковості)
                </h2>
                <p style={{ fontSize: '12px', color: 'var(--text-medium)', margin: '2px 0 0 0' }}>
                  Розрахуйте межу, нижче якої категорично заборонено опускатися під час 3-х раундів аукціону
                </p>
              </div>
              <select
                value={selectedTender?.id || ''}
                onChange={e => setSelectedTenderId(e.target.value)}
                style={{ padding: '7px 10px', borderRadius: '9px', border: `1px solid ${borderCol}`, backgroundColor: subBg, color: 'var(--text-dark)', fontSize: '12px', fontWeight: '700', maxWidth: '280px' }}
              >
                {tenders.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.prozorroId} — {t.title.slice(0, 38)}...
                  </option>
                ))}
              </select>
            </div>

            {selectedTender && (
              <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '12px', color: '#1e3a8a' }}>
                <strong>Обраний лот:</strong> {selectedTender.title} <br />
                <span>Очікувана вартість: <strong>{selectedTender.expectedValue.toLocaleString('uk-UA')} ₴</strong> • Крок пониження: <strong>{selectedTender.minStepPct}% ({floorMath.stepValue.toLocaleString('uk-UA')} ₴)</strong></span>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
              {[
                { label: '1. Папір + техпотреби на приладку (₴)', val: paperCost, set: setPaperCost },
                { label: '2. CTP-пластини та препрес (₴)', val: ctpCost, set: setCtpCost },
                { label: '3. Фарба, лак, хімія, клей (₴)', val: inkCost, set: setInkCost },
                { label: '4. Машино-години друку + післядрук (₴)', val: printPostpressCost, set: setPrintPostpressCost },
                { label: '5. Доставка замовнику / пакування (₴)', val: deliveryCost, set: setDeliveryCost },
                { label: '6. Комісія банку за гарантію БГ (₴)', val: guaranteeFee, set: setGuaranteeFee }
              ].map(field => (
                <div key={field.label}>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-medium)', marginBottom: '5px' }}>
                    {field.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={field.val}
                    onChange={e => field.set(Math.max(0, Number(e.target.value) || 0))}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '9px',
                      border: `1px solid ${borderCol}`,
                      backgroundColor: subBg,
                      color: 'var(--text-dark)',
                      fontSize: '13.5px',
                      fontWeight: '800',
                      fontFamily: 'var(--font-mono)',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', padding: '12px 14px', borderRadius: '10px', backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
              <div style={{ fontSize: '12px' }}>
                <span style={{ color: 'var(--text-medium)' }}>Комісія майданчика Zakupivli.Pro (авто за Постановою КМУ №166): </span>
                <strong style={{ color: 'var(--text-dark)' }}>{platformFee.toLocaleString('uk-UA')} ₴</strong>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: '700', color: 'var(--text-dark)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={includeVat}
                  onChange={e => setIncludeVat(e.target.checked)}
                />
                <span>Нараховувати ПДВ 20%</span>
              </label>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '700', marginBottom: '6px' }}>
                <span style={{ color: 'var(--text-medium)' }}>Цільова маржа друкарні на торгах:</span>
                <span style={{ color: '#2563eb', fontWeight: '900' }}>+{targetMarginPct}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                value={targetMarginPct}
                onChange={e => setTargetMarginPct(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            <button
              type="button"
              onClick={handleSaveFloorToTender}
              className="ios-btn ios-btn-primary"
              style={{ padding: '11px 16px', fontSize: '13px', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              {floorSavedToast ? <Check size={16} /> : <Lock size={15} />}
              <span>{floorSavedToast ? 'Цінове дно зафіксовано в картці тендеру!' : 'Зафіксувати «Цінове дно» в картці тендеру'}</span>
            </button>
          </div>

          {/* RIGHT: LOSS PROTECTION SHIELD & AUCTION SIMULATOR */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              className="ios-card"
              style={{
                backgroundColor: '#fef2f2',
                border: '2px solid #ef4444',
                padding: '18px 20px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b91c1c', fontWeight: '900', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <ShieldAlert size={18} />
                <span>ЧЕРВОНА ЛІНІЯ • ЦІНОВЕ ДНО (0% ПРИБУТКУ)</span>
              </div>
              <div style={{ fontSize: '30px', fontWeight: '900', color: '#991b1b', fontFamily: 'var(--font-mono)', margin: '6px 0' }}>
                {floorMath.hardFloor.toLocaleString('uk-UA')} ₴
              </div>
              <div style={{ fontSize: '11.5px', color: '#7f1d1d', lineHeight: '1.45' }}>
                Прямі витрати: <strong>{floorMath.directNoVat.toLocaleString('uk-UA')} ₴</strong>
                {includeVat && <> + ПДВ 20%: <strong>{floorMath.vatAmount.toLocaleString('uk-UA')} ₴</strong></>}
                <br />
                Опускати ставку на аукціоні нижче цієї суми <strong>ЗАБОРОНЕНО</strong> — підприємство понесе прямі збитки.
              </div>
              {!floorMath.fitsExpectedBudget && (
                <div style={{ marginTop: '10px', padding: '8px 10px', borderRadius: '8px', backgroundColor: '#fee2e2', border: '1px solid #f87171', color: '#991b1b', fontSize: '11.5px', fontWeight: '800' }}>
                  ⛔ УВАГА: Очікувана вартість тендеру ({selectedTender?.expectedValue.toLocaleString('uk-UA')} ₴) НИЖЧА за нашу собівартість! Рекомендовано НЕ БРАТИ участь (No-Go).
                </div>
              )}
            </div>

            <div className="ios-card" style={{ backgroundColor: cardBg, padding: '18px 20px', border: `1px solid ${borderCol}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: '800', color: 'var(--text-dark)', marginBottom: '12px' }}>
                <TrendingDown size={16} style={{ color: '#2563eb' }} />
                <span>Симулятор ставок аукціону (Захист від збитків)</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-medium)' }}>Рекомендована стартова ставка (+{targetMarginPct}%):</span>
                <strong style={{ color: '#16a34a', fontSize: '14px' }}>{floorMath.recommendedBid.toLocaleString('uk-UA')} ₴</strong>
              </div>

              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: 'var(--text-medium)', marginBottom: '6px' }}>
                Перевірте вашу ставку у раунді аукціону (₴):
              </label>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                <input
                  type="number"
                  value={simulatedBid}
                  onChange={e => setSimulatedBid(Math.max(0, Number(e.target.value) || 0))}
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: floorMath.isBelowFloor ? '2px solid #dc2626' : '2px solid #16a34a',
                    backgroundColor: floorMath.isBelowFloor ? '#fef2f2' : '#f0fdf4',
                    color: floorMath.isBelowFloor ? '#991b1b' : '#166534',
                    fontSize: '16px',
                    fontWeight: '900',
                    fontFamily: 'var(--font-mono)'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setSimulatedBid(prev => Math.max(0, prev - Math.max(1000, floorMath.stepValue)))}
                  className="ios-btn ios-btn-secondary"
                  style={{ padding: '8px 12px', fontSize: '11.5px', fontWeight: '800' }}
                  title="Зробити 1 крок пониження на аукціоні"
                >
                  -1 крок
                </button>
              </div>

              {floorMath.isBelowFloor ? (
                <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: '#dc2626', color: '#ffffff', fontSize: '12px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Lock size={18} style={{ flexShrink: 0 }} />
                  <div>
                    ЗАБОРОНЕНО ПОДАВАТИ СТАВКУ!<br />
                    Прямий збиток: {floorMath.simulatedProfit.toLocaleString('uk-UA')} ₴ ({floorMath.simulatedMarginPct}%)
                  </div>
                </div>
              ) : (
                <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', color: '#166534', fontSize: '12px', fontWeight: '700' }}>
                  ✅ Безпечна ставка! Чистий прибуток друкарні: <strong>+{floorMath.simulatedProfit.toLocaleString('uk-UA')} ₴</strong> (маржа <strong>+{floorMath.simulatedMarginPct}%</strong>).
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: 1.3 АВТОЗБІРКА ПАКЕТУ ТЕНДЕРНОЇ ДОКУМЕНТАЦІЇ                   */}
      {/* ===================================================================== */}
      {activeSubTab === 'docs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Checklist & Progress Header */}
          <div className="ios-card" style={{ backgroundColor: cardBg, padding: '18px 20px', border: `1px solid ${borderCol}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
              <div>
                <h2 style={{ fontSize: '16px', fontWeight: '900', color: 'var(--text-dark)', margin: 0 }}>
                  Автозбірка пакету документів учасника (ТОВ «Едельвейс і К»)
                </h2>
                <p style={{ fontSize: '12px', color: 'var(--text-medium)', margin: '2px 0 0 0' }}>
                  Обов’язковий набір довідок для подання пропозиції на Prozorro / Zakupivli.Pro без ризику дискваліфікації
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handleExportPdfElement('tender-mtb-printable', 'Dovidka_MTB_Edelveis.pdf')}
                  className="ios-btn ios-btn-primary"
                  style={{ fontSize: '12px', padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Download size={14} />
                  <span>Завантажити Довідку МТБ + Штат (PDF)</span>
                </button>
              </div>
            </div>

            {/* Mandatory Prozorro Checklist */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '8px' }}>
              {[
                { key: 'edr', label: 'Витяг з ЄДР (актуальний)' },
                { key: 'pdv', label: 'Витяг з реєстру платників ПДВ' },
                { key: 'statut', label: 'Статут та Наказ про директора' },
                { key: 'st17', label: 'Довідка за ст. 17 Закону' },
                { key: 'noRussia', label: 'Довідка про відсутність зв’язків з рф/рб' },
                { key: 'mtb', label: 'Довідка про МТБ (обладнання цеху)' },
                { key: 'staff', label: 'Довідка про кваліфікацію працівників' },
                { key: 'analog', label: 'Аналогічні договори + акти за 3 роки' },
                { key: 'certs', label: 'Сертифікати якості на папір та фарби' },
                { key: 'kep', label: 'Підписано КЕП (кваліфікованим підписом)' }
              ].map(item => {
                const checked = st17Checks[item.key];
                return (
                  <label
                    key={item.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '9px',
                      backgroundColor: checked ? '#f0fdf4' : subBg,
                      border: checked ? '1px solid #86efac' : `1px solid ${borderCol}`,
                      fontSize: '12px',
                      fontWeight: '700',
                      color: checked ? '#166534' : 'var(--text-dark)',
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setSt17Checks(prev => ({ ...prev, [item.key]: !prev[item.key] }))}
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Certificates Vault */}
          <div className="ios-card" style={{ backgroundColor: cardBg, padding: '18px 20px', border: `1px solid ${borderCol}` }}>
            <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text-dark)', margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <ShieldCheck size={16} style={{ color: '#16a34a' }} />
              <span>1. Чинні сертифікати якості на папір, фарби та статутні файли</span>
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ backgroundColor: subBg, borderBottom: `1px solid ${borderCol}`, textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>Документ / Сертифікат</th>
                    <th style={{ padding: '8px 10px' }}>Ким видано</th>
                    <th style={{ padding: '8px 10px' }}>Файл</th>
                    <th style={{ padding: '8px 10px' }}>Дійсний до</th>
                    <th style={{ padding: '8px 10px' }}>Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {certificates.map(cert => {
                    const daysToExpiry = Math.ceil((new Date(cert.validUntil).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                    const isSoon = daysToExpiry < 45;
                    return (
                      <tr key={cert.id} style={{ borderBottom: `1px solid ${borderCol}` }}>
                        <td style={{ padding: '9px 10px', fontWeight: '700', color: 'var(--text-dark)' }}>{cert.name}</td>
                        <td style={{ padding: '9px 10px', color: 'var(--text-medium)' }}>{cert.issuer}</td>
                        <td style={{ padding: '9px 10px', fontFamily: 'monospace', fontSize: '11px', color: '#2563eb' }}>{cert.fileName}</td>
                        <td style={{ padding: '9px 10px', fontWeight: '700' }}>{cert.validUntil}</td>
                        <td style={{ padding: '9px 10px' }}>
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: '800',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              backgroundColor: isSoon ? '#fefce8' : '#f0fdf4',
                              color: isSoon ? '#a16207' : '#15803d',
                              border: isSoon ? '1px solid #fde047' : '1px solid #86efac'
                            }}
                          >
                            {isSoon ? `⚠️ Спливає (${daysToExpiry} дн.)` : '✅ Чинний'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Printable MTB + Staff Reference */}
          <div id="tender-mtb-printable" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '16px' }}>
            {/* MTB */}
            <div className="ios-card" style={{ backgroundColor: cardBg, padding: '18px 20px', border: `1px solid ${borderCol}` }}>
              <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text-dark)', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Layers size={16} style={{ color: '#2563eb' }} />
                <span>2. Довідка про матеріально-технічну базу (МТБ)</span>
              </h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                <thead>
                  <tr style={{ backgroundColor: subBg, borderBottom: `1px solid ${borderCol}`, textAlign: 'left' }}>
                    <th style={{ padding: '7px 8px' }}>Обладнання</th>
                    <th style={{ padding: '7px 8px' }}>Формат</th>
                    <th style={{ padding: '7px 8px' }}>Право власності</th>
                  </tr>
                </thead>
                <tbody>
                  {INITIAL_EQUIPMENT.map(eq => (
                    <tr key={eq.id} style={{ borderBottom: `1px solid ${borderCol}` }}>
                      <td style={{ padding: '7px 8px' }}>
                        <strong style={{ color: 'var(--text-dark)' }}>{eq.name}</strong>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>{eq.type}</div>
                      </td>
                      <td style={{ padding: '7px 8px', fontWeight: '700' }}>{eq.format}</td>
                      <td style={{ padding: '7px 8px', color: '#15803d', fontWeight: '600' }}>{eq.ownership}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Staff */}
            <div className="ios-card" style={{ backgroundColor: cardBg, padding: '18px 20px', border: `1px solid ${borderCol}` }}>
              <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text-dark)', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Users size={16} style={{ color: '#7e22ce' }} />
                <span>3. Довідка про кваліфікацію працівників та стаж</span>
              </h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                <thead>
                  <tr style={{ backgroundColor: subBg, borderBottom: `1px solid ${borderCol}`, textAlign: 'left' }}>
                    <th style={{ padding: '7px 8px' }}>ПІБ / Посада</th>
                    <th style={{ padding: '7px 8px' }}>Стаж</th>
                    <th style={{ padding: '7px 8px' }}>Освіта</th>
                  </tr>
                </thead>
                <tbody>
                  {INITIAL_TENDER_STAFF.map(st => (
                    <tr key={st.id} style={{ borderBottom: `1px solid ${borderCol}` }}>
                      <td style={{ padding: '7px 8px' }}>
                        <strong style={{ color: 'var(--text-dark)' }}>{st.fullName}</strong>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>{st.position}</div>
                      </td>
                      <td style={{ padding: '7px 8px', fontWeight: '800', color: '#2563eb' }}>{st.experienceYears} р.</td>
                      <td style={{ padding: '7px 8px', color: 'var(--text-medium)' }}>{st.education}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Analog Contracts Register (3 years) */}
          <div className="ios-card" style={{ backgroundColor: cardBg, padding: '18px 20px', border: `1px solid ${borderCol}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text-dark)', margin: 0, display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Briefcase size={16} style={{ color: '#0ea5e9' }} />
                <span>4. Реєстр аналогічних успішно виконаних договорів за 3 роки</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddContract(!showAddContract)}
                className="ios-btn ios-btn-secondary"
                style={{ fontSize: '11.5px', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
              >
                <Plus size={13} />
                <span>Додати договір</span>
              </button>
            </div>

            {showAddContract && (
              <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: subBg, border: `1px solid ${borderCol}`, marginBottom: '12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                <input placeholder="№ договору" value={newContract.contractNumber} onChange={e => setNewContract({ ...newContract, contractNumber: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
                <input type="date" value={newContract.date} onChange={e => setNewContract({ ...newContract, date: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
                <input placeholder="Замовник" value={newContract.clientName} onChange={e => setNewContract({ ...newContract, clientName: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
                <input placeholder="ЄДРПОУ" value={newContract.clientEdrpou} onChange={e => setNewContract({ ...newContract, clientEdrpou: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
                <input placeholder="Предмет (тираж, виріб)" value={newContract.subject} onChange={e => setNewContract({ ...newContract, subject: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
                <input type="number" placeholder="Сума (₴)" value={newContract.amount} onChange={e => setNewContract({ ...newContract, amount: Number(e.target.value) })} style={{ padding: '7px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
                <button
                  type="button"
                  onClick={() => {
                    if (!newContract.clientName.trim()) return;
                    setAnalogContracts(prev => [
                      { ...newContract, id: `ac-${Date.now()}`, hasAct: true, hasReviewLetter: true },
                      ...prev
                    ]);
                    setShowAddContract(false);
                  }}
                  className="ios-btn ios-btn-primary"
                  style={{ fontSize: '12px', padding: '7px 12px' }}
                >
                  Зберегти
                </button>
              </div>
            )}

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ backgroundColor: subBg, borderBottom: `1px solid ${borderCol}`, textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>№ та дата</th>
                    <th style={{ padding: '8px 10px' }}>Замовник (ЄДРПОУ)</th>
                    <th style={{ padding: '8px 10px' }}>Предмет договору</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Сума</th>
                    <th style={{ padding: '8px 10px' }}>Акт / Відгук</th>
                  </tr>
                </thead>
                <tbody>
                  {analogContracts.map(c => (
                    <tr key={c.id} style={{ borderBottom: `1px solid ${borderCol}` }}>
                      <td style={{ padding: '8px 10px', fontWeight: '700' }}>
                        {c.contractNumber}<div style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>{c.date}</div>
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        <strong>{c.clientName}</strong>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>ЄДРПОУ: {c.clientEdrpou}</div>
                      </td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-dark)' }}>{c.subject}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '800', fontFamily: 'var(--font-mono)' }}>
                        {c.amount.toLocaleString('uk-UA')} ₴
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        <span style={{ fontSize: '11px', color: '#15803d', fontWeight: '700' }}>
                          {c.hasAct ? '✅ Акт' : '—'} • {c.hasReviewLetter ? '✅ Відгук' : '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: 1.7 БАНКІВСЬКІ ГАРАНТІЇ ТА ДЕПОЗИТИ ТЕНДЕРІВ                   */}
      {/* ===================================================================== */}
      {activeSubTab === 'guarantees' && (
        <div className="ios-card" style={{ backgroundColor: cardBg, padding: '20px', border: `1px solid ${borderCol}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: '900', color: 'var(--text-dark)', margin: 0 }}>
                Облік банківських гарантій та депозитів на майданчиках
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--text-medium)', margin: '2px 0 0 0' }}>
                Контроль заморожених коштів, балансу Zakupivli.Pro та термінів повернення застав (5 робочих днів за законом)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddGuarantee(!showAddGuarantee)}
              className="ios-btn ios-btn-primary"
              style={{ fontSize: '12px', padding: '7px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Plus size={14} />
              <span>Додати гарантію / депозит</span>
            </button>
          </div>

          {showAddGuarantee && (
            <div style={{ padding: '14px', borderRadius: '10px', backgroundColor: subBg, border: `1px solid ${borderCol}`, marginBottom: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              <input placeholder="UA-ID тендеру" value={newGuarantee.prozorroId} onChange={e => setNewGuarantee({ ...newGuarantee, prozorroId: e.target.value })} style={{ padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
              <input placeholder="Назва тендеру / призначення" value={newGuarantee.tenderTitle} onChange={e => setNewGuarantee({ ...newGuarantee, tenderTitle: e.target.value })} style={{ padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
              <select value={newGuarantee.type} onChange={e => setNewGuarantee({ ...newGuarantee, type: e.target.value as any })} style={{ padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }}>
                <option value="bid_guarantee">БГ забезпечення пропозиції</option>
                <option value="contract_guarantee">Забезпечення виконання договору</option>
                <option value="platform_deposit">Депозит на майданчику Zakupivli.Pro</option>
              </select>
              <input placeholder="Банк / Майданчик" value={newGuarantee.bankOrProvider} onChange={e => setNewGuarantee({ ...newGuarantee, bankOrProvider: e.target.value })} style={{ padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
              <input type="number" placeholder="Сума застави (₴)" value={newGuarantee.amount} onChange={e => setNewGuarantee({ ...newGuarantee, amount: Number(e.target.value) })} style={{ padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
              <input type="date" value={newGuarantee.returnDeadline} onChange={e => setNewGuarantee({ ...newGuarantee, returnDeadline: e.target.value })} style={{ padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
              <button
                type="button"
                onClick={() => {
                  if (!newGuarantee.tenderTitle.trim()) return;
                  setGuarantees(prev => [
                    {
                      ...newGuarantee,
                      id: `gr-${Date.now()}`,
                      tenderId: `tnd-custom-${Date.now()}`,
                      status: 'active'
                    },
                    ...prev
                  ]);
                  setShowAddGuarantee(false);
                }}
                className="ios-btn ios-btn-primary"
                style={{ fontSize: '12px', padding: '8px 12px' }}
              >
                Додати запис
              </button>
            </div>
          )}

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ backgroundColor: subBg, borderBottom: `1px solid ${borderCol}`, textAlign: 'left' }}>
                  <th style={{ padding: '9px 10px' }}>Тендер / Призначення</th>
                  <th style={{ padding: '9px 10px' }}>Тип & Банк</th>
                  <th style={{ padding: '9px 10px', textAlign: 'right' }}>Сума</th>
                  <th style={{ padding: '9px 10px' }}>Повернення до</th>
                  <th style={{ padding: '9px 10px' }}>Статус</th>
                  <th style={{ padding: '9px 10px', textAlign: 'right' }}>Дія</th>
                </tr>
              </thead>
              <tbody>
                {guarantees.map(g => {
                  const isOverdue = g.status === 'overdue';
                  const isReturned = g.status === 'returned';
                  return (
                    <tr key={g.id} style={{ borderBottom: `1px solid ${borderCol}`, backgroundColor: isOverdue ? 'rgba(239,68,68,0.05)' : 'transparent' }}>
                      <td style={{ padding: '10px' }}>
                        <strong style={{ color: 'var(--text-dark)' }}>{g.tenderTitle}</strong>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-medium)', fontFamily: 'monospace' }}>{g.prozorroId}</div>
                        {g.notes && <div style={{ fontSize: '11px', color: isOverdue ? '#b91c1c' : 'var(--text-medium)', marginTop: '2px' }}>{g.notes}</div>}
                      </td>
                      <td style={{ padding: '10px' }}>
                        <div style={{ fontWeight: '700', color: 'var(--text-dark)' }}>
                          {g.type === 'bid_guarantee' ? 'БГ пропозиції' : g.type === 'contract_guarantee' ? 'Застава договору' : 'Депозит майданчика'}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-medium)' }}>{g.bankOrProvider}</div>
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', fontWeight: '900', fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>
                        {g.amount.toLocaleString('uk-UA')} ₴
                        {g.commissionCost > 0 && (
                          <div style={{ fontSize: '10px', fontWeight: '600', color: 'var(--text-medium)' }}>
                            комісія: {g.commissionCost} ₴
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '10px', fontWeight: '700', color: isOverdue ? '#dc2626' : 'var(--text-dark)' }}>
                        {g.returnDeadline}
                      </td>
                      <td style={{ padding: '10px' }}>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: '800',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            backgroundColor: isOverdue ? '#fef2f2' : isReturned ? '#f0fdf4' : '#fefce8',
                            color: isOverdue ? '#b91c1c' : isReturned ? '#15803d' : '#a16207',
                            border: isOverdue ? '1px solid #fca5a5' : isReturned ? '1px solid #86efac' : '1px solid #fde047'
                          }}
                        >
                          {isOverdue ? '🚨 Протерміновано!' : isReturned ? '✅ Повернуто' : '⏳ Активна'}
                        </span>
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right' }}>
                        {!isReturned ? (
                          <button
                            type="button"
                            onClick={() => setGuarantees(prev => prev.map(item => (item.id === g.id ? { ...item, status: 'returned' } : item)))}
                            className="ios-btn ios-btn-secondary"
                            style={{ fontSize: '11px', padding: '5px 9px' }}
                          >
                            Позначити повернутою
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setGuarantees(prev => prev.filter(item => item.id !== g.id))}
                            style={{ border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer' }}
                            title="Видалити"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: 1.6 АВТОГЕНЕРАЦІЯ КОМЕРЦІЙНИХ ПРОПОЗИЦІЙ (КП)                  */}
      {/* ===================================================================== */}
      {activeSubTab === 'kp' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(360px, 1.15fr)', gap: '16px', alignItems: 'start' }}>
          {/* Left: KP Builder Form */}
          <div className="ios-card" style={{ backgroundColor: cardBg, padding: '20px', border: `1px solid ${borderCol}`, display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: '900', color: 'var(--text-dark)', margin: 0 }}>
              Конструктор комерційної пропозиції (КП)
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-medium)', margin: 0 }}>
              Для подання на комерційні торги Zakupivli.Pro та відправки B2B-замовникам із тиражною сіткою 500–5 000 шт.
            </p>

            <div>
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Кому (Організація / Замовник):</label>
              <input value={kpClientName} onChange={e => setKpClientName(e.target.value)} style={{ width: '100%', padding: '8px 11px', borderRadius: '9px', border: `1px solid ${borderCol}`, backgroundColor: subBg, color: 'var(--text-dark)', fontSize: '12.5px', boxSizing: 'border-box' }} />
            </div>

            <div>
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Назва виробу:</label>
              <input value={kpProductTitle} onChange={e => setKpProductTitle(e.target.value)} style={{ width: '100%', padding: '8px 11px', borderRadius: '9px', border: `1px solid ${borderCol}`, backgroundColor: subBg, color: 'var(--text-dark)', fontSize: '12.5px', boxSizing: 'border-box' }} />
            </div>

            <div>
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Технічна специфікація:</label>
              <textarea rows={3} value={kpSpecs} onChange={e => setKpSpecs(e.target.value)} style={{ width: '100%', padding: '8px 11px', borderRadius: '9px', border: `1px solid ${borderCol}`, backgroundColor: subBg, color: 'var(--text-dark)', fontSize: '12.5px', boxSizing: 'border-box' }} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Базова собів. (1000 шт), ₴:</label>
                <input type="number" value={kpBaseUnitCost1000} onChange={e => setKpBaseUnitCost1000(Math.max(1, Number(e.target.value) || 1))} style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: `1px solid ${borderCol}`, backgroundColor: subBg, color: 'var(--text-dark)', fontSize: '13px', fontWeight: '800', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Маржа (%):</label>
                <input type="number" value={kpMarginPct} onChange={e => setKpMarginPct(Math.max(0, Number(e.target.value) || 0))} style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: `1px solid ${borderCol}`, backgroundColor: subBg, color: 'var(--text-dark)', fontSize: '13px', fontWeight: '800', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Термін (роб. дн.):</label>
                <input type="number" value={kpDeliveryDays} onChange={e => setKpDeliveryDays(Math.max(1, Number(e.target.value) || 1))} style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: `1px solid ${borderCol}`, backgroundColor: subBg, color: 'var(--text-dark)', fontSize: '13px', fontWeight: '800', boxSizing: 'border-box' }} />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '4px' }}>Умови оплати:</label>
              <input value={kpPaymentTerms} onChange={e => setKpPaymentTerms(e.target.value)} style={{ width: '100%', padding: '8px 11px', borderRadius: '9px', border: `1px solid ${borderCol}`, backgroundColor: subBg, color: 'var(--text-dark)', fontSize: '12.5px', boxSizing: 'border-box' }} />
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => handleExportPdfElement('kp-printable-preview', `KP_Edelveis_${Date.now()}.pdf`)}
                className="ios-btn ios-btn-primary"
                style={{ flex: 1, padding: '10px', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <Download size={14} />
                <span>Завантажити PDF</span>
              </button>
              <button
                type="button"
                onClick={handleCopyKpText}
                className="ios-btn ios-btn-secondary"
                style={{ flex: 1, padding: '10px', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                {kpCopied ? <Check size={14} /> : <Copy size={14} />}
                <span>{kpCopied ? 'Скопійовано!' : 'Копіювати текст'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyKpLink}
                className="ios-btn ios-btn-secondary"
                style={{ padding: '10px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                {kpLinkCopied ? <Check size={14} /> : <Send size={14} />}
                <span>{kpLinkCopied ? 'Лінк скопійовано!' : 'Коротке посилання'}</span>
              </button>
            </div>
          </div>

          {/* Right: Branded PDF Preview */}
          <div id="kp-printable-preview" className="ios-card" style={{ backgroundColor: '#ffffff', color: '#0f172a', padding: '24px 26px', border: '1px solid #cbd5e1', boxShadow: '0 4px 18px rgba(0,0,0,0.06)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #2563eb', paddingBottom: '12px', marginBottom: '16px' }}>
              <div>
                <div style={{ fontSize: '16px', fontWeight: '900', color: '#1d4ed8' }}>ТОВ «ЕДЕЛЬВЕЙС І К»</div>
                <div style={{ fontSize: '11px', color: '#475569' }}>Власне офсетне та цифрове виробництво • м. Вінниця, вул. 600-річчя, 17</div>
                <div style={{ fontSize: '11px', color: '#475569' }}>Тел.: +38 (067) 840-97-81 • Платник ПДВ на загальній системі</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', color: '#2563eb', textTransform: 'uppercase' }}>Комерційна пропозиція</div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Дата: {new Date().toLocaleDateString('uk-UA')}</div>
              </div>
            </div>

            <div style={{ fontSize: '12px', marginBottom: '14px' }}>
              <div><strong>Кому:</strong> {kpClientName}</div>
              <div style={{ marginTop: '4px' }}><strong>Виріб:</strong> {kpProductTitle}</div>
              <div style={{ marginTop: '4px', color: '#334155', lineHeight: '1.45' }}><strong>Специфікація:</strong> {kpSpecs}</div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '16px' }}>
              <thead>
                <tr style={{ backgroundColor: '#eff6ff', color: '#1e3a8a', borderBottom: '1px solid #bfdbfe' }}>
                  <th style={{ padding: '8px 10px', textAlign: 'left' }}>Тираж</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Ціна за 1 шт (з ПДВ)</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Загальна вартість (з ПДВ)</th>
                </tr>
              </thead>
              <tbody>
                {kpTiers.map(tier => (
                  <tr key={tier.qty} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '8px 10px', fontWeight: '800' }}>{tier.qty.toLocaleString('uk-UA')} шт</td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: '#2563eb' }}>{tier.unitPrice.toFixed(2)} ₴</td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '900' }}>{tier.total.toLocaleString('uk-UA')} ₴</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ fontSize: '11.5px', color: '#334155', backgroundColor: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div><strong>Термін виробництва:</strong> {kpDeliveryDays} робочих днів з моменту затвердження оригінал-макету.</div>
              <div style={{ marginTop: '3px' }}><strong>Умови оплати:</strong> {kpPaymentTerms}</div>
              <div style={{ marginTop: '3px' }}><strong>Гарантія якості:</strong> Всі матеріали сертифіковані (СЕС / FSC), повний пакет документів для держзакупівель.</div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6: 🎓 ШПАРГАЛКА ПО PROZORRO & ZAKUPIVLI.PRO (ДЛЯ СТАРТУ)          */}
      {/* ===================================================================== */}
      {activeSubTab === 'guide' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="ios-card" style={{ backgroundColor: cardBg, padding: '20px 24px', border: `1px solid ${borderCol}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <Sparkles size={20} style={{ color: '#eab308' }} />
              <h2 style={{ fontSize: '17px', fontWeight: '900', color: 'var(--text-dark)', margin: 0 }}>
                Покроковий старт у Prozorro та Zakupivli.Pro для друкарні (з нуля)
              </h2>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              {[
                {
                  step: 'КРОК 1',
                  title: 'Реєстрація на Zakupivli.Pro (15 хв)',
                  text: 'Prozorro — це центральна база даних, але подавати пропозиції можна лише через акредитований майданчик (найзручніший — Zakupivli.Pro). Реєструєте ТОВ «Едельвейс і К» по ЄДРПОУ, завантажуєте КЕП (ключ директора) та поповнюєте баланс на 2 000–5 000 ₴ для оплати участі.'
                },
                {
                  step: 'КРОК 2',
                  title: 'Підписка на CPV-коди поліграфії',
                  text: 'У кабінеті Zakupivli.Pro вмикаєте автосповіщення на код 22000000-0 (Друкована продукція) по Вінницькій, Київській та сусідніх областях. Щоранку система присилає свіжі лоти прямо на пошту/Telegram.'
                },
                {
                  step: 'КРОК 3',
                  title: 'Оцінка ТЗ та «Цінове дно»',
                  text: 'Читаєте Додаток 2 (Технічні вимоги). Забиваєте параметри у вкладку «1.2 Цінове дно». Якщо очікувана вартість нижча за дно — одразу пропускаєте. Якщо є запас маржі +15–35% — йдете в тендер.'
                },
                {
                  step: 'КРОК 4',
                  title: 'Подача пакету документів',
                  text: 'Збираєте стандартний пакет із вкладки «1.3 Автозбірка документів» (МТБ, штат, аналоги, сертифікати, ст. 17), підписуєте КЕП та завантажуєте на Zakupivli.Pro мінімум за 3–4 години до дедлайну.'
                },
                {
                  step: 'КРОК 5',
                  title: 'Аукціон (3 раунди по 3 хвилини)',
                  text: 'У день аукціону заходите по посиланню. Бачите ціни конкурентів (без назв). Маєте 3 раунди, щоб знизити ціну, але НІКОЛИ не опускаєтесь нижче нашої Червоної лінії («Цінового дна»).'
                },
                {
                  step: 'КРОК 6',
                  title: 'Кваліфікація, Договір та Друк',
                  text: 'Якщо ваша ціна найнижча — замовник перевіряє документи (5 днів), підписуєте договір, натискаєте «В Угоди / Цех» у нашій CRM, друкуєте тираж та контролюєте повернення застави.'
                }
              ].map(s => (
                <div key={s.step} style={{ padding: '14px', borderRadius: '12px', backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
                  <span style={{ fontSize: '10px', fontWeight: '900', color: '#2563eb', backgroundColor: '#eff6ff', padding: '2px 7px', borderRadius: '6px' }}>{s.step}</span>
                  <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--text-dark)', margin: '8px 0 5px 0' }}>{s.title}</h4>
                  <p style={{ fontSize: '12px', color: 'var(--text-medium)', margin: 0, lineHeight: '1.45' }}>{s.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
            {/* Glossary */}
            <div className="ios-card" style={{ backgroundColor: cardBg, padding: '18px 20px', border: `1px solid ${borderCol}` }}>
              <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text-dark)', margin: '0 0 12px 0' }}>
                📖 Словник тендерних термінів простою мовою
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', fontSize: '12px' }}>
                <div><strong>CPV-код (ДК 021:2015):</strong> цифровий код товару. Уся поліграфія починається на <code>22...</code> (книги 2211, журнали 2221, бланки 2281, реклама 2246).</div>
                <div><strong>КЕП (ЕЦП):</strong> електронний цифровий підпис директора (ПриватБанк / Дія.Підпис / Вчасно), яким підписуються пропозиції.</div>
                <div><strong>БГ (Банківська гарантія):</strong> документ від банку (0.5%–3% від суми лоту), що гарантує, що ми не відмовимось підписати договір після перемоги. Оформлюється онлайн у Приват24 за 1 день.</div>
                <div><strong>Аналогічний договір:</strong> ваш старий виконаний договір на схожу друковану продукцію + видаткова накладна / акт. Підтверджує досвід друкарні.</div>
                <div><strong>Prozorro Market (ЗЦП):</strong> «державний інтернет-магазин». Без складного пакету документів — просто заходите в каталог і даєте свою ціну за 2 дні. Ідеально для старту!</div>
              </div>
            </div>

            {/* Official Platform Fees + Top Mistakes */}
            <div className="ios-card" style={{ backgroundColor: cardBg, padding: '18px 20px', border: `1px solid ${borderCol}` }}>
              <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text-dark)', margin: '0 0 10px 0' }}>
                💰 Офіційні тарифи Zakupivli.Pro за подачу пропозиції
              </h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '14px' }}>
                <thead>
                  <tr style={{ backgroundColor: subBg, borderBottom: `1px solid ${borderCol}`, textAlign: 'left' }}>
                    <th style={{ padding: '6px 8px' }}>Очікувана вартість лоту</th>
                    <th style={{ padding: '6px 8px', textAlign: 'right' }}>Вартість участі</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['До 20 000 ₴', '17 ₴'],
                    ['20 000 – 50 000 ₴', '119 ₴'],
                    ['50 000 – 200 000 ₴', '340 ₴'],
                    ['200 000 – 1 000 000 ₴', '510 ₴'],
                    ['1 000 000 – 4 000 000 ₴', '1 700 ₴'],
                    ['Понад 4 000 000 ₴', '3 400 ₴']
                  ].map(([range, price]) => (
                    <tr key={range} style={{ borderBottom: `1px solid ${borderCol}` }}>
                      <td style={{ padding: '6px 8px' }}>{range}</td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: '800', color: '#2563eb' }}>{price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ padding: '10px 12px', borderRadius: '9px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', fontSize: '11.5px', color: '#991b1b' }}>
                <strong>⚠️ Топ-3 помилки новачків (як не отримати дискваліфікацію):</strong>
                <ul style={{ margin: '5px 0 0 16px', padding: 0 }}>
                  <li>Забули накласти КЕП після завантаження файлів.</li>
                  <li>Завантажили договір без акту виконаних робіт / накладної.</li>
                  <li>Не перевірили, чи включена доставка по області у вартість.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ADD TENDER MANUALLY OR BY PROZORRO UA-ID                       */}
      {/* ===================================================================== */}
      {showAddTenderModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            className="ios-card"
            style={{
              backgroundColor: cardBg,
              width: '100%',
              maxWidth: '640px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '22px 24px',
              border: `1px solid ${borderCol}`
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '900', color: 'var(--text-dark)', margin: 0 }}>
                Додати тендер (Prozorro / Zakupivli.Pro)
              </h3>
              <button
                type="button"
                onClick={() => setShowAddTenderModal(false)}
                style={{ border: 'none', background: 'transparent', color: 'var(--text-medium)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Quick Prozorro ID Import */}
            <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', marginBottom: '14px' }}>
              <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#1e40af', display: 'block', marginBottom: '6px' }}>
                Швидкий імпорт за ідентифікатором Prozorro (UA-2026-... або 32-символьний ID):
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  value={prozorroImportId}
                  onChange={e => setProzorroImportId(e.target.value)}
                  placeholder="Напр.: UA-2026-12-01-005412-a"
                  style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', border: '1px solid #93c5fd', fontSize: '12.5px' }}
                />
                <button
                  type="button"
                  onClick={handleFetchProzorroId}
                  disabled={isImporting}
                  className="ios-btn ios-btn-primary"
                  style={{ fontSize: '12px', padding: '8px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                >
                  <RefreshCw size={13} />
                  <span>{isImporting ? 'Пошук...' : 'Підтягнути'}</span>
                </button>
              </div>
              {importStatusMsg && (
                <div style={{ fontSize: '11px', color: '#1e3a8a', marginTop: '6px', fontWeight: '600' }}>{importStatusMsg}</div>
              )}
            </div>

            <form onSubmit={handleAddTender} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Майданчик:</label>
                  <select value={newTenderForm.platform} onChange={e => setNewTenderForm({ ...newTenderForm, platform: e.target.value as TenderPlatform })} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px' }}>
                    <option value="Prozorro">Prozorro</option>
                    <option value="Zakupivli.Pro">Zakupivli.Pro</option>
                    <option value="SmartTender">SmartTender</option>
                    <option value="E-Tender">E-Tender</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>CPV-код:</label>
                  <select value={newTenderForm.cpvCode} onChange={e => setNewTenderForm({ ...newTenderForm, cpvCode: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px' }}>
                    {PRINTING_CPV_CODES.map(c => (
                      <option key={c.code} value={c.code}>{c.code} — {c.name.slice(0, 28)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Назва закупівлі *:</label>
                <input required value={newTenderForm.title} onChange={e => setNewTenderForm({ ...newTenderForm, title: e.target.value })} placeholder="Напр.: Друк каталогів А4 (3 000 шт)" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px', boxSizing: 'border-box' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Замовник:</label>
                  <input value={newTenderForm.organizer} onChange={e => setNewTenderForm({ ...newTenderForm, organizer: e.target.value })} placeholder="Назва установи / компанії" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>ЄДРПОУ:</label>
                  <input value={newTenderForm.organizerEdrpou} onChange={e => setNewTenderForm({ ...newTenderForm, organizerEdrpou: e.target.value })} placeholder="02141532" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Очікувана вартість (₴):</label>
                  <input type="number" value={newTenderForm.expectedValue} onChange={e => setNewTenderForm({ ...newTenderForm, expectedValue: Number(e.target.value) })} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px', fontWeight: '800', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Крок аукціону (%):</label>
                  <input type="number" step="0.1" value={newTenderForm.minStepPct} onChange={e => setNewTenderForm({ ...newTenderForm, minStepPct: Number(e.target.value) })} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Годин цеху (оцінка):</label>
                  <input type="number" value={newTenderForm.estimatedProdHours} onChange={e => setNewTenderForm({ ...newTenderForm, estimatedProdHours: Number(e.target.value) })} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Специфікація ТЗ (тираж, формат, папір):</label>
                <input value={newTenderForm.quantityDesc} onChange={e => setNewTenderForm({ ...newTenderForm, quantityDesc: e.target.value })} placeholder="Напр.: 2 000 шт, А4, 32 стор., офсет 80г, скоба" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12.5px', boxSizing: 'border-box' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Подача до:</label>
                  <input value={newTenderForm.submissionDeadline} onChange={e => setNewTenderForm({ ...newTenderForm, submissionDeadline: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Дата аукціону:</label>
                  <input value={newTenderForm.auctionDate} onChange={e => setNewTenderForm({ ...newTenderForm, auctionDate: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-medium)', display: 'block', marginBottom: '3px' }}>Поставка до:</label>
                  <input type="date" value={newTenderForm.deliveryDeadline} onChange={e => setNewTenderForm({ ...newTenderForm, deliveryDeadline: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>
                  <input type="checkbox" checked={newTenderForm.guaranteeRequired} onChange={e => setNewTenderForm({ ...newTenderForm, guaranteeRequired: e.target.checked })} />
                  <span>Потрібна банківська гарантія</span>
                </label>
                {newTenderForm.guaranteeRequired && (
                  <input type="number" placeholder="Сума БГ (₴)" value={newTenderForm.guaranteeAmount} onChange={e => setNewTenderForm({ ...newTenderForm, guaranteeAmount: Number(e.target.value) })} style={{ width: '140px', padding: '6px 10px', borderRadius: '8px', border: `1px solid ${borderCol}`, fontSize: '12px' }} />
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowAddTenderModal(false)} className="ios-btn ios-btn-secondary" style={{ padding: '8px 16px', fontSize: '12.5px' }}>
                  Скасувати
                </button>
                <button type="submit" className="ios-btn ios-btn-primary" style={{ padding: '8px 18px', fontSize: '12.5px', fontWeight: '800' }}>
                  Зберегти тендер
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

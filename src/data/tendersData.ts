export type TenderPlatform = 'Prozorro' | 'Zakupivli.Pro' | 'SmartTender' | 'E-Tender';

export type TenderStatus =
  | 'new'           // Новий лот (оцінка ТЗ)
  | 'evaluating'    // Розрахунок цінового дна
  | 'preparing'     // Збірка документів
  | 'submitted'     // Пропозицію подано
  | 'auction'       // Аукціон
  | 'qualification' // Кваліфікація переможця
  | 'won'           // Виграно / Договір
  | 'lost'          // Програно / Відмова
  | 'skipped';      // Не проходимо (No-Go)

export interface TenderTechChecklist {
  paperInStock: boolean;
  formatFitsEquipment: boolean;
  deadlineRealistic: boolean;
  noDiscriminatoryReqs: boolean;
  paymentTermsSafe: boolean;
}

export interface TenderFloorCalc {
  paperCost: number;
  ctpAndPrepressCost: number;
  inkAndChemCost: number;
  printAndPostpressCost: number;
  deliveryCost: number;
  platformFee: number;
  guaranteeFee: number;
  includeVat: boolean;
  targetMarginPct: number;
  floorPriceNoVat: number;
  floorPriceWithVat: number;
  recommendedBid: number;
}

export interface TenderLineItem {
  id: string;
  name: string;
  format: string;
  paper: string;
  qty: number;
  shippedQty: number;
  unitCost: number;
  unitPrice: number;
}

export interface TenderActivityEvent {
  id: string;
  timestamp: string;
  tenderId?: string;
  text: string;
  severity: 'info' | 'success' | 'warning';
}

export interface TenderItem {
  id: string;
  prozorroId: string; // e.g. UA-2026-11-28-004512-a
  platform: TenderPlatform;
  title: string;
  organizer: string;
  organizerEdrpou: string;
  region: string;
  cpvCode: string;
  cpvName: string;
  expectedValue: number; // Очікувана вартість, грн
  minStepPct: number;    // Крок пониження, %
  withVat: boolean;
  quantityDesc: string;  // e.g. "2 500 прим., А4, 48 стор., 4+4"
  estimatedProdHours: number; // Оцінка годин завантаження цеху
  submissionDeadline: string; // YYYY-MM-DD HH:mm
  auctionDate: string;        // YYYY-MM-DD HH:mm
  deliveryDeadline: string;   // YYYY-MM-DD
  guaranteeRequired: boolean;
  guaranteeAmount: number;
  status: TenderStatus;
  notes: string;
  checklist: TenderTechChecklist;
  floorCalc?: TenderFloorCalc;
  lineItems?: TenderLineItem[];
  prozorroUrl: string;
  zakupivliUrl: string;
}

export interface TenderCertificate {
  id: string;
  name: string;
  category: 'paper' | 'ink' | 'iso' | 'legal';
  issuer: string;
  validUntil: string; // YYYY-MM-DD
  fileName: string;
  mandatory: boolean;
}

export interface TenderEquipmentItem {
  id: string;
  name: string;
  type: string;
  format: string;
  year: number;
  ownership: 'Власність ТОВ «Едельвейс і К»' | 'Оренда (чинний договір)';
  qty: number;
}

export interface TenderStaffMember {
  id: string;
  fullName: string;
  position: string;
  experienceYears: number;
  education: string;
  employmentType: 'Основне місце роботи (штат)' | 'Сумісництво';
}

export interface TenderAnalogContract {
  id: string;
  contractNumber: string;
  date: string;
  clientName: string;
  clientEdrpou: string;
  subject: string;
  amount: number;
  hasAct: boolean;
  hasReviewLetter: boolean;
}

export interface TenderGuarantee {
  id: string;
  tenderId: string;
  prozorroId: string;
  tenderTitle: string;
  platform: TenderPlatform;
  type: 'bid_guarantee' | 'contract_guarantee' | 'platform_deposit';
  bankOrProvider: string;
  amount: number;
  commissionCost: number;
  issueDate: string;
  returnDeadline: string;
  status: 'active' | 'pending_return' | 'returned' | 'overdue';
  notes: string;
}

/**
 * Офіційна шкала тарифів майданчиків Prozorro (Zakupivli.Pro, SmartTender, E-Tender)
 * за подання тендерної пропозиції залежно від очікуваної вартості (Постанова КМУ №166)
 */
export function getProzorroPlatformFee(expectedValue: number): number {
  if (expectedValue <= 20000) return 17;
  if (expectedValue <= 50000) return 119;
  if (expectedValue <= 200000) return 340;
  if (expectedValue <= 1000000) return 510;
  if (expectedValue <= 4000000) return 1700;
  return 3400;
}

export const PRINTING_CPV_CODES = [
  {
    code: '22000000-0',
    name: 'Друкована продукція та супутня продукція (загальний)',
    prozorroSearch: 'https://prozorro.gov.ua/search/tender?cpv=22000000-0',
    zakupivliSearch: 'https://zakupivli.pro/gov/tenders?cpv=22000000-0'
  },
  {
    code: '22110000-4',
    name: 'Друковані книги, підручники, брошури',
    prozorroSearch: 'https://prozorro.gov.ua/search/tender?cpv=22110000-4',
    zakupivliSearch: 'https://zakupivli.pro/gov/tenders?cpv=22110000-4'
  },
  {
    code: '22212000-9',
    name: 'Періодичні видання та журнали',
    prozorroSearch: 'https://prozorro.gov.ua/search/tender?cpv=22212000-9',
    zakupivliSearch: 'https://zakupivli.pro/gov/tenders?cpv=22212000-9'
  },
  {
    code: '22810000-1',
    name: 'Паперові або картонні реєстри, бланки, журнали обліку',
    prozorroSearch: 'https://prozorro.gov.ua/search/tender?cpv=22810000-1',
    zakupivliSearch: 'https://zakupivli.pro/gov/tenders?cpv=22810000-1'
  },
  {
    code: '22462000-6',
    name: 'Рекламні матеріали, буклети, листівки, плакати',
    prozorroSearch: 'https://prozorro.gov.ua/search/tender?cpv=22462000-6',
    zakupivliSearch: 'https://zakupivli.pro/gov/tenders?cpv=22462000-6'
  },
  {
    code: '22900000-9',
    name: 'Інша друкована продукція (календарі, папки, дипломи)',
    prozorroSearch: 'https://prozorro.gov.ua/search/tender?cpv=22900000-9',
    zakupivliSearch: 'https://zakupivli.pro/gov/tenders?cpv=22900000-9'
  }
];

export const INITIAL_TENDERS: TenderItem[] = [
  {
    id: 'tnd-1',
    prozorroId: 'UA-2026-11-28-004512-a',
    platform: 'Prozorro',
    title: 'Друк класних журналів та шкільних реєстрів обліку успішності (А4, тверда палітурка)',
    organizer: 'Департамент освіти Вінницької міської ради',
    organizerEdrpou: '02141532',
    region: 'Вінницька область',
    cpvCode: '22810000-1',
    cpvName: 'Паперові або картонні реєстри',
    expectedValue: 285000,
    minStepPct: 0.5,
    withVat: true,
    quantityDesc: '3 200 прим., А4, блок 80г офсет 1+1 (96 стор.), тверда палітурка 7БЦ',
    estimatedProdHours: 36,
    submissionDeadline: '2026-12-08 18:00',
    auctionDate: '2026-12-09 11:30',
    deliveryDeadline: '2026-12-25',
    guaranteeRequired: true,
    guaranteeAmount: 8550,
    status: 'evaluating',
    notes: 'Потрібен сертифікат СЕС на офсетний папір та 1 аналогічний договір за 2024–2026 рр. Відстрочка оплати 15 банківських днів.',
    checklist: {
      paperInStock: true,
      formatFitsEquipment: true,
      deadlineRealistic: true,
      noDiscriminatoryReqs: true,
      paymentTermsSafe: true
    },
    floorCalc: {
      paperCost: 78400,
      ctpAndPrepressCost: 6200,
      inkAndChemCost: 4800,
      printAndPostpressCost: 68500,
      deliveryCost: 3500,
      platformFee: 510,
      guaranteeFee: 1800,
      includeVat: true,
      targetMarginPct: 28,
      floorPriceNoVat: 163710,
      floorPriceWithVat: 196452,
      recommendedBid: 251459
    },
    prozorroUrl: 'https://prozorro.gov.ua/tender/UA-2026-11-28-004512-a',
    zakupivliUrl: 'https://zakupivli.pro/gov/tenders/UA-2026-11-28-004512-a'
  },
  {
    id: 'tnd-2',
    prozorroId: 'UA-2026-11-29-008921-b',
    platform: 'Zakupivli.Pro',
    title: 'Комерційна закупівля: друк корпоративних глянцевих журналів та каталогів продукції А4',
    organizer: 'ПрАТ «МХП» (Комерційні торги)',
    organizerEdrpou: '25412361',
    region: 'Київська / Вінницька обл.',
    cpvCode: '22212000-9',
    cpvName: 'Періодичні видання',
    expectedValue: 420000,
    minStepPct: 1.0,
    withVat: true,
    quantityDesc: '5 000 прим., А4, 48 стор., крейда 130г (4+4), обкл. 250г + мат. ламінація, КБС',
    estimatedProdHours: 48,
    submissionDeadline: '2026-12-06 16:00',
    auctionDate: '2026-12-07 14:00',
    deliveryDeadline: '2026-12-22',
    guaranteeRequired: false,
    guaranteeAmount: 0,
    status: 'preparing',
    notes: 'Комерційний редукціон на Zakupivli.Pro. Обов’язково подати 2 зразки паперу та КП з тиражною сіткою.',
    checklist: {
      paperInStock: true,
      formatFitsEquipment: true,
      deadlineRealistic: true,
      noDiscriminatoryReqs: true,
      paymentTermsSafe: true
    },
    floorCalc: {
      paperCost: 124000,
      ctpAndPrepressCost: 11400,
      inkAndChemCost: 9200,
      printAndPostpressCost: 94000,
      deliveryCost: 6500,
      platformFee: 510,
      guaranteeFee: 0,
      includeVat: true,
      targetMarginPct: 30,
      floorPriceNoVat: 245610,
      floorPriceWithVat: 294732,
      recommendedBid: 383152
    },
    prozorroUrl: 'https://prozorro.gov.ua/tender/UA-2026-11-29-008921-b',
    zakupivliUrl: 'https://zakupivli.pro/commercial/tenders/UA-2026-11-29-008921-b'
  },
  {
    id: 'tnd-3',
    prozorroId: 'UA-2026-11-30-001104-a',
    platform: 'Prozorro',
    title: 'Виготовлення медичних бланків, карток пацієнта та журналів реєстрації (офсет 70–80г)',
    organizer: 'КНП «Вінницька обласна клінічна лікарня ім. М.І. Пирогова»',
    organizerEdrpou: '01982726',
    region: 'Вінницька область',
    cpvCode: '22810000-1',
    cpvName: 'Паперові або картонні реєстри',
    expectedValue: 164000,
    minStepPct: 0.5,
    withVat: true,
    quantityDesc: '120 000 бланків А4/А5 (офсет 70г, 1+1) + 450 журналів обліку',
    estimatedProdHours: 22,
    submissionDeadline: '2026-12-10 12:00',
    auctionDate: '2026-12-11 10:15',
    deliveryDeadline: '2026-12-28',
    guaranteeRequired: false,
    guaranteeAmount: 0,
    status: 'new',
    notes: 'Поставка партіями за заявками до кінця місяця. Дуже зручно по логістиці (м. Вінниця).',
    checklist: {
      paperInStock: true,
      formatFitsEquipment: true,
      deadlineRealistic: true,
      noDiscriminatoryReqs: true,
      paymentTermsSafe: false
    },
    prozorroUrl: 'https://prozorro.gov.ua/tender/UA-2026-11-30-001104-a',
    zakupivliUrl: 'https://zakupivli.pro/gov/tenders/UA-2026-11-30-001104-a'
  },
  {
    id: 'tnd-4',
    prozorroId: 'UA-2026-11-22-007310-c',
    platform: 'Prozorro',
    title: 'Друк інформаційних буклетів А4 (2 фальці) та квартальних календарів на 2027 рік',
    organizer: 'АТ «Вінницяобленерго»',
    organizerEdrpou: '00130694',
    region: 'Вінницька область',
    cpvCode: '22462000-6',
    cpvName: 'Рекламні матеріали',
    expectedValue: 198000,
    minStepPct: 1.0,
    withVat: true,
    quantityDesc: '15 000 буклетів А4 (130г 4+4) + 800 квартальних календарів на 3 пружини',
    estimatedProdHours: 28,
    submissionDeadline: '2026-12-03 17:00',
    auctionDate: '2026-12-04 13:45',
    deliveryDeadline: '2026-12-18',
    guaranteeRequired: true,
    guaranteeAmount: 5940,
    status: 'submitted',
    notes: 'Пропозицію подано через Zakupivli.Pro. Банківську гарантію ПриватБанку завантажено з КЕП.',
    checklist: {
      paperInStock: true,
      formatFitsEquipment: true,
      deadlineRealistic: true,
      noDiscriminatoryReqs: true,
      paymentTermsSafe: true
    },
    floorCalc: {
      paperCost: 54000,
      ctpAndPrepressCost: 4800,
      inkAndChemCost: 3900,
      printAndPostpressCost: 46000,
      deliveryCost: 1500,
      platformFee: 340,
      guaranteeFee: 1500,
      includeVat: true,
      targetMarginPct: 26,
      floorPriceNoVat: 112040,
      floorPriceWithVat: 134448,
      recommendedBid: 169404
    },
    prozorroUrl: 'https://prozorro.gov.ua/tender/UA-2026-11-22-007310-c',
    zakupivliUrl: 'https://zakupivli.pro/gov/tenders/UA-2026-11-22-007310-c'
  },
  {
    id: 'tnd-5',
    prozorroId: 'UA-2026-11-15-003208-a',
    platform: 'Prozorro',
    title: 'Видання навчально-методичних посібників та робочих зошитів (А5, 64 стор.)',
    organizer: 'Вінницький національний технічний університет (ВНТУ)',
    organizerEdrpou: '02070693',
    region: 'Вінницька область',
    cpvCode: '22110000-4',
    cpvName: 'Друковані книги',
    expectedValue: 142000,
    minStepPct: 0.5,
    withVat: true,
    quantityDesc: '2 000 прим., А5, 64 стор., офсет 80г (1+1), обкл. 250г (4+0), скоба',
    estimatedProdHours: 18,
    submissionDeadline: '2026-11-20 18:00',
    auctionDate: '2026-11-21 11:00',
    deliveryDeadline: '2026-12-15',
    guaranteeRequired: false,
    guaranteeAmount: 0,
    status: 'won',
    notes: 'Аукціон виграно зі ставкою 128 400 ₴ (вище цінового дна на 24%). Договір підписано, можна передавати у виробництво.',
    checklist: {
      paperInStock: true,
      formatFitsEquipment: true,
      deadlineRealistic: true,
      noDiscriminatoryReqs: true,
      paymentTermsSafe: true
    },
    prozorroUrl: 'https://prozorro.gov.ua/tender/UA-2026-11-15-003208-a',
    zakupivliUrl: 'https://zakupivli.pro/gov/tenders/UA-2026-11-15-003208-a',
    lineItems: [
      { id: 'li-5-1', name: 'Навчально-методичний посібник А5 (64 стор., скоба)', format: '148×210 мм', paper: 'Офсет 80 г/м²', qty: 1200, shippedQty: 1200, unitCost: 34.5, unitPrice: 48.0 },
      { id: 'li-5-2', name: 'Робочий зошит студента А5 (48 стор., скоба)', format: '148×210 мм', paper: 'Офсет 80 г/м²', qty: 800, shippedQty: 400, unitCost: 26.2, unitPrice: 36.5 }
    ]
  }
];

export const INITIAL_TENDER_EVENTS: TenderActivityEvent[] = [
  { id: 'ev-1', timestamp: '11.12, 10:42', tenderId: 'tnd-5', text: 'Часткове відвантаження по тендеру ВНТУ (1 600 з 2 000 шт)', severity: 'success' },
  { id: 'ev-2', timestamp: '10.12, 16:15', tenderId: 'tnd-4', text: 'Подано пропозицію на Zakupivli.Pro (АТ «Вінницяобленерго»)', severity: 'info' },
  { id: 'ev-3', timestamp: '10.12, 11:20', text: 'Протерміновано повернення застави БГ — Держгеокадастр (12 400 ₴)', severity: 'warning' },
  { id: 'ev-4', timestamp: '09.12, 14:05', tenderId: 'tnd-1', text: 'Зафіксовано «цінове дно» 196 452 ₴ для лоту Департаменту освіти ВМР', severity: 'info' },
  { id: 'ev-5', timestamp: '09.12, 09:30', tenderId: 'tnd-3', text: 'Новий лот CPV 22810000-1: КНП «ВОКЛ ім. Пирогова» (164 000 ₴)', severity: 'info' }
];

export const INITIAL_CERTIFICATES: TenderCertificate[] = [
  {
    id: 'cert-1',
    name: 'Висновок державної СЕС на папір офсетний та крейдований (Arctic Paper / Sappi)',
    category: 'paper',
    issuer: 'Держпродспоживслужба України',
    validUntil: '2027-06-30',
    fileName: 'SES_Paper_Offset_Coated_2027.pdf',
    mandatory: true
  },
  {
    id: 'cert-2',
    name: 'Сертифікат екологічності FSC® Chain-of-Custody (папір європейського виробництва)',
    category: 'paper',
    issuer: 'FSC International / ТОВ «Папірус-Постач»',
    validUntil: '2027-03-15',
    fileName: 'FSC_Certificate_Paper_2027.pdf',
    mandatory: false
  },
  {
    id: 'cert-3',
    name: 'Сертифікат якості та паспорт безпеки на офсетні фарби (Hubergroup / Flint Group)',
    category: 'ink',
    issuer: 'Hubergroup Deutschland GmbH',
    validUntil: '2027-01-20',
    fileName: 'Hubergroup_Inks_Safety_ISO.pdf',
    mandatory: true
  },
  {
    id: 'cert-4',
    name: 'Сертифікат системи управління якістю ISO 9001:2015 (Поліграфічне виробництво)',
    category: 'iso',
    issuer: 'Орган сертифікації «УкрСЕПРО»',
    validUntil: '2026-12-28',
    fileName: 'ISO_9001_Edelveis_2026.pdf',
    mandatory: false
  },
  {
    id: 'cert-5',
    name: 'Витяг з ЄДР, Статут ТОВ «Едельвейс і К» та Витяг платника ПДВ (актуальні)',
    category: 'legal',
    issuer: 'Міністерство юстиції / ДПС України',
    validUntil: '2027-12-31',
    fileName: 'Edelveis_EDR_Statut_PDV.pdf',
    mandatory: true
  },
  {
    id: 'cert-6',
    name: 'Довідка за ст. 17 Закону «Про публічні закупівлі» (відсутність підстав для відмови)',
    category: 'legal',
    issuer: 'ТОВ «Едельвейс і К» (підпис КЕП директора)',
    validUntil: '2027-12-31',
    fileName: 'Dovidka_St17_Prozorro_Template.pdf',
    mandatory: true
  }
];

export const INITIAL_EQUIPMENT: TenderEquipmentItem[] = [
  {
    id: 'eq-1',
    name: 'Heidelberg Speedmaster SM 74-4',
    type: 'Листова офсетна друкарська машина (4 фарби + переворот)',
    format: 'B2 (520×740 мм)',
    year: 2016,
    ownership: 'Власність ТОВ «Едельвейс і К»',
    qty: 1
  },
  {
    id: 'eq-2',
    name: 'Kodak Trendsetter 800 CTP',
    type: 'Термальний комплекс експонування офсетних форм CTP',
    format: 'B1/B2',
    year: 2019,
    ownership: 'Власність ТОВ «Едельвейс і К»',
    qty: 1
  },
  {
    id: 'eq-3',
    name: 'Konica Minolta AccurioPress C4070',
    type: 'Промислова цифрова друкарська машина (оперативні тиражі)',
    format: 'SRA3 (320×450 мм)',
    year: 2022,
    ownership: 'Власність ТОВ «Едельвейс і К»',
    qty: 1
  },
  {
    id: 'eq-4',
    name: 'Heidelberg Stahlfolder Ti 52',
    type: 'Касетна фальцювальна машина для зошитів і буклетів',
    format: 'B2',
    year: 2017,
    ownership: 'Власність ТОВ «Едельвейс і К»',
    qty: 1
  },
  {
    id: 'eq-5',
    name: 'Horizon StitchLiner 5500 + КБС BQ-270',
    type: 'Лінія шиття на скобу (ВШРА) та термоклейове скріплення (КБС)',
    format: 'A6–A3',
    year: 2018,
    ownership: 'Власність ТОВ «Едельвейс і К»',
    qty: 1
  },
  {
    id: 'eq-6',
    name: 'Polar 115 X + Ламінатор рулонний YDFM-720',
    type: 'Паперорізальна гільйотина та промислова ламінація',
    format: '1150 мм / B2',
    year: 2018,
    ownership: 'Власність ТОВ «Едельвейс і К»',
    qty: 2
  }
];

export const INITIAL_TENDER_STAFF: TenderStaffMember[] = [
  {
    id: 'st-1',
    fullName: 'Іванюк Вадим Олександрович',
    position: 'Технолог поліграфічного виробництва (напрям рулонної етикетки)',
    experienceYears: 9,
    education: 'Вища технічна (Поліграфічне виробництво)',
    employmentType: 'Основне місце роботи (штат)'
  },
  {
    id: 'st-2',
    fullName: 'Костенюк Наталія Анатоліївна',
    position: 'Провідний технолог поліграфічного виробництва',
    experienceYears: 12,
    education: 'Вища (Видавничо-поліграфічна справа)',
    employmentType: 'Основне місце роботи (штат)'
  },
  {
    id: 'st-3',
    fullName: 'Тимчишин Артур',
    position: 'Технолог виробничого циклу',
    experienceYears: 7,
    education: 'Вища технічна',
    employmentType: 'Основне місце роботи (штат)'
  },
  {
    id: 'st-4',
    fullName: 'Бурдига Тарас Сергійович',
    position: 'Друкар офсетного та цифрового друку (Dominant / Performa)',
    experienceYears: 11,
    education: 'Професійно-технічна (Поліграфічне виробництво)',
    employmentType: 'Основне місце роботи (штат)'
  },
  {
    id: 'st-5',
    fullName: 'Горобчук Геннадій Вікторович',
    position: 'Друкар офсетного друку (Planeta / Roland)',
    experienceYears: 14,
    education: 'Професійно-технічна',
    employmentType: 'Основне місце роботи (штат)'
  },
  {
    id: 'st-6',
    fullName: 'Маркович Олександр Михайлович',
    position: 'Різальник паперу (гільйотина, розпуск A1)',
    experienceYears: 10,
    education: 'Середня спеціальна',
    employmentType: 'Основне місце роботи (штат)'
  },
  {
    id: 'st-7',
    fullName: 'Бабій Владислав',
    position: 'Дизайнер / Prepress (листовий та рулонний друк)',
    experienceYears: 6,
    education: 'Вища (Комп’ютерний дизайн та Prepress)',
    employmentType: 'Основне місце роботи (штат)'
  },
  {
    id: 'st-8',
    fullName: 'Мороз Віталій Іванович',
    position: 'Завідувач складу матеріалів та готової продукції',
    experienceYears: 10,
    education: 'Середня спеціальна',
    employmentType: 'Основне місце роботи (штат)'
  }
];

export const INITIAL_ANALOG_CONTRACTS: TenderAnalogContract[] = [
  {
    id: 'ac-1',
    contractNumber: '№ 142/25-П',
    date: '2025-09-14',
    clientName: 'Департамент освіти Вінницької міської ради',
    clientEdrpou: '02141532',
    subject: 'Виготовлення класних журналів та облікових реєстрів (2 800 шт)',
    amount: 248500,
    hasAct: true,
    hasReviewLetter: true
  },
  {
    id: 'ac-2',
    contractNumber: '№ 88/25-К',
    date: '2025-05-22',
    clientName: 'КНП «Вінницька міська клінічна лікарня №1»',
    clientEdrpou: '01982710',
    subject: 'Друк медичної бланкової продукції та журналів реєстрації (95 000 шт)',
    amount: 134200,
    hasAct: true,
    hasReviewLetter: true
  },
  {
    id: 'ac-3',
    contractNumber: '№ 204/24-Д',
    date: '2024-11-10',
    clientName: 'Вінницький національний медичний університет',
    clientEdrpou: '02010669',
    subject: 'Друк навчальних посібників, наукових журналів та буклетів А4/А5',
    amount: 312000,
    hasAct: true,
    hasReviewLetter: true
  }
];

export const INITIAL_GUARANTEES: TenderGuarantee[] = [
  {
    id: 'gr-1',
    tenderId: 'tnd-4',
    prozorroId: 'UA-2026-11-22-007310-c',
    tenderTitle: 'Буклети А4 та квартальні календарі — АТ «Вінницяобленерго»',
    platform: 'Prozorro',
    type: 'bid_guarantee',
    bankOrProvider: 'АТ КБ «ПриватБанк» (Електронна БГ з КЕП)',
    amount: 5940,
    commissionCost: 1500,
    issueDate: '2026-11-28',
    returnDeadline: '2026-12-20',
    status: 'active',
    notes: 'Забезпечення тендерної пропозиції 3%. Автоматично розкривається після підписання договору.'
  },
  {
    id: 'gr-2',
    tenderId: 'tnd-1',
    prozorroId: 'UA-2026-11-28-004512-a',
    tenderTitle: 'Класні журнали А4 — Департамент освіти ВМР',
    platform: 'Prozorro',
    type: 'bid_guarantee',
    bankOrProvider: 'Ощадбанк / ПриватБанк (очікує оформлення)',
    amount: 8550,
    commissionCost: 1800,
    issueDate: '2026-12-04',
    returnDeadline: '2026-12-30',
    status: 'active',
    notes: 'Потрібно оформити за 2 дні до дедлайну подачі (08.12).'
  },
  {
    id: 'gr-3',
    tenderId: 'deposit-zakupivli',
    prozorroId: 'БАЛАНС-ZP-2026',
    tenderTitle: 'Поповнення балансу майданчика Zakupivli.Pro (оплата участі в торгах)',
    platform: 'Zakupivli.Pro',
    type: 'platform_deposit',
    bankOrProvider: 'ТОВ «Закупівлі.Про» (особовий рахунок)',
    amount: 5000,
    commissionCost: 0,
    issueDate: '2026-11-15',
    returnDeadline: '2027-11-15',
    status: 'active',
    notes: 'Робочий депозит для швидкої оплати тарифів подання пропозицій (340–1700 ₴ за лот).'
  },
  {
    id: 'gr-4',
    tenderId: 'tnd-old-1',
    prozorroId: 'UA-2026-10-05-009112-a',
    tenderTitle: 'Бланки суворої звітності — Держгеокадастр',
    platform: 'Prozorro',
    type: 'contract_guarantee',
    bankOrProvider: 'АТ «Райффайзен Банк» (Депозит забезпечення договору)',
    amount: 12400,
    commissionCost: 0,
    issueDate: '2026-10-18',
    returnDeadline: '2026-11-28',
    status: 'overdue',
    notes: 'УВАГА: Товар відвантажено 20.11, акт підписано. Протерміновано 5-денний строк повернення застави — надіслати лист-вимогу!'
  }
];

import React, { useState, useMemo } from 'react';
import html2pdf from 'html2pdf.js';
import { useApp } from '../context/AppContext';
import { 
  Plus, 
  Search, 
  ArrowRight,
  User,
  XCircle,
  Sliders,
  Archive,
  RotateCcw,
  Clock,
  AlertTriangle,
  Star,
  Copy,
  Info,
  ChevronDown,
  ChevronUp,
  Download,
  PackageCheck,
  Truck,
  ShieldAlert,
  LayoutList,
  Kanban,
  Building2,
  CheckCircle2,
  Receipt
} from 'lucide-react';
import type { Order, TaskItem } from '../types';
import { NotesSection } from './NotesSection';
import { CheckSquare, UserPlus, FileText } from 'lucide-react';
import { PIPELINE_STAGES } from '../data/pipelineStages';
import { formatPhoneNumber } from '../utils/phoneFormatter';

export const Deals: React.FC = () => {
  const { 
    orders, 
    updateOrderStatus, 
    updateOrder, 
    clients, 
    customFields, 
    addSystemNotification,
    materials,
    updateMaterialStock,
    transitionMatrix,
    stageDurations,
    addOrder,
    addClient,
    addTask
  } = useApp();

  const [activePipeline, setActivePipeline] = useState<'b2b' | 'pos'>('b2b');
  const [b2bViewMode, setB2bViewMode] = useState<'commercial' | 'kanban'>('commercial');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [claimDrafts, setClaimDrafts] = useState<Record<string, string>>({});
  const [endClientDrafts, setEndClientDrafts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showFunnelGuideModal, setShowFunnelGuideModal] = useState(false);

  // Create Deal Modal State
  const [showAddDealModal, setShowAddDealModal] = useState(false);
  const [dealName, setDealName] = useState('');
  const [dealEndClientName, setDealEndClientName] = useState('');
  const [dealCategory, setDealCategory] = useState('Листова продукція');
  const [dealPaperType, setDealPaperType] = useState<'offset' | 'gazetka' | 'coated'>('coated');
  const [dealFormat, setDealFormat] = useState('A4');
  const [dealQuantity, setDealQuantity] = useState<number>(1000);
  const [dealFinalPrice, setDealFinalPrice] = useState<number>(1250);
  const [dealPrepayment, setDealPrepayment] = useState<number>(625);
  const [dealNotes, setDealNotes] = useState('');
  const [dealIsImportant, setDealIsImportant] = useState(false);

  // Client Selection / Inline Creation State
  const [clientMode, setClientMode] = useState<'existing' | 'new'>('existing');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientCity, setNewClientCity] = useState('Вінниця');
  const [newClientDiscount, setNewClientDiscount] = useState<number>(0);

  // Inline Task Creation State
  const [createLinkedTask, setCreateLinkedTask] = useState(true);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskType, setTaskType] = useState<TaskItem['type']>('Перевірка макета');
  const [taskAssignee, setTaskAssignee] = useState('Анна (Дизайнер)');
  const [taskDeadline, setTaskDeadline] = useState(new Date().toISOString().split('T')[0]);
  const [taskDeadlineTime, setTaskDeadlineTime] = useState('15:00');
  const [taskPriority, setTaskPriority] = useState<TaskItem['priority']>('medium');

  const handleCreateDealSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealName.trim()) {
      alert('Будь ласка, введіть назву угоди!');
      return;
    }

    let finalClientId = selectedClientId;
    let finalClientName = '';

    if (clientMode === 'new') {
      if (!newClientName.trim()) {
        alert("Введіть назву або ім'я нового замовника!");
        return;
      }
      const created = addClient({
        name: newClientName.trim(),
        contact: newClientName.trim(),
        phone: newClientPhone.trim(),
        email: newClientEmail.trim(),
        city: newClientCity.trim() || 'Вінниця',
        discount: Number(newClientDiscount) || 0,
        tags: ['Новий замовник'],
        type: 'client'
      });
      finalClientId = created.id;
      finalClientName = created.name;
    } else {
      if (!finalClientId && clients.length > 0) {
        finalClientId = clients[0].id;
      }
      finalClientName = clients.find(c => c.id === finalClientId)?.name || 'Покупець';
    }

    const priceNum = Number(dealFinalPrice) || 0;
    const prepayNum = Number(dealPrepayment) || 0;
    const paymentStatus = prepayNum >= priceNum && priceNum > 0 ? 'paid' : (prepayNum > 0 ? 'partial' : 'unpaid');

    const newDeal = addOrder({
      name: dealName.trim(),
      clientId: finalClientId,
      category: dealCategory,
      quantity: Number(dealQuantity) || 1,
      packingCount: 100,
      paperType: dealPaperType,
      paperName: dealPaperType === 'coated' ? 'Крейдований 130г' : (dealPaperType === 'offset' ? 'Офсет 80г' : 'Газетка 45г'),
      colors: '4+4',
      isSamNaSebe: false,
      designCost: 0,
      margin: 50,
      machine: 'Цифрова машина',
      format: dealFormat,
      physicalSheets: Number(dealQuantity) || 1,
      itemsPerSheet: 1,
      subtotal: priceNum,
      marginAmount: 0,
      finalPrice: priceNum,
      unitPrice: Number((priceNum / (Number(dealQuantity) || 1)).toFixed(2)),
      paymentStatus: paymentStatus,
      prepayment: prepayNum,
      notes: dealNotes.trim(),
      isImportant: dealIsImportant,
      endClientName: dealEndClientName.trim() || undefined,
      paperReserved: false,
      shippedQuantity: 0,
      timeline: [
        {
          id: `tl-${Date.now()}`,
          date: new Date().toISOString(),
          text: `Замовлення створено (${dealQuantity} шт, ${priceNum.toLocaleString()} ₴)`
        }
      ]
    });

    // Create linked task if checked
    if (createLinkedTask) {
      const defaultTaskTitle = taskTitle.trim() || `Перевірити макет та узгодити деталі по угоді "${newDeal.name}"`;
      addTask({
        title: defaultTaskTitle,
        type: taskType,
        assignee: taskAssignee,
        deadline: taskDeadline || new Date().toISOString().split('T')[0],
        deadlineTime: taskDeadlineTime || '15:00',
        priority: taskPriority,
        status: 'todo',
        clientName: finalClientName,
        dealName: newDeal.name,
        dealId: newDeal.id,
        clientId: finalClientId,
        checklist: [
          { id: 'c-init-1', text: "Зв'язатися з замовником та підтвердити технічні параметри", checked: false },
          { id: 'c-init-2', text: "Перевірити готовність файлів до друку", checked: false }
        ]
      });
    }

    addSystemNotification(`🎉 Створено нову угоду "${newDeal.name}" (${priceNum.toLocaleString()} ₴)${createLinkedTask ? " та прив'язане завдання" : ""}`);

    // Reset Form
    setDealName('');
    setDealEndClientName('');
    setDealQuantity(1000);
    setDealFinalPrice(1250);
    setDealPrepayment(625);
    setDealNotes('');
    setDealIsImportant(false);
    setClientMode('existing');
    setNewClientName('');
    setNewClientPhone('');
    setNewClientEmail('');
    setTaskTitle('');
    setShowAddDealModal(false);
  };


  // Filters state
  const [importantFilter, setImportantFilter] = useState<'all' | 'important'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'unpaid' | 'partial' | 'paid'>('all');

  // TTN Auto Description setting toggle
  const [autoDescTtn, setAutoDescTtn] = useState(true);

  // Dynamic Column Settings
  const [showProductCol, setShowProductCol] = useState(true);
  const [showTtnNumberCol, setShowTtnNumberCol] = useState(true);
  const [showTtnStatusCol, setShowTtnStatusCol] = useState(true);

  // POS Cash Register simulation state
  const [posItems, setPosItems] = useState<{ id: string; name: string; price: number; qty: number }[]>([
    { id: 'P1', name: 'Папір А4 80г (пачка)', price: 180, qty: 5 },
    { id: 'P2', name: 'Конверти крафт С6 (100 шт)', price: 120, qty: 2 }
  ]);

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const matchesSearch = o.name.toLowerCase().includes(search.toLowerCase()) || o.id.toLowerCase().includes(search.toLowerCase());
      const matchesImportant = importantFilter === 'all' || o.isImportant;
      const matchesPayment = paymentFilter === 'all' || o.paymentStatus === paymentFilter;
      return matchesSearch && matchesImportant && matchesPayment;
    });
  }, [orders, search, importantFilter, paymentFilter]);

  const getStageHeaderColor = (stage: Order['status']) => {
    switch (stage) {
      case 'design': return '#475569';
      case 'print_queue': return '#eab308';
      case 'printing': return '#f97316';
      case 'post_press': return '#6366f1';
      case 'ready': return '#10b981';
      default: return '#94a3b8';
    }
  };

  const getStageLabel = (stage: Order['status']) => {
    switch (stage) {
      case 'design': return 'Черга макетування';
      case 'print_queue': return 'Черга друку';
      case 'printing': return 'У друці';
      case 'post_press': return 'Післядрукарська обробка';
      case 'ready': return 'Готово до видачі';
      default: return 'Закрито';
    }
  };

  const getTtnStatusLabel = (status?: string) => {
    if (!status) return 'Немає';
    switch (status) {
      case 'created': return 'Створено ЕН';
      case 'in_transit': return 'У дорозі';
      case 'arrived': return 'Прибуло';
      case 'received': return 'Отримано';
      case 'refused': return 'Відмова';
      default: return status;
    }
  };

  const getClientName = (clientId: string) => {
    return clients.find(c => c.id === clientId)?.name || 'Покупець';
  };

  // Formula Evaluator Helper
  const evaluateFormula = (formula: string, values: Record<string, string | number>) => {
    try {
      let expr = formula;
      const regex = /\{([^}]+)\}/g;
      let match;
      while ((match = regex.exec(formula)) !== null) {
        const fieldName = match[1];
        const val = values[fieldName] !== undefined ? Number(values[fieldName]) : 0;
        expr = expr.replace(match[0], String(val));
      }
      if (/^[0-9+\-*/().\s]+$/.test(expr)) {
        const res = (0, eval)(expr);
        return typeof res === 'number' && !isNaN(res) ? res.toFixed(2) : '0.00';
      }
      return 'Некоректний вираз';
    } catch (e) {
      return 'Помилка';
    }
  };

  // SLA Overdue helper check
  const checkIsOverdue = (order: Order) => {
    if (!order.stageChangedAt || !order.stageChangedAt[order.status]) return false;
    const entryTime = new Date(order.stageChangedAt[order.status]).getTime();
    const now = new Date().getTime();
    const hoursSpent = (now - entryTime) / (1000 * 60 * 60);
    const limit = stageDurations[order.status] || 24;
    return hoursSpent > limit;
  };

  const getHoursOnStage = (order: Order) => {
    if (!order.stageChangedAt || !order.stageChangedAt[order.status]) return 0;
    const entryTime = new Date(order.stageChangedAt[order.status]).getTime();
    const now = new Date().getTime();
    return Math.floor((now - entryTime) / (1000 * 60 * 60));
  };

  // Manual Stock Write-off Action
  const handleManualWriteoff = (order: Order) => {
    const material = materials.find(m => m.type === order.paperType);
    if (!material) {
      alert('Не знайдено матеріалу на складі!');
      return;
    }

    if (material.quantity < order.physicalSheets) {
      alert('Недостатньо залишку на складі для списання!');
      return;
    }

    updateMaterialStock(material.id, material.quantity - order.physicalSheets);
    addSystemNotification(`📦 Ручне списання: Списано ${order.physicalSheets} арк. ${material.name} для угоди ${order.id}`);
    alert(`Матеріал ${material.name} (${order.physicalSheets} арк.) успішно списано зі складу!`);
  };

  // Manual Stock Return Action
  const handleManualReturn = (order: Order) => {
    const material = materials.find(m => m.type === order.paperType);
    if (!material) {
      alert('Не знайдено матеріалу на складі!');
      return;
    }

    updateMaterialStock(material.id, material.quantity + order.physicalSheets);
    addSystemNotification(`🔄 Ручне повернення: Повернуто ${order.physicalSheets} арк. ${material.name} з угоди ${order.id}`);
    alert(`Матеріал ${material.name} (${order.physicalSheets} арк.) повернуто на склад!`);
  };

  const handleToggleImportant = (order: Order) => {
    const updated = { ...order, isImportant: !order.isImportant };
    updateOrder(updated);
    if (selectedOrder?.id === order.id) {
      setSelectedOrder(updated);
    }
  };

  // Duplicate material/product within order
  const handleDuplicateProductInOrder = (order: Order) => {
    const doubledSheets = order.physicalSheets * 2;
    const doubledSubtotal = order.subtotal * 2;
    const doubledPrice = order.finalPrice * 2;
    const updated = {
      ...order,
      physicalSheets: doubledSheets,
      subtotal: doubledSubtotal,
      finalPrice: doubledPrice,
      quantity: order.quantity * 2
    };
    updateOrder(updated);
    setSelectedOrder(updated);
    addSystemNotification(`Дублювання: Подвоєно кількість товару в замовленні ${order.id}`);
    alert('Товар успішно продубльовано! Кількість та вартість оновлено.');
  };

  // --- B2B Commercial Automations (b2b.vn.ua patterns) ---
  const STAGES_ORDER: Order['status'][] = ['design', 'print_queue', 'printing', 'post_press', 'ready'];

  const formatTimelineDate = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso.slice(0, 16).replace('T', ' ');
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}.${mm} ${hh}:${min}`;
  };

  const appendOrderEvent = (order: Order, text: string, patch: Partial<Order> = {}) => {
    const existing = order.timeline || [
      { id: `tl-init-${order.id}`, date: order.createdAt, text: 'Замовлення створено у системі' }
    ];
    const updated: Order = {
      ...order,
      ...patch,
      timeline: [{ id: `tl-${Date.now()}`, date: new Date().toISOString(), text }, ...existing]
    };
    updateOrder(updated);
    if (selectedOrder?.id === order.id) setSelectedOrder(updated);
    return updated;
  };

  const handleTogglePaperReserve = (order: Order) => {
    const nextState = !order.paperReserved;
    appendOrderEvent(
      order,
      nextState
        ? `Зарезервовано папір (${order.paperName || order.paperType}, ${order.physicalSheets} арк.)`
        : 'Знято резерв паперу під замовлення',
      { paperReserved: nextState }
    );
    addSystemNotification(
      nextState
        ? `Резерв паперу активовано для ${order.id} (${order.physicalSheets} арк.)`
        : `Резерв паперу знято для ${order.id}`
    );
  };

  const handlePartialShipment = (order: Order, mode: 'quarter' | 'full') => {
    const current = order.shippedQuantity || 0;
    const step = Math.max(1, Math.ceil(order.quantity * 0.25));
    const nextQty = mode === 'full' ? order.quantity : Math.min(order.quantity, current + step);
    if (nextQty === current) return;
    const delta = nextQty - current;
    appendOrderEvent(
      order,
      `Відвантажено партію +${delta.toLocaleString()} шт (разом ${nextQty.toLocaleString()} з ${order.quantity.toLocaleString()} шт)`,
      { shippedQuantity: nextQty }
    );
    addSystemNotification(`Відвантаження ${order.id}: ${nextQty.toLocaleString()} / ${order.quantity.toLocaleString()} шт`);
  };

  const handleSaveEndClient = (order: Order) => {
    const val = (endClientDrafts[order.id] ?? order.endClientName ?? '').trim();
    appendOrderEvent(
      order,
      val ? `Оновлено кінцевого отримувача: ${val}` : 'Очищено поле кінцевого отримувача',
      { endClientName: val || undefined }
    );
  };

  const handleSaveClaim = (order: Order) => {
    const val = (claimDrafts[order.id] ?? '').trim();
    if (!val) return;
    appendOrderEvent(order, `Зафіксовано рекламацію / додрук: ${val}`, { claimNote: val });
    setClaimDrafts(prev => ({ ...prev, [order.id]: '' }));
    addSystemNotification(`Рекламація по ${order.id}: ${val}`);
  };

  const handleAdvanceStage = (order: Order) => {
    const idx = STAGES_ORDER.indexOf(order.status);
    if (idx < 0 || idx >= STAGES_ORDER.length - 1) return;
    const nextStage = STAGES_ORDER[idx + 1];
    updateOrderStatus(order.id, nextStage);
    appendOrderEvent(order, `Переведено на етап «${getStageLabel(nextStage)}»`, { status: nextStage });
  };

  const handleGenerateOrderPdf = (order: Order, docType: 'invoice' | 'delivery') => {
    const client = clients.find(c => c.id === order.clientId);
    const today = new Date().toLocaleDateString('uk-UA');
    const isInvoice = docType === 'invoice';
    const docNum = `${isInvoice ? 'РФ' : 'ВН'}-${order.id.replace(/[^0-9A-Za-z]/g, '')}`;
    const qtyForDoc = isInvoice ? order.quantity : (order.shippedQuantity && order.shippedQuantity > 0 ? order.shippedQuantity : order.quantity);
    const totalForDoc = isInvoice ? order.finalPrice : Number((order.unitPrice * qtyForDoc).toFixed(2));

    const container = document.createElement('div');
    container.style.padding = '28px';
    container.style.fontFamily = 'Inter, Arial, sans-serif';
    container.style.color = '#18181b';
    container.style.fontSize = '12px';
    container.innerHTML = `
      <div style="border-bottom: 2px solid #0f766e; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <div style="font-size: 16px; font-weight: 800; color: #0f766e;">ТОВ «ЕДЕЛЬВЕЙС І К»</div>
          <div style="font-size: 11px; color: #52525b; margin-top: 3px;">ЄДРПОУ 31548920 • м. Вінниця, вул. Поліграфічна, 14</div>
          <div style="font-size: 11px; color: #52525b;">IBAN UA453052990000026004016109842 в АТ КБ «ПриватБанк»</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 14px; font-weight: 800;">${isInvoice ? 'РАХУНОК НА ОПЛАТУ' : 'ВИДАТКОВА НАКЛАДНА'} № ${docNum}</div>
          <div style="font-size: 11px; color: #52525b; margin-top: 3px;">від ${today} • Замовлення ${order.id}</div>
        </div>
      </div>
      <div style="margin-bottom: 16px; line-height: 1.6;">
        <div><strong>Платник / Замовник:</strong> ${client?.name || 'Покупець'} ${client?.phone ? `(${client.phone})` : ''}</div>
        ${order.endClientName ? `<div><strong>Кінцевий отримувач:</strong> ${order.endClientName}</div>` : ''}
        <div><strong>Специфікація:</strong> ${order.format}, ${order.paperName || order.paperType}, кольоровість ${order.colors}</div>
      </div>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px;">
        <thead>
          <tr style="background: #f4f4f5; border-top: 1px solid #d4d4d8; border-bottom: 1px solid #d4d4d8;">
            <th style="padding: 8px; text-align: left; font-size: 11px;">№</th>
            <th style="padding: 8px; text-align: left; font-size: 11px;">Найменування продукції</th>
            <th style="padding: 8px; text-align: right; font-size: 11px;">Кількість</th>
            <th style="padding: 8px; text-align: right; font-size: 11px;">Ціна, грн</th>
            <th style="padding: 8px; text-align: right; font-size: 11px;">Сума, грн</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom: 1px solid #e4e4e7;">
            <td style="padding: 8px;">1</td>
            <td style="padding: 8px;"><strong>${order.name}</strong> (${order.category})</td>
            <td style="padding: 8px; text-align: right;">${qtyForDoc.toLocaleString()} шт</td>
            <td style="padding: 8px; text-align: right;">${order.unitPrice.toFixed(2)}</td>
            <td style="padding: 8px; text-align: right; font-weight: 700;">${totalForDoc.toLocaleString('uk-UA', { minimumFractionDigits: 2 })}</td>
          </tr>
        </tbody>
      </table>
      <div style="text-align: right; font-size: 14px; font-weight: 800; margin-bottom: 24px;">
        Разом до ${isInvoice ? 'сплати' : 'відвантаження'}: ${totalForDoc.toLocaleString('uk-UA', { minimumFractionDigits: 2 })} грн (без ПДВ)
      </div>
      <div style="display: flex; justify-content: space-between; margin-top: 32px; font-size: 11px; color: #52525b;">
        <div>Від постачальника: ___________________</div>
        <div>${isInvoice ? 'Термін дії рахунку: 3 банківські дні' : 'Отримав: ___________________'}</div>
      </div>
    `;

    html2pdf()
      .from(container)
      .set({
        margin: 8,
        filename: `${docNum}_${order.id}.pdf`,
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      })
      .save();

    appendOrderEvent(
      order,
      isInvoice
        ? `Згенеровано Рахунок на оплату PDF (${docNum}, ${totalForDoc.toLocaleString()} ₴)`
        : `Згенеровано Видаткову накладну PDF (${docNum}, ${qtyForDoc.toLocaleString()} шт)`
    );
    addSystemNotification(`PDF документ ${docNum} збережено для замовлення ${order.id}`);
  };

  // Urgent Action-First metrics
  const urgentUnpaidOrders = useMemo(
    () => orders.filter(o => o.paymentStatus !== 'paid'),
    [orders]
  );
  const urgentUnreservedOrders = useMemo(
    () => orders.filter(o => !o.paperReserved && (o.status === 'design' || o.status === 'print_queue')),
    [orders]
  );
  const urgentOverdueOrders = useMemo(
    () => orders.filter(o => checkIsOverdue(o)),
    [orders, stageDurations]
  );

  return (
    <div className="main-content" style={{ backgroundColor: 'var(--bg-system)' }}>
      <div className="header-title-container">
        <div>
          <h1 className="page-title">Угоди та Продажі</h1>
          <p className="subtitle">Керування воронками дистрибуції, B2B друком та роздрібними POS-чеками</p>
        </div>
        

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setShowAddDealModal(true)}
            className="ios-btn ios-btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', fontSize: '12px', fontWeight: '750' }}
          >
            <Plus size={16} />
            Створити угоду
          </button>

        <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', padding: '2px', borderRadius: '8px' }}>
          <button
            type="button"
            onClick={() => setActivePipeline('b2b')}
            className="ios-btn"
            style={{
              padding: '6px 12px',
              fontSize: '11px',
              borderRadius: '6px',
              backgroundColor: activePipeline === 'b2b' ? 'var(--primary)' : 'transparent',
              color: activePipeline === 'b2b' ? '#ffffff' : 'var(--text-dark)',
              fontWeight: activePipeline === 'b2b' ? '700' : '500'
            }}
          >
            B2B Воронка Друк
          </button>
          <button
            type="button"
            onClick={() => setActivePipeline('pos')}
            className="ios-btn"
            style={{
              padding: '6px 12px',
              fontSize: '11px',
              borderRadius: '6px',
              backgroundColor: activePipeline === 'pos' ? 'var(--primary)' : 'transparent',
              color: activePipeline === 'pos' ? '#ffffff' : 'var(--text-dark)',
              fontWeight: activePipeline === 'pos' ? '700' : '500'
            }}
          >
            Каса Роздрібу (POS)
          </button>
        </div>
        </div>
      </div>

      {activePipeline === 'b2b' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', flexGrow: 1 }}>
          
          {/* Filters Panel */}
          <div className="ios-card" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', width: '280px' }}>
                <Search style={{ position: 'absolute', left: '10px', top: '9px', color: 'var(--text-medium)' }} size={14} />
                <input 
                  placeholder="Пошук угоди..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ paddingLeft: '32px', height: '32px', fontSize: '12px', width: '100%', backgroundColor: 'var(--bg-card-subtle)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '12px' }}>
                <span style={{ fontWeight: '700', color: 'var(--text-medium)' }}>Важливість:</span>
                <select 
                  value={importantFilter} 
                  onChange={(e) => setImportantFilter(e.target.value as any)}
                  style={{ height: '32px', fontSize: '12px', width: '130px', backgroundColor: 'var(--bg-card-subtle)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                >
                  <option value="all">Всі угоди</option>
                  <option value="important">Важливі (VIP)</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '12px' }}>
                <span style={{ fontWeight: '700', color: 'var(--text-medium)' }}>Статус оплати:</span>
                <select 
                  value={paymentFilter} 
                  onChange={(e) => setPaymentFilter(e.target.value as any)}
                  style={{ height: '32px', fontSize: '12px', width: '140px', backgroundColor: 'var(--bg-card-subtle)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                >
                  <option value="all">Всі оплати</option>
                  <option value="unpaid">Неоплачені</option>
                  <option value="partial">Частково</option>
                  <option value="paid">Оплачені</option>
                </select>
              </div>

              {/* View Mode Switcher: Commercial B2B List vs Kanban */}
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '4px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', padding: '3px', borderRadius: '6px' }}>
                <button
                  type="button"
                  onClick={() => setB2bViewMode('commercial')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 11px',
                    fontSize: '12px',
                    fontWeight: b2bViewMode === 'commercial' ? 600 : 500,
                    borderRadius: '4px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: b2bViewMode === 'commercial' ? '#18181b' : 'transparent',
                    color: b2bViewMode === 'commercial' ? '#ffffff' : 'var(--text-medium)'
                  }}
                >
                  <LayoutList size={14} />
                  Комерційний список (B2B)
                </button>
                <button
                  type="button"
                  onClick={() => setB2bViewMode('kanban')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 11px',
                    fontSize: '12px',
                    fontWeight: b2bViewMode === 'kanban' ? 600 : 500,
                    borderRadius: '4px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: b2bViewMode === 'kanban' ? '#18181b' : 'transparent',
                    color: b2bViewMode === 'kanban' ? '#ffffff' : 'var(--text-medium)'
                  }}
                >
                  <Kanban size={14} />
                  Канбан-дошка
                </button>
              </div>
            </div>

            {b2bViewMode === 'kanban' && (
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '11px', borderTop: '1px solid var(--border-light)', paddingTop: '10px', color: 'var(--text-medium)' }}>
                <span style={{ fontWeight: '700', color: 'var(--text-medium)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Sliders size={12} />
                  Поля картки:
                </span>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: 'var(--text-dark)' }}>
                  <input type="checkbox" checked={showProductCol} onChange={(e) => setShowProductCol(e.target.checked)} />
                  Папір
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: 'var(--text-dark)' }}>
                  <input type="checkbox" checked={showTtnNumberCol} onChange={(e) => setShowTtnNumberCol(e.target.checked)} />
                  ТТН
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: 'var(--text-dark)' }}>
                  <input type="checkbox" checked={showTtnStatusCol} onChange={(e) => setShowTtnStatusCol(e.target.checked)} />
                  Статус ТТН
                </label>
              </div>
            )}
          </div>

          {/* Grid Layout of Pipeline / Commercial List */}
          <div style={{ display: 'grid', gridTemplateColumns: selectedOrder ? '1fr 370px' : '1fr', gap: '18px', alignItems: 'start' }}>
            {b2bViewMode === 'commercial' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
                {/* Action-First Strip ("Потребує вашої дії") */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                  <div
                    className="ios-card"
                    style={{
                      padding: '12px 14px',
                      borderLeft: urgentUnpaidOrders.length > 0 ? '3px solid #d97706' : '3px solid #0f766e',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-medium)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Потребує оплати
                      </div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-dark)', fontVariantNumeric: 'tabular-nums', marginTop: '2px' }}>
                        {urgentUnpaidOrders.length} замовлень • {urgentUnpaidOrders.reduce((s, o) => s + Math.max(0, o.finalPrice - (o.prepayment || 0)), 0).toLocaleString()} ₴
                      </div>
                    </div>
                    {urgentUnpaidOrders[0] && (
                      <button
                        type="button"
                        onClick={() => handleGenerateOrderPdf(urgentUnpaidOrders[0], 'invoice')}
                        className="ios-btn ios-btn-secondary"
                        style={{ padding: '6px 10px', fontSize: '11.5px', whiteSpace: 'nowrap' }}
                      >
                        <Receipt size={13} />
                        Рахунок PDF
                      </button>
                    )}
                  </div>

                  <div
                    className="ios-card"
                    style={{
                      padding: '12px 14px',
                      borderLeft: urgentUnreservedOrders.length > 0 ? '3px solid #0f766e' : '3px solid #15803d',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-medium)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Без резерву паперу
                      </div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-dark)', fontVariantNumeric: 'tabular-nums', marginTop: '2px' }}>
                        {urgentUnreservedOrders.length} у черзі запуску
                      </div>
                    </div>
                    {urgentUnreservedOrders[0] && (
                      <button
                        type="button"
                        onClick={() => handleTogglePaperReserve(urgentUnreservedOrders[0])}
                        className="ios-btn ios-btn-primary"
                        style={{ padding: '6px 10px', fontSize: '11.5px', whiteSpace: 'nowrap' }}
                      >
                        <PackageCheck size={13} />
                        Резерв ({urgentUnreservedOrders[0].id})
                      </button>
                    )}
                  </div>

                  <div
                    className="ios-card"
                    style={{
                      padding: '12px 14px',
                      borderLeft: urgentOverdueOrders.length > 0 ? '3px solid #dc2626' : '3px solid #15803d',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-medium)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Контроль SLA етапів
                      </div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: urgentOverdueOrders.length > 0 ? '#dc2626' : 'var(--text-dark)', fontVariantNumeric: 'tabular-nums', marginTop: '2px' }}>
                        {urgentOverdueOrders.length > 0 ? `${urgentOverdueOrders.length} прострочено` : 'Усі в межах SLA'}
                      </div>
                    </div>
                    {urgentOverdueOrders[0] ? (
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedOrderId(urgentOverdueOrders[0].id);
                          setSelectedOrder(urgentOverdueOrders[0]);
                        }}
                        className="ios-btn ios-btn-secondary"
                        style={{ padding: '6px 10px', fontSize: '11.5px', color: '#dc2626', borderColor: '#fca5a5' }}
                      >
                        <Clock size={13} />
                        Перевірити
                      </button>
                    ) : (
                      <CheckCircle2 size={18} style={{ color: '#15803d' }} />
                    )}
                  </div>
                </div>

                {/* Commercial B2B Expandable Order Rows */}
                <div className="ios-card" style={{ padding: 0, overflow: 'hidden' }}>
                  {/* Table Header */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(220px, 2.1fr) minmax(170px, 1.3fr) minmax(130px, 1fr) minmax(140px, 1fr) 115px 86px',
                      gap: '12px',
                      padding: '10px 16px',
                      backgroundColor: 'var(--bg-card-subtle)',
                      borderBottom: '1px solid var(--border-light)',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-medium)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em'
                    }}
                  >
                    <div>Замовлення / Отримувач</div>
                    <div>Прогрес (5 етапів)</div>
                    <div>Відвантаження</div>
                    <div>Папір / Оплата</div>
                    <div style={{ textAlign: 'right' }}>Сума</div>
                    <div style={{ textAlign: 'right' }}>Дії</div>
                  </div>

                  {filteredOrders.length === 0 ? (
                    <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-medium)', fontSize: '13px' }}>
                      Замовлень за вибраними фільтрами не знайдено.
                    </div>
                  ) : (
                    filteredOrders.map(order => {
                      const isExpanded = expandedOrderId === order.id;
                      const stageIdx = Math.max(0, STAGES_ORDER.indexOf(order.status));
                      const shipped = order.shippedQuantity || 0;
                      const shipPct = order.quantity > 0 ? Math.min(100, Math.round((shipped / order.quantity) * 100)) : 0;
                      const isOverdue = checkIsOverdue(order);
                      const timelineItems = order.timeline && order.timeline.length > 0
                        ? order.timeline
                        : [{ id: `init-${order.id}`, date: order.createdAt, text: 'Замовлення створено у системі' }];

                      return (
                        <div key={order.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                          {/* Collapsed Summary Row */}
                          <div
                            onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'minmax(220px, 2.1fr) minmax(170px, 1.3fr) minmax(130px, 1fr) minmax(140px, 1fr) 115px 86px',
                              gap: '12px',
                              padding: '12px 16px',
                              alignItems: 'center',
                              cursor: 'pointer',
                              backgroundColor: isExpanded ? 'var(--bg-card-subtle)' : 'var(--bg-card)',
                              transition: 'background-color 0.12s ease'
                            }}
                          >
                            {/* Col 1: Order + Client + End Client */}
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: 'var(--primary)' }}>
                                  {order.id}
                                </span>
                                {order.isImportant && <Star size={12} style={{ fill: '#d97706', color: '#d97706' }} />}
                                {isOverdue && (
                                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#dc2626', background: 'rgba(220,38,38,0.1)', padding: '1px 5px', borderRadius: '4px' }}>
                                    SLA +{getHoursOnStage(order)}г
                                  </span>
                                )}
                                {order.claimNote && (
                                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#b45309', background: 'rgba(217,119,6,0.12)', padding: '1px 5px', borderRadius: '4px' }}>
                                    Рекламація
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dark)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {order.name}
                              </div>
                              <div style={{ fontSize: '11.5px', color: 'var(--text-medium)', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', marginTop: '2px' }}>
                                <span>{getClientName(order.clientId)}</span>
                                {order.endClientName && (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '10.5px', color: '#0f766e', backgroundColor: 'rgba(15,118,110,0.08)', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                                    <Building2 size={10} />
                                    Отримувач: {order.endClientName}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Col 2: 5-Segment Progress Bar */}
                            <div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '3px', marginBottom: '5px' }}>
                                {STAGES_ORDER.map((st, idx) => (
                                  <div
                                    key={st}
                                    title={getStageLabel(st)}
                                    style={{
                                      height: '6px',
                                      borderRadius: '2px',
                                      backgroundColor: idx <= stageIdx ? (stageIdx === 4 ? '#15803d' : '#0f766e') : 'var(--border-light)'
                                    }}
                                  />
                                ))}
                              </div>
                              <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
                                {stageIdx + 1}/5 • {getStageLabel(order.status)}
                              </div>
                            </div>

                            {/* Col 3: Partial Shipment */}
                            <div>
                              <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-dark)', fontVariantNumeric: 'tabular-nums' }}>
                                {shipped.toLocaleString()} / {order.quantity.toLocaleString()} шт
                              </div>
                              <div style={{ height: '5px', backgroundColor: 'var(--border-light)', borderRadius: '3px', marginTop: '5px', overflow: 'hidden' }}>
                                <div style={{ width: `${shipPct}%`, height: '100%', backgroundColor: shipPct === 100 ? '#15803d' : '#0f766e' }} />
                              </div>
                            </div>

                            {/* Col 4: Paper Reserve & Payment */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                              <span
                                style={{
                                  fontSize: '10.5px',
                                  fontWeight: 600,
                                  padding: '2px 7px',
                                  borderRadius: '4px',
                                  backgroundColor: order.paperReserved ? 'rgba(15,118,110,0.1)' : 'rgba(217,119,6,0.1)',
                                  color: order.paperReserved ? '#0f766e' : '#b45309'
                                }}
                              >
                                {order.paperReserved ? 'Папір у резерві' : 'Без резерву паперу'}
                              </span>
                              <span
                                style={{
                                  fontSize: '10.5px',
                                  fontWeight: 600,
                                  padding: '2px 7px',
                                  borderRadius: '4px',
                                  backgroundColor:
                                    order.paymentStatus === 'paid'
                                      ? 'rgba(21,128,61,0.1)'
                                      : order.paymentStatus === 'partial'
                                      ? 'rgba(217,119,6,0.1)'
                                      : 'rgba(220,38,38,0.1)',
                                  color:
                                    order.paymentStatus === 'paid'
                                      ? '#15803d'
                                      : order.paymentStatus === 'partial'
                                      ? '#b45309'
                                      : '#dc2626'
                                }}
                              >
                                {order.paymentStatus === 'paid' ? 'Оплачено' : order.paymentStatus === 'partial' ? `Частково (${order.prepayment.toLocaleString()} ₴)` : 'Не оплачено'}
                              </span>
                            </div>

                            {/* Col 5: Price */}
                            <div style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                              <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-dark)' }}>
                                {order.finalPrice.toLocaleString()} ₴
                              </div>
                              <div style={{ fontSize: '11px', color: 'var(--text-medium)' }}>
                                {order.unitPrice.toFixed(2)} ₴/шт
                              </div>
                            </div>

                            {/* Col 6: Expand + Details */}
                            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '4px' }}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedOrder(selectedOrder?.id === order.id ? null : order);
                                }}
                                className="ios-btn ios-btn-secondary"
                                style={{ padding: '4px 8px', fontSize: '11px' }}
                                title="Відкрити бічну картку угоди"
                              >
                                Картка
                              </button>
                              <span style={{ color: 'var(--text-medium)', display: 'inline-flex', padding: '4px' }}>
                                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </span>
                            </div>
                          </div>

                          {/* Expanded Inline Commercial Drawer */}
                          {isExpanded && (
                            <div
                              style={{
                                padding: '16px',
                                backgroundColor: 'var(--bg-system)',
                                borderTop: '1px solid var(--border-light)',
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                                gap: '14px'
                              }}
                            >
                              {/* Panel 1: 1-Click Docs, Paper Reserve & Stage */}
                              <div className="ios-card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-medium)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  Документи та резерв (1 клік)
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleGenerateOrderPdf(order, 'invoice')}
                                    className="ios-btn ios-btn-secondary"
                                    style={{ justifyContent: 'center', fontSize: '11.5px', padding: '7px 10px' }}
                                  >
                                    <Download size={13} />
                                    Рахунок PDF
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleGenerateOrderPdf(order, 'delivery')}
                                    className="ios-btn ios-btn-secondary"
                                    style={{ justifyContent: 'center', fontSize: '11.5px', padding: '7px 10px' }}
                                  >
                                    <FileText size={13} />
                                    Видаткова PDF
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePaperReserve(order)}
                                  className={order.paperReserved ? 'ios-btn ios-btn-secondary' : 'ios-btn ios-btn-primary'}
                                  style={{ justifyContent: 'center', fontSize: '12px', padding: '7px 10px' }}
                                >
                                  <PackageCheck size={14} />
                                  {order.paperReserved
                                    ? `Резерв активний (${order.physicalSheets} арк.) — Зняти`
                                    : `Зарезервувати папір (${order.physicalSheets} арк.)`}
                                </button>
                                {stageIdx < STAGES_ORDER.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleAdvanceStage(order)}
                                    className="ios-btn ios-btn-secondary"
                                    style={{ justifyContent: 'center', fontSize: '12px', padding: '7px 10px' }}
                                  >
                                    Перевести на «{getStageLabel(STAGES_ORDER[stageIdx + 1])}»
                                    <ArrowRight size={13} />
                                  </button>
                                )}
                              </div>

                              {/* Panel 2: Partial Shipments, End-Client & Claims */}
                              <div className="ios-card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-medium)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  Часткове відвантаження та отримувач
                                </div>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                  <button
                                    type="button"
                                    onClick={() => handlePartialShipment(order, 'quarter')}
                                    disabled={shipped >= order.quantity}
                                    className="ios-btn ios-btn-secondary"
                                    style={{ flex: 1, justifyContent: 'center', fontSize: '11.5px', padding: '6px 8px' }}
                                  >
                                    <Truck size={13} />
                                    +25% партія
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePartialShipment(order, 'full')}
                                    disabled={shipped >= order.quantity}
                                    className="ios-btn ios-btn-secondary"
                                    style={{ flex: 1, justifyContent: 'center', fontSize: '11.5px', padding: '6px 8px' }}
                                  >
                                    Відвантажити 100%
                                  </button>
                                </div>

                                <div style={{ display: 'flex', gap: '6px' }}>
                                  <input
                                    type="text"
                                    placeholder="Кінцевий отримувач (якщо агентство)"
                                    value={endClientDrafts[order.id] ?? order.endClientName ?? ''}
                                    onChange={(e) => setEndClientDrafts(prev => ({ ...prev, [order.id]: e.target.value }))}
                                    style={{ flex: 1, height: '30px', fontSize: '11.5px' }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEndClient(order)}
                                    className="ios-btn ios-btn-secondary"
                                    style={{ padding: '4px 10px', fontSize: '11.5px' }}
                                  >
                                    Зберегти
                                  </button>
                                </div>

                                <div style={{ display: 'flex', gap: '6px' }}>
                                  <input
                                    type="text"
                                    placeholder="Рекламація / додрук (опис дефекту)"
                                    value={claimDrafts[order.id] ?? ''}
                                    onChange={(e) => setClaimDrafts(prev => ({ ...prev, [order.id]: e.target.value }))}
                                    style={{ flex: 1, height: '30px', fontSize: '11.5px' }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveClaim(order)}
                                    className="ios-btn ios-btn-secondary"
                                    style={{ padding: '4px 10px', fontSize: '11.5px', color: '#b45309' }}
                                  >
                                    <ShieldAlert size={13} />
                                    Фіксувати
                                  </button>
                                </div>
                                {order.claimNote && (
                                  <div style={{ fontSize: '11px', color: '#b45309', backgroundColor: 'rgba(217,119,6,0.08)', padding: '6px 8px', borderRadius: '4px' }}>
                                    Активна рекламація: {order.claimNote}
                                  </div>
                                )}
                              </div>

                              {/* Panel 3: Minute-level Timeline */}
                              <div className="ios-card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-medium)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  Хронологія подій ({timelineItems.length})
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '150px', overflowY: 'auto' }}>
                                  {timelineItems.map(ev => (
                                    <div key={ev.id} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '11.5px', lineHeight: 1.35 }}>
                                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-medium)', whiteSpace: 'nowrap', marginTop: '1px' }}>
                                        {formatTimelineDate(ev.date)}
                                      </span>
                                      <span style={{ color: 'var(--text-dark)' }}>{ev.text}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
            <div style={{ display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '10px', alignItems: 'flex-start' }}>
              {(['design', 'print_queue', 'printing', 'post_press', 'ready'] as Order['status'][]).map(stage => {
                const stageDeals = filteredOrders.filter(d => d.status === stage);
                const colSum = stageDeals.reduce((sum, d) => sum + d.finalPrice, 0);

                return (
                  <div 
                    key={stage}
                    style={{
                      minWidth: '240px',
                      width: '240px',
                      backgroundColor: 'var(--bg-card-subtle)',
                      border: '1px solid var(--border-light)',
                      borderRadius: 'var(--radius-lg)',
                      display: 'flex',
                      flexDirection: 'column',
                      maxHeight: 'calc(100vh - 220px)',
                      padding: '6px'
                    }}
                  >
                    {/* Stage Header */}
                    <div 
                      style={{
                        backgroundColor: getStageHeaderColor(stage),
                        padding: '10px',
                        borderRadius: 'var(--radius-md)',
                        color: '#ffffff',
                        marginBottom: '8px'
                      }}
                    >
                      <h4 style={{ fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.3px', margin: 0 }}>
                        {getStageLabel(stage)}
                      </h4>
                      <span style={{ fontSize: '9px', fontWeight: '600', opacity: 0.9 }}>
                        {stageDeals.length} шт. | {colSum.toLocaleString()} ₴
                      </span>
                    </div>

                    {/* Deal Cards */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', minHeight: '120px' }}>
                      {stageDeals.length === 0 ? (
                        <div style={{ fontSize: '10px', color: 'var(--text-medium)', textAlign: 'center', padding: '20px 0' }}>
                          Немає угод
                        </div>
                      ) : (
                        stageDeals.map(deal => {
                          const isOverdue = checkIsOverdue(deal);
                          const hoursVal = getHoursOnStage(deal);
                          return (
                            <div 
                              key={deal.id}
                              onClick={() => setSelectedOrder(deal)}
                              style={{
                                backgroundColor: 'var(--bg-card)',
                                border: selectedOrder?.id === deal.id ? '2px solid var(--primary)' : isOverdue ? '1.5px solid var(--danger)' : '1px solid var(--border-light)',
                                borderRadius: 'var(--radius-md)',
                                padding: '12px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                                cursor: 'pointer',
                                position: 'relative'
                              }}
                            >
                              <div className="flex justify-between items-center">
                                <span style={{ fontSize: '9px', color: 'var(--primary)', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  {deal.id}
                                  {deal.isImportant && <Star size={10} style={{ fill: '#ffcc00', color: '#ffcc00' }} />}
                                </span>
                                {isOverdue ? (
                                  <span className="ios-badge ios-badge-red flex items-center gap-1" style={{ fontSize: '8px' }}>
                                    <Clock size={8} />
                                    SLA Увага ({hoursVal}г)
                                  </span>
                                ) : (
                                  <span style={{ fontSize: '9px', color: 'var(--text-medium)' }}>
                                    {deal.createdAt.split('T')[0]}
                                  </span>
                                )}
                              </div>
                              
                              <h4 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-dark)', lineHeight: '1.3' }}>
                                {deal.name}
                              </h4>
                              
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: 'var(--text-medium)' }}>
                                <User size={10} />
                                <span>{getClientName(deal.clientId)}</span>
                              </div>

                              {showProductCol && (
                                <div style={{ fontSize: '10px', backgroundColor: 'var(--bg-card-subtle)', color: 'var(--text-dark)', padding: '4px 6px', borderRadius: '4px', marginTop: '2px', border: '1px solid var(--border-light)' }}>
                                  📦 Товар: {deal.paperType === 'offset' ? 'Офсет 70г' : deal.paperType === 'gazetka' ? 'Газетка' : 'Крейдований 130г'}
                                  {deal.totalMarkupPercent ? ` (+${deal.totalMarkupPercent}% нац)` : ''}
                                </div>
                              )}

                              {showTtnNumberCol && deal.ttnNumber && (
                                <div style={{ fontSize: '10px', color: 'var(--text-medium)' }}>
                                  🚚 ТТН: <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>{deal.ttnNumber}</span>
                                </div>
                              )}

                              {showTtnStatusCol && deal.ttnStatus && (
                                <div>
                                  <span className="ios-badge ios-badge-purple" style={{ fontSize: '8px' }}>
                                    Статус ТТН: {getTtnStatusLabel(deal.ttnStatus)}
                                  </span>
                                </div>
                              )}

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-light)', paddingTop: '8px', marginTop: '4px' }}>
                                <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-dark)' }}>
                                  {deal.finalPrice.toLocaleString()} ₴
                                </span>
                                <button 
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const stages: Order['status'][] = ['design', 'print_queue', 'printing', 'post_press', 'ready'];
                                    const idx = stages.indexOf(deal.status);
                                    if (idx < stages.length - 1) {
                                      const nextSt = stages[idx + 1];
                                      const allowed = transitionMatrix[deal.status] || [];
                                      if (allowed.length > 0 && !allowed.includes(nextSt)) {
                                        alert(`Перехід на етап "${getStageLabel(nextSt)}" заблоковано матрицею переходів!`);
                                        return;
                                      }
                                      updateOrderStatus(deal.id, nextSt);
                                    }
                                  }}
                                  className="ios-btn ios-btn-secondary ios-btn-small"
                                  style={{ padding: '2px 6px', display: 'flex', alignItems: 'center', gap: '2px' }}
                                >
                                  <ArrowRight size={10} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            )}

            {/* Selected Deal Side Details Panel */}
            {selectedOrder && (
              <div className="ios-card" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '14px', position: 'sticky', top: '20px' }}>
                <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px' }}>
                  <h3 style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-dark)', textTransform: 'uppercase' }}>Угода: {selectedOrder.id}</h3>
                  <button 
                    type="button" 
                    onClick={() => setSelectedOrder(null)} 
                    style={{ border: 'none', background: 'transparent', color: 'var(--text-medium)', cursor: 'pointer' }}
                  >
                    ✕
                  </button>
                </div>

                {checkIsOverdue(selectedOrder) && (
                  <div style={{
                    backgroundColor: 'rgba(255, 69, 58, 0.1)',
                    border: '1px solid rgba(255, 69, 58, 0.3)',
                    color: 'var(--danger)',
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: '700',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <AlertTriangle size={14} />
                    Прострочено ліміт SLA етапу! ({getHoursOnStage(selectedOrder)} год на етапі)
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
                  
                  {/* VIP Important flag toggle */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', padding: '8px', borderRadius: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '750', cursor: 'pointer', color: 'var(--text-dark)' }}>
                      <input 
                        type="checkbox" 
                        checked={selectedOrder.isImportant || false} 
                        onChange={() => handleToggleImportant(selectedOrder)} 
                      />
                      ⭐ Важлива угода (VIP)
                    </label>
                  </div>

                  {/* Calculated Margin display */}
                  <div style={{ backgroundColor: 'rgba(16, 185, 129, 0.12)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Info size={14} style={{ color: 'var(--success)' }} />
                      <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-dark)' }}>
                        Системна маржа угоди: <strong style={{ color: 'var(--success)', fontSize: '12px' }}>{selectedOrder.margin || 100}%</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFunnelGuideModal(true)}
                      className="text-[10px] font-bold text-blue-600 hover:text-blue-800 underline bg-transparent border-0 cursor-pointer p-0"
                    >
                      Довідник воронки
                    </button>
                  </div>

                  {/* 🚀 DETAILED PIPELINE STAGE DESCRIPTION BOX */}
                  {(() => {
                    const stageInfo = PIPELINE_STAGES[selectedOrder.status] || PIPELINE_STAGES['design'];
                    return (
                      <div style={{
                        backgroundColor: stageInfo.bgColor,
                        borderColor: stageInfo.borderColor,
                        borderWidth: '1px',
                        borderStyle: 'solid',
                        borderRadius: '12px',
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{
                            fontSize: '10px',
                            fontWeight: '800',
                            textTransform: 'uppercase',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            backgroundColor: stageInfo.color,
                            color: '#ffffff'
                          }}>
                            {stageInfo.badgeLabel}
                          </span>
                          <span style={{ fontSize: '10.5px', fontWeight: '700', color: '#475569', display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <Clock size={12} /> SLA: {stageInfo.slaHours} год
                          </span>
                        </div>

                        <h4 style={{ fontSize: '12.5px', fontWeight: '900', color: '#0f172a', margin: '2px 0 0 0' }}>
                          {stageInfo.label}
                        </h4>

                        <p style={{ fontSize: '11px', color: '#334155', lineHeight: '1.45', margin: 0 }}>
                          {stageInfo.fullDesc}
                        </p>

                        <div style={{ padding: '8px 10px', backgroundColor: 'rgba(255, 255, 255, 0.85)', borderRadius: '8px', border: '1px solid rgba(203, 213, 225, 0.7)' }}>
                          <span style={{ fontSize: '10px', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '2px' }}>
                            🎯 Необхідна дія для переходу:
                          </span>
                          <p style={{ fontSize: '10.5px', color: '#334155', margin: 0, lineHeight: '1.35' }}>
                            {stageInfo.actionRequired}
                          </p>
                        </div>

                        {/* Checklist */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '2px' }}>
                          <span style={{ fontSize: '10px', fontWeight: '800', color: '#1e293b', textTransform: 'uppercase' }}>
                            Чекліст етапу:
                          </span>
                          {stageInfo.checklist.map((item, idx) => (
                            <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '5px', fontSize: '10.5px', color: '#334155' }}>
                              <span style={{ color: '#16a34a', fontWeight: 'bold' }}>✓</span>
                              <span>{item}</span>
                            </div>
                          ))}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(203, 213, 225, 0.7)', paddingTop: '6px', marginTop: '2px', fontSize: '10px', color: '#64748b' }}>
                          <span>Відповідальний: <strong style={{ color: '#0f172a' }}>{stageInfo.responsible}</strong></span>
                        </div>

                        {/* Quick Step Switcher */}
                        <div style={{ marginTop: '4px' }}>
                          <span style={{ fontSize: '10px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                            Перевести на інший етап:
                          </span>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px' }}>
                            {(['design', 'print_queue', 'printing', 'post_press', 'ready'] as Order['status'][]).map((stKey, idx) => {
                              const isCur = selectedOrder.status === stKey;
                              const stObj = PIPELINE_STAGES[stKey];
                              return (
                                <button
                                  key={stKey}
                                  type="button"
                                  onClick={() => {
                                    updateOrderStatus(selectedOrder.id, stKey);
                                    const updated = { ...selectedOrder, status: stKey };
                                    setSelectedOrder(updated);
                                    addSystemNotification(`🔄 Угода ${selectedOrder.id}: переведено на етап "${stObj.label}"`);
                                  }}
                                  style={{
                                    padding: '5px 2px',
                                    borderRadius: '6px',
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                    border: isCur ? 'none' : '1px solid #cbd5e1',
                                    backgroundColor: isCur ? '#0f172a' : '#ffffff',
                                    color: isCur ? '#ffffff' : '#334155',
                                    textAlign: 'center'
                                  }}
                                  title={stObj.label}
                                >
                                  {idx + 1}. {stKey === 'design' ? 'Макет' : stKey === 'print_queue' ? 'Черга' : stKey === 'printing' ? 'Друк' : stKey === 'post_press' ? 'Пост' : 'Готово'}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                      </div>
                    );
                  })()}

                  <div>
                    <span style={{ color: 'var(--text-medium)', fontSize: '9px', fontWeight: '700', textTransform: 'uppercase' }}>Назва замовлення</span>
                    <p style={{ fontWeight: '800', fontSize: '14px', color: 'var(--text-dark)', margin: 0 }}>{selectedOrder.name}</p>
                  </div>

                  {/* Change Client dropdown inside the deal specification */}
                  <div>
                    <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Змінити замовника угоди</label>
                    <select
                      value={selectedOrder.clientId}
                      onChange={(e) => {
                        const updated = { ...selectedOrder, clientId: e.target.value };
                        updateOrder(updated);
                        setSelectedOrder(updated);
                        addSystemNotification(`👤 Угода ${selectedOrder.id}: Змінено замовника на "${getClientName(e.target.value)}"`);
                      }}
                      style={{ height: '34px', minHeight: '34px', fontSize: '12.5px', padding: '4px 10px', backgroundColor: 'var(--bg-card-subtle)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                    >
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>

                  {/* Manual Stock Returns, Writeoffs, and Total Order Markup percentage */}
                  <div style={{ border: '1px solid var(--border-light)', padding: '10px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--bg-card-subtle)' }}>
                    <span style={{ color: 'var(--text-medium)', fontSize: '9px', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                      Контроль складу та націнки (Товари)
                    </span>
                    <p style={{ fontSize: '11px', marginBottom: '8px', color: 'var(--text-dark)' }}>
                      Папір: <strong style={{ color: 'var(--text-dark)' }}>{selectedOrder.paperType === 'offset' ? 'Офсетний' : selectedOrder.paperType === 'gazetka' ? 'Газетний' : 'Крейдований'}</strong> ({selectedOrder.physicalSheets} арк.)
                    </p>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleManualWriteoff(selectedOrder)}
                        className="ios-btn ios-btn-secondary ios-btn-small"
                        style={{ backgroundColor: 'rgba(245, 158, 11, 0.12)', color: 'var(--warning)', border: 'none', justifyContent: 'center' }}
                      >
                        <Archive size={12} />
                        Списати
                      </button>
                      <button
                        type="button"
                        onClick={() => handleManualReturn(selectedOrder)}
                        className="ios-btn ios-btn-secondary ios-btn-small"
                        style={{ backgroundColor: 'rgba(16, 185, 129, 0.12)', color: 'var(--success)', border: 'none', justifyContent: 'center' }}
                      >
                        <RotateCcw size={12} />
                        Повернути
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDuplicateProductInOrder(selectedOrder)}
                      className="ios-btn ios-btn-secondary ios-btn-small w-full mb-3"
                      style={{ display: 'flex', gap: '4px', justifyContent: 'center', backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                    >
                      <Copy size={12} />
                      Дублювати товар у замовленні
                    </button>

                    <div className="ios-input-group" style={{ marginBottom: 0 }}>
                      <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Загальна націнка на товари (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={selectedOrder.totalMarkupPercent || 0}
                        onChange={(e) => {
                          const markupVal = Number(e.target.value);
                          const subWithMarkup = selectedOrder.subtotal * (1 + markupVal / 100);
                          const updated = {
                            ...selectedOrder,
                            totalMarkupPercent: markupVal,
                            finalPrice: Number((subWithMarkup + selectedOrder.designCost).toFixed(2))
                          };
                          updateOrder(updated);
                          setSelectedOrder(updated);
                        }}
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                      />
                    </div>
                  </div>

                  {/* Custom fields */}
                  {customFields.length > 0 && (
                    <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '10px' }}>
                      <span style={{ color: 'var(--text-medium)', fontSize: '9px', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                        Користувацькі поля
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {customFields.map(cf => {
                          let displayVal = selectedOrder.customFieldValues?.[cf.name] || '—';
                          if (cf.type === 'formula' && cf.formulaExpression) {
                            displayVal = evaluateFormula(cf.formulaExpression, selectedOrder.customFieldValues || {});
                          }
                          return (
                            <div key={cf.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                              <span style={{ color: 'var(--text-medium)' }}>{cf.name}:</span>
                              <span style={{ fontWeight: '700', color: 'var(--text-dark)' }}>{displayVal}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}


                  {/* Notes & Discussions for this Deal */}
                  <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '12px', marginTop: '6px' }}>
                    <NotesSection
                      targetType="deal"
                      targetId={selectedOrder.id}
                      title="Замітки та обговорення угоди"
                      placeholder={`Додайте замітку по угоді ${selectedOrder.name}...`}
                      compact={true}
                    />
                  </div>

                  {/* TTN Logistics panel */}
                  <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '10px' }}>
                    <span style={{ color: 'var(--text-medium)', fontSize: '9px', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                      Логістика (Нова Пошта)
                    </span>
                    <div className="ios-input-group">
                      <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Номер ЕН (ТТН)</label>
                      <input 
                        value={selectedOrder.ttnNumber || ''} 
                        onChange={(e) => {
                          const val = e.target.value;
                          const updated = { 
                            ...selectedOrder, 
                            ttnNumber: val
                          };
                          if (autoDescTtn) {
                            addSystemNotification(`🚚 ТТН Опис: ${selectedOrder.name} (${selectedOrder.quantity} шт) автоматично додано до супровідних документів.`);
                          }
                          updateOrder(updated);
                          setSelectedOrder(updated);
                        }}
                        placeholder="Введіть номер ТТН..."
                        style={{ backgroundColor: 'var(--bg-card-subtle)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                      />
                    </div>
                    
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', marginTop: '6px', cursor: 'pointer', color: 'var(--text-dark)' }}>
                      <input 
                        type="checkbox" 
                        checked={autoDescTtn} 
                        onChange={(e) => setAutoDescTtn(e.target.checked)} 
                      />
                      Автоматичний опис товарів у накладну
                    </label>
                  </div>

                  <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-medium)' }}>Сума бюджету:</span>
                    <span style={{ fontWeight: '800', color: 'var(--primary)', fontSize: '14px' }}>{selectedOrder.finalPrice.toLocaleString()} ₴</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', alignItems: 'start' }}>
          {/* POS Cart list */}
          <div className="ios-card" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h2 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-dark)', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px', margin: 0 }}>
              Чек POS Терміналу
            </h2>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {posItems.map(item => (
                <div key={item.id} style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', alignItems: 'center', border: '1px solid var(--border-light)', padding: '10px 12px', borderRadius: '6px', backgroundColor: 'var(--bg-card-subtle)' }}>
                  <div>
                    <h4 style={{ fontSize: '12px', fontWeight: '750', color: 'var(--text-dark)', margin: 0 }}>{item.name}</h4>
                    <span style={{ fontSize: '10px', color: 'var(--text-medium)', fontFamily: 'var(--font-mono)' }}>
                      {item.price} ₴ × {item.qty} од.
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-dark)', fontFamily: 'var(--font-mono)' }}>
                      {(item.price * item.qty).toLocaleString()} ₴
                    </span>
                    <button 
                      type="button"
                      onClick={() => setPosItems(posItems.filter(i => i.id !== item.id))}
                      style={{ border: 'none', background: 'transparent', color: 'var(--danger)', display: 'flex', cursor: 'pointer' }}
                    >
                      <XCircle size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button 
              type="button"
              onClick={() => {
                const name = prompt('Введіть назву товару:');
                const price = Number(prompt('Введіть ціну:'));
                if (!name || !price) return;
                setPosItems([...posItems, { id: `POS-${Date.now().toString().slice(-3)}`, name, price, qty: 1 }]);
              }}
              className="ios-btn ios-btn-secondary"
              style={{ width: '100%' }}
            >
              <Plus size={12} />
              Додати товар у чек
            </button>
          </div>

          {/* POS Summary panel */}
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h3 style={{ fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.4px', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px', color: 'var(--text-medium)', margin: 0 }}>
              Касовий звіт
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-medium)' }}>
                <span>Усього товарів</span>
                <span style={{ color: 'var(--text-dark)' }}>{posItems.reduce((sum, i) => sum + i.qty, 0)} од.</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid var(--border-light)', paddingTop: '14px', marginTop: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-medium)' }}>Разом до сплати</span>
                <span style={{ fontSize: '24px', fontWeight: '800', fontFamily: 'var(--font-mono)', color: 'var(--success)' }}>
                  {posItems.reduce((sum, i) => sum + (i.price * i.qty), 0).toLocaleString()} ₴
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                alert('Продаж проведено по касі Checkbox, фіскальний чек надруковано.');
                setPosItems([]);
              }}
              disabled={posItems.length === 0}
              className="ios-btn ios-btn-primary"
              style={{
                width: '100%',
                opacity: posItems.length === 0 ? 0.4 : 1
              }}
            >
              Провести оплату
            </button>
          </div>
        </div>
      )}
    
      {/* 📖 FULL SALES & PRODUCTION PIPELINE GUIDE MODAL */}
      {showFunnelGuideModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '20px',
            maxWidth: '850px',
            width: '100%',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: '28px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '14px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                  📊 Довідник усіх етапів воронки продажів та виробництва
                </h2>
                <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>
                  Стандартні операційні процедури (SOP) друкарні «Едельвейс і К»
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFunnelGuideModal(false)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: '#f1f5f9',
                  border: 'none',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  color: '#475569'
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {(['design', 'print_queue', 'printing', 'post_press', 'ready'] as Order['status'][]).map(stKey => {
                const st = PIPELINE_STAGES[stKey];
                return (
                  <div
                    key={stKey}
                    style={{
                      backgroundColor: st.bgColor,
                      border: `1px solid ${st.borderColor}`,
                      borderRadius: '14px',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{
                          backgroundColor: st.color,
                          color: '#ffffff',
                          fontSize: '11px',
                          fontWeight: '900',
                          padding: '3px 10px',
                          borderRadius: '6px'
                        }}>
                          Етап {st.stepNumber}: {st.label}
                        </span>
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={13} /> Нормативний SLA: {st.slaHours} год
                      </span>
                    </div>

                    <p style={{ fontSize: '12px', color: '#1e293b', lineHeight: '1.5', margin: 0 }}>
                      {st.fullDesc}
                    </p>

                    <div style={{ padding: '8px 12px', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid rgba(203, 213, 225, 0.6)' }}>
                      <span style={{ fontSize: '11px', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '2px' }}>
                        🎯 Необхідна дія для переходу:
                      </span>
                      <span style={{ fontSize: '11.5px', color: '#334155' }}>
                        {st.actionRequired}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '6px', marginTop: '4px' }}>
                      {st.checklist.map((c, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#334155' }}>
                          <span style={{ color: '#16a34a', fontWeight: '900' }}>✓</span>
                          <span>{c}</span>
                        </div>
                      ))}
                    </div>

                    <div style={{ borderTop: '1px solid rgba(203, 213, 225, 0.6)', paddingTop: '6px', marginTop: '4px', fontSize: '11px', color: '#64748b' }}>
                      Відповідальна посада: <strong style={{ color: '#0f172a' }}>{st.responsible}</strong>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #e2e8f0', paddingTop: '14px' }}>
              <button
                type="button"
                onClick={() => setShowFunnelGuideModal(false)}
                className="ios-btn ios-btn-primary"
                style={{ padding: '0 20px', height: '36px', fontSize: '12px', fontWeight: '800' }}
              >
                Зрозуміло
              </button>
            </div>

          </div>
        </div>
      )}

      {/* 🌟 Create Deal Modal with Inline Client & Task Creation */}
      {showAddDealModal && (
        <div className="ios-modal-overlay">
          <form onSubmit={handleCreateDealSubmit} className="ios-modal" style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="ios-modal-header">
              <div>
                <h2 className="ios-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Plus size={18} style={{ color: 'var(--primary)' }} />
                  Створення нової угоди (KeepinCRM)
                </h2>
                <p style={{ fontSize: '11px', color: 'var(--text-medium)', margin: '2px 0 0 0' }}>
                  Створіть угоду, оберіть або додайте нового клієнта та заплануйте завдання в 1 клік
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setShowAddDealModal(false)}
                style={{ border: 'none', background: 'transparent', color: 'var(--text-medium)', cursor: 'pointer', fontSize: '18px' }}
              >
                ✕
              </button>
            </div>

            <div className="ios-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              
              {/* SECTION 1: DEAL PARAMETERS */}
              <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <h3 style={{ fontSize: '12px', fontWeight: '800', color: 'var(--primary)', margin: 0, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <FileText size={14} /> 1. Параметри замовлення / угоди
                </h3>

                <div className="ios-input-group" style={{ marginBottom: 0 }}>
                  <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Назва замовлення / продукції</label>
                  <input
                    type="text"
                    required
                    value={dealName}
                    onChange={(e) => setDealName(e.target.value)}
                    placeholder="e.g. Друк буклетів А4, 1000 шт, 4+4"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="ios-input-group" style={{ marginBottom: 0 }}>
                    <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Категорія</label>
                    <select
                      value={dealCategory}
                      onChange={(e) => setDealCategory(e.target.value)}
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                    >
                      <option value="Листова продукція">Листова продукція</option>
                      <option value="Буклети">Буклети</option>
                      <option value="Бланки А4">Бланки А4</option>
                      <option value="Блокноти">Блокноти</option>
                      <option value="Візитки">Візитки</option>
                      <option value="Каталоги">Каталоги</option>
                      <option value="Наклейки">Наклейки</option>
                    </select>
                  </div>

                  <div className="ios-input-group" style={{ marginBottom: 0 }}>
                    <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Матеріал / Папір</label>
                    <select
                      value={dealPaperType}
                      onChange={(e) => setDealPaperType(e.target.value as any)}
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                    >
                      <option value="coated">Крейдований 130г</option>
                      <option value="offset">Офсетний 80г</option>
                      <option value="gazetka">Газетний 45г</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div className="ios-input-group" style={{ marginBottom: 0 }}>
                    <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Формат</label>
                    <select
                      value={dealFormat}
                      onChange={(e) => setDealFormat(e.target.value)}
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                    >
                      <option value="A4">A4 (210×297)</option>
                      <option value="A5">A5 (148×210)</option>
                      <option value="A6">A6 (105×148)</option>
                      <option value="A3">A3 (297×420)</option>
                    </select>
                  </div>

                  <div className="ios-input-group" style={{ marginBottom: 0 }}>
                    <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Тираж (шт)</label>
                    <input
                      type="number"
                      min="1"
                      value={dealQuantity}
                      onChange={(e) => setDealQuantity(Number(e.target.value))}
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                    />
                  </div>

                  <div className="ios-input-group" style={{ marginBottom: 0 }}>
                    <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Сума угоди (грн)</label>
                    <input
                      type="number"
                      min="0"
                      value={dealFinalPrice}
                      onChange={(e) => setDealFinalPrice(Number(e.target.value))}
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)', fontWeight: '800' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="ios-input-group" style={{ marginBottom: 0 }}>
                    <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Передплата (грн)</label>
                    <input
                      type="number"
                      min="0"
                      value={dealPrepayment}
                      onChange={(e) => setDealPrepayment(Number(e.target.value))}
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', marginTop: '18px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '750', cursor: 'pointer', color: 'var(--text-dark)' }}>
                      <input
                        type="checkbox"
                        checked={dealIsImportant}
                        onChange={(e) => setDealIsImportant(e.target.checked)}
                      />
                      ⭐ Важлива угода (VIP)
                    </label>
                  </div>
                </div>

                <div className="ios-input-group" style={{ marginBottom: 0 }}>
                  <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Примітка до специфікації (необов'язково)</label>
                  <input
                    type="text"
                    value={dealNotes}
                    onChange={(e) => setDealNotes(e.target.value)}
                    placeholder="e.g. Ламінація матова, віддати до п'ятниці 14:00"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                  />
                </div>
              </div>

              {/* SECTION 2: CLIENT SELECTION & INLINE CREATION */}
              <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '12px', fontWeight: '800', color: '#8b5cf6', margin: 0, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <UserPlus size={14} /> 2. Замовник угоди
                  </h3>
                  <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--bg-card)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border-light)' }}>
                    <button
                      type="button"
                      onClick={() => setClientMode('existing')}
                      style={{
                        padding: '3px 8px',
                        fontSize: '10.5px',
                        borderRadius: '4px',
                        border: 'none',
                        backgroundColor: clientMode === 'existing' ? 'var(--primary)' : 'transparent',
                        color: clientMode === 'existing' ? '#ffffff' : 'var(--text-dark)',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      Існуючий замовник
                    </button>
                    <button
                      type="button"
                      onClick={() => setClientMode('new')}
                      style={{
                        padding: '3px 8px',
                        fontSize: '10.5px',
                        borderRadius: '4px',
                        border: 'none',
                        backgroundColor: clientMode === 'new' ? '#8b5cf6' : 'transparent',
                        color: clientMode === 'new' ? '#ffffff' : 'var(--text-dark)',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      + Новий замовник
                    </button>
                  </div>
                </div>

                {clientMode === 'existing' ? (
                  <div className="ios-input-group" style={{ marginBottom: 0 }}>
                    <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Оберіть замовника з бази</label>
                    <select
                      value={selectedClientId || (clients[0]?.id || '')}
                      onChange={(e) => setSelectedClientId(e.target.value)}
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                    >
                      {clients.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.phone ? `(${c.phone})` : ''} — знижка {c.discount}%
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '8px' }}>
                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Назва компанії / ПІБ *</label>
                        <input
                          type="text"
                          required
                          value={newClientName}
                          onChange={(e) => setNewClientName(e.target.value)}
                          placeholder="ТОВ «Новий Партнер»"
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        />
                      </div>

                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Телефон</label>
                        <input
                          type="tel"
                          value={newClientPhone}
                          onChange={(e) => setNewClientPhone(formatPhoneNumber(e.target.value))}
                          placeholder="+(380)-__-___-__-__"
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 100px', gap: '8px' }}>
                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Email</label>
                        <input
                          type="email"
                          value={newClientEmail}
                          onChange={(e) => setNewClientEmail(e.target.value)}
                          placeholder="client@mail.com"
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        />
                      </div>

                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Місто</label>
                        <input
                          type="text"
                          value={newClientCity}
                          onChange={(e) => setNewClientCity(e.target.value)}
                          placeholder="Вінниця"
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        />
                      </div>

                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Знижка %</label>
                        <input
                          type="number"
                          min="0"
                          max="50"
                          value={newClientDiscount}
                          onChange={(e) => setNewClientDiscount(Number(e.target.value))}
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        />
                      </div>
                    </div>
                  </div>
                )}
                <div className="ios-input-group" style={{ marginBottom: 0 }}>
                  <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Кінцевий отримувач (якщо замовник — агентство/дилер)</label>
                  <input
                    type="text"
                    value={dealEndClientName}
                    onChange={(e) => setDealEndClientName(e.target.value)}
                    placeholder="Наприклад: Мережа аптек «Здоров'я» (необов'язково)"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                  />
                </div>
              </div>

              {/* SECTION 3: INLINE TASK CREATION */}
              <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '12px', fontWeight: '800', color: '#10b981', margin: 0, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={createLinkedTask}
                      onChange={(e) => setCreateLinkedTask(e.target.checked)}
                    />
                    <CheckSquare size={14} /> 3. Створити завдання до цієї угоди
                  </label>
                </div>

                {createLinkedTask && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div className="ios-input-group" style={{ marginBottom: 0 }}>
                      <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Назва завдання / Що зробити</label>
                      <input
                        type="text"
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        placeholder={`e.g. Перевірити макет для ${dealName || 'нової угоди'}`}
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Тип завдання</label>
                        <select
                          value={taskType}
                          onChange={(e) => setTaskType(e.target.value as any)}
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        >
                          <option value="Перевірка макета">Перевірка макета</option>
                          <option value="Друк">Друк</option>
                          <option value="Порізка">Порізка</option>
                          <option value="Дзвінок">Дзвінок замовнику</option>
                          <option value="Доставка">Доставка</option>
                          <option value="Оплата">Оплата</option>
                        </select>
                      </div>

                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Відповідальний виконавець</label>
                        <select
                          value={taskAssignee}
                          onChange={(e) => setTaskAssignee(e.target.value)}
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        >
                          <option value="Анна (Дизайнер)">Анна (Дизайнер)</option>
                          <option value="Іван (Палітурник)">Іван (Палітурник)</option>
                          <option value="Сергій (Оператор)">Сергій (Оператор)</option>
                          <option value="Віктор (Менеджер)">Віктор (Менеджер)</option>
                          <option value="Працівник А (Адміністратор)">Працівник А (Адміністратор)</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '8px' }}>
                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Дата терміну</label>
                        <input
                          type="date"
                          value={taskDeadline}
                          onChange={(e) => setTaskDeadline(e.target.value)}
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        />
                      </div>

                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Час</label>
                        <input
                          type="time"
                          value={taskDeadlineTime}
                          onChange={(e) => setTaskDeadlineTime(e.target.value)}
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        />
                      </div>

                      <div className="ios-input-group" style={{ marginBottom: 0 }}>
                        <label className="ios-label" style={{ color: 'var(--text-medium)' }}>Пріоритет</label>
                        <select
                          value={taskPriority}
                          onChange={(e) => setTaskPriority(e.target.value as any)}
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', border: '1px solid var(--border-light)' }}
                        >
                          <option value="high">Високий 🔥</option>
                          <option value="medium">Середній</option>
                          <option value="low">Низький</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

            </div>

            <div className="ios-modal-footer">
              <button 
                type="button" 
                onClick={() => setShowAddDealModal(false)}
                className="ios-btn ios-btn-secondary"
              >
                Скасувати
              </button>
              <button 
                type="submit" 
                className="ios-btn ios-btn-primary"
                style={{ padding: '8px 20px', fontWeight: '800' }}
              >
                + Зберегти угоду
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};

import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  ChevronLeft, 
  ChevronRight, 
  User, 
  Info,
  FileText,
  Download,
  Eye,
  EyeOff,
  Kanban,
  Plus,
  Trash2,
  Save,
  Printer,
  Check
} from 'lucide-react';
import type { Order } from '../types';
import html2pdf from 'html2pdf.js';
import { STAFF_ROSTER } from '../data/staffRoster';
import { pushOrderToCrmKanban } from '../utils/crmKanbanStore';

const SHOP_MACHINES = [
  'Konica Minolta AccurioPress C7090',
  'Konica Minolta bizhub PRO 958',
  'Konica Minolta AccurioLabel 400 + Scorpio Vorey',
  'Dominant 744 (4 фарби, 700×500)',
  'Performa (5 фарб, 700×500)',
  'Planeta (1+1, A1)',
  'Roland (1+1 офсет)',
  'Mimaki (широкоформат 1600 мм)',
  'Офсет / Цифра'
];

interface EditablePostpressOp {
  name: string;
  qty: string;
  worker: string;
  time: string;
  done?: boolean;
}

export const Production: React.FC = () => {
  const { orders, clients, updateOrderStatus, updateOrderPayment, updateOrder, addSystemNotification, currentUser } = useApp();
  const [activeSubTab, setActiveSubTab] = useState<'kanban' | 'naryady'>('kanban');
  
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedOrderForPDF, setSelectedOrderForPDF] = useState<Order | null>(null);

  // Interactive Job Ticket State
  const [hidePricesForShop, setHidePricesForShop] = useState<boolean>(true);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [ticketSavedToast, setTicketSavedToast] = useState<boolean>(false);
  const [ticketKanbanToast, setTicketKanbanToast] = useState<boolean>(false);
  const [draftPaperName, setDraftPaperName] = useState('');
  const [draftSheetSize, setDraftSheetSize] = useState('');
  const [draftPhysicalSheets, setDraftPhysicalSheets] = useState<number>(0);
  const [draftPriladka, setDraftPriladka] = useState<number>(20);
  const [draftWaste, setDraftWaste] = useState<number>(0);
  const [draftMachine, setDraftMachine] = useState('');
  const [draftColors, setDraftColors] = useState('');
  const [draftItemsPerSheet, setDraftItemsPerSheet] = useState<number>(1);
  const [draftTurnLabel, setDraftTurnLabel] = useState('б/о');
  const [draftPlates, setDraftPlates] = useState<number>(4);
  const [draftDeadline, setDraftDeadline] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftManager, setDraftManager] = useState('');
  const [draftPrinterOp, setDraftPrinterOp] = useState('');
  const [draftPostpressMaster, setDraftPostpressMaster] = useState('');
  const [draftQcMaster, setDraftQcMaster] = useState('');
  const [draftOps, setDraftOps] = useState<EditablePostpressOp[]>([]);

  const openInteractiveTicket = (order: Order) => {
    setSelectedOrderForPDF(order);
    setDraftPaperName(order.paperName || (order.paperType === 'offset' ? 'Офсетний 80г' : 'Крейдований 130г'));
    setDraftSheetSize(order.sheetSize || order.format || 'SRA3 (320×450 мм)');
    setDraftPhysicalSheets(order.physicalSheets || 0);
    setDraftPriladka(order.priladkaSheets ?? (order.isSamNaSebe ? 30 : 20));
    setDraftWaste(order.techWasteSheets ?? Math.ceil((order.physicalSheets || 0) * 0.04));
    setDraftMachine(order.machine || 'Konica Minolta AccurioPress C7090');
    setDraftColors(order.colors || '4+4');
    setDraftItemsPerSheet(order.itemsPerSheet || 1);
    setDraftTurnLabel(order.turnTypeLabel || (order.isSamNaSebe ? 'с/с' : 'б/о'));
    setDraftPlates(
      order.platesCount ??
        (order.colors === '4+4' ? (order.isSamNaSebe ? 4 : 8) : order.colors === '4+0' ? 4 : 2)
    );
    setDraftDeadline(order.deadline || '');
    setDraftNotes(order.notes || '');
    const mgr = (order.createdBy || 'Адміністратор').replace('Працівник А (Директор)', 'Адміністратор');
    setDraftManager(mgr);
    setDraftPrinterOp((order.customFieldValues?.ticketPrinter as string) || '');
    setDraftPostpressMaster((order.customFieldValues?.ticketPostpressMaster as string) || '');
    setDraftQcMaster((order.customFieldValues?.ticketQc as string) || '');

    if (order.postpressOps && order.postpressOps.length > 0) {
      setDraftOps(
        order.postpressOps.map(op => ({
          name: op.name,
          qty: op.qty,
          worker: op.worker || '',
          time: op.time || '',
          done: Boolean(op.time)
        }))
      );
    } else {
      setDraftOps([
        { name: `Порізка тиражу в готовий розмір (${order.format})`, qty: `${order.quantity.toLocaleString()} шт`, worker: '', time: '', done: false },
        { name: 'Фасування та пакування продукції', qty: order.packingInfo || `по ${order.packingCount || 100} шт`, worker: '', time: '', done: false }
      ]);
    }
  };

  const handleSaveTicketChanges = () => {
    if (!selectedOrderForPDF) return;
    const gross = Math.max(0, draftPhysicalSheets) + Math.max(0, draftPriladka) + Math.max(0, draftWaste);
    const updated: Order = {
      ...selectedOrderForPDF,
      paperName: draftPaperName,
      sheetSize: draftSheetSize,
      physicalSheets: Math.max(0, draftPhysicalSheets),
      priladkaSheets: Math.max(0, draftPriladka),
      techWasteSheets: Math.max(0, draftWaste),
      totalGrossSheets: gross,
      machine: draftMachine,
      colors: draftColors,
      itemsPerSheet: Math.max(1, draftItemsPerSheet),
      turnTypeLabel: draftTurnLabel,
      platesCount: Math.max(0, draftPlates),
      deadline: draftDeadline,
      notes: draftNotes,
      createdBy: draftManager || 'Адміністратор',
      postpressOps: draftOps.map(op => ({
        name: op.name,
        qty: op.qty,
        worker: op.worker,
        time: op.time
      })),
      customFieldValues: {
        ...(selectedOrderForPDF.customFieldValues || {}),
        ticketPrinter: draftPrinterOp,
        ticketPostpressMaster: draftPostpressMaster,
        ticketQc: draftQcMaster
      }
    };
    updateOrder(updated);
    setSelectedOrderForPDF(updated);
    addSystemNotification(`Наряд-специфікацію № ${updated.id} оновлено та збережено`);
    setTicketSavedToast(true);
    setTimeout(() => setTicketSavedToast(false), 2000);
  };

  const formatShortDate = (raw: string) => {
    if (!raw) return new Date().toLocaleDateString('uk-UA');
    const d = new Date(raw);
    if (!isNaN(d.getTime())) return d.toLocaleDateString('uk-UA');
    return raw.split('T')[0];
  };
  
  // Payment edit state
  const [paymentStatus, setPaymentStatus] = useState<Order['paymentStatus']>('unpaid');
  const [prepayment, setPrepayment] = useState<number>(0);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const role = currentUser?.role || 'operator';
  const isOperator = role === 'operator';
  const canManagePayment = ['admin', 'manager'].includes(role);

  // Kanban Columns
  const columns: { id: Order['status']; title: string; color: string }[] = [
    { id: 'design', title: 'Дизайн & Макети', color: 'var(--indigo)' },
    { id: 'print_queue', title: 'Черга друку', color: 'var(--primary)' },
    { id: 'printing', title: 'Друк', color: 'var(--teal)' },
    { id: 'post_press', title: 'Післядрук (Порізка)', color: 'var(--warning)' },
    { id: 'ready', title: 'Готово до видачі', color: 'var(--success)' }
  ];

  // Drag and Drop implementation
  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('orderId', id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetStatus: Order['status']) => {
    const id = e.dataTransfer.getData('orderId');
    if (id) {
      updateOrderStatus(id, targetStatus);
    }
  };

  const moveOrder = (id: string, currentStatus: Order['status'], direction: 'left' | 'right') => {
    const statusOrder: Order['status'][] = ['design', 'print_queue', 'printing', 'post_press', 'ready'];
    const currentIndex = statusOrder.indexOf(currentStatus);
    let newIndex = currentIndex;
    
    if (direction === 'left' && currentIndex > 0) newIndex--;
    if (direction === 'right' && currentIndex < statusOrder.length - 1) newIndex++;
    
    if (newIndex !== currentIndex) {
      updateOrderStatus(id, statusOrder[newIndex]);
    }
  };

  const handleOpenPaymentModal = (order: Order) => {
    if (!canManagePayment) return;
    setSelectedOrder(order);
    setPaymentStatus(order.paymentStatus);
    setPrepayment(order.prepayment);
    setShowPaymentModal(true);
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedOrder) {
      updateOrderPayment(selectedOrder.id, paymentStatus, Number(prepayment) || 0);
      setShowPaymentModal(false);
      setSelectedOrder(null);
    }
  };

  const generateWorkOrderPDF = (order: Order) => {
    handleSaveTicketChanges();
    setIsExportingPdf(true);
    setTimeout(() => {
      const element = document.getElementById(`work-order-print-${order.id}`);
      if (!element) {
        setIsExportingPdf(false);
        return;
      }

      const activeClient = clients.find(c => c.id === order.clientId);
      const matchNum = (order.name || '').match(/№\s*(\d+)/);
      const num = matchNum ? matchNum[1] : (order.id || '33811');
      const rawProd = (order.category || 'Замовлення').replace(/[\\/:*?"<>|]/g, '').trim().replace(/\s+/g, '_');
      const safeClientName = (activeClient?.name || 'Замовник').replace(/[\\/:*?"<>|]/g, '').trim().replace(/\s+/g, '_');
      const fileName = `Наряд_№${num}_${rawProd}_${safeClientName}.pdf`;

      const opt = {
        margin: 8,
        filename: fileName,
        image: { type: 'jpeg' as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const }
      };

      html2pdf()
        .from(element)
        .set(opt)
        .save()
        .finally(() => setIsExportingPdf(false));
    }, 120);
  };

  return (
    <div className="main-content" style={{ backgroundColor: 'var(--bg-system)', display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
      {/* Title Header */}
      <div className="header-title-container">
        <div>
          <h2 className="page-title">Управління виробництвом</h2>
          <p className="subtitle">Супроводження поліграфічних тиражів та техкарт робіт</p>
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div style={{
        display: 'flex',
        backgroundColor: 'rgba(120, 120, 128, 0.12)',
        padding: '3px',
        borderRadius: '8px',
        marginBottom: '16px',
        alignSelf: 'flex-start'
      }}>
        <button
          type="button"
          onClick={() => setActiveSubTab('kanban')}
          className="ios-btn"
          style={{
            padding: '6px 16px',
            fontSize: '12px',
            borderRadius: '6px',
            backgroundColor: activeSubTab === 'kanban' ? '#ffffff' : 'transparent',
            color: 'var(--text-dark)',
            boxShadow: activeSubTab === 'kanban' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
            fontWeight: activeSubTab === 'kanban' ? '700' : '500',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <Kanban size={14} />
          <span>Канбан-дошка робіт</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('naryady')}
          className="ios-btn"
          style={{
            padding: '6px 16px',
            fontSize: '12px',
            borderRadius: '6px',
            backgroundColor: activeSubTab === 'naryady' ? '#ffffff' : 'transparent',
            color: 'var(--text-dark)',
            boxShadow: activeSubTab === 'naryady' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
            fontWeight: activeSubTab === 'naryady' ? '700' : '500',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <FileText size={14} />
          <span>База нарядів на виробництво ({orders.length})</span>
        </button>
      </div>

      {activeSubTab === 'kanban' && (
        <>
          {/* Drag & Drop instruction bar */}
          <div style={{
            backgroundColor: '#ffffff',
            padding: '10px 16px',
            borderRadius: '10px',
            marginBottom: '16px',
            border: '0.5px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '12px',
            color: 'var(--text-medium)'
          }}>
            <Info size={16} style={{ color: 'var(--primary)' }} />
            <span>
              {isOperator 
                ? 'Ви можете пересувати замовлення по етапах верстатів за допомогою стрілок на картках.'
                : 'Перетягуйте замовлення (Drag & Drop) між колонками або використовуйте стрілки на картках для швидкої зміни статусів.'
              }
            </span>
          </div>

          {/* Kanban Board Container */}
          <div className="kanban-board" style={{ flexGrow: 1 }}>
            {columns.map(col => {
              const colOrders = orders.filter(o => o.status === col.id);
              return (
                <div 
                  key={col.id} 
                  className="kanban-column"
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, col.id)}
                >
                  <div className="kanban-column-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ 
                        width: '10px', 
                        height: '10px', 
                        borderRadius: '50%', 
                        backgroundColor: col.color 
                      }} />
                      <span className="kanban-column-title">{col.title}</span>
                    </div>
                    <span className="kanban-column-count">{colOrders.length}</span>
                  </div>

                  {colOrders.map(order => {
                    const client = clients.find(c => c.id === order.clientId);
                    return (
                      <div 
                        key={order.id} 
                        className="kanban-card"
                        draggable={!isOperator}
                        onDragStart={(e) => handleDragStart(e, order.id)}
                        style={{ position: 'relative' }}
                      >
                        {/* Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                          <span style={{ fontSize: '10px', color: 'var(--text-medium)', fontWeight: '700', fontFamily: 'monospace' }}>
                            {order.id}
                          </span>
                          <span className="ios-badge ios-badge-blue" style={{ fontSize: '9px' }}>
                            {order.machine}
                          </span>
                        </div>

                        {/* Order Name & Details */}
                        <div>
                          <h4 style={{ fontSize: '13px', fontWeight: '750', color: 'var(--text-dark)', marginBottom: '4px' }}>
                            {order.name}
                          </h4>
                          <p style={{ fontSize: '11px', color: 'var(--text-medium)', opacity: 0.8 }}>
                            {order.quantity.toLocaleString()} шт • {order.format} • {order.colors}
                          </p>
                          {order.notes && (
                            <p style={{ fontSize: '10px', color: 'var(--primary)', fontWeight: '600', marginTop: '4px' }}>
                              📝 {order.notes}
                            </p>
                          )}
                        </div>

                        {/* Client Info */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--text-medium)' }}>
                          <User size={12} />
                          <span>{client ? client.name : 'Контрагент відсутній'}</span>
                        </div>

                        {/* Financial summary & Payment Badge */}
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          borderTop: '0.5px solid var(--border-light)',
                          paddingTop: '8px',
                          marginTop: '4px'
                        }}>
                          <div>
                            <span style={{ fontSize: '10px', color: '#8e8e93', display: 'block' }}>Сума замовлення:</span>
                            <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-dark)' }}>
                              {order.finalPrice.toLocaleString()} ₴
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenPaymentModal(order)}
                            className={`ios-badge ${
                              order.paymentStatus === 'paid' ? 'ios-badge-green' :
                              order.paymentStatus === 'partial' ? 'ios-badge-orange' : 'ios-badge-red'
                            }`}
                            style={{ cursor: canManagePayment ? 'pointer' : 'default', border: 'none' }}
                          >
                            {order.paymentStatus === 'paid' ? 'Оплачено' :
                             order.paymentStatus === 'partial' ? `Аванс ${order.prepayment} ₴` : 'Неоплачено'}
                          </button>
                        </div>

                        {/* Stage Controls */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                          <button
                            type="button"
                            onClick={() => moveOrder(order.id, order.status, 'left')}
                            disabled={order.status === 'design'}
                            className="ios-btn ios-btn-secondary ios-btn-small"
                            style={{ padding: '2px 6px', opacity: order.status === 'design' ? 0.3 : 1 }}
                          >
                            <ChevronLeft size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => openInteractiveTicket(order)}
                            className="ios-btn ios-btn-secondary ios-btn-small"
                            style={{ fontSize: '10px', padding: '2px 8px' }}
                          >
                            <FileText size={12} />
                            Наряд
                          </button>

                          <button
                            type="button"
                            onClick={() => moveOrder(order.id, order.status, 'right')}
                            disabled={order.status === 'ready'}
                            className="ios-btn ios-btn-secondary ios-btn-small"
                            style={{ padding: '2px 6px', opacity: order.status === 'ready' ? 0.3 : 1 }}
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Production Work Orders Database Sub-tab */}
      {activeSubTab === 'naryady' && (
        <div className="ios-card bg-white" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-dark)' }}>
                Реєстр виробничих нарядів (Технологічні карти)
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-medium)', opacity: 0.7 }}>
                Всі наряди, сформовані калькулятором та додані у виробництво
              </p>
            </div>
            <span className="ios-badge ios-badge-blue">
              Всього: {orders.length} нарядів
            </span>
          </div>

          <div className="ios-table-container">
            <table className="ios-table">
              <thead>
                <tr>
                  <th style={{ width: '90px' }}>№ Наряду</th>
                  <th>Назва замовлення / Продукція</th>
                  <th>Замовник</th>
                  <th>Тираж / Формат</th>
                  <th>Специфікація та папір</th>
                  <th style={{ textAlign: 'right' }}>Вартість</th>
                  <th style={{ width: '120px' }}>Статус</th>
                  <th style={{ width: '180px', textAlign: 'center' }}>Дії з нарядом</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: '#8e8e93' }}>
                      Наразі немає сформованих виробничих нарядів
                    </td>
                  </tr>
                
                ) : (
                  orders.map(order => {
                    const client = clients.find(c => c.id === order.clientId);
                    return (
                      <tr key={order.id}>
                        <td style={{ fontWeight: '700', fontFamily: 'var(--font-mono)' }}>#{order.id}</td>
                        <td>
                          <strong style={{ color: 'var(--text-dark)', display: 'block' }}>{order.name}</strong>
                          <span className="ios-badge ios-badge-purple mt-1">{order.category}</span>
                        </td>
                        <td>{client ? client.name : '—'}</td>
                        <td>
                          <strong>{order.quantity.toLocaleString()} шт</strong>
                          <span style={{ display: 'block', fontSize: '11px', color: '#64748b' }}>{order.format} ({order.colors})</span>
                        </td>
                        <td style={{ fontSize: '11px', color: '#475569' }}>
                          <div>Папір: {order.paperType}</div>
                          {order.notes && <div style={{ color: 'var(--primary)', fontWeight: '600' }}>{order.notes}</div>}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: '800', color: 'var(--primary)' }}>
                          {order.finalPrice.toLocaleString()} ₴
                        </td>
                        <td>
                          <span className="ios-badge ios-badge-blue">
                            {order.status === 'design' ? 'Дизайн' :
                             order.status === 'print_queue' ? 'Черга' :
                             order.status === 'printing' ? 'Друк' :
                             order.status === 'post_press' ? 'Післядрук' : 'Готово'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                            <button
                              type="button"
                              onClick={() => openInteractiveTicket(order)}
                              className="ios-btn ios-btn-secondary ios-btn-small"
                              style={{ padding: '4px 8px', fontSize: '11px' }}
                            >
                              <Eye size={12} />
                              <span>Перегляд</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openInteractiveTicket(order)}
                              className="ios-btn ios-btn-primary ios-btn-small"
                              style={{ padding: '4px 8px', fontSize: '11px' }}
                            >
                              <Download size={12} />
                              <span>PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payment Edit Modal */}
      {showPaymentModal && selectedOrder && (
        <div className="ios-modal-overlay">
          <form onSubmit={handleSavePayment} className="ios-modal" style={{ maxWidth: '400px' }}>
            <div className="ios-modal-header">
              <h3 className="ios-modal-title">Оплата замовлення #{selectedOrder.id}</h3>
              <button type="button" onClick={() => setShowPaymentModal(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>✕</button>
            </div>
            <div className="ios-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="ios-input-group">
                <label className="ios-label">Статус оплати</label>
                <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as any)}>
                  <option value="unpaid">Неоплачено</option>
                  <option value="partial">Часткова передплата</option>
                  <option value="paid">Оплачено повністю</option>
                </select>
              </div>

              {paymentStatus === 'partial' && (
                <div className="ios-input-group">
                  <label className="ios-label">Сума авансу / передплати (грн)</label>
                  <input type="number" min="0" value={prepayment} onChange={(e) => setPrepayment(Number(e.target.value))} />
                </div>
              )}
            </div>
            <div className="ios-modal-footer">
              <button type="button" onClick={() => setShowPaymentModal(false)} className="ios-btn ios-btn-secondary">Скасувати</button>
              <button type="submit" className="ios-btn ios-btn-primary">Зберегти</button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive Editable Work Order Modal & Printable A4 Spec Sheet */}
      {selectedOrderForPDF && (() => {
        const grossTotal = Math.max(0, draftPhysicalSheets) + Math.max(0, draftPriladka) + Math.max(0, draftWaste);
        const printersList = STAFF_ROSTER.filter(s => s.department === 'Виробництво (друк / різка / рулонка)' || s.department === 'Технологи');
        const postpressStaff = STAFF_ROSTER.filter(s => s.department === 'Палітурниця' || s.department === 'Виробництво (друк / різка / рулонка)' || s.department === 'Склад і логістика');
        const managersList = STAFF_ROSTER.filter(s => s.department === 'Менеджери та юрист' || s.department === 'Технологи');
        const inputInline: React.CSSProperties = {
          width: '100%',
          height: '26px',
          minHeight: '26px',
          padding: '0 6px',
          fontSize: '11px',
          border: '1px solid #d4d4d8',
          borderRadius: '4px',
          backgroundColor: '#ffffff',
          color: '#111113'
        };

        return (
        <div className="ios-modal-overlay">
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #d4d4d8', borderRadius: '10px', maxWidth: '960px', width: '96%', boxShadow: '0 24px 60px rgba(0,0,0,0.25)', overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '94vh' }}>
            {/* Interactive Top Toolbar */}
            <div style={{ padding: '12px 18px', borderBottom: '1px solid #e4e4e7', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', backgroundColor: '#fafafa' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={16} style={{ color: '#111113' }} />
                <h3 style={{ fontSize: '13px', fontWeight: 700, color: '#111113', margin: 0 }}>
                  Інтерактивний наряд-специфікація № {selectedOrderForPDF.id}
                </h3>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {canManagePayment && (
                  <button
                    type="button"
                    onClick={() => setHidePricesForShop(v => !v)}
                    className="ios-btn ios-btn-secondary ios-btn-small"
                    title="Приховати суми та собівартість у версії для цеху"
                  >
                    {hidePricesForShop ? <EyeOff size={13} /> : <Eye size={13} />}
                    <span>{hidePricesForShop ? 'Ціни приховано (Цех)' : 'Показано ціни'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedOrderForPDF) return;
                    const gross = Math.max(0, draftPhysicalSheets) + Math.max(0, draftPriladka) + Math.max(0, draftWaste);
                    pushOrderToCrmKanban({
                      title: `Наряд №${selectedOrderForPDF.id}: ${selectedOrderForPDF.name} (${selectedOrderForPDF.quantity} шт)`,
                      description: `Обладнання: ${draftMachine} · Папір: ${draftPaperName} (${gross} арк.) · Кольоровість: ${draftColors}${draftNotes ? ` · Примітка: ${draftNotes}` : ''}`,
                      department: draftMachine.toLowerCase().includes('label') ? 'roll-label' : 'production',
                      assigneeName: draftPrinterOp || undefined,
                      creatorName: currentUser?.name || 'Адміністратор',
                      crmLink: {
                        type: 'job_ticket',
                        orderId: selectedOrderForPDF.id,
                        label: `Наряд №${selectedOrderForPDF.id} · ${selectedOrderForPDF.name}`,
                        clientName: selectedOrderForPDF.name,
                        quantity: selectedOrderForPDF.quantity,
                        specSummary: `${draftSheetSize || selectedOrderForPDF.format} · ${draftPaperName} · ${draftColors}`,
                        targetTab: 'production'
                      }
                    });
                    setTicketKanbanToast(true);
                    setTimeout(() => setTicketKanbanToast(false), 2500);
                  }}
                  className="ios-btn ios-btn-secondary ios-btn-small"
                  title="Створити пов'язану задачу в Канбан-дошці CRM"
                >
                  {ticketKanbanToast ? <Check size={13} /> : <Kanban size={13} />}
                  <span>{ticketKanbanToast ? 'У Канбані' : 'У Канбан'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveTicketChanges}
                  className="ios-btn ios-btn-primary ios-btn-small"
                >
                  {ticketSavedToast ? <Check size={13} /> : <Save size={13} />}
                  <span>{ticketSavedToast ? 'Збережено' : 'Зберегти зміни'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderForPDF(null)}
                  className="ios-btn ios-btn-secondary ios-btn-small"
                >
                  Закрити
                </button>
              </div>
            </div>

            {/* Live Production Stage Switcher inside Ticket */}
            <div style={{ padding: '8px 18px', borderBottom: '1px solid #e4e4e7', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#6b6b76' }}>Етап виконання в цеху:</span>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {columns.map((col, idx) => {
                  const active = selectedOrderForPDF.status === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => {
                        updateOrderStatus(selectedOrderForPDF.id, col.id);
                        setSelectedOrderForPDF(prev => (prev ? { ...prev, status: col.id } : null));
                      }}
                      style={{
                        height: '26px',
                        padding: '0 10px',
                        fontSize: '11px',
                        fontWeight: active ? 600 : 500,
                        borderRadius: '5px',
                        border: active ? '1px solid #111113' : '1px solid #e4e4e7',
                        backgroundColor: active ? '#111113' : '#ffffff',
                        color: active ? '#ffffff' : '#52525b',
                        cursor: 'pointer'
                      }}
                    >
                      {idx + 1}. {col.title}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Printable & Editable Ticket Body */}
            <div className="p-6 overflow-y-auto flex-1 bg-white text-black font-sans text-xs" id={`work-order-print-${selectedOrderForPDF.id}`}>
              {/* Header */}
              <div className="border-b-2 border-black pb-3 mb-4">
                <div className="flex justify-between items-start flex-wrap gap-3">
                  <div>
                    <h2 className="text-sm font-black tracking-tight text-black m-0 uppercase">Поліграфічне підприємство «Альфа і Омега» / «Едельвейс і К»</h2>
                    <p className="text-[11px] text-slate-700 m-0 mt-0.5">Виробничий цех • Технологічний наряд-паспорт замовлення</p>
                  </div>
                  <div className="text-right border border-black p-2 min-w-[220px] bg-slate-50">
                    <h3 className="text-xs font-black text-black m-0 uppercase">НАРЯД-СПЕЦИФІКАЦІЯ № {selectedOrderForPDF.id}</h3>
                    <p className="text-[11px] font-bold text-black m-0 mt-1">
                      Дата: {formatShortDate(selectedOrderForPDF.createdAt)}
                      {draftDeadline && ` · Дедлайн: ${draftDeadline}`}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 mt-3 pt-2 border-t border-slate-300 text-[11px]">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Замовник / Замовлення:</span>
                    <strong className="text-black font-bold">{clients.find(c => c.id === selectedOrderForPDF.clientId)?.name || 'Клієнт'}</strong>
                    <div className="text-slate-700">{selectedOrderForPDF.name}</div>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Термін здачі (Дедлайн):</span>
                    {isExportingPdf ? (
                      <strong className="text-black">{draftDeadline || 'За графіком'}</strong>
                    ) : (
                      <input type="date" value={draftDeadline} onChange={e => setDraftDeadline(e.target.value)} style={inputInline} />
                    )}
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Менеджер замовлення:</span>
                    {isExportingPdf ? (
                      <strong className="text-black">{draftManager}</strong>
                    ) : (
                      <select value={draftManager} onChange={e => setDraftManager(e.target.value)} style={inputInline}>
                        <option value="Адміністратор">Адміністратор</option>
                        {managersList.map(m => <option key={m.id} value={m.fullName}>{m.fullName}</option>)}
                      </select>
                    )}
                  </div>
                </div>
              </div>

              {/* 1. МАТЕРІАЛИ ТА ПАПІР ЗІ СКЛАДУ (EDITABLE) */}
              <div className="mb-4">
                <h5 className="text-[11px] font-black uppercase text-black m-0 mb-1.5">1. МАТЕРІАЛИ ТА ПАПІР ЗІ СКЛАДУ</h5>
                <table className="w-full border-collapse border border-black text-[10.5px]">
                  <thead>
                    <tr className="bg-slate-100 border-b border-black text-black font-bold text-left">
                      <th className="p-1.5 border-r border-black">Матеріал / Папір</th>
                      <th className="p-1.5 border-r border-black">Формат сировини</th>
                      <th className="p-1.5 border-r border-black text-center">Чистий наклад</th>
                      <th className="p-1.5 border-r border-black text-center">Приладка</th>
                      <th className="p-1.5 border-r border-black text-center">Тех. відходи</th>
                      <th className="p-1.5 text-right">Фактично зі складу</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="p-1.5 border-r border-black font-bold">
                        {isExportingPdf ? draftPaperName : <input type="text" value={draftPaperName} onChange={e => setDraftPaperName(e.target.value)} style={inputInline} />}
                      </td>
                      <td className="p-1.5 border-r border-black">
                        {isExportingPdf ? draftSheetSize : <input type="text" value={draftSheetSize} onChange={e => setDraftSheetSize(e.target.value)} style={inputInline} />}
                      </td>
                      <td className="p-1.5 border-r border-black text-center font-mono font-bold">
                        {isExportingPdf ? `${draftPhysicalSheets} арк.` : <input type="number" min={0} value={draftPhysicalSheets} onChange={e => setDraftPhysicalSheets(Number(e.target.value) || 0)} style={{ ...inputInline, textAlign: 'center', width: '76px' }} />}
                      </td>
                      <td className="p-1.5 border-r border-black text-center font-mono">
                        {isExportingPdf ? `${draftPriladka} арк.` : <input type="number" min={0} value={draftPriladka} onChange={e => setDraftPriladka(Number(e.target.value) || 0)} style={{ ...inputInline, textAlign: 'center', width: '68px' }} />}
                      </td>
                      <td className="p-1.5 border-r border-black text-center font-mono">
                        {isExportingPdf ? `${draftWaste} арк.` : <input type="number" min={0} value={draftWaste} onChange={e => setDraftWaste(Number(e.target.value) || 0)} style={{ ...inputInline, textAlign: 'center', width: '68px' }} />}
                      </td>
                      <td className="p-1.5 text-right font-mono font-black text-black">
                        {grossTotal} арк.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 2. ДРУК (ОБЛАДНАННЯ ТА ПАРАМЕТРИ СПУСКУ — EDITABLE) */}
              <div className="mb-4">
                <h5 className="text-[11px] font-black uppercase text-black m-0 mb-1.5">2. ДРУК (ОБЛАДНАННЯ ТА ПАРАМЕТРИ СПУСКУ)</h5>
                <table className="w-full border-collapse border border-black text-[10.5px]">
                  <thead>
                    <tr className="bg-slate-100 border-b border-black text-black font-bold text-left">
                      <th className="p-1.5 border-r border-black">Обладнання</th>
                      <th className="p-1.5 border-r border-black">Красочність</th>
                      <th className="p-1.5 border-r border-black text-center">Шт/арк</th>
                      <th className="p-1.5 border-r border-black text-center">В друк (брутто)</th>
                      <th className="p-1.5 border-r border-black text-center">Оборот</th>
                      <th className="p-1.5 text-center">CTP-форм</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="p-1.5 border-r border-black font-bold">
                        {isExportingPdf ? draftMachine : (
                          <select value={draftMachine} onChange={e => setDraftMachine(e.target.value)} style={inputInline}>
                            {!SHOP_MACHINES.includes(draftMachine) && <option value={draftMachine}>{draftMachine}</option>}
                            {SHOP_MACHINES.map(m => <option key={m} value={m}>{m}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="p-1.5 border-r border-black font-bold">
                        {isExportingPdf ? draftColors : <input type="text" value={draftColors} onChange={e => setDraftColors(e.target.value)} style={{ ...inputInline, width: '70px' }} />}
                      </td>
                      <td className="p-1.5 border-r border-black text-center font-mono">
                        {isExportingPdf ? draftItemsPerSheet : <input type="number" min={1} value={draftItemsPerSheet} onChange={e => setDraftItemsPerSheet(Number(e.target.value) || 1)} style={{ ...inputInline, textAlign: 'center', width: '60px' }} />}
                      </td>
                      <td className="p-1.5 border-r border-black text-center font-mono font-bold">{grossTotal} арк.</td>
                      <td className="p-1.5 border-r border-black text-center font-bold">
                        {isExportingPdf ? draftTurnLabel : (
                          <select value={draftTurnLabel} onChange={e => setDraftTurnLabel(e.target.value)} style={{ ...inputInline, width: '74px' }}>
                            <option value="б/о">б/о</option>
                            <option value="с/с">с/с</option>
                            <option value="ч/о">ч/о</option>
                          </select>
                        )}
                      </td>
                      <td className="p-1.5 text-center font-mono font-bold">
                        {isExportingPdf ? `${draftPlates} шт` : <input type="number" min={0} value={draftPlates} onChange={e => setDraftPlates(Number(e.target.value) || 0)} style={{ ...inputInline, textAlign: 'center', width: '60px' }} />}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 3. ПІСЛЯДРУКАРСЬКИЙ ПРОЦЕС ТА УПАКОВКА (ADD / EDIT / ASSIGN / CHECK OFF) */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-1.5">
                  <h5 className="text-[11px] font-black uppercase text-black m-0">3. ПІСЛЯДРУКАРСЬКИЙ ПРОЦЕС, РОЗПУСК A1 ТА УПАКОВКА</h5>
                  {!isExportingPdf && (
                    <button
                      type="button"
                      onClick={() => setDraftOps(prev => [...prev, { name: 'Нова операція (напр. Розпуск A1 / Ламінація)', qty: `${selectedOrderForPDF.quantity} шт`, worker: '', time: '', done: false }])}
                      className="ios-btn ios-btn-secondary ios-btn-small"
                    >
                      <Plus size={12} />
                      <span>Додати операцію</span>
                    </button>
                  )}
                </div>
                <table className="w-full border-collapse border border-black text-[10.5px]">
                  <thead>
                    <tr className="bg-slate-100 border-b border-black text-black font-bold text-left">
                      <th className="p-1.5 border-r border-black w-8 text-center">№</th>
                      <th className="p-1.5 border-r border-black">Операція післядруку / фасування</th>
                      <th className="p-1.5 border-r border-black text-center w-28">Обсяг робіт</th>
                      <th className="p-1.5 border-r border-black text-center w-44">Виконавець (майстер)</th>
                      <th className="p-1.5 text-center w-28">Час / Статус</th>
                      {!isExportingPdf && <th className="p-1.5 border-l border-black w-9 text-center" />}
                    </tr>
                  </thead>
                  <tbody>
                    {draftOps.map((op, opIdx) => (
                      <tr key={opIdx} className="border-b border-slate-300">
                        <td className="p-1.5 text-center border-r border-black font-mono">{opIdx + 1}</td>
                        <td className="p-1.5 border-r border-black font-semibold text-black">
                          {isExportingPdf ? op.name : (
                            <input
                              type="text"
                              value={op.name}
                              onChange={e => setDraftOps(prev => prev.map((r, i) => (i === opIdx ? { ...r, name: e.target.value } : r)))}
                              style={inputInline}
                            />
                          )}
                        </td>
                        <td className="p-1.5 border-r border-black text-center font-mono font-bold">
                          {isExportingPdf ? op.qty : (
                            <input
                              type="text"
                              value={op.qty}
                              onChange={e => setDraftOps(prev => prev.map((r, i) => (i === opIdx ? { ...r, qty: e.target.value } : r)))}
                              style={{ ...inputInline, textAlign: 'center' }}
                            />
                          )}
                        </td>
                        <td className="p-1.5 border-r border-black text-center">
                          {isExportingPdf ? (op.worker || '____________') : (
                            <select
                              value={op.worker}
                              onChange={e => setDraftOps(prev => prev.map((r, i) => (i === opIdx ? { ...r, worker: e.target.value } : r)))}
                              style={inputInline}
                            >
                              <option value="">— Призначити —</option>
                              {postpressStaff.map(s => <option key={s.id} value={s.fullName}>{s.fullName}</option>)}
                            </select>
                          )}
                        </td>
                        <td className="p-1.5 text-center font-mono">
                          {isExportingPdf ? (op.time || '__:__') : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center' }}>
                              <input
                                type="text"
                                placeholder="__:__"
                                value={op.time}
                                onChange={e => setDraftOps(prev => prev.map((r, i) => (i === opIdx ? { ...r, time: e.target.value } : r)))}
                                style={{ ...inputInline, width: '58px', textAlign: 'center' }}
                              />
                              <button
                                type="button"
                                title="Відмітити виконано (зафіксувати час)"
                                onClick={() => {
                                  const now = new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
                                  setDraftOps(prev => prev.map((r, i) => (i === opIdx ? { ...r, done: !r.done, time: !r.done ? now : '' } : r)));
                                }}
                                style={{
                                  height: '24px',
                                  width: '24px',
                                  borderRadius: '4px',
                                  border: '1px solid #d4d4d8',
                                  backgroundColor: op.done ? '#111113' : '#ffffff',
                                  color: op.done ? '#ffffff' : '#52525b',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer'
                                }}
                              >
                                <Check size={12} />
                              </button>
                            </div>
                          )}
                        </td>
                        {!isExportingPdf && (
                          <td className="p-1 text-center border-l border-black">
                            <button
                              type="button"
                              onClick={() => setDraftOps(prev => prev.filter((_, i) => i !== opIdx))}
                              style={{ background: 'none', border: 'none', color: '#71717a', cursor: 'pointer' }}
                              title="Видалити операцію"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 4. ПРИМІТКИ ДЛЯ ЦЕХУ */}
              <div className="mb-4">
                <h5 className="text-[11px] font-black uppercase text-black m-0 mb-1">4. ТЕХНІЧНІ ПРИМІТКИ ДЛЯ ЦЕХУ</h5>
                {isExportingPdf ? (
                  <div className="border border-black p-2 min-h-[34px] text-[11px]">{draftNotes || '—'}</div>
                ) : (
                  <textarea
                    rows={2}
                    placeholder="Особливості кольору, висічки, пакування, вимоги ВТК..."
                    value={draftNotes}
                    onChange={e => setDraftNotes(e.target.value)}
                    style={{ width: '100%', padding: '6px 8px', fontSize: '11.5px', border: '1px solid #d4d4d8', borderRadius: '4px' }}
                  />
                )}
              </div>

              {/* 5. ВІДПОВІДАЛЬНІ ТА (ОПЦІОНАЛЬНО) ФІНАНСОВИЙ БЛОК */}
              <div className="grid grid-cols-2 gap-8 pt-3 mt-4 border-t-2 border-black text-[11px]">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <span style={{ minWidth: '130px' }}>Друкар (оператор):</span>
                    {isExportingPdf ? (
                      <strong>{draftPrinterOp || '__________________'}</strong>
                    ) : (
                      <select value={draftPrinterOp} onChange={e => setDraftPrinterOp(e.target.value)} style={inputInline}>
                        <option value="">— Обрати друкаря —</option>
                        {printersList.map(s => <option key={s.id} value={s.fullName}>{s.fullName}</option>)}
                      </select>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span style={{ minWidth: '130px' }}>Майстер післядруку:</span>
                    {isExportingPdf ? (
                      <strong>{draftPostpressMaster || '__________________'}</strong>
                    ) : (
                      <select value={draftPostpressMaster} onChange={e => setDraftPostpressMaster(e.target.value)} style={inputInline}>
                        <option value="">— Обрати майстра —</option>
                        {postpressStaff.map(s => <option key={s.id} value={s.fullName}>{s.fullName}</option>)}
                      </select>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span style={{ minWidth: '130px' }}>Контролер (ВТК):</span>
                    {isExportingPdf ? (
                      <strong>{draftQcMaster || '__________________'}</strong>
                    ) : (
                      <select value={draftQcMaster} onChange={e => setDraftQcMaster(e.target.value)} style={inputInline}>
                        <option value="">— Обрати ВТК —</option>
                        {STAFF_ROSTER.map(s => <option key={s.id} value={s.fullName}>{s.fullName}</option>)}
                      </select>
                    )}
                  </div>
                </div>

                {!hidePricesForShop ? (
                  <div className="text-right border border-black p-3 bg-slate-50 flex flex-col justify-center">
                    <span className="text-[10.5px] text-slate-600">Собівартість виробництва: <strong className="text-black font-mono">{(selectedOrderForPDF.subtotal || 0).toFixed(2)} ₴</strong></span>
                    <span className="text-[10.5px] text-slate-600">Ціна за 1 шт для клієнта: <strong className="text-black font-mono">{(selectedOrderForPDF.unitPrice || 0).toFixed(2)} ₴ / шт</strong></span>
                    <div className="mt-1 pt-1 border-t border-slate-300">
                      <span className="text-xs font-bold text-black uppercase">Сума до сплати: </span>
                      <strong className="text-base text-black font-mono font-black">{selectedOrderForPDF.finalPrice.toLocaleString()} ₴</strong>
                    </div>
                  </div>
                ) : (
                  <div className="border border-slate-300 p-3 bg-slate-50 flex flex-col justify-center text-[11px] text-slate-600">
                    <div className="font-bold text-black uppercase mb-1">Цеховий примірник (без цін)</div>
                    <div>Підпис друкаря: ______________________</div>
                    <div className="mt-1.5">Підпис ВТК (прийнято): ______________</div>
                  </div>
                )}
              </div>
            </div>

            <div style={{ padding: '12px 18px', backgroundColor: '#fafafa', borderTop: '1px solid #e4e4e7', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <button type="button" onClick={() => setSelectedOrderForPDF(null)} className="ios-btn ios-btn-secondary">Закрити</button>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={() => { handleSaveTicketChanges(); window.print(); }} className="ios-btn ios-btn-secondary">
                  <Printer size={14} />
                  <span>Друк A4</span>
                </button>
                <button type="button" onClick={() => generateWorkOrderPDF(selectedOrderForPDF)} className="ios-btn ios-btn-primary">
                  <Download size={14} />
                  <span>Завантажити PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
};

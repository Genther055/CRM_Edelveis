import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Search, 
  Phone, 
  Mail, 
  Briefcase, 
  Filter, 
  ShieldAlert, 
  ShieldCheck, 
  UserX, 
  ArrowRightLeft, 
  Lock, 
  Unlock
} from 'lucide-react';
import { blockUser, unblockUser, isUserBlocked } from '../utils/security';
import { STAFF_ROSTER, STAFF_DEPARTMENTS, type StaffDepartment } from '../data/staffRoster';

interface Employee {
  id: string;
  name: string;
  username: string;
  role: string;
  department: StaffDepartment;
  extraDepartment?: string;
  crmRole: 'admin' | 'manager' | 'operator';
  phone: string;
  email: string;
  status: 'Активний' | 'Відпустка' | 'Лікарняний' | 'Заблоковано (Звільнений)';
  activeDealsCount: number;
  activeClientsCount: number;
}

export const Employees: React.FC = () => {
  const { currentUser, addSystemNotification } = useApp();
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [employees, setEmployees] = useState<Employee[]>(() =>
    STAFF_ROSTER.map((s) => ({
      id: s.id,
      name: s.fullName,
      username: s.username,
      role: s.position,
      department: s.department,
      extraDepartment: s.extraDepartment,
      crmRole: s.crmRole,
      phone: '—',
      email: `${s.username}@alfa-omega.vn.ua`,
      status: 'Активний',
      activeDealsCount: 0,
      activeClientsCount: 0
    }))
  );

  // Modal states for Security Kill-Switch & Reassignment
  const [selectedEmpForAction, setSelectedEmpForAction] = useState<Employee | null>(null);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [targetRecipientId, setTargetRecipientId] = useState('emp-06'); // Нетребич Людмила Анатоліївна
  const [blockReason, setBlockReason] = useState('Звільнення з посади');

  // Handle Block / Fire Employee
  const handleConfirmBlock = () => {
    if (!selectedEmpForAction) return;

    // 1. Mark in security kill-switch registry
    blockUser(selectedEmpForAction.username, blockReason);
    blockUser(selectedEmpForAction.name, blockReason);

    // 2. Update employee status in local state
    setEmployees(prev => prev.map(e => e.id === selectedEmpForAction.id ? { ...e, status: 'Заблоковано (Звільнений)' } : e));

    addSystemNotification(`⛔ Доступ співробітника ${selectedEmpForAction.name} миттєво заблоковано. Сесії розірвано.`);
    setShowBlockModal(false);

    // If employee has deals/clients, offer immediate transfer
    if (selectedEmpForAction.activeDealsCount > 0 || selectedEmpForAction.activeClientsCount > 0) {
      setShowReassignModal(true);
    }
  };

  // Handle Unblock Employee
  const handleUnblock = (emp: Employee) => {
    unblockUser(emp.username);
    unblockUser(emp.name);
    setEmployees(prev => prev.map(e => e.id === emp.id ? { ...e, status: 'Активний' } : e));
    addSystemNotification(`✅ Доступ співробітника ${emp.name} розблоковано.`);
  };

  // Handle Transfer Deals & Clients to Another Manager
  const handleConfirmReassign = () => {
    if (!selectedEmpForAction) return;
    const recipient = employees.find(e => e.id === targetRecipientId);
    const recipientName = recipient ? recipient.name : 'Новий відповідальний';

    // Transfer stats
    setEmployees(prev => prev.map(e => {
      if (e.id === selectedEmpForAction.id) {
        return { ...e, activeDealsCount: 0, activeClientsCount: 0 };
      }
      if (e.id === targetRecipientId) {
        return {
          ...e,
          activeDealsCount: e.activeDealsCount + selectedEmpForAction.activeDealsCount,
          activeClientsCount: e.activeClientsCount + selectedEmpForAction.activeClientsCount
        };
      }
      return e;
    }));

    addSystemNotification(`🔄 ${selectedEmpForAction.activeDealsCount} угод та ${selectedEmpForAction.activeClientsCount} клієнтів успішно передано менеджеру ${recipientName}.`);
    setShowReassignModal(false);
    setSelectedEmpForAction(null);
  };

  const filteredEmployees = employees.filter(emp => {
    const isBlocked = isUserBlocked(emp.username) || emp.status === 'Заблоковано (Звільнений)';
    const actualStatus = isBlocked ? 'Заблоковано (Звільнений)' : emp.status;

    const matchesSearch = emp.name.toLowerCase().includes(search.toLowerCase()) || 
                          emp.role.toLowerCase().includes(search.toLowerCase()) ||
                          emp.department.toLowerCase().includes(search.toLowerCase()) ||
                          (emp.extraDepartment || '').toLowerCase().includes(search.toLowerCase());
    const matchesRole = filterRole === 'all' || emp.department === filterRole;
    const matchesStatus = filterStatus === 'all' || actualStatus === filterStatus;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const getStatusBadge = (emp: Employee) => {
    const isBlocked = isUserBlocked(emp.username) || emp.status === 'Заблоковано (Звільнений)';
    if (isBlocked) {
      return (
        <span style={{ fontSize: '11px', fontWeight: '800', color: '#b91c1c', backgroundColor: '#fee2e2', border: '1px solid #fecaca', padding: '3px 8px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Lock size={12} /> Заблоковано
        </span>
      );
    }
    switch (emp.status) {
      case 'Активний': return <span className="ios-badge ios-badge-green">Працює</span>;
      case 'Відпустка': return <span className="ios-badge ios-badge-yellow">Відпустка</span>;
      case 'Лікарняний': return <span className="ios-badge ios-badge-red">Лікарняний</span>;
      default: return <span className="ios-badge ios-badge-orange">Призупинено</span>;
    }
  };

  return (
    <div className="main-content" style={{ backgroundColor: 'var(--bg-system)', height: '100%', overflowY: 'auto', padding: '24px 28px 48px 28px' }}>
      
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '20px', paddingBottom: '14px', borderBottom: '0.5px solid var(--border-light)' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: '#0284c7', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)' }}>
              <ShieldCheck size={20} />
            </span>
            <div>
              <h1 className="page-title" style={{ margin: 0, fontSize: '20px', fontWeight: '900', color: 'var(--text-dark)' }}>
                Співробітники & Безпека доступу
              </h1>
              <p className="subtitle" style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-medium)' }}>
                Реєстр персоналу ({employees.length} співробітників, ТОВ «Альфа і Омега»), відділи, ролі доступу та Kill-Switch
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          {currentUser?.role === 'admin' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: '800', color: '#15803d', backgroundColor: '#dcfce7', padding: '6px 12px', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
              <ShieldCheck size={14} />
              <span>AES-256 Захист активний</span>
            </div>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '10px 14px', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: '250px' }}>
          <Search style={{ position: 'absolute', left: '10px', top: '8px', color: 'var(--text-medium)' }} size={14} />
          <input 
            placeholder="Шукати за ПІБ, телефоном..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: '32px', height: '30px', fontSize: '12px', border: '1px solid var(--border-light)', borderRadius: '6px', backgroundColor: 'var(--bg-system)', color: 'var(--text-dark)', width: '100%' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-medium)' }}>
          <Briefcase size={14} style={{ color: 'var(--text-medium)' }} />
          <span>Відділ:</span>
          <select 
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            style={{ height: '30px', fontSize: '12px', border: '1px solid var(--border-light)', borderRadius: '6px', padding: '0 8px', backgroundColor: 'var(--bg-system)', color: 'var(--text-dark)' }}
          >
            <option value="all">Всі відділи ({employees.length})</option>
            {STAFF_DEPARTMENTS.map(dep => (
              <option key={dep} value={dep}>
                {dep} ({employees.filter(e => e.department === dep).length})
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-medium)' }}>
          <Filter size={14} style={{ color: 'var(--text-medium)' }} />
          <span>Статус:</span>
          <select 
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{ height: '30px', fontSize: '12px', border: '1px solid var(--border-light)', borderRadius: '6px', padding: '0 8px', backgroundColor: 'var(--bg-system)', color: 'var(--text-dark)' }}
          >
            <option value="all">Всі статуси</option>
            <option value="Активний">Працює</option>
            <option value="Відпустка">Відпустка</option>
            <option value="Лікарняний">Лікарняний</option>
            <option value="Заблоковано (Звільнений)">Заблоковані (Звільнені)</option>
          </select>
        </div>
      </div>

      {/* Grid of employees */}
      <div className="ios-table-container" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '14px', overflow: 'hidden' }}>
        <table className="ios-table" style={{ width: '100%' }}>
          <thead>
            <tr>
              <th style={{ width: '60px', color: 'var(--text-medium)' }}>ID</th>
              <th style={{ color: 'var(--text-medium)' }}>Співробітник</th>
              <th style={{ color: 'var(--text-medium)' }}>Посада</th>
              <th style={{ color: 'var(--text-medium)' }}>Контакти</th>
              <th style={{ color: 'var(--text-medium)' }}>Активні справи</th>
              <th style={{ width: '120px', color: 'var(--text-medium)' }}>Статус</th>
              <th style={{ width: '160px', textAlign: 'right', color: 'var(--text-medium)' }}>Безпека & Доступ</th>
            </tr>
          </thead>
          <tbody>
            {filteredEmployees.map(emp => {
              const isBlocked = isUserBlocked(emp.username) || emp.status === 'Заблоковано (Звільнений)';
              return (
                <tr 
                  key={emp.id} 
                  style={{ 
                    backgroundColor: isBlocked ? 'rgba(239, 68, 68, 0.04)' : emp.id === '1' ? 'rgba(0, 122, 255, 0.04)' : 'transparent', 
                    borderBottom: '1px solid var(--border-light)',
                    opacity: isBlocked ? 0.75 : 1
                  }}
                >
                  <td style={{ fontFamily: 'var(--font-mono)', fontWeight: '600', color: 'var(--text-dark)' }}>{emp.id}</td>
                  <td>
                    <div style={{ fontWeight: '700', color: 'var(--text-dark)' }}>{emp.name}</div>
                    <span style={{ fontSize: '10.5px', fontFamily: 'monospace', color: 'var(--text-medium)' }}>@{emp.username}</span>
                  </td>
                  <td style={{ fontWeight: '600', color: 'var(--text-dark)', fontSize: '12px' }}>
                    <div>{emp.role}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-medium)', marginTop: '2px' }}>
                      {emp.department}
                      {emp.extraDepartment && (
                        <span style={{ marginLeft: '6px', padding: '1px 6px', borderRadius: '4px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', fontSize: '10px' }}>
                          + {emp.extraDepartment}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-dark)', fontSize: '11.5px' }}>
                      <Phone size={11} style={{ color: 'var(--text-medium)' }} />
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{emp.phone}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px', color: 'var(--text-medium)', fontSize: '11px' }}>
                      <Mail size={11} style={{ color: 'var(--text-medium)' }} />
                      <span>{emp.email}</span>
                    </div>
                  </td>
                  <td>
                    {(emp.activeDealsCount > 0 || emp.activeClientsCount > 0) ? (
                      <div style={{ fontSize: '11.5px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontWeight: '700', color: '#0284c7' }}>{emp.activeDealsCount} угод</span>
                        <span style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>{emp.activeClientsCount} клієнтів</span>
                      </div>
                    ) : (
                      <span style={{ fontSize: '11px', color: 'var(--text-medium)' }}>Немає</span>
                    )}
                  </td>
                  <td>{getStatusBadge(emp)}</td>
                  <td style={{ textAlign: 'right' }}>
                    {emp.id !== '1' && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                        {isBlocked ? (
                          <button
                            type="button"
                            onClick={() => handleUnblock(emp)}
                            className="ios-btn ios-btn-secondary ios-btn-small"
                            style={{ fontSize: '11px', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '4px', color: '#16a34a' }}
                            title="Розблокувати доступ до CRM"
                          >
                            <Unlock size={12} />
                            <span>Розблокувати</span>
                          </button>
                        ) : (
                          <>
                            {(emp.activeDealsCount > 0 || emp.activeClientsCount > 0) && (
                              <button
                                type="button"
                                onClick={() => { setSelectedEmpForAction(emp); setShowReassignModal(true); }}
                                className="ios-btn ios-btn-secondary ios-btn-small"
                                style={{ fontSize: '11px', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '4px' }}
                                title="Передати справи іншому менеджеру"
                              >
                                <ArrowRightLeft size={12} />
                                <span>Передати</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => { setSelectedEmpForAction(emp); setShowBlockModal(true); }}
                              className="ios-btn ios-btn-small"
                              style={{ backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', fontSize: '11px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title="Заблокувати доступ (Звільнення)"
                            >
                              <UserX size={12} />
                              <span>Звільнити</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MODAL 1: BLOCK / FIRE EMPLOYEE CONFIRMATION */}
      {showBlockModal && selectedEmpForAction && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '18px', maxWidth: '480px', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#b91c1c', marginBottom: '12px' }}>
              <ShieldAlert size={24} />
              <h3 style={{ fontSize: '16px', fontWeight: '900', margin: 0 }}>
                Блокування доступу співробітника
              </h3>
            </div>

            <p style={{ fontSize: '12.5px', color: '#334155', lineHeight: '1.5', margin: '0 0 14px 0' }}>
              Ви збираєтеся заблокувати доступ для <strong>{selectedEmpForAction.name}</strong> (@{selectedEmpForAction.username}).
            </p>

            <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '12px', marginBottom: '14px', fontSize: '11.5px', color: '#991b1b', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div>• Усі активні сесії співробітника будуть <strong>миттєво розірвані</strong> (Force Logout).</div>
              <div>• Повторний вхід за старим логіном та паролем буде <strong>заборонений</strong>.</div>
              <div>• Бот @edelveis_i_k_bot припинить надсилати робочі сповіщення.</div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label className="ios-label">Причина блокування:</label>
              <select className="ios-input" value={blockReason} onChange={(e) => setBlockReason(e.target.value)} style={{ width: '100%', height: '36px' }}>
                <option value="Звільнення з посади">Звільнення з посади</option>
                <option value="Тимчасове призупинення">Тимчасове призупинення</option>
                <option value="Підозра у компрометації облікового запису">Підозра у компрометації облікового запису</option>
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setShowBlockModal(false)} className="ios-btn ios-btn-secondary">
                Скасувати
              </button>
              <button 
                type="button" 
                onClick={handleConfirmBlock}
                className="ios-btn"
                style={{ backgroundColor: '#dc2626', color: '#ffffff', fontWeight: '800' }}
              >
                Підтвердити блокування
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: REASSIGN DEALS & CLIENTS */}
      {showReassignModal && selectedEmpForAction && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '18px', maxWidth: '480px', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#0284c7', marginBottom: '12px' }}>
              <ArrowRightLeft size={24} />
              <h3 style={{ fontSize: '16px', fontWeight: '900', margin: 0 }}>
                Передача замовлень та клієнтів
              </h3>
            </div>

            <p style={{ fontSize: '12.5px', color: '#334155', lineHeight: '1.5', margin: '0 0 14px 0' }}>
              У співробітника <strong>{selectedEmpForAction.name}</strong> залишилося:
              <br />
              <strong style={{ color: '#0284c7' }}>{selectedEmpForAction.activeDealsCount} активних угод</strong> та <strong style={{ color: '#0284c7' }}>{selectedEmpForAction.activeClientsCount} закріплених клієнтів</strong>.
            </p>

            <div style={{ marginBottom: '16px' }}>
              <label className="ios-label">Оберіть менеджера-наступника:</label>
              <select className="ios-input" value={targetRecipientId} onChange={(e) => setTargetRecipientId(e.target.value)} style={{ width: '100%', height: '36px' }}>
                {employees.filter(e => e.id !== selectedEmpForAction.id && e.status === 'Активний').map(e => (
                  <option key={e.id} value={e.id}>{e.name} ({e.role})</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setShowReassignModal(false)} className="ios-btn ios-btn-secondary">
                Пропустити
              </button>
              <button 
                type="button" 
                onClick={handleConfirmReassign}
                className="ios-btn ios-btn-primary"
                style={{ backgroundColor: '#0284c7', borderColor: '#0284c7', fontWeight: '800' }}
              >
                Передати справи
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  LayoutGrid,
  Users,
  User as UserIcon,
  FolderKanban,
  Truck,
  Calculator,
  Archive,
  Layers,
  CheckSquare,
  FileSignature,
  Coins,
  Sliders,
  Zap,
  Settings as SettingsIcon,
  LogOut,
  Moon,
  Sun,
  X,
  Palette,
  Gavel,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpenOnMobile?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpenOnMobile = false,
  onCloseMobile
}) => {
  const { currentUser, theme, toggleTheme, logout, tasks } = useApp();
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const rawRole = (currentUser?.role as string) || 'operator';
  const isAdmin = rawRole === 'admin' || rawRole === 'Директор' || currentUser?.username === 'admin';
  const isManager =
    isAdmin ||
    rawRole === 'manager' ||
    rawRole === 'Технолог' ||
    rawRole.toLowerCase().includes('менеджер') ||
    currentUser?.username === 'manager' ||
    currentUser?.username === 'technolog';
  const roleLabel = isAdmin ? 'Директор' : isManager ? 'Менеджер' : rawRole === 'client' ? 'Клієнт' : 'Оператор';

  const todayStr = new Date().toISOString().split('T')[0];
  const overdueTasksCount = (tasks || []).filter(t => t.status !== 'done' && t.deadline && t.deadline < todayStr).length;
  const todayTasksCount = (tasks || []).filter(t => t.status !== 'done' && t.deadline && t.deadline === todayStr).length;

  const menuGroups = [
    {
      heading: '1. Тендери & CRM',
      items: [
        { id: 'tenders', name: 'Тендери (Prozorro)', icon: Gavel, visible: isManager },
        { id: 'leads', name: 'Лід-інбокс (Запити)', icon: Sliders, visible: isManager },
        { id: 'deals', name: 'Канбан угод', icon: FolderKanban, visible: isManager },
        { id: 'clients', name: 'Контрагенти 360°', icon: Users, visible: isManager }
      ]
    },
    {
      heading: '2. Калькулятор & Prepress',
      items: [
        { id: 'calculator', name: 'Калькулятор (Studio)', icon: Calculator, visible: true },
        { id: 'designer', name: 'Prepress & Макети', icon: Palette, visible: true }
      ]
    },
    {
      heading: '3–5. Операційний ланцюг',
      items: [
        { id: 'warehouse', name: '3. Склад і закупівлі', icon: Archive, visible: true },
        { id: 'production', name: '4. Виробництво (Цех)', icon: Layers, visible: true },
        { id: 'delivery', name: '5. Логістика & НП', icon: Truck, visible: isManager }
      ]
    },
    {
      heading: '6–9. Enterprise & PM',
      items: [
        { id: 'finance', name: '6. Фінанси & Собівартість', icon: Coins, visible: true },
        { id: 'employees', name: '7. HR & Табель', icon: UserIcon, visible: isManager },
        { id: 'triggers', name: '8. Автоматизація', icon: Zap, visible: isAdmin },
        { id: 'pm', name: '9. PM & Ефективність', icon: LayoutGrid, visible: isManager },
        { id: 'tasks', name: 'Задачі та дедлайни', icon: CheckSquare, visible: true },
        { id: 'documents', name: 'Реєстр документів', icon: FileSignature, visible: true },
        { id: 'settings', name: 'Налаштування', icon: SettingsIcon, visible: isAdmin }
      ]
    }
  ];

  const isDark = theme === 'dark';

  const handleSelectTab = (id: string) => {
    setActiveTab(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const renderNavGroups = (onPick: (id: string) => void) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      {menuGroups.map(group => {
        const visibleItems = group.items.filter(i => i.visible);
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.heading} className="studio-side-group">
            <div className="studio-side-heading">{group.heading}</div>
            {visibleItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPick(item.id)}
                  className={`studio-nav-item ${isActive ? 'active' : ''}`}
                  title={item.name}
                >
                  <Icon size={15} style={{ flexShrink: 0, opacity: isActive ? 1 : 0.8 }} />
                  <span className="studio-nav-label" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.name}
                  </span>
                  {item.id === 'tasks' && (overdueTasksCount > 0 || todayTasksCount > 0) && (
                    <span
                      className="studio-nav-badge"
                      style={{
                        marginLeft: 'auto',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '9.5px',
                        fontWeight: 700,
                        padding: '0 5px',
                        borderRadius: '2px',
                        backgroundColor: overdueTasksCount > 0 ? '#7f1d1d' : '#78350f',
                        color: '#ffffff'
                      }}
                    >
                      {overdueTasksCount > 0 ? overdueTasksCount : todayTasksCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* 1. Mobile Drawer */}
      {isOpenOnMobile && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          style={{ position: 'fixed', inset: 0, zIndex: 9999 }}
        >
          <div
            onClick={onCloseMobile}
            style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0, 0, 0, 0.7)' }}
          />
          <div
            style={{
              position: 'relative',
              width: '250px',
              maxWidth: '85vw',
              height: '100%',
              backgroundColor: 'var(--bg-panel)',
              borderRight: '1px solid var(--border-light)',
              zIndex: 10000,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '12px 10px',
              overflowY: 'auto'
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '10px',
                  marginBottom: '10px',
                  borderBottom: '1px solid var(--border-light)'
                }}
              >
                <span className="studio-brand-title">EDELVEIS STUDIO</span>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="studio-tool-btn"
                  style={{ padding: '0 6px' }}
                >
                  <X size={14} />
                </button>
              </div>
              {renderNavGroups(handleSelectTab)}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
              <button type="button" onClick={toggleTheme} className="studio-tool-btn" style={{ width: '100%', justifyContent: 'center' }}>
                {isDark ? <Sun size={13} /> : <Moon size={13} />}
                <span>{isDark ? 'Світла тема' : 'Темна тема'}</span>
              </button>
              <button type="button" onClick={logout} className="studio-tool-btn" style={{ width: '100%', justifyContent: 'center', color: 'var(--danger)' }}>
                <LogOut size={13} />
                <span>Вийти</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Desktop Blender / Diffic.io Workstation Sidebar */}
      <aside className={`sidebar-desktop-container studio-sidebar ${isCollapsed ? 'collapsed' : ''}`}>
        <div style={{ display: 'flex', justifyContent: isCollapsed ? 'center' : 'flex-end', marginBottom: '2px' }}>
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="studio-tool-btn"
            style={{ height: '22px', padding: '0 6px' }}
            title={isCollapsed ? 'Розгорнути меню' : 'Згорнути меню'}
          >
            {isCollapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
          </button>
        </div>

        <div style={{ overflowY: 'auto', flex: 1 }}>
          {renderNavGroups(setActiveTab)}
        </div>

        {/* Bottom Compact Account & Controls */}
        <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`studio-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            style={{ height: '32px' }}
            title={`${currentUser?.name || 'Користувач'} (${roleLabel})`}
          >
            <UserIcon size={14} style={{ flexShrink: 0 }} />
            <div className="studio-nav-label" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', lineHeight: 1.2 }}>
              <span style={{ fontSize: '11px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {currentUser?.name || 'Користувач'}
              </span>
              <span style={{ fontSize: '9.5px', color: 'var(--text-light)' }}>{roleLabel}</span>
            </div>
          </button>

          {!isCollapsed && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              <button type="button" onClick={toggleTheme} className="studio-tool-btn" style={{ justifyContent: 'center' }} title="Перемкнути тему">
                {isDark ? <Sun size={12} /> : <Moon size={12} />}
                <span>{isDark ? 'Світла' : 'Темна'}</span>
              </button>
              <button type="button" onClick={logout} className="studio-tool-btn" style={{ justifyContent: 'center', color: 'var(--danger)' }} title="Вийти">
                <LogOut size={12} />
                <span>Вийти</span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

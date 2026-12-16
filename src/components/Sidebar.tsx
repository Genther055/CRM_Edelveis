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
  Disc,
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

  const todayStr = new Date().toISOString().split('T')[0];
  const overdueTasksCount = (tasks || []).filter(t => t.status !== 'done' && t.deadline && t.deadline < todayStr).length;
  const todayTasksCount = (tasks || []).filter(t => t.status !== 'done' && t.deadline && t.deadline === todayStr).length;

  const menuGroups = [
    {
      heading: 'Комерція',
      items: [
        { id: 'tenders', name: 'Тендери', icon: Gavel, visible: isManager },
        { id: 'leads', name: 'Запити', icon: Sliders, visible: isManager },
        { id: 'deals', name: 'Угоди', icon: FolderKanban, visible: isManager },
        { id: 'clients', name: 'Клієнти', icon: Users, visible: isManager }
      ]
    },
    {
      heading: 'Виробництво',
      items: [
        { id: 'calculator', name: 'Калькулятор', icon: Calculator, visible: true },
        { id: 'roll_labels', name: 'Рулонна етикетка', icon: Disc, visible: true },
        { id: 'designer', name: 'Дизайнерська', icon: Palette, visible: true },
        { id: 'warehouse', name: 'Склад', icon: Archive, visible: true },
        { id: 'production', name: 'Цех', icon: Layers, visible: true },
        { id: 'delivery', name: 'Логістика', icon: Truck, visible: isManager }
      ]
    },
    {
      heading: 'Управління',
      items: [
        { id: 'finance', name: 'Фінанси', icon: Coins, visible: true },
        { id: 'tasks', name: 'Канбан-дошка', icon: CheckSquare, visible: true },
        { id: 'documents', name: 'Документи', icon: FileSignature, visible: true },
        { id: 'employees', name: 'Команда', icon: UserIcon, visible: isManager },
        { id: 'pm', name: 'PM', icon: LayoutGrid, visible: isManager },
        { id: 'triggers', name: 'Автоматизація', icon: Zap, visible: isAdmin },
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
                        fontSize: '10px',
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: '999px',
                        backgroundColor: 'var(--bg-control)',
                        color: 'var(--text-medium)',
                        border: '1px solid var(--border-light)'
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

      {/* 2. Desktop Minimalist Sidebar */}
      <aside className={`sidebar-desktop-container studio-sidebar ${isCollapsed ? 'collapsed' : ''}`}>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {renderNavGroups(setActiveTab)}
        </div>

        {/* Minimal Footer: single collapse + logout */}
        <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '8px', display: 'flex', alignItems: 'center', justifyContent: isCollapsed ? 'center' : 'space-between', gap: '4px' }}>
          {!isCollapsed && (
            <button
              type="button"
              onClick={logout}
              className="studio-tool-btn"
              style={{ color: 'var(--text-medium)', fontSize: '12px' }}
              title="Вийти з акаунта"
            >
              <LogOut size={13} />
              <span>Вийти</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="studio-tool-btn"
            style={{ padding: '0 7px' }}
            title={isCollapsed ? 'Розгорнути меню' : 'Згорнути меню'}
          >
            {isCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
          </button>
        </div>
      </aside>
    </>
  );
};

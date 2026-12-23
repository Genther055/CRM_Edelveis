import { useState, useEffect, useRef } from 'react';
import { Menu, Printer, MapPin, Phone, Send, Lock, Clock, Sun, Moon, Link2, Check } from 'lucide-react';
import { CRM_TAB_TO_PATH, parseCrmUrl, syncCrmUrl } from './utils/seoIntegration';
import { AppProvider, useApp } from './context/AppContext';
import { Login } from './components/Login';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { PrintStudioCalculator } from './components/PrintStudioCalculator';
import { Clients } from './components/Clients';
import { Production } from './components/Production';
import { Warehouse } from './components/Warehouse';
import { Leads } from './components/Leads';
import { Deals } from './components/Deals';
import { Delivery } from './components/Delivery';
import { KanbanDesktopEmbed } from './components/KanbanDesktopEmbed';
import { Chats } from './components/Chats';
import { Documents } from './components/Documents';
import { Finance } from './components/Finance';
import { Triggers } from './components/Triggers';
import { Settings } from './components/Settings';
import { Profile } from './components/Profile';
import { Employees } from './components/Employees';
import { PM } from './components/PM';
import { Designer } from './components/Designer';
import { Tenders } from './components/Tenders';
import { RollLabels } from './components/RollLabels';
import './App.css';
import './mobile.css';
import './blender-studio.css';

function AppContent() {
  const { currentUser, theme, toggleTheme } = useApp();
  const [activeTab, setActiveTab] = useState(() => parseCrmUrl().tab);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [userLinkCopied, setUserLinkCopied] = useState(false);
  const [accessMode, setAccessMode] = useState<'admin' | 'user'>(() => {
    if (typeof window === 'undefined') return 'admin';
    const params = new URLSearchParams(window.location.search);
    const qMode = params.get('mode')?.toLowerCase();
    const path = window.location.pathname.toLowerCase();
    if (qMode === 'user' || path === '/user' || path.startsWith('/user/')) return 'user';
    if (qMode === 'admin') return 'admin';
    try {
      const saved = localStorage.getItem('crm_access_mode');
      return saved === 'user' ? 'user' : 'admin';
    } catch {
      return 'admin';
    }
  });
  const viewportRef = useRef<HTMLElement | null>(null);

  const handleSetAccessMode = (mode: 'admin' | 'user') => {
    setAccessMode(mode);
    try {
      localStorage.setItem('crm_access_mode', mode);
    } catch {
      // ignore
    }
    if (mode === 'user') {
      setActiveTab('calculator');
    }
  };

  const handleCopyUserLink = async () => {
    const userUrl = `${window.location.origin}/?mode=user`;
    try {
      await navigator.clipboard.writeText(userUrl);
      setUserLinkCopied(true);
      setTimeout(() => setUserLinkCopied(false), 2000);
    } catch {
      window.prompt('Скопіюйте посилання для працівника (режим Користувач):', userUrl);
    }
  };

  useEffect(() => {
    if (viewportRef.current) {
      viewportRef.current.scrollTop = 0;
    }
    const meta = CRM_TAB_TO_PATH[activeTab];
    if (meta) {
      const curPath = window.location.pathname.toLowerCase();
      // Preserve deeper sub-route like /calculator/costing/machines when staying in calculator
      if (!(activeTab === 'calculator' && curPath.startsWith('/calculator/costing'))) {
        syncCrmUrl(meta.path, meta.title, meta.desc);
      }
    }
  }, [activeTab]);

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseCrmUrl();
      setActiveTab(parsed.tab);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleCopyCurrentLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      window.prompt('Скопіюйте посилання на поточну вкладку:', window.location.href);
    }
  };

  if (!currentUser) {
    return <Login />;
  }

  const role = currentUser.role;

  // --- USER ACCESS MODE (EMPLOYEE CALCULATOR-ONLY WORKSPACE) ---
  if (accessMode === 'user') {
    return (
      <div className="studio-shell">
        <header className="studio-topbar">
          <div className="studio-topbar-left">
            <div className="studio-brand">
              <span className="studio-brand-title">Едельвейс</span>
            </div>
            <span className="studio-topbar-divider">/</span>
            <span className="studio-current-section">Калькулятор прорахунків</span>
          </div>

          <div className="studio-topbar-right">
            <span
              style={{
                fontSize: '11.5px',
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: '999px',
                backgroundColor: 'var(--bg-active)',
                color: 'var(--text-on-active)',
                border: '1px solid var(--border-light)'
              }}
            >
              Користувач
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="studio-tool-btn"
              title={theme === 'dark' ? 'Світла тема' : 'Темна тема'}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button
              type="button"
              onClick={() => handleSetAccessMode('admin')}
              className="studio-tool-btn"
              title="Перейти в режим Адміністратора"
            >
              <Lock size={13} />
              <span>Адмін</span>
            </button>
          </div>
        </header>

        <main className="studio-viewport" style={{ flex: 1, minHeight: 0 }}>
          <PrintStudioCalculator accessMode="user" />
        </main>
      </div>
    );
  }

  // --- CLIENT PORTAL MODE (EXCLUSIVE CALCULATOR ACCESS) ---
  if (role === 'client') {
    return (
      <div className="client-portal-wrapper" style={{ width: '100%', minHeight: '100vh', backgroundColor: 'var(--bg-system)', color: 'var(--text-dark)', display: 'flex', flexDirection: 'column' }}>
        {/* Premium Full-Width Client Portal Top Header */}
        <header style={{
          backgroundColor: 'var(--bg-card)',
          borderBottom: '1px solid var(--border-light)',
          boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
          position: 'sticky',
          top: 0,
          zIndex: 50,
          width: '100%'
        }}>
          <div style={{
            width: '100%',
            padding: '12px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            boxSizing: 'border-box'
          }}>
            {/* Left: Brand Identity */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                backgroundColor: 'var(--primary)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 14px rgba(0, 122, 255, 0.25)',
                flexShrink: 0
              }}>
                <Printer size={22} strokeWidth={2.2} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <h1 style={{ fontSize: '17px', fontWeight: '900', color: 'var(--text-dark)', letterSpacing: '-0.4px', margin: 0 }}>
                    Поліграфія «Едельвейс і К»
                  </h1>
                  <span style={{
                    fontSize: '10.5px',
                    fontWeight: '800',
                    textTransform: 'uppercase',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(0, 122, 255, 0.08)',
                    color: 'var(--primary)',
                    border: '1px solid rgba(0, 122, 255, 0.2)'
                  }}>
                    Онлайн-калькулятор
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '11.5px', color: 'var(--text-medium)', marginTop: '2px', flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <MapPin size={12} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    <span>м. Вінниця, вул. 600-річчя, 17</span>
                  </span>
                  <span>•</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} style={{ color: 'var(--text-medium)', flexShrink: 0 }} />
                    <span>Пн-Пт 09:00 - 18:00</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Contact & Action Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
              <a
                href="https://t.me/edelveis_i_k_bot"
                target="_blank"
                rel="noreferrer"
                className="ios-btn ios-btn-secondary"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  height: '36px',
                  padding: '0 14px',
                  borderRadius: '10px',
                  fontSize: '12px',
                  fontWeight: '700',
                  textDecoration: 'none'
                }}
              >
                <Send size={13} style={{ color: '#0088cc' }} />
                <span>Telegram бот</span>
              </a>

              <a
                href="tel:0678409781"
                className="ios-btn ios-btn-primary"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  height: '36px',
                  padding: '0 16px',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  textDecoration: 'none',
                  boxShadow: '0 2px 10px rgba(0, 122, 255, 0.25)'
                }}
              >
                <Phone size={13} />
                <span>067 840 9781</span>
              </a>
            </div>
          </div>
        </header>

        {/* Full-Width Main Content */}
        <main style={{ width: '100%', flex: 1, padding: '0', boxSizing: 'border-box' }}>
          <PrintStudioCalculator />
        </main>

        {/* Client Footer */}
        <footer style={{
          borderTop: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          padding: '16px 24px 28px 24px',
          fontSize: '11.5px',
          color: 'var(--text-medium)',
          width: '100%',
          boxSizing: 'border-box'
        }}>
          <div style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}>
            <div>
              © {new Date().getFullYear()} Друкарня «Едельвейс і К». Всі права захищено.
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <span>м. Вінниця, вул. 600-річчя, 17</span>
              <span>•</span>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem('crm_user');
                  window.location.href = window.location.pathname;
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-medium)',
                  fontSize: '11px',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Lock size={11} />
                <span>Кабінет працівника</span>
              </button>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  const moduleTitles: Record<string, string> = {
    dashboard: 'Огляд',
    tenders: 'Тендери',
    leads: 'Запити',
    clients: 'Клієнти',
    employees: 'Команда',
    pm: 'PM та ефективність',
    designer: 'Дизайнерська',
    deals: 'Угоди',
    delivery: 'Логістика',
    calculator: 'Калькулятор',
    roll_labels: 'Рулонна етикетка',
    warehouse: 'Склад',
    production: 'Виробництво',
    tasks: 'Канбан-дошка',
    chats: 'Чати',
    documents: 'Документи',
    finance: 'Фінанси',
    triggers: 'Автоматизація',
    settings: 'Налаштування',
    profile: 'Профіль'
  };

  return (
    <div className="studio-shell">
      {/* Minimal Top Bar — NO duplicate module tabs */}
      <header className="studio-topbar">
        <div className="studio-topbar-left">
          <div className="studio-brand">
            <span className="studio-brand-title">Едельвейс</span>
          </div>
          <span className="studio-topbar-divider">/</span>
          <span className="studio-current-section">{moduleTitles[activeTab] || activeTab}</span>
        </div>

        <div className="studio-topbar-right">
          {/* 2-Level Access Mode Switcher: Адміністратор | Користувач */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '2px',
              borderRadius: '8px',
              backgroundColor: 'var(--bg-panel)',
              border: '1px solid var(--border-light)',
              gap: '2px'
            }}
            title="Рівень доступу: Адміністратор (повна CRM) або Користувач (лише прорахунки)"
          >
            <button
              type="button"
              onClick={() => handleSetAccessMode('admin')}
              style={{
                height: '24px',
                padding: '0 9px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '11.5px',
                fontWeight: 600,
                backgroundColor: 'var(--bg-active)',
                color: 'var(--text-on-active)',
                cursor: 'pointer'
              }}
            >
              Адміністратор
            </button>
            <button
              type="button"
              onClick={() => handleSetAccessMode('user')}
              style={{
                height: '24px',
                padding: '0 9px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '11.5px',
                fontWeight: 500,
                backgroundColor: 'transparent',
                color: 'var(--text-medium)',
                cursor: 'pointer'
              }}
            >
              Користувач
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyUserLink}
            className="studio-tool-btn"
            title="Скопіювати посилання для працівника (відкриє лише прорахунки)"
          >
            {userLinkCopied ? <Check size={14} /> : <Link2 size={14} />}
            <span>{userLinkCopied ? 'Скопійовано' : 'Для працівника'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCurrentLink}
            className="studio-tool-btn"
            title="Скопіювати пряме посилання на цю сторінку для керівництва"
          >
            {linkCopied ? <Check size={14} /> : <Link2 size={14} />}
            <span>{linkCopied ? 'Скопійовано' : 'Посилання'}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="studio-tool-btn"
            title={theme === 'dark' ? 'Світла тема' : 'Темна тема'}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="studio-tool-btn"
          >
            <span>{currentUser?.name || 'Користувач'}</span>
          </button>
        </div>
      </header>

      {/* Mobile Top App Bar (< 768px, strictly hidden on desktop via .mobile-top-bar) */}
      <header className="mobile-top-bar">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="studio-tool-btn"
            style={{ height: '32px', padding: '0 8px' }}
            title="Відкрити меню"
          >
            <Menu size={18} />
          </button>
          <div className="flex flex-col">
            <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--text-dark)' }}>
              {moduleTitles[activeTab] || 'EDELVEIS STUDIO'}
            </span>
            <span style={{ fontSize: '9.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-medium)' }}>
              PRINT WORKSTATION
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className="studio-tool-btn"
          title="Профіль"
        >
          {currentUser?.name?.slice(0, 1) || 'U'}
        </button>
      </header>

      <div className="studio-body">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
        isOpenOnMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <main
        ref={viewportRef}
        className={activeTab === 'roll_labels' || activeTab === 'tasks' ? 'studio-viewport-full' : 'studio-viewport'}
      >
      {activeTab === 'dashboard' && (
        <Dashboard setActiveTab={setActiveTab} />
      )}

      {activeTab === 'tenders' && ['admin', 'manager'].includes(role) && (
        <Tenders />
      )}
      
      {activeTab === 'leads' && ['admin', 'manager'].includes(role) && (
        <Leads />
      )}

      {activeTab === 'clients' && ['admin', 'manager'].includes(role) && (
        <Clients />
      )}

      {activeTab === 'employees' && ['admin', 'manager'].includes(role) && (
        <Employees />
      )}

      {activeTab === 'designer' && (
        <Designer />
      )}

      {activeTab === 'pm' && ['admin', 'manager'].includes(role) && (
        <PM />
      )}

      {activeTab === 'deals' && ['admin', 'manager'].includes(role) && (
        <Deals />
      )}

      {activeTab === 'delivery' && ['admin', 'manager'].includes(role) && (
        <Delivery />
      )}
      
      {activeTab === 'calculator' && (
        <PrintStudioCalculator accessMode="admin" />
      )}

      {activeTab === 'roll_labels' && (
        <RollLabels />
      )}
      
      {activeTab === 'warehouse' && (
        <Warehouse />
      )}

      {activeTab === 'production' && (
        <Production />
      )}

      {activeTab === 'tasks' && (
        <KanbanDesktopEmbed onNavigateTab={setActiveTab} />
      )}

      {activeTab === 'chats' && ['admin', 'manager'].includes(role) && (
        <Chats />
      )}

      {activeTab === 'documents' && (
        <Documents />
      )}

      {activeTab === 'finance' && (
        <Finance />
      )}

      {activeTab === 'triggers' && ['admin'].includes(role) && (
        <Triggers />
      )}

      {activeTab === 'settings' && ['admin'].includes(role) && (
        <Settings />
      )}

      {activeTab === 'profile' && (
        <Profile />
      )}
      </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

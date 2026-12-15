import React, { useState, useEffect } from 'react';
import {
  Kanban,
  ListChecks,
  RefreshCw,
  Maximize2,
  Minimize2,
  ExternalLink,
  SlidersHorizontal,
  X,
  RotateCcw
} from 'lucide-react';
import { Tasks } from './Tasks';

const DEFAULT_KANBAN_URL = 'https://kanban-desktop-beta.vercel.app';
const STORAGE_KEY = 'crm_kanban_desktop_url';

export const KanbanDesktopEmbed: React.FC = () => {
  const [viewMode, setViewMode] = useState<'kanban' | 'crm_tasks'>('kanban');
  const [kanbanUrl, setKanbanUrl] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && /^https?:\/\//i.test(saved.trim())) {
        return saved.trim();
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_KANBAN_URL;
  });
  const [draftUrl, setDraftUrl] = useState<string>(kanbanUrl);
  const [showUrlConfig, setShowUrlConfig] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const handleReload = () => {
    setIsLoading(true);
    setReloadNonce((n) => n + 1);
  };

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftUrl.trim();
    if (!/^https?:\/\//i.test(cleaned)) return;
    setKanbanUrl(cleaned);
    try {
      localStorage.setItem(STORAGE_KEY, cleaned);
    } catch {
      // ignore
    }
    setShowUrlConfig(false);
    setIsLoading(true);
    setReloadNonce((n) => n + 1);
  };

  const handleResetUrl = () => {
    setDraftUrl(DEFAULT_KANBAN_URL);
    setKanbanUrl(DEFAULT_KANBAN_URL);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setShowUrlConfig(false);
    setIsLoading(true);
    setReloadNonce((n) => n + 1);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: isFullscreen ? '100vh' : '100%',
        position: isFullscreen ? 'fixed' : 'relative',
        inset: isFullscreen ? 0 : undefined,
        zIndex: isFullscreen ? 950 : undefined,
        backgroundColor: '#ffffff',
        overflow: 'hidden'
      }}
    >
      {/* Slim monochrome utility bar */}
      <div
        style={{
          height: '40px',
          minHeight: '40px',
          padding: '0 14px',
          borderBottom: '1px solid #ececf0',
          backgroundColor: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          position: 'relative',
          zIndex: 20
        }}
      >
        {/* Left: Mode Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '2px',
              borderRadius: '7px',
              backgroundColor: '#f4f4f6',
              border: '1px solid #ececf0'
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                height: '26px',
                padding: '0 10px',
                borderRadius: '5px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: viewMode === 'kanban' ? '#111113' : 'transparent',
                color: viewMode === 'kanban' ? '#ffffff' : '#52525b',
                transition: 'all 0.15s ease'
              }}
            >
              <Kanban size={13} />
              <span>Канбан-дошка</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(false);
                setViewMode('crm_tasks');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                height: '26px',
                padding: '0 10px',
                borderRadius: '5px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: viewMode === 'crm_tasks' ? '#111113' : 'transparent',
                color: viewMode === 'crm_tasks' ? '#ffffff' : '#52525b',
                transition: 'all 0.15s ease'
              }}
            >
              <ListChecks size={13} />
              <span>CRM-задачі</span>
            </button>
          </div>
        </div>

        {/* Right: Controls */}
        {viewMode === 'kanban' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={handleReload}
              title="Оновити дошку"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                height: '28px',
                padding: '0 9px',
                borderRadius: '6px',
                border: '1px solid #e4e4e7',
                backgroundColor: '#ffffff',
                color: '#27272a',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={12} />
              <span>Оновити</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              title={isFullscreen ? 'Згорнути (Esc)' : 'На весь екран'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                height: '28px',
                padding: '0 9px',
                borderRadius: '6px',
                border: '1px solid #e4e4e7',
                backgroundColor: isFullscreen ? '#111113' : '#ffffff',
                color: isFullscreen ? '#ffffff' : '#27272a',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
              <span>{isFullscreen ? 'Згорнути' : 'На весь екран'}</span>
            </button>

            <a
              href={kanbanUrl}
              target="_blank"
              rel="noreferrer"
              title="Відкрити Канбан-дошку в новій вкладці"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                height: '28px',
                padding: '0 9px',
                borderRadius: '6px',
                border: '1px solid #e4e4e7',
                backgroundColor: '#ffffff',
                color: '#27272a',
                fontSize: '11.5px',
                fontWeight: 600,
                textDecoration: 'none'
              }}
            >
              <ExternalLink size={12} />
              <span>Окремо</span>
            </a>

            <button
              type="button"
              onClick={() => {
                setDraftUrl(kanbanUrl);
                setShowUrlConfig((s) => !s);
              }}
              title="Налаштувати адресу Канбан-дошки"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                border: '1px solid #e4e4e7',
                backgroundColor: showUrlConfig ? '#f4f4f6' : '#ffffff',
                color: '#52525b',
                cursor: 'pointer'
              }}
            >
              <SlidersHorizontal size={12} />
            </button>
          </div>
        )}

        {/* Compact URL Config Popover */}
        {showUrlConfig && viewMode === 'kanban' && (
          <form
            onSubmit={handleSaveUrl}
            style={{
              position: 'absolute',
              top: '44px',
              right: '14px',
              width: '360px',
              maxWidth: 'calc(100vw - 28px)',
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: '#ffffff',
              border: '1px solid #e4e4e7',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.12)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              zIndex: 50
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#111113' }}>
                Адреса програми Канбан-дошки
              </span>
              <button
                type="button"
                onClick={() => setShowUrlConfig(false)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#71717a',
                  cursor: 'pointer',
                  padding: '2px'
                }}
              >
                <X size={14} />
              </button>
            </div>
            <input
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="https://kanban-desktop-beta.vercel.app"
              required
              style={{
                width: '100%',
                height: '32px',
                padding: '0 10px',
                borderRadius: '6px',
                border: '1px solid #d4d4d8',
                fontSize: '12px',
                color: '#111113',
                boxSizing: 'border-box'
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <button
                type="button"
                onClick={handleResetUrl}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  height: '28px',
                  padding: '0 8px',
                  borderRadius: '6px',
                  border: '1px solid #e4e4e7',
                  backgroundColor: '#fafafa',
                  color: '#52525b',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <RotateCcw size={11} />
                <span>За замовчуванням</span>
              </button>
              <button
                type="submit"
                style={{
                  height: '28px',
                  padding: '0 12px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: '#111113',
                  color: '#ffffff',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Застосувати
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Content Area */}
      {viewMode === 'kanban' ? (
        <div
          style={{
            flex: 1,
            width: '100%',
            height: '100%',
            position: 'relative',
            backgroundColor: '#eef2f6',
            overflow: 'hidden'
          }}
        >
          {isLoading && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                backgroundColor: '#fafafa',
                zIndex: 5,
                color: '#52525b',
                fontSize: '13px',
                fontWeight: 500
              }}
            >
              <RefreshCw size={18} className="animate-spin" />
              <span>Завантаження Канбан-дошки команди…</span>
            </div>
          )}
          <iframe
            key={`${kanbanUrl}-${reloadNonce}`}
            src={kanbanUrl}
            title="Канбан Команди — Альфа і Омега"
            onLoad={() => setIsLoading(false)}
            allow="microphone; clipboard-read; clipboard-write; fullscreen; notifications"
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              display: 'block',
              backgroundColor: '#eef2f6'
            }}
          />
        </div>
      ) : (
        <div
          style={{
            flex: 1,
            width: '100%',
            height: '100%',
            overflowY: 'auto',
            padding: '20px 24px',
            backgroundColor: 'var(--bg-system)'
          }}
        >
          <Tasks />
        </div>
      )}
    </div>
  );
};

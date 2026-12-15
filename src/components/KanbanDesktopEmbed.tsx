import React, { useState, useEffect } from 'react';
import { Kanban, ListChecks, Maximize2, Minimize2 } from 'lucide-react';
import { CrmKanbanBoard } from './kanban/CrmKanbanBoard';
import { Tasks } from './Tasks';

interface KanbanDesktopEmbedProps {
  onNavigateTab?: (tab: string) => void;
}

export const KanbanDesktopEmbed: React.FC<KanbanDesktopEmbedProps> = ({
  onNavigateTab,
}) => {
  const [viewMode, setViewMode] = useState<'kanban' | 'crm_tasks'>('kanban');
  const [isFullscreen, setIsFullscreen] = useState(false);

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
        overflow: 'hidden',
      }}
    >
      {/* Slim monochrome utility bar */}
      <div
        style={{
          height: '38px',
          minHeight: '38px',
          padding: '0 14px',
          borderBottom: '1px solid #ececf0',
          backgroundColor: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          position: 'relative',
          zIndex: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '2px',
              borderRadius: '7px',
              backgroundColor: '#f4f4f6',
              border: '1px solid #ececf0',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                height: '25px',
                padding: '0 10px',
                borderRadius: '5px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: viewMode === 'kanban' ? '#111113' : 'transparent',
                color: viewMode === 'kanban' ? '#ffffff' : '#52525b',
                transition: 'all 0.15s ease',
              }}
            >
              <Kanban size={13} />
              <span>Канбан-дошка CRM</span>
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
                height: '25px',
                padding: '0 10px',
                borderRadius: '5px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: viewMode === 'crm_tasks' ? '#111113' : 'transparent',
                color: viewMode === 'crm_tasks' ? '#ffffff' : '#52525b',
                transition: 'all 0.15s ease',
              }}
            >
              <ListChecks size={13} />
              <span>Реєстр задач</span>
            </button>
          </div>
        </div>

        {viewMode === 'kanban' && (
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            title={isFullscreen ? 'Згорнути (Esc)' : 'На весь екран'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              height: '26px',
              padding: '0 9px',
              borderRadius: '6px',
              border: '1px solid #e4e4e7',
              backgroundColor: isFullscreen ? '#111113' : '#ffffff',
              color: isFullscreen ? '#ffffff' : '#27272a',
              fontSize: '11.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            <span>{isFullscreen ? 'Згорнути' : 'На весь екран'}</span>
          </button>
        )}
      </div>

      {/* Main Content */}
      {viewMode === 'kanban' ? (
        <div style={{ flex: 1, minHeight: 0, width: '100%', overflow: 'hidden' }}>
          <CrmKanbanBoard
            onNavigateTab={(tab) => {
              setIsFullscreen(false);
              onNavigateTab?.(tab);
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
            backgroundColor: 'var(--bg-system)',
          }}
        >
          <Tasks />
        </div>
      )}
    </div>
  );
};

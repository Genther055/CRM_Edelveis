import React from 'react';
import { Maximize2 } from 'lucide-react';

interface RollLabelsProps {
  embedded?: boolean;
}

export const RollLabels: React.FC<RollLabelsProps> = ({ embedded = false }) => {
  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: embedded ? 'calc(100vh - 150px)' : '100%',
        minHeight: embedded ? '680px' : '0',
        backgroundColor: 'var(--bg-system)',
        position: 'relative',
        overflow: 'hidden',
        borderRadius: embedded ? '8px' : '0',
        border: embedded ? '1px solid var(--border-light)' : 'none'
      }}
    >
      <a
        href="/roll-labels/index.html"
        target="_blank"
        rel="noreferrer"
        title="Відкрити ROLL-PRINT CAD в окремій вкладці"
        style={{
          position: 'absolute',
          right: '10px',
          bottom: '10px',
          zIndex: 20,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: '5px 9px',
          fontSize: '11px',
          fontWeight: 500,
          borderRadius: '6px',
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          color: '#111113',
          border: '1px solid #dcdce2',
          textDecoration: 'none',
          backdropFilter: 'blur(4px)',
          boxShadow: '0 2px 8px rgba(17, 17, 19, 0.08)'
        }}
      >
        <Maximize2 size={12} />
        <span>На весь екран</span>
      </a>
      <iframe
        src="/roll-labels/index.html"
        title="ROLL-PRINT CAD — Рулонна етикетка"
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
          backgroundColor: 'var(--bg-system)'
        }}
      />
    </div>
  );
};

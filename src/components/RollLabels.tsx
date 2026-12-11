import React from 'react';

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

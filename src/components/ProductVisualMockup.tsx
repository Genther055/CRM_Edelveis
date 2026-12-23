import React, { useState } from 'react';
import { RotateCw } from 'lucide-react';

interface ProductVisualMockupProps {
  productId: string;
  productName: string;
  widthMm: number;
  heightMm: number;
  isMultipage: boolean;
  pages: number;
  spineMm: number;
  binding: string;
  lamination: string;
  colorMode: string;
  paperName: string;
  coverPreviewUrl?: string | null;
}

export const ProductVisualMockup: React.FC<ProductVisualMockupProps> = ({
  productId,
  productName,
  widthMm,
  heightMm,
  isMultipage,
  pages,
  spineMm,
  binding,
  lamination,
  colorMode,
  paperName,
  coverPreviewUrl,
}) => {
  const [angleDeg, setAngleDeg] = useState<number>(-22);

  // Normalize aspect ratio to fit nicely inside the 220x185 stage
  const safeW = Math.max(20, widthMm || 210);
  const safeH = Math.max(20, heightMm || 297);
  const aspect = safeW / safeH;

  let drawH = 148;
  let drawW = Math.round(drawH * aspect);
  if (drawW > 168) {
    drawW = 168;
    drawH = Math.round(drawW / aspect);
  }
  if (drawH < 64) {
    drawH = 64;
    drawW = Math.min(176, Math.round(drawH * aspect));
  }

  const isGloss = lamination.includes('gloss');
  const isSoftTouch = lamination.includes('softtouch');
  const isHardcover = binding === 'thread_7bc';
  const isSpring = binding === 'spring';
  const isFolded = binding === 'fold1' || binding === 'fold2' || productId === 'booklets';
  const isBox = productId === 'boxes';
  const isBag = productId === 'bags';
  const isDeskCalendar = productId === 'cal_tent';
  const isWallCalendar = productId === 'cal_quarter' || productId === 'cal_wall';
  const isBw = colorMode === '1+1' || colorMode === '1+0';

  const visualDepth = isMultipage
    ? Math.max(6, Math.min(34, Math.round((spineMm || 2.5) * 2.6 + (isHardcover ? 5 : 2))))
    : 5;

  const coverBg = coverPreviewUrl
    ? '#ffffff'
    : isBw
      ? 'linear-gradient(145deg, #ffffff 0%, #f1f5f9 100%)'
      : 'linear-gradient(145deg, #ffffff 0%, #eef4ff 62%, #e0ecff 100%)';

  const spineBg = isHardcover
    ? 'linear-gradient(90deg, #1e3a8a 0%, #2563eb 100%)'
    : isBw
      ? 'linear-gradient(90deg, #cbd5e1 0%, #e2e8f0 100%)'
      : 'linear-gradient(90deg, #2563eb 0%, #3b82f6 100%)';

  const renderCoverFace = (w: number, h: number) => (
    <div
      style={{
        width: `${w}px`,
        height: `${h}px`,
        position: 'relative',
        overflow: 'hidden',
        background: coverBg,
        border: '1px solid rgba(15, 23, 42, 0.12)',
        borderRadius: isHardcover ? '2px 5px 5px 2px' : '1px 3px 3px 1px',
        boxShadow: 'inset 2px 0 6px rgba(15, 23, 42, 0.06)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: coverPreviewUrl ? '0' : '12px 11px',
        boxSizing: 'border-box',
      }}
    >
      {coverPreviewUrl ? (
        <img
          src={coverPreviewUrl}
          alt="Обкладинка макета"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        <>
          <div>
            <div
              style={{
                width: '26px',
                height: '3px',
                borderRadius: '2px',
                backgroundColor: isBw ? '#64748b' : '#2563eb',
                marginBottom: '7px',
              }}
            />
            <div
              style={{
                fontSize: h < 90 ? '9px' : '11px',
                fontWeight: 700,
                color: '#0f172a',
                lineHeight: 1.2,
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {productName}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <div style={{ width: '78%', height: '3px', borderRadius: '2px', backgroundColor: 'rgba(15, 23, 42, 0.08)' }} />
            <div style={{ width: '54%', height: '3px', borderRadius: '2px', backgroundColor: 'rgba(15, 23, 42, 0.06)' }} />
            <div
              style={{
                marginTop: '4px',
                fontSize: '8.5px',
                fontFamily: 'var(--font-mono)',
                color: '#64748b',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>{safeW}×{safeH}</span>
              <span>{colorMode}</span>
            </div>
          </div>
        </>
      )}

      {/* Glossy lamination sheen */}
      {isGloss && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(118deg, rgba(255,255,255,0) 28%, rgba(255,255,255,0.42) 48%, rgba(255,255,255,0) 64%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Soft-touch velvet subtle vignette */}
      {isSoftTouch && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            boxShadow: 'inset 0 0 18px rgba(15, 23, 42, 0.12)',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );

  const renderStandingObject = () => {
    // 1. 3D Box
    if (isBox) {
      const bw = 112;
      const bh = 96;
      const bd = 44;
      return (
        <div
          style={{
            position: 'relative',
            width: `${bw}px`,
            height: `${bh}px`,
            transformStyle: 'preserve-3d',
            transform: `rotateX(-14deg) rotateY(${angleDeg - 10}deg)`,
            transition: 'transform 0.35s ease',
          }}
        >
          {/* Front face */}
          <div style={{ position: 'absolute', inset: 0, transform: `translateZ(${bd / 2}px)` }}>
            {renderCoverFace(bw, bh)}
          </div>
          {/* Right side */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: `${bw - bd / 2}px`,
              width: `${bd}px`,
              height: `${bh}px`,
              background: 'linear-gradient(180deg, #dbeafe 0%, #bfdbfe 100%)',
              border: '1px solid rgba(15,23,42,0.12)',
              transform: 'rotateY(90deg)',
            }}
          />
          {/* Top lid */}
          <div
            style={{
              position: 'absolute',
              top: `${-bd / 2}px`,
              left: 0,
              width: `${bw}px`,
              height: `${bd}px`,
              background: 'linear-gradient(135deg, #ffffff 0%, #e0ecff 100%)',
              border: '1px solid rgba(15,23,42,0.12)',
              transform: 'rotateX(90deg)',
            }}
          />
        </div>
      );
    }

    // 2. Paper Bag with cord handles
    if (isBag) {
      const bw = 104;
      const bh = 122;
      const bd = 32;
      return (
        <div
          style={{
            position: 'relative',
            width: `${bw}px`,
            height: `${bh}px`,
            transformStyle: 'preserve-3d',
            transform: `rotateX(-8deg) rotateY(${angleDeg}deg)`,
            transition: 'transform 0.35s ease',
          }}
        >
          {/* Cord handle */}
          <div
            style={{
              position: 'absolute',
              top: '-22px',
              left: '50%',
              transform: `translateX(-50%) translateZ(${bd / 2}px)`,
              width: '44px',
              height: '28px',
              border: '2.5px solid #334155',
              borderBottom: 'none',
              borderRadius: '22px 22px 0 0',
            }}
          />
          <div style={{ position: 'absolute', inset: 0, transform: `translateZ(${bd / 2}px)` }}>
            {renderCoverFace(bw, bh)}
          </div>
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: `${bw - bd / 2}px`,
              width: `${bd}px`,
              height: `${bh}px`,
              background: 'linear-gradient(90deg, #e2e8f0 0%, #cbd5e1 100%)',
              border: '1px solid rgba(15,23,42,0.12)',
              transform: 'rotateY(90deg)',
            }}
          />
        </div>
      );
    }

    // 3. Standing Folded Booklet (Bi-fold / Tri-fold)
    if (isFolded) {
      const panels = binding === 'fold2' ? 3 : 2;
      const pw = panels === 3 ? 48 : 66;
      const ph = Math.min(138, Math.max(95, drawH));
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            transformStyle: 'preserve-3d',
            transform: `rotateX(-8deg) rotateY(${angleDeg + 6}deg)`,
            transition: 'transform 0.35s ease',
          }}
        >
          {Array.from({ length: panels }).map((_, idx) => (
            <div
              key={idx}
              style={{
                width: `${pw}px`,
                height: `${ph}px`,
                transform: idx % 2 === 0 ? 'rotateY(18deg)' : 'rotateY(-22deg)',
                marginLeft: idx === 0 ? 0 : '-3px',
                boxShadow: '0 8px 18px rgba(15,23,42,0.10)',
              }}
            >
              {idx === 0 ? (
                renderCoverFace(pw, ph)
              ) : (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    background: idx === 1 ? 'linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)' : '#ffffff',
                    border: '1px solid rgba(15,23,42,0.10)',
                    padding: '10px 7px',
                    boxSizing: 'border-box',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                  }}
                >
                  <div style={{ width: '75%', height: '4px', borderRadius: '2px', background: '#cbd5e1' }} />
                  <div style={{ width: '90%', height: '3px', borderRadius: '2px', background: '#e2e8f0' }} />
                  <div style={{ width: '82%', height: '3px', borderRadius: '2px', background: '#e2e8f0' }} />
                  <div style={{ width: '68%', height: '3px', borderRadius: '2px', background: '#e2e8f0' }} />
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    // 4. Desk Tent Calendar ("Будиночок")
    if (isDeskCalendar) {
      return (
        <div
          style={{
            position: 'relative',
            width: '144px',
            height: '92px',
            transformStyle: 'preserve-3d',
            transform: `rotateX(-10deg) rotateY(${angleDeg}deg)`,
            transition: 'transform 0.35s ease',
          }}
        >
          {/* Back A-frame easel leg */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: '#cbd5e1',
              borderRadius: '4px',
              transform: 'translateZ(-18px) rotateX(-16deg)',
            }}
          />
          {/* Front standing calendar sheet */}
          <div style={{ position: 'absolute', inset: 0, transform: 'rotateX(12deg)' }}>
            {renderCoverFace(144, 92)}
            {/* Top spiral rings */}
            <div style={{ position: 'absolute', top: '-5px', left: '14px', right: '14px', display: 'flex', justifyContent: 'space-between' }}>
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} style={{ width: '6px', height: '10px', borderRadius: '3px', border: '1.8px solid #475569', background: '#f8fafc' }} />
              ))}
            </div>
          </div>
        </div>
      );
    }

    // 5. Wall / Quarter Calendar
    if (isWallCalendar) {
      return (
        <div
          style={{
            position: 'relative',
            transform: `rotateY(${angleDeg * 0.5}deg)`,
            transition: 'transform 0.35s ease',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '3px',
          }}
        >
          <div style={{ width: '10px', height: '10px', borderRadius: '999px', border: '2px solid #64748b', marginBottom: '-4px' }} />
          {renderCoverFace(104, 62)}
          <div
            style={{
              width: '104px',
              height: '66px',
              background: '#ffffff',
              border: '1px solid rgba(15,23,42,0.12)',
              borderRadius: '2px',
              padding: '6px',
              boxSizing: 'border-box',
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '2px',
            }}
          >
            {Array.from({ length: 28 }).map((_, i) => (
              <div
                key={i}
                style={{
                  borderRadius: '1px',
                  background: i === 15 ? '#2563eb' : i % 7 === 6 ? '#fecaca' : '#e2e8f0',
                }}
              />
            ))}
          </div>
        </div>
      );
    }

    // 6. Standing Book / Magazine / Catalog / Notebook (Multipage 3D)
    if (isMultipage) {
      return (
        <div
          style={{
            position: 'relative',
            width: `${drawW}px`,
            height: `${drawH}px`,
            transformStyle: 'preserve-3d',
            transform: `rotateX(-6deg) rotateY(${angleDeg}deg)`,
            transition: 'transform 0.35s ease',
          }}
        >
          {/* Back cover */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: '#e2e8f0',
              borderRadius: '2px 4px 4px 2px',
              transform: `translateZ(${-visualDepth / 2}px)`,
            }}
          />
          {/* Spine (left side) */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: `${-visualDepth / 2}px`,
              width: `${visualDepth}px`,
              height: `${drawH}px`,
              background: spineBg,
              transform: 'rotateY(-90deg)',
              borderRadius: '2px',
            }}
          />
          {/* Right paper page block */}
          <div
            style={{
              position: 'absolute',
              top: isHardcover ? '3px' : '1px',
              left: `${drawW - visualDepth / 2 - (isHardcover ? 2 : 0)}px`,
              width: `${Math.max(4, visualDepth - 2)}px`,
              height: `${drawH - (isHardcover ? 6 : 2)}px`,
              background:
                'repeating-linear-gradient(90deg, #ffffff 0px, #ffffff 1.5px, #cbd5e1 1.5px, #cbd5e1 2.5px)',
              borderTop: '1px solid #cbd5e1',
              borderBottom: '1px solid #cbd5e1',
              transform: 'rotateY(90deg)',
            }}
          />
          {/* Front cover */}
          <div style={{ position: 'absolute', inset: 0, transform: `translateZ(${visualDepth / 2}px)` }}>
            {renderCoverFace(drawW, drawH)}
            {/* Metal spring coils if spiral bound */}
            {isSpring && (
              <div
                style={{
                  position: 'absolute',
                  top: '8px',
                  bottom: '8px',
                  left: '-6px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  pointerEvents: 'none',
                }}
              >
                {Array.from({ length: 10 }).map((_, i) => (
                  <span
                    key={i}
                    style={{
                      width: '12px',
                      height: '5px',
                      borderRadius: '4px',
                      border: '1.6px solid #334155',
                      backgroundColor: '#f8fafc',
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    // 7. Flat Sheet / Flyer / Business Card / Certificate Stack
    return (
      <div
        style={{
          position: 'relative',
          width: `${drawW}px`,
          height: `${drawH}px`,
          transformStyle: 'preserve-3d',
          transform: `rotateX(-8deg) rotateY(${angleDeg * 0.7}deg)`,
          transition: 'transform 0.35s ease',
        }}
      >
        {/* Subtle stack layers behind */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: '#e2e8f0',
            borderRadius: '3px',
            transform: 'translate3d(6px, 5px, -8px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            borderRadius: '3px',
            transform: 'translate3d(3px, 2.5px, -4px)',
          }}
        />
        <div style={{ position: 'absolute', inset: 0 }}>
          {renderCoverFace(drawW, drawH)}
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        borderRadius: '12px',
        border: '1px solid var(--border-light)',
        background: 'radial-gradient(circle at 50% 35%, #ffffff 0%, #f1f5fb 100%)',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-medium)' }}>
          Візуальний вигляд виробу
        </span>
        <button
          type="button"
          onClick={() => setAngleDeg((a) => (a === -22 ? 18 : a === 18 ? 0 : -22))}
          title="Повернути ракурс"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '2px 7px',
            fontSize: '10.5px',
            borderRadius: '6px',
            border: '1px solid var(--border-light)',
            backgroundColor: '#ffffff',
            color: 'var(--text-medium)',
            cursor: 'pointer',
          }}
        >
          <RotateCw size={11} />
          <span>Ракурс</span>
        </button>
      </div>

      {/* 3D Perspective Stage */}
      <div
        style={{
          height: '184px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          perspective: '780px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {renderStandingObject()}
        {/* Realistic soft floor contact shadow */}
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            width: `${Math.min(180, drawW + 26)}px`,
            height: '14px',
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at center, rgba(15,23,42,0.18) 0%, rgba(15,23,42,0) 72%)',
            pointerEvents: 'none',
          }}
        />
      </div>

      {/* Clean bottom summary */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '10.5px',
          color: 'var(--text-medium)',
          borderTop: '1px solid rgba(15, 23, 42, 0.06)',
          paddingTop: '6px',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontFamily: 'var(--font-mono)' }}>
          {safeW}×{safeH} мм{isMultipage ? ` · ${pages} стор.` : ''}
          {isMultipage && spineMm > 0 ? ` · корінець ~${spineMm} мм` : ''}
        </span>
        <span style={{ color: 'var(--text-light)', truncate: true } as React.CSSProperties}>
          {paperName.split('(')[0].trim()}
        </span>
      </div>
    </div>
  );
};

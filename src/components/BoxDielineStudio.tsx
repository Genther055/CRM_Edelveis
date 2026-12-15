import React, { useState, useMemo, useRef } from 'react';
import html2pdf from 'html2pdf.js';
import {
  Box,
  Download,
  FileCode,
  FileText,
  RotateCcw,
  Upload,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

type BoxType = 'rte' | 'ste' | 'snap' | 'mailer' | 'sleeve';
type SizingMode = 'inner' | 'outer';
type ViewMode = 'split' | '2d' | '3d';
type FinishStyle = 'white' | 'kraft' | 'obsidian' | 'linen';

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface PanelLabel {
  x: number;
  y: number;
  title: string;
  dim: string;
}

interface DielineGeometry {
  cutLines: Segment[];
  creaseLines: Segment[];
  labels: PanelLabel[];
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  flatW: number;
  flatH: number;
  innerL: number;
  innerW: number;
  innerH: number;
  outerL: number;
  outerW: number;
  outerH: number;
}

const BOX_TYPES: Array<{ id: BoxType; code: string; name: string; desc: string }> = [
  { id: 'rte', code: 'ECMA A20.20', name: 'Зворотній клапан (RTE)', desc: 'Класична коробка під косметику, фарму, флакони' },
  { id: 'ste', code: 'ECMA A20.21', name: 'Прямий клапан (STE)', desc: 'Обидва клапани назад — чисте обличчя коробки' },
  { id: 'snap', code: 'ECMA A21.20', name: 'Самозбірне дно (Ластівчин хвіст)', desc: 'Посилене дно під банки, пляшки, важчі товари' },
  { id: 'mailer', code: 'FEFCO 0427', name: 'Самозбірна поштова / подарункова', desc: 'Подвійні стінки та вушка (E-флют / картон)' },
  { id: 'sleeve', code: 'ECMA Sleeve', name: 'Обічайка / Обгортка (Слівер)', desc: 'Точна обгортка під готовий товар, лоток чи набір' }
];

const BOARD_MATERIALS: Array<{ id: string; name: string; caliperMm: number; gsm: number }> = [
  { id: 'carton_250', name: 'Картон целюлозний 250 г/м²', caliperMm: 0.33, gsm: 250 },
  { id: 'carton_300', name: 'Картон пакувальний 300 г/м²', caliperMm: 0.41, gsm: 300 },
  { id: 'carton_350', name: 'Картон 350 г/м² (косметика/преміум)', caliperMm: 0.48, gsm: 350 },
  { id: 'eflute_15', name: 'Мікрогофрокартон E-флют', caliperMm: 1.5, gsm: 420 },
  { id: 'bflute_30', name: 'Гофрокартон B-флют', caliperMm: 3.0, gsm: 560 },
  { id: 'grey_20', name: 'Палітурний картон 7БЦ (жорсткий)', caliperMm: 2.0, gsm: 1200 }
];

const PRODUCT_PRESETS: Array<{ label: string; type: BoxType; L: number; W: number; H: number; mat: string }> = [
  { label: 'Флакон 100 мл', type: 'rte', L: 55, W: 55, H: 145, mat: 'carton_300' },
  { label: 'Крем / банка', type: 'snap', L: 75, W: 75, H: 85, mat: 'carton_350' },
  { label: 'Подарунковий набір', type: 'mailer', L: 200, W: 150, H: 65, mat: 'eflute_15' },
  { label: 'Обічайка на лоток', type: 'sleeve', L: 140, W: 95, H: 45, mat: 'carton_300' }
];

function buildDieline(
  boxType: BoxType,
  inputL: number,
  inputW: number,
  inputH: number,
  sizingMode: SizingMode,
  caliper: number,
  clearance: number,
  glueFlap: number,
  tuckDepth: number
): DielineGeometry {
  const safeL = Math.max(15, inputL);
  const safeW = Math.max(15, inputW);
  const safeH = Math.max(15, inputH);
  const c = Math.max(0.2, caliper);
  const cl = Math.max(0, clearance);

  // Exact inner vs outer dimensions with material thickness & product clearance
  const innerL = sizingMode === 'inner' ? safeL + cl : Math.max(10, safeL - 2 * c);
  const innerW = sizingMode === 'inner' ? safeW + cl : Math.max(10, safeW - 2 * c);
  const innerH = sizingMode === 'inner' ? safeH + cl : Math.max(10, safeH - 2 * c);

  const outerL = Number((innerL + 2 * c).toFixed(1));
  const outerW = Number((innerW + 2 * c).toFixed(1));
  const outerH = Number((innerH + 2 * c).toFixed(1));

  // Center-to-center crease distances (K-factor compensation)
  const L = Number((innerL + c).toFixed(2));
  const W = Number((innerW + c).toFixed(2));
  const H = Number((innerH + c).toFixed(2));
  const G = Math.max(8, glueFlap);
  const T = Math.max(10, Math.min(tuckDepth, W * 0.65));
  const dustH = Number(Math.min(W * 0.62, L * 0.45).toFixed(2));

  const cutLines: Segment[] = [];
  const creaseLines: Segment[] = [];
  const labels: PanelLabel[] = [];

  const addCut = (x1: number, y1: number, x2: number, y2: number) => cutLines.push({ x1, y1, x2, y2 });
  const addCrease = (x1: number, y1: number, x2: number, y2: number) => creaseLines.push({ x1, y1, x2, y2 });

  if (boxType === 'sleeve') {
    // Wrap-around sleeve: GlueFlap + Top(L) + Side(H) + Bottom(L) + Side(H) along X, Width W along Y
    const x0 = 0;
    const x1 = G;
    const x2 = x1 + L;
    const x3 = x2 + H;
    const x4 = x3 + L;
    const x5 = x4 + H;
    const y0 = 0;
    const y1 = W;
    const bevel = Math.min(4, W * 0.12);

    // Outer cut
    addCut(x0, y0 + bevel, x1, y0);
    addCut(x1, y0, x5, y0);
    addCut(x5, y0, x5, y1);
    addCut(x5, y1, x1, y1);
    addCut(x1, y1, x0, y1 - bevel);
    addCut(x0, y1 - bevel, x0, y0 + bevel);

    // Vertical creases
    [x1, x2, x3, x4].forEach(x => addCrease(x, y0, x, y1));

    labels.push(
      { x: G / 2, y: W / 2, title: 'Клей', dim: `${G.toFixed(0)} мм` },
      { x: x1 + L / 2, y: W / 2, title: 'Лицьова', dim: `${L.toFixed(1)}×${W.toFixed(1)}` },
      { x: x2 + H / 2, y: W / 2, title: 'Бок 1', dim: `${H.toFixed(1)} мм` },
      { x: x3 + L / 2, y: W / 2, title: 'Тильна', dim: `${L.toFixed(1)}×${W.toFixed(1)}` },
      { x: x4 + H / 2, y: W / 2, title: 'Бок 2', dim: `${H.toFixed(1)} мм` }
    );
  } else if (boxType === 'mailer') {
    // FEFCO 0427 Self-locking Mailer Box
    const wallSide = H * 2 + c;
    const xBase0 = wallSide;
    const xBase1 = xBase0 + L;
    const xRight = xBase1 + wallSide;

    const yLid0 = 0;
    const yLid1 = T; // Front tuck on lid
    const yLid2 = yLid1 + W; // Lid panel
    const yBack = yLid2 + H; // Back wall
    const yBase = yBack + W; // Base panel
    const yFront = yBase + H; // Front wall
    const yFrontFold = yFront + H * 0.75; // Roll-over front lock

    // Lid tuck & lid
    const bevel = 4;
    addCut(xBase0 + bevel, yLid0, xBase1 - bevel, yLid0);
    addCut(xBase0, yLid1, xBase0 + bevel, yLid0);
    addCut(xBase1 - bevel, yLid0, xBase1, yLid1);
    addCrease(xBase0, yLid1, xBase1, yLid1);

    // Lid sides + ear flaps
    const earW = Math.min(H * 0.85, 32);
    addCut(xBase0, yLid1, xBase0 - earW, yLid1 + 5);
    addCut(xBase0 - earW, yLid1 + 5, xBase0 - earW, yLid2 - 3);
    addCut(xBase0 - earW, yLid2 - 3, xBase0, yLid2);
    addCrease(xBase0, yLid1, xBase0, yLid2);

    addCut(xBase1, yLid1, xBase1 + earW, yLid1 + 5);
    addCut(xBase1 + earW, yLid1 + 5, xBase1 + earW, yLid2 - 3);
    addCut(xBase1 + earW, yLid2 - 3, xBase1, yLid2);
    addCrease(xBase1, yLid1, xBase1, yLid2);

    // Back wall
    addCrease(xBase0, yLid2, xBase1, yLid2);
    addCut(xBase0, yLid2, xBase0, yBack);
    addCut(xBase1, yLid2, xBase1, yBack);
    addCrease(xBase0, yBack, xBase1, yBack);

    // Base & double side walls
    addCrease(xBase0, yBack, xBase0, yBase);
    addCrease(xBase1, yBack, xBase1, yBase);
    addCrease(xBase0, yBase, xBase1, yBase);

    // Left double wall
    addCut(0, yBack + 2, xBase0, yBack);
    addCut(0, yBack + 2, 0, yBase - 2);
    addCut(0, yBase - 2, xBase0, yBase);
    addCrease(H, yBack + 1, H, yBase - 1);

    // Right double wall
    addCut(xBase1, yBack, xRight, yBack + 2);
    addCut(xRight, yBack + 2, xRight, yBase - 2);
    addCut(xRight, yBase - 2, xBase1, yBase);
    addCrease(xBase1 + H, yBack + 1, xBase1 + H, yBase - 1);

    // Front wall + roll-over
    addCut(xBase0, yBase, xBase0, yFrontFold);
    addCut(xBase1, yBase, xBase1, yFrontFold);
    addCut(xBase0, yFrontFold, xBase1, yFrontFold);
    addCrease(xBase0, yFront, xBase1, yFront);

    labels.push(
      { x: xBase0 + L / 2, y: yLid1 + W / 2, title: 'Кришка (Лицьова)', dim: `${L.toFixed(1)}×${W.toFixed(1)}` },
      { x: xBase0 + L / 2, y: yLid2 + H / 2, title: 'Задня стінка', dim: `${H.toFixed(1)} мм` },
      { x: xBase0 + L / 2, y: yBack + W / 2, title: 'Дно коробки', dim: `${L.toFixed(1)}×${W.toFixed(1)}` },
      { x: xBase0 + L / 2, y: yBase + H / 2, title: 'Передня стінка', dim: `${H.toFixed(1)} мм` },
      { x: H / 2, y: yBack + W / 2, title: 'Стінка Л', dim: `${H.toFixed(1)}×2` },
      { x: xBase1 + H * 1.5, y: yBack + W / 2, title: 'Стінка П', dim: `${H.toFixed(1)}×2` }
    );
  } else {
    // Folding Carton Family: RTE (A20.20), STE (A20.21), Snap-Lock (A21.20)
    const x0 = 0;
    const x1 = G;
    const x2 = x1 + L;      // Panel 1: Front
    const x3 = x2 + W;      // Panel 2: Side Right
    const x4 = x3 + L;      // Panel 3: Back
    const x5 = x4 + W;      // Panel 4: Side Left

    const yTopBody = W + T;
    const yBotBody = yTopBody + H;
    const glueBevel = Math.min(6, H * 0.12);

    // Glue flap on left of Panel 1
    addCut(x0, yTopBody + glueBevel, x1, yTopBody);
    addCut(x0, yTopBody + glueBevel, x0, yBotBody - glueBevel);
    addCut(x0, yBotBody - glueBevel, x1, yBotBody);

    // Body vertical creases (and right outer cut)
    addCrease(x1, yTopBody, x1, yBotBody);
    addCrease(x2, yTopBody, x2, yBotBody);
    addCrease(x3, yTopBody, x3, yBotBody);
    addCrease(x4, yTopBody, x4, yBotBody);
    addCut(x5, yTopBody, x5, yBotBody);

    // Helper: Draw Tuck Flap on a panel [px0..px1] extending upward (-1) or downward (+1)
    const drawTuckFlap = (px0: number, px1: number, yBase: number, dir: -1 | 1) => {
      const yLid = yBase + dir * W;
      const yTip = yLid + dir * T;
      const r = Math.min(4, T * 0.35);
      addCrease(px0, yBase, px1, yBase);
      addCut(px0, yBase, px0, yLid);
      addCut(px1, yBase, px1, yLid);
      addCrease(px0, yLid, px1, yLid);
      // Tapered tongue
      addCut(px0, yLid, px0 + r, yTip);
      addCut(px0 + r, yTip, px1 - r, yTip);
      addCut(px1 - r, yTip, px1, yLid);
    };

    // Helper: Draw Dust Flap on side panel [px0..px1]
    const drawDustFlap = (px0: number, px1: number, yBase: number, dir: -1 | 1, height: number) => {
      const yEnd = yBase + dir * height;
      const inset = Math.min(3.5, (px1 - px0) * 0.12);
      addCrease(px0, yBase, px1, yBase);
      addCut(px0, yBase, px0 + 1, yEnd);
      addCut(px0 + 1, yEnd, px1 - inset, yEnd);
      addCut(px1 - inset, yEnd, px1, yBase);
    };

    // TOP CLOSURE: Always Back Panel (STE) or Front Panel (RTE/Snap)
    const topOnBack = boxType === 'ste';
    if (topOnBack) {
      drawTuckFlap(x3, x4, yTopBody, -1);
      addCut(x1, yTopBody, x2, yTopBody); // Clean front top edge
    } else {
      drawTuckFlap(x1, x2, yTopBody, -1);
      addCut(x3, yTopBody, x4, yTopBody);
    }
    drawDustFlap(x2, x3, yTopBody, -1, dustH);
    drawDustFlap(x4, x5, yTopBody, -1, dustH);

    // BOTTOM CLOSURE
    if (boxType === 'snap') {
      // ECMA A21.20 Interlocking 1-2-3 Bottom
      const lockH = Number((W * 0.72).toFixed(2));
      const sideH = Number((W * 0.56).toFixed(2));
      // Front main lock flap
      addCrease(x1, yBotBody, x2, yBotBody);
      addCut(x1, yBotBody, x1 + 3, yBotBody + lockH);
      addCut(x1 + 3, yBotBody + lockH, x2 - 3, yBotBody + lockH);
      addCut(x2 - 3, yBotBody + lockH, x2, yBotBody);
      // Side locking flaps
      drawDustFlap(x2, x3, yBotBody, 1, sideH);
      drawDustFlap(x4, x5, yBotBody, 1, sideH);
      // Back tongue flap
      addCrease(x3, yBotBody, x4, yBotBody);
      addCut(x3, yBotBody, x3 + 2, yBotBody + sideH);
      addCut(x3 + 2, yBotBody + sideH, x4 - 2, yBotBody + sideH);
      addCut(x4 - 2, yBotBody + sideH, x4, yBotBody);
    } else {
      // RTE: Bottom tuck on Back (opposite of top). STE: Bottom tuck also on Back.
      drawTuckFlap(x3, x4, yBotBody, 1);
      addCut(x1, yBotBody, x2, yBotBody);
      drawDustFlap(x2, x3, yBotBody, 1, dustH);
      drawDustFlap(x4, x5, yBotBody, 1, dustH);
    }

    labels.push(
      { x: G / 2, y: yTopBody + H / 2, title: 'Клей', dim: `${G} мм` },
      { x: x1 + L / 2, y: yTopBody + H / 2, title: 'Лицьова', dim: `${L.toFixed(1)}×${H.toFixed(1)}` },
      { x: x2 + W / 2, y: yTopBody + H / 2, title: 'Бок П', dim: `${W.toFixed(1)} мм` },
      { x: x3 + L / 2, y: yTopBody + H / 2, title: 'Тильна', dim: `${L.toFixed(1)}×${H.toFixed(1)}` },
      { x: x4 + W / 2, y: yTopBody + H / 2, title: 'Бок Л', dim: `${W.toFixed(1)} мм` }
    );
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  [...cutLines, ...creaseLines].forEach(s => {
    minX = Math.min(minX, s.x1, s.x2);
    minY = Math.min(minY, s.y1, s.y2);
    maxX = Math.max(maxX, s.x1, s.x2);
    maxY = Math.max(maxY, s.y1, s.y2);
  });

  return {
    cutLines,
    creaseLines,
    labels,
    minX,
    minY,
    maxX,
    maxY,
    flatW: Number((maxX - minX).toFixed(1)),
    flatH: Number((maxY - minY).toFixed(1)),
    innerL: Number(innerL.toFixed(1)),
    innerW: Number(innerW.toFixed(1)),
    innerH: Number(innerH.toFixed(1)),
    outerL,
    outerW,
    outerH
  };
}

function calcSheetFit(flatW: number, flatH: number, bleed: number, sheetW: number, sheetH: number, margin: number) {
  const w = flatW + bleed * 2 + 4; // +4 mm knife gap between blanks
  const h = flatH + bleed * 2 + 4;
  const usableW = sheetW - margin * 2;
  const usableH = sheetH - margin * 2;
  const n0 = Math.floor(usableW / w) * Math.floor(usableH / h);
  const n90 = Math.floor(usableW / h) * Math.floor(usableH / w);
  const best = Math.max(n0, n90);
  const utilPct = best > 0 ? Math.min(99, Number((((best * flatW * flatH) / (sheetW * sheetH)) * 100).toFixed(1))) : 0;
  return { count: best, rotated: n90 > n0, utilPct };
}

export const BoxDielineStudio: React.FC = () => {
  const [boxType, setBoxType] = useState<BoxType>('rte');
  const [sizingMode, setSizingMode] = useState<SizingMode>('inner');
  const [dimL, setDimL] = useState<number>(80);
  const [dimW, setDimW] = useState<number>(60);
  const [dimH, setDimH] = useState<number>(140);
  const [materialId, setMaterialId] = useState<string>('carton_300');
  const [clearanceMm, setClearanceMm] = useState<number>(1.5);
  const [bleedMm, setBleedMm] = useState<number>(3.0);
  const [glueFlapMm, setGlueFlapMm] = useState<number>(15);
  const [tuckDepthMm, setTuckDepthMm] = useState<number>(18);

  // View controls (Split 2D + 3D by default so the box is immediately visible!)
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [zoom2d, setZoom2d] = useState<number>(1);
  const [showCut, setShowCut] = useState<boolean>(true);
  const [showCrease, setShowCrease] = useState<boolean>(true);
  const [showBleed, setShowBleed] = useState<boolean>(true);
  const [showDims, setShowDims] = useState<boolean>(true);

  // 3D Controls
  const [foldPct, setFoldPct] = useState<number>(100);
  const [rotX, setRotX] = useState<number>(-22);
  const [rotY, setRotY] = useState<number>(32);
  const [finishStyle, setFinishStyle] = useState<FinishStyle>('white');
  const [artworkUrl, setArtworkUrl] = useState<string | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const material = BOARD_MATERIALS.find(m => m.id === materialId) || BOARD_MATERIALS[1];
  const boxMeta = BOX_TYPES.find(b => b.id === boxType) || BOX_TYPES[0];

  const geom = useMemo(
    () => buildDieline(boxType, dimL, dimW, dimH, sizingMode, material.caliperMm, clearanceMm, glueFlapMm, tuckDepthMm),
    [boxType, dimL, dimW, dimH, sizingMode, material.caliperMm, clearanceMm, glueFlapMm, tuckDepthMm]
  );

  // Press Sheet Nesting for Alfa & Omega equipment
  const sheetFits = useMemo(() => {
    const sra3 = calcSheetFit(geom.flatW, geom.flatH, bleedMm, 320, 450, 8);
    const b2 = calcSheetFit(geom.flatW, geom.flatH, bleedMm, 700, 500, 12);
    const a1 = calcSheetFit(geom.flatW, geom.flatH, bleedMm, 1000, 700, 15);
    return { sra3, b2, a1 };
  }, [geom.flatW, geom.flatH, bleedMm]);

  // --- EXPORT 1:1 SVG (ADOBE ILLUSTRATOR / CORELDRAW READY) ---
  const buildSvgString = (forExport: boolean) => {
    const pad = forExport ? bleedMm + 12 : bleedMm + 16;
    const vx = geom.minX - pad;
    const vy = geom.minY - pad;
    const vw = geom.flatW + pad * 2;
    const vh = geom.flatH + pad * 2;
    const swCut = forExport ? 0.25 : 0.6;
    const swCrease = forExport ? 0.25 : 0.55;

    const cutSvg = geom.cutLines
      .map(s => `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="#e6007e" stroke-width="${swCut}" />`)
      .join('\n    ');
    const creaseSvg = geom.creaseLines
      .map(s => `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="#009fe3" stroke-width="${swCrease}" stroke-dasharray="3 2" />`)
      .join('\n    ');
    const labelsSvg = geom.labels
      .map(
        l =>
          `<text x="${l.x}" y="${l.y - 2}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="6.5" font-weight="600" fill="#27272a">${l.title}</text>` +
          `<text x="${l.x}" y="${l.y + 6}" text-anchor="middle" font-family="monospace" font-size="5.2" fill="#71717a">${l.dim}</text>`
      )
      .join('\n    ');

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${vw.toFixed(2)}mm" height="${vh.toFixed(2)}mm" viewBox="${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}">
  <title>${boxMeta.code} ${geom.innerL}x${geom.innerW}x${geom.innerH}mm (${material.name})</title>
  <g id="BLEED_OUTLINE">
    <rect x="${(geom.minX - bleedMm).toFixed(2)}" y="${(geom.minY - bleedMm).toFixed(2)}" width="${(geom.flatW + bleedMm * 2).toFixed(2)}" height="${(geom.flatH + bleedMm * 2).toFixed(2)}" fill="none" stroke="#94a3b8" stroke-width="0.35" stroke-dasharray="2 2" />
  </g>
  <g id="CREASE_LINES">
    ${creaseSvg}
  </g>
  <g id="CUT_CONTOUR">
    ${cutSvg}
  </g>
  <g id="DIMENSIONS">
    ${labelsSvg}
  </g>
</svg>`;
  };

  const handleExportSvg = () => {
    const svg = buildSvgString(true);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dieline_${boxType}_${geom.innerL}x${geom.innerW}x${geom.innerH}mm_1to1.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- EXPORT 1:1 DXF (AUTOCAD / ШТАНЦФОРМА / ПЛОТЕР) ---
  const handleExportDxf = () => {
    const lines: string[] = [
      '0', 'SECTION',
      '2', 'HEADER',
      '9', '$INSUNITS', '70', '4', // Millimeters
      '0', 'ENDSEC',
      '0', 'SECTION',
      '2', 'ENTITIES'
    ];

    const pushDxfLine = (layer: string, colorCode: number, s: Segment) => {
      // Invert Y for standard CAD bottom-left coordinate system
      const y1 = Number((geom.maxY - s.y1).toFixed(3));
      const y2 = Number((geom.maxY - s.y2).toFixed(3));
      lines.push(
        '0', 'LINE',
        '8', layer,
        '62', String(colorCode),
        '10', (s.x1 - geom.minX).toFixed(3),
        '20', y1.toFixed(3),
        '30', '0.0',
        '11', (s.x2 - geom.minX).toFixed(3),
        '21', y2.toFixed(3),
        '31', '0.0'
      );
    };

    geom.cutLines.forEach(s => pushDxfLine('CUT', 6, s));     // 6 = Magenta
    geom.creaseLines.forEach(s => pushDxfLine('CREASE', 4, s)); // 4 = Cyan

    lines.push('0', 'ENDSEC', '0', 'EOF');
    const blob = new Blob([lines.join('\r\n')], { type: 'application/dxf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shtanc_${boxType}_${geom.innerL}x${geom.innerW}x${geom.innerH}mm.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- EXPORT TECHNICAL SPEC PDF (FOR CLIENT APPROVAL) ---
  const handleExportPdf = () => {
    const svgInline = buildSvgString(false);
    const div = document.createElement('div');
    div.style.padding = '24px';
    div.style.fontFamily = 'Inter, Arial, sans-serif';
    div.style.color = '#111113';
    div.innerHTML = `
      <div style="border-bottom: 2px solid #111113; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between;">
        <div>
          <div style="font-size: 15px; font-weight: 800;">ТЕХНІЧНА СПЕЦИФІКАЦІЯ УПАКОВКИ (1:1 CAD)</div>
          <div style="font-size: 11px; color: #52525b; margin-top: 2px;">ТОВ «Альфа і Омега» / «Едельвейс і К» • ${boxMeta.code} — ${boxMeta.name}</div>
        </div>
        <div style="font-size: 11px; text-align: right; color: #52525b;">${new Date().toLocaleDateString('uk-UA')}</div>
      </div>
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; font-size: 11px;">
        <div style="padding: 8px; background: #f7f7f9; border: 1px solid #e4e4e7;">
          <div style="color: #6b6b76;">Внутрішні розміри (під товар)</div>
          <div style="font-weight: 700; font-size: 13px; margin-top: 2px;">${geom.innerL} × ${geom.innerW} × ${geom.innerH} мм</div>
        </div>
        <div style="padding: 8px; background: #f7f7f9; border: 1px solid #e4e4e7;">
          <div style="color: #6b6b76;">Габарит розгортки (без бліду)</div>
          <div style="font-weight: 700; font-size: 13px; margin-top: 2px;">${geom.flatW} × ${geom.flatH} мм</div>
        </div>
        <div style="padding: 8px; background: #f7f7f9; border: 1px solid #e4e4e7;">
          <div style="color: #6b6b76;">Матеріал / Товщина</div>
          <div style="font-weight: 700; font-size: 12px; margin-top: 2px;">${material.name} (${material.caliperMm} мм)</div>
        </div>
      </div>
      <div style="border: 1px solid #e4e4e7; padding: 12px; text-align: center; background: #ffffff; margin-bottom: 14px;">
        <div style="max-height: 360px; overflow: hidden;">${svgInline.replace(/width="[^"]+"/, 'width="100%"').replace(/height="[^"]+"/, 'height="320px"')}</div>
      </div>
      <div style="font-size: 11px; color: #52525b; display: flex; justify-content: space-between;">
        <span>Маджента — лінія висічки (CUT) • Блакитний пунктир — біговка (CREASE) • Виліт: ${bleedMm} мм</span>
        <span>SRA3: ${sheetFits.sra3.count} шт • B2 (700×500): ${sheetFits.b2.count} шт • A1: ${sheetFits.a1.count} шт</span>
      </div>
    `;
    html2pdf()
      .from(div)
      .set({
        margin: 8,
        filename: `Техкарта_Коробка_${boxType}_${geom.innerL}x${geom.innerW}x${geom.innerH}mm.pdf`,
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
      })
      .save();
  };

  const handleArtworkUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setArtworkUrl(url);
  };

  // 3D Box Face Styling
  const finishColors: Record<FinishStyle, { bg: string; side: string; border: string; text: string }> = {
    white: { bg: '#ffffff', side: '#f4f4f6', border: '#d4d4d8', text: '#18181b' },
    kraft: { bg: '#c9a679', side: '#b89365', border: '#9c784c', text: '#3b2814' },
    obsidian: { bg: '#1c1c20', side: '#141418', border: '#383842', text: '#f4f4f6' },
    linen: { bg: '#f3efe6', side: '#e7e0d2', border: '#cfc5b2', text: '#292524' }
  };
  const fc = finishColors[finishStyle];

  // Scale 3D box nicely into 260px viewport
  const max3d = Math.max(geom.outerL, geom.outerW, geom.outerH, 1);
  const pxScale = 190 / max3d;
  const bL = Math.max(36, geom.outerL * pxScale);
  const bW = Math.max(28, geom.outerW * pxScale);
  const bH = Math.max(36, geom.outerH * pxScale);
  const foldAngle = (foldPct / 100) * 90;

  // 2D SVG viewBox
  const pad2d = bleedMm + 18;
  const viewBox = `${(geom.minX - pad2d).toFixed(1)} ${(geom.minY - pad2d).toFixed(1)} ${(geom.flatW + pad2d * 2).toFixed(1)} ${(geom.flatH + pad2d * 2).toFixed(1)}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
      {/* Top Action & Presets Bar */}
      <div className="ios-card" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Box size={18} style={{ color: 'var(--text-dark)' }} />
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: 'var(--text-dark)' }}>
              Конструктор коробок та розгорток (ECMA / FEFCO CAD + 3D)
            </h2>
          </div>
          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-medium)' }}>
            Точний розрахунок розгортки від розміру товару з урахуванням товщини картону, зазору посадки, вильотів та розкладки на B2 / SRA3.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={handleExportSvg} className="ios-btn ios-btn-primary ios-btn-small">
            <Download size={13} />
            <span>SVG 1:1 (Illustrator)</span>
          </button>
          <button type="button" onClick={handleExportDxf} className="ios-btn ios-btn-secondary ios-btn-small">
            <FileCode size={13} />
            <span>DXF (Штанцформа)</span>
          </button>
          <button type="button" onClick={handleExportPdf} className="ios-btn ios-btn-secondary ios-btn-small">
            <FileText size={13} />
            <span>Техкарта PDF</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column CAD Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: '340px minmax(0, 1fr)', gap: '16px', alignItems: 'start' }}>
        {/* LEFT SIDEBAR: PARAMETRIC CONTROLS */}
        <div className="ios-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Quick Presets */}
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-medium)', marginBottom: '6px' }}>Швидкі пресети під товар</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
              {PRODUCT_PRESETS.map(pr => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => {
                    setBoxType(pr.type);
                    setDimL(pr.L);
                    setDimW(pr.W);
                    setDimH(pr.H);
                    setMaterialId(pr.mat);
                  }}
                  className="ios-btn ios-btn-secondary ios-btn-small"
                  style={{ fontSize: '11px', justifyContent: 'center' }}
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          {/* Box Construction Type */}
          <div>
            <label className="ios-label">1. Конструкція (ECMA / FEFCO)</label>
            <select value={boxType} onChange={e => setBoxType(e.target.value as BoxType)} style={{ width: '100%', fontSize: '12.5px' }}>
              {BOX_TYPES.map(t => (
                <option key={t.id} value={t.id}>{t.code} — {t.name}</option>
              ))}
            </select>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>{boxMeta.desc}</div>
          </div>

          {/* Sizing Mode: Inner (Product) vs Outer */}
          <div>
            <label className="ios-label">2. Режим вимірювання</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', padding: '3px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', borderRadius: '6px' }}>
              <button
                type="button"
                onClick={() => setSizingMode('inner')}
                style={{
                  height: '28px',
                  fontSize: '11.5px',
                  fontWeight: sizingMode === 'inner' ? 600 : 500,
                  borderRadius: '4px',
                  border: sizingMode === 'inner' ? '1px solid var(--border-strong)' : '1px solid transparent',
                  backgroundColor: sizingMode === 'inner' ? 'var(--bg-card)' : 'transparent',
                  color: sizingMode === 'inner' ? 'var(--text-dark)' : 'var(--text-medium)',
                  cursor: 'pointer'
                }}
              >
                Під товар (внутр.)
              </button>
              <button
                type="button"
                onClick={() => setSizingMode('outer')}
                style={{
                  height: '28px',
                  fontSize: '11.5px',
                  fontWeight: sizingMode === 'outer' ? 600 : 500,
                  borderRadius: '4px',
                  border: sizingMode === 'outer' ? '1px solid var(--border-strong)' : '1px solid transparent',
                  backgroundColor: sizingMode === 'outer' ? 'var(--bg-card)' : 'transparent',
                  color: sizingMode === 'outer' ? 'var(--text-dark)' : 'var(--text-medium)',
                  cursor: 'pointer'
                }}
              >
                Зовнішні габарити
              </button>
            </div>
          </div>

          {/* Dimensions L x W x H */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            <div>
              <label className="ios-label">Довжина L (мм)</label>
              <input type="number" min={15} max={600} value={dimL} onChange={e => setDimL(Number(e.target.value) || 20)} style={{ width: '100%', fontFamily: 'var(--font-mono)' }} />
            </div>
            <div>
              <label className="ios-label">Ширина W (мм)</label>
              <input type="number" min={15} max={600} value={dimW} onChange={e => setDimW(Number(e.target.value) || 20)} style={{ width: '100%', fontFamily: 'var(--font-mono)' }} />
            </div>
            <div>
              <label className="ios-label">Висота H (мм)</label>
              <input type="number" min={15} max={600} value={dimH} onChange={e => setDimH(Number(e.target.value) || 20)} style={{ width: '100%', fontFamily: 'var(--font-mono)' }} />
            </div>
          </div>

          {/* Material & Caliper */}
          <div>
            <label className="ios-label">3. Матеріал і товщина картону (Caliper)</label>
            <select value={materialId} onChange={e => setMaterialId(e.target.value)} style={{ width: '100%', fontSize: '12px' }}>
              {BOARD_MATERIALS.map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.caliperMm} мм)</option>
              ))}
            </select>
          </div>

          {/* Engineering Tolerances */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label className="ios-label">Зазор під товар (мм)</label>
              <input type="number" step={0.5} min={0} max={10} value={clearanceMm} onChange={e => setClearanceMm(Number(e.target.value) || 0)} style={{ width: '100%', fontFamily: 'var(--font-mono)' }} />
            </div>
            <div>
              <label className="ios-label">Виліт під обріз (мм)</label>
              <input type="number" step={0.5} min={0} max={10} value={bleedMm} onChange={e => setBleedMm(Number(e.target.value) || 0)} style={{ width: '100%', fontFamily: 'var(--font-mono)' }} />
            </div>
            <div>
              <label className="ios-label">Клапан склейки (мм)</label>
              <input type="number" min={8} max={30} value={glueFlapMm} onChange={e => setGlueFlapMm(Number(e.target.value) || 12)} style={{ width: '100%', fontFamily: 'var(--font-mono)' }} />
            </div>
            <div>
              <label className="ios-label">Язичок замка (мм)</label>
              <input type="number" min={10} max={40} value={tuckDepthMm} onChange={e => setTuckDepthMm(Number(e.target.value) || 15)} style={{ width: '100%', fontFamily: 'var(--font-mono)' }} />
            </div>
          </div>

          {/* Press-Sheet Nesting Summary */}
          <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-dark)' }}>
              Розкладка на аркуші «Альфа і Омега»
            </div>
            {[
              { label: 'SRA3 (320×450) · C7090', fit: sheetFits.sra3 },
              { label: 'B2 (700×500) · Dominant / Performa', fit: sheetFits.b2 },
              { label: 'A1 (1000×700) · Planeta / висічка', fit: sheetFits.a1 }
            ].map(row => (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '11.5px',
                  padding: '6px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'var(--bg-card-subtle)',
                  border: '1px solid var(--border-light)'
                }}
              >
                <span style={{ color: 'var(--text-medium)' }}>{row.label}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: row.fit.count > 0 ? 'var(--text-dark)' : 'var(--danger)' }}>
                  {row.fit.count > 0 ? `${row.fit.count} шт (${row.fit.utilPct}%)` : 'Не вміщається'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT STAGE: INTERACTIVE 2D CAD / 3D FOLDING STUDIO */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 }}>
          {/* Stage Toolbar */}
          <div className="ios-card" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'inline-flex', gap: '4px', padding: '3px', backgroundColor: 'var(--bg-card-subtle)', border: '1px solid var(--border-light)', borderRadius: '6px' }}>
              <button
                type="button"
                onClick={() => setViewMode('split')}
                style={{
                  height: '28px',
                  padding: '0 11px',
                  fontSize: '12px',
                  fontWeight: viewMode === 'split' ? 600 : 500,
                  borderRadius: '4px',
                  border: viewMode === 'split' ? '1px solid var(--border-strong)' : '1px solid transparent',
                  backgroundColor: viewMode === 'split' ? 'var(--bg-card)' : 'transparent',
                  color: viewMode === 'split' ? 'var(--text-dark)' : 'var(--text-medium)',
                  cursor: 'pointer'
                }}
              >
                2D + 3D разом
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                style={{
                  height: '28px',
                  padding: '0 11px',
                  fontSize: '12px',
                  fontWeight: viewMode === '2d' ? 600 : 500,
                  borderRadius: '4px',
                  border: viewMode === '2d' ? '1px solid var(--border-strong)' : '1px solid transparent',
                  backgroundColor: viewMode === '2d' ? 'var(--bg-card)' : 'transparent',
                  color: viewMode === '2d' ? 'var(--text-dark)' : 'var(--text-medium)',
                  cursor: 'pointer'
                }}
              >
                2D Креслення
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                style={{
                  height: '28px',
                  padding: '0 11px',
                  fontSize: '12px',
                  fontWeight: viewMode === '3d' ? 600 : 500,
                  borderRadius: '4px',
                  border: viewMode === '3d' ? '1px solid var(--border-strong)' : '1px solid transparent',
                  backgroundColor: viewMode === '3d' ? 'var(--bg-card)' : 'transparent',
                  color: viewMode === '3d' ? 'var(--text-dark)' : 'var(--text-medium)',
                  cursor: 'pointer'
                }}
              >
                3D Коробка
              </button>
            </div>

            {viewMode === '2d' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '11.5px' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={showCut} onChange={e => setShowCut(e.target.checked)} />
                  <span style={{ color: '#e6007e', fontWeight: 600 }}>Висічка</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={showCrease} onChange={e => setShowCrease(e.target.checked)} />
                  <span style={{ color: '#0284c7', fontWeight: 600 }}>Біговка</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={showBleed} onChange={e => setShowBleed(e.target.checked)} />
                  <span>Виліт</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={showDims} onChange={e => setShowDims(e.target.checked)} />
                  <span>Підписи</span>
                </label>
                <div style={{ display: 'inline-flex', gap: '4px' }}>
                  <button type="button" onClick={() => setZoom2d(z => Math.max(0.6, Number((z - 0.15).toFixed(2))))} className="ios-btn ios-btn-secondary ios-btn-small" title="Зменшити"><ZoomOut size={13} /></button>
                  <button type="button" onClick={() => setZoom2d(1)} className="ios-btn ios-btn-secondary ios-btn-small" title="100%"><RotateCcw size={12} /></button>
                  <button type="button" onClick={() => setZoom2d(z => Math.min(2.2, Number((z + 0.15).toFixed(2))))} className="ios-btn ios-btn-secondary ios-btn-small" title="Збільшити"><ZoomIn size={13} /></button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '11.5px' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: 'var(--text-medium)' }}>Складання:</span>
                  <input type="range" min={0} max={100} value={foldPct} onChange={e => setFoldPct(Number(e.target.value))} style={{ width: '90px', minHeight: 'auto', height: 'auto', border: 'none', padding: 0 }} />
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, width: '34px' }}>{foldPct}%</span>
                </div>
                <select value={finishStyle} onChange={e => setFinishStyle(e.target.value as FinishStyle)} style={{ width: '130px', height: '28px', minHeight: '28px', fontSize: '11.5px' }}>
                  <option value="white">Білий крейд.</option>
                  <option value="kraft">Крафт (еко)</option>
                  <option value="obsidian">Графіт / Чорний</option>
                  <option value="linen">Льон (теплий)</option>
                </select>
                <label className="ios-btn ios-btn-secondary ios-btn-small" style={{ cursor: 'pointer' }}>
                  <Upload size={12} />
                  <span>{artworkUrl ? 'Змінити лого' : 'Лого на лицьову'}</span>
                  <input type="file" accept="image/*" onChange={handleArtworkUpload} style={{ display: 'none' }} />
                </label>
              </div>
            )}
          </div>

          {/* Telemetry Readout */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
            <div className="ios-card" style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>Внутрішній (під товар)</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', fontWeight: 600, marginTop: '2px' }}>
                {geom.innerL} × {geom.innerW} × {geom.innerH} мм
              </div>
            </div>
            <div className="ios-card" style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>Зовнішній габарит</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', fontWeight: 600, marginTop: '2px' }}>
                {geom.outerL} × {geom.outerW} × {geom.outerH} мм
              </div>
            </div>
            <div className="ios-card" style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>Розгортка (Flat)</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', fontWeight: 600, marginTop: '2px' }}>
                {geom.flatW} × {geom.flatH} мм
              </div>
            </div>
            <div className="ios-card" style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: '10.5px', color: 'var(--text-medium)' }}>Prepress перевірка</div>
              <div style={{ fontSize: '12px', fontWeight: 600, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px', color: sheetFits.b2.count > 0 || sheetFits.a1.count > 0 ? 'var(--text-dark)' : 'var(--danger)' }}>
                {sheetFits.b2.count > 0 || sheetFits.a1.count > 0 ? (
                  <><CheckCircle2 size={13} /> Проходить у цех</>
                ) : (
                  <><AlertTriangle size={13} /> Більше A1</>
                )}
              </div>
            </div>
          </div>

          {/* VIEWPORT CANVAS (SPLIT 2D+3D OR FULL 2D OR FULL 3D) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: viewMode === 'split' ? '1.15fr 0.85fr' : '1fr',
              gap: '12px'
            }}
          >
            {(viewMode === '2d' || viewMode === 'split') && (
              <div
                className="ios-card"
                style={{
                  height: '500px',
                  backgroundColor: '#f3f4f6',
                  backgroundImage: 'radial-gradient(#d4d4d8 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'auto',
                  padding: '14px'
                }}
              >
                <svg
                  viewBox={viewBox}
                  style={{
                    width: `${Math.round(94 * zoom2d)}%`,
                    maxHeight: `${Math.round(94 * zoom2d)}%`,
                    backgroundColor: '#ffffff',
                    borderRadius: '6px',
                    border: '1px solid #e4e4e7',
                    boxShadow: '0 4px 18px rgba(17, 17, 19, 0.06)'
                  }}
                >
                  {showBleed && (
                    <rect
                      x={geom.minX - bleedMm}
                      y={geom.minY - bleedMm}
                      width={geom.flatW + bleedMm * 2}
                      height={geom.flatH + bleedMm * 2}
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth={0.7}
                      strokeDasharray="3 2"
                    />
                  )}
                  {showCrease &&
                    geom.creaseLines.map((s, i) => (
                      <line key={`cr-${i}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#0284c7" strokeWidth={0.9} strokeDasharray="4 2.5" />
                    ))}
                  {showCut &&
                    geom.cutLines.map((s, i) => (
                      <line key={`ct-${i}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#e6007e" strokeWidth={1.15} />
                    ))}
                  {showDims &&
                    geom.labels.map((l, i) => (
                      <g key={`lb-${i}`}>
                        <text x={l.x} y={l.y - 2} textAnchor="middle" fontSize={7.5} fontWeight={600} fill="#18181b">
                          {l.title}
                        </text>
                        <text x={l.x} y={l.y + 7} textAnchor="middle" fontSize={5.8} fontFamily="monospace" fill="#6b6b76">
                          {l.dim}
                        </text>
                      </g>
                    ))}
                </svg>
              </div>
            )}

            {(viewMode === '3d' || viewMode === 'split') && (
              <div
                className="ios-card"
                style={{
                  height: '500px',
                  backgroundColor: '#f3f4f6',
                  backgroundImage: 'radial-gradient(#d4d4d8 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  position: 'relative',
                  userSelect: 'none',
                  cursor: 'grab',
                  perspective: '950px'
                }}
                onMouseDown={e => {
                  dragRef.current = { active: true, x: e.clientX, y: e.clientY };
                }}
                onMouseMove={e => {
                  if (!dragRef.current.active) return;
                  const dx = e.clientX - dragRef.current.x;
                  const dy = e.clientY - dragRef.current.y;
                  dragRef.current = { active: true, x: e.clientX, y: e.clientY };
                  setRotY(r => r + dx * 0.65);
                  setRotX(r => Math.max(-75, Math.min(75, r - dy * 0.55)));
                }}
                onMouseUp={() => { dragRef.current.active = false; }}
                onMouseLeave={() => { dragRef.current.active = false; }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: `${bL}px`,
                    height: `${bH}px`,
                    transformStyle: 'preserve-3d',
                    transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
                    transition: dragRef.current.active ? 'none' : 'transform 0.08s linear'
                  }}
                >
                  {/* FRONT PANEL */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: fc.bg,
                      border: `1.5px solid ${fc.border}`,
                      transform: `translateZ(${bW / 2}px)`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '10px',
                      boxSizing: 'border-box',
                      overflow: 'hidden',
                      boxShadow: 'inset 0 0 24px rgba(0,0,0,0.03)'
                    }}
                  >
                    {artworkUrl ? (
                      <img src={artworkUrl} alt="Макет" style={{ maxWidth: '84%', maxHeight: '78%', objectFit: 'contain' }} />
                    ) : (
                      <>
                        <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.06em', color: fc.text, opacity: 0.75 }}>{boxMeta.code}</span>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: fc.text, marginTop: '4px', fontFamily: 'var(--font-mono)' }}>
                          {geom.innerL}×{geom.innerW}×{geom.innerH}
                        </span>
                        <span style={{ fontSize: '9.5px', color: fc.text, opacity: 0.6, marginTop: '2px' }}>Лицьова панель</span>
                      </>
                    )}
                  </div>

                  {/* BACK PANEL */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: fc.bg,
                      border: `1.5px solid ${fc.border}`,
                      transform: `rotateY(180deg) translateZ(${bW / 2}px)`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '10px',
                      color: fc.text,
                      opacity: 0.92
                    }}
                  >
                    Тильна панель
                  </div>

                  {/* RIGHT SIDE PANEL */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: `${bL}px`,
                      width: `${bW}px`,
                      height: `${bH}px`,
                      backgroundColor: fc.side,
                      border: `1.5px solid ${fc.border}`,
                      transformOrigin: 'left center',
                      transform: `translateZ(${bW / 2}px) rotateY(${foldAngle}deg)`
                    }}
                  />

                  {/* LEFT SIDE PANEL */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: `-${bW}px`,
                      width: `${bW}px`,
                      height: `${bH}px`,
                      backgroundColor: fc.side,
                      border: `1.5px solid ${fc.border}`,
                      transformOrigin: 'right center',
                      transform: `translateZ(${bW / 2}px) rotateY(-${foldAngle}deg)`
                    }}
                  />

                  {/* TOP LID */}
                  {boxType !== 'sleeve' && (
                    <div
                      style={{
                        position: 'absolute',
                        top: `-${bW}px`,
                        left: 0,
                        width: `${bL}px`,
                        height: `${bW}px`,
                        backgroundColor: fc.side,
                        border: `1.5px solid ${fc.border}`,
                        transformOrigin: 'center bottom',
                        transform: `translateZ(${bW / 2}px) rotateX(${foldAngle}deg)`
                      }}
                    />
                  )}

                  {/* BOTTOM BASE */}
                  {boxType !== 'sleeve' && (
                    <div
                      style={{
                        position: 'absolute',
                        top: `${bH}px`,
                        left: 0,
                        width: `${bL}px`,
                        height: `${bW}px`,
                        backgroundColor: fc.side,
                        border: `1.5px solid ${fc.border}`,
                        transformOrigin: 'center top',
                        transform: `translateZ(${bW / 2}px) rotateX(-${foldAngle}deg)`
                      }}
                    />
                  )}
                </div>

                <div style={{ position: 'absolute', bottom: '10px', fontSize: '11px', color: '#52525b', backgroundColor: 'rgba(255,255,255,0.92)', padding: '3px 10px', borderRadius: '6px', border: '1px solid #e4e4e7' }}>
                  Крутити коробку 360° мишкою
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

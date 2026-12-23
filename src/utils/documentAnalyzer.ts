// Client-side print document analyzer for PDF, DOCX, and Images (PNG/JPG/WebP)
// Detects dimensions (mm), page count, color vs B&W, cover preview, and classifies print product type.

export interface AnalyzedDocumentResult {
  fileName: string;
  fileKind: 'pdf' | 'docx' | 'image' | 'other';
  fileSizeKb: number;
  widthMm: number;
  heightMm: number;
  pages: number;
  isColor: boolean;
  detectedColorMode: '4+4' | '4+0' | '1+1' | '1+0';
  detectedProductId: string;
  detectedProductLabel: string;
  alternativeProductIds: string[];
  recommendedBinding: 'none' | 'fold1' | 'fold2' | 'staple' | 'kbs' | 'thread_7bc' | 'spring' | 'diecut';
  recommendedPaperId: string;
  recommendedCoverPaperId: string;
  previewDataUrl: string | null;
  confidenceNote: string;
}

const PT_TO_MM = 25.4 / 72;

// Lazy-load pdf.js from jsDelivr CDN once when user uploads a PDF
let pdfJsLoadPromise: Promise<any> | null = null;
function loadPdfJs(): Promise<any> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if ((window as any).pdfjsLib) return Promise.resolve((window as any).pdfjsLib);
  if (pdfJsLoadPromise) return pdfJsLoadPromise;

  pdfJsLoadPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
    script.async = true;
    script.onload = () => {
      const lib = (window as any).pdfjsLib;
      if (lib && lib.GlobalWorkerOptions) {
        lib.GlobalWorkerOptions.workerSrc =
          'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      }
      resolve(lib || null);
    };
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
  return pdfJsLoadPromise;
}

function detectCanvasIsColor(canvas: HTMLCanvasElement): boolean {
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return true;
    const w = canvas.width;
    const h = canvas.height;
    const data = ctx.getImageData(0, 0, w, h).data;
    let colorPixels = 0;
    let totalSampled = 0;
    const step = Math.max(4, Math.floor((w * h) / 2500)) * 4;
    for (let i = 0; i < data.length; i += step) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 20) continue;
      totalSampled++;
      const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
      if (maxDiff > 18) colorPixels++;
    }
    if (totalSampled === 0) return true;
    return colorPixels / totalSampled > 0.015;
  } catch {
    return true;
  }
}

// Fast zero-dependency binary fallback for PDF if CDN is offline
function fallbackParsePdfBytes(buffer: ArrayBuffer): { pages: number; widthMm: number; heightMm: number } {
  const bytes = new Uint8Array(buffer);
  const text = new TextDecoder('latin1').decode(bytes);

  // Page count: prefer /Type /Pages ... /Count N
  let pages = 1;
  const countMatches = [...text.matchAll(/\/Count\s+(\d+)/g)].map((m) => parseInt(m[1], 10));
  if (countMatches.length > 0) {
    pages = Math.max(...countMatches);
  } else {
    const pageObjs = text.match(/\/Type\s*\/Page\b(?!s)/g);
    if (pageObjs && pageObjs.length > 0) pages = pageObjs.length;
  }

  // Dimensions: prefer TrimBox, fallback MediaBox
  let widthMm = 210;
  let heightMm = 297;
  const boxMatch =
    text.match(/\/TrimBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/) ||
    text.match(/\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/);
  if (boxMatch) {
    const x0 = parseFloat(boxMatch[1]);
    const y0 = parseFloat(boxMatch[2]);
    const x1 = parseFloat(boxMatch[3]);
    const y1 = parseFloat(boxMatch[4]);
    const w = Math.abs(x1 - x0) * PT_TO_MM;
    const h = Math.abs(y1 - y0) * PT_TO_MM;
    if (w >= 20 && h >= 20 && w <= 5000 && h <= 5000) {
      widthMm = Math.round(w);
      heightMm = Math.round(h);
    }
  }
  return { pages: Math.max(1, pages), widthMm, heightMm };
}

// Lightweight native DOCX (ZIP) reader using browser DecompressionStream
async function parseDocxBytes(buffer: ArrayBuffer): Promise<{ pages: number; widthMm: number; heightMm: number }> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let pages = 4;
  let widthMm = 210;
  let heightMm = 297;

  // Locate ZIP entries by local file header signature 0x04034b50
  const entries: Record<string, string> = {};
  let offset = 0;
  while (offset + 30 < bytes.length) {
    if (view.getUint32(offset, true) !== 0x04034b50) {
      offset++;
      continue;
    }
    const compression = view.getUint16(offset + 8, true);
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    const fileName = new TextDecoder('utf-8').decode(bytes.slice(nameStart, nameStart + nameLen));

    if (
      (fileName === 'docProps/app.xml' || fileName === 'word/document.xml') &&
      compSize > 0 &&
      dataStart + compSize <= bytes.length
    ) {
      const rawSlice = bytes.slice(dataStart, dataStart + compSize);
      try {
        if (compression === 0) {
          entries[fileName] = new TextDecoder('utf-8').decode(rawSlice);
        } else if (compression === 8 && typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          writer.write(rawSlice);
          writer.close();
          const decompressed = await new Response(ds.readable).arrayBuffer();
          entries[fileName] = new TextDecoder('utf-8').decode(decompressed);
        }
      } catch {
        // ignore malformed zip entry
      }
    }
    offset = dataStart + Math.max(1, compSize);
  }

  if (entries['docProps/app.xml']) {
    const m = entries['docProps/app.xml'].match(/<Pages>(\d+)<\/Pages>/i);
    if (m) pages = Math.max(1, parseInt(m[1], 10));
  }
  if (entries['word/document.xml']) {
    const pgSz = entries['word/document.xml'].match(/<w:pgSz[^>]*w:w="(\d+)"[^>]*w:h="(\d+)"/i);
    if (pgSz) {
      const w = Math.round((parseInt(pgSz[1], 10) * 25.4) / 1440);
      const h = Math.round((parseInt(pgSz[2], 10) * 25.4) / 1440);
      if (w >= 40 && h >= 40 && w <= 1200 && h <= 1200) {
        widthMm = w;
        heightMm = h;
      }
    }
  }

  return { pages, widthMm, heightMm };
}

function snapStandardMm(w: number, h: number): { widthMm: number; heightMm: number } {
  const standards: [number, number][] = [
    [210, 297], // A4
    [148, 210], // A5
    [105, 148], // A6
    [99, 210],  // Euro
    [90, 50],   // Business card UA
    [85, 55],   // Business card EU
    [297, 420], // A3
    [420, 594], // A2
    [594, 841], // A1
  ];
  // Tolerance up to 7 mm to absorb 2–3 mm bleed per side (e.g. A5 154×216 → 148×210 mm)
  for (const [sw, sh] of standards) {
    if (Math.abs(w - sw) <= 7 && Math.abs(h - sh) <= 7) return { widthMm: sw, heightMm: sh };
    if (Math.abs(w - sh) <= 7 && Math.abs(h - sw) <= 7) return { widthMm: sh, heightMm: sw };
  }
  return { widthMm: Math.max(20, Math.round(w)), heightMm: Math.max(20, Math.round(h)) };
}

function classifyDocument(
  fileName: string,
  widthMm: number,
  heightMm: number,
  pages: number,
  isColor: boolean
): {
  productId: string;
  label: string;
  alternatives: string[];
  binding: AnalyzedDocumentResult['recommendedBinding'];
  paperId: string;
  coverPaperId: string;
  colorMode: AnalyzedDocumentResult['detectedColorMode'];
  note: string;
} {
  const lower = fileName.toLowerCase();
  const minSide = Math.min(widthMm, heightMm);
  const maxSide = Math.max(widthMm, heightMm);
  const duplex = pages >= 2;
  const colorMode: AnalyzedDocumentResult['detectedColorMode'] = isColor
    ? duplex
      ? '4+4'
      : '4+0'
    : duplex
      ? '1+1'
      : '1+0';

  // 1. Keyword hints from filename (Telegram / designer file names)
  if (/візит|визит|card|bizcard/.test(lower)) {
    return {
      productId: 'bizcards',
      label: 'Візитівки',
      alternatives: ['tags', 'flyers', 'stickers'],
      binding: 'none',
      paperId: 'coat_350',
      coverPaperId: 'none',
      colorMode,
      note: 'Визначено за назвою та форматом візитівки',
    };
  }
  if (/короб|box|упаков|dieline|крій/.test(lower)) {
    return {
      productId: 'boxes',
      label: 'Картонні коробки та упаковка',
      alternatives: ['bags', 'folders', 'tags'],
      binding: 'diecut',
      paperId: 'card_300',
      coverPaperId: 'none',
      colorMode: isColor ? '4+0' : '1+0',
      note: 'Визначено як упаковка / коробка',
    };
  }
  if (/календар|calendar/.test(lower)) {
    return {
      productId: maxSide >= 290 ? 'cal_quarter' : 'cal_tent',
      label: maxSide >= 290 ? 'Квартальний календар' : 'Настільний календар',
      alternatives: ['cal_wall', 'cal_pocket', 'cal_grids'],
      binding: 'spring',
      paperId: 'coat_300',
      coverPaperId: 'none',
      colorMode,
      note: 'Визначено як календарна продукція',
    };
  }
  if (/меню|menu|кафе|ресторан/.test(lower)) {
    return {
      productId: 'menu',
      label: 'Меню для ресторанів',
      alternatives: ['catalogs', 'booklets', 'flyers'],
      binding: pages >= 8 ? 'spring' : 'fold1',
      paperId: 'coat_250',
      coverPaperId: 'coat_350',
      colorMode,
      note: 'Визначено як меню HoReCa',
    };
  }
  if (/буклет|ліфлет|leaflet|trifold/.test(lower)) {
    return {
      productId: 'booklets',
      label: 'Буклети та ліфлети',
      alternatives: ['flyers', 'magazines', 'catalogs'],
      binding: 'fold2',
      paperId: 'coat_150',
      coverPaperId: 'none',
      colorMode,
      note: 'Визначено як буклет із фальцюванням',
    };
  }
  if (/книг|book|підруч|посібн|монограф|збірник/.test(lower) || pages >= 68) {
    return {
      productId: 'books',
      label: 'Книга',
      alternatives: ['catalogs', 'magazines', 'workbooks'],
      binding: pages >= 100 ? 'thread_7bc' : 'kbs',
      paperId: isColor ? 'coat_130' : 'off_80',
      coverPaperId: 'coat_250',
      colorMode,
      note: `Багатосторінкове видання (${pages} стор.) — визначено як книга`,
    };
  }
  if (/каталог|catalog|брошур|brochure|презент/.test(lower)) {
    return {
      productId: 'catalogs',
      label: 'Брошура / Каталог',
      alternatives: ['magazines', 'books', 'workbooks'],
      binding: pages > 48 ? 'kbs' : 'staple',
      paperId: 'coat_130',
      coverPaperId: 'coat_250',
      colorMode,
      note: `Багатосторінковий каталог (${pages} стор.)`,
    };
  }
  if (/журнал|magazine|вісник|облік|реєстр/.test(lower)) {
    const isLedger = /облік|реєстр|шкільн/.test(lower);
    return {
      productId: isLedger ? 'ledgers' : 'magazines',
      label: isLedger ? 'Журнал обліку' : 'Журнал',
      alternatives: ['catalogs', 'books', 'school_journals'],
      binding: isLedger ? 'thread_7bc' : pages > 64 ? 'kbs' : 'staple',
      paperId: isColor ? 'coat_130' : 'off_80',
      coverPaperId: 'coat_250',
      colorMode,
      note: `Визначено як журнал (${pages} стор.)`,
    };
  }
  if (/блокнот|щоденник|воркбук|workbook|planner|трекер/.test(lower)) {
    return {
      productId: 'notebooks',
      label: 'Блокнот / Воркбук',
      alternatives: ['workbooks', 'books', 'magazines'],
      binding: 'spring',
      paperId: 'off_80',
      coverPaperId: 'coat_300',
      colorMode,
      note: 'Визначено як блокнот / воркбук на пружині',
    };
  }
  if (/банер|banner|сітілайт/.test(lower) || maxSide >= 900) {
    return {
      productId: 'banners',
      label: 'Банер / Широкоформат',
      alternatives: ['posters'],
      binding: 'none',
      paperId: 'banner_440',
      coverPaperId: 'none',
      colorMode: '4+0',
      note: `Великий формат (${widthMm}×${heightMm} мм) — широкоформат`,
    };
  }
  if (/плакат|постер|афіш|poster/.test(lower) || maxSide >= 400) {
    return {
      productId: 'posters',
      label: 'Плакат / Постер',
      alternatives: ['banners', 'flyers'],
      binding: 'none',
      paperId: 'citylight_150',
      coverPaperId: 'none',
      colorMode: '4+0',
      note: `Формат ${widthMm}×${heightMm} мм — визначено як плакат / афіша`,
    };
  }
  if (/бланк|договір|анкет|заяв|акт|прайс/.test(lower)) {
    return {
      productId: 'blanks',
      label: 'Фірмові бланки',
      alternatives: ['flyers', 'ncr_blanks', 'certificates'],
      binding: 'none',
      paperId: 'off_80',
      coverPaperId: 'none',
      colorMode,
      note: 'Визначено як діловий бланк',
    };
  }
  if (/сертифік|диплом|грамот|подяк/.test(lower)) {
    return {
      productId: 'certificates',
      label: 'Сертифікати та дипломи',
      alternatives: ['flyers', 'invitations', 'blanks'],
      binding: 'none',
      paperId: 'coat_300',
      coverPaperId: 'none',
      colorMode: '4+0',
      note: 'Визначено як сертифікат / диплом',
    };
  }
  if (/етикет|наліп|стікер|label|sticker/.test(lower)) {
    return {
      productId: 'sheet_label',
      label: 'Етикетка / Стікер',
      alternatives: ['stickers', 'roll_label', 'tags'],
      binding: 'diecut',
      paperId: 'raflatac_80',
      coverPaperId: 'none',
      colorMode: '4+0',
      note: 'Визначено як етикетка / наліпка',
    };
  }

  // 2. Geometry & Page-count based classification
  if (pages >= 8) {
    const isCatalog = isColor && pages >= 16 && pages <= 64;
    return {
      productId: isCatalog ? 'catalogs' : 'magazines',
      label: isCatalog ? 'Каталог / Брошура' : 'Журнал',
      alternatives: ['magazines', 'catalogs', 'books', 'notebooks'].filter(
        (id) => id !== (isCatalog ? 'catalogs' : 'magazines')
      ),
      binding: pages > 56 ? 'kbs' : 'staple',
      paperId: isColor ? 'coat_130' : 'off_80',
      coverPaperId: 'coat_250',
      colorMode,
      note: `Багатосторінковий макет (${pages} стор., ${widthMm}×${heightMm} мм)`,
    };
  }

  if (pages >= 4 && pages <= 6) {
    return {
      productId: 'booklets',
      label: 'Буклет / Ліфлет',
      alternatives: ['magazines', 'menu', 'flyers'],
      binding: pages === 4 ? 'fold1' : 'fold2',
      paperId: 'coat_150',
      coverPaperId: 'none',
      colorMode,
      note: `${pages} стор. — оптимально як буклет із фальцюванням`,
    };
  }

  // 1-2 pages
  if (minSide <= 62 && maxSide <= 98) {
    return {
      productId: 'bizcards',
      label: 'Візитівки',
      alternatives: ['tags', 'stickers', 'flyers'],
      binding: 'none',
      paperId: 'coat_350',
      coverPaperId: 'none',
      colorMode,
      note: `Малий формат (${widthMm}×${heightMm} мм) — визначено як візитівка`,
    };
  }

  if (!isColor && pages === 1 && Math.abs(minSide - 210) <= 6 && Math.abs(maxSide - 297) <= 6) {
    return {
      productId: 'blanks',
      label: 'Фірмові бланки',
      alternatives: ['flyers', 'certificates', 'ncr_blanks'],
      binding: 'none',
      paperId: 'off_80',
      coverPaperId: 'none',
      colorMode: '1+0',
      note: 'Ч/Б лист A4 (1 стор.) — визначено як бланк',
    };
  }

  return {
    productId: 'flyers',
    label: 'Листівки та флаєри',
    alternatives: ['booklets', 'blanks', 'certificates', 'invitations'],
    binding: 'none',
    paperId: 'coat_130',
    coverPaperId: 'none',
    colorMode,
    note: `Листовий макет (${widthMm}×${heightMm} мм, ${pages} стор.)`,
  };
}

export async function analyzeClientDocument(file: File): Promise<AnalyzedDocumentResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const fileSizeKb = Math.max(1, Math.round(file.size / 1024));

  let fileKind: AnalyzedDocumentResult['fileKind'] = 'other';
  let pages = 1;
  let widthMm = 210;
  let heightMm = 297;
  let isColor = true;
  let previewDataUrl: string | null = null;

  if (ext === 'pdf' || file.type === 'application/pdf') {
    fileKind = 'pdf';
    const buffer = await file.arrayBuffer();
    const pdfjsLib = await loadPdfJs();

    if (pdfjsLib) {
      try {
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) });
        const pdf = await loadingTask.promise;
        pages = Math.max(1, pdf.numPages || 1);
        const page1 = await pdf.getPage(1);
        const vp1 = page1.getViewport({ scale: 1 });
        const snapped = snapStandardMm(vp1.width * PT_TO_MM, vp1.height * PT_TO_MM);
        widthMm = snapped.widthMm;
        heightMm = snapped.heightMm;

        // Render crisp cover preview (max 420px on longest side)
        const maxDim = Math.max(vp1.width, vp1.height, 1);
        const renderScale = Math.min(1.5, 420 / maxDim);
        const vpRender = page1.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vpRender.width));
        canvas.height = Math.max(1, Math.round(vpRender.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page1.render({ canvasContext: ctx, viewport: vpRender }).promise;
          isColor = detectCanvasIsColor(canvas);
          previewDataUrl = canvas.toDataURL('image/jpeg', 0.86);
        }
      } catch {
        const fb = fallbackParsePdfBytes(buffer);
        pages = fb.pages;
        const snapped = snapStandardMm(fb.widthMm, fb.heightMm);
        widthMm = snapped.widthMm;
        heightMm = snapped.heightMm;
      }
    } else {
      const fb = fallbackParsePdfBytes(buffer);
      pages = fb.pages;
      const snapped = snapStandardMm(fb.widthMm, fb.heightMm);
      widthMm = snapped.widthMm;
      heightMm = snapped.heightMm;
    }
  } else if (ext === 'docx' || file.type.includes('wordprocessingml')) {
    fileKind = 'docx';
    const buffer = await file.arrayBuffer();
    const parsed = await parseDocxBytes(buffer);
    pages = parsed.pages;
    const snapped = snapStandardMm(parsed.widthMm, parsed.heightMm);
    widthMm = snapped.widthMm;
    heightMm = snapped.heightMm;
    isColor = true;
  } else if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    fileKind = 'image';
    pages = 1;
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objUrl;
      });
      // Assume 300 DPI for print images, clamp to realistic range
      const rawW = (img.naturalWidth / 300) * 25.4;
      const rawH = (img.naturalHeight / 300) * 25.4;
      const snapped = snapStandardMm(rawW, rawH);
      widthMm = snapped.widthMm;
      heightMm = snapped.heightMm;

      const maxDim = Math.max(img.naturalWidth, img.naturalHeight, 1);
      const scale = Math.min(1, 440 / maxDim);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        isColor = detectCanvasIsColor(canvas);
        previewDataUrl = canvas.toDataURL('image/jpeg', 0.86);
      }
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  const classified = classifyDocument(file.name, widthMm, heightMm, pages, isColor);

  return {
    fileName: file.name,
    fileKind,
    fileSizeKb,
    widthMm,
    heightMm,
    pages,
    isColor,
    detectedColorMode: classified.colorMode,
    detectedProductId: classified.productId,
    detectedProductLabel: classified.label,
    alternativeProductIds: classified.alternatives,
    recommendedBinding: classified.binding,
    recommendedPaperId: classified.paperId,
    recommendedCoverPaperId: classified.coverPaperId,
    previewDataUrl,
    confidenceNote: classified.note,
  };
}

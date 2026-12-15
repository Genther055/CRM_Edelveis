let rollCanvas = null;
let currentFile = null;
let currentPreviewUrl = null;
let currentLayout = null;
let currentUploadedFile = null;

function applyRollTheme(mode) {
  const htmlEl = document.documentElement;
  const isLight = mode !== 'dark';
  if (isLight) {
    htmlEl.classList.add('roll-light');
    htmlEl.classList.remove('dark');
  } else {
    htmlEl.classList.remove('roll-light');
    htmlEl.classList.add('dark');
  }
  const iconEl = document.getElementById('rollThemeIcon');
  const labelEl = document.getElementById('rollThemeLabel');
  if (iconEl) iconEl.textContent = isLight ? '☾' : '☀';
  if (labelEl) labelEl.textContent = isLight ? 'Темна тема' : 'Світла тема';
  try {
    localStorage.setItem('roll_cad_theme', isLight ? 'light' : 'dark');
  } catch (_) {}
  if (rollCanvas) rollCanvas.render();
}

document.addEventListener('DOMContentLoaded', async () => {
  const savedTheme = (() => {
    try { return localStorage.getItem('roll_cad_theme') || 'light'; } catch (_) { return 'light'; }
  })();
  applyRollTheme(savedTheme);

  const themeBtn = document.getElementById('btnRollThemeToggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const isCurrentlyLight = document.documentElement.classList.contains('roll-light');
      applyRollTheme(isCurrentlyLight ? 'dark' : 'light');
    });
  }

  const fsBtn = document.getElementById('btnOpenFullscreen');
  if (fsBtn && window.self === window.top) {
    fsBtn.style.display = 'none';
  }

  rollCanvas = new RollCanvas('rollCanvas', 'canvasContainer');
  initUIEvents();
  renderSchemes();
  await loadSamples();
});

// Render FINAT Schemes grid
function renderSchemes() {
  const container = document.getElementById('schemesGrid');
  if (!container) return;

  container.innerHTML = FINAT_SCHEMES_DATA.map(s => `
    <div class="scheme-card rounded-lg p-2 flex flex-col items-center text-center ${s.id === 1 ? 'active' : ''}" 
         onclick="selectScheme(${s.id})" id="schemeCard_${s.id}">
      <div class="mb-1">${s.iconSvg}</div>
      <div class="font-bold text-xs text-white">${s.name}</div>
      <div class="text-[9px] text-slate-400 mt-0.5 leading-tight">${s.short}</div>
    </div>
  `).join('');
}

function selectScheme(id) {
  document.querySelectorAll('.scheme-card').forEach(c => c.classList.remove('active'));
  const card = document.getElementById(`schemeCard_${id}`);
  if (card) card.classList.add('active');
  document.getElementById('windingSchemeInput').value = id;
  recalculate();
}

const ROLL_API_BASE = 'https://roll-fed-label-printing.vercel.app';
const ALLOWED_ROLL_SAMPLES = [
  'Fresh_Cotton_150x240.pdf',
  'Каша гречана (70x70).pdf',
  'шампунь (лицо).pdf',
  'Kefir_1000g_1%_US_05 (новий).png'
];

async function loadSamples() {
  try {
    const res = await fetch(`${ROLL_API_BASE}/api/samples`);
    const data = await res.json();
    const container = document.getElementById('samplesList');
    if (!container) return;

    const filteredSamples = (data.samples || []).filter(s => ALLOWED_ROLL_SAMPLES.includes(s.filename)).slice(0, 4);
    const displaySamples = filteredSamples.length > 0 ? filteredSamples : (data.samples || []).slice(0, 4);

    if (displaySamples.length > 0) {
      container.innerHTML = displaySamples.map((s) => `
        <button id="sampleBtn_${encodeURIComponent(s.filename)}" 
                onclick="selectSample('${s.filename}')" 
                class="sample-btn flex items-center gap-2 p-1.5 text-left transition w-full group overflow-hidden active:scale-98">
          <div class="w-7 h-9 rounded-[3px] bg-[#181818] overflow-hidden flex items-center justify-center shrink-0 border border-[#303030]">
            <img src="${s.preview_data_url}" class="w-full h-full object-contain" />
          </div>
          <div class="overflow-hidden flex-1 min-w-0">
            <div class="text-[11px] font-medium text-[#dedede] group-hover:text-white truncate">${s.name}</div>
            <div class="text-[9px] text-[#969696] font-mono">${s.cut_width_mm}×${s.cut_height_mm} мм</div>
          </div>
        </button>
      `).join('');

      // Auto-select the first sample on initial load
      selectSample(displaySamples[0].filename);
    }
  } catch (err) {
    console.error('Failed to load samples:', err);
  }
}

const sampleInspectCache = new Map();

// Silent serverless warmup so the first upload doesn't hit a Vercel cold start
fetch(`${ROLL_API_BASE}/api/ping`).catch(() => {});

const LOCAL_FINAT_SCHEMES = {
  1: { name: 'Схема 1: Головою вперед (назовні)', rotation: 0 },
  2: { name: 'Схема 2: Ногами вперед (назовні)', rotation: 180 },
  3: { name: 'Схема 3: Правим боком вперед (назовні)', rotation: 90 },
  4: { name: 'Схема 4: Лівим боком вперед (назовні)', rotation: 270 },
  5: { name: 'Схема 5: Головою вперед (всередину)', rotation: 0 },
  6: { name: 'Схема 6: Ногами вперед (всередину)', rotation: 180 },
  7: { name: 'Схема 7: Правим боком вперед (всередину)', rotation: 90 },
  8: { name: 'Схема 8: Лівим боком вперед (всередину)', rotation: 270 },
};

function round2(n) {
  return Math.round(n * 100) / 100;
}

function evaluateVariantLocal(w, h, rotDeg, rollW, printableW, meterL, gapX, gapY, shape) {
  const dimY = (rotDeg === 0 || rotDeg === 180) ? w : h;
  const dimX = (rotDeg === 0 || rotDeg === 180) ? h : w;

  const lanes = (dimY <= 0 || (dimY + gapY) <= 0)
    ? 0
    : Math.floor((printableW + gapY) / (dimY + gapY));

  const repeats = (dimX <= 0 || (dimX + gapX) <= 0)
    ? 0
    : Math.floor((meterL + gapX) / (dimX + gapX));

  const totalPerMeter = lanes * repeats;
  const layoutW = lanes > 0 ? round2(lanes * dimY + (lanes - 1) * gapY) : 0.0;
  const sideMarginY = round2((rollW - layoutW) / 2.0);
  const stepX = round2(dimX + gapX);
  const stepY = round2(dimY + gapY);

  const labelArea = (shape === 'circle' || shape === 'round')
    ? Math.PI * (w / 2.0) * (h / 2.0)
    : (w * h);
  const meterArea = rollW * meterL;
  const efficiency = meterArea > 0 ? round2((totalPerMeter * labelArea / meterArea) * 100.0) : 0.0;

  return {
    rotation: rotDeg,
    placed_width: dimY,
    placed_height: dimX,
    dim_x: dimX,
    dim_y: dimY,
    lanes,
    repeats,
    total_per_meter: totalPerMeter,
    layout_width: layoutW,
    side_margin: sideMarginY,
    step_x: stepX,
    step_y: stepY,
    efficiency_pct: efficiency,
    waste_pct: round2(100.0 - efficiency),
  };
}

function calculateLayoutLocal(p) {
  const labelW = Number(p.label_width) || 24.0;
  const labelH = Number(p.label_height) || 40.0;
  const bleed = Math.max(0, Number(p.bleed) || 0.0);
  const rollW = Number(p.roll_width) || 330.0;
  const printableW = Number(p.printable_width) || 305.0;
  const meterL = Number(p.meter_length) || 1000.0;
  const gapX = Math.max(0, Number(p.gap_x) || 0.0);
  const gapY = Math.max(0, Number(p.gap_y) || 0.0);
  const appType = p.application_type || 'manual';
  const orientMode = p.orientation_mode || 'auto_max';
  const windingScheme = parseInt(p.winding_scheme, 10) || 1;
  const shape = p.shape || 'rect';

  const portraitRes = evaluateVariantLocal(labelW, labelH, 0, rollW, printableW, meterL, gapX, gapY, shape);
  const landscapeRes = evaluateVariantLocal(labelW, labelH, 90, rollW, printableW, meterL, gapX, gapY, shape);

  let chosenRotation = 0;
  let recommendationText = '';
  const isLandscapeBetter = landscapeRes.total_per_meter > portraitRes.total_per_meter;
  const diffLabels = Math.abs(landscapeRes.total_per_meter - portraitRes.total_per_meter);
  const minLabels = Math.min(portraitRes.total_per_meter, landscapeRes.total_per_meter);
  const diffPct = minLabels > 0 ? Math.round((diffLabels / minLabels) * 1000) / 10 : 0.0;

  if (appType === 'manual') {
    if (orientMode === 'auto_max') {
      if (isLandscapeBetter) {
        chosenRotation = 90;
        recommendationText = `Альбомна орієнтація дає на ${diffLabels} етикеток більше на 1 пог. м (+${diffPct}% економії матеріалу!). Рекомендовано для ручного нанесення.`;
      } else if (portraitRes.total_per_meter > landscapeRes.total_per_meter) {
        chosenRotation = 0;
        recommendationText = `Портретна орієнтація дає на ${diffLabels} етикеток більше на 1 пог. м (+${diffPct}% економії матеріалу!). Рекомендовано для ручного нанесення.`;
      } else {
        chosenRotation = 0;
        recommendationText = 'Обидві орієнтації дають однакову кількість етикеток на погонний метр.';
      }
    } else if (orientMode === 'portrait') {
      chosenRotation = 0;
      recommendationText = 'Вибрано фіксовану портретну орієнтацію.';
    } else if (orientMode === 'landscape') {
      chosenRotation = 90;
      recommendationText = 'Вибрано фіксовану альбомну орієнтацію.';
    }
  } else {
    const schemeInfo = LOCAL_FINAT_SCHEMES[windingScheme] || LOCAL_FINAT_SCHEMES[1];
    chosenRotation = schemeInfo.rotation;
    recommendationText = `Автоматичне нанесення: ${schemeInfo.name}. Орієнтація зафіксована відповідно до вимог етикетувального автомата.`;
  }

  const activeEval = evaluateVariantLocal(labelW, labelH, chosenRotation, rollW, printableW, meterL, gapX, gapY, shape);
  const positions = [];
  const startX = round2(Math.max(bleed, gapX));
  for (let r = 0; r < activeEval.repeats; r++) {
    const x = round2(startX + r * (activeEval.dim_x + gapX));
    for (let l = 0; l < activeEval.lanes; l++) {
      const y = round2(activeEval.side_margin + l * (activeEval.dim_y + gapY));
      positions.push({
        lane: l + 1,
        repeat: r + 1,
        x,
        y,
        width: activeEval.dim_x,
        height: activeEval.dim_y,
        rotation: chosenRotation,
      });
    }
  }

  return {
    params: {
      label_width: labelW,
      label_height: labelH,
      bleed,
      roll_width: rollW,
      printable_width: printableW,
      meter_length: meterL,
      gap_x: gapX,
      gap_y: gapY,
      application_type: appType,
      orientation_mode: orientMode,
      winding_scheme: windingScheme,
      chosen_rotation: chosenRotation,
      shape,
    },
    active: activeEval,
    comparison: {
      portrait: portraitRes,
      landscape: landscapeRes,
      best_orientation: isLandscapeBetter ? 'landscape' : 'portrait',
      diff_labels: diffLabels,
      diff_pct: diffPct,
      recommendation_text: recommendationText,
    },
    positions,
  };
}

async function selectSample(filename) {
  currentUploadedFile = null;
  // Highlight active button using CSS classes
  document.querySelectorAll('.sample-btn').forEach(b => {
    b.classList.remove('active');
  });
  const activeBtn = document.getElementById(`sampleBtn_${encodeURIComponent(filename)}`);
  if (activeBtn) {
    activeBtn.classList.add('active');
  }

  if (sampleInspectCache.has(filename)) {
    applyFileInspection(sampleInspectCache.get(filename), filename, 'sample');
    return;
  }

  try {
    const res = await fetch(`${ROLL_API_BASE}/api/inspect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, type: 'sample' })
    });
    const data = await res.json();
    sampleInspectCache.set(filename, data);
    applyFileInspection(data, filename, 'sample');
  } catch (err) {
    console.error('Failed to inspect sample:', err);
  }
}

const CAD_SVG_ICON = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="48" viewBox="0 0 40 48"><rect x="3" y="3" width="34" height="42" rx="3" fill="%230f172a" stroke="%23ec4899" stroke-width="2" stroke-dasharray="3,2"/><text x="20" y="24" font-family="sans-serif" font-size="8" font-weight="bold" fill="%2338bdf8" text-anchor="middle">CAD</text><text x="20" y="34" font-family="sans-serif" font-size="6" fill="%2394a3b8" text-anchor="middle">CUT</text></svg>`;

function parseNumInput(id, fallback, minVal = 0) {
  const el = document.getElementById(id);
  if (!el) return fallback;
  const s = String(el.value).trim().replace(',', '.');
  if (s === '') return fallback;
  const n = parseFloat(s);
  return isNaN(n) ? fallback : Math.max(minVal, n);
}

function setDimensionOnlyMode() {
  currentUploadedFile = null;
  document.querySelectorAll('.sample-btn').forEach(b => {
    b.classList.remove('border-[#38bdf8]', 'bg-[#18233a]', 'ring-1', 'ring-[#38bdf8]/40');
    b.classList.add('border-[#22283a]', 'bg-[#11141d]');
  });

  const shape = document.querySelector('input[name="labelShape"]:checked')?.value || 'rect';
  const isCircle = (shape === 'circle');
  let labelW = parseNumInput('labelWidthInput', 50.0, 0.1);
  let labelH = parseNumInput('labelHeightInput', 80.0, 0.1);
  if (isCircle) {
    const dVal = parseNumInput('labelDiameterInput', 40.0, 0.1);
    labelW = dVal;
    labelH = dVal;
    const dEl = document.getElementById('labelDiameterInput');
    if (dEl) dEl.value = dVal;
    const wEl = document.getElementById('labelWidthInput');
    const hEl = document.getElementById('labelHeightInput');
    if (wEl) wEl.value = dVal;
    if (hEl) hEl.value = dVal;
  }

  const displayName = `спуск_висічки_${labelW}x${labelH}мм`;
  currentFile = { 
    filename: '', 
    type: 'none', 
    original_filename: displayName,
    isNoFile: true
  };
  currentPreviewUrl = null;

  document.getElementById('currentFileName').innerText = displayName;
  document.getElementById('currentFileDims').innerText = isCircle ? `${labelW} × ${labelH} мм • Кругла висічка` : `${labelW} × ${labelH} мм • Висічка`;
  document.getElementById('currentFilePreview').src = CAD_SVG_ICON;
  document.getElementById('currentFileInfoPanel').classList.remove('hidden');

  recalculate();

  const wInput = document.getElementById('labelWidthInput');
  if (wInput) {
    wInput.focus();
    wInput.select();
  }
}

function applyFileInspection(info, filename, type) {
  const displayName = info.original_filename || info.name || filename.replace(/^[a-f0-9]{8}_/, '');
  currentFile = { 
    filename, 
    type, 
    original_filename: displayName,
    total_width_mm: info.total_width_mm || info.cut_width_mm,
    total_height_mm: info.total_height_mm || info.cut_height_mm,
    cut_width_mm: info.cut_width_mm,
    cut_height_mm: info.cut_height_mm,
    cut_contour_points: info.cut_contour_points || null
  };
  currentPreviewUrl = info.preview_data_url;

  document.getElementById('labelWidthInput').value = info.cut_width_mm;
  document.getElementById('labelHeightInput').value = info.cut_height_mm;
  document.getElementById('bleedInput').value = info.bleed_mm || 0;

  document.getElementById('currentFileName').innerText = displayName;
  const bleedVal = info.bleed_mm || 0;
  document.getElementById('currentFileDims').innerText = `${info.cut_width_mm} × ${info.cut_height_mm} мм • Вильоти: ${bleedVal} мм`;
  document.getElementById('currentFilePreview').src = info.preview_data_url;
  document.getElementById('currentFileInfoPanel').classList.remove('hidden');

  recalculate();
}

function getPrintableWidthCap() {
  const cmykChk = document.getElementById('chkRulers');
  const hasCmykScale = cmykChk ? cmykChk.checked : true;
  return hasCmykScale ? 305.0 : 312.0;
}

function syncPrintableWidthLimit(autoExpandTo312 = false) {
  const cap = getPrintableWidthCap();
  const hasCmykScale = cap <= 305.0;
  const input = document.getElementById('printableWidthInput');
  if (input) {
    input.max = String(cap);
    const curVal = parseNumInput('printableWidthInput', cap, 10.0);
    if (curVal > cap) {
      input.value = String(cap);
    } else if (autoExpandTo312 && !hasCmykScale && curVal <= 305.0) {
      input.value = '312';
    }
  }
  const telLim = document.getElementById('telemetryLimitLabel');
  if (telLim) telLim.textContent = `(≤${cap})`;
  const layerLbl = document.getElementById('layerPrintableZoneLabel');
  if (layerLbl) layerLbl.textContent = `Зона друку ${cap} мм`;
  const hintEl = document.getElementById('printableWidthLimitHint');
  if (hintEl) {
    hintEl.textContent = hasCmykScale
      ? 'Ліміт 305 мм (зі шкалою CMYK). Зніміть «Шкала CMYK» у Шари для розширення до 312 мм.'
      : 'Шкалу CMYK вимкнено — дозволено розкладку до 312 мм (макс. межа різака).';
  }
}

async function recalculate() {
  const shape = document.querySelector('input[name="labelShape"]:checked')?.value || 'rect';
  const isCircle = (shape === 'circle');
  let labelW = parseNumInput('labelWidthInput', 24.0, 0.1);
  let labelH = parseNumInput('labelHeightInput', 40.0, 0.1);
  if (isCircle) {
    const dVal = parseNumInput('labelDiameterInput', labelW, 0.1);
    labelW = dVal;
    labelH = dVal;
    const wEl = document.getElementById('labelWidthInput');
    const hEl = document.getElementById('labelHeightInput');
    if (wEl && document.activeElement !== wEl) wEl.value = dVal;
    if (hEl && document.activeElement !== hEl) hEl.value = dVal;
  }
  const bleed = parseNumInput('bleedInput', 0.0, 0.0);
  const rollW = parseNumInput('rollWidthInput', 330.0, 10.0);
  const maxPrintableCap = getPrintableWidthCap();
  const pwEl = document.getElementById('printableWidthInput');
  let printableW = parseNumInput('printableWidthInput', maxPrintableCap, 10.0);
  if (printableW > maxPrintableCap) {
    printableW = maxPrintableCap;
    if (pwEl) pwEl.value = String(maxPrintableCap);
  }
  syncPrintableWidthLimit(false);
  const gapX = parseNumInput('gapXInput', 2.0, 0.0);
  const gapY = parseNumInput('gapYInput', 2.0, 0.0);
  const meterL = parseNumInput('meterLengthInput', 1000.0, 10.0);

  if (currentFile && currentFile.isNoFile) {
    const displayName = `спуск_висічки_${labelW}x${labelH}мм`;
    currentFile.original_filename = displayName;
    const nameEl = document.getElementById('currentFileName');
    const dimsEl = document.getElementById('currentFileDims');
    if (nameEl) nameEl.innerText = displayName;
    if (dimsEl) dimsEl.innerText = isCircle ? `${labelW} × ${labelH} мм • Кругла висічка` : `${labelW} × ${labelH} мм • Висічка`;
  } else if (currentFile && currentFile.total_width_mm) {
    const totalW = currentFile.total_width_mm;
    const totalH = currentFile.total_height_mm;
    if (totalW > (labelW + 0.1) || totalH > (labelH + 0.1)) {
      const calcBleed = Math.max(0, Math.round(((totalW - labelW) / 2.0) * 10) / 10);
      const bleedEl = document.getElementById('bleedInput');
      if (bleedEl && (parseFloat(bleedEl.value) === 0 || document.activeElement !== bleedEl)) {
        bleedEl.value = calcBleed;
      }
      const dimsEl = document.getElementById('currentFileDims');
      if (dimsEl) {
        dimsEl.innerText = `${labelW} × ${labelH} мм (файл: ${totalW} × ${totalH} мм • припуски: ${calcBleed} мм)`;
      }
    }
  }

  const appType = document.querySelector('input[name="appType"]:checked')?.value || 'manual';
  const orientationMode = document.querySelector('input[name="orientationMode"]:checked')?.value || 'auto_max';
  const windingScheme = parseInt(document.getElementById('windingSchemeInput').value) || 1;

  const payload = {
    label_width: labelW,
    label_height: labelH,
    bleed: bleed,
    roll_width: rollW,
    printable_width: printableW,
    meter_length: meterL,
    gap_x: gapX,
    gap_y: gapY,
    application_type: appType,
    orientation_mode: orientationMode,
    winding_scheme: windingScheme,
    shape: shape
  };

  // Instant 0ms local layout calculation (identical to Python core/layout_engine.py, zero network latency)
  const layout = calculateLayoutLocal(payload);
  currentLayout = layout;

  updateKPIs(layout);
  updateComparisonCard(layout);

  if (rollCanvas) {
    rollCanvas.setData(layout, currentPreviewUrl);
  }
}

function updateKPIs(layout) {
  const active = layout.active;
  document.getElementById('kpiYield').innerText = `${active.total_per_meter} шт/м`;
  document.getElementById('kpiLanes').innerText = `${active.lanes}`;
  document.getElementById('kpiRepeats').innerText = `${active.repeats}`;
  document.getElementById('kpiLayoutW').innerText = `${active.layout_width} мм`;
  document.getElementById('kpiMargins').innerText = `${active.side_margin} мм`;
  document.getElementById('kpiStep').innerText = `${active.step_x} мм`;
  document.getElementById('kpiEfficiency').innerText = `${active.efficiency_pct}%`;

  const tLayoutW = document.getElementById('telemetryLayoutW');
  const tYield = document.getElementById('telemetryYield');
  const tLanesRepeats = document.getElementById('telemetryLanesRepeats');
  const tEfficiency = document.getElementById('telemetryEfficiency');
  if (tLayoutW) tLayoutW.innerText = `${active.layout_width} мм`;
  if (tYield) tYield.innerText = `${active.total_per_meter} шт/м`;
  if (tLanesRepeats) tLanesRepeats.innerText = `${active.lanes} струмків × ${active.repeats} рядів`;
  if (tEfficiency) tEfficiency.innerText = `${active.efficiency_pct}%`;

  const mPill = document.getElementById('mobileYieldPill');
  if (mPill) mPill.innerText = `${active.total_per_meter} шт/м`;

  updateCirculationCalculator();
}

function updateCirculationCalculator() {
  if (!currentLayout || !currentLayout.active) return;
  const active = currentLayout.active;
  const params = currentLayout.params;

  const circInput = document.getElementById('calcCirculationInput');
  const wasteSelect = document.getElementById('calcWastePercent');
  if (!circInput || !wasteSelect) return;

  const circulation = Math.max(1, parseInt(circInput.value) || 10000);
  const lanes = Math.max(1, active.lanes || 1);
  const stepX = active.step_x || 26.0; // mm along web feed
  const rollWidthMm = params.roll_width || 330.0;

  // Exact rows needed to complete circulation
  const rowsNeeded = Math.ceil(circulation / lanes);

  // Pure net meters along roll
  const metersNet = (rowsNeeded * stepX) / 1000.0;

  // Gross meters with allowance / waste
  const wasteVal = wasteSelect.value;
  let metersGross = metersNet;
  if (wasteVal.endsWith('m')) {
    const extraM = parseFloat(wasteVal) || 0;
    metersGross = metersNet + extraM;
  } else {
    const extraPct = parseFloat(wasteVal) || 0;
    metersGross = metersNet * (1.0 + extraPct / 100.0);
  }

  // Square meters of material
  const sqMeters = metersGross * (rollWidthMm / 1000.0);

  const formatMeters = (val) => {
    if (val >= 1000) return `${Math.round(val).toLocaleString('uk-UA')} м`;
    return `${val.toFixed(1)} м`;
  };

  const elMetersNet = document.getElementById('calcMetersNet');
  const elRowsCount = document.getElementById('calcRowsCount');
  const elMetersGross = document.getElementById('calcMetersGross');
  const elSqMeters = document.getElementById('calcSquareMeters');

  if (elMetersNet) elMetersNet.innerText = `~${formatMeters(metersNet)}`;
  if (elRowsCount) elRowsCount.innerText = `(${rowsNeeded.toLocaleString('uk-UA')} ряд.)`;
  if (elMetersGross) elMetersGross.innerText = `~${formatMeters(metersGross)}`;
  if (elSqMeters) elSqMeters.innerText = `(${sqMeters.toFixed(1)} м²)`;
}

function updateComparisonCard(layout) {
  const cmp = layout.comparison;
  const port = cmp.portrait;
  const land = cmp.landscape;

  document.getElementById('portraitYield').innerText = `${port.total_per_meter} шт/м`;
  document.getElementById('portraitDetails').innerText = `${port.lanes} стр. × ${port.repeats} ряд.`;

  document.getElementById('landscapeYield').innerText = `${land.total_per_meter} шт/м`;
  document.getElementById('landscapeDetails').innerText = `${land.lanes} стр. × ${land.repeats} ряд.`;

  const recBadge = document.getElementById('recommendationBadge');

  if (cmp.diff_labels > 0) {
    const win = cmp.best_orientation === 'landscape' ? 'Альбомна' : 'Книжкова';
    recBadge.innerText = `${win} (+${cmp.diff_labels} шт/м)`;
    recBadge.className = 'px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#172033] text-[#38bdf8] border border-[#243352]';
  } else {
    recBadge.innerText = 'Однакові';
    recBadge.className = 'px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#151926] text-[#8893a7]';
  }
}

function initUIEvents() {
  const inputIds = [
    'labelWidthInput', 'labelHeightInput', 'bleedInput', 'gapXInput', 'gapYInput',
    'rollWidthInput', 'printableWidthInput'
  ];
  inputIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', debounce(recalculate, 200));
      el.addEventListener('change', recalculate);
    }
  });

  // App type radio
  document.querySelectorAll('input[name="appType"]').forEach(r => {
    r.addEventListener('change', (e) => {
      const isAuto = e.target.value === 'auto';
      document.getElementById('autoSchemesSection').classList.toggle('hidden', !isAuto);
      document.getElementById('manualOrientationSection').classList.toggle('hidden', isAuto);
      recalculate();
    });
  });

  // Orientation mode radio
  document.querySelectorAll('input[name="orientationMode"]').forEach(r => {
    r.addEventListener('change', recalculate);
  });

  // Label Shape radio (rect / circle) - Clean toggle without emojis or icons
  document.querySelectorAll('input[name="labelShape"]').forEach(r => {
    r.addEventListener('change', (e) => {
      const isCircle = e.target.value === 'circle';
      const cBlock = document.getElementById('circleDimBlock');
      const rBlockW = document.getElementById('rectDimBlockW');
      const rBlockH = document.getElementById('rectDimBlockH');
      const dInput = document.getElementById('labelDiameterInput');
      const wInput = document.getElementById('labelWidthInput');
      const hInput = document.getElementById('labelHeightInput');

      if (isCircle) {
        if (cBlock) cBlock.classList.remove('hidden');
        if (rBlockW) rBlockW.classList.add('hidden');
        if (rBlockH) rBlockH.classList.add('hidden');
        if (dInput && wInput) {
          dInput.value = wInput.value || 40;
          if (hInput) hInput.value = dInput.value;
        }
      } else {
        if (cBlock) cBlock.classList.add('hidden');
        if (rBlockW) rBlockW.classList.remove('hidden');
        if (rBlockH) rBlockH.classList.remove('hidden');
      }
      recalculate();
    });
  });

  const dInputSync = document.getElementById('labelDiameterInput');
  if (dInputSync) {
    dInputSync.addEventListener('input', () => {
      const wInput = document.getElementById('labelWidthInput');
      const hInput = document.getElementById('labelHeightInput');
      if (wInput) wInput.value = dInputSync.value;
      if (hInput) hInput.value = dInputSync.value;
      recalculate();
    });
    dInputSync.addEventListener('change', recalculate);
  }

  // Dimension-only mode button
  document.getElementById('btnDimensionOnly')?.addEventListener('click', setDimensionOnlyMode);

  // Circulation & Web Meters Calculator events
  const circInput = document.getElementById('calcCirculationInput');
  if (circInput) {
    circInput.addEventListener('input', updateCirculationCalculator);
    circInput.addEventListener('change', updateCirculationCalculator);
  }
  const wasteSelect = document.getElementById('calcWastePercent');
  if (wasteSelect) {
    wasteSelect.addEventListener('change', updateCirculationCalculator);
  }

  // File upload
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');

  if (dropzone && fileInput) {
    // Prevent nested click recursion
    fileInput.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('border-[#38bdf8]', 'bg-[#38bdf8]/10');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('border-[#38bdf8]', 'bg-[#38bdf8]/10');
    });
    dropzone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-[#38bdf8]', 'bg-[#38bdf8]/10');
      if (e.dataTransfer && e.dataTransfer.files.length > 0) {
        await uploadFile(e.dataTransfer.files[0]);
      }
    });

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      // Reset input value immediately so the exact same file can be selected again
      e.target.value = '';
      if (file) {
        await uploadFile(file);
      }
    });
  }

  // Canvas toolbar
  document.getElementById('btnZoomIn')?.addEventListener('click', () => rollCanvas.zoomIn());
  document.getElementById('btnZoomOut')?.addEventListener('click', () => rollCanvas.zoomOut());
  document.getElementById('btnFitMeter')?.addEventListener('click', () => rollCanvas.fitMeter());
  document.getElementById('btnResetView')?.addEventListener('click', () => rollCanvas.fitMeter());

  // Web orientation toggle
  const pill = document.getElementById('printDirectionPill');
  const btnHoriz = document.getElementById('toggleWebHoriz');
  const btnVert = document.getElementById('toggleWebVert');

  btnHoriz?.addEventListener('click', () => {
    rollCanvas.setOrientation('horizontal');
    btnHoriz.className = 'cad-segment-btn active flex items-center gap-1 whitespace-nowrap active:scale-95';
    btnVert.className = 'cad-segment-btn flex items-center gap-1 whitespace-nowrap active:scale-95';
    if (pill) pill.innerHTML = '<span class="text-red-500 font-bold">►</span> 1000 мм (хід)';
  });
  btnVert?.addEventListener('click', () => {
    rollCanvas.setOrientation('vertical');
    btnVert.className = 'cad-segment-btn active flex items-center gap-1 whitespace-nowrap active:scale-95';
    btnHoriz.className = 'cad-segment-btn flex items-center gap-1 whitespace-nowrap active:scale-95';
    if (pill) pill.innerHTML = '<span class="text-red-500 font-bold">▲</span> 1000 мм (хід)';
  });

  // Dropdown Menu: Layers & Prepress Marks
  const btnLayersDropdown = document.getElementById('btnLayersDropdown');
  const layersDropdownMenu = document.getElementById('layersDropdownMenu');
  const dropdownArrow = document.getElementById('dropdownArrow');
  const layersContainer = document.getElementById('layersDropdownContainer');

  if (btnLayersDropdown && layersDropdownMenu) {
    btnLayersDropdown.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = layersDropdownMenu.classList.contains('hidden');
      layersDropdownMenu.classList.toggle('hidden', !isHidden);
      if (dropdownArrow) dropdownArrow.classList.toggle('rotate-180', isHidden);
    });

    // Keep dropdown open when interacting with checkboxes inside
    layersDropdownMenu.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    // Close when clicking outside
    document.addEventListener('click', (e) => {
      if (layersContainer && !layersContainer.contains(e.target)) {
        layersDropdownMenu.classList.add('hidden');
        if (dropdownArrow) dropdownArrow.classList.remove('rotate-180');
      }
    });
  }

  function updateLayersCountBadge() {
    const ids = ['chkCutContour', 'chkBleed', 'chkPrintableZone', 'chkEyeMarks', 'chkPrintDirection', 'chkRulers'];
    const activeCount = ids.filter(id => document.getElementById(id)?.checked).length;
    const badge = document.getElementById('layersCountBadge');
    if (badge) badge.innerText = activeCount;
  }

  // Layer Checkboxes inside Dropdown
  document.getElementById('chkCutContour')?.addEventListener('change', (e) => {
    rollCanvas.showCutContour = e.target.checked;
    rollCanvas.render();
    updateLayersCountBadge();
  });
  document.getElementById('chkBleed')?.addEventListener('change', (e) => {
    rollCanvas.showBleed = e.target.checked;
    rollCanvas.render();
    updateLayersCountBadge();
  });
  document.getElementById('chkPrintableZone')?.addEventListener('change', (e) => {
    rollCanvas.showPrintableZone = e.target.checked;
    rollCanvas.render();
    updateLayersCountBadge();
  });
  document.getElementById('chkEyeMarks')?.addEventListener('change', (e) => {
    rollCanvas.showEyeMarks = e.target.checked;
    rollCanvas.render();
    updateLayersCountBadge();
  });
  document.getElementById('chkPrintDirection')?.addEventListener('change', (e) => {
    rollCanvas.showPrintDirection = e.target.checked;
    rollCanvas.render();
    updateLayersCountBadge();
  });
  document.getElementById('chkRulers')?.addEventListener('change', (e) => {
    rollCanvas.showColorStrip = e.target.checked;
    syncPrintableWidthLimit(!e.target.checked);
    recalculate();
    updateLayersCountBadge();
  });

  // Mobile Segmented Tab Switcher (Parameters vs Canvas)
  const mobileTabParams = document.getElementById('mobileTabParams');
  const mobileTabCanvas = document.getElementById('mobileTabCanvas');
  const sidebarPanel = document.getElementById('sidebarPanel');
  const canvasPanel = document.getElementById('canvasPanel');

  function setMobileTab(activeTab) {
    if (activeTab === 'canvas') {
      sidebarPanel?.classList.add('hidden');
      canvasPanel?.classList.remove('hidden');
      canvasPanel?.classList.add('flex');
      mobileTabCanvas?.classList.replace('text-[#969696]', 'text-white');
      mobileTabCanvas?.classList.add('bg-[#3a3a3a]', 'shadow-sm');
      mobileTabParams?.classList.remove('bg-[#3a3a3a]', 'shadow-sm');
      mobileTabParams?.classList.replace('text-white', 'text-[#969696]');
      // Trigger canvas resize and fit
      setTimeout(() => {
        if (rollCanvas) {
          rollCanvas.resize();
          rollCanvas.fitMeter();
        }
      }, 50);
    } else {
      canvasPanel?.classList.add('hidden');
      canvasPanel?.classList.remove('flex');
      sidebarPanel?.classList.remove('hidden');
      mobileTabParams?.classList.replace('text-[#969696]', 'text-white');
      mobileTabParams?.classList.add('bg-[#3a3a3a]', 'shadow-sm');
      mobileTabCanvas?.classList.remove('bg-[#3a3a3a]', 'shadow-sm');
      mobileTabCanvas?.classList.replace('text-white', 'text-[#969696]');
    }
  }

  mobileTabParams?.addEventListener('click', () => setMobileTab('params'));
  mobileTabCanvas?.addEventListener('click', () => setMobileTab('canvas'));

  // User Guide Modal
  const userGuideModal = document.getElementById('userGuideModal');
  const btnUserGuide = document.getElementById('btnUserGuide');
  const btnCloseUserGuide = document.getElementById('btnCloseUserGuide');
  const btnConfirmUserGuide = document.getElementById('btnConfirmUserGuide');

  function openUserGuide() {
    userGuideModal?.classList.remove('hidden');
  }
  function closeUserGuide() {
    userGuideModal?.classList.add('hidden');
  }

  btnUserGuide?.addEventListener('click', openUserGuide);
  btnCloseUserGuide?.addEventListener('click', closeUserGuide);
  btnConfirmUserGuide?.addEventListener('click', closeUserGuide);

  userGuideModal?.addEventListener('click', (e) => {
    if (e.target === userGuideModal) closeUserGuide();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeUserGuide();
      closeTechPassportModal();
    }
  });

  // Export PDF & Tech Card
  document.getElementById('btnExportPdf')?.addEventListener('click', exportImpositionPdf);
  document.getElementById('btnTechPassport')?.addEventListener('click', openTechPassportModal);
}

async function compressPdfFileWithPdfJs(file) {
  if (typeof pdfjsLib === 'undefined') return file;
  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDoc = await loadingTask.promise;
    if (pdfDoc.numPages === 0) return file;

    const page = await pdfDoc.getPage(1);

    // Physical dimensions in PDF points (72 pt = 1 inch = 25.4 mm)
    const view = page.view;
    const ptWidth = Math.abs(view[2] - view[0]);
    const ptHeight = Math.abs(view[3] - view[1]);
    const extractedWidthMm = Math.round((ptWidth * 25.4 / 72.0) * 10) / 10;
    const extractedHeightMm = Math.round((ptHeight * 25.4 / 72.0) * 10) / 10;

    // 300 DPI flexo print resolution: scale = 300 / 72 ≈ 4.1667
    let scale = 300.0 / 72.0;
    let viewport = page.getViewport({ scale });

    // Ensure within reasonable canvas limits (max 3800px on longest side)
    const maxDim = 3800;
    if (viewport.width > maxDim || viewport.height > maxDim) {
      const downscale = Math.min(maxDim / viewport.width, maxDim / viewport.height);
      scale = scale * downscale;
      viewport = page.getViewport({ scale });
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');

    await page.render({ canvasContext: ctx, viewport }).promise;

    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) return resolve(file);
        // If PNG exceeds 4.0 MB, encode as high-quality JPEG (quality 0.92) to strictly remain within Vercel limits
        if (blob.size > 4.0 * 1024 * 1024) {
          canvas.toBlob((jpegBlob) => {
            if (!jpegBlob || jpegBlob.size >= blob.size) {
              const optFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".png", { type: 'image/png' });
              optFile.extractedWidthMm = extractedWidthMm;
              optFile.extractedHeightMm = extractedHeightMm;
              return resolve(optFile);
            }
            const optJpeg = new File([jpegBlob], file.name.replace(/\.[^/.]+$/, "") + ".jpg", { type: 'image/jpeg' });
            optJpeg.extractedWidthMm = extractedWidthMm;
            optJpeg.extractedHeightMm = extractedHeightMm;
            resolve(optJpeg);
          }, 'image/jpeg', 0.92);
        } else {
          const optFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".png", { type: 'image/png' });
          optFile.extractedWidthMm = extractedWidthMm;
          optFile.extractedHeightMm = extractedHeightMm;
          resolve(optFile);
        }
      }, 'image/png');
    });
  } catch (err) {
    console.warn('PDF.js compression fallback:', err);
    return file;
  }
}

async function compressImageFile(file, maxDimension = 3600, quality = 0.92) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) return resolve(file);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width <= maxDimension && height <= maxDimension && file.size <= 3.5 * 1024 * 1024) {
        return resolve(file);
      }
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (!blob) return resolve(file);
        const optFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".png", { type: 'image/png' });
        resolve(optFile);
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

async function uploadFile(file) {
  const isVercel = window.location.hostname.includes('vercel.app');
  const MAX_BYTES = 4.5 * 1024 * 1024;
  let fileToUpload = file;

  const dropzoneContent = document.getElementById('dropzoneContent');
  const dropzoneLoading = document.getElementById('dropzoneLoading');
  const dropzoneText = dropzoneLoading?.querySelector('div');

  // If running on Vercel and file exceeds serverless 4.5 MB limit
  if (isVercel && file.size > MAX_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    
    if (dropzoneContent && dropzoneLoading) {
      dropzoneContent.classList.add('hidden');
      dropzoneLoading.classList.remove('hidden');
      if (dropzoneText) dropzoneText.innerText = `Оптимізація та компресія макета (300 DPI, ${sizeMb} МБ)...`;
    }

    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        fileToUpload = await compressPdfFileWithPdfJs(file);
      } else if (file.type.startsWith('image/')) {
        fileToUpload = await compressImageFile(file);
      }
    } catch (compErr) {
      console.warn('Direct compression error:', compErr);
    }

    if (fileToUpload.size > MAX_BYTES) {
      alert(`Файл завеликий для хмарного Vercel (${(file.size / (1024 * 1024)).toFixed(1)} МБ).\nБудь ласка, запустіть програму локально на комп'ютері через start.bat (http://localhost:8088), де можна завантажувати файли будь-якого розміру без обмежень!`);
      if (dropzoneContent && dropzoneLoading) {
        dropzoneLoading.classList.add('hidden');
        dropzoneContent.classList.remove('hidden');
        if (dropzoneText) dropzoneText.innerText = 'Обробка файлу...';
      }
      return;
    }
  } else if (isVercel && file.size > 3.0 * 1024 * 1024 && file.type.startsWith('image/')) {
    fileToUpload = await compressImageFile(file);
  }

  currentUploadedFile = fileToUpload;

  // Instant optimistic preview on canvas for PNG/JPG/WebP before server responds
  if (fileToUpload.type && fileToUpload.type.startsWith('image/')) {
    try {
      const localObjUrl = URL.createObjectURL(fileToUpload);
      currentPreviewUrl = localObjUrl;
      const previewEl = document.getElementById('currentFilePreview');
      if (previewEl) previewEl.src = localObjUrl;
      const nameEl = document.getElementById('currentFileName');
      if (nameEl) nameEl.innerText = fileToUpload.name;
      const panelEl = document.getElementById('currentFileInfoPanel');
      if (panelEl) panelEl.classList.remove('hidden');
      if (rollCanvas && currentLayout) {
        rollCanvas.setData(currentLayout, localObjUrl);
      }
    } catch (_) {}
  }

  if (dropzoneContent && dropzoneLoading) {
    dropzoneContent.classList.add('hidden');
    dropzoneLoading.classList.remove('hidden');
    if (dropzoneText) dropzoneText.innerText = 'Аналіз контуру та вильотів...';
  }

  const formData = new FormData();
  formData.append('file', fileToUpload);
  if (fileToUpload.extractedWidthMm) {
    formData.append('cut_width_mm', String(fileToUpload.extractedWidthMm));
  }
  if (fileToUpload.extractedHeightMm) {
    formData.append('cut_height_mm', String(fileToUpload.extractedHeightMm));
  }

  try {
    const res = await fetch(`${ROLL_API_BASE}/api/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (data.error) {
      alert(`Помилка: ${data.error}`);
      return;
    }
    applyFileInspection(data, data.filename, 'upload');
  } catch (err) {
    console.error('Upload error:', err);
    alert('Помилка завантаження файлу. Перевірте формат або зв\'язок із сервером.');
  } finally {
    if (dropzoneContent && dropzoneLoading) {
      dropzoneLoading.classList.add('hidden');
      dropzoneContent.classList.remove('hidden');
      if (dropzoneText) dropzoneText.innerText = 'Обробка файлу...';
    }
  }
}

async function exportImpositionPdf() {
  if (!currentLayout) {
    alert('Спочатку виберіть або розрахуйте розкладку.');
    return;
  }

  const btn = document.getElementById('btnExportPdf');
  const originalHtml = btn.innerHTML;
  btn.innerHTML = `<span class="inline-block w-2.5 h-2.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1"></span> Генерація...`;
  btn.disabled = true;

  let cleanOriginalName = (currentFile && currentFile.original_filename)
    ? currentFile.original_filename.replace(/\.[^/.]+$/, "")
    : `висічки_${currentLayout.params.label_width}x${currentLayout.params.label_height}мм`;

  if (!cleanOriginalName.toLowerCase().startsWith('спуск')) {
    cleanOriginalName = `спуск_${cleanOriginalName}`;
  }

  const circInput = document.getElementById('calcCirculationInput') || document.getElementById('calcCirculation');
  const circVal = parseInt(circInput?.value) || 10000;
  const wasteVal = document.getElementById('calcWastePercent')?.value || '5';

  if (window.location.hostname.includes('vercel.app') && currentUploadedFile && currentUploadedFile.size > 4.5 * 1024 * 1024) {
    const sizeMb = (currentUploadedFile.size / (1024 * 1024)).toFixed(1);
    alert(`Файл завеликий (${sizeMb} МБ) для хмарного сайту Vercel (ліміт сервера 4.5 МБ).\nБудь ласка, відкрийте програму локально на комп'ютері через start.bat (http://localhost:8088), щоб генерувати спуски для важких файлів без обмежень!`);
    btn.innerHTML = originalHtml;
    btn.disabled = false;
    return;
  }

  try {
    let fetchOptions;
    if (currentFile && currentFile.type === 'upload' && currentUploadedFile) {
      const formData = new FormData();
      formData.append('file', currentUploadedFile);
      formData.append('filename', currentFile.filename || currentUploadedFile.name);
      formData.append('original_filename', cleanOriginalName);
      formData.append('type', 'upload');
      formData.append('layout', JSON.stringify(currentLayout));
      formData.append('circulation', circVal);
      formData.append('waste', wasteVal);
      formData.append('add_eye_marks', String(rollCanvas ? rollCanvas.showEyeMarks : true));
      formData.append('add_cut_lines', String(rollCanvas ? rollCanvas.showCutContour : true));
      formData.append('add_info_banner', 'true');
      formData.append('include_cmyk_scale', String(rollCanvas ? rollCanvas.showColorStrip : true));
      formData.append('add_print_direction', 'false');
      fetchOptions = {
        method: 'POST',
        body: formData
      };
    } else {
      fetchOptions = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: currentFile ? currentFile.filename : null,
          original_filename: cleanOriginalName,
          type: currentFile ? currentFile.type : 'none',
          layout: currentLayout,
          circulation: circVal,
          waste: wasteVal,
          add_eye_marks: rollCanvas ? rollCanvas.showEyeMarks : true,
          add_cut_lines: rollCanvas ? rollCanvas.showCutContour : true,
          add_info_banner: true,
          include_cmyk_scale: rollCanvas ? rollCanvas.showColorStrip : true,
          add_print_direction: false
        })
      };
    }

    const res = await fetch(`${ROLL_API_BASE}/api/export_pdf`, fetchOptions);

    if (!res.ok) {
      let errMsg = '';
      try {
        const err = await res.json();
        errMsg = err.error || err.message || '';
      } catch (_) {
        errMsg = await res.text().catch(() => '');
      }
      alert(`Помилка експорту: ${errMsg || res.statusText || ('HTTP ' + res.status)}`);
      return;
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/pdf')) {
      const blob = await res.blob();
      const pdfFileName = `${cleanOriginalName}.pdf`;

      // 1. Mobile & Web Share API support (iPhone Safari, Telegram in-app browser, Android Chrome)
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      let sharedSuccessfully = false;

      if (isMobile && navigator.canShare) {
        try {
          const pdfFile = new File([blob], pdfFileName, { type: 'application/pdf' });
          if (navigator.canShare({ files: [pdfFile] })) {
            await navigator.share({
              files: [pdfFile],
              title: pdfFileName,
            });
            sharedSuccessfully = true;
          }
        } catch (shareErr) {
          if (shareErr.name === 'AbortError') {
            // User cancelled share sheet
            return;
          }
          console.warn('Native share failed, using download fallback:', shareErr);
        }
      }

      if (sharedSuccessfully) return;

      // 2. Standard Blob Download for Desktop / Fallback
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = pdfFileName;
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        document.body.removeChild(link);
        window.URL.revokeObjectURL(downloadUrl);
      }, 1500);
    } else {
      const data = await res.json();
      alert(`Помилка експорту: ${data.error || 'Невідома помилка'}`);
    }
  } catch (err) {
    console.error('Export failed:', err);
    if (window.location.hostname.includes('vercel.app') && currentUploadedFile && currentUploadedFile.size > 4 * 1024 * 1024) {
      alert(`Не вдалося експортувати: файл завеликий для хмарного Vercel (${(currentUploadedFile.size / (1024 * 1024)).toFixed(1)} МБ). Відкрийте програму локально на комп'ютері через start.bat.`);
    } else {
      alert(`Не вдалося експортувати PDF: ${err.message || err}`);
    }
  } finally {
    btn.innerHTML = originalHtml;
    btn.disabled = false;
  }
}

function openTechPassportModal() {
  if (!currentLayout) return;
  const p = currentLayout.params;
  const a = currentLayout.active;
  const cleanFileName = currentFile?.original_filename || document.getElementById('currentFileName')?.innerText || 'етикетка.pdf';

  const circInput = document.getElementById('calcCirculationInput');
  const circulation = Math.max(1, parseInt(circInput?.value) || 10000);
  const lanes = Math.max(1, a.lanes || 1);
  const rowsNeeded = Math.ceil(circulation / lanes);
  const stepX = a.step_x || 26.0;
  const metersNet = (rowsNeeded * stepX) / 1000.0;
  const wasteSelect = document.getElementById('calcWastePercent');
  const wasteVal = wasteSelect?.value || '5';
  let metersGross = metersNet;
  if (wasteVal.endsWith('m')) {
    metersGross += parseFloat(wasteVal) || 0;
  } else {
    metersGross *= (1.0 + (parseFloat(wasteVal) || 0) / 100.0);
  }
  const sqMeters = (metersGross * (p.roll_width / 1000.0)).toFixed(1);

  const content = document.getElementById('techPassportContent');
  content.innerHTML = `
    <div class="border-b border-[#333333] pb-3 mb-4 flex justify-between items-start">
      <div>
        <h2 class="text-base font-bold text-white tracking-wide">ТЕХНІЧНИЙ ПАСПОРТ РОЗКЛАДКИ</h2>
        <div class="text-[11px] text-[#969696]">Спуск на рулонне полотно 330 мм (довжина 1000 мм)</div>
      </div>
      <div class="text-right font-mono text-xs text-[#969696]">
        Дата: ${new Date().toLocaleDateString('uk-UA')}
      </div>
    </div>

    <div class="grid grid-cols-2 gap-2.5 mb-4 text-xs">
      <div class="bg-[#1c1c1c] p-3 rounded-[4px] border border-[#333333] space-y-1.5">
        <div class="font-bold text-[#5684c9] uppercase text-[10px] tracking-wider mb-2">Параметри висічки</div>
        <div>Файл: <span class="font-mono text-white font-medium">${cleanFileName}</span></div>
        <div>Розмір етикетки: <span class="font-bold text-white font-mono">${p.label_width} × ${p.label_height} мм</span></div>
        <div>Спосіб нанесення: <span class="font-bold text-[#73c991]">${p.application_type === 'manual' ? 'РУЧНЕ' : 'АВТОМАТИЧНЕ'}</span></div>
        ${p.application_type === 'auto' ? `<div>Схема намотки: <span class="text-[#e5c07b] font-bold">Схема №${p.winding_scheme}</span></div>` : ''}
      </div>

      <div class="bg-[#1c1c1c] p-3 rounded-[4px] border border-[#333333] space-y-1.5">
        <div class="font-bold text-[#5684c9] uppercase text-[10px] tracking-wider mb-2">Параметри спуску на рулон</div>
        <div>Ширина матеріалу: <span class="font-bold text-white font-mono">${p.roll_width} мм</span></div>
        <div>Ширина друку: <span class="font-bold text-white font-mono">${a.layout_width} мм</span> (ліміт: ${p.printable_width} мм)</div>
        <div>Бокові поля рулону: <span class="text-white font-mono">${a.side_margin} мм</span></div>
        <div>Міжструмковий зазор (Y): <span class="text-white font-mono">${p.gap_y} мм</span></div>
        <div>Крок (рапорт X): <span class="font-bold text-white font-mono">${a.step_x} мм</span></div>
      </div>
    </div>

    <div class="bg-[#202020] border border-[#333333] p-4 rounded-[4px] mb-3 text-center">
      <div class="text-[11px] text-[#969696] font-semibold tracking-wider">ГОЛОВНИЙ ПОКАЗНИК ВИХОДУ:</div>
      <div class="text-3xl font-extrabold text-[#5684c9] my-1 font-mono">${a.total_per_meter} <span class="text-sm font-normal text-[#969696]">шт / пог. метр</span></div>
      <div class="text-xs text-[#969696] font-mono">${a.lanes} струмків × ${a.repeats} рядів на 1000 мм · Корисне заповнення: ${a.efficiency_pct}%</div>
    </div>

    <div class="bg-[#1c1c1c] border border-[#333333] p-3.5 rounded-[4px] mb-4">
      <div class="flex items-center justify-between border-b border-[#2d2d2d] pb-2 mb-2.5">
        <div class="text-[11px] text-[#dedede] font-semibold tracking-wider uppercase font-sans">Розрахунок тиражу замовлення:</div>
        <div class="text-sm font-bold font-mono text-[#73c991]">${circulation.toLocaleString('uk-UA')} шт</div>
      </div>
      <div class="grid grid-cols-3 gap-2 text-center">
        <div class="bg-[#181818] p-2 rounded-[4px] border border-[#2b2b2b]">
          <span class="text-[9px] text-[#969696] uppercase block font-sans">Чистий метраж</span>
          <span class="text-base font-bold text-[#e5c07b] font-mono">~${metersNet.toFixed(1)} м</span>
          <span class="text-[9px] text-[#707070] block font-mono">(${rowsNeeded.toLocaleString('uk-UA')} рядів)</span>
        </div>
        <div class="bg-[#181818] p-2 rounded-[4px] border border-[#2b2b2b]">
          <span class="text-[9px] text-[#969696] uppercase block font-sans">З приладкою (+${wasteVal}${wasteVal.endsWith('m') ? '' : '%'})</span>
          <span class="text-base font-bold text-[#73c991] font-mono">~${metersGross.toFixed(1)} м</span>
          <span class="text-[9px] text-[#707070] block font-mono">довжина рулону</span>
        </div>
        <div class="bg-[#181818] p-2 rounded-[4px] border border-[#2b2b2b]">
          <span class="text-[9px] text-[#969696] uppercase block font-sans">Площа матеріалу</span>
          <span class="text-base font-bold text-[#5684c9] font-mono">${sqMeters} м²</span>
          <span class="text-[9px] text-[#707070] block font-mono">рулон ${p.roll_width} мм</span>
        </div>
      </div>
    </div>

    <div class="flex justify-end gap-2 pt-2 border-t border-[#333333]">
      <button onclick="window.print()" class="cad-btn-primary px-3 py-1 text-xs font-semibold active:scale-95 transition flex items-center">
        Друк паспорта
      </button>
      <button onclick="closeTechPassportModal()" class="cad-btn px-3 py-1 text-xs font-medium active:scale-95 transition">
        Закрити
      </button>
    </div>
  `;

  document.getElementById('techPassportModal').classList.remove('hidden');
}

function closeTechPassportModal() {
  document.getElementById('techPassportModal').classList.add('hidden');
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

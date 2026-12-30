import React, { useState } from 'react';
import { Copy, Check, Printer, Info } from 'lucide-react';

type SubTab = 'paper' | 'euro' | 'cards' | 'calendars';

interface PaperPriceRow {
  type: string;
  gsm: number;
  price1: number; // одностор
  price2: number; // двостор
}

const PAPER_PRICES: PaperPriceRow[] = [
  { type: 'Крейдований кольоровий', gsm: 130, price1: 20, price2: 25 },
  { type: 'Крейдований кольоровий', gsm: 150, price1: 23, price2: 28 },
  { type: 'Крейдований кольоровий', gsm: 250, price1: 30, price2: 35 },
  { type: 'Крейдований кольоровий', gsm: 350, price1: 40, price2: 45 },
  { type: 'Офсетний кольоровий', gsm: 80, price1: 12, price2: 16 },
  { type: 'Офсетний кольоровий', gsm: 120, price1: 20, price2: 25 },
  { type: 'Офсетний кольоровий', gsm: 150, price1: 25, price2: 30 },
  { type: 'Офсетний кольоровий', gsm: 250, price1: 30, price2: 35 },
];

interface TierPriceRow {
  label: string;
  gsm: string;
  sides: '1+0' | '4+0' | '4+4';
  tiers: { qty: number; total: number; unit: number }[];
}

const EURO_PRICES: TierPriceRow[] = [
  {
    label: 'Односторонні · Крейдований 130 г/м²',
    gsm: '130',
    sides: '4+0',
    tiers: [
      { qty: 100, total: 327, unit: 3.27 },
      { qty: 200, total: 590, unit: 2.95 },
      { qty: 500, total: 1430, unit: 2.86 },
      { qty: 1000, total: 2700, unit: 2.7 },
    ],
  },
  {
    label: 'Односторонні · Крейдований 150 г/м²',
    gsm: '150',
    sides: '4+0',
    tiers: [
      { qty: 100, total: 335, unit: 3.35 },
      { qty: 200, total: 607, unit: 3.04 },
      { qty: 500, total: 1472, unit: 2.94 },
      { qty: 1000, total: 2783, unit: 2.78 },
    ],
  },
  {
    label: 'Двосторонні · Крейдований 130 г/м²',
    gsm: '130',
    sides: '4+4',
    tiers: [
      { qty: 100, total: 598, unit: 5.98 },
      { qty: 200, total: 1068, unit: 5.34 },
      { qty: 500, total: 2584, unit: 5.17 },
      { qty: 1000, total: 4852, unit: 4.85 },
    ],
  },
  {
    label: 'Двосторонні · Крейдований 150 г/м²',
    gsm: '150',
    sides: '4+4',
    tiers: [
      { qty: 100, total: 607, unit: 6.07 },
      { qty: 200, total: 1086, unit: 5.43 },
      { qty: 500, total: 2627, unit: 5.25 },
      { qty: 1000, total: 4937, unit: 4.94 },
    ],
  },
];

const CARDS_PRICES: TierPriceRow[] = [
  {
    label: 'Крейдований 350 г/м² (без ламінації)',
    gsm: '350',
    sides: '4+4',
    tiers: [
      { qty: 100, total: 252, unit: 2.52 },
      { qty: 200, total: 497, unit: 2.49 },
      { qty: 500, total: 1146, unit: 2.29 },
      { qty: 1000, total: 2111, unit: 2.11 },
    ],
  },
  {
    label: 'Крейдований 350 г/м² · ламінація 1+0',
    gsm: '350 ламінація 1+0',
    sides: '4+4',
    tiers: [
      { qty: 100, total: 273, unit: 2.73 },
      { qty: 200, total: 534, unit: 2.67 },
      { qty: 500, total: 1246, unit: 2.49 },
      { qty: 1000, total: 2312, unit: 2.31 },
    ],
  },
  {
    label: 'Крейдований 350 г/м² · ламінація 1+1',
    gsm: '350 ламінація 1+1',
    sides: '4+4',
    tiers: [
      { qty: 100, total: 294, unit: 2.94 },
      { qty: 200, total: 582, unit: 2.91 },
      { qty: 500, total: 1346, unit: 2.69 },
      { qty: 1000, total: 2510, unit: 2.51 },
    ],
  },
];

const CALENDAR_PRICES = [
  { name: 'Календар Хатинка', price: 50 },
  { name: 'Календар квартальний', price: 160 },
];

function interpolateTierTotal(tiers: { qty: number; total: number; unit: number }[], qty: number): number {
  const q = Math.max(1, qty);
  if (q <= tiers[0].qty) {
    return Math.round(q * tiers[0].unit);
  }
  for (let i = 0; i < tiers.length - 1; i++) {
    const a = tiers[i];
    const b = tiers[i + 1];
    if (q === a.qty) return a.total;
    if (q === b.qty) return b.total;
    if (q > a.qty && q < b.qty) {
      const ratio = (q - a.qty) / (b.qty - a.qty);
      const unit = a.unit + ratio * (b.unit - a.unit);
      return Math.round(q * unit);
    }
  }
  const last = tiers[tiers.length - 1];
  return Math.round(q * last.unit);
}

export const DigitalPriceTab: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('paper');

  // Paper quick calculator state
  const [paperIdx, setPaperIdx] = useState<number>(0);
  const [sides, setSides] = useState<1 | 2>(1);
  const [format, setFormat] = useState<'A3' | 'A4' | 'A5'>('A3');
  const [qty, setQty] = useState<number>(10);
  const [scanSheets, setScanSheets] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  // Euro flyers & Business cards interactive calculator state
  const [euroIdx, setEuroIdx] = useState<number>(0);
  const [euroQty, setEuroQty] = useState<number>(100);
  const [euroDiscount, setEuroDiscount] = useState<number>(0);

  const [cardIdx, setCardIdx] = useState<number>(0);
  const [cardQty, setCardQty] = useState<number>(100);
  const [cardDiscount, setCardDiscount] = useState<number>(0);

  const selectedPaper = PAPER_PRICES[paperIdx] || PAPER_PRICES[0];
  const perA3Sheet = sides === 1 ? selectedPaper.price1 : selectedPaper.price2;

  // Format rule: A3 = 1/sheet, A4 = min 2 pcs (2 per A3), A5 = min 4 pcs (4 per A3)
  const effectiveQty =
    format === 'A4' ? Math.max(2, qty) : format === 'A5' ? Math.max(4, qty) : Math.max(1, qty);
  const a3Sheets =
    format === 'A3'
      ? effectiveQty
      : format === 'A4'
      ? Math.ceil(effectiveQty / 2)
      : Math.ceil(effectiveQty / 4);

  const printTotal = a3Sheets * perA3Sheet;
  const scanTotal = Math.max(0, scanSheets) * 4;
  const grandTotal = printTotal + scanTotal;

  const copyText = (txt: string) => {
    navigator.clipboard?.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Info Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px',
          padding: '12px 16px',
          borderRadius: '12px',
          backgroundColor: 'rgba(37, 99, 235, 0.08)',
          border: '1px solid rgba(37, 99, 235, 0.25)',
          color: 'var(--text-dark)',
          fontSize: '12.5px',
          lineHeight: 1.45,
        }}
      >
        <Info size={16} style={{ color: '#2563eb', flexShrink: 0, marginTop: '2px' }} />
        <div>
          <strong>Друк виключно у форматі А3!</strong> Якщо формат до А3 — ціну рахуємо як А3, або
          мінімальне замовлення: <strong>А4 — 2 шт</strong>, <strong>А5 — 4 шт</strong>. Якщо
          потрібно роздрукувати малі/нестандартні тиражі — звертайтесь до дизайнерів або на свої
          принтери.
        </div>
      </div>

      {/* Sub-tabs */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {[
          { id: 'paper' as const, label: 'Папір (до 50 арк)' },
          { id: 'euro' as const, label: 'Листівки Євро' },
          { id: 'cards' as const, label: 'Візитки' },
          { id: 'calendars' as const, label: 'Календарі' },
        ].map((t) => {
          const act = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              style={{
                height: '32px',
                padding: '0 14px',
                borderRadius: '8px',
                border: act ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                backgroundColor: act ? 'var(--bg-active)' : 'var(--bg-card)',
                color: act ? 'var(--text-on-active)' : 'var(--text-dark)',
                fontSize: '12.5px',
                fontWeight: act ? 600 : 500,
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'paper' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(300px, 0.85fr)', gap: '14px', alignItems: 'start' }}>
          {/* Left: Price Tables */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '14px', padding: '16px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '10px', color: 'var(--text-dark)' }}>
                Прайс на цифровий друк (А3, до 50 арк)
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-light)', color: 'var(--text-secondary)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 6px' }}>Тип паперу</th>
                    <th style={{ padding: '8px 6px' }}>Щільність</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>
                      Одностор. (4+0)
                      <div style={{ fontSize: '10.5px', fontWeight: 400, opacity: 0.8 }}>за 1 арк. А3 (2×А4)</div>
                    </th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>
                      Двостор. (4+4)
                      <div style={{ fontSize: '10.5px', fontWeight: 400, opacity: 0.8 }}>за 1 арк. А3 (2×А4)</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {PAPER_PRICES.map((row, idx) => (
                    <tr
                      key={`${row.type}-${row.gsm}`}
                      onClick={() => setPaperIdx(idx)}
                      style={{
                        borderBottom: '1px solid var(--border-light)',
                        backgroundColor: paperIdx === idx ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
                        cursor: 'pointer',
                      }}
                    >
                      <td style={{ padding: '8px 6px', fontWeight: paperIdx === idx ? 600 : 400 }}>{row.type}</td>
                      <td style={{ padding: '8px 6px', fontFamily: 'var(--font-mono)' }}>{row.gsm}</td>
                      <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {row.price1} ₴
                        <span style={{ fontSize: '10.5px', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: '4px' }}>
                          ({(row.price1 / 2).toFixed(0)} ₴/А4)
                        </span>
                      </td>
                      <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {row.price2} ₴
                        <span style={{ fontSize: '10.5px', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: '4px' }}>
                          ({(row.price2 / 2).toFixed(0)} ₴/А4)
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Сканування: <strong>4 грн / аркуш</strong></span>
                <span>Формат друку: <strong>А3</strong></span>
              </div>
            </div>
          </div>

          {/* Right: Quick Calculator */}
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: 700 }}>
              <Printer size={15} />
              <span>Швидкий розрахунок (А3)</span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Папір</label>
              <select
                value={paperIdx}
                onChange={(e) => setPaperIdx(Number(e.target.value))}
                style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-dark)', padding: '0 8px', fontSize: '12.5px' }}
              >
                {PAPER_PRICES.map((p, i) => (
                  <option key={`${p.type}-${p.gsm}`} value={i}>
                    {p.type} {p.gsm} г/м²
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Друк</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                  {[1, 2].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSides(s as 1 | 2)}
                      style={{
                        height: '32px',
                        borderRadius: '7px',
                        border: sides === s ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: sides === s ? 'var(--bg-active)' : 'var(--bg-panel)',
                        color: sides === s ? 'var(--text-on-active)' : 'var(--text-dark)',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {s === 1 ? '4+0 Одностор.' : '4+4 Двостор.'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Формат</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
                  {(['A3', 'A4', 'A5'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        setFormat(f);
                        if (f === 'A4' && qty < 2) setQty(2);
                        if (f === 'A5' && qty < 4) setQty(4);
                      }}
                      style={{
                        height: '32px',
                        borderRadius: '7px',
                        border: format === f ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: format === f ? 'var(--bg-active)' : 'var(--bg-panel)',
                        color: format === f ? 'var(--text-on-active)' : 'var(--text-dark)',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Кількість ({format})
                </label>
                <input
                  type="number"
                  min={format === 'A4' ? 2 : format === 'A5' ? 4 : 1}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                  style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-dark)', padding: '0 10px', fontSize: '13px', fontFamily: 'var(--font-mono)' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Сканування (арк × 4 ₴)
                </label>
                <input
                  type="number"
                  min={0}
                  value={scanSheets}
                  onChange={(e) => setScanSheets(Math.max(0, Number(e.target.value)))}
                  style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-dark)', padding: '0 10px', fontSize: '13px', fontFamily: 'var(--font-mono)' }}
                />
              </div>
            </div>

            <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-light)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                <span>{effectiveQty} шт ({format}) → аркушів А3:</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>{a3Sheets} арк × {perA3Sheet} ₴</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                <span>Ціна за 1 шт ({format}):</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>{(printTotal / effectiveQty).toFixed(2)} ₴/шт</strong>
              </div>
              {scanTotal > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  <span>Сканування:</span>
                  <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>{scanTotal} ₴</strong>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-light)' }}>
                <span style={{ fontSize: '13px', fontWeight: 600 }}>Разом:</span>
                <span style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: '#2563eb' }}>
                  {grandTotal.toLocaleString('uk-UA')} ₴
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                copyText(
                  `Прайс на цифру (А3)\nПапір: ${selectedPaper.type} ${selectedPaper.gsm} г/м² (${sides === 1 ? 'одностор.' : 'двостор.'})\nФормат: ${format} (${effectiveQty} шт → ${a3Sheets} арк А3)\n${scanTotal > 0 ? `Сканування: ${scanSheets} арк (${scanTotal} ₴)\n` : ''}Разом: ${grandTotal.toLocaleString('uk-UA')} ₴`
                )
              }
              style={{
                height: '36px',
                borderRadius: '8px',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-dark)',
                fontSize: '12.5px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Скопійовано' : 'Копіювати розрахунок'}</span>
            </button>
          </div>
        </div>
      )}

      {subTab === 'euro' && (() => {
        const group = EURO_PRICES[euroIdx] || EURO_PRICES[0];
        const baseTotal = interpolateTierTotal(group.tiers, euroQty);
        const finalTotal = Math.round(baseTotal * (1 - euroDiscount / 100));
        const finalUnit = (finalTotal / Math.max(1, euroQty)).toFixed(2);
        return (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(300px, 0.9fr)', gap: '14px', alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {EURO_PRICES.map((g, idx) => (
                <div
                  key={g.label}
                  onClick={() => setEuroIdx(idx)}
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: euroIdx === idx ? '1.5px solid #2563eb' : '1px solid var(--border-light)',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '12.5px', fontWeight: 700, marginBottom: '8px' }}>
                    Євро-листівка (99 × 210 мм) · {g.label}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                    {g.tiers.map((t) => (
                      <button
                        key={t.qty}
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setEuroIdx(idx); setEuroQty(t.qty); }}
                        style={{
                          padding: '7px 4px',
                          borderRadius: '8px',
                          backgroundColor: euroIdx === idx && euroQty === t.qty ? 'var(--bg-active)' : 'var(--bg-panel)',
                          color: euroIdx === idx && euroQty === t.qty ? 'var(--text-on-active)' : 'var(--text-dark)',
                          border: '1px solid var(--border-light)',
                          textAlign: 'center',
                          fontFamily: 'var(--font-mono)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '10.5px', opacity: 0.75 }}>{t.qty} шт</div>
                        <div style={{ fontSize: '12.5px', fontWeight: 700 }}>{t.total.toLocaleString('uk-UA')} ₴</div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Розрахунок: Євро-листівка</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{group.label}</div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Кількість, шт</label>
                <input
                  type="number"
                  min={1}
                  value={euroQty}
                  onChange={(e) => setEuroQty(Math.max(1, Number(e.target.value)))}
                  style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-dark)', padding: '0 10px', fontSize: '13px', fontFamily: 'var(--font-mono)' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Торг / Знижка (%)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr) 64px', gap: '4px' }}>
                  {[0, 5, 10, 15].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setEuroDiscount(d)}
                      style={{
                        height: '32px',
                        borderRadius: '7px',
                        border: euroDiscount === d ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: euroDiscount === d ? 'var(--bg-active)' : 'var(--bg-panel)',
                        color: euroDiscount === d ? 'var(--text-on-active)' : 'var(--text-dark)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {d === 0 ? '0%' : `−${d}%`}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={euroDiscount}
                    onChange={(e) => setEuroDiscount(Math.min(50, Math.max(0, Number(e.target.value))))}
                    style={{ height: '32px', borderRadius: '7px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-dark)', padding: '0 6px', fontSize: '12px', fontFamily: 'var(--font-mono)', textAlign: 'center' }}
                  />
                </div>
              </div>
              <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span>Ціна за 1 шт:</span>
                  <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>{finalUnit} ₴/шт</strong>
                </div>
                {euroDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#16a34a', marginTop: '4px' }}>
                    <span>Знижка ({euroDiscount}%):</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>−{(baseTotal - finalTotal).toLocaleString('uk-UA')} ₴</strong>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600 }}>Разом:</span>
                  <span style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: '#2563eb' }}>
                    {finalTotal.toLocaleString('uk-UA')} ₴
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(`Євро-листівка (99×210 мм)\n${group.label}\nТираж: ${euroQty} шт (${finalUnit} ₴/шт)\n${euroDiscount > 0 ? `Знижка: ${euroDiscount}%\n` : ''}Разом: ${finalTotal.toLocaleString('uk-UA')} ₴`)}
                style={{ height: '36px', borderRadius: '8px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', fontSize: '12.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer' }}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Скопійовано' : 'Копіювати розрахунок'}</span>
              </button>
            </div>
          </div>
        );
      })()}

      {subTab === 'cards' && (() => {
        const group = CARDS_PRICES[cardIdx] || CARDS_PRICES[0];
        const baseTotal = interpolateTierTotal(group.tiers, cardQty);
        const finalTotal = Math.round(baseTotal * (1 - cardDiscount / 100));
        const finalUnit = (finalTotal / Math.max(1, cardQty)).toFixed(2);
        return (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(300px, 0.9fr)', gap: '14px', alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {CARDS_PRICES.map((g, idx) => (
                <div
                  key={g.label}
                  onClick={() => setCardIdx(idx)}
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: cardIdx === idx ? '1.5px solid #2563eb' : '1px solid var(--border-light)',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '12.5px', fontWeight: 700, marginBottom: '8px' }}>
                    Візитка (90 × 50 мм) · {g.label}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                    {g.tiers.map((t) => (
                      <button
                        key={t.qty}
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setCardIdx(idx); setCardQty(t.qty); }}
                        style={{
                          padding: '7px 4px',
                          borderRadius: '8px',
                          backgroundColor: cardIdx === idx && cardQty === t.qty ? 'var(--bg-active)' : 'var(--bg-panel)',
                          color: cardIdx === idx && cardQty === t.qty ? 'var(--text-on-active)' : 'var(--text-dark)',
                          border: '1px solid var(--border-light)',
                          textAlign: 'center',
                          fontFamily: 'var(--font-mono)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '10.5px', opacity: 0.75 }}>{t.qty} шт</div>
                        <div style={{ fontSize: '12.5px', fontWeight: 700 }}>{t.total.toLocaleString('uk-UA')} ₴</div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Розрахунок: Візитка</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{group.label}</div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Кількість, шт</label>
                <input
                  type="number"
                  min={1}
                  value={cardQty}
                  onChange={(e) => setCardQty(Math.max(1, Number(e.target.value)))}
                  style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-dark)', padding: '0 10px', fontSize: '13px', fontFamily: 'var(--font-mono)' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Торг / Знижка (%)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr) 64px', gap: '4px' }}>
                  {[0, 5, 10, 15].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCardDiscount(d)}
                      style={{
                        height: '32px',
                        borderRadius: '7px',
                        border: cardDiscount === d ? '1px solid var(--border-heavy)' : '1px solid var(--border-light)',
                        backgroundColor: cardDiscount === d ? 'var(--bg-active)' : 'var(--bg-panel)',
                        color: cardDiscount === d ? 'var(--text-on-active)' : 'var(--text-dark)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {d === 0 ? '0%' : `−${d}%`}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={cardDiscount}
                    onChange={(e) => setCardDiscount(Math.min(50, Math.max(0, Number(e.target.value))))}
                    style={{ height: '32px', borderRadius: '7px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-dark)', padding: '0 6px', fontSize: '12px', fontFamily: 'var(--font-mono)', textAlign: 'center' }}
                  />
                </div>
              </div>
              <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span>Ціна за 1 шт:</span>
                  <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>{finalUnit} ₴/шт</strong>
                </div>
                {cardDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#16a34a', marginTop: '4px' }}>
                    <span>Знижка ({cardDiscount}%):</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>−{(baseTotal - finalTotal).toLocaleString('uk-UA')} ₴</strong>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600 }}>Разом:</span>
                  <span style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: '#2563eb' }}>
                    {finalTotal.toLocaleString('uk-UA')} ₴
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(`Візитка (90×50 мм)\n${group.label}\nТираж: ${cardQty} шт (${finalUnit} ₴/шт)\n${cardDiscount > 0 ? `Знижка: ${cardDiscount}%\n` : ''}Разом: ${finalTotal.toLocaleString('uk-UA')} ₴`)}
                style={{ height: '36px', borderRadius: '8px', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', color: 'var(--text-dark)', fontSize: '12.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer' }}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Скопійовано' : 'Копіювати розрахунок'}</span>
              </button>
            </div>
          </div>
        );
      })()}

      {subTab === 'calendars' && (
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: '14px', padding: '16px', maxWidth: '520px' }}>
          <div style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '10px' }}>Календарі</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {CALENDAR_PRICES.map((c) => (
              <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '10px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-light)' }}>
                <span style={{ fontSize: '13px', fontWeight: 500 }}>{c.name}</span>
                <span style={{ fontSize: '14px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: '#2563eb' }}>{c.price} ₴ / шт</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export type NbuCurrency = 'EUR' | 'USD';

export interface NbuRatesSnapshot {
  eur: number;
  usd: number;
  exchangeDate: string;
  fetchedDateKey: string; // YYYY-MM-DD local date for daily auto-refresh
  fetchedAt: string;
  source: 'nbu_live' | 'nbu_proxy' | 'cached_fallback';
}

export interface NbuPegConfig {
  enabled: boolean;
  currency: NbuCurrency;
  baseEur: number;
  baseUsd: number;
}

const RATES_STORAGE_KEY = 'edelveis_nbu_rates_v1';
const PEG_STORAGE_KEY = 'edelveis_nbu_peg_v1';

// Official Konica Minolta AccurioPress C7090 service contract (№OAN_SM-05, valid until 21.01.28)
// Base NBU EUR rate at contract signing: 49.0285 UAH
// 1 A4 color click = 0.02142 EUR (SRA3 320x450 <= 491mm = x2 = 0.04284 EUR/side = 2.1004 UAH)
// 1 A4 B&W click   = 0.01020 EUR (SRA3 320x450 <= 491mm = x2 = 0.02040 EUR/side = 1.0002 UAH)
export const KONICA_C7090_CONTRACT = {
  baseEur: 49.0285,
  a4ColorEur: 0.02142,
  a4BwEur: 0.0102,
  sra3ColorEur: 0.04284,
  sra3BwEur: 0.0204,
};

export const DEFAULT_NBU_PEG: NbuPegConfig = {
  enabled: true,
  currency: 'EUR',
  baseEur: 49.0285,
  baseUsd: 45.3,
};

// Safe fallback if offline on very first load
const FALLBACK_RATES: NbuRatesSnapshot = {
  eur: 48.6681,
  usd: 45.3259,
  exchangeDate: '16.12.2026',
  fetchedDateKey: '',
  fetchedAt: '',
  source: 'cached_fallback',
};

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadNbuPegConfig(): NbuPegConfig {
  if (typeof window === 'undefined') return DEFAULT_NBU_PEG;
  try {
    const raw = localStorage.getItem(PEG_STORAGE_KEY);
    if (!raw) return DEFAULT_NBU_PEG;
    const parsed = JSON.parse(raw);
    return {
      enabled: parsed.enabled !== false,
      currency: parsed.currency === 'USD' ? 'USD' : 'EUR',
      baseEur: Number(parsed.baseEur) > 0 ? Number(parsed.baseEur) : DEFAULT_NBU_PEG.baseEur,
      baseUsd: Number(parsed.baseUsd) > 0 ? Number(parsed.baseUsd) : DEFAULT_NBU_PEG.baseUsd,
    };
  } catch {
    return DEFAULT_NBU_PEG;
  }
}

export function saveNbuPegConfig(cfg: NbuPegConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PEG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadCachedNbuRates(): NbuRatesSnapshot {
  if (typeof window === 'undefined') return FALLBACK_RATES;
  try {
    const raw = localStorage.getItem(RATES_STORAGE_KEY);
    if (!raw) return FALLBACK_RATES;
    const parsed = JSON.parse(raw) as NbuRatesSnapshot;
    if (parsed && parsed.eur > 0 && parsed.usd > 0) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return FALLBACK_RATES;
}

export async function fetchDailyNbuRates(forceRefresh = false): Promise<NbuRatesSnapshot> {
  const todayKey = getTodayDateKey();
  const cached = loadCachedNbuRates();

  if (!forceRefresh && cached.fetchedDateKey === todayKey && cached.source !== 'cached_fallback') {
    return cached;
  }

  // 1. Try direct official NBU API
  try {
    const [eurRes, usdRes] = await Promise.all([
      fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=EUR&json'),
      fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD&json'),
    ]);
    if (eurRes.ok && usdRes.ok) {
      const eurArr = await eurRes.json();
      const usdArr = await usdRes.json();
      const eur = Array.isArray(eurArr) && eurArr[0] ? eurArr[0] : null;
      const usd = Array.isArray(usdArr) && usdArr[0] ? usdArr[0] : null;
      if (eur?.rate && usd?.rate) {
        const snap: NbuRatesSnapshot = {
          eur: Number(eur.rate),
          usd: Number(usd.rate),
          exchangeDate: eur.exchangedate || usd.exchangedate || todayKey,
          fetchedDateKey: todayKey,
          fetchedAt: new Date().toISOString(),
          source: 'nbu_live',
        };
        try {
          localStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(snap));
        } catch {
          // ignore
        }
        return snap;
      }
    }
  } catch {
    // fallback to Vercel proxy
  }

  // 2. Fallback to our Vercel serverless proxy /api/nbu
  try {
    const res = await fetch('/api/nbu');
    if (res.ok) {
      const data = await res.json();
      if (data?.eur > 0 && data?.usd > 0) {
        const snap: NbuRatesSnapshot = {
          eur: Number(data.eur),
          usd: Number(data.usd),
          exchangeDate: data.exchangeDate || todayKey,
          fetchedDateKey: todayKey,
          fetchedAt: new Date().toISOString(),
          source: 'nbu_proxy',
        };
        try {
          localStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(snap));
        } catch {
          // ignore
        }
        return snap;
      }
    }
  } catch {
    // fallback to cached
  }

  return cached;
}

export function computeNbuFxIndex(rates: NbuRatesSnapshot, peg: NbuPegConfig): {
  currentRate: number;
  baseRate: number;
  multiplier: number;
  deltaPct: number;
} {
  const currentRate = peg.currency === 'USD' ? rates.usd : rates.eur;
  const baseRate = peg.currency === 'USD' ? peg.baseUsd : peg.baseEur;
  if (!peg.enabled || baseRate <= 0 || currentRate <= 0) {
    return { currentRate, baseRate, multiplier: 1, deltaPct: 0 };
  }
  const multiplier = Number((currentRate / baseRate).toFixed(4));
  const deltaPct = Number(((multiplier - 1) * 100).toFixed(1));
  return { currentRate, baseRate, multiplier, deltaPct };
}

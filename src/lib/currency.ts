export interface ExchangeRatesResult {
  base: string;
  rates: Record<string, number>;
  updatedAtUtc: string | null;
  error: string | null;
}

interface CachedEntry {
  fetchedAt: number;
  rates: Record<string, number>;
  updatedAtUtc: string | null;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const rateCache = new Map<string, CachedEntry>();

export async function fetchExchangeRates(
  baseCurrency: string,
  forceRefresh = false
): Promise<ExchangeRatesResult> {
  const base = (baseCurrency || 'USD').toUpperCase();
  const cached = rateCache.get(base);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return {
      base,
      rates: cached.rates,
      updatedAtUtc: cached.updatedAtUtc,
      error: null,
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(
      `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`,
      { signal: controller.signal }
    );

    if (!response.ok) {
      return {
        base,
        rates: cached?.rates ?? { [base]: 1 },
        updatedAtUtc: cached?.updatedAtUtc ?? null,
        error: `Live exchange rate service returned status ${response.status}.`,
      };
    }

    const payload = (await response.json()) as {
      result?: string;
      rates?: Record<string, number>;
      time_last_update_utc?: string;
    };

    if (
      payload.result !== 'success' ||
      !payload.rates ||
      typeof payload.rates !== 'object'
    ) {
      return {
        base,
        rates: cached?.rates ?? { [base]: 1 },
        updatedAtUtc: cached?.updatedAtUtc ?? null,
        error: 'Unable to parse live exchange rate data.',
      };
    }

    rateCache.set(base, {
      fetchedAt: Date.now(),
      rates: payload.rates,
      updatedAtUtc: payload.time_last_update_utc ?? null,
    });

    return {
      base,
      rates: payload.rates,
      updatedAtUtc: payload.time_last_update_utc ?? null,
      error: null,
    };
  } catch {
    return {
      base,
      rates: cached?.rates ?? { [base]: 1 },
      updatedAtUtc: cached?.updatedAtUtc ?? null,
      error: 'Live exchange rates are temporarily unavailable offline.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  ratesFromBase: Record<string, number>,
  ratesBaseCurrency: string
): number | null {
  if (!Number.isFinite(amount)) return null;
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  const base = ratesBaseCurrency.toUpperCase();

  if (from === to) return amount;

  const fromRate = from === base ? 1 : ratesFromBase[from];
  const toRate = to === base ? 1 : ratesFromBase[to];

  if (
    typeof fromRate !== 'number' ||
    typeof toRate !== 'number' ||
    fromRate <= 0 ||
    toRate <= 0
  ) {
    return null;
  }

  return (amount / fromRate) * toRate;
}

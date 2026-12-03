export type TransactionKind = 'income' | 'expense';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Transportation',
  'Education',
  'Healthcare',
  'Entertainment',
  'Bills',
  'Rent',
  'Travel',
  'Other',
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Scholarship',
  'Investments',
  'Other',
] as const;

export const ALL_CATEGORIES = Array.from(
  new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])
);

export const SUPPORTED_CURRENCIES = [
  { code: 'USD', label: 'USD — US Dollar ($)' },
  { code: 'EUR', label: 'EUR — Euro (€)' },
  { code: 'GBP', label: 'GBP — British Pound (£)' },
  { code: 'JPY', label: 'JPY — Japanese Yen (¥)' },
  { code: 'CHF', label: 'CHF — Swiss Franc (CHF)' },
  { code: 'CAD', label: 'CAD — Canadian Dollar (CA$)' },
  { code: 'AUD', label: 'AUD — Australian Dollar (A$)' },
  { code: 'NZD', label: 'NZD — New Zealand Dollar (NZ$)' },
  { code: 'CNY', label: 'CNY — Chinese Yuan (¥)' },
  { code: 'HKD', label: 'HKD — Hong Kong Dollar (HK$)' },
  { code: 'SGD', label: 'SGD — Singapore Dollar (S$)' },
  { code: 'INR', label: 'INR — Indian Rupee (₹)' },
  { code: 'PKR', label: 'PKR — Pakistani Rupee (Rs)' },
  { code: 'BDT', label: 'BDT — Bangladeshi Taka (৳)' },
  { code: 'AED', label: 'AED — UAE Dirham (AED)' },
  { code: 'SAR', label: 'SAR — Saudi Riyal (SAR)' },
  { code: 'QAR', label: 'QAR — Qatari Riyal (QAR)' },
  { code: 'KWD', label: 'KWD — Kuwaiti Dinar (KWD)' },
  { code: 'BHD', label: 'BHD — Bahraini Dinar (BHD)' },
  { code: 'OMR', label: 'OMR — Omani Rial (OMR)' },
  { code: 'MYR', label: 'MYR — Malaysian Ringgit (RM)' },
  { code: 'THB', label: 'THB — Thai Baht (฿)' },
  { code: 'IDR', label: 'IDR — Indonesian Rupiah (Rp)' },
  { code: 'PHP', label: 'PHP — Philippine Peso (₱)' },
  { code: 'KRW', label: 'KRW — South Korean Won (₩)' },
  { code: 'TRY', label: 'TRY — Turkish Lira (₺)' },
  { code: 'ZAR', label: 'ZAR — South African Rand (R)' },
  { code: 'NGN', label: 'NGN — Nigerian Naira (₦)' },
  { code: 'EGP', label: 'EGP — Egyptian Pound (E£)' },
  { code: 'BRL', label: 'BRL — Brazilian Real (R$)' },
  { code: 'MXN', label: 'MXN — Mexican Peso (MX$)' },
  { code: 'SEK', label: 'SEK — Swedish Krona (kr)' },
  { code: 'NOK', label: 'NOK — Norwegian Krone (kr)' },
  { code: 'DKK', label: 'DKK — Danish Krone (kr)' },
  { code: 'PLN', label: 'PLN — Polish Złoty (zł)' },
] as const;

export interface TransactionRecord {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  kind: TransactionKind;
  category: string;
  date: string; // YYYY-MM-DD
  note: string | null;
  created_at: string;
}

export interface TransactionInput {
  title: string;
  amount: number;
  kind: TransactionKind;
  category: string;
  date: string; // YYYY-MM-DD
  note?: string | null;
}

export interface BudgetRecord {
  id: string;
  user_id: string;
  category: string;
  monthly_limit: number;
  month: string; // YYYY-MM
  created_at: string;
}

export interface BudgetInput {
  category: string;
  monthly_limit: number;
  month: string; // YYYY-MM
}

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  currency: string;
  monthly_savings_goal: number | null;
  created_at: string;
}

export type BudgetStatus = 'Normal' | 'Warning' | 'Exceeded';

export interface BudgetUtilisationItem {
  budget: BudgetRecord;
  spent: number;
  remaining: number;
  utilisationPercent: number;
  status: BudgetStatus;
}

export type AnalyticsRangePreset =
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'custom';

export type TransactionSortField =
  | 'date_desc'
  | 'date_asc'
  | 'amount_desc'
  | 'amount_asc'
  | 'title_asc';

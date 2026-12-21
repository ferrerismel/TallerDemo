import { format, parseISO, isValid } from 'date-fns';
import { es, enUS } from 'date-fns/locale';
import type { CurrencyCode, LanguageCode } from '../models/types';

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'EUR',
  lang: LanguageCode = 'es'
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'es-ES', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatCurrencyCompact(
  amount: number,
  currency: CurrencyCode = 'EUR',
  lang: LanguageCode = 'es'
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'es-ES', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDate(
  dateStr?: string,
  pattern = 'dd MMM yyyy',
  lang: LanguageCode = 'es'
): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, pattern, { locale: lang === 'en' ? enUS : es });
}

export function formatDateTime(dateStr?: string, lang: LanguageCode = 'es'): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, 'dd MMM yyyy · HH:mm', { locale: lang === 'en' ? enUS : es });
}

export function formatNumber(n: number, lang: LanguageCode = 'es'): string {
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'es-ES').format(
    Number.isFinite(n) ? n : 0
  );
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | undefined | null)[][]
) {
  const escape = (val: string | number | undefined | null) => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getInitials(nombre: string, apellidos = ''): string {
  const first = nombre.trim().charAt(0).toUpperCase();
  const second = apellidos.trim().charAt(0).toUpperCase() || nombre.trim().charAt(1).toUpperCase();
  return `${first}${second}`;
}

export function toInputDate(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

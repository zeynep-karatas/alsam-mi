import { SourcePlatform } from '../types/favorite';

export const COLORS = {
  primary: '#F27A1A', // Trendyol-inspired vibrant orange
  primarySoft: '#FFF3E8',
  bg: '#F5F5F7',
  card: '#FFFFFF',
  text: '#1F2937',
  textMuted: '#6B7280',
  border: '#E5E7EB',
  success: '#059669',
  successSoft: '#ECFDF5',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  warning: '#D97706',
  warningSoft: '#FFFBEB',
};

export function formatPrice(value: number | null, currency = 'TRY'): string {
  if (value === null || !Number.isFinite(value)) return 'Fiyat yok';
  const symbol = currency === 'TRY' ? '₺' : `${currency} `;
  return `${symbol}${value.toLocaleString('tr-TR', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function parseTurkishPriceInput(raw: string): number | null {
  let cleaned = raw.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return null;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  if (lastComma > -1 && lastDot > -1) {
    cleaned =
      lastComma > lastDot
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(/,/g, '');
  } else if (lastComma > -1) {
    const decimals = cleaned.length - lastComma - 1;
    cleaned = decimals <= 2 ? cleaned.replace(',', '.') : cleaned.replace(/,/g, '');
  } else if (lastDot > -1 && cleaned.length - lastDot - 1 === 3) {
    cleaned = cleaned.replace(/\./g, '');
  }

  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : null;
}

export function getDiscountPercent(
  referencePrice: number | null,
  currentPrice: number | null
): number | null {
  if (
    referencePrice === null ||
    currentPrice === null ||
    referencePrice <= 0 ||
    currentPrice >= referencePrice
  ) {
    return null;
  }
  return Math.round(((referencePrice - currentPrice) / referencePrice) * 100);
}

export function formatRelativeTime(isoDate: string | null): string {
  if (!isoDate) return 'Henüz kontrol edilmedi';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (diffMs < 0) return 'Az önce';
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Az önce';
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} gün önce`;
  return new Date(isoDate).toLocaleDateString('tr-TR');
}

const PLATFORM_BADGES: Record<SourcePlatform, { bg: string; fg: string }> = {
  trendyol: { bg: '#FFF1E6', fg: '#D95E00' },
  instagram: { bg: '#FCE7F3', fg: '#BE185D' },
  tiktok: { bg: '#F3F4F6', fg: '#111827' },
  hepsiburada: { bg: '#FFEDD5', fg: '#C2410C' },
  amazon: { bg: '#FEF3C7', fg: '#B45309' },
  zara: { bg: '#F3F4F6', fg: '#111827' },
  mango: { bg: '#F3F4F6', fg: '#1F2937' },
  web: { bg: '#EEF2FF', fg: '#4338CA' },
};

export function getSourceBadgeStyle(platform: SourcePlatform) {
  return PLATFORM_BADGES[platform] ?? PLATFORM_BADGES.web;
}

export function extractFirstUrl(rawText: string): string | null {
  const match = rawText.match(/https?:\/\/[^\s"'<>]+/i);
  if (!match) return null;
  return match[0].replace(/[),.;!?]+$/, '');
}

export function detectSourceFromUrl(urlString: string): {
  sourcePlatform: SourcePlatform;
  sourceName: string;
} {
  try {
    const hostname = new URL(urlString).hostname.replace(/^www\./i, '').toLowerCase();
    if (/(^|\.)(trendyol\.com|ty\.gl)$/i.test(hostname)) {
      return { sourcePlatform: 'trendyol', sourceName: 'Trendyol' };
    }
    if (/(^|\.)(instagram\.com|instagr\.am)$/i.test(hostname)) {
      return { sourcePlatform: 'instagram', sourceName: 'Instagram' };
    }
    if (/(^|\.)(tiktok\.com|vm\.tiktok\.com)$/i.test(hostname)) {
      return { sourcePlatform: 'tiktok', sourceName: 'TikTok' };
    }
    if (/(^|\.)(hepsiburada\.com|app\.hb\.biz)$/i.test(hostname)) {
      return { sourcePlatform: 'hepsiburada', sourceName: 'Hepsiburada' };
    }
    if (/(^|\.)(amazon\.com\.tr|amazon\.com|amzn\.to|amzn\.eu)$/i.test(hostname)) {
      return { sourcePlatform: 'amazon', sourceName: 'Amazon' };
    }
    if (/(^|\.)zara\.com$/i.test(hostname)) {
      return { sourcePlatform: 'zara', sourceName: 'Zara' };
    }
    if (/(^|\.)mango\.com$/i.test(hostname)) {
      return { sourcePlatform: 'mango', sourceName: 'Mango' };
    }
    const base = hostname.split('.')[0] || 'Web';
    return {
      sourcePlatform: 'web',
      sourceName: base.charAt(0).toUpperCase() + base.slice(1),
    };
  } catch {
    return { sourcePlatform: 'web', sourceName: 'Web' };
  }
}

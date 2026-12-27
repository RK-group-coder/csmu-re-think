import { CategoryId } from '../types';

export interface ExpiryCheckResult {
  hasExpiry: boolean;
  isExpired: boolean;
  isExpiringSoon: boolean; // <= 30 days
  daysLeft: number;
  badgeText: string;
}

export function getExpiryStatus(expiryDate?: string): ExpiryCheckResult {
  if (!expiryDate) {
    return {
      hasExpiry: false,
      isExpired: false,
      isExpiringSoon: false,
      daysLeft: 999,
      badgeText: '',
    };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(`${expiryDate}T00:00:00`);
  const diffMs = target.getTime() - today.getTime();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return {
      hasExpiry: true,
      isExpired: true,
      isExpiringSoon: false,
      daysLeft,
      badgeText: `已過期 (${expiryDate})・禁止上架`,
    };
  }

  if (daysLeft <= 30) {
    return {
      hasExpiry: true,
      isExpired: false,
      isExpiringSoon: true,
      daysLeft,
      badgeText: `僅剩 ${daysLeft} 天 (${expiryDate})`,
    };
  }

  return {
    hasExpiry: true,
    isExpired: false,
    isExpiringSoon: false,
    daysLeft,
    badgeText: `效期至 ${expiryDate}`,
  };
}

export function isExpiryMandatory(_category: Exclude<CategoryId, 'all'>, _subCategory: string): boolean {
  return false;
}

export function detectExternalLinkOrRisk(text: string): {
  hasUrl: boolean;
  hasScamKeyword: boolean;
  warningMessage: string;
} {
  const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9-]+\.(com|tw|net|org|me|io|cc)(\/[^\s]*)?)/i;
  const scamKeywords = ['點數卡', '賣貨便', '實名認證', '帳戶凍結', '托運單', '金流驗證', '加賴', 'line id'];

  const hasUrl = urlRegex.test(text);
  const matchedScam = scamKeywords.find((kw) => text.toLowerCase().includes(kw));

  if (hasUrl || matchedScam) {
    return {
      hasUrl,
      hasScamKeyword: Boolean(matchedScam),
      warningMessage: hasUrl
        ? '偵測到外部連結 (URL)！請勿點擊不明外部賣場、假冒實名認證或點數卡連結。建議於正心樓、誠愛樓或杏樓當面交易。'
        : `偵測到高風險關鍵字「${matchedScam}」！本平台無內建金流，請勿脫離站內私訊或進行外部匯款。`,
    };
  }

  return {
    hasUrl: false,
    hasScamKeyword: false,
    warningMessage: '',
  };
}

export function formatPrice(price: number): string {
  if (price === 0) return '免費贈與 $0';
  return `NT$ ${price.toLocaleString('zh-TW')}`;
}

export function formatDeptGrade(department?: string): string {
  if (!department) return '';
  return department
    .replace(/^[^・｜]+學院[・｜]\s*/, '')
    .replace(/^行政單位[・｜]\s*/, '')
    .trim();
}

export function getUserRatingStats(user?: {
  reviews?: Array<{ rating: number }>;
}): { count: number; avg: number } {
  const list = user?.reviews || [];
  if (list.length === 0) return { count: 0, avg: 0 };
  const sum = list.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  return {
    count: list.length,
    avg: Number((sum / list.length).toFixed(1)),
  };
}


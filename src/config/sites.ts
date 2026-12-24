export interface SiteConfig {
  siteId: string;
  subdomain: string;
  siteName: string;
  areaTag: string;
  campusLabel: string;
  adminPath: string;
  defaultMeetupLocations: string[];
}

/**
 * 全台各校分站設定表
 * 未來每新增一所大學，只需在此陣列多加一筆設定並於 Cloudflare + Vercel 綁定子網域即可。
 */
export const CAMPUS_SITES: SiteConfig[] = [
  {
    siteId: 'daqing',
    subdomain: 'daqing',
    siteName: '大慶拾物所',
    areaTag: '中山醫生活圈',
    campusLabel: '大慶拾物所 - 中山醫生活圈',
    adminPath: '/qkxmvrptwz',
    defaultMeetupLocations: ['正心樓門口', '旋轉階梯旁', '中山醫美食生活廣場'],
  },
];

/**
 * 品牌創辦人專用「全台總後台（跨所有學校）」10 碼亂碼路徑
 */
export const SUPER_ADMIN_PATH = '/zhfnbxkgwy';

export function resolveCurrentSite(): SiteConfig {
  if (typeof window === 'undefined') return CAMPUS_SITES[0];

  const params = new URLSearchParams(window.location.search);
  const querySite = params.get('site')?.toLowerCase().trim();
  if (querySite) {
    const matchedByQuery = CAMPUS_SITES.find((s) => s.siteId === querySite);
    if (matchedByQuery) return matchedByQuery;
  }

  const host = window.location.hostname.toLowerCase();
  const matchedByHost = CAMPUS_SITES.find(
    (s) => host === `${s.subdomain}.pickertw.com` || host.startsWith(`${s.subdomain}.`)
  );
  return matchedByHost || CAMPUS_SITES[0];
}

export type RouteMode = 'storefront' | 'site_admin' | 'super_admin';

export function resolveRouteMode(site: SiteConfig): RouteMode {
  if (typeof window === 'undefined') return 'storefront';
  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();

  // 全台跨校總後台僅允許主官網 (pickertw.com / www.pickertw.com) 或本地開發環境開啟，
  // 各校分站子網域（如 daqing.pickertw.com）一律不開放總後台路徑。
  const isMainDomainOrLocal =
    host === 'pickertw.com' ||
    host === 'www.pickertw.com' ||
    host === 'localhost' ||
    host === '127.0.0.1';

  if (
    isMainDomainOrLocal &&
    (path === SUPER_ADMIN_PATH ||
      path.startsWith(`${SUPER_ADMIN_PATH}/`) ||
      hash === `#${SUPER_ADMIN_PATH}`)
  ) {
    return 'super_admin';
  }

  const adminPath = site.adminPath.toLowerCase();
  if (
    path === adminPath ||
    path.startsWith(`${adminPath}/`) ||
    hash === `#${adminPath}`
  ) {
    return 'site_admin';
  }

  return 'storefront';
}


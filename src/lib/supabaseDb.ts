import { supabase } from './supabase';
import {
  AnnouncementBanner,
  ChatThread,
  EmailNotificationLog,
  KeywordSubscription,
  Product,
  ReportCase,
  UserProfile,
  WantedPost,
} from '../types';

type RowRecord = Record<string, unknown>;

// ==================== Mappers: Domain <-> SQL Row ====================

export const userToRow = (u: UserProfile): RowRecord => ({
  id: u.id,
  name: u.name,
  nickname: u.nickname,
  email: u.email,
  department: u.department,
  grade: u.grade,
  bio: u.bio ?? null,
  student_id_masked: u.studentIdMasked,
  avatar: u.avatar,
  is_google_verified: u.isGoogleVerified,
  is_admin: Boolean(u.isAdmin),
  badges: u.badges,
  rating_avg: u.ratingAvg,
  rating_count: u.ratingCount,
  reviews: u.reviews,
  account_status: u.accountStatus,
  warning_note: u.warningNote ?? null,
  preferred_locations: u.preferredLocations,
  joined_at: u.joinedAt,
  updated_at: new Date().toISOString(),
});

export const rowToUser = (r: RowRecord): UserProfile => ({
  id: String(r.id),
  name: String(r.name ?? ''),
  nickname: String(r.nickname ?? ''),
  email: String(r.email ?? ''),
  department: String(r.department ?? ''),
  grade: String(r.grade ?? ''),
  bio: r.bio ? String(r.bio) : undefined,
  studentIdMasked: String(r.student_id_masked ?? ''),
  avatar: String(r.avatar ?? ''),
  isGoogleVerified: Boolean(r.is_google_verified),
  isAdmin: Boolean(r.is_admin),
  badges: Array.isArray(r.badges) ? (r.badges as string[]) : [],
  ratingAvg: Number(r.rating_avg ?? 0),
  ratingCount: Number(r.rating_count ?? 0),
  reviews: Array.isArray(r.reviews) ? (r.reviews as UserProfile['reviews']) : [],
  accountStatus: (r.account_status as UserProfile['accountStatus']) || '正常',
  warningNote: r.warning_note ? String(r.warning_note) : undefined,
  preferredLocations: Array.isArray(r.preferred_locations)
    ? (r.preferred_locations as string[])
    : [],
  joinedAt: String(r.joined_at ?? ''),
});

export const productToRow = (p: Product): RowRecord => ({
  id: p.id,
  seller_id: p.sellerId,
  title: p.title,
  description: p.description,
  images: p.images,
  original_price: p.originalPrice ?? null,
  price: p.price,
  negotiable: p.negotiable,
  condition: p.condition,
  quantity: p.quantity,
  category: p.category,
  sub_category: p.subCategory,
  status: p.status,
  reserved_for_user_id: p.reservedForUserId ?? null,
  sold_to_user_id: p.soldToUserId ?? null,
  meetup_locations: p.meetupLocations,
  is_urgent: Boolean(p.isUrgent),
  urgent_reason: p.urgentReason ?? null,
  urgent_deadline: p.urgentDeadline ?? null,
  created_at: p.createdAt,
  likes: p.likes,
  liked_by_me: Boolean(p.likedByMe),
  qa_list: p.qaList,
  college: p.college ?? null,
  department: p.department ?? null,
  course_name: p.courseName ?? null,
  publish_year_edition: p.publishYearEdition ?? null,
  isbn: p.isbn ?? null,
  author: p.author ?? null,
  is_book_crossing: Boolean(p.isBookCrossing),
  expiry_date: p.expiryDate ?? null,
  updated_at: new Date().toISOString(),
});

export const rowToProduct = (r: RowRecord): Product => ({
  id: String(r.id),
  sellerId: String(r.seller_id ?? ''),
  title: String(r.title ?? ''),
  description: String(r.description ?? ''),
  images: Array.isArray(r.images) ? (r.images as string[]) : [],
  originalPrice: r.original_price != null ? Number(r.original_price) : undefined,
  price: Number(r.price ?? 0),
  negotiable: Boolean(r.negotiable),
  condition: (r.condition as Product['condition']) || '九成新',
  quantity: Number(r.quantity ?? 1),
  category: (r.category as Product['category']) || 'textbook',
  subCategory: String(r.sub_category ?? ''),
  status: (r.status as Product['status']) || '上架中',
  reservedForUserId: r.reserved_for_user_id ? String(r.reserved_for_user_id) : undefined,
  soldToUserId: r.sold_to_user_id ? String(r.sold_to_user_id) : undefined,
  meetupLocations: Array.isArray(r.meetup_locations)
    ? (r.meetup_locations as string[])
    : [],
  isUrgent: Boolean(r.is_urgent),
  urgentReason: r.urgent_reason ? String(r.urgent_reason) : undefined,
  urgentDeadline: r.urgent_deadline ? String(r.urgent_deadline) : undefined,
  createdAt: String(r.created_at ?? ''),
  likes: Number(r.likes ?? 0),
  likedByMe: Boolean(r.liked_by_me),
  qaList: Array.isArray(r.qa_list) ? (r.qa_list as Product['qaList']) : [],
  college: r.college ? String(r.college) : undefined,
  department: r.department ? String(r.department) : undefined,
  courseName: r.course_name ? String(r.course_name) : undefined,
  publishYearEdition: r.publish_year_edition ? String(r.publish_year_edition) : undefined,
  isbn: r.isbn ? String(r.isbn) : undefined,
  author: r.author ? String(r.author) : undefined,
  isBookCrossing: Boolean(r.is_book_crossing),
  expiryDate: r.expiry_date ? String(r.expiry_date) : undefined,
});

export const chatToRow = (c: ChatThread): RowRecord => ({
  id: c.id,
  product_id: c.productId,
  buyer_id: c.buyerId,
  seller_id: c.sellerId,
  updated_at: c.updatedAt,
  unread_count: c.unreadCount,
  messages: c.messages,
  buyer_reviewed: Boolean(c.buyerReviewed),
  seller_reviewed: Boolean(c.sellerReviewed),
  synced_at: new Date().toISOString(),
});

export const rowToChat = (r: RowRecord): ChatThread => ({
  id: String(r.id),
  productId: String(r.product_id ?? ''),
  buyerId: String(r.buyer_id ?? ''),
  sellerId: String(r.seller_id ?? ''),
  updatedAt: String(r.updated_at ?? ''),
  unreadCount: Number(r.unread_count ?? 0),
  messages: Array.isArray(r.messages) ? (r.messages as ChatThread['messages']) : [],
  buyerReviewed: Boolean(r.buyer_reviewed),
  sellerReviewed: Boolean(r.seller_reviewed),
});

export const wantedToRow = (w: WantedPost): RowRecord => ({
  id: w.id,
  requester_id: w.requesterId,
  requester_name: w.requesterName,
  requester_dept: w.requesterDept,
  title: w.title,
  category: w.category,
  sub_category: w.subCategory,
  course_or_spec: w.courseOrSpec ?? null,
  budget_text: w.budgetText,
  preferred_condition: w.preferredCondition,
  preferred_location: w.preferredLocation,
  description: w.description,
  created_at: w.createdAt,
  expires_at: w.expiresAt,
  email_notify: w.emailNotify,
  status: w.status,
  responses_count: w.responsesCount,
  updated_at: new Date().toISOString(),
});

export const rowToWanted = (r: RowRecord): WantedPost => ({
  id: String(r.id),
  requesterId: String(r.requester_id ?? ''),
  requesterName: String(r.requester_name ?? ''),
  requesterDept: String(r.requester_dept ?? ''),
  title: String(r.title ?? ''),
  category: (r.category as WantedPost['category']) || 'textbook',
  subCategory: String(r.sub_category ?? ''),
  courseOrSpec: r.course_or_spec ? String(r.course_or_spec) : undefined,
  budgetText: String(r.budget_text ?? ''),
  preferredCondition: String(r.preferred_condition ?? ''),
  preferredLocation: String(r.preferred_location ?? ''),
  description: String(r.description ?? ''),
  createdAt: String(r.created_at ?? ''),
  expiresAt: String(r.expires_at ?? '不限期'),
  emailNotify: Boolean(r.email_notify),
  status: (r.status as WantedPost['status']) || '徵求中',
  responsesCount: Number(r.responses_count ?? 0),
});

export const subToRow = (s: KeywordSubscription): RowRecord => ({
  id: s.id,
  keyword: s.keyword,
  category_filter: s.categoryFilter,
  email: s.email,
  created_at: s.createdAt,
  matched_product_ids: s.matchedProductIds,
  updated_at: new Date().toISOString(),
});

export const rowToSub = (r: RowRecord): KeywordSubscription => ({
  id: String(r.id),
  keyword: String(r.keyword ?? ''),
  categoryFilter: String(r.category_filter ?? '全部分類'),
  email: String(r.email ?? ''),
  createdAt: String(r.created_at ?? ''),
  matchedProductIds: Array.isArray(r.matched_product_ids)
    ? (r.matched_product_ids as string[])
    : [],
});

export const emailLogToRow = (e: EmailNotificationLog): RowRecord => ({
  id: e.id,
  to_email: e.toEmail,
  subject: e.subject,
  keyword: e.keyword,
  product_id: e.productId,
  product_title: e.productTitle,
  product_price: e.productPrice,
  sent_at: e.sentAt,
  read: e.read,
  updated_at: new Date().toISOString(),
});

export const rowToEmailLog = (r: RowRecord): EmailNotificationLog => ({
  id: String(r.id),
  toEmail: String(r.to_email ?? ''),
  subject: String(r.subject ?? ''),
  keyword: String(r.keyword ?? ''),
  productId: String(r.product_id ?? ''),
  productTitle: String(r.product_title ?? ''),
  productPrice: Number(r.product_price ?? 0),
  sentAt: String(r.sent_at ?? ''),
  read: Boolean(r.read),
});

export const reportToRow = (r: ReportCase): RowRecord => ({
  id: r.id,
  target_type: r.targetType,
  product_id: r.productId ?? null,
  product_title: r.productTitle,
  reported_user_id: r.reportedUserId,
  reported_user_name: r.reportedUserName,
  reporter_name: r.reporterName,
  reason: r.reason,
  description: r.description,
  created_at: r.createdAt,
  status: r.status,
  updated_at: new Date().toISOString(),
});

export const rowToReport = (r: RowRecord): ReportCase => ({
  id: String(r.id),
  targetType: (r.target_type as ReportCase['targetType']) || '商品檢舉',
  productId: r.product_id ? String(r.product_id) : undefined,
  productTitle: String(r.product_title ?? ''),
  reportedUserId: String(r.reported_user_id ?? ''),
  reportedUserName: String(r.reported_user_name ?? ''),
  reporterName: String(r.reporter_name ?? ''),
  reason: (r.reason as ReportCase['reason']) || '其他',
  description: String(r.description ?? ''),
  createdAt: String(r.created_at ?? ''),
  status: (r.status as ReportCase['status']) || '待審核',
});

export const announcementToRow = (a: AnnouncementBanner): RowRecord => ({
  id: a.id,
  tag: a.tag,
  title: a.title,
  summary: a.imageUrl ? a.imageUrl : a.summary,
  meta_info: a.metaInfo,
  cta_label: a.imageUrl ? a.linkUrl || '' : a.ctaLabel,
  action_type: a.imageUrl ? 'image_banner' : a.actionType,
  theme: a.theme,
  updated_at: new Date().toISOString(),
});

export const rowToAnnouncement = (r: RowRecord): AnnouncementBanner => {
  const actionType = (r.action_type as AnnouncementBanner['actionType']) || 'open_safety_modal';
  const isImageBanner = actionType === 'image_banner';
  return {
    id: String(r.id),
    tag: (r.tag as AnnouncementBanner['tag']) || '全站廣播',
    title: String(r.title ?? ''),
    summary: String(r.summary ?? ''),
    metaInfo: String(r.meta_info ?? ''),
    ctaLabel: String(r.cta_label ?? ''),
    actionType,
    theme: (r.theme as AnnouncementBanner['theme']) || 'forest',
    imageUrl: isImageBanner ? String(r.summary ?? '') : undefined,
    linkUrl: isImageBanner && r.cta_label ? String(r.cta_label) : undefined,
  };
};

// ==================== Table Fetch / Seed / Diff Sync ====================

export async function fetchOrSeedTable<T extends { id: string }>(
  table: string,
  defaults: T[],
  fromRow: (r: RowRecord) => T,
  toRow: (item: T) => RowRecord,
  siteId?: string
): Promise<T[] | null> {
  if (!supabase) return null;
  let query = supabase.from(table).select('*');
  if (siteId) {
    query = query.eq('site_id', siteId);
  }
  const { data, error } = await query;
  if (error) {
    console.error(`Supabase fetch error (${table}):`, error.message);
    return null;
  }
  if (data && data.length > 0) {
    return (data as RowRecord[]).map(fromRow);
  }
  // Only seed initial demo data on the primary 'daqing' site when empty
  if (siteId === 'daqing' && defaults.length > 0) {
    const rows = defaults.map((item) => ({ ...toRow(item), site_id: siteId }));
    const { error: seedErr } = await supabase
      .from(table)
      .upsert(rows, { onConflict: 'id' });
    if (seedErr) {
      console.error(`Supabase seed error (${table}):`, seedErr.message);
    }
    return defaults;
  }
  return [];
}

export async function syncTableCollection<T extends { id: string }>(
  table: string,
  prevItems: T[],
  nextItems: T[],
  toRow: (item: T) => RowRecord,
  siteId?: string
): Promise<void> {
  if (!supabase) return;

  const prevMap = new Map(prevItems.map((item) => [item.id, JSON.stringify(item)]));
  const nextIds = new Set(nextItems.map((item) => item.id));

  const changedOrNew = nextItems.filter(
    (item) => prevMap.get(item.id) !== JSON.stringify(item)
  );
  const deletedIds = prevItems
    .filter((item) => !nextIds.has(item.id))
    .map((item) => item.id);

  if (changedOrNew.length > 0) {
    const rows = changedOrNew.map((item) =>
      siteId ? { ...toRow(item), site_id: siteId } : toRow(item)
    );
    const { error } = await supabase
      .from(table)
      .upsert(rows, { onConflict: 'id' });
    if (error) {
      console.error(`Supabase upsert error (${table}):`, error.message);
    }
  }

  if (deletedIds.length > 0) {
    let delQuery = supabase.from(table).delete().in('id', deletedIds);
    if (siteId) {
      delQuery = delQuery.eq('site_id', siteId);
    }
    const { error } = await delQuery;
    if (error) {
      console.error(`Supabase delete error (${table}):`, error.message);
    }
  }
}


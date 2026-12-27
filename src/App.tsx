import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from './lib/supabase';
import { dispatchNotificationEmail } from './lib/emailApi';
import {
  CAMPUS_SITES,
  RouteMode,
  resolveCurrentSite,
  resolveRouteMode,
} from './config/sites';
import {
  announcementToRow,
  chatToRow,
  emailLogToRow,
  fetchOrSeedTable,
  productToRow,
  reportToRow,
  rowToAnnouncement,
  rowToChat,
  rowToEmailLog,
  rowToProduct,
  rowToReport,
  rowToSub,
  rowToUser,
  rowToWanted,
  subToRow,
  syncTableCollection,
  userToRow,
  wantedToRow,
} from './lib/supabaseDb';
import {
  Search,
  Plus,
  MessageSquare,
  Bell,
  ShieldCheck,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  ArrowUpDown,
  Flame,
  Sparkles,
  BookOpen,
  Laptop,
  Home,
  Ticket,
  Utensils,
  HeartHandshake,
  HelpCircle,
  User,
  LogOut,
  CheckCircle2,
  MapPin,
  Filter,
  RotateCcw,
  Barcode,
  Mail,
  Settings,
  ExternalLink,
  AlertTriangle,
  X,
  Package,
  Heart,
  Menu,
} from 'lucide-react';
import {
  AnnouncementBanner,
  CategoryId,
  ChatThread,
  EmailNotificationLog,
  ItemCondition,
  KeywordSubscription,
  ListingStatus,
  MeetupLocation,
  Product,
  ReportCase,
  ReportReason,
  ReviewItem,
  UserProfile,
  WantedPost,
} from './types';
import {
  CATEGORY_CONFIGS,
  CSMU_MEETUP_LOCATIONS,
  HOT_KEYWORDS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CHATS,
  INITIAL_EMAIL_LOGS,
  INITIAL_PRODUCTS,
  INITIAL_REPORTS,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_USERS,
  INITIAL_WANTED_POSTS,
} from './data/csmuData';
import { detectExternalLinkOrRisk, formatDeptGrade, formatPrice, getExpiryStatus } from './utils/helpers';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ListingFormModal } from './components/ListingFormModal';
import { ChatDrawerModal } from './components/ChatDrawerModal';
import {
  MutualReviewModal,
  ReportModal,
} from './components/ReviewAndReportModals';
import { LegalDocumentModal, LegalDocType } from './components/LegalDocumentModal';
import { UserProfileModal } from './components/UserProfileModal';
import { WantedBoardView } from './components/WantedBoardView';
import { PersonalCenterView } from './components/PersonalCenterView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminPasswordGate } from './components/AdminPasswordGate';

type MainView = 'home' | 'wanted' | 'personal';
type SortOption = 'random' | 'latest' | 'oldest' | 'price_asc' | 'price_desc' | 'most_liked';

function seededShuffleScore(id: string, seed: number): number {
  let h = seed ^ 0x9e3779b9;
  for (let i = 0; i < id.length; i += 1) {
    h = Math.imul(h ^ id.charCodeAt(i), 0x85ebca6b);
    h = (h ^ (h >>> 13)) >>> 0;
  }
  return h;
}

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function consolidateChatsByPartner(threads: ChatThread[], myId: string | null): ChatThread[] {
  if (!myId) return threads;
  const byPartner = new Map<string, ChatThread>();
  const others: ChatThread[] = [];

  for (const t of threads) {
    const involvesMe = t.buyerId === myId || t.sellerId === myId;
    if (!involvesMe) {
      others.push(t);
      continue;
    }
    const partnerId = t.buyerId === myId ? t.sellerId : t.buyerId;
    const existing = byPartner.get(partnerId);
    if (!existing) {
      byPartner.set(partnerId, t);
    } else {
      // Merge duplicate thread's messages into the primary thread (deduping by message id)
      const seenMsgIds = new Set<string>();
      const mergedMessages = [...t.messages, ...existing.messages].filter((m) => {
        if (seenMsgIds.has(m.id)) return false;
        seenMsgIds.add(m.id);
        return true;
      });
      byPartner.set(partnerId, {
        ...existing,
        unreadCount: existing.unreadCount + t.unreadCount,
        messages: mergedMessages,
      });
    }
  }

  return [...Array.from(byPartner.values()), ...others];
}

function getUserFavoriteIds(user: UserProfile | null): Set<string> {
  const favs = new Set<string>();
  if (!user) return favs;
  for (const entry of user.preferredLocations || []) {
    if (entry.startsWith('fav:')) {
      favs.add(entry.slice(4));
    }
  }
  return favs;
}

function getUserHiddenChatMap(user: UserProfile | null): Map<string, number> {
  const hidden = new Map<string, number>();
  if (!user) return hidden;
  for (const entry of user.preferredLocations || []) {
    if (entry.startsWith('hidechat:')) {
      const rest = entry.slice(9);
      const lastColon = rest.lastIndexOf(':');
      if (lastColon > 0) {
        const tid = rest.slice(0, lastColon);
        const count = Number(rest.slice(lastColon + 1));
        if (tid && Number.isFinite(count)) {
          hidden.set(tid, count);
        }
      }
    }
  }
  return hidden;
}

function isThreadUnreadForUser(t: ChatThread, userId: string | null): boolean {
  if (!userId || t.unreadCount <= 0 || t.messages.length === 0) return false;
  const lastMsg = t.messages[t.messages.length - 1];
  return Boolean(lastMsg && lastMsg.senderId !== userId);
}

const DELETED_USER_PLACEHOLDER: UserProfile = {
  id: 'deleted-user',
  name: '已註銷用戶',
  nickname: '已註銷用戶',
  email: '',
  studentIdMasked: '',
  department: '',
  grade: '',
  preferredLocations: [],
  avatar: '',
  isGoogleVerified: false,
  badges: [],
  ratingAvg: 0,
  ratingCount: 0,
  reviews: [],
  accountStatus: '正常',
  joinedAt: '',
};

function formatNowChatTime(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${min}`;
}

export function App() {
  const currentSite = useMemo(() => resolveCurrentSite(), []);
  const [routeMode, setRouteMode] = useState<RouteMode>(() =>
    resolveRouteMode(resolveCurrentSite())
  );
  const [hqSiteFilter, setHqSiteFilter] = useState<string>('all');

  const isSuperAdmin = routeMode === 'super_admin';
  const isAdminRoute = routeMode === 'site_admin' || routeMode === 'super_admin';
  const adminGateKey = isSuperAdmin ? 'hq' : currentSite.siteId;
  const [adminUnlockedTick, setAdminUnlockedTick] = useState(0);
  const isAdminUnlocked = useMemo(() => {
    void adminUnlockedTick;
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(`admin_unlocked_${adminGateKey}`) === '1';
  }, [adminGateKey, adminUnlockedTick]);
  const activeSyncSiteId = isSuperAdmin
    ? hqSiteFilter === 'all'
      ? undefined
      : hqSiteFilter
    : currentSite.siteId;

  // Core Data States (when Supabase is active, default to [] so demo items never flash before cloud hydration)
  const useCloud = Boolean(supabase);
  const [users, setUsers] = useState<UserProfile[]>(() =>
    loadStored('csmu_v2_users', useCloud ? [] : INITIAL_USERS)
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const stored = loadStored<string | null>('csmu_v2_currentUserId', null);
    // Never auto-login into legacy demo account 'u-me' without real Google OAuth
    return stored === 'u-me' ? null : stored;
  });
  const [products, setProducts] = useState<Product[]>(() =>
    loadStored('csmu_v2_products', useCloud ? [] : INITIAL_PRODUCTS)
  );
  const [chats, setChats] = useState<ChatThread[]>(() =>
    loadStored('csmu_v2_chats', useCloud ? [] : INITIAL_CHATS)
  );
  const [wantedPosts, setWantedPosts] = useState<WantedPost[]>(() =>
    loadStored('csmu_v2_wanted', useCloud ? [] : INITIAL_WANTED_POSTS)
  );
  const [subscriptions, setSubscriptions] = useState<KeywordSubscription[]>(
    () => loadStored('csmu_v2_subs', useCloud ? [] : INITIAL_SUBSCRIPTIONS)
  );
  const [emailLogs, setEmailLogs] = useState<EmailNotificationLog[]>(() =>
    loadStored('csmu_v2_emails', useCloud ? [] : INITIAL_EMAIL_LOGS)
  );
  const [reports, setReports] = useState<ReportCase[]>(() =>
    loadStored('csmu_v2_reports', useCloud ? [] : INITIAL_REPORTS)
  );
  const [announcements, setAnnouncements] = useState<AnnouncementBanner[]>(() =>
    loadStored('csmu_v2_announcements', useCloud ? [] : INITIAL_ANNOUNCEMENTS)
  );

  // Supabase Realtime Cloud Sync (8 Normalized Relational Tables)
  const isHydratedRef = useRef(false);
  const [isCloudHydrated, setIsCloudHydrated] = useState(!supabase);
  const prevSyncedRef = useRef<{
    users: UserProfile[];
    products: Product[];
    chats: ChatThread[];
    wantedPosts: WantedPost[];
    subscriptions: KeywordSubscription[];
    emailLogs: EmailNotificationLog[];
    reports: ReportCase[];
    announcements: AnnouncementBanner[];
  }>({
    users,
    products,
    chats,
    wantedPosts,
    subscriptions,
    emailLogs,
    reports,
    announcements,
  });

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let cancelled = false;

    const syncFromCloud = async () => {
      const [
        cloudUsers,
        cloudProducts,
        cloudChats,
        cloudWanted,
        cloudSubs,
        cloudEmails,
        cloudReports,
        cloudAnns,
      ] = await Promise.all([
        fetchOrSeedTable('users', INITIAL_USERS, rowToUser, userToRow, activeSyncSiteId),
        fetchOrSeedTable('products', INITIAL_PRODUCTS, rowToProduct, productToRow, activeSyncSiteId),
        fetchOrSeedTable('chats', INITIAL_CHATS, rowToChat, chatToRow, activeSyncSiteId),
        fetchOrSeedTable('wanted_posts', INITIAL_WANTED_POSTS, rowToWanted, wantedToRow, activeSyncSiteId),
        fetchOrSeedTable('subscriptions', INITIAL_SUBSCRIPTIONS, rowToSub, subToRow, activeSyncSiteId),
        fetchOrSeedTable('email_logs', INITIAL_EMAIL_LOGS, rowToEmailLog, emailLogToRow, activeSyncSiteId),
        fetchOrSeedTable('reports', INITIAL_REPORTS, rowToReport, reportToRow, activeSyncSiteId),
        fetchOrSeedTable('announcements', INITIAL_ANNOUNCEMENTS, rowToAnnouncement, announcementToRow, activeSyncSiteId),
      ]);

      if (cancelled) return;
      // Only enable cloud writes if at least one table fetched cleanly
      if (!cloudUsers && !cloudProducts) return;

      if (cloudUsers) {
        prevSyncedRef.current.users = cloudUsers;
        setUsers(cloudUsers);
      }
      if (cloudProducts) {
        prevSyncedRef.current.products = cloudProducts;
        setProducts(cloudProducts);
      }
      if (cloudChats) {
        prevSyncedRef.current.chats = cloudChats;
        setChats(cloudChats);
      }
      if (cloudWanted) {
        prevSyncedRef.current.wantedPosts = cloudWanted;
        setWantedPosts(cloudWanted);
      }
      if (cloudSubs) {
        prevSyncedRef.current.subscriptions = cloudSubs;
        setSubscriptions(cloudSubs);
      }
      if (cloudEmails) {
        prevSyncedRef.current.emailLogs = cloudEmails;
        setEmailLogs(cloudEmails);
      }
      if (cloudReports) {
        prevSyncedRef.current.reports = cloudReports;
        setReports(cloudReports);
      }
      if (cloudAnns) {
        prevSyncedRef.current.announcements = cloudAnns;
        setAnnouncements(cloudAnns);
      }

      isHydratedRef.current = true;
      setIsCloudHydrated(true);
    };

    syncFromCloud();

    const reloadSingleTable = async (table: string) => {
      let query = client.from(table).select('*');
      if (activeSyncSiteId) {
        query = query.eq('site_id', activeSyncSiteId);
      }
      const { data, error } = await query;
      if (cancelled || error || !data) return;
      const rows = data as Record<string, unknown>[];
      switch (table) {
        case 'users': {
          const parsed = rows.map(rowToUser);
          prevSyncedRef.current.users = parsed;
          setUsers(parsed);
          break;
        }
        case 'products': {
          const parsed = rows.map(rowToProduct);
          prevSyncedRef.current.products = parsed;
          setProducts(parsed);
          break;
        }
        case 'chats': {
          const parsed = rows.map(rowToChat);
          prevSyncedRef.current.chats = parsed;
          setChats(parsed);
          break;
        }
        case 'wanted_posts': {
          const parsed = rows.map(rowToWanted);
          prevSyncedRef.current.wantedPosts = parsed;
          setWantedPosts(parsed);
          break;
        }
        case 'subscriptions': {
          const parsed = rows.map(rowToSub);
          prevSyncedRef.current.subscriptions = parsed;
          setSubscriptions(parsed);
          break;
        }
        case 'email_logs': {
          const parsed = rows.map(rowToEmailLog);
          prevSyncedRef.current.emailLogs = parsed;
          setEmailLogs(parsed);
          break;
        }
        case 'reports': {
          const parsed = rows.map(rowToReport);
          prevSyncedRef.current.reports = parsed;
          setReports(parsed);
          break;
        }
        case 'announcements': {
          const parsed = rows.map(rowToAnnouncement);
          prevSyncedRef.current.announcements = parsed;
          setAnnouncements(parsed);
          break;
        }
      }
    };

    const channel = client.channel('csmu_relational_sync');
    const tables = [
      'users',
      'products',
      'chats',
      'wanted_posts',
      'subscriptions',
      'email_logs',
      'reports',
      'announcements',
    ];
    for (const tbl of tables) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: tbl },
        () => {
          reloadSingleTable(tbl);
        }
      );
    }
    channel.subscribe();

    return () => {
      cancelled = true;
      client.removeChannel(channel);
    };
  }, [activeSyncSiteId]);

  useEffect(() => {
    if (!supabase || !isHydratedRef.current) return;
    const prev = prevSyncedRef.current;

    void syncTableCollection('users', prev.users, users, userToRow, activeSyncSiteId);
    void syncTableCollection('products', prev.products, products, productToRow, activeSyncSiteId);
    void syncTableCollection('chats', prev.chats, chats, chatToRow, activeSyncSiteId);
    void syncTableCollection('wanted_posts', prev.wantedPosts, wantedPosts, wantedToRow, activeSyncSiteId);
    void syncTableCollection('subscriptions', prev.subscriptions, subscriptions, subToRow, activeSyncSiteId);
    void syncTableCollection('email_logs', prev.emailLogs, emailLogs, emailLogToRow, activeSyncSiteId);
    void syncTableCollection('reports', prev.reports, reports, reportToRow, activeSyncSiteId);
    void syncTableCollection('announcements', prev.announcements, announcements, announcementToRow, activeSyncSiteId);

    prevSyncedRef.current = {
      users,
      products,
      chats,
      wantedPosts,
      subscriptions,
      emailLogs,
      reports,
      announcements,
    };
  }, [users, products, chats, wantedPosts, subscriptions, emailLogs, reports, announcements, activeSyncSiteId]);

  // Google OAuth Onboarding State
  const [pendingGoogleUser, setPendingGoogleUser] = useState<{
    email: string;
    name: string;
    avatar: string;
  } | null>(null);
  const [onboardRole, setOnboardRole] = useState<'student' | 'external'>('student');
  const [onboardDept, setOnboardDept] = useState('醫學系');
  const [onboardGrade, setOnboardGrade] = useState('一年級');
  const [onboardNickname, setOnboardNickname] = useState('');

  const usersRef = useRef(users);
  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    const handleSession = (session: { user?: { email?: string; user_metadata?: Record<string, unknown> } } | null) => {
      const email = session?.user?.email;
      if (!email) {
        setCurrentUserId(null);
        setPendingGoogleUser(null);
        return;
      }
      const existing = usersRef.current.find(
        (u) => u.email.toLowerCase() === email.toLowerCase()
      );
      if (existing) {
        setCurrentUserId(existing.id);
        setPendingGoogleUser(null);
        setShowGoogleAuthModal(false);
        return;
      }
      const meta = session.user?.user_metadata || {};
      const fullName = String(meta.full_name || meta.name || email.split('@')[0]);
      setPendingGoogleUser((prev) => {
        if (prev && prev.email.toLowerCase() === email.toLowerCase()) return prev;
        setOnboardNickname(fullName);
        return {
          email,
          name: fullName,
          avatar: String(meta.avatar_url || ''),
        };
      });
      setShowGoogleAuthModal(false);
    };

    client.auth.getSession().then(({ data }) => handleSession(data.session));
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      handleSession(session);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // If cloud users finish loading after OAuth session resolves, auto-match existing user cleanly
  useEffect(() => {
    if (!pendingGoogleUser) return;
    const matched = users.find(
      (u) => u.email.toLowerCase() === pendingGoogleUser.email.toLowerCase()
    );
    if (matched) {
      setCurrentUserId(matched.id);
      setPendingGoogleUser(null);
      setShowGoogleAuthModal(false);
    }
  }, [users, pendingGoogleUser]);

  // Auto-unlist urgent items once urgentDeadline has passed, and auto-expire wanted posts
  useEffect(() => {
    const now = new Date();
    const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
    const hasExpiredUrgent = products.some(
      (p) =>
        p.isUrgent &&
        p.urgentDeadline &&
        p.urgentDeadline < todayYmd &&
        p.status === '上架中'
    );
    if (hasExpiredUrgent) {
      setProducts((prev) =>
        prev.map((p) =>
          p.isUrgent &&
          p.urgentDeadline &&
          p.urgentDeadline < todayYmd &&
          p.status === '上架中'
            ? { ...p, status: '已下架' }
            : p
        )
      );
    }

    const cutoffDate = new Date(now);
    cutoffDate.setDate(cutoffDate.getDate() - 3);
    const removeCutoffYmd = `${cutoffDate.getFullYear()}-${String(
      cutoffDate.getMonth() + 1
    ).padStart(2, '0')}-${String(cutoffDate.getDate()).padStart(2, '0')}`;

    const needsWantedUpdate = wantedPosts.some(
      (w) =>
        w.expiresAt &&
        w.expiresAt !== '不限期' &&
        (w.expiresAt < removeCutoffYmd ||
          (w.status === '徵求中' && w.expiresAt < todayYmd))
    );
    if (needsWantedUpdate) {
      setWantedPosts((prev) =>
        prev
          .filter(
            (w) =>
              !(
                w.expiresAt &&
                w.expiresAt !== '不限期' &&
                w.expiresAt < removeCutoffYmd
              )
          )
          .map((w) =>
            w.status === '徵求中' &&
            w.expiresAt &&
            w.expiresAt !== '不限期' &&
            w.expiresAt < todayYmd
              ? { ...w, status: '已過期' }
              : w
          )
      );
    }
  }, [products, wantedPosts]);

  useEffect(() => {
    try {
      localStorage.setItem('csmu_v2_users', JSON.stringify(users));
      localStorage.setItem('csmu_v2_currentUserId', JSON.stringify(currentUserId));
      localStorage.setItem('csmu_v2_products', JSON.stringify(products));
      localStorage.setItem('csmu_v2_chats', JSON.stringify(chats));
      localStorage.setItem('csmu_v2_wanted', JSON.stringify(wantedPosts));
      localStorage.setItem('csmu_v2_subs', JSON.stringify(subscriptions));
      localStorage.setItem('csmu_v2_emails', JSON.stringify(emailLogs));
      localStorage.setItem('csmu_v2_reports', JSON.stringify(reports));
      localStorage.setItem('csmu_v2_announcements', JSON.stringify(announcements));
    } catch {
      // ignore storage quota errors
    }
  }, [
    users,
    currentUserId,
    products,
    chats,
    wantedPosts,
    subscriptions,
    emailLogs,
    reports,
    announcements,
  ]);

  // Navigation & View States
  const [activeView, setActiveView] = useState<MainView>('home');
  const [personalTab, setPersonalTab] = useState<
    'listings' | 'favorites' | 'settings'
  >('listings');
  const [showAvatarMenu, setShowAvatarMenu] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // URL Routing for Campus Ambassador Admin & HQ Super Admin
  useEffect(() => {
    const handleLocationChange = () => {
      setRouteMode(resolveRouteMode(currentSite));
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, [currentSite]);

  const navigateTo = (path: string) => {
    try {
      window.history.pushState({}, '', path);
    } catch {
      window.location.hash = path.startsWith('/') ? '#' + path : path;
    }
    setRouteMode(resolveRouteMode(currentSite));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Carousel Banner Index
  const [bannerIdx, setBannerIdx] = useState(0);

  // Multi-Filter & Sort States (分類瀏覽頁多重篩選器 & 排序功能)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('all');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('全部');
  const [selectedCondition, setSelectedCondition] = useState<'全部' | ItemCondition>('全部');
  const [selectedLocation, setSelectedLocation] = useState<'全部' | MeetupLocation>('全部');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [onlyActiveStatus, setOnlyActiveStatus] = useState<boolean>(false);
  const [onlyNegotiable, setOnlyNegotiable] = useState<boolean>(false);
  const [onlyBookCrossingOrFree, setOnlyBookCrossingOrFree] = useState<boolean>(false);
  const [onlyUrgent, setOnlyUrgent] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('random');
  const [randomSeed] = useState<number>(() => Math.floor(Math.random() * 1_000_000_000));

  // Modals States
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showListingModal, setShowListingModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showChatModal, setShowChatModal] = useState(false);
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);
  const [chatInitialView, setChatInitialView] = useState<'list' | 'room'>('list');
  const [chatReturnProduct, setChatReturnProduct] = useState<Product | null>(null);
  const [pendingInquiryProduct, setPendingInquiryProduct] = useState<Product | null>(null);
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [inspectedUserTab, setInspectedUserTab] = useState<'selling' | 'sold' | 'reviews'>('selling');
  const [legalDocType, setLegalDocType] = useState<LegalDocType | null>(null);
  const [showMissionModal, setShowMissionModal] = useState(false);
  const [pendingUnlikeProduct, setPendingUnlikeProduct] = useState<Product | null>(null);
  const [pendingSoldProduct, setPendingSoldProduct] = useState<Product | null>(null);
  const [showGoogleAuthModal, setShowGoogleAuthModal] = useState(false);
  const [showNewsletterModal, setShowNewsletterModal] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');

  // Review & Report Modal States
  const [reviewModalState, setReviewModalState] = useState<{
    product?: Product;
    targetUser: UserProfile;
    threadId?: string;
  } | null>(null);

  const [reportModalState, setReportModalState] = useState<{
    targetType: ReportCase['targetType'];
    product?: Product;
    reportedUser?: UserProfile;
    reportedReview?: {
      review: ReviewItem;
      targetUser: UserProfile;
    };
  } | null>(null);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || null,
    [users, currentUserId]
  );

  const isCurrentUserSuspended = currentUser?.accountStatus === '已停權';

  // Mobile keyboard-dismiss viewport recovery:
  // Prevents iOS Safari / Messenger / LINE WKWebView from staying zoomed or shifted after closing keyboard.
  useEffect(() => {
    let timer: number | null = null;
    const handleFocusOut = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        const activeTag = active?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
          return;
        }
        window.scrollTo(window.scrollX, window.scrollY);
      }, 120);
    };
    document.addEventListener('focusout', handleFocusOut, true);
    return () => {
      document.removeEventListener('focusout', handleFocusOut, true);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // Lock background page scroll whenever a modal/drawer is open so mobile keyboard doesn't shift the page
  const hasAnyModalOpen = Boolean(
    selectedProduct ||
      showListingModal ||
      showChatModal ||
      inspectedUserId ||
      reviewModalState ||
      reportModalState ||
      legalDocType ||
      showMissionModal ||
      showAvatarMenu ||
      showGoogleAuthModal ||
      showNewsletterModal ||
      pendingUnlikeProduct ||
      pendingSoldProduct ||
      (pendingGoogleUser && isCloudHydrated)
  );

  useEffect(() => {
    if (!hasAnyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [hasAnyModalOpen]);

  const ensureNotSuspended = (actionLabel: string): boolean => {
    if (currentUser?.accountStatus === '已停權') {
      showToast(
        `⛔ 您的帳號目前已遭停權，無法${actionLabel}。${
          currentUser.warningNote ? `（事由：${currentUser.warningNote}）` : ''
        }`
      );
      return false;
    }
    return true;
  };

  const imageBanners = useMemo(
    () => announcements.filter((a) => Boolean(a.imageUrl)),
    [announcements]
  );

  // Auto-advance 16:9 image banner carousel every 6s
  useEffect(() => {
    if (imageBanners.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % imageBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [imageBanners.length]);

  // Per-user isolated favorites & soft-deleted chat rooms (stored in currentUser's own cloud row)
  const myFavoriteIds = useMemo(
    () => getUserFavoriteIds(currentUser),
    [currentUser]
  );

  // Snapshot of favorites used for 'random' priority sorting:
  // Captured on page load / reload / re-entering Home so tapping ♥ keeps the card in place mid-browse.
  const [sortFavoriteIds, setSortFavoriteIds] = useState<Set<string>>(() => new Set());
  const sortFavUserIdRef = useRef<string | null>(null);
  const prevActiveViewRef = useRef(activeView);

  useEffect(() => {
    if (!currentUser) {
      if (sortFavUserIdRef.current !== null) {
        sortFavUserIdRef.current = null;
        setSortFavoriteIds(new Set());
      }
      prevActiveViewRef.current = activeView;
      return;
    }

    const enteredHomeFromOtherView =
      activeView === 'home' && prevActiveViewRef.current !== 'home';
    prevActiveViewRef.current = activeView;

    if (
      (isCloudHydrated && sortFavUserIdRef.current !== currentUser.id) ||
      enteredHomeFromOtherView
    ) {
      sortFavUserIdRef.current = currentUser.id;
      setSortFavoriteIds(getUserFavoriteIds(currentUser));
    }
  }, [currentUser, isCloudHydrated, activeView]);

  const myHiddenChatMap = useMemo(
    () => getUserHiddenChatMap(currentUser),
    [currentUser]
  );

  const productsWithMyLikes = useMemo(
    () =>
      products.map((p) => ({
        ...p,
        likedByMe: myFavoriteIds.has(p.id),
      })),
    [products, myFavoriteIds]
  );

  // Keep selectedProduct synced when products update
  const liveSelectedProduct = useMemo(
    () =>
      selectedProduct
        ? productsWithMyLikes.find((p) => p.id === selectedProduct.id) || null
        : null,
    [productsWithMyLikes, selectedProduct]
  );

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    return productsWithMyLikes
      .filter((p) => {
        if (p.status === '已下架') return false;
        if (onlyActiveStatus && p.status !== '上架中') return false;
        if (onlyNegotiable && !p.negotiable) return false;
        if (onlyBookCrossingOrFree && p.price !== 0 && !p.isBookCrossing) return false;
        if (onlyUrgent && !p.isUrgent) return false;

        if (selectedCategory !== 'all' && p.category !== selectedCategory) {
          return false;
        }
        if (
          selectedSubCategory !== '全部' &&
          p.subCategory !== selectedSubCategory
        ) {
          return false;
        }
        if (selectedCondition !== '全部' && p.condition !== selectedCondition) {
          return false;
        }
        if (
          selectedLocation !== '全部' &&
          !p.meetupLocations.includes(selectedLocation)
        ) {
          return false;
        }
        if (minPrice !== '' && p.price < Number(minPrice)) {
          return false;
        }
        if (maxPrice !== '' && p.price > Number(maxPrice)) {
          return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const haystack = [
            p.title,
            p.description,
            p.subCategory,
            p.department || '',
            p.courseName || '',
            p.isbn || '',
            p.author || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const aFav = sortFavoriteIds.has(a.id);
        const bFav = sortFavoriteIds.has(b.id);
        const aSoldBottom = a.status === '已售出' && !aFav;
        const bSoldBottom = b.status === '已售出' && !bFav;
        if (aSoldBottom !== bSoldBottom) return aSoldBottom ? 1 : -1;

        if (sortBy === 'random') {
          const aTier = aFav ? 0 : a.isUrgent ? 1 : 2;
          const bTier = bFav ? 0 : b.isUrgent ? 1 : 2;
          if (aTier !== bTier) return aTier - bTier;
          return seededShuffleScore(a.id, randomSeed) - seededShuffleScore(b.id, randomSeed);
        }
        if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'most_liked') return b.likes - a.likes;
        // 'latest'
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [
    productsWithMyLikes,
    onlyActiveStatus,
    onlyNegotiable,
    onlyBookCrossingOrFree,
    onlyUrgent,
    selectedCategory,
    selectedSubCategory,
    selectedCondition,
    selectedLocation,
    minPrice,
    maxPrice,
    searchQuery,
    sortBy,
    randomSeed,
    sortFavoriteIds,
  ]);

  const urgentProducts = useMemo(
    () => productsWithMyLikes.filter((p) => p.isUrgent && p.status === '上架中'),
    [productsWithMyLikes]
  );

  // Only threads involving the logged-in user, strictly 1 thread per counterpart partner,
  // excluding threads soft-deleted by this user unless a newer message arrived after deletion
  const myChats = useMemo(() => {
    if (!currentUserId) return [];
    const mine = chats.filter(
      (t) => t.buyerId === currentUserId || t.sellerId === currentUserId
    );
    const consolidated = consolidateChatsByPartner(mine, currentUserId);
    return consolidated.filter((t) => {
      const hiddenAtCount = myHiddenChatMap.get(t.id);
      if (hiddenAtCount === undefined) return true;
      return t.messages.length > hiddenAtCount;
    });
  }, [chats, currentUserId, myHiddenChatMap]);

  const unreadChatCount = useMemo(
    () =>
      myChats.reduce(
        (acc, t) => acc + (isThreadUnreadForUser(t, currentUserId) ? t.unreadCount : 0),
        0
      ),
    [myChats, currentUserId]
  );

  // Helper to un-hide a soft-deleted chat thread for the current user
  const unhideChatForCurrentUser = (threadId: string) => {
    if (!currentUserId) return;
    const prefix = `hidechat:${threadId}:`;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== currentUserId) return u;
        const locs = u.preferredLocations || [];
        if (!locs.some((x) => x.startsWith(prefix))) return u;
        return {
          ...u,
          preferredLocations: locs.filter((x) => !x.startsWith(prefix)),
        };
      })
    );
  };

  // Handlers
  const handleToggleLike = (productId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) {
      setShowGoogleAuthModal(true);
      return;
    }
    const target = productsWithMyLikes.find((p) => p.id === productId);
    if (!target) return;

    // 取消愛心收藏時進行雙重確認，避免誤觸遺失追蹤清單
    if (target.likedByMe) {
      setPendingUnlikeProduct(target);
      return;
    }

    const favTag = `fav:${productId}`;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== currentUser.id) return u;
        const locs = u.preferredLocations || [];
        if (locs.includes(favTag)) return u;
        return { ...u, preferredLocations: [...locs, favTag] };
      })
    );
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, likes: p.likes + 1 } : p
      )
    );
  };

  const handleConfirmUnlike = () => {
    if (!pendingUnlikeProduct || !currentUser) return;
    const targetId = pendingUnlikeProduct.id;
    const favTag = `fav:${targetId}`;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== currentUser.id) return u;
        const locs = u.preferredLocations || [];
        return { ...u, preferredLocations: locs.filter((x) => x !== favTag) };
      })
    );
    setProducts((prev) =>
      prev.map((p) =>
        p.id === targetId
          ? { ...p, likes: Math.max(0, p.likes - 1) }
          : p
      )
    );
    setPendingUnlikeProduct(null);
    showToast('已從追蹤清單取消收藏');
  };

  const handleAddQuestion = (productId: string, questionText: string) => {
    if (!currentUser) {
      setShowGoogleAuthModal(true);
      return;
    }
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        return {
          ...p,
          qaList: [
            ...p.qaList,
            {
              id: `qa-${Date.now()}`,
              userId: currentUser.id,
              userNickname: currentUser.nickname,
              userDepartment: currentUser.department,
              question: questionText,
              askedAt: '剛剛',
            },
          ],
        };
      })
    );
    showToast('✓ 已發布公開提問，賣家將收到通知！');
  };

  const handleReplyQuestion = (
    productId: string,
    qaId: string,
    replyText: string
  ) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        return {
          ...p,
          qaList: p.qaList.map((qa) =>
            qa.id === qaId
              ? { ...qa, reply: replyText, repliedAt: '剛剛' }
              : qa
          ),
        };
      })
    );
    showToast('✓ 已回覆買家提問！');
  };

  const handleChangeProductStatus = (
    productId: string,
    newStatus: ListingStatus
  ) => {
    if (!currentUser) return;
    const targetProduct = products.find((p) => p.id === productId);
    if (!targetProduct || targetProduct.sellerId !== currentUser.id) return;

    // Irreversible lock: once sold, status can never be changed back
    if (targetProduct.status === '已售出') {
      showToast('「已售出」商品狀態已鎖定，無法再改回其他狀態。');
      return;
    }

    // Require double confirmation before permanently marking as sold (no buyer selection needed)
    if (newStatus === '已售出') {
      setPendingSoldProduct(targetProduct);
      return;
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, status: newStatus } : p
      )
    );
    showToast(`✓ 商品狀態已更新為「${newStatus}」`);
  };

  const handleConfirmMarkAsSold = () => {
    if (!currentUser || !pendingSoldProduct) return;
    const targetProduct = products.find((p) => p.id === pendingSoldProduct.id);
    setPendingSoldProduct(null);
    if (!targetProduct || targetProduct.sellerId !== currentUser.id) return;
    if (targetProduct.status === '已售出') return;

    setProducts((prev) =>
      prev.map((p) =>
        p.id === targetProduct.id ? { ...p, status: '已售出' } : p
      )
    );
    showToast('✓ 商品已標記為「已售出」（狀態已鎖定，無法復原）');
  };

  const handleSaveProduct = (
    productData: Omit<
      Product,
      'id' | 'sellerId' | 'createdAt' | 'likes' | 'qaList'
    >,
    editingId?: string
  ) => {
    if (!currentUser) return;
    if (!ensureNotSuspended(editingId ? '編輯商品' : '刊登商品')) return;

    if (editingId) {
      const existingProd = products.find((p) => p.id === editingId);
      if (!existingProd || existingProd.sellerId !== currentUser.id) return;
      if (existingProd.status === '已售出') {
        showToast('「已售出」商品無法再編輯內容或圖片。');
        setShowListingModal(false);
        setEditingProduct(null);
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === editingId ? { ...p, ...productData } : p))
      );
      showToast('✓ 已儲存商品變更！');
    } else {
      const newId = `p-${Date.now()}`;
      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const newProduct: Product = {
        ...productData,
        id: newId,
        sellerId: currentUser.id,
        createdAt: nowStr,
        likes: 0,
        likedByMe: false,
        qaList: [],
      };
      setProducts((prev) => [newProduct, ...prev]);
      showToast('✓ 商品已成功上架！');
    }

    setShowListingModal(false);
    setEditingProduct(null);
  };

  // Keep only 1 chat room per counterpart user (merge any legacy duplicate rooms whenever chats or user changes)
  useEffect(() => {
    if (!currentUserId) return;
    setChats((prev) => {
      const merged = consolidateChatsByPartner(prev, currentUserId);
      return merged.length === prev.length ? prev : merged;
    });
  }, [currentUserId, chats]);

  const pruneEmptyChatThreads = (keepThreadId?: string | null) => {
    if (!currentUserId) return;
    setChats((prev) => {
      const cleaned = prev.filter((t) => {
        const involvesMe = t.buyerId === currentUserId || t.sellerId === currentUserId;
        if (!involvesMe) return true; // Never touch other users' chat threads
        return t.messages.length > 0 || (keepThreadId && t.id === keepThreadId);
      });
      return cleaned.length === prev.length ? prev : cleaned;
    });
  };

  const handleStartChat = (product: Product) => {
    if (!currentUser) {
      setShowGoogleAuthModal(true);
      return;
    }
    if (!ensureNotSuspended('發起私訊')) return;

    // If viewing own product ("查看買家私訊紀錄"), open Chat List instead of self-chatting
    if (product.sellerId === currentUser.id) {
      pruneEmptyChatThreads(null);
      setChatInitialView('list');
      setChatReturnProduct(product);
      setPendingInquiryProduct(null);
      setActiveChatThreadId(null);
      setSelectedProduct(null);
      setShowChatModal(true);
      return;
    }

    const partnerId = product.sellerId;

    const existing = chats.find((t) => {
      const involvesMe = t.buyerId === currentUser.id || t.sellerId === currentUser.id;
      if (!involvesMe) return false;
      const otherId = t.buyerId === currentUser.id ? t.sellerId : t.buyerId;
      return otherId === partnerId;
    });

    if (existing) {
      unhideChatForCurrentUser(existing.id);
      const shouldClearUnread = isThreadUnreadForUser(existing, currentUser.id);
      setChats((prev) => {
        const updated: ChatThread = {
          ...existing,
          productId: product.id,
          unreadCount: shouldClearUnread ? 0 : existing.unreadCount,
        };
        return [updated, ...prev.filter((t) => t.id !== existing.id)];
      });
      setActiveChatThreadId(existing.id);
    } else {
      const newThread: ChatThread = {
        id: `chat-${Date.now()}`,
        productId: product.id,
        buyerId: currentUser.id,
        sellerId: partnerId,
        updatedAt: formatNowChatTime(),
        unreadCount: 0,
        messages: [],
      };
      setChats((prev) => [newThread, ...prev]);
      setActiveChatThreadId(newThread.id);
    }

    setChatInitialView('room');
    setChatReturnProduct(product);
    setPendingInquiryProduct(product);
    setSelectedProduct(null);
    setShowChatModal(true);
  };

  const handleSendMessage = (
    threadId: string,
    text: string,
    imageUrl?: string
  ) => {
    if (!currentUser) return;
    if (!ensureNotSuspended('傳送私訊')) return;
    const risk = detectExternalLinkOrRisk(text);
    unhideChatForCurrentUser(threadId);

    setChats((prev) => {
      const target = prev.find((t) => t.id === threadId);
      if (!target) return prev;
      const lastMsg = target.messages[target.messages.length - 1];
      const nextUnread =
        lastMsg && lastMsg.senderId === currentUser.id
          ? (target.unreadCount || 0) + 1
          : 1;
      const nowChatTime = formatNowChatTime();
      const updated: ChatThread = {
        ...target,
        updatedAt: nowChatTime,
        unreadCount: nextUnread,
        messages: [
          ...target.messages,
          {
            id: `m-${Date.now()}`,
            senderId: currentUser.id,
            text,
            imageUrl,
            timestamp: nowChatTime,
            hasExternalLinkWarning: risk.hasUrl || risk.hasScamKeyword,
          },
        ],
      };
      return [updated, ...prev.filter((t) => t.id !== threadId)];
    });
  };

  const handleSubmitReview = (
    targetUserId: string,
    productId: string,
    productTitle: string,
    rating: number,
    comment: string,
    tags: string[],
    role: '買家評價賣家' | '賣家評價買家' | '會員誠信評價',
    images: string[] = []
  ) => {
    if (!currentUser) return;
    if (!ensureNotSuspended('送出評價')) return;
    if (targetUserId === currentUser.id) return;
    const targetUser = users.find((u) => u.id === targetUserId);
    if (
      targetUser &&
      targetUser.reviews.some((r) => r.reviewerId === currentUser.id)
    ) {
      showToast('您已經評價過此帳號囉！（每個帳號僅限評論同一帳號一次）');
      return;
    }
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== targetUserId) return u;
        const nextReviews = [
          {
            id: `rev-${Date.now()}`,
            reviewerId: currentUser.id,
            reviewerName: currentUser.nickname,
            reviewerDept: formatDeptGrade(currentUser.department),
            role,
            productId,
            productTitle,
            rating,
            comment,
            images,
            tags,
            createdAt: new Date().toISOString().slice(0, 10),
          },
          ...u.reviews,
        ];
        const nextCount = nextReviews.length;
        const nextAvg =
          nextReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) / nextCount;
        return {
          ...u,
          ratingCount: nextCount,
          ratingAvg: Number(nextAvg.toFixed(1)),
          reviews: nextReviews,
        };
      })
    );
    showToast(`★ 已送出信用積分 ${rating} 分評價！已即時更新至對方個人檔案。`);
  };

  const handleSubmitReport = (
    targetType: ReportCase['targetType'],
    reason: ReportReason,
    description: string,
    product?: Product,
    reportedUser?: UserProfile,
    reportedReview?: {
      review: ReviewItem;
      targetUser: UserProfile;
    }
  ) => {
    if (!currentUser) {
      setShowGoogleAuthModal(true);
      return;
    }
    if (!ensureNotSuspended('送出檢舉')) return;

    if (targetType === '惡意評論檢舉' && reportedReview) {
      const { review, targetUser } = reportedReview;
      const newCase: ReportCase = {
        id: `rep-${Date.now()}`,
        targetType: '惡意評論檢舉',
        productId: `review:${targetUser.id}:${review.id}`,
        productTitle: `惡意評論（對象：${targetUser.nickname}｜信用積分 ${review.rating} 分）「${review.comment.slice(0, 60)}」`,
        reportedUserId: review.reviewerId,
        reportedUserName: review.reviewerName,
        reporterName: currentUser.nickname,
        reason,
        description,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        status: '待審核',
      };
      setReports((prev) => [newCase, ...prev]);
      showToast('惡意評論檢舉已送交「後台管理系統」，管理員將盡速審核並移除違規評論！');
      return;
    }

    const sellerObj =
      reportedUser || users.find((u) => u.id === product?.sellerId);
    if (!sellerObj) {
      showToast('無法辨識被檢舉對象，請重新整理後再試。');
      return;
    }

    const newCase: ReportCase = {
      id: `rep-${Date.now()}`,
      targetType,
      productId: product?.id,
      productTitle: product?.title || '站內私訊對話檢舉',
      reportedUserId: sellerObj.id,
      reportedUserName: sellerObj.nickname,
      reporterName: currentUser ? currentUser.nickname : '匿名同學',
      reason,
      description,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      status: '待審核',
    };

    setReports((prev) => [newCase, ...prev]);
    showToast('檢舉已送交「後台管理系統」，管理員將盡速審核處置！');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedSubCategory('全部');
    setSelectedCondition('全部');
    setSelectedLocation('全部');
    setMinPrice('');
    setMaxPrice('');
    setOnlyActiveStatus(false);
    setOnlyNegotiable(false);
    setOnlyBookCrossingOrFree(false);
    setOnlyUrgent(false);
    setSortBy('random');
  };

  const handleQuickCategoryClick = (
    catId: Exclude<CategoryId, 'all'>,
    subCat?: string
  ) => {
    setSelectedCategory(catId);
    setSelectedSubCategory(subCat || '全部');
    setOnlyBookCrossingOrFree(false);
    setActiveView('home');
    setTimeout(() => {
      document.getElementById('home-products')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleBannerAction = (ann: AnnouncementBanner) => {
    if (ann.actionType === 'open_safety_modal') {
      setLegalDocType('antifraud');
    } else if (ann.actionType === 'filter_charity') {
      setSelectedCategory('charity');
      setSelectedSubCategory('全部');
      setActiveView('home');
      setTimeout(() => {
        document.getElementById('home-products')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else if (ann.actionType === 'filter_bookcrossing') {
      setSelectedCategory('general_book');
      setOnlyBookCrossingOrFree(true);
      setActiveView('home');
      setTimeout(() => {
        document.getElementById('home-products')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else if (ann.actionType === 'filter_urgent') {
      setOnlyUrgent(true);
      setActiveView('home');
      setTimeout(() => {
        document.getElementById('home-products')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const currentBanner =
    imageBanners.length > 0
      ? imageBanners[bannerIdx % imageBanners.length]
      : null;

  const activeFilterCount = [
    selectedCategory !== 'all',
    selectedSubCategory !== '全部',
    selectedCondition !== '全部',
    selectedLocation !== '全部',
    minPrice !== '',
    maxPrice !== '',
    onlyActiveStatus,
    onlyNegotiable,
    onlyBookCrossingOrFree,
  ].filter(Boolean).length;

  // Standalone Admin Route - Password-gated via Supabase server-side RPC (zero password in frontend JS)
  if (isAdminRoute) {
    if (!isAdminUnlocked) {
      return (
        <AdminPasswordGate
          siteId={adminGateKey}
          portalTitle={
            isSuperAdmin
              ? '拾物者｜全台跨校總後台'
              : `${currentSite.siteName}｜管理員後台管理系統`
          }
          onUnlocked={() => setAdminUnlockedTick((n) => n + 1)}
          onReturnToStorefront={() => navigateTo('/')}
        />
      );
    }

    return (
      <div className="min-h-screen flex flex-col bg-paper text-ink">
        {/* Dedicated Admin Portal Header */}
        <header className="no-print bg-ink text-white border-b border-stone-800 sticky top-0 z-30 shadow-md">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
                {isSuperAdmin
                  ? '拾物者｜全台跨校總後台'
                  : `${currentSite.siteName}｜管理員後台管理系統`}
              </h1>
              {isSuperAdmin && (
                <select
                  value={hqSiteFilter}
                  onChange={(e) => setHqSiteFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-stone-800 border border-stone-600 text-xs font-semibold text-white focus:outline-none focus:border-csmu"
                >
                  <option value="all">全部學校站點（全台總覽）</option>
                  {CAMPUS_SITES.map((s) => (
                    <option key={s.siteId} value={s.siteId}>
                      {s.siteName}（{s.areaTag}）
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </header>

        {/* Toast Notification */}
        {toastMessage && (
          <div className="no-print fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl bg-ink text-white text-xs font-bold shadow-2xl border border-stone-700 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Standalone Admin Body */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 print:p-0 print:max-w-none">
          <AdminDashboardView
            reports={reports}
            users={users}
            products={products}
            announcements={announcements}
            onForceUnlistProduct={(productId, reportId) => {
              const targetProduct = products.find((p) => p.id === productId);
              const report = reportId ? reports.find((r) => r.id === reportId) : undefined;
              const seller = targetProduct
                ? users.find((u) => u.id === targetProduct.sellerId)
                : report
                ? users.find((u) => u.id === report.reportedUserId)
                : undefined;

              setProducts((prev) =>
                prev.map((p) =>
                  p.id === productId ? { ...p, status: '已下架' } : p
                )
              );
              if (reportId) {
                setReports((prev) =>
                  prev.map((r) =>
                    r.id === reportId ? { ...r, status: '已強制下架商品' } : r
                  )
                );
              }

              const targetEmail = seller?.email;
              if (targetEmail) {
                const itemTitle = targetProduct?.title || report?.productTitle || '違規商品';
                const reasonText = report?.reason || '違反平台刊登規範';
                const subject = `【大慶拾物所】您的商品《${itemTitle}》已被管理員強制下架`;
                const bodyText = `您好 ${seller?.nickname || ''}：\n\n您於大慶拾物所刊登的商品《${itemTitle}》因「${reasonText}」已由管理員強制下架。如有疑問請與大慶拾物所管理團隊聯繫（contact@pickertw.com）。\n\n大慶拾物所\nhttps://daqing.pickertw.com`;
                const log: EmailNotificationLog = {
                  id: `mail-${Date.now()}`,
                  toEmail: targetEmail,
                  subject,
                  keyword: '商品強制下架通知',
                  productId: productId || '',
                  productTitle: itemTitle,
                  productPrice: targetProduct?.price || 0,
                  sentAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  read: false,
                };
                setEmailLogs((prev) => [log, ...prev]);
                void dispatchNotificationEmail({ to: targetEmail, subject, bodyText });
                showToast(`已強制下架該違規商品，並寄送通知信至 ${targetEmail}！`);
              } else {
                showToast('已強制下架該違規商品！');
              }
            }}
            onDeleteReportedReview={(targetUserId, reviewId, reportId) => {
              setUsers((prev) =>
                prev.map((u) => {
                  if (u.id !== targetUserId) return u;
                  const nextReviews = u.reviews.filter((r) => r.id !== reviewId);
                  const nextCount = nextReviews.length;
                  const nextAvg =
                    nextCount > 0
                      ? Number(
                          (
                            nextReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) /
                            nextCount
                          ).toFixed(1)
                        )
                      : 0;
                  return {
                    ...u,
                    reviews: nextReviews,
                    ratingCount: nextCount,
                    ratingAvg: nextAvg,
                  };
                })
              );
              if (reportId) {
                setReports((prev) =>
                  prev.map((r) =>
                    r.id === reportId ? { ...r, status: '已移除惡意評論' } : r
                  )
                );
              }
              showToast('✓ 已移除該則惡意評論並更新帳號信用積分！');
            }}
            onUpdateUserAccountStatus={(userId, status, warningNote, reportId) => {
              const targetUser = users.find((u) => u.id === userId);
              const previousStatus = targetUser?.accountStatus;
              setUsers((prev) =>
                prev.map((u) =>
                  u.id === userId
                    ? { ...u, accountStatus: status, warningNote }
                    : u
                )
              );
              let autoUnlistedCount = 0;
              if (status === '已停權') {
                autoUnlistedCount = products.filter(
                  (p) => p.sellerId === userId && p.status === '上架中'
                ).length;
                if (autoUnlistedCount > 0) {
                  setProducts((prev) =>
                    prev.map((p) =>
                      p.sellerId === userId && p.status === '上架中'
                        ? { ...p, status: '已下架' }
                        : p
                    )
                  );
                }
              }
              if (reportId) {
                setReports((prev) =>
                  prev.map((r) =>
                    r.id === reportId ? { ...r, status: '已記警告/停權' } : r
                  )
                );
              }

              if (targetUser?.email && (status === '警告中' || status === '已停權')) {
                const isSuspended = status === '已停權';
                const subject = isSuspended
                  ? '【大慶拾物所】帳號停權通知'
                  : '【大慶拾物所】帳號違規警告通知';
                const bodyText = `您好 ${targetUser.nickname}：\n\n您的帳號狀態已被管理員調整為「${status}」。\n事由說明：${warningNote || '違反平台使用規範或交易守時規定'}\n\n${
                  isSuspended
                    ? '停權期間將無法刊登商品、發布求購或使用私訊功能，您目前上架中的商品亦已自動下架。如有申訴需求請聯繫大慶拾物所管理團隊（contact@pickertw.com）。'
                    : '請留意平台交易規範與面交守時約定，累犯將可能面臨停權處分。'
                }\n\n大慶拾物所\nhttps://daqing.pickertw.com`;

                const log: EmailNotificationLog = {
                  id: `mail-${Date.now()}`,
                  toEmail: targetUser.email,
                  subject,
                  keyword: isSuspended ? '帳號停權通知' : '帳號警告通知',
                  productId: reportId || '',
                  productTitle: warningNote || status,
                  productPrice: 0,
                  sentAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  read: false,
                };
                setEmailLogs((prev) => [log, ...prev]);
                void dispatchNotificationEmail({
                  to: targetUser.email,
                  subject,
                  bodyText,
                });
                const unlistNote =
                  autoUnlistedCount > 0
                    ? `（並自動下架其 ${autoUnlistedCount} 件上架中商品）`
                    : '';
                showToast(
                  `✓ 已將該帳號更新為「${status}」${unlistNote}，並寄送通知信至 ${targetUser.email}！`
                );
              } else if (
                targetUser?.email &&
                status === '正常' &&
                previousStatus &&
                previousStatus !== '正常'
              ) {
                const subject = '【大慶拾物所】帳號狀態已恢復正常通知';
                const bodyText = `您好 ${targetUser.nickname}：\n\n您的帳號狀態已由管理員從「${previousStatus}」恢復為「正常」，目前您已可正常使用大慶拾物所的刊登商品、求購與站內私訊功能。\n\n感謝您的配合，請持續遵守校園面交與交易規範！\n\n大慶拾物所\nhttps://daqing.pickertw.com`;

                const log: EmailNotificationLog = {
                  id: `mail-${Date.now()}`,
                  toEmail: targetUser.email,
                  subject,
                  keyword: '帳號恢復正常通知',
                  productId: reportId || '',
                  productTitle: `由「${previousStatus}」恢復為「正常」`,
                  productPrice: 0,
                  sentAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  read: false,
                };
                setEmailLogs((prev) => [log, ...prev]);
                void dispatchNotificationEmail({
                  to: targetUser.email,
                  subject,
                  bodyText,
                });
                showToast(
                  `✓ 已將該帳號恢復為「正常」，並寄送恢復通知信至 ${targetUser.email}！`
                );
              } else {
                showToast(`✓ 已將該帳號狀態更新為「${status}」`);
              }
            }}
            onResolveReport={(reportId, status) => {
              setReports((prev) =>
                prev.map((r) => (r.id === reportId ? { ...r, status } : r))
              );
              showToast('✓ 檢舉案件已更新為結案');
            }}
            onAddAnnouncement={(annData) => {
              const nextAnn: AnnouncementBanner = {
                ...annData,
                id: `ann-${Date.now()}`,
              };
              setAnnouncements((prev) => [nextAnn, ...prev]);
              setBannerIdx(0);
              showToast('已發布全站廣播公告，前台首頁輪播欄已即時生效！');
            }}
            onDeleteAnnouncement={(annId) => {
              setAnnouncements((prev) => prev.filter((a) => a.id !== annId));
              setBannerIdx(0);
              showToast('已移除該則輪播公告');
            }}
            onReturnToMain={() => navigateTo('/')}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink pb-20 md:pb-0">
      {/* Fixed Center Brand Logo Watermark (背景中央固定大尺寸拾物所浮水印) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden mix-blend-multiply"
      >
        <img
          src="/logo.png"
          alt=""
          draggable={false}
          className="w-[74vw] max-w-[340px] sm:w-[400px] sm:max-w-none md:w-[460px] aspect-square rounded-full object-cover invert contrast-125 opacity-[0.10]"
        />
      </div>

      {/* Sticky Top Wrapper: Anti-Scam Strip + Main Header */}
      <div className="sticky top-0 z-30">
        {/* Persistent Anti-Scam & Campus Identity Top Strip */}
        <div className="bg-ink text-paper-card text-[11px] sm:text-xs py-1.5 sm:py-2 px-3 sm:px-4 border-b border-stone-800">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="px-1.5 sm:px-2 py-0.5 rounded bg-terracotta text-white font-bold text-[10px] sm:text-[11px] shrink-0">
                防詐
              </span>
              <span className="text-stone-200 truncate">
                <span className="sm:hidden">請謹慎點擊外部連結・建議校內地點交易</span>
                <span className="hidden sm:inline">
                  請謹慎點擊外部點數卡或假賣貨便實名認證連結！建議選擇校內地點交易。
                </span>
              </span>
              <button
                type="button"
                onClick={() => setLegalDocType('antifraud')}
                className="underline text-amber-300 hover:text-amber-200 font-semibold shrink-0"
              >
                防詐騙宣導
              </button>
            </div>
          </div>
        </div>

        {/* Suspended Account Notice Banner */}
        {isCurrentUserSuspended && (
          <div className="bg-red-800 text-white text-xs py-2 px-3 sm:px-4 border-b border-red-900">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <span>⛔ 您的帳號目前已遭停權</span>
                <span className="font-normal text-red-100">
                  停權期間無法刊登商品、發布求購或使用私訊功能。
                  {currentUser?.warningNote ? `（事由：${currentUser.warningNote}）` : ''}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Main Sticky Header */}
        <header className="bg-paper-card/95 backdrop-blur-sm border-b-2 border-black shadow-subtle">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo */}
          <div
            onClick={() => {
              setActiveView('home');
              handleResetFilters();
            }}
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group min-w-0"
          >
            <img
              src="/logo.png"
              alt="拾物者 Logo"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover shadow-sm shrink-0 border border-stone-800/15"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-base sm:text-xl font-bold text-ink tracking-tight group-hover:text-csmu transition-colors truncate">
                  大慶拾物所
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 text-[11px] font-semibold bg-paper-muted text-ink-muted rounded border border-paper-border shrink-0">
                  中山醫生活圈
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-ink-muted truncate sm:hidden">
                中山醫生活圈二手交流站
              </p>
            </div>
          </div>

          {/* Primary Navigation Links (Desktop only; on Mobile moved to thumb-friendly Bottom Bar) */}
          <nav className="hidden md:flex items-center gap-1.5 text-sm font-bold">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className={`px-3 py-2 rounded-lg transition-colors ${
                activeView === 'home'
                  ? 'bg-csmu-light text-csmu'
                  : 'text-ink-muted hover:text-ink hover:bg-paper-muted'
              }`}
            >
              首頁總覽
            </button>
            <button
              type="button"
              onClick={() => setActiveView('wanted')}
              className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1 ${
                activeView === 'wanted'
                  ? 'bg-csmu-light text-csmu'
                  : 'text-ink-muted hover:text-ink hover:bg-paper-muted'
              }`}
            >
              <span>求購專區</span>
              <span className="px-1.5 py-0.2 rounded-full bg-terracotta/15 text-terracotta-dark font-mono text-[11px]">
                {wantedPosts.filter((w) => w.status === '徵求中').length}
              </span>
            </button>
          </nav>

          {/* Right Action Controls: Sell CTA, Chat Inbox, User Avatar Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Post Item Button (Desktop only; Mobile uses center circular button in Bottom Bar) */}
            <button
              type="button"
              onClick={() => {
                if (!currentUser || !currentUser.isGoogleVerified) {
                  setShowGoogleAuthModal(true);
                  return;
                }
                if (!ensureNotSuspended('刊登商品')) return;
                setEditingProduct(null);
                setShowListingModal(true);
              }}
              className="hidden md:flex px-3.5 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-sm font-bold items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>我要上架</span>
            </button>

            {/* Chat Inbox Button */}
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  setShowGoogleAuthModal(true);
                  return;
                }
                pruneEmptyChatThreads(null);
                setChatInitialView('list');
                setChatReturnProduct(null);
                setPendingInquiryProduct(null);
                setActiveChatThreadId(null);
                setShowChatModal(true);
              }}
              className="relative p-2 rounded-lg bg-black hover:bg-stone-800 text-white shadow-sm transition-colors"
              title="站內私訊訊息匣"
            >
              <MessageSquare className="w-4 h-4" />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-terracotta ring-2 ring-paper-card text-white font-mono text-[10px] font-bold flex items-center justify-center">
                  {unreadChatCount}
                </span>
              )}
            </button>

            {/* Menu Drawer Button */}
            <div className="relative">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => setShowAvatarMenu(!showAvatarMenu)}
                  className="p-2 rounded-lg bg-black hover:bg-stone-800 text-white shadow-sm transition-colors flex items-center justify-center"
                  title="開啟功能選單"
                  aria-label="開啟功能選單"
                >
                  <Menu className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowGoogleAuthModal(true)}
                  className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg bg-black hover:bg-stone-800 text-xs font-bold text-white shadow-sm transition-colors flex items-center gap-1"
                >
                  <User className="w-4 h-4 text-white" />
                  <span>登入</span>
                </button>
              )}

            </div>
          </div>
        </div>
      </header>
      </div>

      {/* Right-Side Slide-Over User Drawer */}
      {currentUser && (
        <div
          className={`fixed inset-0 z-50 transition-opacity duration-300 ${
            showAvatarMenu
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden={!showAvatarMenu}
        >
          {/* Backdrop */}
          <div
            onClick={() => setShowAvatarMenu(false)}
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
          />

          {/* Slide-Over Panel */}
          <aside
            className={`fixed top-0 right-0 h-full w-80 max-w-[85vw] bg-paper-card border-l border-paper-border shadow-2xl flex flex-col justify-between transition-transform duration-300 ease-out ${
              showAvatarMenu ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div>
              {/* Drawer Header */}
              <div className="px-5 py-4 border-b border-paper-border flex items-start justify-between gap-3 bg-paper">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full overflow-hidden border border-paper-border bg-paper-muted flex items-center justify-center shrink-0">
                    {currentUser.avatar ? (
                      <img
                        src={currentUser.avatar}
                        alt={currentUser.nickname}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5 text-ink-faint" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-base text-ink truncate">
                      {currentUser.nickname}
                    </p>
                    {currentUser.department && (
                      <p className="text-xs text-csmu font-medium mt-0.5 truncate">
                        {formatDeptGrade(currentUser.department)}
                      </p>
                    )}
                    <p className="font-mono text-ink-muted text-[11px] mt-0.5 truncate">
                      {currentUser.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAvatarMenu(false)}
                  aria-label="關閉選單"
                  className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Nav Items */}
              <nav className="p-3 space-y-1 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setPersonalTab('listings');
                    setActiveView('personal');
                    setShowAvatarMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg text-left hover:bg-paper-muted flex items-center justify-between font-medium text-ink transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Package className="w-4 h-4 text-csmu" />
                    <span>我的商品</span>
                  </span>
                  <span className="font-mono text-xs text-ink-muted">
                    {products.filter((p) => p.sellerId === currentUser.id).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPersonalTab('favorites');
                    setActiveView('personal');
                    setShowAvatarMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg text-left hover:bg-paper-muted flex items-center justify-between font-medium text-ink transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Heart className="w-4 h-4 text-terracotta" />
                    <span>追蹤收藏</span>
                  </span>
                  <span className="font-mono text-xs text-ink-muted">
                    {productsWithMyLikes.filter((p) => p.likedByMe).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPersonalTab('settings');
                    setActiveView('personal');
                    setShowAvatarMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg text-left hover:bg-paper-muted flex items-center justify-between font-medium text-ink transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Settings className="w-4 h-4 text-ink-muted" />
                    <span>設定 ＆ 驗證狀態</span>
                  </span>
                </button>

                <div className="my-2 border-t border-paper-border" />

                <button
                  type="button"
                  onClick={() => {
                    setShowAvatarMenu(false);
                    setShowMissionModal(true);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg text-left hover:bg-paper-muted flex items-center justify-between font-medium text-ink transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4 text-csmu" />
                    <span>關於拾物所</span>
                  </span>
                </button>
              </nav>
            </div>

            {/* Drawer Footer: Single Logout Button */}
            <div className="p-4 border-t border-paper-border bg-paper/50">
              <button
                type="button"
                onClick={async () => {
                  if (supabase) {
                    await supabase.auth.signOut().catch(() => {});
                  }
                  setCurrentUserId(null);
                  setPendingGoogleUser(null);
                  setShowAvatarMenu(false);
                  setShowChatModal(false);
                  setActiveChatThreadId(null);
                  setChatReturnProduct(null);
                  setPendingInquiryProduct(null);
                  setSelectedProduct(null);
                  setPendingUnlikeProduct(null);
                  if (activeView === 'personal') {
                    setActiveView('home');
                  }
                  showToast('已登出帳號');
                }}
                className="w-full px-4 py-2.5 rounded-lg border border-terracotta/30 bg-terracotta-light/40 hover:bg-terracotta-light text-sm font-bold text-terracotta flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>登出</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-5 right-3 sm:right-5 left-3 sm:left-auto z-50 max-w-md px-4 py-3 rounded-xl bg-ink text-white text-xs font-bold shadow-2xl border border-stone-700 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-5 sm:space-y-8">
        {/* ==================== VIEW 1: HOME (首頁) ==================== */}
        {activeView === 'home' && (
          <>
            {/* 1. Pure 16:9 Image Banner Carousel (Optional — hidden when no image banners uploaded) */}
            {currentBanner && currentBanner.imageUrl && (
              <section className="space-y-2">
                <div className="w-full aspect-video rounded-xl overflow-hidden border border-paper-border shadow-card bg-paper-muted">
                  {currentBanner.linkUrl && /^https?:\/\//i.test(currentBanner.linkUrl.trim()) ? (
                    <a
                      href={currentBanner.linkUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full h-full"
                    >
                      <img
                        src={currentBanner.imageUrl}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </a>
                  ) : (
                    <img
                      src={currentBanner.imageUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                {imageBanners.length > 1 && (
                  <div className="flex items-center justify-center gap-1.5">
                    {imageBanners.map((ann, idx) => (
                      <button
                        key={ann.id}
                        type="button"
                        onClick={() => setBannerIdx(idx)}
                        aria-label={`切換至第 ${idx + 1} 張橫幅`}
                        className={`h-1.5 rounded-full transition-all ${
                          bannerIdx % imageBanners.length === idx
                            ? 'w-5 bg-csmu'
                            : 'w-1.5 bg-paper-border hover:bg-ink-faint'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* 5. Latest Listed Products Section (最新上架商品區 + 分類瀏覽與排序) */}
            <section id="home-products" className="space-y-3 sm:space-y-4 scroll-mt-20">
              {/* Inline Filter & Sort Panel (same as browse view) */}
              <div className="p-2.5 sm:p-4 rounded-xl bg-paper-card/85 backdrop-blur-[1px] border border-paper-border shadow-subtle space-y-2 sm:space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-paper-border pb-1.5 sm:pb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-csmu shrink-0" />
                    <h2 className="text-xs sm:text-sm font-bold text-ink truncate">
                      最新上架與分類排序
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md border border-paper-border bg-paper hover:bg-paper-muted text-[11px] font-semibold text-ink-muted flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span className="hidden sm:inline">重設所有篩選條件</span>
                    <span className="sm:hidden">重設</span>
                  </button>
                </div>

                {/* Row 1: Category Pills */}
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-ink-muted block">
                    1. 商品大分類：
                  </span>
                  <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setSelectedSubCategory('全部');
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-bold border shrink-0 transition-colors ${
                        selectedCategory === 'all'
                          ? 'bg-csmu text-white border-csmu'
                          : 'bg-paper text-ink border-paper-border hover:border-csmu'
                      }`}
                    >
                      全部分類 ({products.filter((p) => p.status !== '已下架').length})
                    </button>
                    {CATEGORY_CONFIGS.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat.id);
                          setSelectedSubCategory('全部');
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-bold border shrink-0 transition-colors ${
                          selectedCategory === cat.id
                            ? 'bg-csmu text-white border-csmu'
                            : 'bg-paper text-ink border-paper-border hover:border-csmu'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 2: Sort & Quick Checkboxes */}
                <div className="pt-1.5 border-t border-paper-border">
                  <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-4 gap-y-1.5 text-[11px] sm:text-xs">
                    <div className="flex items-center gap-1.5 min-w-0 max-w-full">
                      <label className="text-[11px] font-bold text-ink-muted shrink-0">
                        2. 排序方式：
                      </label>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="px-2 py-1 rounded border border-csmu bg-csmu-light/40 text-[11px] sm:text-xs font-bold text-csmu-dark min-w-0 max-w-full"
                      >
                        <option value="random">預設隨機（收藏與急售優先）</option>
                        <option value="latest">從新到舊（最新上架）</option>
                        <option value="oldest">由舊到新（最早刊登）</option>
                        <option value="price_asc">價格由低到高</option>
                        <option value="price_desc">價格由高到低</option>
                      </select>
                    </div>

                    <label className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-paper-border bg-paper hover:border-csmu font-semibold text-ink cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={onlyNegotiable}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setOnlyNegotiable(next);
                          if (next) {
                            setOnlyBookCrossingOrFree(false);
                            setOnlyUrgent(false);
                          }
                        }}
                        className="w-3.5 h-3.5 rounded border-paper-border accent-csmu cursor-pointer"
                      />
                      <span>僅看「可議價」</span>
                    </label>

                    <label className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-paper-border bg-paper hover:border-csmu font-semibold text-csmu-dark cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={onlyBookCrossingOrFree}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setOnlyBookCrossingOrFree(next);
                          if (next) {
                            setOnlyNegotiable(false);
                            setOnlyUrgent(false);
                          }
                        }}
                        className="w-3.5 h-3.5 rounded border-paper-border accent-csmu cursor-pointer"
                      />
                      <span>僅看「免費商品」</span>
                    </label>

                    <label className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-paper-border bg-paper hover:border-terracotta font-semibold text-terracotta-dark cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={onlyUrgent}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setOnlyUrgent(next);
                          if (next) {
                            setOnlyNegotiable(false);
                            setOnlyBookCrossingOrFree(false);
                          }
                        }}
                        className="w-3.5 h-3.5 rounded border-paper-border accent-terracotta cursor-pointer"
                      />
                      <span>僅看「急售」</span>
                    </label>

                    <span className="ml-auto font-mono text-[11px] sm:text-xs text-ink-muted">
                      共篩選出 <strong className="text-ink">{filteredProducts.length}</strong> 件商品
                    </span>
                  </div>
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="p-8 sm:p-10 rounded-xl bg-paper-card border border-dashed border-paper-border text-center space-y-2">
                  <p className="text-sm font-bold text-ink">
                    沒有找到符合目前篩選條件的商品
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-4 py-1.5 rounded-lg bg-csmu text-white text-xs font-bold"
                  >
                    重設所有篩選條件
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
                  {filteredProducts.map((prod) => (
                    <ProductCard
                      key={prod.id}
                      product={prod}
                      seller={users.find((u) => u.id === prod.sellerId)}
                      onSelect={setSelectedProduct}
                      onToggleLike={handleToggleLike}
                      onOpenSellerProfile={(sid, e) => {
                        e.stopPropagation();
                        setInspectedUserId(sid);
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* ==================== VIEW 3: WANTED BOARD (求購專區) ==================== */}
        {activeView === 'wanted' && (
          <WantedBoardView
            wantedPosts={wantedPosts}
            currentUser={currentUser}
            onAddWantedPost={(postData) => {
              if (!currentUser) return;
              if (!ensureNotSuspended('發布求購需求')) return;
              const nextPost: WantedPost = {
                ...postData,
                id: `w-${Date.now()}`,
                requesterId: currentUser.id,
                requesterName: currentUser.nickname,
                requesterDept: formatDeptGrade(currentUser.department),
                createdAt: new Date().toISOString().slice(0, 10),
                status: '徵求中',
                responsesCount: 0,
              };
              setWantedPosts((prev) => [nextPost, ...prev]);
              showToast('✓ 已刊登求購需求！');
            }}
            onRespondToWanted={(post) => {
              if (!currentUser) {
                setShowGoogleAuthModal(true);
                return;
              }
              if (post.requesterId === currentUser.id) return;
              if (!ensureNotSuspended('回應求購需求')) return;
              setWantedPosts((prev) =>
                prev.map((w) =>
                  w.id === post.id
                    ? { ...w, responsesCount: w.responsesCount + 1 }
                    : w
                )
              );

              // Open or reuse 1-on-1 chat room with the requester
              const partnerId = post.requesterId;
              const nowChatTime = formatNowChatTime();
              const respondText = `您好！我看到您在求購專區徵求《${post.title}》（${post.budgetText}），我手邊有這件商品，方便討論細節與面交時間嗎？`;
              const respondMsg = {
                id: `m-${Date.now()}`,
                senderId: currentUser.id,
                text: respondText,
                timestamp: nowChatTime,
              };
              const existingThread = chats.find((t) => {
                const involvesMe =
                  t.buyerId === currentUser.id || t.sellerId === currentUser.id;
                if (!involvesMe) return false;
                const otherId =
                  t.buyerId === currentUser.id ? t.sellerId : t.buyerId;
                return otherId === partnerId;
              });

              if (existingThread) {
                unhideChatForCurrentUser(existingThread.id);
                const lastMsg = existingThread.messages[existingThread.messages.length - 1];
                const nextUnread =
                  lastMsg && lastMsg.senderId === currentUser.id
                    ? (existingThread.unreadCount || 0) + 1
                    : 1;
                setChats((prev) => {
                  const updated: ChatThread = {
                    ...existingThread,
                    updatedAt: nowChatTime,
                    unreadCount: nextUnread,
                    messages: [...existingThread.messages, respondMsg],
                  };
                  return [updated, ...prev.filter((t) => t.id !== existingThread.id)];
                });
                setActiveChatThreadId(existingThread.id);
              } else {
                const fallbackProductId = products[0]?.id || '';
                const newThread: ChatThread = {
                  id: `chat-${Date.now()}`,
                  productId: fallbackProductId,
                  buyerId: partnerId,
                  sellerId: currentUser.id,
                  updatedAt: nowChatTime,
                  unreadCount: 1,
                  messages: [respondMsg],
                };
                setChats((prev) => [newThread, ...prev]);
                setActiveChatThreadId(newThread.id);
              }

              // Record email notification for the requester (only if real email exists)
              const requesterUser = users.find((u) => u.id === post.requesterId);
              const targetEmail = requesterUser?.email;
              if (targetEmail) {
                const newEmailLog: EmailNotificationLog = {
                  id: `mail-${Date.now()}`,
                  toEmail: targetEmail,
                  subject: `【大慶拾物所】${currentUser.nickname} 回應了您的求購需求：《${post.title}》`,
                  keyword: post.title,
                  productId: post.id,
                  productTitle: post.title,
                  productPrice: 0,
                  sentAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  read: false,
                };
                setEmailLogs((prev) => [newEmailLog, ...prev]);
                void dispatchNotificationEmail({
                  to: targetEmail,
                  subject: newEmailLog.subject,
                  bodyText: `您好 ${post.requesterName}：\n\n${currentUser.nickname} 在求購專區回應了您的需求《${post.title}》（${post.budgetText}）：\n\n「${respondText}」\n\n請登入大慶拾物所查看站內私訊！\n\n大慶拾物所\nhttps://daqing.pickertw.com`,
                });
                showToast(
                  `✓ 已向「${post.requesterName}」開啟私訊並發送電子信箱通知！`
                );
              } else {
                showToast(`✓ 已向「${post.requesterName}」開啟私訊！`);
              }
              setChatInitialView('room');
              setChatReturnProduct(null);
              setPendingInquiryProduct(null);
              setShowChatModal(true);
            }}
            onMarkWantedFulfilled={(postId) => {
              if (!currentUser) return;
              const target = wantedPosts.find((w) => w.id === postId);
              if (!target || target.requesterId !== currentUser.id) return;
              setWantedPosts((prev) =>
                prev.map((w) =>
                  w.id === postId ? { ...w, status: '已徵得' } : w
                )
              );
              showToast('✓ 已將求購需求標記為「已徵得」！');
            }}
            onRemoveWantedPost={(postId) => {
              if (!currentUser) return;
              const target = wantedPosts.find((w) => w.id === postId);
              if (!target || target.requesterId !== currentUser.id) return;
              setWantedPosts((prev) => prev.filter((w) => w.id !== postId));
              showToast('✓ 已下架此求購徵求');
            }}
            onRequireLogin={() => setShowGoogleAuthModal(true)}
          />
        )}

        {/* ==================== VIEW 4: PERSONAL CENTER (個人資訊與管理) ==================== */}
        {activeView === 'personal' && currentUser && (
          <PersonalCenterView
            currentUser={currentUser}
            allProducts={productsWithMyLikes}
            allUsers={users}
            initialTab={personalTab}
            onSelectProduct={setSelectedProduct}
            onToggleLike={handleToggleLike}
            onChangeProductStatus={handleChangeProductStatus}
            onEditProduct={(prod) => {
              if (!ensureNotSuspended('編輯商品')) return;
              if (prod.status === '已售出') {
                showToast('「已售出」商品無法再編輯內容或圖片。');
                return;
              }
              setEditingProduct(prod);
              setShowListingModal(true);
            }}
            onOpenNewListing={() => {
              if (!ensureNotSuspended('刊登商品')) return;
              setEditingProduct(null);
              setShowListingModal(true);
            }}
            onOpenPublicProfile={(uid, tab) => {
              setInspectedUserTab(tab || 'selling');
              setInspectedUserId(uid);
            }}
            onUpdateProfile={(nickname, department, bio, avatar) => {
              setUsers((prev) =>
                prev.map((u) =>
                  u.id === currentUser.id
                    ? {
                        ...u,
                        nickname,
                        department,
                        bio,
                        avatar: avatar !== undefined ? avatar : u.avatar,
                      }
                    : u
                )
              );
            }}
            onToggleGoogleVerify={() => {
              setUsers((prev) =>
                prev.map((u) =>
                  u.id === currentUser.id
                    ? { ...u, isGoogleVerified: !u.isGoogleVerified }
                    : u
                )
              );
              showToast('已切換 Google 校內帳號驗證狀態！');
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 bg-paper-muted/95 border-t border-paper-border mt-12 py-8 px-4 text-xs text-ink-muted">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="space-y-2">
            <h3 className="font-serif text-sm font-bold text-ink">
              大慶拾物所｜中山醫生活圈二手交流站
            </h3>
            <p className="leading-relaxed">
              由「拾物者」品牌獨立營運，服務大慶與中山醫周邊生活圈的無金流二手教材、宿舍家電與生活好物交流站。
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="font-bold text-ink">平台規範與政策</h4>
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => setLegalDocType('privacy')}
                  className="hover:text-csmu hover:underline transition-colors"
                >
                  • 隱私權政策
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalDocType('antifraud')}
                  className="hover:text-csmu hover:underline transition-colors"
                >
                  • 防詐騙宣導
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalDocType('terms')}
                  className="hover:text-csmu hover:underline transition-colors"
                >
                  • 平台通用服務條款
                </button>
              </li>
            </ul>
            <p className="text-[11px] text-ink-faint pt-1">
              本平台由「拾物者」品牌獨立營運，非各大學官方網站。
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="font-bold text-ink">平台規範與效期檢核</h4>
            <ul className="space-y-1">
              <li>• 禁止販售食品與彩妝保養品</li>
              <li>• 如物品有有效期限請註明</li>
              <li>• 嚴禁加價黃牛票券、處方藥品與菸酒</li>
              <li>• 私訊含外部連結自動觸發防詐警示</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-ink">拾物者電子報</h4>
            <div className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => {
                  setNewsletterEmail(currentUser?.email || '');
                  setShowNewsletterModal(true);
                }}
                className="px-2.5 py-1 rounded bg-csmu-light text-csmu hover:bg-csmu hover:text-white border border-csmu/40 font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>訂閱拾物者電子報</span>
              </button>
              <div className="pt-1.5 space-y-0.5">
                <p className="font-bold text-ink">客服聯絡信箱</p>
                <a
                  href="mailto:contact@pickertw.com"
                  className="font-mono text-csmu hover:underline inline-block"
                >
                  contact@pickertw.com
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (黑底白字＋內鑲粗白線＋底部裁切半圓形「新增」按鈕) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-black text-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.22)]">
        <div className="relative h-[56px] flex items-center justify-between px-2">
          {/* Inset thick white horizontal line matching the logo & semicircle rim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[4px] h-[2.5px] bg-white z-0"
          />

          <button
            type="button"
            onClick={() => {
              setActiveView('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`relative z-[1] flex-1 flex flex-col items-center justify-center pt-[7px] pb-1 gap-0.5 text-[11px] font-bold transition-colors ${
              activeView === 'home' ? 'text-white' : 'text-white/55 hover:text-white/85'
            }`}
          >
            <Home className="w-[18px] h-[18px]" />
            <span>首頁</span>
          </button>

          {/* Center spacer reserving room for the clipped semicircle button */}
          <div className="w-[148px] shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              setActiveView('wanted');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`relative z-[1] flex-1 flex flex-col items-center justify-center pt-[7px] pb-1 gap-0.5 text-[11px] font-bold transition-colors ${
              activeView === 'wanted' ? 'text-white' : 'text-white/55 hover:text-white/85'
            }`}
          >
            <HelpCircle className="w-[18px] h-[18px]" />
            <span>求購專區</span>
          </button>

          {/* Center Half-Circle Clipped Logo-Style Add Button (加粗白弧線＋圓形白底黑加號＋「新增」，下半圓於底部裁切) */}
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-0 z-10 w-[160px] h-[86px] overflow-hidden flex items-end justify-center">
            <button
              type="button"
              onClick={() => {
                if (!currentUser || !currentUser.isGoogleVerified) {
                  setShowGoogleAuthModal(true);
                  return;
                }
                if (!ensureNotSuspended('刊登商品')) return;
                setEditingProduct(null);
                setShowListingModal(true);
              }}
              aria-label="新增商品"
              className="pointer-events-auto group w-[144px] h-[144px] -mb-[72px] rounded-full bg-black p-[4px] shadow-[0_-3px_14px_rgba(0,0,0,0.3)] active:scale-[0.97] transition-transform flex items-center justify-center"
            >
              <span className="w-full h-full rounded-full border-[2.5px] border-white bg-black flex flex-col items-center justify-start pt-[10px] gap-1.5">
                <span className="w-6 h-6 rounded-full bg-white text-black flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                  <Plus className="w-4 h-4 stroke-[2.8]" />
                </span>
                <span className="text-white text-[14.5px] font-bold tracking-[0.16em] pl-[0.16em] leading-none group-hover:opacity-90">
                  新增
                </span>
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* ==================== MODALS ==================== */}

      {/* 1. Product Detail Modal (商品卡詳細頁) */}
      {liveSelectedProduct && (
        <ProductDetailModal
          product={liveSelectedProduct}
          seller={
            users.find((u) => u.id === liveSelectedProduct.sellerId) ||
            DELETED_USER_PLACEHOLDER
          }
          currentUser={currentUser}
          allProducts={productsWithMyLikes}
          onClose={() => setSelectedProduct(null)}
          onSelectProduct={setSelectedProduct}
          onToggleLike={handleToggleLike}
          onStartChat={handleStartChat}
          onOpenSellerProfile={(sid) => {
            setInspectedUserTab('selling');
            setInspectedUserId(sid);
          }}
          onAddQuestion={handleAddQuestion}
          onReplyQuestion={handleReplyQuestion}
          onChangeStatus={handleChangeProductStatus}
          onEditProduct={(prod) => {
            if (prod.status === '已售出') {
              showToast('「已售出」商品無法再編輯內容或圖片。');
              return;
            }
            setSelectedProduct(null);
            setEditingProduct(prod);
            setShowListingModal(true);
          }}
          onOpenReport={(targetType, prod) => {
            if (!currentUser) {
              setShowGoogleAuthModal(true);
              return;
            }
            if (!ensureNotSuspended('檢舉商品')) return;
            setReportModalState({
              targetType,
              product: prod,
              reportedUser: users.find((u) => u.id === prod.sellerId),
            });
          }}
          onOpenAntiFraud={() => setLegalDocType('antifraud')}
          onRequireLogin={() => setShowGoogleAuthModal(true)}
        />
      )}

      {/* 2. Listing Form Modal (商品上架 / 編輯 / ISBN 條碼掃描 / 效期檢查) */}
      {showListingModal && (
        <ListingFormModal
          initialProduct={editingProduct}
          onClose={() => {
            setShowListingModal(false);
            setEditingProduct(null);
          }}
          onSaveProduct={handleSaveProduct}
        />
      )}

      {/* 3. Chat Drawer Modal (站內私訊與溝通) */}
      {showChatModal && currentUser && (
        <ChatDrawerModal
          threads={myChats}
          activeThreadId={activeChatThreadId}
          currentUser={currentUser}
          allProducts={productsWithMyLikes}
          allUsers={users}
          initialView={chatInitialView}
          returnProduct={chatReturnProduct}
          pendingInquiryProduct={pendingInquiryProduct}
          onDismissPendingInquiry={() => setPendingInquiryProduct(null)}
          onSelectThread={(tid) => {
            pruneEmptyChatThreads(tid);
            setActiveChatThreadId(tid);
            setChats((prev) =>
              prev.map((t) =>
                t.id === tid && isThreadUnreadForUser(t, currentUser.id)
                  ? { ...t, unreadCount: 0 }
                  : t
              )
            );
          }}
          onDeleteThread={(tid) => {
            // Per-user soft delete: hide only for currentUser without erasing the other party's history
            const target = chats.find((t) => t.id === tid);
            const msgCount = target ? target.messages.length : 0;
            const prefix = `hidechat:${tid}:`;
            const hideTag = `${prefix}${msgCount}`;
            setUsers((prev) =>
              prev.map((u) => {
                if (u.id !== currentUser.id) return u;
                const locs = (u.preferredLocations || []).filter(
                  (x) => !x.startsWith(prefix)
                );
                return { ...u, preferredLocations: [...locs, hideTag] };
              })
            );
            // Also clear own unread state if any
            if (target && isThreadUnreadForUser(target, currentUser.id)) {
              setChats((prev) =>
                prev.map((t) => (t.id === tid ? { ...t, unreadCount: 0 } : t))
              );
            }
            if (activeChatThreadId === tid) {
              setActiveChatThreadId(null);
            }
            showToast('✓ 已從您的聊天室列表移除');
          }}
          onReturnToProduct={() => {
            pruneEmptyChatThreads(null);
            const backProd = chatReturnProduct;
            setShowChatModal(false);
            setPendingInquiryProduct(null);
            setChatReturnProduct(null);
            if (backProd) {
              setSelectedProduct(backProd);
            }
          }}
          onClose={() => {
            pruneEmptyChatThreads(null);
            const backProd = chatReturnProduct;
            setShowChatModal(false);
            setPendingInquiryProduct(null);
            setChatReturnProduct(null);
            if (backProd) {
              setSelectedProduct(backProd);
            }
          }}
          onSendMessage={handleSendMessage}
          onChangeProductStatus={handleChangeProductStatus}
          onOpenProductDetail={(prod) => {
            setShowChatModal(false);
            setSelectedProduct(prod);
          }}
          onOpenPartnerProfile={(pid) => {
            setInspectedUserTab('selling');
            setInspectedUserId(pid);
          }}
          onOpenReviewModal={(partner, prod, tid) => {
            if (!ensureNotSuspended('給予評價')) return;
            setReviewModalState({
              product: prod,
              targetUser: partner,
              threadId: tid,
            });
          }}
          onOpenReportModal={(targetType, prod, reportedUser) => {
            setReportModalState({ targetType, product: prod, reportedUser });
          }}
        />
      )}

      {/* 4. Public Seller/User Profile Modal (瀏覽個人檔案與歷史評價) */}
      {inspectedUserId && (
        <UserProfileModal
          user={
            users.find((u) => u.id === inspectedUserId) ||
            DELETED_USER_PLACEHOLDER
          }
          currentUser={currentUser}
          allProducts={productsWithMyLikes}
          initialTab={inspectedUserTab}
          onClose={() => setInspectedUserId(null)}
          onSelectProduct={(prod) => {
            setInspectedUserId(null);
            setSelectedProduct(prod);
          }}
          onOpenReviewUser={(targetUser) => {
            if (!currentUser) {
              setShowGoogleAuthModal(true);
              return;
            }
            if (!ensureNotSuspended('給予評價')) return;
            setReviewModalState({ targetUser });
          }}
          onReportReview={(targetUser, review) => {
            if (!currentUser) {
              setShowGoogleAuthModal(true);
              return;
            }
            if (!ensureNotSuspended('檢舉惡意評論')) return;
            setReportModalState({
              targetType: '惡意評論檢舉',
              reportedUser: users.find((u) => u.id === review.reviewerId),
              reportedReview: { review, targetUser },
            });
          }}
          onRequireLogin={() => setShowGoogleAuthModal(true)}
        />
      )}

      {/* 5. Mutual Review & Dispute Modal (帳號誠信評價 & 交易爭議回報) */}
      {reviewModalState && currentUser && (
        <MutualReviewModal
          product={reviewModalState.product}
          targetUser={reviewModalState.targetUser}
          currentUser={currentUser}
          onClose={() => setReviewModalState(null)}
          onSubmitReview={handleSubmitReview}
          onSubmitDisputeReport={(prod, targetUser, reason, details) => {
            handleSubmitReport(
              '面交放鳥/未完成交易爭議',
              reason,
              details,
              prod,
              targetUser
            );
          }}
        />
      )}

      {/* 6. One-Click Report Modal (一鍵檢舉視窗) */}
      {reportModalState && (
        <ReportModal
          targetType={reportModalState.targetType}
          product={reportModalState.product}
          reportedUser={reportModalState.reportedUser}
          reportedReview={reportModalState.reportedReview}
          onClose={() => setReportModalState(null)}
          onSubmitReport={(reason, desc) => {
            handleSubmitReport(
              reportModalState.targetType,
              reason,
              desc,
              reportModalState.product,
              reportModalState.reportedUser,
              reportModalState.reportedReview
            );
          }}
        />
      )}

      {/* 6.5 Irreversible Mark-As-Sold Double-Confirmation Modal (設為已售出二次確認) */}
      {pendingSoldProduct && (
        <div
          className="fixed inset-0 z-[70] bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPendingSoldProduct(null)}
        >
          <div
            className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-terracotta shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-ink">
                  再次確認：標記為「已售出」？
                </h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  不需選擇買家，按下確認後將直接標記此商品為已售出。
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-paper border border-paper-border flex items-center gap-3">
              {pendingSoldProduct.images[0] && (
                <img
                  src={pendingSoldProduct.images[0]}
                  alt={pendingSoldProduct.title}
                  className="w-12 h-12 rounded-lg object-cover border border-paper-border shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink truncate">
                  {pendingSoldProduct.title}
                </p>
                <p className="font-mono text-xs font-bold text-terracotta-dark mt-0.5">
                  {formatPrice(pendingSoldProduct.price)}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 leading-relaxed space-y-1">
              <p className="font-bold">⚠️ 注意：設為「已售出」後無法復原</p>
              <p>
                一旦確認，此商品將永久鎖定為「已售出」狀態，<strong>無法再改回「上架中」或「已下架」</strong>，也無法重新編輯商品內容與圖片。
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingSoldProduct(null)}
                className="px-4 py-2 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted text-xs font-semibold text-ink-muted hover:text-ink transition-colors"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmMarkAsSold}
                className="px-4 py-2 rounded-lg bg-terracotta hover:bg-terracotta-dark text-white text-xs font-bold transition-colors"
              >
                確定已售出（無法復原）
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Formal White-Paper Legal Documents Modal (隱私權政策 / 防詐騙宣導 / 平台通用服務條款) */}
      {legalDocType && (
        <LegalDocumentModal
          activeDoc={legalDocType}
          onChangeDoc={setLegalDocType}
          onClose={() => setLegalDocType(null)}
        />
      )}

      {/* Unfavorite Double-Confirmation Modal (取消愛心雙重確認) */}
      {pendingUnlikeProduct && (
        <div
          className="fixed inset-0 z-50 bg-ink/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPendingUnlikeProduct(null)}
        >
          <div
            className="bg-paper-card border border-paper-border rounded-xl max-w-sm w-full p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-ink">
                確定要取消收藏這件商品嗎？
              </h3>
              <p className="text-xs text-ink-muted leading-relaxed">
                取消後「<strong className="text-ink">{pendingUnlikeProduct.title}</strong>」將從您的追蹤清單中移除。
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-paper-border">
              <button
                type="button"
                onClick={() => setPendingUnlikeProduct(null)}
                className="px-4 py-2 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted text-xs font-bold text-ink"
              >
                保留收藏
              </button>
              <button
                type="button"
                onClick={handleConfirmUnlike}
                className="px-4 py-2 rounded-lg bg-terracotta hover:bg-terracotta-dark text-white text-xs font-bold transition-colors"
              >
                確定取消收藏
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7.5 Brand Mission & ESG Methodology Modal (拾物者理念與減廢成效計算說明) */}
      {showMissionModal && (
        <div
          className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowMissionModal(false)}
        >
          <div
            className="bg-white text-ink border border-paper-border rounded-xl max-w-2xl w-full max-h-[88dvh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-4 border-b border-paper-border bg-paper flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/logo.png"
                  alt="拾物所 Logo"
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink">
                    關於「拾物所」與校園減廢成效計算
                  </h3>
                  <p className="text-[11px] text-ink-muted">
                    讓二手好物在校園生活圈持續循環，把每一次選擇化為真實環境影響力
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMissionModal(false)}
                aria-label="關閉"
                className="w-8 h-8 rounded-full bg-black hover:bg-stone-800 text-white flex items-center justify-center shrink-0 transition-colors shadow-sm"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm text-ink-muted leading-relaxed">
              <section className="space-y-2">
                <h4 className="font-serif text-sm sm:text-base font-bold text-ink">
                  一、我們為什麼建立「拾物所」，並以學校生活圈為單位推廣？
                </h4>
                <p>
                  每逢學期結束、換宿與畢業季，大學生活圈總有大量仍完好的原文教科書、小冰箱、電風扇、檯燈與宿舍用品因為「帶不走、不好賣」而被直接丟棄。
                  <strong className="text-ink">「拾物所」</strong>是非營利環保品牌，專注於媒合校園二手商品，讓閒置物品在同一個生活圈裡找到下一位珍惜它的主人。
                </p>
                <p>
                  我們特別選擇<strong className="text-ink">以「學校生活圈」為單位</strong>獨立建站推廣，正是因為同校各科系所使用的<strong className="text-ink">專業教科書、指定教材、國考用書與實驗器材高度共通</strong>。相較於一般跨區綜合二手網，同校分站能大幅提高學長姐與學弟妹之間的精準媒合率，讓教材順利傳承、宿舍用品就近交接，真正做到高效率的校園循環。
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-serif text-sm sm:text-base font-bold text-ink">
                  二、在地當面交換，省下看不見的包材與物流浪費
                </h4>
                <p>
                  相較於一般網購二手平台需要消耗破壞袋、紙箱、防撞氣泡膜並經由貨車跨縣市配送，本平台鼓勵在周邊公開地標<strong className="text-ink">當面驗貨交接</strong>——不僅讓交易更安全透明，每一次面交更能直接省下約 <span className="font-mono text-ink font-semibold">0.12～0.48 kg</span> 一次性網購包材與 <span className="font-mono text-ink font-semibold">0.45～1.35 kg CO2e</span> 的物流運輸碳排。
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-serif text-sm sm:text-base font-bold text-ink">
                  三、我們如何估算減廢與減碳成效
                </h4>
                <p>
                  每筆商品成交後，後台會彙整商品圖片與描述，先由影像分析系統依市售規格推估淨重、8 大材質比例與成色分級，並搭配管理員後台人工校正，最後以固定公式套用台灣環境部產品碳足跡資料庫、IPCC 與 Ecoinvent 3.8 靜態係數，從三個面向估算減廢減碳成效：
                </p>
                <div className="space-y-2.5 pt-1 text-xs">
                  <div className="p-3 rounded-lg bg-paper border border-paper-border space-y-1">
                    <p className="font-bold text-csmu">1. 原物料消耗與廢棄物減量（kg）</p>
                    <p className="text-[11px] text-ink-muted">
                      依估算的物品淨重與 8 大材質佔比（塑膠、棉織品、化纖、鋼鐵、鋁、木紙、3C 電路板、玻璃陶瓷），統計延長物品使用壽命所減少的新品原物料投入，以及免於當次棄置進入焚化爐的廢棄物總重。
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-paper border border-paper-border space-y-1">
                    <p className="font-bold text-terracotta">2. 製造與處置階段減碳估算（kg CO2e）</p>
                    <p className="text-[11px] text-ink-muted">
                      以各材質淨重乘上對應之生命週期排放係數；其中「避免新品製造碳排」依成色替代率保守折算（A 級 100% / B 級 80% / C 級 55%），「免除末端焚化碳排」則按 100% 計入。
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-paper border border-paper-border space-y-1">
                    <p className="font-bold text-ink">3. 校內面交包材與物流節省</p>
                    <p className="text-[11px] text-ink-muted">
                      依商品體積規模（小型包裹／大型紙箱），估算校園當面交接相較網購宅配所省下的一次性包材重量（0.12～0.48 kg）與跨區運輸碳排（0.45～1.35 kg CO2e）。
                    </p>
                  </div>
                </div>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-serif text-sm sm:text-base font-bold text-ink">
                  四、從拾物所出發，走進更廣的永續行動
                </h4>
                <p>
                  「拾物所」只是第一步，將來我們會陸續推動社區公園清理、淨街行動與環境議題講座——從「拾起一件好物」到「拾起對環境的在乎」，邀請你一起把環保變成日常裡最自然的小事。
                </p>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* 8. Google Workspace (@csmu.edu.tw) Account Verification Modal */}
      {showGoogleAuthModal && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-paper-border pb-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="拾物所 Logo"
                  className="w-7 h-7 rounded-full object-cover border border-paper-border bg-white shrink-0"
                />
                <h3 className="text-base font-bold text-ink">
                  拾物所登入 Google 帳號驗證
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGoogleAuthModal(false)}
                className="text-xs text-ink-muted hover:text-ink"
              >
                關閉
              </button>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs text-ink-muted leading-relaxed">
                感謝你使用<strong className="text-csmu-dark text-sm font-bold mx-0.5">拾物所</strong>，透過校園二手循環與面交，一起減少閒置廢棄物、網購包材與碳排放。我們每月也會彙整並記錄校園減廢減碳成效報表，讓每一筆循環都為地球永續盡一份心力。
              </p>
              <p className="text-xs font-bold text-ink">
                請使用 Google 帳號登入開始使用。
              </p>
            </div>

            <button
              type="button"
              onClick={async () => {
                if (!supabase) {
                  showToast('尚未設定 Supabase 環境變數，無法啟動 Google 登入');
                  return;
                }
                const { error } = await supabase.auth.signInWithOAuth({
                  provider: 'google',
                  options: { redirectTo: window.location.origin },
                });
                if (error) {
                  showToast(`登入失敗：${error.message}`);
                }
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-[#F8F9FA] active:bg-[#F1F3F4] text-[#3C4043] border border-[#DADCE0] shadow-sm text-sm font-semibold transition-colors flex items-center justify-center gap-3"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>使用 Google 帳號登入</span>
            </button>
          </div>
        </div>
      )}

      {/* 7. Google OAuth Onboarding Modal (身分與暱稱設定 — wait for cloud hydration to avoid duplicate emails) */}
      {pendingGoogleUser && isCloudHydrated && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const alreadyExists = users.find(
                (u) => u.email.toLowerCase() === pendingGoogleUser.email.toLowerCase()
              );
              if (alreadyExists) {
                setCurrentUserId(alreadyExists.id);
                setPendingGoogleUser(null);
                showToast(`✓ 歡迎回來，${alreadyExists.nickname}！`);
                return;
              }
              const nick = onboardNickname.trim() || pendingGoogleUser.name;
              const deptText =
                onboardRole === 'student'
                  ? `${onboardDept.trim() || '醫學系'} ${onboardGrade}`
                  : '校外人士';
              const newUser: UserProfile = {
                id: `u-${Date.now()}`,
                name: pendingGoogleUser.name,
                nickname: nick,
                email: pendingGoogleUser.email,
                studentIdMasked: onboardRole === 'student' ? 'CSMU學生' : '校外訪客',
                department: deptText,
                grade: onboardRole === 'student' ? onboardGrade : '校外人士',
                preferredLocations: [],
                avatar: pendingGoogleUser.avatar,
                isGoogleVerified: true,
                badges: onboardRole === 'student' ? ['已完成驗證', '中山醫學生'] : ['已完成驗證'],
                ratingAvg: 0,
                ratingCount: 0,
                reviews: [],
                accountStatus: '正常',
                joinedAt: new Date().toISOString().slice(0, 10),
              };
              setUsers((prev) => [...prev, newUser]);
              setCurrentUserId(newUser.id);
              setPendingGoogleUser(null);
              showToast(`✓ 歡迎加入大慶拾物所，${nick}！`);
            }}
            className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="border-b border-paper-border pb-3">
              <h3 className="text-base font-bold text-ink">完成基本資料設定</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                已登入：{pendingGoogleUser.email}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">請問您的身分是？</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOnboardRole('student')}
                  className={`py-2 px-3 rounded-lg border text-xs font-bold transition-colors ${
                    onboardRole === 'student'
                      ? 'bg-csmu-light border-csmu text-csmu'
                      : 'bg-paper border-paper-border text-ink-muted'
                  }`}
                >
                  中山醫學生
                </button>
                <button
                  type="button"
                  onClick={() => setOnboardRole('external')}
                  className={`py-2 px-3 rounded-lg border text-xs font-bold transition-colors ${
                    onboardRole === 'external'
                      ? 'bg-csmu-light border-csmu text-csmu'
                      : 'bg-paper border-paper-border text-ink-muted'
                  }`}
                >
                  校外人士
                </button>
              </div>
            </div>

            {onboardRole === 'student' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">系所</label>
                  <input
                    type="text"
                    required
                    value={onboardDept}
                    onChange={(e) => setOnboardDept(e.target.value)}
                    placeholder="例：醫學系、護理系"
                    className="w-full px-3 py-2 rounded-lg bg-paper border border-paper-border text-xs text-ink"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ink">年級</label>
                  <select
                    value={onboardGrade}
                    onChange={(e) => setOnboardGrade(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-paper border border-paper-border text-xs text-ink"
                  >
                    <option value="一年級">一年級</option>
                    <option value="二年級">二年級</option>
                    <option value="三年級">三年級</option>
                    <option value="四年級">四年級</option>
                    <option value="五年級">五年級</option>
                    <option value="六年級">六年級</option>
                    <option value="碩士班">碩士班</option>
                    <option value="博士班">博士班</option>
                  </select>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-bold text-ink">顯示暱稱（必填）</label>
              <input
                type="text"
                required
                value={onboardNickname}
                onChange={(e) => setOnboardNickname(e.target.value)}
                placeholder="請輸入您希望顯示的暱稱"
                className="w-full px-3 py-2 rounded-lg bg-paper border border-paper-border text-xs text-ink"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-csmu text-white text-sm font-bold hover:bg-csmu-dark transition-colors"
            >
              完成設定並開始使用
            </button>
          </form>
        </div>
      )}
      {/* 8. Newsletter Subscription Modal (訂閱拾物者電子報) */}
      {showNewsletterModal && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const email = newsletterEmail.trim();
              if (!email) return;
              const alreadySubscribed = subscriptions.some(
                (s) =>
                  s.keyword === '拾物者電子報' &&
                  s.email.toLowerCase() === email.toLowerCase()
              );
              if (alreadySubscribed) {
                showToast('此信箱已經訂閱過拾物者電子報囉！');
                setShowNewsletterModal(false);
                return;
              }
              const nextSub: KeywordSubscription = {
                id: `sub-news-${Date.now()}`,
                keyword: '拾物者電子報',
                categoryFilter: '品牌電子報',
                email,
                createdAt: new Date().toISOString().slice(0, 10),
                matchedProductIds: [],
              };
              setSubscriptions((prev) => [nextSub, ...prev]);

              const welcomeSubject = '【拾物者】感謝您訂閱拾物者電子報！';
              const welcomeBody = `您好：\n\n感謝您訂閱「拾物者」品牌電子報！\n\n我們將於每月精選 1～2 次，與您分享校園二手循環減廢月報、拾物者淨灘／公園清理活動，以及最新環保講座報名資訊。\n\n若日後想取消訂閱，直接回覆此信件告知我們即可。\n\n— 拾物者團隊\nhttps://daqing.pickertw.com`;
              const welcomeLog: EmailNotificationLog = {
                id: `mail-news-${Date.now()}`,
                toEmail: email,
                subject: welcomeSubject,
                keyword: '電子報訂閱確認',
                productId: '',
                productTitle: '拾物者品牌電子報',
                productPrice: 0,
                sentAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                read: false,
              };
              setEmailLogs((prev) => [welcomeLog, ...prev]);
              void dispatchNotificationEmail({
                to: email,
                subject: welcomeSubject,
                bodyText: welcomeBody,
              });

              setShowNewsletterModal(false);
              setNewsletterEmail('');
              showToast(`✓ 已成功訂閱拾物者電子報，歡迎確認信已寄至 ${email}！`);
            }}
            className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-paper-border pb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-csmu" />
                <h3 className="text-base font-bold text-ink">訂閱拾物者電子報</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewsletterModal(false)}
                className="text-xs text-ink-muted hover:text-ink"
              >
                關閉
              </button>
            </div>

            <p className="text-xs text-ink-muted leading-relaxed">
              每月精選 1～2 次寄送，與你分享校園減廢減碳月報、拾物者淨灘／公園清理活動與環保講座報名資訊（可隨時一鍵退訂）。
            </p>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                接收電子報的信箱 *
              </label>
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="w-full px-3.5 py-2 rounded-lg border border-paper-border bg-paper text-sm text-ink focus:outline-none focus:border-csmu"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowNewsletterModal(false)}
                className="px-4 py-2 rounded-lg border border-paper-border text-xs font-semibold text-ink-muted hover:text-ink"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold transition-colors"
              >
                確認訂閱
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
export default App;


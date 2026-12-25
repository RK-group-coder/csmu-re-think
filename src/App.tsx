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
      // Merge older duplicate thread's messages into the newer primary thread
      byPartner.set(partnerId, {
        ...existing,
        unreadCount: existing.unreadCount + t.unreadCount,
        messages: [...t.messages, ...existing.messages],
      });
    }
  }

  return [...Array.from(byPartner.values()), ...others];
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

  // Core Data States (with localStorage persistence across page reloads)
  const [users, setUsers] = useState<UserProfile[]>(() =>
    loadStored('csmu_v2_users', INITIAL_USERS)
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    loadStored('csmu_v2_currentUserId', 'u-me')
  );
  const [products, setProducts] = useState<Product[]>(() =>
    loadStored('csmu_v2_products', INITIAL_PRODUCTS)
  );
  const [chats, setChats] = useState<ChatThread[]>(() =>
    loadStored('csmu_v2_chats', INITIAL_CHATS)
  );
  const [wantedPosts, setWantedPosts] = useState<WantedPost[]>(() =>
    loadStored('csmu_v2_wanted', INITIAL_WANTED_POSTS)
  );
  const [subscriptions, setSubscriptions] = useState<KeywordSubscription[]>(
    () => loadStored('csmu_v2_subs', INITIAL_SUBSCRIPTIONS)
  );
  const [emailLogs, setEmailLogs] = useState<EmailNotificationLog[]>(() =>
    loadStored('csmu_v2_emails', INITIAL_EMAIL_LOGS)
  );
  const [reports, setReports] = useState<ReportCase[]>(() =>
    loadStored('csmu_v2_reports', INITIAL_REPORTS)
  );
  const [announcements, setAnnouncements] = useState<AnnouncementBanner[]>(() =>
    loadStored('csmu_v2_announcements', INITIAL_ANNOUNCEMENTS)
  );

  // Supabase Realtime Cloud Sync (8 Normalized Relational Tables)
  const isHydratedRef = useRef(false);
  const isRemoteUpdateRef = useRef(false);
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

      isRemoteUpdateRef.current = true;
      if (cloudUsers) {
        setUsers(cloudUsers);
        prevSyncedRef.current.users = cloudUsers;
      }
      if (cloudProducts) {
        setProducts(cloudProducts);
        prevSyncedRef.current.products = cloudProducts;
      }
      if (cloudChats) {
        setChats(cloudChats);
        prevSyncedRef.current.chats = cloudChats;
      }
      if (cloudWanted) {
        setWantedPosts(cloudWanted);
        prevSyncedRef.current.wantedPosts = cloudWanted;
      }
      if (cloudSubs) {
        setSubscriptions(cloudSubs);
        prevSyncedRef.current.subscriptions = cloudSubs;
      }
      if (cloudEmails) {
        setEmailLogs(cloudEmails);
        prevSyncedRef.current.emailLogs = cloudEmails;
      }
      if (cloudReports) {
        setReports(cloudReports);
        prevSyncedRef.current.reports = cloudReports;
      }
      if (cloudAnns) {
        setAnnouncements(cloudAnns);
        prevSyncedRef.current.announcements = cloudAnns;
      }

      isHydratedRef.current = true;
      setTimeout(() => {
        isRemoteUpdateRef.current = false;
      }, 80);
    };

    syncFromCloud();

    const reloadSingleTable = async (table: string) => {
      let query = client.from(table).select('*');
      if (activeSyncSiteId) {
        query = query.eq('site_id', activeSyncSiteId);
      }
      const { data, error } = await query;
      if (cancelled || error || !data) return;
      isRemoteUpdateRef.current = true;
      const rows = data as Record<string, unknown>[];
      switch (table) {
        case 'users': {
          const parsed = rows.map(rowToUser);
          setUsers(parsed);
          prevSyncedRef.current.users = parsed;
          break;
        }
        case 'products': {
          const parsed = rows.map(rowToProduct);
          setProducts(parsed);
          prevSyncedRef.current.products = parsed;
          break;
        }
        case 'chats': {
          const parsed = rows.map(rowToChat);
          setChats(parsed);
          prevSyncedRef.current.chats = parsed;
          break;
        }
        case 'wanted_posts': {
          const parsed = rows.map(rowToWanted);
          setWantedPosts(parsed);
          prevSyncedRef.current.wantedPosts = parsed;
          break;
        }
        case 'subscriptions': {
          const parsed = rows.map(rowToSub);
          setSubscriptions(parsed);
          prevSyncedRef.current.subscriptions = parsed;
          break;
        }
        case 'email_logs': {
          const parsed = rows.map(rowToEmailLog);
          setEmailLogs(parsed);
          prevSyncedRef.current.emailLogs = parsed;
          break;
        }
        case 'reports': {
          const parsed = rows.map(rowToReport);
          setReports(parsed);
          prevSyncedRef.current.reports = parsed;
          break;
        }
        case 'announcements': {
          const parsed = rows.map(rowToAnnouncement);
          setAnnouncements(parsed);
          prevSyncedRef.current.announcements = parsed;
          break;
        }
      }
      setTimeout(() => {
        isRemoteUpdateRef.current = false;
      }, 80);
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
    if (!supabase || !isHydratedRef.current || isRemoteUpdateRef.current) return;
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
      if (!email) return;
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

  // Auto-unlist urgent items once urgentDeadline has passed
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
  }, [products]);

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
    'listings' | 'favorites' | 'subscriptions' | 'settings'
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
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>('chat-1');
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [legalDocType, setLegalDocType] = useState<LegalDocType | null>(null);
  const [showMissionModal, setShowMissionModal] = useState(false);
  const [pendingUnlikeProduct, setPendingUnlikeProduct] = useState<Product | null>(null);
  const [showGoogleAuthModal, setShowGoogleAuthModal] = useState(false);
  const [showNewsletterModal, setShowNewsletterModal] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');

  // Review & Report Modal States
  const [reviewModalState, setReviewModalState] = useState<{
    product: Product;
    targetUser: UserProfile;
    threadId?: string;
  } | null>(null);

  const [reportModalState, setReportModalState] = useState<{
    targetType: '商品檢舉' | '私訊檢舉' | '面交放鳥/未完成交易爭議';
    product?: Product;
    reportedUser?: UserProfile;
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

  // Auto-advance announcement carousel every 7s
  useEffect(() => {
    if (announcements.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % announcements.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [announcements.length]);

  // Keep selectedProduct synced when products update
  const liveSelectedProduct = useMemo(
    () =>
      selectedProduct
        ? products.find((p) => p.id === selectedProduct.id) || null
        : null,
    [products, selectedProduct]
  );

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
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
        if (sortBy === 'random') {
          const aTier = a.likedByMe ? 0 : a.isUrgent ? 1 : 2;
          const bTier = b.likedByMe ? 0 : b.isUrgent ? 1 : 2;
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
    products,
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
  ]);

  const urgentProducts = useMemo(
    () => products.filter((p) => p.isUrgent && p.status === '上架中'),
    [products]
  );

  const unreadChatCount = useMemo(
    () => chats.reduce((acc, t) => acc + t.unreadCount, 0),
    [chats]
  );

  // Handlers
  const handleToggleLike = (productId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) {
      setShowGoogleAuthModal(true);
      return;
    }
    const target = products.find((p) => p.id === productId);
    if (!target) return;

    // 取消愛心收藏時進行雙重確認，避免誤觸遺失追蹤清單
    if (target.likedByMe) {
      setPendingUnlikeProduct(target);
      return;
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, likedByMe: true, likes: p.likes + 1 }
          : p
      )
    );
  };

  const handleConfirmUnlike = () => {
    if (!pendingUnlikeProduct) return;
    const targetId = pendingUnlikeProduct.id;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === targetId
          ? { ...p, likedByMe: false, likes: Math.max(0, p.likes - 1) }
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
              userNickname: currentUser.name,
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
    newStatus: ListingStatus,
    soldToBuyerId?: string
  ) => {
    const targetProduct = products.find((p) => p.id === productId);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              status: newStatus,
              soldToUserId:
                newStatus === '已售出' ? soldToBuyerId || 'u-2' : p.soldToUserId,
            }
          : p
      )
    );

    if (newStatus === '已售出' && targetProduct) {
      const buyer =
        users.find((u) => u.id === (soldToBuyerId || 'u-2')) || users[1];
      setReviewModalState({
        product: { ...targetProduct, status: '已售出' },
        targetUser: buyer,
      });
      showToast('商品已標記為「已售出」！請對本次交易進行互評。');
    } else {
      showToast(`✓ 商品狀態已更新為「${newStatus}」`);
    }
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
      setProducts((prev) =>
        prev.map((p) => (p.id === editingId ? { ...p, ...productData } : p))
      );
      showToast('✓ 已儲存商品變更！');
    } else {
      const newId = `p-${Date.now()}`;
      const newProduct: Product = {
        ...productData,
        id: newId,
        sellerId: currentUser.id,
        createdAt: '2026-11-10 剛剛',
        likes: 1,
        likedByMe: false,
        qaList: [],
      };
      setProducts((prev) => [newProduct, ...prev]);

      // Check Keyword Subscriptions (第六大點之2：關鍵字訂閱自動寄信通知)
      const matchedSubs = subscriptions.filter((sub) => {
        const kw = sub.keyword.toLowerCase();
        return (
          newProduct.title.toLowerCase().includes(kw) ||
          (newProduct.courseName &&
            newProduct.courseName.toLowerCase().includes(kw)) ||
          newProduct.subCategory.toLowerCase().includes(kw)
        );
      });

      if (matchedSubs.length > 0) {
        const newLogs: EmailNotificationLog[] = matchedSubs.map((sub) => ({
          id: `mail-${Date.now()}-${sub.id}`,
          toEmail: sub.email,
          subject: `【大慶拾物所】您訂閱的關鍵字「${sub.keyword}」有新商品上架！`,
          keyword: sub.keyword,
          productId: newProduct.id,
          productTitle: newProduct.title,
          productPrice: newProduct.price,
          sentAt: '2026-11-10 剛剛',
          read: false,
        }));
        setEmailLogs((prev) => [...newLogs, ...prev]);
        setSubscriptions((prev) =>
          prev.map((s) =>
            matchedSubs.some((m) => m.id === s.id)
              ? { ...s, matchedProductIds: [newProduct.id, ...s.matchedProductIds] }
              : s
          )
        );
        showToast(
          `✓ 商品已上架！系統已自動觸發「關鍵字訂閱通知」並寄信至 ${matchedSubs[0].email}`
        );
      } else {
        showToast('✓ 商品已成功上架！');
      }
    }

    setShowListingModal(false);
    setEditingProduct(null);
  };

  // Keep only 1 chat room per counterpart user (merge any legacy duplicate rooms)
  useEffect(() => {
    if (!currentUserId) return;
    setChats((prev) => {
      const merged = consolidateChatsByPartner(prev, currentUserId);
      return merged.length === prev.length ? prev : merged;
    });
  }, [currentUserId, chats.length]);

  const handleStartChat = (product: Product) => {
    if (!currentUser) {
      setShowGoogleAuthModal(true);
      return;
    }
    if (!ensureNotSuspended('發起私訊')) return;

    const partnerId = product.sellerId;
    const autoInquiryText = `您好！我對您刊登的《${product.title}》（${formatPrice(product.price)}）有興趣，請問目前商品還在嗎？`;
    const autoInquiryMsg = {
      id: `m-${Date.now()}`,
      senderId: currentUser.id,
      text: autoInquiryText,
      imageUrl: product.images[0],
      timestamp: '剛剛',
    };

    const existing = chats.find((t) => {
      const involvesMe = t.buyerId === currentUser.id || t.sellerId === currentUser.id;
      if (!involvesMe) return false;
      const otherId = t.buyerId === currentUser.id ? t.sellerId : t.buyerId;
      return otherId === partnerId;
    });

    if (existing) {
      const lastMsg = existing.messages[existing.messages.length - 1];
      const alreadySentSame = lastMsg && lastMsg.text === autoInquiryText;

      setChats((prev) => {
        const updated: ChatThread = {
          ...existing,
          productId: product.id,
          updatedAt: '剛剛',
          unreadCount: 0,
          messages: alreadySentSame
            ? existing.messages
            : [...existing.messages, autoInquiryMsg],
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
        updatedAt: '剛剛',
        unreadCount: 0,
        messages: [autoInquiryMsg],
      };
      setChats((prev) => [newThread, ...prev]);
      setActiveChatThreadId(newThread.id);
    }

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

    setChats((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        return {
          ...t,
          updatedAt: '剛剛',
          unreadCount: 0,
          messages: [
            ...t.messages,
            {
              id: `m-${Date.now()}`,
              senderId: currentUser.id,
              text,
              imageUrl,
              timestamp: '剛剛',
              hasExternalLinkWarning: risk.hasUrl || risk.hasScamKeyword,
            },
          ],
        };
      })
    );
  };

  const handleSubmitReview = (
    targetUserId: string,
    productId: string,
    productTitle: string,
    rating: number,
    comment: string,
    tags: string[],
    role: '買家評價賣家' | '賣家評價買家',
    images: string[] = []
  ) => {
    if (!currentUser) return;
    if (!ensureNotSuspended('送出評價')) return;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== targetUserId) return u;
        const nextCount = u.ratingCount + 1;
        const nextAvg =
          (u.ratingAvg * u.ratingCount + rating) / nextCount;
        return {
          ...u,
          ratingCount: nextCount,
          ratingAvg: Number(nextAvg.toFixed(1)),
          reviews: [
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
          ],
        };
      })
    );
    showToast(`★ 已送出 ${rating} 星評價！已即時更新至對方個人誠信檔案。`);
  };

  const handleSubmitReport = (
    targetType: '商品檢舉' | '私訊檢舉' | '面交放鳥/未完成交易爭議',
    reason: ReportReason,
    description: string,
    product?: Product,
    reportedUser?: UserProfile
  ) => {
    const sellerObj =
      reportedUser ||
      users.find((u) => u.id === product?.sellerId) ||
      users[5];

    const newCase: ReportCase = {
      id: `rep-${Date.now()}`,
      targetType,
      productId: product?.id,
      productTitle: product?.title || '站內私訊對話檢舉',
      reportedUserId: sellerObj.id,
      reportedUserName: `${sellerObj.name} (${sellerObj.studentIdMasked})`,
      reporterName: currentUser ? `${currentUser.name}` : '匿名同學',
      reason,
      description,
      createdAt: '2026-11-10 剛剛',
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

  const currentBanner = announcements[bannerIdx] || announcements[0];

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

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  sessionStorage.removeItem(`admin_unlocked_${adminGateKey}`);
                  setAdminUnlockedTick((n) => n + 1);
                }}
                className="px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold transition-colors"
              >
                鎖定後台
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/')}
                className="px-4 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <span>返回前台二手交換平台</span>
                <span>→</span>
              </button>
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
                const bodyText = `您好 ${seller?.nickname || ''}：\n\n您於大慶拾物所刊登的商品《${itemTitle}》因「${reasonText}」已由管理員強制下架。如有疑問請與拾物者平台管理團隊聯繫。\n\n大慶拾物所（拾物者）`;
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
            onUpdateUserAccountStatus={(userId, status, warningNote, reportId) => {
              const targetUser = users.find((u) => u.id === userId);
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
                    ? '停權期間將無法刊登商品、發布求購或使用私訊功能，您目前上架中的商品亦已自動下架。如有申訴需求請聯繫拾物者平台管理團隊。'
                    : '請留意平台交易規範與面交守時約定，累犯將可能面臨停權處分。'
                }\n\n大慶拾物所（拾物者）`;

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
    <div className="min-h-screen flex flex-col bg-paper text-ink pb-16 md:pb-0">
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
      <header className="sticky top-0 z-30 bg-paper-card/95 backdrop-blur-sm border-b border-paper-border shadow-subtle">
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
          <div className="flex items-center gap-2 shrink-0">
            {/* Post Item Button (Desktop & Tablet; on Mobile also in Bottom Nav) */}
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
              className="hidden sm:flex px-3.5 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs sm:text-sm font-bold items-center gap-1.5 shadow-sm transition-colors"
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
                setShowChatModal(true);
              }}
              className="relative p-2 rounded-lg border border-paper-border bg-paper hover:border-csmu text-ink transition-colors"
              title="站內私訊訊息匣"
            >
              <MessageSquare className="w-4 h-4" />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-terracotta text-white font-mono text-[10px] font-bold flex items-center justify-center">
                  {unreadChatCount}
                </span>
              )}
            </button>

            {/* User Avatar & Dropdown Menu */}
            <div className="relative">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => setShowAvatarMenu(!showAvatarMenu)}
                  className="p-2 rounded-full border border-paper-border bg-paper hover:border-csmu text-ink hover:text-csmu transition-colors flex items-center justify-center"
                  title={`${currentUser.name}（${currentUser.isGoogleVerified ? 'Google 已驗證' : '未驗證買家'}）`}
                  aria-label="個人帳號選單"
                >
                  <User className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowGoogleAuthModal(true)}
                  className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg border border-paper-border bg-paper hover:border-csmu text-xs font-bold text-ink flex items-center gap-1"
                >
                  <User className="w-4 h-4 text-csmu" />
                  <span>登入</span>
                </button>
              )}

            </div>
          </div>
        </div>
      </header>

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
                    {products.filter((p) => p.likedByMe).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPersonalTab('subscriptions');
                    setActiveView('personal');
                    setShowAvatarMenu(false);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg text-left hover:bg-paper-muted flex items-center justify-between font-medium text-ink transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-csmu" />
                    <span>關鍵字訂閱</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-csmu-light text-csmu font-mono text-[11px] font-semibold">
                    {emailLogs.length} 封信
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
                  setShowAvatarMenu(false);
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-5 sm:space-y-8">
        {/* ==================== VIEW 1: HOME (首頁) ==================== */}
        {activeView === 'home' && (
          <>
            {/* 1. Carousel Announcement Banner (輪播公告欄：校園活動、公益二手書募集、平台防詐提醒) */}
            {currentBanner && (
              <section className="relative rounded-xl overflow-hidden border border-paper-border shadow-card">
                <div
                  className={`p-4 sm:p-8 transition-colors ${
                    currentBanner.theme === 'forest'
                      ? 'bg-[#174939] text-white'
                      : currentBanner.theme === 'amber'
                      ? 'bg-[#6E3B1E] text-white'
                      : 'bg-[#232624] text-white'
                  }`}
                >
                  <div className="max-w-3xl space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="px-2 py-0.5 rounded bg-white/15 text-amber-200 text-[11px] sm:text-xs font-bold tracking-wide">
                        {currentBanner.tag}
                      </span>
                      <span className="text-[11px] sm:text-xs font-mono text-stone-300 truncate max-w-full">
                        {currentBanner.metaInfo}
                      </span>
                    </div>

                    <h2 className="font-serif text-base sm:text-2xl font-bold leading-snug">
                      {currentBanner.title}
                    </h2>

                    <p className="text-xs sm:text-sm text-stone-200 leading-relaxed line-clamp-2 sm:line-clamp-none">
                      {currentBanner.summary}
                    </p>

                    <div className="pt-1.5 sm:pt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleBannerAction(currentBanner)}
                        className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-white text-ink hover:bg-amber-100 text-xs font-bold transition-colors shadow-sm shrink-0"
                      >
                        {currentBanner.ctaLabel} →
                      </button>

                      {/* Carousel Dots & Prev/Next Controls */}
                      <div className="flex items-center gap-1 sm:gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() =>
                            setBannerIdx(
                              (prev) =>
                                (prev - 1 + announcements.length) %
                                announcements.length
                            )
                          }
                          className="p-1 sm:p-1.5 rounded bg-white/10 hover:bg-white/20 text-white"
                          title="上一則公告"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        {announcements.map((ann, idx) => (
                          <button
                            key={ann.id}
                            type="button"
                            onClick={() => setBannerIdx(idx)}
                            className={`transition-all ${
                              bannerIdx === idx
                                ? 'bg-white text-ink font-bold px-2 py-0.5 sm:py-1 rounded text-[11px]'
                                : 'bg-white/20 text-stone-300 hover:bg-white/30 w-2 h-2 sm:w-auto sm:h-auto sm:px-2 sm:py-1 rounded-full sm:rounded text-[11px]'
                            }`}
                          >
                            <span className={bannerIdx === idx ? 'inline' : 'hidden sm:inline'}>
                              {ann.tag}
                            </span>
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setBannerIdx((prev) => (prev + 1) % announcements.length)
                          }
                          className="p-1 sm:p-1.5 rounded bg-white/10 hover:bg-white/20 text-white"
                          title="下一則公告"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* 5. Latest Listed Products Section (最新上架商品區 + 分類瀏覽與排序) */}
            <section id="home-products" className="space-y-3 sm:space-y-4 scroll-mt-20">
              {/* Inline Filter & Sort Panel (same as browse view) */}
              <div className="p-3.5 sm:p-5 rounded-xl bg-paper-card border border-paper-border shadow-subtle space-y-3 sm:space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-paper-border pb-2.5 sm:pb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <SlidersHorizontal className="w-4 h-4 text-csmu shrink-0" />
                    <h2 className="text-sm sm:text-base font-bold text-ink truncate">
                      最新上架與分類排序
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted text-xs font-semibold text-ink-muted flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">重設所有篩選條件</span>
                    <span className="sm:hidden">重設</span>
                  </button>
                </div>

                {/* Row 1: Category Pills */}
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-ink-muted block">
                    1. 商品大分類：
                  </span>
                  <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 pb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setSelectedSubCategory('全部');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border shrink-0 transition-colors ${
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
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border shrink-0 transition-colors ${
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
                <div className="pt-2 border-t border-paper-border">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-ink-muted shrink-0">
                        2. 排序方式：
                      </label>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="px-3 py-1.5 rounded border border-csmu bg-csmu-light/40 text-xs font-bold text-csmu-dark"
                      >
                        <option value="random">預設隨機（收藏與急售優先）</option>
                        <option value="latest">從新到舊（最新上架）</option>
                        <option value="oldest">由舊到新（最早刊登）</option>
                        <option value="price_asc">價格由低到高</option>
                        <option value="price_desc">價格由高到低</option>
                      </select>
                    </div>

                    <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-paper-border bg-paper hover:border-csmu font-semibold text-ink cursor-pointer transition-colors">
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
                        className="w-[18px] h-[18px] rounded border-paper-border accent-csmu cursor-pointer"
                      />
                      <span>僅看「可議價」</span>
                    </label>

                    <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-paper-border bg-paper hover:border-csmu font-semibold text-csmu-dark cursor-pointer transition-colors">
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
                        className="w-[18px] h-[18px] rounded border-paper-border accent-csmu cursor-pointer"
                      />
                      <span>僅看「免費商品」</span>
                    </label>

                    <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-paper-border bg-paper hover:border-terracotta font-semibold text-terracotta-dark cursor-pointer transition-colors">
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
                        className="w-[18px] h-[18px] rounded border-paper-border accent-terracotta cursor-pointer"
                      />
                      <span>僅看「急售」</span>
                    </label>

                    <span className="ml-auto font-mono text-ink-muted">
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
              const respondText = `您好！我看到您在求購專區徵求《${post.title}》（${post.budgetText}），我手邊有這件商品，方便討論細節與面交時間嗎？`;
              const respondMsg = {
                id: `m-${Date.now()}`,
                senderId: currentUser.id,
                text: respondText,
                timestamp: '剛剛',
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
                setChats((prev) => {
                  const updated: ChatThread = {
                    ...existingThread,
                    updatedAt: '剛剛',
                    unreadCount: existingThread.unreadCount + 1,
                    messages: [...existingThread.messages, respondMsg],
                  };
                  return [updated, ...prev.filter((t) => t.id !== existingThread.id)];
                });
                setActiveChatThreadId(existingThread.id);
              } else {
                const fallbackProductId = products[0]?.id || 'p-1';
                const newThread: ChatThread = {
                  id: `chat-${Date.now()}`,
                  productId: fallbackProductId,
                  buyerId: partnerId,
                  sellerId: currentUser.id,
                  updatedAt: '剛剛',
                  unreadCount: 1,
                  messages: [respondMsg],
                };
                setChats((prev) => [newThread, ...prev]);
                setActiveChatThreadId(newThread.id);
              }

              // Record email notification for the requester (persisted to Supabase email_logs)
              const requesterUser = users.find((u) => u.id === post.requesterId);
              const targetEmail = requesterUser?.email || 'member@csmu.edu.tw';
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
                bodyText: `您好 ${post.requesterName}：\n\n${currentUser.nickname} 在求購專區回應了您的需求《${post.title}》（${post.budgetText}）：\n\n「${respondText}」\n\n請登入大慶拾物所查看站內私訊！`,
              });

              showToast(
                `✓ 已向「${post.requesterName}」開啟私訊並發送電子信箱通知（${targetEmail}）！`
              );
              setShowChatModal(true);
            }}
            onMarkWantedFulfilled={(postId) => {
              setWantedPosts((prev) =>
                prev.map((w) =>
                  w.id === postId ? { ...w, status: '已徵得' } : w
                )
              );
              showToast('✓ 已將求購需求標記為「已徵得」！');
            }}
            onRemoveWantedPost={(postId) => {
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
            allProducts={products}
            allUsers={users}
            subscriptions={subscriptions}
            emailLogs={emailLogs}
            initialTab={personalTab}
            onSelectProduct={setSelectedProduct}
            onToggleLike={handleToggleLike}
            onChangeProductStatus={handleChangeProductStatus}
            onEditProduct={(prod) => {
              if (!ensureNotSuspended('編輯商品')) return;
              setEditingProduct(prod);
              setShowListingModal(true);
            }}
            onOpenNewListing={() => {
              if (!ensureNotSuspended('刊登商品')) return;
              setEditingProduct(null);
              setShowListingModal(true);
            }}
            onOpenPublicProfile={(uid) => setInspectedUserId(uid)}
            onAddSubscription={(keyword, categoryFilter) => {
              const newSub: KeywordSubscription = {
                id: `sub-${Date.now()}`,
                keyword,
                categoryFilter,
                email: currentUser.email,
                createdAt: '2026-11-10',
                matchedProductIds: [],
              };
              setSubscriptions((prev) => [newSub, ...prev]);
              showToast(
                `已新增關鍵字「${keyword}」訂閱！有賣家上架將自動寄信至 ${currentUser.email}`
              );
            }}
            onRemoveSubscription={(subId) => {
              setSubscriptions((prev) => prev.filter((s) => s.id !== subId));
              showToast('已移除關鍵字訂閱');
            }}
            onUpdateProfile={(nickname, department, bio) => {
              setUsers((prev) =>
                prev.map((u) =>
                  u.id === currentUser.id ? { ...u, nickname, department, bio } : u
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
      <footer className="bg-paper-muted border-t border-paper-border mt-12 py-8 px-4 text-xs text-ink-muted">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="space-y-2">
            <h3 className="font-serif text-sm font-bold text-ink">
              大慶拾物所｜中山醫生活圈二手交流站
            </h3>
            <p className="leading-relaxed">
              由「拾物者」品牌獨立營運，服務大慶與中山醫周邊生活圈的無金流二手教材、宿舍家電與公益漂書交流站。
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
            <h4 className="font-bold text-ink">品牌電子報</h4>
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
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (手機版專屬底部導覽列) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-paper-card/95 backdrop-blur-md border-t border-paper-border px-2 py-1.5 grid grid-cols-4 items-center shadow-2xl">
        <button
          type="button"
          onClick={() => {
            setActiveView('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center py-1 gap-0.5 rounded-lg text-[11px] font-bold transition-colors ${
            activeView === 'home' ? 'text-csmu' : 'text-ink-muted'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>首頁</span>
        </button>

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
          className="flex flex-col items-center justify-center -mt-3 py-2 px-2 rounded-xl bg-csmu text-white text-[11px] font-bold shadow-md border border-csmu-dark"
        >
          <Plus className="w-4 h-4" />
          <span>我要上架</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView('wanted');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`relative flex flex-col items-center justify-center py-1 gap-0.5 rounded-lg text-[11px] font-bold transition-colors ${
            activeView === 'wanted' ? 'text-csmu' : 'text-ink-muted'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>求購專區</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!currentUser) {
              setShowGoogleAuthModal(true);
              return;
            }
            setActiveView('personal');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center py-1 gap-0.5 rounded-lg text-[11px] font-bold transition-colors ${
            activeView === 'personal' ? 'text-csmu' : 'text-ink-muted'
          }`}
        >
          <User className="w-4 h-4" />
          <span>我的管理</span>
        </button>
      </nav>

      {/* ==================== MODALS ==================== */}

      {/* 1. Product Detail Modal (商品卡詳細頁) */}
      {liveSelectedProduct && (
        <ProductDetailModal
          product={liveSelectedProduct}
          seller={
            users.find((u) => u.id === liveSelectedProduct.sellerId) || users[0]
          }
          currentUser={currentUser}
          allProducts={products}
          allUsers={users}
          onClose={() => setSelectedProduct(null)}
          onSelectProduct={setSelectedProduct}
          onToggleLike={handleToggleLike}
          onStartChat={handleStartChat}
          onOpenSellerProfile={(sid) => setInspectedUserId(sid)}
          onAddQuestion={handleAddQuestion}
          onReplyQuestion={handleReplyQuestion}
          onChangeStatus={handleChangeProductStatus}
          onEditProduct={(prod) => {
            setSelectedProduct(null);
            setEditingProduct(prod);
            setShowListingModal(true);
          }}
          onOpenReport={(targetType, prod) => {
            setReportModalState({
              targetType,
              product: prod,
              reportedUser: users.find((u) => u.id === prod.sellerId),
            });
          }}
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
          threads={chats}
          activeThreadId={activeChatThreadId}
          currentUser={currentUser}
          allProducts={products}
          allUsers={users}
          onSelectThread={setActiveChatThreadId}
          onClose={() => setShowChatModal(false)}
          onSendMessage={handleSendMessage}
          onChangeProductStatus={handleChangeProductStatus}
          onOpenProductDetail={(prod) => {
            setShowChatModal(false);
            setSelectedProduct(prod);
          }}
          onOpenReviewModal={(prod, partner, tid) => {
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
          user={users.find((u) => u.id === inspectedUserId) || users[0]}
          allProducts={products}
          onClose={() => setInspectedUserId(null)}
          onSelectProduct={setSelectedProduct}
        />
      )}

      {/* 5. Mutual Review & Dispute Modal (交易完成互評 & 未完成交易守時紀錄) */}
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
          onClose={() => setReportModalState(null)}
          onSubmitReport={(reason, desc) => {
            handleSubmitReport(
              reportModalState.targetType,
              reason,
              desc,
              reportModalState.product,
              reportModalState.reportedUser
            );
          }}
        />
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
            className="bg-white text-ink border border-paper-border rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-paper-border bg-paper flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.png"
                  alt="拾物所 Logo"
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
                <div>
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
                className="text-xs font-bold text-ink-muted hover:text-ink px-2 py-1"
              >
                關閉
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm text-ink-muted leading-relaxed">
              <section className="space-y-2">
                <h4 className="font-serif text-sm sm:text-base font-bold text-ink border-l-4 border-csmu pl-2.5">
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
                <h4 className="font-serif text-sm sm:text-base font-bold text-ink border-l-4 border-csmu pl-2.5">
                  二、在地當面交換，省下看不見的包材與物流浪費
                </h4>
                <p>
                  相較於一般網購二手平台需要消耗破壞袋、紙箱、防撞氣泡膜並經由貨車跨縣市配送，本平台鼓勵在周邊公開地標<strong className="text-ink">當面驗貨交接</strong>——不僅讓交易更安全透明，每一次面交更能直接省下約 <span className="font-mono text-ink font-semibold">0.12～0.48 kg</span> 一次性網購包材與 <span className="font-mono text-ink font-semibold">0.45～1.35 kg CO2e</span> 的物流運輸碳排。
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-serif text-sm sm:text-base font-bold text-ink border-l-4 border-csmu pl-2.5">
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
                <h4 className="font-serif text-sm sm:text-base font-bold text-ink border-l-4 border-terracotta pl-2.5">
                  四、從拾物所出發，走進更廣的永續行動
                </h4>
                <p>
                  「拾物所」只是第一步，將來我們會陸續推動社區公園清理、淨街行動與環境議題講座——從「拾起一件好物」到「拾起對環境的在乎」，邀請你一起把環保變成日常裡最自然的小事。
                </p>
              </section>
            </div>

            <div className="px-6 py-3 border-t border-paper-border bg-paper flex justify-end">
              <button
                type="button"
                onClick={() => setShowMissionModal(false)}
                className="px-5 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold transition-colors"
              >
                開始逛逛二手好物
              </button>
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

      {/* 7. Google OAuth Onboarding Modal (身分與暱稱設定) */}
      {pendingGoogleUser && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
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
            className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl"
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
            className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl"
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


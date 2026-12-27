import React, { useState, useEffect, useRef } from 'react';
import { uploadImageToSupabase } from '../lib/supabase';
import {
  X,
  Send,
  Image as ImageIcon,
  ShieldAlert,
  Flag,
  CheckCircle2,
  ExternalLink,
  AlertOctagon,
  MessageSquare,
  Star,
  ArrowLeft,
  User,
  Trash2,
  Search,
} from 'lucide-react';
import { ChatThread, ListingStatus, Product, UserProfile } from '../types';
import { QUICK_CHAT_PHRASES } from '../data/csmuData';
import { detectExternalLinkOrRisk, formatDeptGrade, formatPrice } from '../utils/helpers';

interface ChatDrawerModalProps {
  threads: ChatThread[];
  activeThreadId: string | null;
  currentUser: UserProfile;
  allProducts: Product[];
  allUsers: UserProfile[];
  initialView?: 'list' | 'room';
  returnProduct?: Product | null;
  pendingInquiryProduct?: Product | null;
  onDismissPendingInquiry?: () => void;
  onReturnToProduct?: () => void;
  onSelectThread: (threadId: string) => void;
  onDeleteThread?: (threadId: string) => void;
  onClose: () => void;
  onSendMessage: (threadId: string, text: string, imageUrl?: string) => void;
  onChangeProductStatus: (
    productId: string,
    newStatus: ListingStatus
  ) => void;
  onOpenProductDetail: (product: Product) => void;
  onOpenPartnerProfile?: (partnerId: string) => void;
  onOpenReviewModal: (partnerUser: UserProfile, product?: Product, threadId?: string) => void;
  onOpenReportModal: (
    targetType: '私訊檢舉' | '面交放鳥/未完成交易爭議',
    product?: Product,
    reportedUser?: UserProfile
  ) => void;
}

export const ChatDrawerModal: React.FC<ChatDrawerModalProps> = ({
  threads,
  activeThreadId,
  currentUser,
  allProducts,
  allUsers,
  initialView = 'list',
  returnProduct,
  pendingInquiryProduct,
  onDismissPendingInquiry,
  onReturnToProduct,
  onSelectThread,
  onDeleteThread,
  onClose,
  onSendMessage,
  onChangeProductStatus,
  onOpenProductDetail,
  onOpenPartnerProfile,
  onOpenReviewModal,
  onOpenReportModal,
}) => {
  const [inputText, setInputText] = useState('');
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  // On mobile, start on list when opened from header icon; start in room when opened from product/wanted
  const [mobileShowList, setMobileShowList] = useState(initialView === 'list');
  const [swipedThreadId, setSwipedThreadId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{ id: string; offset: number } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; id: string; lockedHorizontal: boolean } | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  // Helper: unread strictly means the OTHER party sent the latest message
  const isThreadUnreadForMe = (t: ChatThread): boolean => {
    if (t.unreadCount <= 0 || t.messages.length === 0) return false;
    const lastMsg = t.messages[t.messages.length - 1];
    return Boolean(lastMsg && lastMsg.senderId !== currentUser.id);
  };

  // Only display non-empty threads involving currentUser, strictly 1 per partner, unread first
  const visibleThreads = (() => {
    const seenPartners = new Set<string>();
    const result: ChatThread[] = [];
    for (const t of threads) {
      if (t.messages.length === 0) continue;
      if (t.buyerId !== currentUser.id && t.sellerId !== currentUser.id) continue;
      const partner = t.buyerId === currentUser.id ? t.sellerId : t.buyerId;
      if (seenPartners.has(partner)) continue;
      seenPartners.add(partner);
      result.push(t);
    }
    return result;
  })();

  // Sort threads so unread messages for ME automatically float to the top, then filter by search query
  const sortedThreads = [...visibleThreads]
    .sort((a, b) => (isThreadUnreadForMe(b) ? 1 : 0) - (isThreadUnreadForMe(a) ? 1 : 0))
    .filter((t) => {
      const q = chatSearchQuery.trim().toLowerCase();
      if (!q) return true;
      const otherId = t.buyerId === currentUser.id ? t.sellerId : t.buyerId;
      const otherUser = allUsers.find((u) => u.id === otherId);
      const prod = allProducts.find((p) => p.id === t.productId);
      const haystack = [
        otherUser?.nickname || '',
        otherUser?.department || '',
        prod?.title || '',
        ...t.messages.map((m) => m.text),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

  const activeThread = activeThreadId
    ? threads.find((t) => t.id === activeThreadId) || null
    : null;

  const scrollToLatestMessage = (smooth = false) => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  useEffect(() => {
    if (!activeThread) return;
    const raf = window.requestAnimationFrame(() => {
      scrollToLatestMessage(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeThread?.id, activeThread?.messages.length, mobileShowList]);

  const activeProduct = activeThread
    ? allProducts.find((p) => p.id === activeThread.productId)
    : undefined;

  const partnerId = activeThread
    ? activeThread.buyerId === currentUser.id
      ? activeThread.sellerId
      : activeThread.buyerId
    : undefined;

  const partnerUser = partnerId
    ? allUsers.find((u) => u.id === partnerId)
    : undefined;

  const isSellerInActiveThread = Boolean(
    activeProduct && activeProduct.sellerId === currentUser.id
  );

  const hasAlreadyReviewedPartner = Boolean(
    partnerUser &&
      partnerUser.reviews.some((r) => r.reviewerId === currentUser.id)
  );

  const liveInputRisk = detectExternalLinkOrRisk(inputText);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !inputText.trim()) return;
    onSendMessage(activeThread.id, inputText.trim());
    setInputText('');
  };

  const handleQuickPhrase = (phrase: string) => {
    if (!activeThread) return;
    onSendMessage(activeThread.id, phrase);
  };

  const handleLocalPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeThread) return;
    try {
      const url = await uploadImageToSupabase(file, 'chats');
      if (url) {
        onSendMessage(activeThread.id, '[已傳送照片]', url);
      }
    } catch {
      // ignore failed upload
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-paper-card border-t sm:border border-paper-border sm:rounded-xl max-w-5xl w-full h-[100dvh] sm:h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-paper border-b border-paper-border flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {initialView === 'room' && returnProduct && !mobileShowList ? (
              <button
                type="button"
                onClick={() => onReturnToProduct?.()}
                className="p-1.5 -ml-1.5 rounded-lg text-ink hover:bg-paper-muted flex items-center shrink-0 transition-colors"
                aria-label="返回商品頁"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : !mobileShowList ? (
              <>
                <button
                  type="button"
                  onClick={() => setMobileShowList(true)}
                  className="md:hidden p-1.5 -ml-1.5 rounded-lg text-ink hover:bg-paper-muted flex items-center shrink-0 transition-colors"
                  aria-label="返回所有聊天室"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="hidden md:flex p-1.5 -ml-1.5 rounded-lg text-ink hover:bg-paper-muted items-center shrink-0 transition-colors"
                  aria-label="返回"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 -ml-1.5 rounded-lg text-ink hover:bg-paper-muted flex items-center shrink-0 transition-colors"
                aria-label="返回"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}

            {!mobileShowList && partnerUser ? (
              <button
                type="button"
                onClick={() => onOpenPartnerProfile?.(partnerUser.id)}
                className="flex items-center gap-2 min-w-0 group text-left"
                title="點擊查看對方個人檔案與評價"
              >
                <div className="w-7 h-7 rounded-full overflow-hidden border border-paper-border bg-paper-muted flex items-center justify-center shrink-0">
                  {partnerUser.avatar ? (
                    <img
                      src={partnerUser.avatar}
                      alt={partnerUser.nickname || partnerUser.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-4 h-4 text-ink-faint" />
                  )}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-ink group-hover:text-csmu truncate transition-colors">
                  {partnerUser.nickname || partnerUser.name}
                </h2>
              </button>
            ) : (
              <>
                <MessageSquare className="w-4 h-4 text-csmu shrink-0 hidden sm:block" />
                <h2 className="text-sm sm:text-base font-bold text-ink truncate">
                  所有聊天室
                </h2>
              </>
            )}
          </div>

          {!mobileShowList && partnerUser && !activeProduct && (
            <div className="flex items-center gap-1.5 shrink-0">
              {hasAlreadyReviewedPartner ? (
                <span className="px-2 py-1 rounded bg-paper-muted text-ink-muted text-[11px] font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-csmu" />
                  <span>已評價</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenReviewModal(partnerUser, undefined, activeThread?.id)}
                  className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1"
                >
                  <Star className="w-3 h-3 fill-current" />
                  <span>給予評價</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onOpenReportModal('私訊檢舉', undefined, partnerUser)
                }
                className="px-2 py-1 rounded text-[11px] sm:text-xs text-ink-muted hover:text-terracotta hover:bg-terracotta-light/50 flex items-center gap-1"
                title="檢舉對話或爭議回報"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>檢舉/爭議</span>
              </button>
            </div>
          )}
        </div>

        {/* Anti-Scam Persistent Banner */}
        <div className="px-3.5 sm:px-4 py-1.5 sm:py-2 bg-amber-100/90 border-b border-amber-300 text-amber-950 text-[11px] sm:text-xs flex items-center gap-1.5 font-medium shrink-0">
          <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-terracotta shrink-0" />
          <span className="truncate">
            防詐警示：請謹慎點擊外部點數卡或假賣貨便連結，建議選擇校內地點交易。
          </span>
        </div>

        {/* Main Split Layout */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0">
          {/* Left Thread List (4 cols on desktop, toggled on mobile) */}
          <div
            className={`${
              mobileShowList ? 'flex' : 'hidden md:flex'
            } md:col-span-4 border-r border-paper-border bg-paper overflow-y-auto flex-col min-h-0`}
          >
            <div className="p-2.5 border-b border-paper-border space-y-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-faint absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  placeholder="搜尋聊天室（暱稱、商品或對話內容）..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-paper-border bg-paper-card text-xs text-ink placeholder:text-ink-faint focus:outline-none focus:border-csmu"
                />
                {chatSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setChatSearchQuery('')}
                    aria-label="清除搜尋"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="px-0.5 text-[11px] font-bold text-ink-muted flex items-center justify-between">
                <span>
                  {chatSearchQuery.trim()
                    ? `搜尋結果 (${sortedThreads.length})`
                    : `進行中的相談對話 (${visibleThreads.length})`}
                </span>
              </div>
            </div>

            {sortedThreads.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-muted">
                {chatSearchQuery.trim()
                  ? `找不到包含「${chatSearchQuery}」的聊天室`
                  : '尚無私訊紀錄，在商品頁點擊「聯絡賣家」即可開始對話！'}
              </div>
            ) : (
              <div className="divide-y divide-paper-border">
                {sortedThreads.map((t) => {
                  const otherId =
                    t.buyerId === currentUser.id ? t.sellerId : t.buyerId;
                  const otherUser = allUsers.find((u) => u.id === otherId);
                  const lastMsg = t.messages[t.messages.length - 1];
                  const isSelected = activeThread?.id === t.id;
                  const hasUnread = isThreadUnreadForMe(t);
                  const isSwiped = swipedThreadId === t.id;
                  const translateX =
                    dragState && dragState.id === t.id
                      ? dragState.offset
                      : isSwiped
                      ? -80
                      : 0;

                  return (
                    <div
                      key={t.id}
                      className="relative overflow-hidden bg-paper group"
                    >
                      {/* Red Delete Action Revealed on Left Swipe */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSwipedThreadId(null);
                          setDragState(null);
                          onDeleteThread?.(t.id);
                        }}
                        className="absolute inset-y-0 right-0 w-20 bg-red-600 hover:bg-red-700 text-white flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition-colors"
                        aria-label="刪除聊天室"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>刪除</span>
                      </button>

                      {/* Foreground Swipeable Row */}
                      <div
                        onTouchStart={(e) => {
                          const touch = e.touches[0];
                          if (!touch) return;
                          touchStartRef.current = {
                            x: touch.clientX,
                            y: touch.clientY,
                            id: t.id,
                            lockedHorizontal: false,
                          };
                        }}
                        onTouchMove={(e) => {
                          const start = touchStartRef.current;
                          const touch = e.touches[0];
                          if (!start || !touch || start.id !== t.id) return;
                          const dx = touch.clientX - start.x;
                          const dy = touch.clientY - start.y;
                          if (!start.lockedHorizontal) {
                            if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
                              touchStartRef.current = null;
                              setDragState(null);
                              return;
                            }
                            if (Math.abs(dx) > 8) {
                              start.lockedHorizontal = true;
                            } else {
                              return;
                            }
                          }
                          const base = swipedThreadId === t.id ? -80 : 0;
                          const nextOffset = Math.max(-88, Math.min(0, base + dx));
                          setDragState({ id: t.id, offset: nextOffset });
                        }}
                        onTouchEnd={() => {
                          if (dragState && dragState.id === t.id) {
                            if (dragState.offset <= -36) {
                              setSwipedThreadId(t.id);
                            } else {
                              setSwipedThreadId(null);
                            }
                          }
                          touchStartRef.current = null;
                          setDragState(null);
                        }}
                        style={{
                          transform: `translateX(${translateX}px)`,
                          transition:
                            dragState && dragState.id === t.id
                              ? 'none'
                              : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                        onClick={() => {
                          if (swipedThreadId === t.id) {
                            setSwipedThreadId(null);
                            return;
                          }
                          if (swipedThreadId) {
                            setSwipedThreadId(null);
                          }
                          onSelectThread(t.id);
                          setMobileShowList(false);
                        }}
                        className={`relative z-10 w-full p-3.5 text-left flex items-center gap-3 cursor-pointer select-none ${
                          isSelected
                            ? 'bg-csmu-light border-l-4 border-l-csmu'
                            : 'bg-paper hover:bg-paper-muted'
                        }`}
                      >
                        <div className="w-11 h-11 rounded-full overflow-hidden border border-paper-border bg-paper-muted flex items-center justify-center shrink-0">
                          {otherUser?.avatar ? (
                            <img
                              src={otherUser.avatar}
                              alt={otherUser.nickname || otherUser.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-5 h-5 text-ink-faint" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-ink truncate">
                              {otherUser?.nickname || otherUser?.name || '同學'}
                            </span>
                            <span className="text-[10px] font-mono text-ink-faint shrink-0">
                              {t.updatedAt}
                            </span>
                          </div>

                          {otherUser?.department && (
                            <p className="text-[11px] font-medium text-csmu truncate">
                              {formatDeptGrade(otherUser.department)}
                            </p>
                          )}

                          <p
                            className={`text-xs truncate ${
                              hasUnread ? 'font-bold text-ink' : 'text-ink-muted'
                            }`}
                          >
                            {lastMsg?.text || '點擊開始對話'}
                          </p>
                        </div>
                        {hasUnread && (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-red-100 shrink-0"
                            title={`${t.unreadCount} 則未讀訊息`}
                          />
                        )}
                        {/* Subtle desktop hover delete trigger */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteThread?.(t.id);
                          }}
                          className="hidden md:flex opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-ink-faint hover:text-red-600 hover:bg-red-50 transition-all shrink-0"
                          title="刪除聊天室"
                          aria-label="刪除聊天室"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Active Conversation (8 cols on desktop, default view on mobile) */}
          <div
            className={`${
              mobileShowList ? 'hidden md:flex' : 'flex'
            } md:col-span-8 flex-col min-h-0 bg-paper-card`}
          >
            {activeThread && partnerUser ? (
              <>
                {/* Pinned Product Snapshot Header (optional if product still exists) */}
                {activeProduct && (
                <div className="p-2.5 sm:p-3.5 bg-paper border-b border-paper-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 shrink-0">
                  <div
                    onClick={() => onOpenProductDetail(activeProduct)}
                    className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group min-w-0"
                  >
                    <img
                      src={activeProduct.images[0]}
                      alt={activeProduct.title}
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg object-cover border border-paper-border shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-csmu text-white shrink-0">
                          {activeProduct.status}
                        </span>
                        <span className="text-xs font-bold text-ink truncate group-hover:text-csmu">
                          {activeProduct.title}
                        </span>
                        <ExternalLink className="w-3 h-3 text-ink-faint shrink-0" />
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] sm:text-xs">
                        <span className="font-mono font-bold text-terracotta-dark shrink-0">
                          {formatPrice(activeProduct.price)}
                        </span>
                        <span className="text-ink-muted truncate">
                          ｜{partnerUser.nickname}
                          {partnerUser.department ? `（${formatDeptGrade(partnerUser.department)}）` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions: Seller Status Control / Account Review / Report */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    {isSellerInActiveThread && activeProduct.status !== '已售出' && (
                      <button
                        type="button"
                        onClick={() => onChangeProductStatus(activeProduct.id, '已售出')}
                        className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded bg-csmu hover:bg-csmu-dark text-white text-[11px] sm:text-xs font-semibold flex items-center gap-1 shrink-0"
                      >
                        <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        <span>標記已售出</span>
                      </button>
                    )}

                    {hasAlreadyReviewedPartner ? (
                      <span className="px-2.5 py-1 rounded bg-paper-muted text-ink-muted text-[11px] sm:text-xs font-bold flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-csmu" />
                        <span>已完成評價</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenReviewModal(partnerUser, activeProduct, activeThread.id)
                        }
                        className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 shrink-0"
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>給予評價</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        onOpenReportModal(
                          '面交放鳥/未完成交易爭議',
                          activeProduct,
                          partnerUser
                        )
                      }
                      className="px-2 py-1 rounded text-[11px] sm:text-xs text-ink-muted hover:text-terracotta hover:bg-terracotta-light/50 flex items-center gap-1 shrink-0"
                      title="檢舉對話或回報面交放鳥/描述不符"
                    >
                      <Flag className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      <span>檢舉/爭議</span>
                    </button>
                  </div>
                </div>
                )}

                {/* Messages Stream */}
                <div
                  ref={messagesContainerRef}
                  className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 bg-paper/40"
                >
                  {activeThread.messages.length === 0 && (
                    <div className="h-full flex items-center justify-center text-center px-4">
                      <p className="text-xs text-ink-faint">
                        尚未傳送訊息，可點擊下方「直接詢問此商品」或自由輸入想詢問的內容。
                      </p>
                    </div>
                  )}
                  {activeThread.messages.map((msg) => {
                    const isMine = msg.senderId === currentUser.id;
                    const riskCheck = detectExternalLinkOrRisk(msg.text);
                    const showWarning = msg.hasExternalLinkWarning || riskCheck.hasUrl || riskCheck.hasScamKeyword;

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[80%] rounded-xl px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm leading-relaxed ${
                            isMine
                              ? 'bg-csmu text-white rounded-br-none'
                              : 'bg-paper-card border border-paper-border text-ink rounded-bl-none shadow-subtle'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                          {msg.imageUrl && (
                            <img
                              src={msg.imageUrl}
                              alt="細節照片"
                              onLoad={() => scrollToLatestMessage(false)}
                              className="mt-2 rounded-lg max-h-44 object-cover border border-white/20"
                            />
                          )}
                          <span
                            className={`block text-[10px] font-mono mt-1 text-right ${
                              isMine ? 'text-csmu-light/80' : 'text-ink-faint'
                            }`}
                          >
                            {msg.timestamp}
                          </span>
                        </div>

                        {/* External URL / Scam Warning Popup right below the message */}
                        {showWarning && (
                          <div className="mt-1.5 max-w-[90%] sm:max-w-[82%] p-2.5 sm:p-3 rounded-lg bg-red-50 border-2 border-red-400 text-red-950 text-xs flex items-start gap-2 shadow-sm">
                            <AlertOctagon className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <p className="font-bold text-red-800">
                                系統安全攔截提醒：偵測到外部連結 (URL) 或高風險字眼！
                              </p>
                              <p className="leading-relaxed text-[11px] sm:text-xs">
                                {riskCheck.warningMessage ||
                                  '請勿點擊外部點數卡、假賣貨便或實名認證連結！請堅持於校園公開場合當面交易。'}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenReportModal('私訊檢舉', activeProduct, partnerUser)
                                }
                                className="underline font-bold text-red-700 hover:text-red-900"
                              >
                                立即檢舉此可疑連結 →
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Optional One-Click Product Inquiry Card (Only sent when user clicks button) */}
                {pendingInquiryProduct &&
                  pendingInquiryProduct.sellerId === partnerUser.id && (
                    <div className="px-3 py-2.5 bg-csmu-light/50 border-t border-csmu/25 flex items-center justify-between gap-2.5 shrink-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {pendingInquiryProduct.images[0] && (
                          <img
                            src={pendingInquiryProduct.images[0]}
                            alt={pendingInquiryProduct.title}
                            className="w-10 h-10 rounded object-cover border border-paper-border shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-ink truncate">
                            {pendingInquiryProduct.title}
                          </p>
                          <p className="text-[11px] font-mono font-bold text-terracotta-dark">
                            {formatPrice(pendingInquiryProduct.price)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const inquiryText = `您好！我對您刊登的《${pendingInquiryProduct.title}》（${formatPrice(pendingInquiryProduct.price)}）有興趣，請問目前商品還在嗎？`;
                            onSendMessage(
                              activeThread.id,
                              inquiryText,
                              pendingInquiryProduct.images[0]
                            );
                            onDismissPendingInquiry?.();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold whitespace-nowrap transition-colors shadow-sm"
                        >
                          直接詢問此商品
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissPendingInquiry?.()}
                          aria-label="關閉商品詢問卡片"
                          className="p-1 rounded text-ink-muted hover:text-ink hover:bg-paper-muted transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                {/* Preset Quick Phrases Bar (預設常用語句) */}
                <div className="px-3 py-2 bg-paper border-t border-paper-border flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                  <span className="text-[11px] font-semibold text-ink-faint shrink-0">
                    常用語：
                  </span>
                  {QUICK_CHAT_PHRASES.map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => handleQuickPhrase(phrase)}
                      className="px-2.5 py-1 rounded-full bg-paper-card hover:bg-csmu-light border border-paper-border hover:border-csmu text-[11px] sm:text-xs text-ink-muted hover:text-csmu-dark shrink-0 transition-colors"
                    >
                      {phrase}
                    </button>
                  ))}
                </div>

                {/* Live typing external link warning */}
                {(liveInputRisk.hasUrl || liveInputRisk.hasScamKeyword) && (
                  <div className="px-3.5 py-1.5 bg-amber-100 text-amber-950 text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border-t border-amber-300">
                    <ShieldAlert className="w-3.5 h-3.5 text-terracotta shrink-0" />
                    <span className="truncate">{liveInputRisk.warningMessage}</span>
                  </div>
                )}

                {/* Input Box */}
                <form
                  onSubmit={handleSend}
                  className="p-2.5 sm:p-3 bg-paper-card border-t border-paper-border flex items-center gap-2 shrink-0"
                >
                  <label
                    className="p-2 sm:p-2.5 rounded-lg border border-paper-border text-ink-muted hover:text-csmu hover:border-csmu transition-colors shrink-0 cursor-pointer"
                    title="從相簿選擇照片傳送"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLocalPhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="輸入私訊內容..."
                    className="flex-1 px-3 py-2 sm:py-2.5 rounded-lg border border-paper-border bg-paper text-xs sm:text-sm focus:outline-none focus:border-csmu min-w-0"
                  />
                  <button
                    type="submit"
                    className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs sm:text-sm font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>傳送</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-center text-sm text-ink-muted">
                請選擇一筆對話開始相談
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

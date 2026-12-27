import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Heart,
  MapPin,
  ShieldAlert,
  MessageSquare,
  Flag,
  Star,
  Calendar,
  Edit3,
  Sparkles,
  ExternalLink,
  User,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ListingStatus, Product, UserProfile } from '../types';
import { formatPrice, formatDeptGrade, getExpiryStatus, getUserRatingStats } from '../utils/helpers';
import { BrandLoader } from './BrandLoader';

interface ProductDetailModalProps {
  product: Product;
  seller: UserProfile;
  currentUser: UserProfile | null;
  allProducts: Product[];
  allUsers: UserProfile[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onToggleLike: (productId: string, e: React.MouseEvent) => void;
  onStartChat: (product: Product) => void;
  onOpenSellerProfile: (sellerId: string) => void;
  onAddQuestion: (productId: string, questionText: string) => void;
  onReplyQuestion: (productId: string, qaId: string, replyText: string) => void;
  onChangeStatus: (productId: string, newStatus: ListingStatus, soldToBuyerId?: string) => void;
  onEditProduct: (product: Product) => void;
  onOpenReport: (targetType: '商品檢舉', product: Product) => void;
  onOpenAntiFraud: () => void;
  onRequireLogin: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  seller,
  currentUser,
  allProducts,
  allUsers,
  onClose,
  onSelectProduct,
  onToggleLike,
  onStartChat,
  onOpenSellerProfile,
  onAddQuestion,
  onReplyQuestion,
  onChangeStatus,
  onEditProduct,
  onOpenReport,
  onOpenAntiFraud,
  onRequireLogin,
}) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [questionInput, setQuestionInput] = useState('');
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [selectedBuyerForSold, setSelectedBuyerForSold] = useState<string>(
    product.reservedForUserId ||
      allUsers.find((u) => u.id !== product.sellerId)?.id ||
      ''
  );
  const [showSoldConfirm, setShowSoldConfirm] = useState(false);
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [mainImgLoaded, setMainImgLoaded] = useState(false);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const mainImgRef = useRef<HTMLImageElement | null>(null);

  const scrollToImage = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, product.images.length - 1));
    setActiveImageIdx(clamped);
    if (galleryRef.current) {
      galleryRef.current.scrollTo({
        left: clamped * galleryRef.current.clientWidth,
        behavior: 'smooth',
      });
    }
  };

  const handleGalleryScroll = () => {
    const el = galleryRef.current;
    if (!el || el.clientWidth === 0) return;
    const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
    const clamped = Math.max(0, Math.min(nextIdx, product.images.length - 1));
    if (clamped !== activeImageIdx) {
      setActiveImageIdx(clamped);
    }
  };

  useEffect(() => {
    setActiveImageIdx(0);
    setShowSoldConfirm(false);
    setSelectedBuyerForSold(
      product.reservedForUserId ||
        allUsers.find((u) => u.id !== product.sellerId)?.id ||
        ''
    );
    setMinDelayDone(false);
    setMainImgLoaded(!product.images || product.images.length === 0);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
    if (galleryRef.current) {
      galleryRef.current.scrollLeft = 0;
    }

    const minTimer = window.setTimeout(() => {
      setMinDelayDone(true);
    }, 350);

    // Safety cap in case an external image is slow or broken
    const maxTimer = window.setTimeout(() => {
      setMainImgLoaded(true);
    }, 1600);

    // If image is already cached in browser
    if (mainImgRef.current && mainImgRef.current.complete && mainImgRef.current.naturalWidth > 0) {
      setMainImgLoaded(true);
    }

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [product.id]);

  const isLoadingProduct = !minDelayDone || !mainImgLoaded;

  const isMyProduct = currentUser?.id === product.sellerId;
  const expiry = getExpiryStatus(product.expiryDate);

  // Seller's other active products
  const sellerOtherProducts = allProducts.filter(
    (p) => p.sellerId === seller.id && p.id !== product.id && p.status !== '已下架'
  );

  const potentialBuyers = allUsers.filter((u) => u.id !== product.sellerId);

  const handleQuestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (!questionInput.trim()) return;
    onAddQuestion(product.id, questionInput.trim());
    setQuestionInput('');
  };

  const handleReplySubmit = (qaId: string) => {
    const text = replyInputs[qaId]?.trim();
    if (!text) return;
    onReplyQuestion(product.id, qaId, text);
    setReplyInputs((prev) => ({ ...prev, [qaId]: '' }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-paper flex flex-col overflow-hidden">
      {/* Persistent Anti-Scam Top Strip (Always visible while scrolling product page) */}
      <div className="bg-ink text-paper-card text-[11px] sm:text-xs py-1.5 sm:py-2 px-3 sm:px-4 border-b border-stone-800 shrink-0">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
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
              onClick={onOpenAntiFraud}
              className="underline text-amber-300 hover:text-amber-200 font-semibold shrink-0"
            >
              防詐騙宣導
            </button>
          </div>
        </div>
      </div>

      {/* Full-Page Top Navigation Bar */}
      <header className="bg-paper-card/95 backdrop-blur-sm border-b border-paper-border shrink-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 -ml-1.5 rounded-lg text-ink hover:bg-paper-muted flex items-center transition-colors shrink-0"
              aria-label="返回"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => onOpenSellerProfile(seller.id)}
              className="flex items-center gap-2 min-w-0 group text-left"
              title="查看賣家個人檔案"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden border border-paper-border bg-paper-muted flex items-center justify-center shrink-0">
                {seller.avatar ? (
                  <img
                    src={seller.avatar}
                    alt={seller.nickname}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-ink-faint" />
                )}
              </div>
              <span className="text-xs sm:text-sm font-bold text-ink group-hover:text-csmu truncate transition-colors">
                {seller.nickname}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenReport('商品檢舉', product)}
            className="px-2.5 py-1.5 rounded text-xs font-medium text-ink-muted hover:text-terracotta hover:bg-terracotta-light/60 flex items-center gap-1 transition-colors shrink-0"
            title="檢舉違規商品"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>檢舉</span>
          </button>
        </div>
      </header>

      {/* Scrollable Full-Page Content Wrapper with Brand Logo Loader */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        {isLoadingProduct && <BrandLoader overlay label="載入商品資訊..." />}

        <div ref={scrollBodyRef} className="overflow-y-auto flex-1">
          <div className="max-w-5xl mx-auto p-4 sm:p-6 pb-10 space-y-6 sm:space-y-8">
          {/* Seller Management Bar (Visible if currentUser is Seller) */}
          {isMyProduct && (
            <div className="p-4 rounded-lg bg-csmu-light/70 border border-csmu/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-csmu-dark">
                  <Edit3 className="w-4 h-4" />
                  <span>賣家商品管理控制台（這是您刊登的商品）</span>
                </div>
                <p className="text-xs text-ink-muted mt-0.5">
                  可隨時切換交易狀態；標記「已售出」將邀請買賣雙方進行 1~5 星互評。
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['上架中', '已下架'] as ListingStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onChangeStatus(product.id, st)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors ${
                      product.status === st
                        ? 'bg-csmu text-white border-csmu'
                        : 'bg-paper-card text-ink border-paper-border hover:border-csmu'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowSoldConfirm(!showSoldConfirm)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors ${
                    product.status === '已售出'
                      ? 'bg-terracotta text-white border-terracotta'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  標記「已售出」並互評
                </button>
                <button
                  type="button"
                  onClick={() => onEditProduct(product)}
                  className="px-3 py-1.5 rounded text-xs font-semibold bg-paper-card text-ink border border-paper-border hover:bg-paper-muted"
                >
                  編輯內容/圖片
                </button>
              </div>
            </div>
          )}

          {/* Sold Confirmation Sub-panel */}
          {isMyProduct && showSoldConfirm && (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-amber-950">
                  請選擇完成面交的買家，系統將自動下架商品並開啟「雙方互評視窗」：
                </p>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedBuyerForSold}
                    onChange={(e) => setSelectedBuyerForSold(e.target.value)}
                    className="px-3 py-1.5 rounded border border-amber-300 bg-white text-xs font-medium text-ink"
                  >
                    {potentialBuyers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nickname}（{formatDeptGrade(u.department)}）
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowSoldConfirm(false);
                    onChangeStatus(product.id, '已售出', selectedBuyerForSold);
                  }}
                  className="px-3.5 py-1.5 rounded bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark"
                >
                  確認售出 ＆ 立即評價買家
                </button>
                <button
                  type="button"
                  onClick={() => setShowSoldConfirm(false)}
                  className="px-2.5 py-1.5 rounded text-xs text-ink-muted hover:bg-amber-100"
                >
                  取消
                </button>
              </div>
            </div>
          )}

          {/* Main Grid: Left Gallery + Right Specs & Seller Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Image Gallery (5 cols) */}
            <div className="lg:col-span-5 space-y-3">
              <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-paper-muted border border-paper-border group">
                {/* Swipeable Horizontal Scroll-Snap Track (手機支援原生左右滑動切換) */}
                <div
                  ref={galleryRef}
                  onScroll={handleGalleryScroll}
                  className="w-full h-full flex overflow-x-auto snap-x snap-mandatory overscroll-x-contain no-scrollbar"
                >
                  {product.images.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="w-full h-full shrink-0 snap-start snap-always"
                    >
                      <img
                        ref={idx === 0 ? mainImgRef : undefined}
                        src={imgUrl}
                        alt={`${product.title} (${idx + 1}/${product.images.length})`}
                        onLoad={idx === 0 ? () => setMainImgLoaded(true) : undefined}
                        onError={idx === 0 ? () => setMainImgLoaded(true) : undefined}
                        draggable={false}
                        className="w-full h-full object-cover select-none"
                      />
                    </div>
                  ))}
                </div>

                {/* Desktop Prev / Next Arrows */}
                {product.images.length > 1 && activeImageIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => scrollToImage(activeImageIdx - 1)}
                    aria-label="上一張圖片"
                    className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                )}
                {product.images.length > 1 && activeImageIdx < product.images.length - 1 && (
                  <button
                    type="button"
                    onClick={() => scrollToImage(activeImageIdx + 1)}
                    aria-label="下一張圖片"
                    className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}

                <span className="pointer-events-none absolute bottom-3 right-3 px-2 py-0.5 rounded bg-ink/80 text-white text-xs font-mono">
                  {activeImageIdx + 1} / {product.images.length}
                </span>
              </div>

              {/* Thumbnail strip */}
              {product.images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {product.images.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => scrollToImage(idx)}
                      className={`relative w-16 h-16 rounded overflow-hidden border-2 shrink-0 transition-all ${
                        activeImageIdx === idx
                          ? 'border-csmu ring-2 ring-csmu/20'
                          : 'border-paper-border opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                      {idx === 0 && (
                        <span className="absolute bottom-0 inset-x-0 bg-csmu/90 text-white text-[9px] text-center">
                          首圖
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Detailed Info + Seller Card (7 cols) */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                {/* Status & Urgent Badges */}
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                      product.status === '上架中'
                        ? 'bg-csmu text-white'
                        : 'bg-stone-700 text-white'
                    }`}
                  >
                    狀態：{product.status}
                  </span>
                  {product.isUrgent && (
                    <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-terracotta-light text-terracotta-dark border border-terracotta/30 font-mono">
                      {product.urgentDeadline ? `急售至 ${product.urgentDeadline}（到期自動下架）` : '急售'}
                    </span>
                  )}
                  {product.isBookCrossing && (
                    <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-csmu-light text-csmu border border-csmu/30 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      學校/社團二手課外書免費贈與・漂書專區
                    </span>
                  )}
                  <span className="text-xs text-ink-faint font-mono ml-auto">
                    刊登於 {product.createdAt}
                  </span>
                </div>

                {/* Title */}
                <h2 className="text-xl font-bold text-ink leading-snug">{product.title}</h2>

                {/* Price Block */}
                <div className="p-3.5 rounded-lg bg-paper border border-paper-border flex flex-wrap items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-xs text-ink-muted">售價</span>
                    <span
                      className={`font-mono text-2xl font-bold ${
                        product.price === 0 ? 'text-csmu' : 'text-terracotta-dark'
                      }`}
                    >
                      {formatPrice(product.price)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded text-xs font-semibold ${
                        product.negotiable
                          ? 'bg-csmu-light text-csmu'
                          : 'bg-paper-muted text-ink-muted'
                      }`}
                    >
                      {product.price === 0
                        ? '公益無償贈與'
                        : product.negotiable
                        ? '✓ 接受小幅議價'
                        : '✕ 不接受議價'}
                    </span>
                  </div>
                </div>

                {/* Expiry Warning Alert if Food / Cosmetics */}
                {expiry.hasExpiry && (
                  <div
                    className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                      expiry.isExpiringSoon
                        ? 'bg-amber-100/90 border-amber-400 text-amber-950'
                        : 'bg-paper border-paper-border text-ink'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <Calendar className="w-4 h-4 text-amber-800 shrink-0" />
                      <span>
                        有效期限：<strong className="font-mono">{product.expiryDate}</strong>
                      </span>
                    </div>
                    {expiry.isExpiringSoon && (
                      <span className="px-2 py-0.5 rounded bg-amber-800 text-white text-xs font-bold shrink-0">
                        僅剩 {expiry.daysLeft} 天
                      </span>
                    )}
                  </div>
                )}

                {/* Textbook Specific Structured Fields */}
                {product.category === 'textbook' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-2.5 rounded bg-paper border border-paper-border">
                      <span className="text-ink-faint block mb-0.5">適用科系 / 年級</span>
                      <span className="font-semibold text-ink">
                        {product.department || '不限科系'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded bg-paper border border-paper-border">
                      <span className="text-ink-faint block mb-0.5">科目名稱</span>
                      <span className="font-semibold text-ink">
                        {product.courseName || '系所專業必修'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded bg-paper border border-paper-border">
                      <span className="text-ink-faint block mb-0.5">出版年份 / 版次</span>
                      <span className="font-semibold text-ink">
                        {product.publishYearEdition || '詳見說明'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Description */}
                <div className="space-y-1.5 pt-1">
                  <h4 className="text-xs font-bold text-ink-muted uppercase tracking-wider">
                    商品詳細說明
                  </h4>
                  <p className="text-sm text-ink leading-relaxed whitespace-pre-line bg-paper p-3.5 rounded-lg border border-paper-border">
                    {product.description}
                  </p>
                </div>

                {/* Preferred Meetup Locations */}
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-ink-muted flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-csmu" />
                    賣家期望面交地點：
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {product.meetupLocations.slice(0, 1).map((loc) => (
                      <span
                        key={loc}
                        className="px-2.5 py-1 rounded bg-csmu-light/70 border border-csmu/25 text-xs font-medium text-csmu-dark"
                      >
                        {loc}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons: Chat & Favorite */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {product.status === '已售出' || product.status === '已下架' ? (
                  <button
                    type="button"
                    disabled
                    className="flex-1 py-3 px-4 rounded-lg bg-stone-300 text-stone-600 font-semibold text-sm cursor-not-allowed"
                  >
                    此商品{product.status}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartChat(product)}
                    className="flex-1 py-3 px-5 rounded-lg bg-csmu hover:bg-csmu-dark text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>
                      {isMyProduct ? '查看買家私訊紀錄' : '聯絡賣家'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => onToggleLike(product.id, e)}
                  className={`py-3 px-4 rounded-lg border font-semibold text-sm flex items-center gap-2 transition-colors ${
                    product.likedByMe
                      ? 'bg-terracotta-light border-terracotta text-terracotta-dark'
                      : 'bg-paper border-paper-border text-ink hover:border-csmu'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${product.likedByMe ? 'fill-current' : ''}`} />
                  <span>{product.likedByMe ? '已追蹤' : '收藏'} ({product.likes})</span>
                </button>
              </div>

              {/* Anti-Fraud Campus Safety Notice Box (Placed below Chat Seller CTA) */}
              <div className="p-3.5 rounded-lg bg-paper-card border border-paper-border space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                  <ShieldAlert className="w-4 h-4 text-terracotta shrink-0" />
                  <span>校園安全面交與防詐騙守則</span>
                </div>
                <ul className="text-xs text-ink-muted space-y-1 list-disc list-inside leading-relaxed">
                  <li>
                    <strong className="text-ink">請謹慎點擊外部點數卡或假賣貨便連結</strong>：本平台為校內無金流媒合，不需填寫銀行帳戶或實名認證。
                  </li>
                  <li>
                    <strong className="text-ink">建議選擇校內公開場合面交</strong>：交易當下請務必現場檢查物品狀況與金額無誤，並留意周遭環境與自身安全，必要時建議結伴前往。
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Seller Information Card (賣家資訊卡：評價、聯絡方式、其他在售商品) */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-ink">賣家資訊及其他商品：</h3>
            <div className="p-5 rounded-xl bg-paper border border-paper-border space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-paper-border">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full overflow-hidden border border-paper-border bg-paper-muted flex items-center justify-center shrink-0">
                  {seller.avatar ? (
                    <img
                      src={seller.avatar}
                      alt={seller.nickname}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-5 h-5 text-ink-faint" />
                  )}
                </div>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-ink">{seller.nickname}</h3>
                    {seller.accountStatus === '警告中' && (
                      <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-900 text-[11px] font-bold">
                        曾有未守時紀錄
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted">{formatDeptGrade(seller.department)}</p>
                </div>
              </div>

              {/* Rating Summary & Profile Link */}
              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                {(() => {
                  const stats = getUserRatingStats(seller);
                  return (
                    <div className="flex items-center gap-1.5">
                      <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                      {stats.count > 0 ? (
                        <span className="font-mono text-base font-bold text-ink">
                          {stats.avg.toFixed(1)} / 5.0
                          <span className="text-xs font-normal text-ink-muted ml-1">
                            ({stats.count} 則歷史評價)
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-ink-muted bg-paper-muted px-2 py-0.5 rounded">
                          目前尚未有評分
                        </span>
                      )}
                    </div>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => onOpenSellerProfile(seller.id)}
                  className="text-xs font-semibold text-csmu hover:underline flex items-center gap-1 whitespace-nowrap"
                >
                  <span>瀏覽賣家個人檔案</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>

            {/* Seller's Other Active Listings */}
            {sellerOtherProducts.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-ink-muted">
                  賣家其他在售商品（共 {sellerOtherProducts.length} 件，可一起約面交省時）：
                </h4>
                <div className="flex overflow-x-auto no-scrollbar gap-2.5 pb-1">
                  {sellerOtherProducts.map((other) => (
                    <button
                      key={other.id}
                      type="button"
                      onClick={() => {
                        setActiveImageIdx(0);
                        onSelectProduct(other);
                      }}
                      className="w-32 sm:w-36 shrink-0 rounded-lg bg-paper-card border border-paper-border hover:border-csmu overflow-hidden text-left transition-colors flex flex-col"
                    >
                      <div className="w-full aspect-square bg-paper-muted overflow-hidden border-b border-paper-border">
                        <img
                          src={other.images[0]}
                          alt={other.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2 space-y-1">
                        <p className="text-[11px] font-semibold text-ink truncate">
                          {other.title}
                        </p>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-xs font-bold text-terracotta-dark truncate">
                            {formatPrice(other.price)}
                          </span>
                          <span className="text-[10px] text-ink-faint shrink-0">
                            {other.status}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};


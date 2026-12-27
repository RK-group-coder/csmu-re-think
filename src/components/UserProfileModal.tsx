import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Star,
  MapPin,
  Calendar,
  Package,
  AlertTriangle,
  MessageSquare,
  User,
  Flag,
  CheckCircle2,
} from 'lucide-react';
import { Product, ReviewItem, UserProfile } from '../types';
import { formatPrice, formatDeptGrade, getUserRatingStats } from '../utils/helpers';

interface UserProfileModalProps {
  user: UserProfile;
  currentUser: UserProfile | null;
  allProducts: Product[];
  initialTab?: 'selling' | 'sold' | 'reviews';
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onOpenReviewUser: (targetUser: UserProfile) => void;
  onReportReview: (targetUser: UserProfile, review: ReviewItem) => void;
  onRequireLogin: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  user,
  currentUser,
  allProducts,
  initialTab = 'selling',
  onClose,
  onSelectProduct,
  onOpenReviewUser,
  onReportReview,
  onRequireLogin,
}) => {
  const [activeTab, setActiveTab] = useState<'selling' | 'sold' | 'reviews'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [user.id, initialTab]);

  const isSelf = currentUser?.id === user.id;
  const hasAlreadyReviewed = Boolean(
    currentUser && user.reviews.some((r) => r.reviewerId === currentUser.id)
  );

  const sellingProducts = allProducts.filter(
    (p) => p.sellerId === user.id && p.status === '上架中'
  );
  const soldProducts = allProducts.filter(
    (p) => p.sellerId === user.id && p.status === '已售出'
  );

  return (
    <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-paper-card border border-paper-border rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        {/* Top Header */}
        <div className="px-6 py-4 bg-paper border-b border-paper-border flex items-center justify-between">
          <h3 className="text-base font-bold text-ink">
            個人檔案與信用積分
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-paper-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Hero */}
        <div className="p-6 bg-paper-card border-b border-paper-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-paper-border bg-paper-muted flex items-center justify-center shrink-0">
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.nickname}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-6 h-6 text-ink-faint" />
                )}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-ink">{user.nickname}</h2>
                </div>
                <p className="text-xs text-ink-muted">{formatDeptGrade(user.department)}</p>

                {user.accountStatus !== '正常' && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="px-2.5 py-0.5 rounded bg-red-100 text-red-900 border border-red-300 text-xs font-bold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      帳號狀態：{user.accountStatus}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Rating Box & Quick Review CTA */}
            {(() => {
              const stats = getUserRatingStats(user);
              return (
                <div className="flex flex-col items-stretch sm:items-end gap-2 min-w-[155px]">
                  <div className="p-3.5 rounded-xl bg-paper border border-paper-border text-center w-full">
                    <p className="text-[11px] font-bold text-ink-muted mb-0.5">信用積分</p>
                    {stats.count > 0 ? (
                      <>
                        <div className="flex items-center justify-center gap-1 text-amber-600 font-mono text-2xl font-bold">
                          <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
                          <span>{stats.avg.toFixed(1)}</span>
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5">
                          共 {stats.count} 則評價
                        </p>
                      </>
                    ) : (
                      <div className="py-1.5">
                        <span className="px-2.5 py-1 rounded bg-paper-muted text-ink-muted text-xs font-bold">
                          尚無積分紀錄
                        </span>
                      </div>
                    )}
                  </div>

                  {!isSelf && (
                    hasAlreadyReviewed ? (
                      <span className="px-3 py-1.5 rounded-lg bg-paper-muted text-ink-muted text-[11px] font-bold flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-csmu" />
                        <span>已評價過此帳號</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!currentUser) {
                            onRequireLogin();
                            return;
                          }
                          onOpenReviewUser(user);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>給予評價</span>
                      </button>
                    )
                  )}
                </div>
              );
            })()}
          </div>

          {/* Framed Self-Introduction Box */}
          <div className="p-3.5 rounded-lg bg-paper border border-paper-border space-y-1">
            <span className="block text-[11px] font-bold text-ink-muted">自我介紹</span>
            {user.bio && user.bio.trim() ? (
              <p className="text-xs text-ink leading-relaxed whitespace-pre-wrap">
                {user.bio}
              </p>
            ) : (
              <p className="text-xs text-csmu font-medium">
                此用戶尚未填入自我介紹
              </p>
            )}
          </div>

          {user.warningNote && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-terracotta shrink-0" />
              <span>守時/違規備註：{user.warningNote}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted pt-1">
            <span className="flex items-center gap-1 font-mono">
              <Calendar className="w-3.5 h-3.5 text-ink-faint" />
              加入日期：{user.joinedAt}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-6 bg-paper border-b border-paper-border flex items-center gap-6 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('selling')}
            className={`py-3 border-b-2 transition-colors ${
              activeTab === 'selling'
                ? 'border-csmu text-csmu'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            正在出售商品 ({sellingProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sold')}
            className={`py-3 border-b-2 transition-colors ${
              activeTab === 'sold'
                ? 'border-csmu text-csmu'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            已售出商品紀錄 ({soldProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`py-3 border-b-2 transition-colors ${
              activeTab === 'reviews'
                ? 'border-csmu text-csmu'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            過往歷史評價與評語 ({user.reviews.length})
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {activeTab === 'selling' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sellingProducts.length === 0 ? (
                <p className="col-span-2 text-center py-8 text-xs text-ink-muted">
                  目前沒有正在出售的商品
                </p>
              ) : (
                sellingProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      onClose();
                      onSelectProduct(p);
                    }}
                    className="p-3 rounded-lg bg-paper border border-paper-border hover:border-csmu flex items-center gap-3 cursor-pointer transition-colors"
                  >
                    <img
                      src={p.images[0]}
                      alt={p.title}
                      className="w-16 h-16 rounded object-cover border border-paper-border shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="px-1.5 py-0.5 rounded bg-csmu-light text-csmu text-[10px] font-bold">
                        {p.status}
                      </span>
                      <h4 className="text-xs font-bold text-ink truncate">{p.title}</h4>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-terracotta-dark">
                          {formatPrice(p.price)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'sold' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {soldProducts.length === 0 ? (
                <p className="col-span-2 text-center py-8 text-xs text-ink-muted">
                  目前尚無已售出之商品紀錄
                </p>
              ) : (
                soldProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      onClose();
                      onSelectProduct(p);
                    }}
                    className="p-3 rounded-lg bg-paper/70 border border-paper-border flex items-center gap-3 cursor-pointer opacity-80 hover:opacity-100"
                  >
                    <img
                      src={p.images[0]}
                      alt={p.title}
                      className="w-16 h-16 rounded object-cover grayscale-[40%] shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="px-1.5 py-0.5 rounded bg-stone-700 text-white text-[10px] font-bold">
                        已售出
                      </span>
                      <h4 className="text-xs font-bold text-ink truncate">{p.title}</h4>
                      <span className="font-mono text-xs text-ink-muted">
                        成交價 {formatPrice(p.price)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-3">
              {!isSelf && (
                <div className="p-3.5 rounded-lg bg-paper border border-paper-border flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-ink-muted">
                    {hasAlreadyReviewed
                      ? '您已對這位用戶留過評價（每個帳號對同一帳號僅限評價一次）。'
                      : '歡迎對這位用戶留下客觀誠信評價（每個帳號僅限評價一次）。'}
                  </p>
                  {!hasAlreadyReviewed && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentUser) {
                          onRequireLogin();
                          return;
                        }
                        onOpenReviewUser(user);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>撰寫評價</span>
                    </button>
                  )}
                </div>
              )}

              {user.reviews.length === 0 ? (
                <div className="p-8 rounded-lg bg-paper border border-dashed border-paper-border text-center space-y-1">
                  <p className="text-sm font-bold text-ink">信用積分：尚無紀錄</p>
                  <p className="text-xs text-ink-muted">
                    此位同學尚未收到任何評價紀錄，面交時建議約於正心樓或誠愛樓公開場合當面確認商品。
                  </p>
                </div>
              ) : (
                user.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-lg bg-paper border border-paper-border space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-ink">{rev.reviewerName}</span>
                        {rev.reviewerDept && (
                          <span className="text-ink-muted">({rev.reviewerDept})</span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-paper-dark text-ink text-[10px] font-semibold">
                          {rev.role}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-ink-faint">{rev.createdAt}</span>
                        {(!currentUser || currentUser.id !== rev.reviewerId) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!currentUser) {
                                onRequireLogin();
                                return;
                              }
                              onReportReview(user, rev);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-ink-muted hover:text-terracotta hover:bg-terracotta-light/60 transition-colors"
                            title="檢舉此則惡意或不實評論"
                          >
                            <Flag className="w-3 h-3" />
                            <span>檢舉惡意評論</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {[1, 2, 3, 4, 5].map((st) => (
                        <Star
                          key={st}
                          className={`w-3.5 h-3.5 ${
                            st <= rev.rating
                              ? 'text-amber-500 fill-amber-500'
                              : 'text-stone-300'
                          }`}
                        />
                      ))}
                      {rev.productTitle && rev.productTitle.trim() && (
                        <span className="text-xs text-ink-muted ml-2">
                          相關商品：{rev.productTitle}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-ink">{rev.comment}</p>

                    {rev.images && rev.images.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {rev.images.map((imgUrl, idx) => (
                          <a
                            key={idx}
                            href={imgUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="block w-16 h-16 rounded-lg overflow-hidden border border-paper-border hover:border-csmu transition-colors"
                          >
                            <img
                              src={imgUrl}
                              alt={`評價照片 ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    )}

                    {rev.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {rev.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded bg-csmu-light text-csmu text-[11px] font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


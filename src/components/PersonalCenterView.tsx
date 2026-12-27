import React, { useState, useEffect, useRef } from 'react';
import {
  Package,
  Heart,
  Settings,
  ShieldCheck,
  Edit3,
  Plus,
  ExternalLink,
  CheckCircle2,
  Star,
  UserCheck,
  AlertCircle,
  Camera,
  User,
  Lock,
} from 'lucide-react';
import {
  ListingStatus,
  Product,
  UserProfile,
} from '../types';
import { formatPrice, formatDeptGrade, getUserRatingStats } from '../utils/helpers';
import { uploadImageToSupabase } from '../lib/supabase';
import { ProductCard } from './ProductCard';

interface PersonalCenterViewProps {
  currentUser: UserProfile;
  allProducts: Product[];
  allUsers: UserProfile[];
  initialTab?: 'listings' | 'favorites' | 'settings';
  onSelectProduct: (product: Product) => void;
  onToggleLike: (productId: string, e: React.MouseEvent) => void;
  onChangeProductStatus: (
    productId: string,
    newStatus: ListingStatus
  ) => void;
  onEditProduct: (product: Product) => void;
  onOpenNewListing: () => void;
  onOpenPublicProfile: (userId: string, initialTab?: 'selling' | 'sold' | 'reviews') => void;
  onUpdateProfile: (nickname: string, department: string, bio?: string, avatar?: string) => void;
  onToggleGoogleVerify: () => void;
}

export const PersonalCenterView: React.FC<PersonalCenterViewProps> = ({
  currentUser,
  allProducts,
  allUsers,
  initialTab = 'listings',
  onSelectProduct,
  onToggleLike,
  onChangeProductStatus,
  onEditProduct,
  onOpenNewListing,
  onOpenPublicProfile,
  onUpdateProfile,
  onToggleGoogleVerify,
}) => {
  const [activeTab, setActiveTab] = useState<
    'listings' | 'favorites' | 'settings'
  >(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [statusFilter, setStatusFilter] = useState<'全部' | ListingStatus>('全部');

  const [nicknameInput, setNicknameInput] = useState(currentUser.nickname);
  const [deptInput, setDeptInput] = useState(formatDeptGrade(currentUser.department));
  const [bioInput, setBioInput] = useState(currentUser.bio || '');
  const [avatarInput, setAvatarInput] = useState(currentUser.avatar || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNicknameInput(currentUser.nickname);
    setDeptInput(formatDeptGrade(currentUser.department));
    setBioInput(currentUser.bio || '');
    setAvatarInput(currentUser.avatar || '');
  }, [currentUser.id]);

  const myProducts = allProducts.filter((p) => p.sellerId === currentUser.id);
  const filteredMyProducts =
    statusFilter === '全部'
      ? myProducts
      : myProducts.filter((p) => p.status === statusFilter);

  const likedProducts = allProducts.filter((p) => p.likedByMe);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const uploadedUrl = await uploadImageToSupabase(file, 'avatars');
      setAvatarInput(uploadedUrl);
      onUpdateProfile(
        nicknameInput.trim() || currentUser.nickname,
        deptInput.trim(),
        bioInput.trim() || undefined,
        uploadedUrl
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      // ignore upload error
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(
      nicknameInput.trim() || currentUser.nickname,
      deptInput.trim(),
      bioInput.trim() || undefined,
      avatarInput
    );
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <section className="space-y-6">
      {/* Top Personal Summary Bar */}
      <div className="p-6 rounded-xl bg-paper-card border border-paper-border flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-paper-border bg-paper-muted flex items-center justify-center shrink-0">
            {currentUser.avatar ? (
              <img
                src={currentUser.avatar}
                alt={currentUser.nickname}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-6 h-6 text-ink-faint" />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-ink">{currentUser.nickname}</h2>
              <span className="text-xs font-mono text-ink-muted">
                ({currentUser.email})
              </span>
            </div>
            <p className="text-xs text-ink-muted">{formatDeptGrade(currentUser.department)}</p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {currentUser.isGoogleVerified ? (
                <span className="px-2.5 py-0.5 rounded bg-csmu-light text-csmu text-xs font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  已完成 Google 帳號驗證
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded bg-amber-100 text-amber-900 text-xs font-bold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  尚未完成 Google 驗證（目前僅具買家瀏覽權限）
                </span>
              )}
              <button
                type="button"
                onClick={() => onOpenPublicProfile(currentUser.id, 'reviews')}
                className="px-2.5 py-0.5 rounded bg-paper hover:bg-paper-muted border border-paper-border hover:border-csmu text-xs font-mono transition-colors"
                title="點擊查看收到的信用積分與評價或檢舉惡意評論"
              >
                信用積分：
                {(() => {
                  const stats = getUserRatingStats(currentUser);
                  return stats.count > 0
                    ? `${stats.avg.toFixed(1)} ★ (${stats.count}則)`
                    : '尚無紀錄';
                })()}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenPublicProfile(currentUser.id)}
            className="px-3.5 py-2 rounded-lg border border-paper-border bg-paper hover:border-csmu text-xs font-semibold text-ink flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5 text-csmu" />
            <span>瀏覽我的公開個人頁面</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewListing}
            className="px-4 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>新增上架商品</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex overflow-x-auto no-scrollbar gap-2 border-b border-paper-border pb-2.5 sm:pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('listings')}
          className={`px-3.5 sm:px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 sm:gap-2 shrink-0 transition-colors ${
            activeTab === 'listings'
              ? 'bg-csmu text-white'
              : 'bg-paper-card border border-paper-border text-ink-muted hover:text-ink'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>我的商品 ({myProducts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('favorites')}
          className={`px-3.5 sm:px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 sm:gap-2 shrink-0 transition-colors ${
            activeTab === 'favorites'
              ? 'bg-csmu text-white'
              : 'bg-paper-card border border-paper-border text-ink-muted hover:text-ink'
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>追蹤收藏 ({likedProducts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`px-3.5 sm:px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 sm:gap-2 shrink-0 transition-colors ${
            activeTab === 'settings'
              ? 'bg-csmu text-white'
              : 'bg-paper-card border border-paper-border text-ink-muted hover:text-ink'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>設定 ＆ 驗證狀態</span>
        </button>
      </div>

      {/* Tab 1: My Listings Management */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['全部', '上架中', '已售出', '已下架'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    statusFilter === st
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper-card text-ink-muted border-paper-border hover:border-ink'
                  }`}
                >
                  {st} (
                  {st === '全部'
                    ? myProducts.length
                    : myProducts.filter((p) => p.status === st).length}
                  )
                </button>
              ))}
            </div>
            <p className="text-xs text-ink-muted">
              提示：標記「已售出」將進行二次確認，一旦設為已售出即無法改回或重新編輯
            </p>
          </div>

          {filteredMyProducts.length === 0 ? (
            <div className="p-10 rounded-xl bg-paper-card border border-dashed border-paper-border text-center space-y-2">
              <p className="text-sm font-bold text-ink">此狀態下尚無商品</p>
              <button
                type="button"
                onClick={onOpenNewListing}
                className="px-4 py-2 rounded-lg bg-csmu text-white text-xs font-bold"
              >
                立即刊登第一件二手物
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMyProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="p-4 rounded-xl bg-paper-card border border-paper-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div
                    onClick={() => onSelectProduct(prod)}
                    className="flex items-center gap-3.5 cursor-pointer group min-w-0"
                  >
                    <img
                      src={prod.images[0]}
                      alt={prod.title}
                      className="w-16 h-16 rounded-lg object-cover border border-paper-border shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            prod.status === '上架中'
                              ? 'bg-csmu text-white'
                              : 'bg-stone-700 text-white'
                          }`}
                        >
                          {prod.status}
                        </span>
                        <span className="text-xs text-ink-muted">{prod.subCategory}</span>
                      </div>
                      <h4 className="text-sm font-bold text-ink truncate group-hover:text-csmu">
                        {prod.title}
                      </h4>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="font-mono font-bold text-terracotta-dark">
                          {formatPrice(prod.price)}
                        </span>
                        <span className="text-ink-faint">收藏數：{prod.likes}</span>
                      </div>
                    </div>
                  </div>

                  {/* Seller Quick Status Switcher */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {prod.status === '已售出' ? (
                      <span className="px-2.5 py-1.5 rounded bg-stone-800 text-white text-xs font-bold inline-flex items-center gap-1">
                        <Lock className="w-3.5 h-3.5" />
                        <span>已售出（狀態鎖定）</span>
                      </span>
                    ) : (
                      <>
                        {(['上架中', '已下架'] as ListingStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => onChangeProductStatus(prod.id, st)}
                            className={`px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors ${
                              prod.status === st
                                ? 'bg-csmu text-white border-csmu'
                                : 'bg-paper text-ink-muted border-paper-border hover:border-csmu hover:text-ink'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => onChangeProductStatus(prod.id, '已售出')}
                          className="px-2.5 py-1.5 rounded text-xs font-semibold border border-terracotta bg-terracotta hover:bg-terracotta-dark text-white transition-colors"
                        >
                          標記已售出
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditProduct(prod)}
                          className="px-2.5 py-1.5 rounded bg-paper-muted hover:bg-paper-dark text-ink text-xs font-semibold flex items-center gap-1 ml-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>編輯</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Favorites / Watchlist */}
      {activeTab === 'favorites' && (
        <div className="space-y-4">
          {likedProducts.length === 0 ? (
            <div className="p-10 rounded-xl bg-paper-card border border-dashed border-paper-border text-center text-xs text-ink-muted">
              您尚未收藏任何商品，在商品卡右上角點擊愛心即可加入追蹤清單！
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {likedProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  seller={allUsers.find((u) => u.id === p.sellerId)}
                  onSelect={onSelectProduct}
                  onToggleLike={onToggleLike}
                  onOpenSellerProfile={(sid, e) => {
                    e.stopPropagation();
                    onOpenPublicProfile(sid);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Settings & Google Auth Permissions */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Profile Edit */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-6 p-5 rounded-xl bg-paper-card border border-paper-border space-y-4"
          >
            <h3 className="text-base font-bold text-ink">個人檔案設定</h3>

            {/* Circular Avatar Upload */}
            <div className="flex items-center gap-4 pb-1">
              <button
                type="button"
                onClick={() => avatarFileRef.current?.click()}
                disabled={uploadingAvatar}
                className="relative group w-20 h-20 rounded-full overflow-hidden border-2 border-paper-border hover:border-csmu bg-paper-muted flex items-center justify-center shrink-0 transition-colors"
                title="點擊上傳圓形頭像"
              >
                {avatarInput ? (
                  <img
                    src={avatarInput}
                    alt="個人頭像預覽"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-8 h-8 text-ink-faint" />
                )}
                <div className="absolute inset-0 bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Camera className="w-5 h-5 text-white" />
                </div>
              </button>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-ink">個人頭像（圓形顯示）</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarFileRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg border border-csmu bg-csmu-light/60 hover:bg-csmu hover:text-white text-csmu text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{uploadingAvatar ? '上傳中...' : avatarInput ? '更換頭像' : '上傳頭像'}</span>
                  </button>
                  {avatarInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarInput('');
                        onUpdateProfile(
                          nicknameInput.trim() || currentUser.nickname,
                          deptInput.trim(),
                          bioInput.trim() || undefined,
                          ''
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-xs text-ink-muted hover:text-terracotta transition-colors"
                    >
                      移除頭像
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-ink-faint">支援 JPG / PNG，建議正方形圖片</p>
              </div>

              <input
                ref={avatarFileRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFileChange}
                className="hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                顯示暱稱（會顯示於商品卡與評價頁面）
              </label>
              <input
                type="text"
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-paper-border bg-paper text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                科系與年級
              </label>
              <input
                type="text"
                value={deptInput}
                onChange={(e) => setDeptInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-paper-border bg-paper text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                自我介紹（選填）
              </label>
              <textarea
                rows={3}
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                placeholder="可簡單介紹自己、常出沒的面交時段或交易習慣（非必填）..."
                className="w-full px-3.5 py-2 rounded-lg border border-paper-border bg-paper text-sm text-ink focus:outline-none focus:border-csmu"
              />
            </div>

            {savedNotice && (
              <p className="text-xs font-bold text-csmu">✓ 已儲存個人檔案設定！</p>
            )}

            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold"
            >
              儲存個人設定
            </button>
          </form>

          {/* Right: Linked Google Account Info */}
          <div className="lg:col-span-6 p-5 rounded-xl bg-paper-card border border-paper-border space-y-3">
            <h3 className="text-base font-bold text-ink">
              登入的 Google 帳號
            </h3>

            <div className="p-4 rounded-lg bg-paper border border-paper-border space-y-2 text-xs">
              <div className="flex items-center gap-2 text-ink">
                <ShieldCheck className="w-4 h-4 text-csmu shrink-0" />
                <span className="font-mono text-sm font-bold">{currentUser.email}</span>
              </div>
              <p className="text-ink-muted">
                已透過 Google 帳號登入，所有註冊使用者皆具備完整買家與賣家功能。
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};


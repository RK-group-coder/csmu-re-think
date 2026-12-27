import React, { useState, useRef } from 'react';
import {
  ShieldAlert,
  Ban,
  Megaphone,
  Flag,
  CheckCircle2,
  Trash2,
  Plus,
  UserX,
  AlertTriangle,
  PackageX,
  Leaf,
  Image as ImageIcon,
  Link2,
  ExternalLink,
} from 'lucide-react';
import {
  AnnouncementBanner,
  Product,
  ReportCase,
  UserProfile,
} from '../types';
import { uploadImageToSupabase } from '../lib/supabase';
import { EsgImpactWorkbench } from './esg/EsgImpactWorkbench';

interface AdminDashboardViewProps {
  reports: ReportCase[];
  users: UserProfile[];
  products: Product[];
  announcements: AnnouncementBanner[];
  onForceUnlistProduct: (productId: string, reportId?: string) => void;
  onDeleteReportedReview: (targetUserId: string, reviewId: string, reportId?: string) => void;
  onUpdateUserAccountStatus: (
    userId: string,
    status: '正常' | '警告中' | '已停權',
    warningNote?: string,
    reportId?: string
  ) => void;
  onResolveReport: (reportId: string, status: ReportCase['status']) => void;
  onAddAnnouncement: (ann: Omit<AnnouncementBanner, 'id'>) => void;
  onDeleteAnnouncement: (annId: string) => void;
  onReturnToMain?: () => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  reports,
  users,
  products,
  announcements,
  onForceUnlistProduct,
  onDeleteReportedReview,
  onUpdateUserAccountStatus,
  onResolveReport,
  onAddAnnouncement,
  onDeleteAnnouncement,
  onReturnToMain,
}) => {
  const [activeTab, setActiveTab] = useState<
    'reports' | 'users' | 'broadcast' | 'esg'
  >('reports');

  // Double-confirmation modal state for sensitive admin actions
  const [pendingAction, setPendingAction] = useState<
    | {
        type: 'status';
        user: UserProfile;
        nextStatus: '正常' | '警告中' | '已停權';
        note: string;
        reportId?: string;
      }
    | {
        type: 'unlist';
        productId: string;
        productTitle: string;
        sellerName: string;
        sellerEmail?: string;
        reportId?: string;
      }
    | {
        type: 'delete_review';
        targetUserId: string;
        targetUserName: string;
        reviewId: string;
        reviewerName: string;
        reviewComment: string;
        reportId: string;
      }
    | null
  >(null);

  // 16:9 Image Banner upload form states
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [bannerLinkUrl, setBannerLinkUrl] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const bannerFileRef = useRef<HTMLInputElement | null>(null);

  const imageBanners = announcements.filter((a) => Boolean(a.imageUrl));

  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      const url = await uploadImageToSupabase(file, 'banners');
      setBannerImageUrl(url);
    } catch {
      // ignore upload error
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleCreateBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerImageUrl.trim()) return;
    const cleanLink = bannerLinkUrl.trim();
    onAddAnnouncement({
      tag: '全站廣播',
      title: '首頁 16:9 輪播橫幅',
      summary: bannerImageUrl.trim(),
      metaInfo: new Date().toISOString().slice(0, 10),
      ctaLabel: cleanLink,
      actionType: 'image_banner',
      theme: 'forest',
      imageUrl: bannerImageUrl.trim(),
      linkUrl: cleanLink || undefined,
    });
    setBannerImageUrl('');
    setBannerLinkUrl('');
  };

  return (
    <section className="space-y-6">
      {/* 4 Stat Overview Cards */}
      <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-paper-card border border-paper-border space-y-1">
          <span className="text-xs text-ink-muted">待審核檢舉案件</span>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-terracotta">
              {reports.filter((r) => r.status === '待審核').length}
            </span>
            <span className="text-[11px] text-ink-faint">件待處理</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-paper-card border border-paper-border space-y-1">
          <span className="text-xs text-ink-muted">全站上架中商品</span>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-csmu">
              {products.filter((p) => p.status === '上架中').length}
            </span>
            <span className="text-[11px] text-ink-faint">總計 {products.length} 件</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-paper-card border border-paper-border space-y-1">
          <span className="text-xs text-ink-muted">註冊學生與帳號狀態</span>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-ink">
              {users.length}
            </span>
            <span className="text-[11px] text-amber-700 font-semibold">
              {users.filter((u) => u.accountStatus !== '正常').length} 個帳號受處分
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-paper-card border border-paper-border space-y-1">
          <span className="text-xs text-ink-muted">首頁 16:9 橫幅</span>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-ink">
              {imageBanners.length}
            </span>
            <span className="text-[11px] text-csmu font-semibold">
              {imageBanners.length > 0 ? '輪播展示中' : '未上架（已隱藏）'}
            </span>
          </div>
        </div>
      </div>

      {/* Admin Module Switcher */}
      <div className="no-print flex overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-bold pb-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`px-3 sm:px-4 py-2 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors ${
              activeTab === 'reports'
                ? 'bg-terracotta text-white'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span>檢舉與下架 ({reports.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3 sm:px-4 py-2 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors ${
              activeTab === 'users'
                ? 'bg-terracotta text-white'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <UserX className="w-4 h-4" />
            <span>帳號停權/警告 ({users.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('broadcast')}
            className={`px-3 sm:px-4 py-2 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors ${
              activeTab === 'broadcast'
                ? 'bg-terracotta text-white'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>首頁 16:9 橫幅輪播 ({imageBanners.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('esg')}
            className={`px-3 sm:px-4 py-2 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors ${
              activeTab === 'esg'
                ? 'bg-csmu text-white shadow-sm'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <Leaf className="w-4 h-4" />
            <span>減廢成效估算（ESG 報告）</span>
          </button>
        </div>

      {/* Tab 1: Reports & Forced Unlisting */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3">
            {reports.map((rep) => {
              const targetProduct =
                rep.targetType !== '惡意評論檢舉'
                  ? products.find((p) => p.id === rep.productId)
                  : undefined;

              const reviewRefParts =
                rep.targetType === '惡意評論檢舉' &&
                rep.productId?.startsWith('review:')
                  ? rep.productId.split(':')
                  : null;
              const reviewTargetUser =
                reviewRefParts && reviewRefParts.length >= 3
                  ? users.find((u) => u.id === reviewRefParts[1])
                  : undefined;
              const matchedReview =
                reviewTargetUser && reviewRefParts
                  ? reviewTargetUser.reviews.find((r) => r.id === reviewRefParts[2])
                  : undefined;

              return (
                <div
                  key={rep.id}
                  className="p-5 rounded-xl bg-paper-card border border-paper-border flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          rep.status === '待審核'
                            ? 'bg-terracotta text-white'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {rep.status}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                        檢舉原因：{rep.reason}
                      </span>
                      <span className="text-ink-muted">類型：{rep.targetType}</span>
                      <span className="font-mono text-ink-faint">{rep.createdAt}</span>
                    </div>

                    <h4 className="text-sm font-bold text-ink">
                      被檢舉標的：{rep.productTitle}
                    </h4>

                    <p className="text-xs text-ink-muted">
                      被檢舉人：<strong className="text-ink">{rep.reportedUserName}</strong>｜檢舉人：
                      {rep.reporterName}
                    </p>

                    <p className="text-xs text-ink bg-paper p-2.5 rounded border border-paper-border">
                      詳細事由：{rep.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {matchedReview && reviewTargetUser && (
                      <button
                        type="button"
                        onClick={() => {
                          setPendingAction({
                            type: 'delete_review',
                            targetUserId: reviewTargetUser.id,
                            targetUserName: reviewTargetUser.nickname,
                            reviewId: matchedReview.id,
                            reviewerName: matchedReview.reviewerName,
                            reviewComment: matchedReview.comment,
                            reportId: rep.id,
                          });
                        }}
                        className="px-3 py-2 rounded-lg bg-terracotta hover:bg-terracotta-dark text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>移除該惡意評論</span>
                      </button>
                    )}

                    {rep.productId && targetProduct && targetProduct.status !== '已下架' && (
                      <button
                        type="button"
                        onClick={() => {
                          const seller = users.find((u) => u.id === targetProduct.sellerId);
                          setPendingAction({
                            type: 'unlist',
                            productId: rep.productId!,
                            productTitle: targetProduct.title,
                            sellerName: seller?.nickname || rep.reportedUserName,
                            sellerEmail: seller?.email,
                            reportId: rep.id,
                          });
                        }}
                        className="px-3 py-2 rounded-lg bg-terracotta hover:bg-terracotta-dark text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <PackageX className="w-4 h-4" />
                        <span>強制下架違規商品</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const targetU = users.find((u) => u.id === rep.reportedUserId);
                        if (!targetU) return;
                        setPendingAction({
                          type: 'status',
                          user: targetU,
                          nextStatus: '警告中',
                          note: `因「${rep.reason}」經管理員審核記予警告一次`,
                          reportId: rep.id,
                        });
                      }}
                      className="px-3 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      <span>記警告一次</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const targetU = users.find((u) => u.id === rep.reportedUserId);
                        if (!targetU) return;
                        setPendingAction({
                          type: 'status',
                          user: targetU,
                          nextStatus: '已停權',
                          note: `因嚴重違規「${rep.reason}」遭系統停權`,
                          reportId: rep.id,
                        });
                      }}
                      className="px-3 py-2 rounded-lg bg-red-800 hover:bg-red-900 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Ban className="w-4 h-4" />
                      <span>停權該帳號</span>
                    </button>

                    {rep.status === '待審核' && (
                      <button
                        type="button"
                        onClick={() => onResolveReport(rep.id, '已結案')}
                        className="px-3 py-2 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted text-xs font-semibold text-ink-muted"
                      >
                        標記結案
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: User Account Suspension / Warning Management */}
      {activeTab === 'users' && (
        <div className="space-y-3">
          {users.map((u) => (
            <div
              key={u.id}
              className="p-4 rounded-xl bg-paper-card border border-paper-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink">{u.name}</span>
                    <span className="text-xs font-mono text-ink-muted">
                      ({u.email})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        u.accountStatus === '正常'
                          ? 'bg-emerald-100 text-emerald-900'
                          : u.accountStatus === '警告中'
                          ? 'bg-amber-200 text-amber-950'
                          : 'bg-red-700 text-white'
                      }`}
                    >
                      狀態：{u.accountStatus}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted">{u.department}</p>
                  {u.warningNote && (
                    <p className="text-xs text-terracotta-dark font-medium">
                      紀錄：{u.warningNote}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(['正常', '警告中', '已停權'] as const).map((st) => {
                  const isCurrent = u.accountStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => {
                        if (isCurrent) return;
                        setPendingAction({
                          type: 'status',
                          user: u,
                          nextStatus: st,
                          note:
                            st === '正常'
                              ? ''
                              : st === '警告中'
                              ? '管理員手動標記守時/違規警告'
                              : '違反平台安全規定已停權處分',
                        });
                      }}
                      className={`px-3 py-1.5 rounded text-xs font-bold border transition-colors ${
                        isCurrent
                          ? 'bg-ink text-white border-ink cursor-default'
                          : 'bg-paper text-ink-muted border-paper-border hover:border-ink hover:text-ink'
                      }`}
                    >
                      設為「{st}」
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Homepage 16:9 Image Banner Carousel */}
      {activeTab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Upload 16:9 Banner Form */}
          <form
            onSubmit={handleCreateBroadcast}
            className="lg:col-span-5 p-5 rounded-xl bg-paper-card border border-paper-border space-y-4"
          >
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-csmu" />
              <span>上架首頁 16:9 輪播橫幅</span>
            </h3>

            <p className="text-xs text-ink-muted leading-relaxed">
              前台將以固定 <strong>16:9</strong> 滿版比例呈現純圖片（不疊加任何文字與按鈕）；若目前未上架任何圖片，首頁將自動隱藏輪播區。
            </p>

            {/* 16:9 Image Upload & Preview */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">
                橫幅圖片（16:9 比例）*
              </label>
              <button
                type="button"
                disabled={uploadingBanner}
                onClick={() => bannerFileRef.current?.click()}
                className="w-full aspect-video rounded-lg border-2 border-dashed border-paper-border hover:border-csmu bg-paper overflow-hidden flex flex-col items-center justify-center gap-1.5 text-ink-muted hover:text-csmu transition-colors"
              >
                {bannerImageUrl ? (
                  <img
                    src={bannerImageUrl}
                    alt="16:9 橫幅預覽"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <ImageIcon className="w-7 h-7 opacity-60" />
                    <span className="text-xs font-bold">
                      {uploadingBanner ? '圖片上傳中...' : '點擊上傳 16:9 橫幅圖片'}
                    </span>
                    <span className="text-[11px] text-ink-faint">
                      建議尺寸 1920 × 1080（JPG / PNG / WebP）
                    </span>
                  </>
                )}
              </button>
              <input
                ref={bannerFileRef}
                type="file"
                accept="image/*"
                onChange={handleBannerFileChange}
                className="hidden"
              />
              {bannerImageUrl && (
                <button
                  type="button"
                  onClick={() => bannerFileRef.current?.click()}
                  className="text-[11px] font-semibold text-csmu hover:underline"
                >
                  更換圖片
                </button>
              )}
            </div>

            {/* Optional Jump Link */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ink flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5 text-ink-muted" />
                <span>點擊跳轉連結（選填，可留空）</span>
              </label>
              <input
                type="url"
                value={bannerLinkUrl}
                onChange={(e) => setBannerLinkUrl(e.target.value)}
                placeholder="https://...（留空則為純展示圖片）"
                className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs font-mono text-ink focus:outline-none focus:border-csmu"
              />
            </div>

            <button
              type="submit"
              disabled={!bannerImageUrl || uploadingBanner}
              className="w-full py-2.5 rounded-lg bg-csmu hover:bg-csmu-dark disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>立即上架至首頁 16:9 輪播</span>
            </button>
          </form>

          {/* Existing 16:9 Banners List */}
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-bold text-ink">
              目前首頁輪播中的 16:9 圖片 ({imageBanners.length})
            </h3>
            {imageBanners.length === 0 ? (
              <div className="p-8 rounded-xl bg-paper-card border border-dashed border-paper-border text-center text-xs text-ink-muted">
                目前尚未上架任何 16:9 輪播圖片（首頁輪播區已自動隱藏）。
              </div>
            ) : (
              <div className="space-y-3">
                {imageBanners.map((ann) => (
                  <div
                    key={ann.id}
                    className="p-3 rounded-xl bg-paper-card border border-paper-border flex flex-col sm:flex-row sm:items-center gap-3"
                  >
                    <div className="w-full sm:w-48 aspect-video rounded-lg overflow-hidden border border-paper-border bg-paper-muted shrink-0">
                      <img
                        src={ann.imageUrl}
                        alt="首頁橫幅"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[11px] font-mono text-ink-faint">
                        上架日期：{ann.metaInfo || '—'}
                      </p>
                      {ann.linkUrl ? (
                        <a
                          href={ann.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-mono text-csmu hover:underline flex items-center gap-1 break-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>{ann.linkUrl}</span>
                        </a>
                      ) : (
                        <p className="text-xs text-ink-muted">純圖片展示（無跳轉連結）</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteAnnouncement(ann.id)}
                      className="p-2 rounded-lg text-ink-muted hover:text-red-600 hover:bg-red-50 shrink-0 self-end sm:self-center transition-colors"
                      title="下架此橫幅"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* Tab 4: ESG Waste & Carbon Impact Estimation & Report */}
      {activeTab === 'esg' && <EsgImpactWorkbench products={products} />}

      {/* Double-Confirmation Modal for Account Status / Force Unlist */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPendingAction(null)}
        >
          <div
            className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-paper-border pb-3">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 ${
                  pendingAction.type === 'status' && pendingAction.nextStatus === '正常'
                    ? 'text-csmu'
                    : pendingAction.type === 'status' && pendingAction.nextStatus === '已停權'
                    ? 'text-red-700'
                    : 'text-amber-600'
                }`}
              />
              <h3 className="text-base font-bold text-ink">
                {pendingAction.type === 'unlist'
                  ? '再次確認：強制下架違規商品'
                  : pendingAction.type === 'delete_review'
                  ? '再次確認：移除惡意評論'
                  : `再次確認：將帳號設為「${pendingAction.nextStatus}」`}
              </h3>
            </div>

            {pendingAction.type === 'unlist' ? (
              <div className="space-y-2.5 text-xs text-ink-muted leading-relaxed">
                <p>
                  確定要強制下架商品 <strong className="text-ink">《{pendingAction.productTitle}》</strong> 嗎？
                </p>
                <div className="p-3 rounded-lg bg-paper border border-paper-border space-y-1">
                  <p>
                    賣家：<strong className="text-ink">{pendingAction.sellerName}</strong>
                  </p>
                  {pendingAction.sellerEmail && (
                    <p>
                      系統將自動寄出下架通知信至：
                      <span className="font-mono text-ink"> {pendingAction.sellerEmail}</span>
                    </p>
                  )}
                </div>
              </div>
            ) : pendingAction.type === 'delete_review' ? (
              <div className="space-y-2.5 text-xs text-ink-muted leading-relaxed">
                <p>
                  確定要移除 <strong className="text-ink">{pendingAction.reviewerName}</strong> 留在{' '}
                  <strong className="text-ink">{pendingAction.targetUserName}</strong> 檔案上的這則評論嗎？
                </p>
                <div className="p-3 rounded-lg bg-paper border border-paper-border text-ink">
                  「{pendingAction.reviewComment}」
                </div>
                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  移除後系統將即時重新計算該帳號信用積分；若需懲處評論者帳號，可另於列表點選「記警告一次」或「停權該帳號」。
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-ink-muted leading-relaxed">
                <div className="p-3 rounded-lg bg-paper border border-paper-border space-y-1">
                  <p>
                    對象帳號：<strong className="text-ink">{pendingAction.user.name}</strong>（
                    <span className="font-mono">{pendingAction.user.email}</span>）
                  </p>
                  <p>
                    狀態變更：
                    <strong className="text-ink">{pendingAction.user.accountStatus}</strong> →{' '}
                    <strong
                      className={
                        pendingAction.nextStatus === '正常'
                          ? 'text-csmu'
                          : pendingAction.nextStatus === '警告中'
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }
                    >
                      {pendingAction.nextStatus}
                    </strong>
                  </p>
                </div>

                {pendingAction.nextStatus !== '正常' && (
                  <div className="space-y-1">
                    <label className="block font-bold text-ink">處分／提醒事由（將寫入通知信）</label>
                    <input
                      type="text"
                      value={pendingAction.note}
                      onChange={(e) =>
                        setPendingAction({ ...pendingAction, note: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs text-ink focus:outline-none focus:border-csmu"
                    />
                  </div>
                )}

                <ul className="list-disc pl-4 space-y-1 text-[11px] text-ink-muted">
                  <li>
                    系統將立即寄送正式 Email 通知至{' '}
                    <span className="font-mono text-ink">{pendingAction.user.email}</span>
                  </li>
                  {pendingAction.nextStatus === '已停權' && (
                    <li className="text-red-700 font-semibold">
                      該帳號目前所有「上架中」商品將一併自動下架，並鎖定刊登／求購／私訊權限。
                    </li>
                  )}
                  {pendingAction.nextStatus === '正常' && (
                    <li className="text-csmu font-semibold">
                      該帳號將立即恢復正常使用權限，並收到「帳號已恢復正常」通知信。
                    </li>
                  )}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-paper-border">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-lg border border-paper-border text-xs font-semibold text-ink-muted hover:text-ink"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pendingAction.type === 'unlist') {
                    onForceUnlistProduct(pendingAction.productId, pendingAction.reportId);
                  } else if (pendingAction.type === 'delete_review') {
                    onDeleteReportedReview(
                      pendingAction.targetUserId,
                      pendingAction.reviewId,
                      pendingAction.reportId
                    );
                  } else {
                    onUpdateUserAccountStatus(
                      pendingAction.user.id,
                      pendingAction.nextStatus,
                      pendingAction.nextStatus === '正常'
                        ? undefined
                        : pendingAction.note.trim() || undefined,
                      pendingAction.reportId
                    );
                  }
                  setPendingAction(null);
                }}
                className={`px-4 py-2 rounded-lg text-white text-xs font-bold transition-colors ${
                  pendingAction.type === 'status' && pendingAction.nextStatus === '正常'
                    ? 'bg-csmu hover:bg-csmu-dark'
                    : pendingAction.type === 'status' && pendingAction.nextStatus === '已停權'
                    ? 'bg-red-800 hover:bg-red-900'
                    : 'bg-terracotta hover:bg-terracotta-dark'
                }`}
              >
                {pendingAction.type === 'delete_review'
                  ? '確認移除該評論'
                  : '確認執行並寄送通知'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};


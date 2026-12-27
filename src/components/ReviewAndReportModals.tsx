import React, { useState } from 'react';
import {
  X,
  Star,
  Flag,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  MapPin,
  ImagePlus,
  Loader2,
} from 'lucide-react';
import { Product, ReportCase, ReportReason, ReviewItem, UserProfile } from '../types';
import { uploadImageToSupabase } from '../lib/supabase';

interface MutualReviewModalProps {
  product?: Product;
  targetUser: UserProfile;
  currentUser: UserProfile;
  onClose: () => void;
  onSubmitReview: (
    targetUserId: string,
    productId: string,
    productTitle: string,
    rating: number,
    comment: string,
    tags: string[],
    role: '買家評價賣家' | '賣家評價買家' | '會員誠信評價',
    images?: string[]
  ) => void;
  onSubmitDisputeReport?: (
    product: Product,
    targetUser: UserProfile,
    reason: ReportReason,
    details: string
  ) => void;
}

export const MutualReviewModal: React.FC<MutualReviewModalProps> = ({
  product,
  targetUser,
  currentUser,
  onClose,
  onSubmitReview,
  onSubmitDisputeReport,
}) => {
  const [mode, setMode] = useState<'review' | 'dispute'>('review');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remaining = 4 - reviewImages.length;
    if (remaining <= 0) return;

    setIsUploadingPhotos(true);
    try {
      const selected = Array.from(files).slice(0, remaining);
      const urls = await Promise.all(
        selected.map((file) => uploadImageToSupabase(file, 'reviews'))
      );
      setReviewImages((prev) => [...prev, ...urls]);
    } finally {
      setIsUploadingPhotos(false);
      e.target.value = '';
    }
  };

  // Dispute fields (未完成交易 / 守時紀錄)
  const [disputeType, setDisputeType] = useState<string>('放鳥 / 未到（約定時間未出現）');
  const [disputeNote, setDisputeNote] = useState<string>('');
  const [showReviewConfirm, setShowReviewConfirm] = useState<boolean>(false);

  const hasProductContext = Boolean(product && onSubmitDisputeReport);
  const roleLabel: '買家評價賣家' | '賣家評價買家' | '會員誠信評價' = product
    ? product.sellerId === currentUser.id
      ? '賣家評價買家'
      : '買家評價賣家'
    : '會員誠信評價';

  const finalCommentPreview = comment.trim() || '交易互動良好，推薦！';

  const handleConfirmReviewSubmit = () => {
    onSubmitReview(
      targetUser.id,
      product?.id || '',
      product?.title || '',
      rating,
      finalCommentPreview,
      [],
      roleLabel,
      reviewImages
    );
    setShowReviewConfirm(false);
    onClose();
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'review' || !hasProductContext) {
      setShowReviewConfirm(true);
    } else if (product && onSubmitDisputeReport) {
      const reasonMap: ReportReason = disputeType.includes('放鳥')
        ? '放鳥 / 未到 / 詐騙行為'
        : '描述不符 / 臨時惡意殺價';
      onSubmitDisputeReport(
        product,
        targetUser,
        reasonMap,
        `【未完成交易/守時爭議：${disputeType}】${disputeNote}`
      );
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-paper-card border border-paper-border rounded-xl max-w-lg w-full max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-paper border-b border-paper-border flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-ink">
              {hasProductContext ? '給予誠信評價 ＆ 爭議回報' : '給予帳號誠信評價'}
            </h3>
            <p className="text-xs text-ink-muted truncate">
              {product
                ? `相關商品：${product.title}`
                : '每個帳號僅限對同一帳號評論一次'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs (only when opened with a product dispute context) */}
        {hasProductContext && (
          <div className="grid grid-cols-2 border-b border-paper-border bg-paper-muted/50 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => setMode('review')}
              className={`py-3 text-center border-b-2 transition-colors ${
                mode === 'review'
                  ? 'border-csmu text-csmu bg-paper-card'
                  : 'border-transparent text-ink-muted'
              }`}
            >
              ★ 信用積分評價 (1~5分)
            </button>
            <button
              type="button"
              onClick={() => setMode('dispute')}
              className={`py-3 text-center border-b-2 transition-colors ${
                mode === 'dispute'
                  ? 'border-terracotta text-terracotta-dark bg-paper-card'
                  : 'border-transparent text-ink-muted'
              }`}
            >
              未完成交易 / 放鳥檢舉
            </button>
          </div>
        )}

        <form onSubmit={handleReviewSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Target User Summary */}
          <div className="p-3 rounded-lg bg-paper border border-paper-border space-y-1">
            <p className="text-xs font-bold text-ink">
              評價對象：{targetUser.nickname}
            </p>
            <p className="text-[11px] text-ink-muted">
              每個帳號對同一帳號僅限評論一次；若涉及惡意毀謗或洗負評，對方可檢舉並由管理員移除。
            </p>
          </div>

          {mode === 'review' ? (
            <>
              {/* 1-5 Credit Score Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-ink">
                  給予信用積分 (1 ~ 5 分) *
                </label>
                <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 sm:p-1.5 rounded-lg hover:bg-amber-50 transition-colors"
                    >
                      <Star
                        className={`w-6 h-6 sm:w-7 sm:h-7 ${
                          star <= rating
                            ? 'text-amber-500 fill-amber-500'
                            : 'text-stone-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-1.5 font-mono text-xs sm:text-sm font-bold text-amber-800 whitespace-nowrap">
                    信用積分 {rating}.0 分
                  </span>
                </div>
              </div>

              {/* Comment */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-ink">
                  文字評語 *
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="寫下對這次面交體驗的評價..."
                  className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-sm text-ink"
                />
              </div>

              {/* Optional Review Photos */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-ink">
                    附上照片（選填，最多 4 張）
                  </label>
                  <span className="text-[11px] font-mono text-ink-faint">
                    {reviewImages.length} / 4
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {reviewImages.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="relative w-16 h-16 rounded-lg overflow-hidden border border-paper-border bg-paper-muted"
                    >
                      <img
                        src={imgUrl}
                        alt={`評價照片 ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setReviewImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-ink/80 text-white flex items-center justify-center hover:bg-terracotta transition-colors"
                        title="移除照片"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  {reviewImages.length < 4 && (
                    <label className="w-16 h-16 rounded-lg border-2 border-dashed border-paper-border hover:border-csmu bg-paper flex flex-col items-center justify-center gap-1 cursor-pointer text-ink-muted hover:text-csmu transition-colors">
                      {isUploadingPhotos ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <ImagePlus className="w-4 h-4" />
                          <span className="text-[10px] font-semibold">上傳</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        disabled={isUploadingPhotos}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="p-3 rounded-lg bg-terracotta-light/60 border border-terracotta/30 text-xs text-terracotta-dark leading-relaxed">
                若遇到面交「放鳥 / 未到」或「商品嚴重描述不符」導致交易破局，可在此送出紀錄。經後台查核屬實將記入該帳號誠信檔案並給予警告。
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-ink">
                  爭議項目 *
                </label>
                <select
                  value={disputeType}
                  onChange={(e) => setDisputeType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-sm font-medium"
                >
                  <option value="放鳥 / 未到（約定時間未出現）">
                    放鳥 / 未到（約定面交時間未出現且失聯）
                  </option>
                  <option value="嚴重遲到超過 30 分鐘">
                    守時爭議：嚴重遲到超過 30 分鐘
                  </option>
                  <option value="商品與描述嚴重不符（缺頁/故障/過期）">
                    描述不符：現場檢查發現缺頁、故障或效期不符
                  </option>
                  <option value="面交現場臨時惡意殺價">
                    面交現場臨時惡意殺價
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-ink">
                  事發經過與約定時間地點說明 *
                </label>
                <textarea
                  rows={3}
                  required
                  value={disputeNote}
                  onChange={(e) => setDisputeNote(e.target.value)}
                  placeholder="例如：約定 11/10 中午 12:10 於正心樓一樓郵局前，等了 30 分鐘私訊未讀..."
                  className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-sm"
                />
              </div>
            </>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-paper-border text-xs font-semibold text-ink-muted"
            >
              取消
            </button>
            <button
              type="submit"
              className={`px-5 py-2 rounded-lg text-white text-xs font-bold ${
                mode === 'review'
                  ? 'bg-csmu hover:bg-csmu-dark'
                  : 'bg-terracotta hover:bg-terracotta-dark'
              }`}
            >
              {mode === 'review' ? '送出評價並寫入對方檔案' : '送出面交爭議檢舉'}
            </button>
          </div>
        </form>
      </div>

      {/* Double-Confirmation Overlay before Publishing Review */}
      {showReviewConfirm && (
        <div
          className="fixed inset-0 z-[70] bg-ink/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowReviewConfirm(false)}
        >
          <div
            className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-terracotta shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-base font-bold text-ink">
                  再次確認：送出信用積分評價？
                </h4>
                <p className="text-xs text-ink-muted">
                  每個帳號對同一對象僅限評價一次，送出後將立即公開顯示且無法自行修改。
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-paper border border-paper-border text-xs space-y-1.5">
              <p className="text-ink-muted">
                評價對象：<strong className="text-ink">{targetUser.nickname}</strong>
              </p>
              <div className="flex items-center gap-1.5">
                <span className="text-ink-muted">信用積分：</span>
                <span className="inline-flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((st) => (
                    <Star
                      key={st}
                      className={`w-3.5 h-3.5 ${
                        st <= rating
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-stone-300'
                      }`}
                    />
                  ))}
                </span>
                <span className="font-mono font-bold text-amber-800">
                  {rating}.0 分
                </span>
              </div>
              <p className="text-ink bg-paper-card p-2 rounded border border-paper-border leading-relaxed">
                「{finalCommentPreview}」
              </p>
              {reviewImages.length > 0 && (
                <p className="text-[11px] text-ink-muted">
                  附加照片：{reviewImages.length} 張
                </p>
              )}
            </div>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 leading-relaxed space-y-1">
              <p className="font-bold">⚠️ 誠信評價聲明</p>
              <p>
                請確認上述評價皆為真實客觀之互動經驗。<strong>如有不實內容、惡意毀謗或蓄意洗負評，對方可以向平台檢舉此則評論</strong>，經管理員審核屬實將移除評論，並對違規帳號記警告或停權處分。
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowReviewConfirm(false)}
                className="px-4 py-2 rounded-lg border border-paper-border bg-paper hover:bg-paper-muted text-xs font-semibold text-ink-muted hover:text-ink transition-colors"
              >
                返回修改
              </button>
              <button
                type="button"
                onClick={handleConfirmReviewSubmit}
                className="px-4 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold transition-colors"
              >
                確認送出評價
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface ReportModalProps {
  targetType: ReportCase['targetType'];
  product?: Product;
  reportedUser?: UserProfile;
  reportedReview?: {
    review: ReviewItem;
    targetUser: UserProfile;
  };
  onClose: () => void;
  onSubmitReport: (reason: ReportReason, description: string) => void;
}

const REPORT_REASONS: ReportReason[] = [
  '黃牛票券',
  '違禁品 (藥品 / 煙酒)',
  '假貨 / 盜版影印書',
  '食品 / 彩妝保養品',
  '放鳥 / 未到 / 詐騙行為',
  '描述不符 / 臨時惡意殺價',
  '違規商業廣告',
  '其他',
];

const MALICIOUS_REVIEW_REASONS: ReportReason[] = [
  '惡意評論 / 毀謗騷擾',
  '不實指控 / 洗負評',
  '違規商業廣告',
  '其他',
];

export const ReportModal: React.FC<ReportModalProps> = ({
  targetType,
  product,
  reportedUser,
  reportedReview,
  onClose,
  onSubmitReport,
}) => {
  const isReviewReport = targetType === '惡意評論檢舉';
  const availableReasons = isReviewReport ? MALICIOUS_REVIEW_REASONS : REPORT_REASONS;
  const [reason, setReason] = useState<ReportReason>(
    isReviewReport
      ? '惡意評論 / 毀謗騷擾'
      : targetType === '面交放鳥/未完成交易爭議'
      ? '放鳥 / 未到 / 詐騙行為'
      : '黃牛票券'
  );
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitReport(
      reason,
      description.trim() || `檢舉項目：${reason}，請管理員協助查核處理。`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-paper-card border border-paper-border rounded-xl max-w-md w-full max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-paper border-b border-paper-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Flag className="w-4 h-4 text-terracotta shrink-0" />
            <h3 className="text-base font-bold text-ink truncate">
              {isReviewReport ? '檢舉惡意評論' : `一鍵檢舉與違規回報 (${targetType})`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="p-3 rounded-lg bg-paper border border-paper-border text-xs space-y-1">
            {product && (
              <p className="font-semibold text-ink truncate">
                檢舉商品：{product.title}
              </p>
            )}
            {reportedReview && (
              <div className="space-y-1">
                <p className="font-semibold text-ink">
                  被檢舉評論者：{reportedReview.review.reviewerName}（信用積分 {reportedReview.review.rating} 分）
                </p>
                <p className="text-ink-muted">
                  評論所在檔案：{reportedReview.targetUser.nickname}
                </p>
                <p className="p-2 rounded bg-paper-card border border-paper-border text-ink leading-relaxed">
                  「{reportedReview.review.comment}」
                </p>
              </div>
            )}
            {!reportedReview && reportedUser && (
              <p className="text-ink-muted">
                檢舉對象：{reportedUser.nickname}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ink">
              請選擇檢舉原因 *
            </label>
            <div className="space-y-1.5">
              {availableReasons.map((r) => (
                <label
                  key={r}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    reason === r
                      ? 'bg-terracotta-light/60 border-terracotta text-terracotta-dark font-bold'
                      : 'bg-paper border-paper-border text-ink hover:border-ink-muted'
                  }`}
                >
                  <input
                    type="radio"
                    name="reportReason"
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="text-terracotta focus:ring-terracotta"
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ink">
              補充說明（選填，將送交後台管理系統審核）
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isReviewReport
                  ? '請簡述惡意評論情形，例如：未曾交易卻蓄意留低分負評、人身攻擊或散播不實言論...'
                  : '請簡述違規情形，例如：加價轉售演唱會門票、私訊傳送不明點數卡連結、販售處方藥品等...'
              }
              className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-paper-border text-xs font-semibold text-ink-muted"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-terracotta hover:bg-terracotta-dark text-white text-xs font-bold"
            >
              送出檢舉案件
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const SafetyGuideModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-paper-card border border-paper-border rounded-xl max-w-xl w-full max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-ink text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-bold">
              中山醫二手交換平台｜校園安全面交與防詐騙守則
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-stone-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm text-ink leading-relaxed overflow-y-auto">
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-300 space-y-1.5">
            <h4 className="font-bold text-amber-950 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-terracotta" />
              1. 嚴禁點擊外部點數卡、假賣貨便或實名認證連結
            </h4>
            <p className="text-xs text-amber-900">
              本平台採「純校內無金流媒合」，不提供任何線上刷卡、第三方託管或宅急便收款連結。凡是在私訊中傳送外部網址要求「簽署金流協議、帳戶解凍、購買遊戲點數卡」100% 為詐騙，系統亦會自動跳出紅框攔截提醒。
            </p>
          </div>

          <div className="p-4 rounded-lg bg-csmu-light/60 border border-csmu/30 space-y-1.5">
            <h4 className="font-bold text-csmu-dark flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-csmu" />
              2. 建議選擇校園公開、有監視器之場所面交
            </h4>
            <p className="text-xs text-ink-muted">
              推薦面交熱點：<strong>正心樓一樓郵局前大廳</strong>、<strong>誠愛樓一樓入口</strong>、<strong>張啟華紀念圖書館前</strong>、<strong>杏樓學生餐廳門口</strong>。高單價 3C 商品（如 iPad、Apple Pencil、聽診器）請當場測試功能後再交付現金。
            </p>
          </div>

          <div className="p-4 rounded-lg bg-paper border border-paper-border space-y-1.5">
            <h4 className="font-bold text-ink flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-csmu" />
              3. 違禁品與效期嚴格把關
            </h4>
            <p className="text-xs text-ink-muted">
              依藥事法與校規，平台嚴禁刊登處方藥品、隱形眼鏡（含生理食鹽水醫療器材）、菸酒與黃牛加價票券；食品與彩妝保養品強制填寫有效期限，過期商品系統直接鎖定禁止上架。
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-lg bg-csmu text-white text-xs font-bold hover:bg-csmu-dark"
            >
              我已了解安全守則
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


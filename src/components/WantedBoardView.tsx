import React, { useState } from 'react';
import {
  Plus,
  Bell,
  Clock,
  MapPin,
  MessageSquare,
  CheckCircle2,
  Trash2,
  BookOpen,
  Search,
} from 'lucide-react';
import { CategoryId, MeetupLocation, UserProfile, WantedPost } from '../types';
import { formatDeptGrade } from '../utils/helpers';
import { CATEGORY_CONFIGS, CSMU_MEETUP_LOCATIONS } from '../data/csmuData';

interface WantedBoardViewProps {
  wantedPosts: WantedPost[];
  currentUser: UserProfile | null;
  onAddWantedPost: (
    post: Omit<
      WantedPost,
      'id' | 'requesterId' | 'requesterName' | 'requesterDept' | 'createdAt' | 'responsesCount' | 'status'
    >
  ) => void;
  onRespondToWanted: (post: WantedPost) => void;
  onMarkWantedFulfilled: (postId: string) => void;
  onRemoveWantedPost: (postId: string) => void;
  onRequireLogin: () => void;
}

export const WantedBoardView: React.FC<WantedBoardViewProps> = ({
  wantedPosts,
  currentUser,
  onAddWantedPost,
  onRespondToWanted,
  onMarkWantedFulfilled,
  onRemoveWantedPost,
  onRequireLogin,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Exclude<CategoryId, 'all'>>('textbook');
  const [subCategory, setSubCategory] = useState('醫學院｜醫學系');
  const [courseOrSpec, setCourseOrSpec] = useState('');
  const [budgetMin, setBudgetMin] = useState('400');
  const [budgetMax, setBudgetMax] = useState('800');
  const [budgetError, setBudgetError] = useState('');
  const [preferredCondition] = useState('九成新或有重點畫記皆可');
  const [preferredLocation, setPreferredLocation] =
    useState<MeetupLocation>('正心樓門口');
  const [hasDeadline, setHasDeadline] = useState(false);
  const [expiresAt, setExpiresAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [emailNotify] = useState(false);
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (!title.trim()) return;
    if (budgetMin === '' || budgetMax === '') {
      setBudgetError('請填寫預算下限與上限金額');
      return;
    }
    const minNum = Number(budgetMin);
    const maxNum = Number(budgetMax);
    if (!Number.isFinite(minNum) || !Number.isFinite(maxNum) || minNum < 0 || maxNum <= 0) {
      setBudgetError('請輸入有效的正整數金額');
      return;
    }
    if (minNum >= maxNum) {
      setBudgetError('預算下限必須低於上限，請重新確認');
      return;
    }
    setBudgetError('');

    const formattedBudget = `預算 $${minNum.toLocaleString('zh-TW')} – $${maxNum.toLocaleString('zh-TW')}`;
    onAddWantedPost({
      title: title.trim(),
      category,
      subCategory,
      courseOrSpec: courseOrSpec.trim() || undefined,
      budgetText: formattedBudget,
      preferredCondition,
      preferredLocation,
      expiresAt: hasDeadline ? expiresAt : '不限期',
      emailNotify,
      description:
        description.trim() ||
        '徵求學長姐閒置好物，校內公開場合皆可配合時間面交！',
    });
    setTitle('');
    setCourseOrSpec('');
    setDescription('');
    setShowForm(false);
  };

  return (
    <section className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-xl bg-paper-card border border-paper-border flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="text-lg sm:text-xl font-bold text-ink leading-snug">
            找不到需要的教材或宿舍用品？發布求購讓學長姐主動聯繫你
          </h2>
        </div>

        <button
          type="button"
          disabled={currentUser?.accountStatus === '已停權'}
          onClick={() => {
            if (!currentUser) {
              onRequireLogin();
              return;
            }
            if (currentUser.accountStatus === '已停權') return;
            setShowForm(!showForm);
          }}
          className="px-4 py-2.5 rounded-lg bg-csmu hover:bg-csmu-dark disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center gap-2 shrink-0 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? '收起發布表單' : '發布求購需求'}</span>
        </button>
      </div>

      {/* Create Wanted Post Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-6 rounded-xl bg-paper-card border-2 border-csmu/40 space-y-4 shadow-card"
        >
          <h3 className="text-base font-bold text-ink border-b border-paper-border pb-2">
            新增徵求二手書 / 物品需求
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink mb-1">
                徵求物品名稱 / 書名 *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：【徵求】生理學原文書 Guyton 14/e 或 醫技系實驗衣 M 號"
                className="w-full px-3.5 py-2 rounded-lg border border-paper-border bg-paper text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                期望預算區間 (NT$) *
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={budgetMin}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '');
                    setBudgetMin(v);
                    if (v !== '' && budgetMax !== '' && Number(v) >= Number(budgetMax)) {
                      setBudgetError('預算下限必須低於上限');
                    } else {
                      setBudgetError('');
                    }
                  }}
                  placeholder="下限（如 400）"
                  className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-sm font-mono"
                />
                <span className="text-ink-muted font-bold shrink-0">–</span>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={budgetMax}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '');
                    setBudgetMax(v);
                    if (budgetMin !== '' && v !== '' && Number(budgetMin) >= Number(v)) {
                      setBudgetError('預算下限必須低於上限');
                    } else {
                      setBudgetError('');
                    }
                  }}
                  placeholder="上限（如 800）"
                  className="w-full px-3 py-2 rounded-lg border border-paper-border bg-paper text-sm font-mono"
                />
              </div>
              {budgetError && (
                <p className="text-[11px] font-semibold text-terracotta mt-1">
                  {budgetError}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                需求期限 *
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHasDeadline(false)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    !hasDeadline
                      ? 'bg-csmu text-white border-csmu'
                      : 'bg-paper text-ink-muted border-paper-border hover:border-csmu'
                  }`}
                >
                  不限期
                </button>
                <button
                  type="button"
                  onClick={() => setHasDeadline(true)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    hasDeadline
                      ? 'bg-csmu text-white border-csmu'
                      : 'bg-paper text-ink-muted border-paper-border hover:border-csmu'
                  }`}
                >
                  設定期限
                </button>
                {hasDeadline && (
                  <input
                    type="date"
                    required
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="flex-1 min-w-[140px] px-3 py-2 rounded-lg border border-paper-border bg-paper text-sm font-mono"
                  />
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink mb-1">
              補充說明
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="寫下方便面交的時段或其他需求細節..."
              className="w-full px-3.5 py-2 rounded-lg border border-paper-border bg-paper text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-paper-border">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-paper-border text-xs font-semibold text-ink-muted"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white text-xs font-bold"
              >
                立即刊登求購
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Wanted Posts List (active '徵求中' pinned above expired/fulfilled posts) */}
      {wantedPosts.length === 0 ? (
        <div className="p-10 rounded-xl bg-paper-card border border-dashed border-paper-border text-center space-y-2">
          <p className="text-sm font-bold text-ink">目前尚無進行中的求購需求</p>
          <p className="text-xs text-ink-muted">
            找不到需要的教科書或宿舍用品嗎？點擊上方「發布求購需求」讓同學主動聯繫你！
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[...wantedPosts]
          .sort((a, b) => {
            const rank = (s: WantedPost['status']) =>
              s === '徵求中' ? 0 : s === '已徵得' ? 1 : 2;
            return rank(a.status) - rank(b.status);
          })
          .map((post) => {
          const isMine = currentUser?.id === post.requesterId;
          return (
            <div
              key={post.id}
              className={`p-5 rounded-xl bg-paper-card border border-paper-border flex flex-col justify-between gap-4 ${
                post.status !== '徵求中' ? 'opacity-65' : 'hover:border-csmu transition-colors'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        post.status === '徵求中'
                          ? 'bg-terracotta-light text-terracotta-dark border border-terracotta/30'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {post.status}
                    </span>
                  </div>
                  <span className="font-mono text-ink-faint flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {post.expiresAt === '不限期' ? '不限期' : `需求有效至 ${post.expiresAt}`}
                  </span>
                </div>

                <h3 className="text-base font-bold text-ink leading-snug">{post.title}</h3>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded bg-paper border border-paper-border font-mono font-bold text-terracotta-dark">
                    {post.budgetText}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-paper border border-paper-border font-mono text-ink-muted flex items-center gap-1">
                    <Clock className="w-3 h-3 text-csmu" />
                    {post.expiresAt === '不限期' ? '不限期' : `期限至 ${post.expiresAt}`}
                  </span>
                </div>

                <p className="text-xs text-ink-muted leading-relaxed bg-paper p-3 rounded-lg border border-paper-border">
                  {post.description}
                </p>
              </div>

              <div className="pt-3 border-t border-paper-border flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <p className="font-bold text-ink">
                    求購者：{post.requesterName}（{formatDeptGrade(post.requesterDept)}）
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {isMine && post.status === '徵求中' && (
                    <button
                      type="button"
                      onClick={() => onMarkWantedFulfilled(post.id)}
                      className="px-3 py-2 rounded-lg border border-paper-border hover:bg-paper-muted text-ink font-semibold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-csmu" />
                      <span>標記已徵得</span>
                    </button>
                  )}

                  {isMine && (
                    <button
                      type="button"
                      onClick={() => onRemoveWantedPost(post.id)}
                      className="px-3 py-2 rounded-lg border border-terracotta/40 bg-terracotta-light/40 hover:bg-terracotta-light text-terracotta-dark font-semibold flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>下架此徵求</span>
                    </button>
                  )}

                  {!isMine && post.status === '徵求中' && (
                    <button
                      type="button"
                      onClick={() => onRespondToWanted(post)}
                      className="px-3.5 py-2 rounded-lg bg-csmu hover:bg-csmu-dark text-white font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>我有這件商品・主動回應</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}
    </section>
  );
};


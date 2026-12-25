import React, { useState } from 'react';
import { Lock, ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AdminPasswordGateProps {
  siteId: string;
  portalTitle: string;
  onUnlocked: () => void;
  onReturnToStorefront: () => void;
}

export const AdminPasswordGate: React.FC<AdminPasswordGateProps> = ({
  siteId,
  portalTitle,
  onUnlocked,
  onReturnToStorefront,
}) => {
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setErrorMsg('請輸入管理員密碼');
      return;
    }
    if (!supabase) {
      setErrorMsg('系統尚未連接 Supabase 驗證服務，無法登入後台');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase.rpc('verify_admin_password', {
        p_site_id: siteId,
        p_password: password,
      });

      if (error) {
        setErrorMsg('驗證服務尚未初始化，請先於 Supabase SQL Editor 執行後台密碼 SQL');
        return;
      }

      if (data === true) {
        sessionStorage.setItem(`admin_unlocked_${siteId}`, '1');
        setPassword('');
        onUnlocked();
      } else {
        setErrorMsg('密碼錯誤，請重新確認後再試');
      }
    } catch {
      setErrorMsg('連線驗證失敗，請稍後再試');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-paper-card border border-paper-border rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-ink text-white flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-csmu flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold tracking-tight truncate">
              {portalTitle}
            </h1>
            <p className="text-xs text-stone-400">管理員身分驗證（伺服器端加密核對）</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ink">
              請輸入後台管理密碼
            </label>
            <input
              type="password"
              autoFocus
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="輸入管理員密碼..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-paper-border bg-paper text-sm text-ink focus:outline-none focus:border-csmu"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-csmu hover:bg-csmu-dark disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>驗證中...</span>
              </>
            ) : (
              <span>驗證並進入後台</span>
            )}
          </button>

          <button
            type="button"
            onClick={onReturnToStorefront}
            className="w-full py-2 text-xs font-semibold text-ink-muted hover:text-ink flex items-center justify-center gap-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回前台二手交流站</span>
          </button>
        </form>
      </div>
    </div>
  );
};


# 大慶拾物所（pickertw.com）正式上線待辦清單

> 這份清單記錄所有外部服務與正式上線前待補完的設定項目。

---

## 1. 綁定正式網域（Cloudflare → Vercel）
- 已購網域：`pickertw.com`（Cloudflare Registrar）
- 建議子網域：`daqing.pickertw.com`（大慶拾物所分站，`site_id = 'daqing'`）
- 大慶校園大使專屬後台（僅管理大慶站點）：`https://daqing.pickertw.com/qkxmvrptwz`
- 創辦人全台跨校總後台（隸屬主官網，不開在各校子網域下）：`https://pickertw.com/zhfnbxkgwy`（日後建主官網專案並連同一個 Supabase 即生效）
- 未來新增分站：於 `src/config/sites.ts` 新增一筆 `CAMPUS_SITES` 設定並綁定新子網域即可自動隔離資料。
- 步驟：
  1. 在 Vercel 專案 → **Settings → Domains** 新增 `daqing.pickertw.com`。
  2. 依 Vercel 提供的 CNAME 紀錄，到 Cloudflare DNS 新增並存檔。

---

## 2. 開通真實自動寄信（Resend + `pickertw.com`）
- 影響功能：
  - 後台「強制下架違規商品」通知信
  - 後台「記警告一次」通知信
  - 後台「停權該帳號」通知信
  - 求購專區「有人主動回應」通知信
  - 未來「拾物者電子報」發送
- 步驟：
  1. 註冊／登入 [Resend](https://resend.com/) → **Domains → Add Domain**，輸入 `pickertw.com`。
  2. 將 Resend 提供的 SPF / DKIM DNS 紀錄貼進 Cloudflare DNS 並完成驗證。
  3. 在 Resend → **API Keys** 建立一組 API Key。
  4. 到 Vercel 專案 → **Settings → Environment Variables** 新增：
     - `RESEND_API_KEY`（Type: Secret）= 你的 Resend API Key
     - `RESEND_FROM_EMAIL`（選填，預設為 `大慶拾物所 <notify@pickertw.com>`）
  5. 重新部署 Vercel 後即可自動真實寄信（未設定前會安全記錄於 Supabase `email_logs` 表，不影響網站運作）。

---

## 3. 開通真實 Google 帳號驗證（Google Cloud + Supabase Auth）
- 步驟：
  1. 在 Google Cloud Console（專案 `the picker`）→ **OAuth 同意畫面**（外部，發布應用程式）。
  2. 建立 **OAuth 用戶端 ID（網頁應用程式）**：
     - 已授權 JavaScript 來源：`http://localhost:5180`、`https://daqing.pickertw.com`、`https://csmu-re-think.vercel.app`
     - 已授權重新導向 URI：`https://fosuavnabmleeqzuufai.supabase.co/auth/v1/callback`
  3. 將 Client ID 與 Client Secret 填入 Supabase → **Authentication → Providers → Google** 並啟用。
  4. 在 Supabase → **Authentication → URL Configuration** 設定 Site URL 與 Redirect URLs。

---

## 4. 設定管理員後台伺服器端密碼（Supabase `admin_secrets`）
- 密碼以 bcrypt 雜湊存在 Supabase `admin_secrets` 表，前端程式碼完全不含密碼（按 F12 找不到）。
- 步驟：到 Supabase SQL Editor 執行 `schema.sql` 最下方的密碼設定 SQL，為 `daqing`（大慶大使後台）與 `hq`（全台總後台）各設定一組密碼。

---

## 5. 清空 22 筆假測試商品與測試帳號（正式對外開放前）
- 在正式宣傳給同學前，清空 `products`、`users`、`chats`、`wanted_posts`、`reports`、`email_logs` 中的示範測試資料。

---

## 6. 選配：開通 ESG AI 圖片辨識（OpenAI `gpt-4o-mini`）
- 步驟：
  1. 到 Vercel → **Settings → Environment Variables** 新增 `OPENAI_API_KEY`（Type: Secret）。
  2. 未設定前會自動使用內建本地估算備援，不影響後台 ESG 減廢報告功能。


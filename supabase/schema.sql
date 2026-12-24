-- =====================================================================
-- 大慶拾物所（拾物者）完整正規化關聯式資料表 Schema (8 張獨立資料表)
-- 請在 Supabase Dashboard -> SQL Editor 一次貼上並點 Run 執行
-- =====================================================================

-- 若先前建過舊版單一暫存表 csmu_store，一併清除讓 Table Editor 乾淨
drop table if exists public.csmu_store;

-- 1. 會員資料表 (users)
create table if not exists public.users (
  id text primary key,
  name text not null,
  nickname text not null,
  email text not null,
  department text not null default '',
  grade text not null default '',
  bio text,
  student_id_masked text not null default '',
  avatar text not null default '',
  is_google_verified boolean not null default false,
  is_admin boolean not null default false,
  badges jsonb not null default '[]'::jsonb,
  rating_avg numeric not null default 0,
  rating_count integer not null default 0,
  reviews jsonb not null default '[]'::jsonb,
  account_status text not null default '正常',
  warning_note text,
  preferred_locations jsonb not null default '[]'::jsonb,
  joined_at text not null default '',
  updated_at timestamptz not null default now()
);

-- 2. 商品資料表 (products)
create table if not exists public.products (
  id text primary key,
  seller_id text not null,
  title text not null,
  description text not null default '',
  images jsonb not null default '[]'::jsonb,
  original_price numeric,
  price numeric not null default 0,
  negotiable boolean not null default false,
  condition text not null default '九成新',
  quantity integer not null default 1,
  category text not null,
  sub_category text not null default '',
  status text not null default '上架中',
  reserved_for_user_id text,
  sold_to_user_id text,
  meetup_locations jsonb not null default '[]'::jsonb,
  is_urgent boolean not null default false,
  urgent_reason text,
  urgent_deadline text,
  created_at text not null default '',
  likes integer not null default 0,
  liked_by_me boolean not null default false,
  qa_list jsonb not null default '[]'::jsonb,
  college text,
  department text,
  course_name text,
  publish_year_edition text,
  isbn text,
  author text,
  is_book_crossing boolean not null default false,
  expiry_date text,
  updated_at timestamptz not null default now()
);

-- 3. 站內私訊聊天室資料表 (chats)
create table if not exists public.chats (
  id text primary key,
  product_id text not null,
  buyer_id text not null,
  seller_id text not null,
  updated_at text not null default '',
  unread_count integer not null default 0,
  messages jsonb not null default '[]'::jsonb,
  buyer_reviewed boolean not null default false,
  seller_reviewed boolean not null default false,
  synced_at timestamptz not null default now()
);

-- 4. 求購專區資料表 (wanted_posts)
create table if not exists public.wanted_posts (
  id text primary key,
  requester_id text not null,
  requester_name text not null,
  requester_dept text not null default '',
  title text not null,
  category text not null default 'textbook',
  sub_category text not null default '',
  course_or_spec text,
  budget_text text not null default '',
  preferred_condition text not null default '',
  preferred_location text not null default '',
  description text not null default '',
  created_at text not null default '',
  expires_at text not null default '不限期',
  email_notify boolean not null default false,
  status text not null default '徵求中',
  responses_count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 5. 關鍵字訂閱資料表 (subscriptions)
create table if not exists public.subscriptions (
  id text primary key,
  keyword text not null,
  category_filter text not null default '全部分類',
  email text not null default '',
  created_at text not null default '',
  matched_product_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 6. 信箱通知紀錄資料表 (email_logs)
create table if not exists public.email_logs (
  id text primary key,
  to_email text not null,
  subject text not null,
  keyword text not null default '',
  product_id text not null default '',
  product_title text not null default '',
  product_price numeric not null default 0,
  sent_at text not null default '',
  read boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 7. 檢舉案件資料表 (reports)
create table if not exists public.reports (
  id text primary key,
  target_type text not null,
  product_id text,
  product_title text not null default '',
  reported_user_id text not null default '',
  reported_user_name text not null default '',
  reporter_name text not null default '',
  reason text not null,
  description text not null default '',
  created_at text not null default '',
  status text not null default '待審核',
  updated_at timestamptz not null default now()
);

-- 8. 全站公告資料表 (announcements)
create table if not exists public.announcements (
  id text primary key,
  tag text not null,
  title text not null,
  summary text not null default '',
  meta_info text not null default '',
  cta_label text not null default '',
  action_type text not null default 'open_safety_modal',
  theme text not null default 'forest',
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- 多校區隔離欄位 (site_id)、授權、RLS 政策與 Realtime 即時同步（安全可重複執行）
-- =====================================================================
grant usage on schema public to anon, authenticated;

do $$
declare
  tbl text;
  tables text[] := array[
    'users',
    'products',
    'chats',
    'wanted_posts',
    'subscriptions',
    'email_logs',
    'reports',
    'announcements'
  ];
begin
  foreach tbl in array tables loop
    execute format('alter table public.%I add column if not exists site_id text not null default ''daqing'';', tbl);
    execute format('create index if not exists idx_%s_site_id on public.%I (site_id);', tbl, tbl);
    execute format('grant select, insert, update, delete on table public.%I to anon, authenticated;', tbl);
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('drop policy if exists "Allow public access on %s" on public.%I;', tbl, tbl);
    execute format('create policy "Allow public access on %s" on public.%I for all using (true) with check (true);', tbl, tbl);
    begin
      execute format('alter publication supabase_realtime add table public.%I;', tbl);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

-- =====================================================================
-- 圖片雲端儲存空間 (Supabase Storage: csmu-images)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('csmu-images', 'csmu-images', true)
on conflict (id) do nothing;

drop policy if exists "Public read access for csmu-images" on storage.objects;
create policy "Public read access for csmu-images"
  on storage.objects for select
  using (bucket_id = 'csmu-images');

drop policy if exists "Public upload access for csmu-images" on storage.objects;
create policy "Public upload access for csmu-images"
  on storage.objects for insert
  with check (bucket_id = 'csmu-images');

-- =====================================================================
-- 管理員後台伺服器端加密密碼驗證（前端 F12 與 anon 皆無法讀取密碼）
-- =====================================================================
create extension if not exists pgcrypto;

create table if not exists public.admin_secrets (
  site_id text primary key,
  password_hash text not null,
  updated_at timestamptz not null default now()
);

-- 嚴格禁止前台 anon / authenticated 直接讀取或修改密碼表
alter table public.admin_secrets enable row level security;
revoke all on table public.admin_secrets from anon, authenticated;

-- 僅透過 SECURITY DEFINER RPC 函式在資料庫端驗證，只回傳 true / false
create or replace function public.verify_admin_password(
  p_site_id text,
  p_password text
)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1
    from public.admin_secrets
    where site_id = p_site_id
      and password_hash = crypt(p_password, password_hash)
  );
$$;

grant execute on function public.verify_admin_password(text, text) to anon, authenticated;

-- 設定密碼範例（請將 '請換成你的高強度密碼' 改成你要的密碼後執行；之後要改密碼再跑一次即可）：
-- insert into public.admin_secrets (site_id, password_hash)
-- values
--   ('daqing', crypt('請換成大慶大使密碼', gen_salt('bf'))),
--   ('hq', crypt('請換成創辦人總後台密碼', gen_salt('bf')))
-- on conflict (site_id) do update
--   set password_hash = excluded.password_hash, updated_at = now();

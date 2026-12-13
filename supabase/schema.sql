-- 在 Supabase Dashboard -> SQL Editor 貼上並執行這段 SQL
create table if not exists public.csmu_store (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.csmu_store enable row level security;

create policy "Allow public read/write for csmu_store"
  on public.csmu_store
  for all
  using (true)
  with check (true);

-- 開啟即時同步 (Realtime)
alter publication supabase_realtime add table public.csmu_store;


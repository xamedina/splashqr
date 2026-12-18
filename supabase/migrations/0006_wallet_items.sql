-- Splash Wallet: QR codes a person scanned and chose to keep, free on every plan.
-- A new table of its own. Nothing here reads or changes codes, scans or profiles,
-- so every existing code and short link works exactly as before.
-- Signed-out visitors keep their wallet on their phone; signing in saves it here.
create table if not exists public.wallet_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Exactly what the QR code held: a link, a contact card, Wi-Fi details or plain text.
  raw text not null check (char_length(raw) between 1 and 4000),
  kind text not null check (kind in ('splash','url','contact','wifi','phone','email','sms','text')),
  title text not null default '' check (char_length(title) <= 200),
  subtitle text not null default '' check (char_length(subtitle) <= 300),
  note text not null default '' check (char_length(note) <= 2000),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  source text not null default 'scan' check (source in ('scan','photo','save')),
  scanned_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, raw)
);

create index if not exists wallet_items_user_time on public.wallet_items (user_id, scanned_at desc);

alter table public.wallet_items enable row level security;

drop policy if exists "own wallet read" on public.wallet_items;
create policy "own wallet read" on public.wallet_items for select using (auth.uid() = user_id);
drop policy if exists "own wallet insert" on public.wallet_items;
create policy "own wallet insert" on public.wallet_items for insert with check (auth.uid() = user_id);
drop policy if exists "own wallet update" on public.wallet_items;
create policy "own wallet update" on public.wallet_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own wallet delete" on public.wallet_items;
create policy "own wallet delete" on public.wallet_items for delete using (auth.uid() = user_id);

comment on table public.wallet_items is
  'Splash Wallet: codes a person scanned and saved. Each person sees only their own rows.';

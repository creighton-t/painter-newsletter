-- Painter Newsletter: initial schema.
-- Run this whole file in the Supabase SQL editor (or `supabase db push`).

create table subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'unsubscribed', 'bounced', 'complained')),
  confirm_token uuid not null default gen_random_uuid(),
  unsub_token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null default '',
  body_json jsonb not null default '{}',
  status text not null default 'draft'
    check (status in ('draft', 'queued', 'sending', 'sent', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  recipient_count int
);

create table sends (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns (id) on delete cascade,
  subscriber_id uuid not null references subscribers (id) on delete cascade,
  status text not null default 'queued'
    check (status in ('queued', 'sent', 'delivered', 'bounced', 'complained', 'failed')),
  provider_message_id text,
  updated_at timestamptz not null default now(),
  unique (campaign_id, subscriber_id)
);

create table assets (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  width int,
  height int,
  variants jsonb,
  created_at timestamptz not null default now()
);

-- Runtime-editable settings (sender name, reply-to overrides).
create table settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create index sends_queue_idx on sends (campaign_id, status);
create index sends_provider_message_idx on sends (provider_message_id);
create index subscribers_status_idx on subscribers (status);

-- Row Level Security: the admin app talks to the database as the single
-- authenticated user; public endpoints use the service role key server-side
-- (which bypasses RLS). No anonymous access to anything.
alter table subscribers enable row level security;
alter table campaigns enable row level security;
alter table sends enable row level security;
alter table assets enable row level security;
alter table settings enable row level security;

create policy "admin full access" on subscribers
  for all to authenticated using (true) with check (true);
create policy "admin full access" on campaigns
  for all to authenticated using (true) with check (true);
create policy "admin full access" on sends
  for all to authenticated using (true) with check (true);
create policy "admin full access" on assets
  for all to authenticated using (true) with check (true);
create policy "admin full access" on settings
  for all to authenticated using (true) with check (true);

-- Storage bucket for post images: public read, authenticated write.
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

create policy "public read post-images" on storage.objects
  for select using (bucket_id = 'post-images');
create policy "admin write post-images" on storage.objects
  for insert to authenticated with check (bucket_id = 'post-images');
create policy "admin update post-images" on storage.objects
  for update to authenticated using (bucket_id = 'post-images');
create policy "admin delete post-images" on storage.objects
  for delete to authenticated using (bucket_id = 'post-images');

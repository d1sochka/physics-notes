-- Physics Notes: Supabase Cloud Sync Schema
-- Run this script once in your Supabase SQL Editor.

-- Enable UUID extension if not already enabled
create extension if not exists "pgcrypto";

-- Folders table
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

-- Notes table
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid null references public.folders(id) on delete set null,
  title text not null default '',
  content text not null default '',
  tags text[] not null default '{}',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

-- Tasks table
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  completed boolean not null default false,
  priority text not null default 'medium',
  due_date text null,
  details text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz null,
  deleted_at timestamptz null
);

-- Indexes for delta sync and fast queries
create index if not exists idx_folders_user_updated on public.folders (user_id, updated_at);
create index if not exists idx_notes_user_updated on public.notes (user_id, updated_at);
create index if not exists idx_notes_folder on public.notes (folder_id);
create index if not exists idx_tasks_user_updated on public.tasks (user_id, updated_at);

-- Grant Data API table access to authenticated role (RLS restricts rows per user)
grant select, insert, update, delete on table public.folders to authenticated, service_role;
grant select, insert, update, delete on table public.notes to authenticated, service_role;
grant select, insert, update, delete on table public.tasks to authenticated, service_role;

-- Row Level Security (RLS)
alter table public.folders enable row level security;
alter table public.notes enable row level security;
alter table public.tasks enable row level security;

drop policy if exists "Users can manage own folders" on public.folders;
create policy "Users can manage own folders"
  on public.folders
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can manage own notes" on public.notes;
create policy "Users can manage own notes"
  on public.notes
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can manage own tasks" on public.tasks;
create policy "Users can manage own tasks"
  on public.tasks
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Enable Realtime for instant multi-device sync
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notes'
  ) then
    alter publication supabase_realtime add table public.notes;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'folders'
  ) then
    alter publication supabase_realtime add table public.folders;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tasks'
  ) then
    alter publication supabase_realtime add table public.tasks;
  end if;
end $$;

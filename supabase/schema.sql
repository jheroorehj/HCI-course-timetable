-- DP #6 공유 보드 스키마
-- Supabase 대시보드 → SQL Editor → New query → 전체 붙여넣고 Run (여러 번 실행해도 안전)

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.members (
  id   text primary key,
  name text not null,
  role text,
  updated_at timestamptz not null default now()
);

create table if not exists public.checks (
  task_id text primary key,          -- 예: m0_d3
  done    boolean not null default false,
  by      text,
  at      timestamptz not null default now()
);

create table if not exists public.handoffs (
  step        text primary key,      -- '01' ~ '07'
  status      text not null default 'waiting' check (status in ('waiting','sent','received')),
  sent_by     text,
  sent_at     timestamptz,
  received_by text,
  received_at timestamptz
);

create table if not exists public.items (
  id         uuid primary key default gen_random_uuid(),
  step       text,                   -- null = 일반 자료
  kind       text not null default 'link' check (kind in ('link','file')),
  title      text not null,
  url        text not null,
  file_path  text,
  size       bigint,
  by         text,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  step       text not null,
  author     text,
  body       text not null check (char_length(body) <= 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.activity (
  id         bigint generated always as identity primary key,
  actor      text,
  text       text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Data API 접근 권한 ("Grant API access to new tables automatically"를 끈 프로젝트에서도 동작하도록 명시)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.members, public.checks, public.handoffs, public.items, public.comments, public.activity
  to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- 로그인 없이 "사이트 주소를 아는 팀원"이 읽고 쓰는 구조입니다.
-- (주소가 외부에 퍼지면 누구나 수정할 수 있으니 팀 채팅 안에서만 공유하세요.)
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['members','checks','handoffs','items','comments','activity'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "team read" on public.%I', t);
    execute format('drop policy if exists "team write" on public.%I', t);
    execute format('create policy "team read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "team write" on public.%I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Realtime (팀원 화면 자동 갱신)
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['members','checks','handoffs','items','comments','activity'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Storage bucket for uploaded deliverables (공개 읽기, 50MB 제한)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('deliverables', 'deliverables', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;

drop policy if exists "team upload" on storage.objects;
drop policy if exists "team read files" on storage.objects;
drop policy if exists "team delete files" on storage.objects;
create policy "team upload"       on storage.objects for insert to anon, authenticated with check (bucket_id = 'deliverables');
create policy "team read files"   on storage.objects for select to anon, authenticated using (bucket_id = 'deliverables');
create policy "team delete files" on storage.objects for delete to anon, authenticated using (bucket_id = 'deliverables');


create table if not exists public.task_edits (
  id          text primary key,               -- override: '멤버-일차' (예: m1-2) / request: uuid
  kind        text not null check (kind in ('override', 'request')),
  member      text not null,                  -- 업무 담당자 / 요청 받는 사람
  day         int  not null check (day between 0 and 7),
  text        text,                           -- 업무 내용
  stream      text,                           -- 작업 흐름 id
  hard        boolean,                        -- 반드시 지킬 마감 여부
  due         text,                           -- 마감 시각 표기 (예: 12/10 (목) 밤)
  steps       text,                           -- 해야 할 일 (줄바꿈 구분)
  hidden      boolean not null default false, -- 기본 업무 숨김
  from_member text,                           -- 요청 보낸 사람
  by          text,                           -- 마지막으로 저장한 사람 이름
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

grant select, insert, update, delete on public.task_edits to anon, authenticated;

alter table public.task_edits enable row level security;
drop policy if exists "team read" on public.task_edits;
drop policy if exists "team write" on public.task_edits;
create policy "team read"  on public.task_edits for select to anon, authenticated using (true);
create policy "team write" on public.task_edits for all    to anon, authenticated using (true) with check (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'task_edits'
  ) then
    alter publication supabase_realtime add table public.task_edits;
  end if;
end $$;

-- 멘토링 가능 시간 (팀원 1명당 1행, slots = { "tue-4B": "f" | "o" | "x" })
--   f = 대면 가능(비대면도 가능), o = 비대면만, x = 불가
create table if not exists public.mentoring (
  member     text primary key,
  slots      jsonb not null default '{}'::jsonb,
  by         text,
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.mentoring to anon, authenticated;

alter table public.mentoring enable row level security;
drop policy if exists "team read" on public.mentoring;
drop policy if exists "team write" on public.mentoring;
create policy "team read"  on public.mentoring for select to anon, authenticated using (true);
create policy "team write" on public.mentoring for all    to anon, authenticated using (true) with check (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mentoring'
  ) then
    alter publication supabase_realtime add table public.mentoring;
  end if;
end $$;

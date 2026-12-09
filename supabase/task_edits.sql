-- 팀장 업무 수정 · 추가 요청 · 멘토링 가능 시간 저장소 (2026-12-07, 12-09 추가)
-- Supabase 대시보드 → SQL Editor → New query → 전체 붙여넣고 Run (여러 번 실행해도 안전)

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

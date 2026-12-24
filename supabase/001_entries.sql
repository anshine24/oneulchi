-- 오늘치 저장 표. 한 줄 = (사용자, 이름, 내용)
create table public.entries (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null check (id ~ '^[a-z]+:[A-Za-z0-9_.-]{1,100}$'),
  v          jsonb not null check (pg_column_size(v) < 262144),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 본인 줄만 읽고 쓴다. 로그인하지 않은 사람은 아무것도 못 한다
alter table public.entries enable row level security;
revoke all on public.entries from anon, authenticated;
grant select, insert, update, delete on public.entries to authenticated;
create policy "own rows" on public.entries for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.touch_entry() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
revoke execute on function public.touch_entry() from public, anon, authenticated;
create trigger touch before update on public.entries for each row execute function public.touch_entry();

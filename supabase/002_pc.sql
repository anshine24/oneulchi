-- 집 PC 프로그램이 쓰는 통로. PC는 로그인하지 않고 전용 열쇠만 갖는다.
-- 열쇠 원문은 PC에만 있고 여기에는 해시만 둔다. 이 열쇠로는 담은 자료를 읽고 job:, note: 줄을 쓰는 것만 된다.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.pc_key (
  hash    text primary key check (hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  seen_at timestamptz
);

create function private.pc_user(k text) returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  if k is null or length(k) < 40 then raise exception 'bad key' using errcode = '28000'; end if;
  update private.pc_key set seen_at = now()
   where hash = encode(sha256(convert_to(k, 'UTF8')), 'hex') returning user_id into u;
  if u is null then raise exception 'bad key' using errcode = '28000'; end if;
  return u;
end $$;
revoke execute on function private.pc_user(text) from public, anon, authenticated;

-- 노트를 기다리는 자료와 그 진행 상태
create function public.pc_pull(k text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.pc_user(k);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('mat', m.v, 'job', j.v) order by m.updated_at)
    from public.entries m
    left join public.entries j on j.user_id = u and j.id = 'job:' || substr(m.id, 5)
    where m.user_id = u and m.id like 'mat:%' and m.v ? 'ask'), '[]'::jsonb);
end $$;

create function public.pc_put(k text, id text, v jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.pc_user(k);
begin
  if pc_put.id is null or pc_put.id !~ '^(job|note):[A-Za-z0-9_.-]{1,100}$' then raise exception 'not allowed' using errcode = '42501'; end if;
  -- 그 사이 자료를 지웠으면 쓰지 않는다
  if not exists (select 1 from public.entries e where e.user_id = u and e.id = 'mat:' || split_part(pc_put.id, ':', 2)) then return; end if;
  insert into public.entries (user_id, id, v) values (u, pc_put.id, pc_put.v)
  on conflict on constraint entries_pkey do update set v = excluded.v;
end $$;

revoke execute on function public.pc_pull(text), public.pc_put(text, text, jsonb) from public, authenticated;
grant execute on function public.pc_pull(text), public.pc_put(text, text, jsonb) to anon;

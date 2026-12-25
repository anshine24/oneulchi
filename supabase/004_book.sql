-- 책을 통째로 담으면 줄이 많아진다. PC가 물을 때마다 전부 보내지 않도록, 할 일의 번호만 주는 pc_list와 한 건만 주는 pc_get으로 나눈다
create function public.pc_list(k text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.pc_user(k);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.v->>'id', 'ask', m.v->'ask', 'scan', m.v ? 'scan') order by m.v ? 'scan' desc, m.updated_at)
    from public.entries m
    left join public.entries j on j.user_id = u and j.id = 'job:' || substr(m.id, 5)
    where m.user_id = u and m.id like 'mat:%' and m.v ? 'ask' and coalesce(m.v->>'st', '') <> 'off'
      and (j.v is null or j.v->'n' is distinct from m.v->'ask' or j.v->>'s' in ('wait', 'read', 'tidy', 'write'))
      -- 책은 토막을 모두 읽은 뒤에 차례가 온다. 못 읽은 토막이 있으면 책에서 까닭을 알린다
      and not (m.v->>'k' = 'book' and exists (select 1 from jsonb_array_elements(m.v->'parts') p
        left join public.entries c on c.user_id = u and c.id = 'mat:' || (p->>'id')
        left join public.entries r on r.user_id = u and r.id = 'job:' || (p->>'id')
        where r.v is null or r.v->'n' is distinct from c.v->'ask' or r.v->>'s' not in ('done', 'fail')))), '[]'::jsonb);
end $$;

create function public.pc_get(k text, id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.pc_user(k);
begin
  return (select jsonb_build_object('mat', m.v, 'job', j.v) from public.entries m
    left join public.entries j on j.user_id = u and j.id = 'job:' || pc_get.id
    where m.user_id = u and m.id = 'mat:' || pc_get.id);
end $$;
revoke execute on function public.pc_list(text), public.pc_get(text, text) from public, authenticated;
grant execute on function public.pc_list(text), public.pc_get(text, text) to anon;

-- 사진 보관함에서 내가 쓰고 있는 크기. 무료 용량은 1GB다
create function public.pages_used() returns bigint language sql stable set search_path = '' as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)::bigint from storage.objects where bucket_id = 'pages'
$$;
revoke execute on function public.pages_used() from public, anon;
grant execute on function public.pages_used() to authenticated;

-- 문제 하나만 새로 만들기. 앱은 mat 줄의 tfix{카드 번호:{n 요청 번호, why 까닭, old 지난 문제들, del 지운 문제}}에 적고, PC는 노트의 task에서 그 카드만 바꾼다
create function public.pc_fixes(k text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.pc_user(k);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', substr(m.id, 5), 'c', f.key, 'n', f.value->'n') order by f.value->'n')
    from public.entries m
    cross join lateral jsonb_each(case jsonb_typeof(m.v->'tfix') when 'object' then m.v->'tfix' else '{}'::jsonb end) f
    join public.entries t on t.user_id = u and t.id = 'note:' || substr(m.id, 5)
    where m.user_id = u and m.id like 'mat:%' and jsonb_typeof(f.value->'n') = 'number' and not f.value ? 'del'
      and t.v->'task' ? f.key and t.v->'task'->f.key->'n' is distinct from f.value->'n'), '[]'::jsonb);
end $$;

create function public.pc_note(k text, id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.pc_user(k);
begin
  return (select jsonb_build_object('mat', m.v, 'note', t.v) from public.entries m
    join public.entries t on t.user_id = u and t.id = 'note:' || pc_note.id
    where m.user_id = u and m.id = 'mat:' || pc_note.id);
end $$;

-- 노트의 다른 내용은 건드리지 않는다. 그 사이 노트나 문제가 없어졌으면 쓰지 않는다
create function public.pc_task(k text, id text, c text, v jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.pc_user(k);
begin
  if jsonb_typeof(pc_task.v) is distinct from 'object' then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.entries e set v = jsonb_set(e.v, array['task', pc_task.c], ((e.v->'task'->pc_task.c) - 'bad') || pc_task.v)
   where e.user_id = u and e.id = 'note:' || pc_task.id and e.v->'task' ? pc_task.c;
end $$;

revoke execute on function public.pc_fixes(text), public.pc_note(text, text), public.pc_task(text, text, text, jsonb) from public, authenticated;
grant execute on function public.pc_fixes(text), public.pc_note(text, text), public.pc_task(text, text, text, jsonb) to anon;

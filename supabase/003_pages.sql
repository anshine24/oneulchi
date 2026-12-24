-- 책 사진 보관함. 본인 폴더(사용자 번호)에만 올리고 볼 수 있다
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pages', 'pages', false, 5242880, array['image/jpeg']);
create policy "own pages read" on storage.objects for select to authenticated
  using (bucket_id = 'pages' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own pages add" on storage.objects for insert to authenticated
  with check (bucket_id = 'pages' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own pages delete" on storage.objects for delete to authenticated
  using (bucket_id = 'pages' and (storage.foldername(name))[1] = (select auth.uid())::text);

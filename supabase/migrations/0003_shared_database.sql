-- OPTIONAL — only for sharing one Supabase project with another app.
--
-- The base migration lets ANY authenticated user manage the newsletter,
-- which is correct when the project is dedicated to this app. If your
-- project also serves an app where other people can sign in (customers,
-- etc.), run this to pin newsletter access to your account only.
--
-- >>> EDIT THE EMAIL BELOW to your admin login before running. <<<
-- Also set the same address as the ADMIN_EMAIL environment variable in
-- Vercel, which locks the admin screens at the app level too.

do $$
declare
  admin_email text := 'creighton@tynessigns.com';  -- <<< your admin email
  tbl text;
begin
  foreach tbl in array array['subscribers', 'campaigns', 'sends', 'assets', 'settings'] loop
    execute format('drop policy if exists "admin full access" on %I', tbl);
    execute format(
      'create policy "admin full access" on %I for all to authenticated '
      || 'using ((select auth.jwt() ->> ''email'') = %L) '
      || 'with check ((select auth.jwt() ->> ''email'') = %L)',
      tbl, admin_email, admin_email
    );
  end loop;

  drop policy if exists "admin write post-images" on storage.objects;
  drop policy if exists "admin update post-images" on storage.objects;
  drop policy if exists "admin delete post-images" on storage.objects;
  execute format(
    'create policy "admin write post-images" on storage.objects for insert to authenticated '
    || 'with check (bucket_id = ''post-images'' and (select auth.jwt() ->> ''email'') = %L)',
    admin_email
  );
  execute format(
    'create policy "admin update post-images" on storage.objects for update to authenticated '
    || 'using (bucket_id = ''post-images'' and (select auth.jwt() ->> ''email'') = %L)',
    admin_email
  );
  execute format(
    'create policy "admin delete post-images" on storage.objects for delete to authenticated '
    || 'using (bucket_id = ''post-images'' and (select auth.jwt() ->> ''email'') = %L)',
    admin_email
  );
end $$;

-- =============================================================================
-- Stockage des photos de profil.
--
-- Bucket en lecture publique : les fichiers portent un nom aléatoire (UUID) dans
-- le dossier de l'utilisateur, l'URL n'est connue que de ceux qui peuvent lire
-- profiles.avatar_path. Compromis assumé : simplicité et mise en cache des images
-- (pas d'URL signée à renouveler). Voir docs/SECURITY.md.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Écriture uniquement dans son propre dossier « <user_id>/… ».
create policy "avatars: ajout dans son dossier"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: modification dans son dossier"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: suppression dans son dossier"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Lecture de ses propres objets (nécessaire pour lister / remplacer son avatar).
-- La lecture publique des images passe par l'URL publique du bucket.
create policy "avatars: lecture de son dossier"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

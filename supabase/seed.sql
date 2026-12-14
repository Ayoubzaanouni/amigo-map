-- =============================================================================
-- Données de démonstration (environnement LOCAL uniquement : `supabase db reset`).
-- Ne jamais exécuter en production.
--
-- Comptes (mot de passe commun : Amigo-demo-2026) :
--   alice@example.com   — Alice Martin   (Paris)      profil public
--   bruno@example.com   — Bruno Silva    (Lisbonne)   profil privé
--   chloe@example.com   — Chloé Dubois   (Montréal)   profil privé
--   david@example.com   — David Haddad   (Barcelone)  profil privé
-- Les villes seront utilisées à partir de la phase 3 (localisation).
-- =============================================================================

do $$
declare
  demo record;
begin
  for demo in
    select *
    from (values
      ('11111111-1111-4111-8111-111111111111'::uuid, 'alice@example.com', 'alice', 'Alice Martin'),
      ('22222222-2222-4222-8222-222222222222'::uuid, 'bruno@example.com', 'bruno', 'Bruno Silva'),
      ('33333333-3333-4333-8333-333333333333'::uuid, 'chloe@example.com', 'chloe', 'Chloé Dubois'),
      ('44444444-4444-4444-8444-444444444444'::uuid, 'david@example.com', 'david', 'David Haddad')
    ) as t(id, email, username, display_name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', demo.id, 'authenticated', 'authenticated', demo.email,
      extensions.crypt('Amigo-demo-2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('username', demo.username, 'display_name', demo.display_name),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), demo.id, demo.id::text,
      jsonb_build_object('sub', demo.id::text, 'email', demo.email, 'email_verified', true),
      'email', now(), now(), now()
    );

    -- Mot de passe public : ni changement d'identifiants ni suppression.
    insert into public.locked_accounts (user_id) values (demo.id);
  end loop;
end;
$$;

update public.profiles set
  first_name = split_part(display_name, ' ', 1),
  last_name = split_part(display_name, ' ', 2);

update public.profiles set profile_visibility = 'public', bio = 'Toujours partante pour un resto !'
where username = 'alice';

-- -----------------------------------------------------------------------------
-- Phase 2 : amitiés et groupes de démonstration.
--   alice ↔ bruno (amis), alice ↔ chloe (amis), david → alice (demande en attente)
--   « Amis de Paris »       : alice (propriétaire), chloe (admin), bruno ; invitation en attente pour david
--   « Amis internationaux » : bruno (propriétaire), alice, david
-- -----------------------------------------------------------------------------
insert into public.friendships (user_a, user_b, requested_by, status, responded_at) values
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'accepted', now()),
  ('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333', 'accepted', now()),
  ('11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444444', '44444444-4444-4444-8444-444444444444', 'pending', null);

insert into public.groups (id, name, description, color, created_by) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Amis de Paris', 'Les sorties parisiennes', '#208AEF', '11111111-1111-4111-8111-111111111111'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'Amis internationaux', 'Lisbonne, Barcelone, Montréal…', '#FF7A59', '22222222-2222-4222-8222-222222222222');

insert into public.group_members (group_id, user_id, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'owner'),
  ('aaaaaaaa-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'admin'),
  ('aaaaaaaa-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'member'),
  ('aaaaaaaa-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'owner'),
  ('aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'member'),
  ('aaaaaaaa-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444', 'member');

insert into public.group_invitations (group_id, inviter_id, invitee_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444444');

-- -----------------------------------------------------------------------------
-- Phase 3 : lieux de résidence et autorisations de démonstration.
--   alice : Paris (adresse précise)  → précis pour bruno, ville pour « Amis de Paris »
--   bruno : Lisbonne                 → ville pour « Amis internationaux »
--   chloe : Montréal                 → ville pour alice
--   david : Barcelone (adresse)      → aucun partage (démontre le privé par défaut)
-- -----------------------------------------------------------------------------
insert into public.locations (user_id, city, region, country, country_code, city_lat, city_lng, address_line, precise_lat, precise_lng) values
  ('11111111-1111-4111-8111-111111111111', 'Paris', 'Île-de-France', 'France', 'FR', 48.8566, 2.3522, '10 Rue de Rivoli, 75004 Paris', 48.8556, 2.3589),
  ('22222222-2222-4222-8222-222222222222', 'Lisbonne', 'Lisbonne', 'Portugal', 'PT', 38.7223, -9.1393, null, null, null),
  ('33333333-3333-4333-8333-333333333333', 'Montréal', 'Québec', 'Canada', 'CA', 45.5019, -73.5674, null, null, null),
  ('44444444-4444-4444-8444-444444444444', 'Barcelone', 'Catalogne', 'Espagne', 'ES', 41.3874, 2.1686, 'Carrer de Mallorca 401, Barcelona', 41.4036, 2.1744);

insert into public.location_grants (owner_id, grantee_user_id, grantee_group_id, precision_level) values
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', null, 'precise'),
  ('11111111-1111-4111-8111-111111111111', null, 'aaaaaaaa-0000-4000-8000-000000000001', 'city'),
  ('22222222-2222-4222-8222-222222222222', null, 'aaaaaaaa-0000-4000-8000-000000000002', 'city'),
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', null, 'city');

-- -----------------------------------------------------------------------------
-- Phase 5 : sortie de démonstration et configuration push LOCALE.
-- -----------------------------------------------------------------------------
insert into public.events (id, organizer_id, group_id, title, description, place_name, address, lat, lng, starts_at, extra_info) values
  ('eeeeeeee-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Dîner au Marais', 'On teste le nouveau resto !', 'Chez Janou', '2 Rue Roger Verlomme, 75003 Paris', 48.8556, 2.3656,
   date_trunc('hour', now()) + interval '3 days 20 hours', 'Réservation au nom d’Alice');

insert into public.event_invitations (event_id, invitee_id, status, responded_at) values
  ('eeeeeeee-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'accepted', now()),
  ('eeeeeeee-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'maybe', now());

-- Push local : l'Edge Function est jointe via la passerelle du réseau Docker.
-- (En production : URL du projet et secret généré, voir docs/DEPLOYMENT.md.)
insert into private.app_config (key, value) values
  ('functions_url', 'http://supabase_kong_amigo-map:8000/functions/v1'),
  ('push_webhook_secret', 'local-dev-push-secret')
on conflict (key) do update set value = excluded.value;

-- -----------------------------------------------------------------------------
-- Phase 6 : messages de démonstration dans la conversation du dîner.
-- (La conversation et ses membres sont créés par les triggers.)
-- -----------------------------------------------------------------------------
insert into public.messages (conversation_id, sender_id, body, created_at)
select c.id, m.sender, m.body, now() - m.ago
from public.conversations c
cross join (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'J’ai réservé pour 20 h, ça vous va ?', interval '2 hours'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'Parfait, j’arrive de la gare vers 19 h 45 !', interval '90 minutes'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'Je confirme demain 🙂', interval '1 hour')
) as m(sender, body, ago)
where c.event_id = 'eeeeeeee-0000-4000-8000-000000000001';

-- -----------------------------------------------------------------------------
-- Dépenses partagées de démonstration (dîner au Marais).
--   alice a payé 90,00 € de restaurant pour alice, bruno et chloé (30 € chacun)
--   bruno a payé 24,00 € de taxi pour alice et bruno (montants : 10 € / 14 €)
-- -----------------------------------------------------------------------------
insert into public.expense_books (id, event_id, currency, created_by) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000001', 'EUR', '11111111-1111-4111-8111-111111111111');

insert into public.expenses (id, book_id, title, amount_cents, paid_by, category, split_mode, created_by) values
  ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Restaurant', 9000,
   '11111111-1111-4111-8111-111111111111', 'food', 'equal', '11111111-1111-4111-8111-111111111111'),
  ('cccccccc-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 'Taxi retour', 2400,
   '22222222-2222-4222-8222-222222222222', 'transport', 'amounts', '22222222-2222-4222-8222-222222222222');

insert into public.expense_shares (expense_id, user_id, amount_cents) values
  ('cccccccc-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 3000),
  ('cccccccc-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 3000),
  ('cccccccc-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 3000),
  ('cccccccc-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 1000),
  ('cccccccc-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 1400);

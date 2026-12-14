-- =============================================================================
-- Performance.
--
--  - Index sur les clés étrangères qui n'en avaient pas : suppressions en
--    cascade (suppression de compte, de groupe, de sortie) et jointures sans
--    parcours complet de table.
--  - Politiques RLS : auth.uid() enveloppé dans (select auth.uid()), évalué une
--    seule fois par requête au lieu d'une fois par ligne (recommandation
--    Supabase). Les règles d'accès sont strictement identiques.
-- =============================================================================

create index if not exists friendships_requested_by_idx on public.friendships (requested_by);
create index if not exists groups_created_by_idx on public.groups (created_by);
create index if not exists group_invitations_inviter_idx on public.group_invitations (inviter_id);
create index if not exists location_shares_source_group_idx on public.location_shares (source_group_id);
create index if not exists events_group_idx on public.events (group_id);
create index if not exists messages_reply_to_idx on public.messages (reply_to_id);
create index if not exists messages_sender_idx on public.messages (sender_id);
create index if not exists invite_links_event_idx on public.invite_links (event_id);
create index if not exists invite_links_group_idx on public.invite_links (group_id);
create index if not exists user_reports_message_idx on public.user_reports (message_id);
create index if not exists user_reports_reported_user_idx on public.user_reports (reported_user_id);
create index if not exists expense_books_created_by_idx on public.expense_books (created_by);
create index if not exists expenses_created_by_idx on public.expenses (created_by);
create index if not exists expenses_paid_by_idx on public.expenses (paid_by);
create index if not exists expense_settlements_created_by_idx on public.expense_settlements (created_by);
create index if not exists expense_settlements_from_user_idx on public.expense_settlements (from_user);
create index if not exists expense_settlements_to_user_idx on public.expense_settlements (to_user);
create index if not exists polls_created_by_idx on public.polls (created_by);

-- -----------------------------------------------------------------------------
-- Politiques : (select auth.uid()) au lieu de auth.uid().
-- -----------------------------------------------------------------------------
drop policy "check_ins: auteur et destinataires" on public.check_ins;
create policy "check_ins: auteur et destinataires"
  on public.check_ins for select to authenticated
  using (user_id = (select auth.uid()) or public.is_check_in_recipient(id));

drop policy "check_in_recipients: auteur et destinataire" on public.check_in_recipients;
create policy "check_in_recipients: auteur et destinataire"
  on public.check_in_recipients for select to authenticated
  using (
    recipient_id = (select auth.uid())
    or exists (
      select 1 from public.check_ins c
      where c.id = check_in_recipients.check_in_id and c.user_id = (select auth.uid())
    )
  );

drop policy "emergency_contacts: propriétaire et contact" on public.emergency_contacts;
create policy "emergency_contacts: propriétaire et contact"
  on public.emergency_contacts for select to authenticated
  using (owner_id = (select auth.uid()) or contact_id = (select auth.uid()));

drop policy "sos_alerts: auteur et destinataires" on public.sos_alerts;
create policy "sos_alerts: auteur et destinataires"
  on public.sos_alerts for select to authenticated
  using (user_id = (select auth.uid()) or public.is_sos_recipient(id));

drop policy "sos_alert_recipients: auteur et destinataire" on public.sos_alert_recipients;
create policy "sos_alert_recipients: auteur et destinataire"
  on public.sos_alert_recipients for select to authenticated
  using (
    recipient_id = (select auth.uid())
    or exists (
      select 1 from public.sos_alerts a
      where a.id = sos_alert_recipients.alert_id and a.user_id = (select auth.uid())
    )
  );

drop policy "saved_places: propriétaire" on public.saved_places;
create policy "saved_places: propriétaire"
  on public.saved_places for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy "place_alert_recipients: propriétaire du lieu" on public.place_alert_recipients;
create policy "place_alert_recipients: propriétaire du lieu"
  on public.place_alert_recipients for select to authenticated
  using (exists (
    select 1 from public.saved_places p
    where p.id = place_alert_recipients.place_id and p.owner_id = (select auth.uid())
  ));

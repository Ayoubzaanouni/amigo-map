import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createInvitesRepository } from './invites-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));
jest.mock('expo-constants', () => ({ expoConfig: { scheme: 'amigomap-dev' } }));

const clientWith = (data: unknown) =>
  ({ rpc: jest.fn().mockResolvedValue({ data, error: null }) }) as unknown as AppSupabaseClient & {
    rpc: jest.Mock;
  };

describe('InvitesRepository', () => {
  it('construit le lien d’invitation ouvrant l’app', async () => {
    const client = clientWith([
      { token: 'AbCdEf0123456789_-xYz9', expires_at: '2026-12-16T10:00:00Z' },
    ]);
    const link = await createInvitesRepository(() => client).createLink('group', 'g1');
    expect(client.rpc).toHaveBeenCalledWith('create_invite_link', {
      p_kind: 'group',
      p_target_id: 'g1',
    });
    expect(link.url).toBe(
      'https://ayoubzaanouni.github.io/amigo-map/invite/?t=AbCdEf0123456789_-xYz9&s=amigomap-dev',
    );
  });

  it('convertit l’aperçu d’une invitation de groupe', async () => {
    const client = clientWith([
      {
        kind: 'group',
        status: 'valid',
        inviter_id: 'u',
        inviter_name: 'Alice',
        inviter_avatar_path: null,
        group_id: 'g1',
        group_name: 'Amis de Paris',
        group_color: '#208AEF',
        group_avatar_path: null,
        group_member_count: 3,
        event_id: null,
        event_title: null,
        event_starts_at: null,
        event_place: null,
      },
    ]);
    const preview = await createInvitesRepository(() => client).getPreview('t');
    expect(preview).toMatchObject({
      kind: 'group',
      status: 'valid',
      group: { name: 'Amis de Paris', memberCount: 3 },
      event: null,
    });
  });

  it('renvoie la cible après acceptation', async () => {
    const client = clientWith({ kind: 'event', userId: 'u', groupId: null, eventId: 'e1' });
    await expect(createInvitesRepository(() => client).accept('t')).resolves.toEqual({
      kind: 'event',
      userId: 'u',
      groupId: null,
      eventId: 'e1',
    });
  });
});

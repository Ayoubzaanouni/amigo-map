import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createChatRepository } from './chat-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'file' }));

describe('ChatRepository', () => {
  it('refuse un message vide sans appeler le serveur', async () => {
    const rpc = jest.fn();
    const repo = createChatRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await expect(repo.sendText('c1', '   ')).rejects.toMatchObject({ code: 'validation' });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('range une photo dans « conversation/auteur/ » et supprime le fichier si l’envoi échoue', async () => {
    const upload = jest.fn().mockResolvedValue({ data: {}, error: null });
    const remove = jest.fn().mockResolvedValue({ data: [], error: null });
    const rpc = jest
      .fn()
      .mockResolvedValue({ data: null, error: { code: '42501', message: 'not a member' } });
    const client = {
      rpc,
      storage: { from: () => ({ upload, remove }) },
    } as unknown as AppSupabaseClient;
    await expect(
      createChatRepository(() => client).sendImage('c1', 'u1', {
        bytes: new ArrayBuffer(1),
        contentType: 'image/jpeg',
      }),
    ).rejects.toMatchObject({ code: 'permission_denied' });
    expect(upload).toHaveBeenCalledWith('c1/u1/file.jpg', expect.any(ArrayBuffer), {
      contentType: 'image/jpeg',
    });
    expect(remove).toHaveBeenCalledWith(['c1/u1/file.jpg']);
  });

  it('pagine les messages à partir du plus ancien chargé', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: [], error: null });
    await createChatRepository(() => ({ rpc }) as unknown as AppSupabaseClient).listMessages(
      'c1',
      '2026-12-09T10:00:00Z',
    );
    expect(rpc).toHaveBeenCalledWith('list_messages', {
      p_conversation_id: 'c1',
      p_before: '2026-12-09T10:00:00Z',
      p_limit: 50,
    });
  });
});

import type { AppSupabaseClient } from '@/lib/supabase/client';

import { createChatRepository } from './chat-repository';

jest.mock('@/lib/supabase/storage', () => ({ publicStorageUrl: () => null }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'file' }));

describe('ChatRepository', () => {
  it('crée un sondage et vote', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: null, error: null });
    const repo = createChatRepository(() => ({ rpc }) as unknown as AppSupabaseClient);
    await repo.createPoll('c1', {
      question: ' Quand ? ',
      options: ['Ven', 'Sam'],
      allowMultiple: true,
    });
    expect(rpc).toHaveBeenCalledWith('create_poll', {
      p_conversation_id: 'c1',
      p_question: 'Quand ?',
      p_options: ['Ven', 'Sam'],
      p_allow_multiple: true,
    });
    await repo.votePoll('p1', []);
    expect(rpc).toHaveBeenLastCalledWith('vote_poll', { p_poll_id: 'p1', p_option_ids: [] });
  });

  it('transmet la réponse et convertit citation et réactions', async () => {
    const row = {
      id: 'm2',
      sender_id: 'u2',
      sender_name: 'Bruno',
      sender_avatar_path: null,
      kind: 'text',
      body: 'Oui',
      image_path: null,
      created_at: '2026-12-12T10:00:00Z',
      deleted_at: null,
      reply_to_id: 'm1',
      reply_sender_name: null,
      reply_kind: null,
      reply_body: null,
      reactions: [{ emoji: '👍', count: 1, mine: false }],
      poll: null,
    };
    const rpc = jest.fn().mockResolvedValue({ data: [row], error: null });
    const repo = createChatRepository(() => ({ rpc }) as unknown as AppSupabaseClient);

    await repo.sendText('c1', ' Oui ', 'm1');
    expect(rpc).toHaveBeenCalledWith('send_message', {
      p_conversation_id: 'c1',
      p_body: 'Oui',
      p_reply_to: 'm1',
    });

    const [message] = await repo.listMessages('c1');
    expect(message?.replyTo).toEqual({
      id: 'm1',
      available: false,
      senderName: null,
      kind: null,
      body: null,
    });
    expect(message?.reactions).toEqual([{ emoji: '👍', count: 1, mine: false }]);
    expect(message?.poll).toBeNull();
  });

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

import { inviteMessage, parseInviteToken } from './invite-url';

const TOKEN = 'AbCdEf0123456789_-xYz9';

describe('liens d’invitation', () => {
  it.each([
    [`amigomap://invite/${TOKEN}`, TOKEN],
    [`amigomap-dev://invite/${TOKEN}`, TOKEN],
    [`exp+amigo-map://invite/${TOKEN}?foo=bar`, TOKEN],
    [`https://amigo.example/invite/${TOKEN}/`, TOKEN],
    [`  ${TOKEN}  `, TOKEN],
    ['https://example.com/autre', null],
    ['salut', null],
    ['', null],
    [null, null],
  ])('%p → %p', (input, expected) => {
    expect(parseInviteToken(input)).toBe(expected);
  });

  it('rédige le message de partage', () => {
    expect(inviteMessage('group', 'Amis de Paris', 'amigomap://invite/x')).toBe(
      'Rejoins le groupe « Amis de Paris » sur Amigo : amigomap://invite/x',
    );
  });
});

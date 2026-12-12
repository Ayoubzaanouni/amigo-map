import { buildInviteUrl, inviteMessage, parseInviteToken } from './invite-url';

jest.mock('expo-constants', () => ({ expoConfig: { scheme: 'amigomap-dev' } }));

const TOKEN = 'AbCdEf0123456789_-xYz9';

describe('liens d’invitation', () => {
  it.each([
    [`https://ayoubzaanouni.github.io/amigo-map/invite/?t=${TOKEN}&s=amigomap`, TOKEN],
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

  it('construit un lien web cliquable qui ouvre la bonne application', () => {
    expect(buildInviteUrl(TOKEN)).toBe(
      `https://ayoubzaanouni.github.io/amigo-map/invite/?t=${TOKEN}&s=amigomap-dev`,
    );
    expect(parseInviteToken(buildInviteUrl(TOKEN))).toBe(TOKEN);
  });

  it('rédige le message de partage', () => {
    expect(inviteMessage('group', 'Amis de Paris', 'amigomap://invite/x')).toBe(
      'Rejoins le groupe « Amis de Paris » sur Amigo : amigomap://invite/x',
    );
  });
});

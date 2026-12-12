import type { Balance } from '../types';
import { centsToInput, formatMoney, parseAmount, splitEqually, suggestSettlements } from './money';

const balance = (userId: string, balanceCents: number): Balance => ({
  userId,
  displayName: userId,
  avatarUrl: null,
  paidCents: 0,
  owedCents: 0,
  balanceCents,
});

describe('argent', () => {
  it('formate en euros (format français)', () => {
    expect(formatMoney(1250, 'EUR').replace(/\s/g, ' ')).toBe('12,50 €');
  });

  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12.50', 1250],
    ['1 234,56', 123456],
    ['0,01', 1],
    ['0', null],
    ['-3', null],
    ['12,345', null],
    ['abc', null],
    ['', null],
  ])('lit « %s » → %p', (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it('reconvertit en saisie', () => {
    expect(centsToInput(1250)).toBe('12,50');
  });

  it('partage égal sans perte de centime (comme le serveur)', () => {
    const shares = splitEqually(10000, ['c', 'a', 'b']);
    expect([...shares.values()].reduce((s, v) => s + v, 0)).toBe(10000);
    expect(shares.get('a')).toBe(3334);
    expect(shares.get('b')).toBe(3333);
    expect(shares.get('c')).toBe(3333);
  });

  it('suggère le minimum de remboursements', () => {
    const transfers = suggestSettlements([
      balance('alice', 5666),
      balance('bruno', 2667),
      balance('chloe', -8333),
    ]);
    expect(transfers).toEqual([
      {
        fromUserId: 'chloe',
        fromName: 'chloe',
        toUserId: 'alice',
        toName: 'alice',
        amountCents: 5666,
      },
      {
        fromUserId: 'chloe',
        fromName: 'chloe',
        toUserId: 'bruno',
        toName: 'bruno',
        amountCents: 2667,
      },
    ]);
  });

  it('ne suggère rien quand les comptes sont soldés', () => {
    expect(suggestSettlements([balance('a', 0), balance('b', 0)])).toEqual([]);
  });

  it('solde tous les comptes avec au plus n − 1 remboursements', () => {
    const balances = [
      balance('a', 3000),
      balance('b', -1000),
      balance('c', -1500),
      balance('d', 2000),
      balance('e', -2500),
    ];
    const transfers = suggestSettlements(balances);
    expect(transfers.length).toBeLessThanOrEqual(balances.length - 1);
    const net = new Map(balances.map((b) => [b.userId, b.balanceCents]));
    for (const t of transfers) {
      net.set(t.fromUserId, net.get(t.fromUserId)! + t.amountCents);
      net.set(t.toUserId, net.get(t.toUserId)! - t.amountCents);
    }
    expect([...net.values()].every((v) => v === 0)).toBe(true);
  });
});

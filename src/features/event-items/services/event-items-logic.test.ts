import type { EventItem } from '../types';
import { itemActions, itemsSummary, sortItems } from './event-items-logic';

const item = (id: string, overrides: Partial<EventItem> = {}): EventItem => ({
  id,
  label: id,
  createdBy: 'a',
  assignedTo: null,
  assignedName: null,
  assignedAvatarUrl: null,
  done: false,
  createdAt: `2026-12-12T10:0${id.length}:00Z`,
  ...overrides,
});

describe('qui ramène quoi', () => {
  it('résume la liste', () => {
    expect(itemsSummary([])).toBe('Qui ramène quoi ?');
    expect(itemsSummary([item('a', { assignedTo: 'b' }), item('bb')])).toBe(
      'Qui ramène quoi ? · 1/2 pris en charge',
    );
  });

  it('trie : à prendre, pris, faits', () => {
    const sorted = sortItems([
      item('ccc', { done: true, assignedTo: 'b' }),
      item('bb', { assignedTo: 'b' }),
      item('a'),
    ]);
    expect(sorted.map((i) => i.id)).toEqual(['a', 'bb', 'ccc']);
  });

  it('droits sur un élément', () => {
    expect(itemActions(item('a'), 'me', false)).toEqual({
      canClaim: true,
      canRelease: false,
      canDelete: false,
    });
    expect(itemActions(item('a', { assignedTo: 'me', createdBy: 'me' }), 'me', false)).toEqual({
      canClaim: false,
      canRelease: true,
      canDelete: true,
    });
    expect(itemActions(item('a', { assignedTo: 'x' }), 'me', true).canDelete).toBe(true);
  });
});

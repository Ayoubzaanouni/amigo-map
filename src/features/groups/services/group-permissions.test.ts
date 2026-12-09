import {
  canDeleteGroup,
  canDemoteAdmin,
  canInvite,
  canPromoteToAdmin,
  canRemoveMember,
  canTransferOwnership,
} from './group-permissions';

describe('permissions des groupes (miroir des règles SQL)', () => {
  it('seuls propriétaire et administrateurs invitent', () => {
    expect(canInvite('owner')).toBe(true);
    expect(canInvite('admin')).toBe(true);
    expect(canInvite('member')).toBe(false);
  });

  it('seul le propriétaire supprime le groupe', () => {
    expect(canDeleteGroup('owner')).toBe(true);
    expect(canDeleteGroup('admin')).toBe(false);
  });

  it.each([
    ['owner', 'admin', false, true],
    ['owner', 'member', false, true],
    ['admin', 'member', false, true],
    ['admin', 'admin', false, false],
    ['admin', 'owner', false, false],
    ['member', 'member', false, false],
    ['owner', 'owner', true, false],
  ] as const)('exclusion : %s → %s (soi-même : %s) = %s', (caller, target, self, expected) => {
    expect(canRemoveMember(caller, target, self)).toBe(expected);
  });

  it('promotion et rétrogradation', () => {
    expect(canPromoteToAdmin('admin', 'member')).toBe(true);
    expect(canPromoteToAdmin('member', 'member')).toBe(false);
    expect(canDemoteAdmin('owner', 'admin')).toBe(true);
    expect(canDemoteAdmin('admin', 'admin')).toBe(false);
  });

  it('transfert de propriété', () => {
    expect(canTransferOwnership('owner', 'member', false)).toBe(true);
    expect(canTransferOwnership('admin', 'member', false)).toBe(false);
    expect(canTransferOwnership('owner', 'owner', true)).toBe(false);
  });
});

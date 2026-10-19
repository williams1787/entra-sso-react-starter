import { describe, expect, it } from 'vitest';
import { rolesFromClaims } from './roles';

const ADMIN_GROUP = '00000000-0000-0000-0000-00000000000a';
const STAFF_GROUP = '00000000-0000-0000-0000-00000000000b';
const config = { adminGroupId: ADMIN_GROUP, staffGroupId: STAFF_GROUP };

describe('rolesFromClaims', () => {
  it('reads app roles from the roles claim', () => {
    expect(rolesFromClaims({ roles: ['Staff'] }).roles).toEqual(['Staff']);
  });

  it('ignores roles this app does not know about', () => {
    expect(rolesFromClaims({ roles: ['Staff', 'Owner', 42] }).roles).toEqual(['Staff']);
  });

  it('maps security-group IDs when configured', () => {
    expect(rolesFromClaims({ groups: [ADMIN_GROUP, 'unrelated'] }, config).roles).toEqual(['Admin']);
  });

  it('combines both sources without duplicates, in a stable order', () => {
    expect(rolesFromClaims({ roles: ['Staff', 'Admin'], groups: [STAFF_GROUP] }, config).roles).toEqual([
      'Admin',
      'Staff',
    ]);
  });

  it('gives no roles when group IDs are not configured', () => {
    expect(rolesFromClaims({ groups: [ADMIN_GROUP] }).roles).toEqual([]);
  });

  it('reports groups overage instead of guessing', () => {
    const r = rolesFromClaims({ _claim_names: { groups: 'src1' } }, config);
    expect(r).toEqual({ roles: [], groupsOverage: true });
  });

  it('copes with no claims at all', () => {
    expect(rolesFromClaims(undefined)).toEqual({ roles: [], groupsOverage: false });
  });
});

import { PERMISSIONS, ROLE_CATALOG, ROLES, rolePermissions } from '../access/access.catalog';

const holders = ROLE_CATALOG.filter((role) => rolePermissions(role).includes(PERMISSIONS.HOSTEL_SOS)).map(
  (role) => role.code,
);

describe('hostel SOS permission', () => {
  it('lets wardens and admins raise an alert', () => {
    expect(holders).toEqual(
      expect.arrayContaining([ROLES.WARDEN, ROLES.ASSISTANT_WARDEN, ROLES.ADMIN, ROLES.SUPER_ADMIN]),
    );
  });

  it('keeps it away from roles that only look at the hostel', () => {
    for (const role of [ROLES.PRINCIPAL, ROLES.AO, ROLES.ACCOUNTANT, ROLES.STORE_KEEPER, ROLES.TEACHER, ROLES.PARENT]) {
      expect(holders).not.toContain(role);
    }
  });
});

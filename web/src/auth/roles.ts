// Works out what a user may do from the claims in their ID token.
//
// Preferred: Entra *app roles*. Define "Admin" and "Staff" on the app registration, assign
// security groups to them, and they arrive in the `roles` claim. They have readable names,
// they work for any number of groups, and the API sees the same roles in its access token.
//
// Fallback: raw security-group IDs in the `groups` claim, mapped with VITE_ENTRA_*_GROUP_ID.
// Watch out for "groups overage": when a user is in more than ~200 groups, Entra leaves the
// `groups` claim out and only points at Microsoft Graph. That case is reported, not guessed.

export const APP_ROLES = ['Admin', 'Staff'] as const;
export type AppRole = (typeof APP_ROLES)[number];

export interface RoleConfig {
  adminGroupId?: string;
  staffGroupId?: string;
}

export interface RoleResult {
  roles: AppRole[];
  groupsOverage: boolean;
}

type Claims = { roles?: unknown; groups?: unknown; _claim_names?: unknown } | undefined;

const isAppRole = (r: unknown): r is AppRole => APP_ROLES.includes(r as AppRole);

export function rolesFromClaims(claims: Claims, config: RoleConfig = {}): RoleResult {
  const found = new Set<AppRole>();

  if (Array.isArray(claims?.roles)) {
    claims.roles.filter(isAppRole).forEach((r) => found.add(r));
  }

  const groups = Array.isArray(claims?.groups) ? (claims.groups as string[]) : [];
  if (config.adminGroupId && groups.includes(config.adminGroupId)) found.add('Admin');
  if (config.staffGroupId && groups.includes(config.staffGroupId)) found.add('Staff');

  const claimNames = claims?._claim_names as { groups?: unknown } | undefined;
  return {
    roles: APP_ROLES.filter((r) => found.has(r)),
    groupsOverage: Boolean(claimNames?.groups),
  };
}

export const hasRole = (roles: readonly AppRole[], role: AppRole) => roles.includes(role);

import type { User } from '@/lib/api/auth';

export const STAFF_ROLES = ['super_admin', 'admin', 'release_manager'] as const;
export const RELEASE_STAFF_ROLES = STAFF_ROLES;

export type StaffRole = (typeof STAFF_ROLES)[number];

type RoleUser = Pick<User, 'role'> | null | undefined;
type PermissionUser = Pick<User, 'role' | 'permissions'> | null | undefined;

export function isReleaseStaff(user: RoleUser): boolean {
  if (!user?.role) return false;
  return (RELEASE_STAFF_ROLES as readonly string[]).includes(user.role);
}

export function hasPermission(user: PermissionUser, permission: string): boolean {
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  return user.permissions?.includes(permission) ?? false;
}

export function isStaffUser(user: PermissionUser): boolean {
  return isReleaseStaff(user) || hasPermission(user, 'APPROVE_RELEASE');
}

export function canAccessYouTubeService(user: PermissionUser): boolean {
  return hasPermission(user, 'USE_YOUTUBE_SERVICE');
}

/** Staff-only: approve / reject / distribute / cross-user release admin. */
export function canManageReleases(user: PermissionUser): boolean {
  return isReleaseStaff(user) || hasPermission(user, 'APPROVE_RELEASE');
}

/** Default for artists (EDIT_RELEASE): edit own Draft / In Process releases. */
export function canEditReleases(user: PermissionUser): boolean {
  return hasPermission(user, 'EDIT_RELEASE');
}

export function canManageUsers(user: PermissionUser): boolean {
  return hasPermission(user, 'MANAGE_USERS');
}

export function canEditUserPlan(user: PermissionUser): boolean {
  return user?.role === 'admin' || user?.role === 'super_admin';
}

export function canViewUsers(user: PermissionUser): boolean {
  return hasPermission(user, 'VIEW_USERS');
}

export function canManagePermissions(user: PermissionUser): boolean {
  return hasPermission(user, 'MANAGE_PERMISSIONS');
}

export function canViewPermissions(user: PermissionUser): boolean {
  return hasPermission(user, 'VIEW_PERMISSIONS');
}

export function canViewBilling(user: PermissionUser): boolean {
  return hasPermission(user, 'VIEW_BILLING');
}

export function canViewAnalytics(user: PermissionUser): boolean {
  return hasPermission(user, 'VIEW_ANALYTICS');
}

export function canManageStreamImports(user: PermissionUser): boolean {
  return hasPermission(user, 'MANAGE_STREAM_IMPORTS');
}

/** Finance page: own royalty earnings (free plans included; withdrawing needs a paid plan). */
export function canViewRoyalties(user: PermissionUser): boolean {
  return hasPermission(user, 'VIEW_ROYALTIES');
}

/** Handle artists' payment requests (sees bank details). */
export function canManagePayouts(user: PermissionUser): boolean {
  return hasPermission(user, 'MANAGE_PAYOUTS');
}

/** Upload, publish and revert royalty statements (sees every user's lines). */
export function canManageRoyalties(user: PermissionUser): boolean {
  return hasPermission(user, 'MANAGE_ROYALTIES');
}

/** Artist Roster admin screen (read). */
export function canViewArtists(user: PermissionUser): boolean {
  return hasPermission(user, 'VIEW_ARTISTS');
}

/**
 * The artist's own "Artist Page" screen. Accounts that can see the Artist
 * Roster are staff: they manage every page there instead.
 */
export function canUseOwnArtistPage(user: PermissionUser): boolean {
  return hasPermission(user, 'PROFILE') && !canViewArtists(user);
}

/** Add, edit, publish and remove artist pages. */
export function canManageArtists(user: PermissionUser): boolean {
  return hasPermission(user, 'MANAGE_ARTISTS');
}

/** Review profile claims and grant the verified tick. */
export function canVerifyArtists(user: PermissionUser): boolean {
  return hasPermission(user, 'VERIFY_ARTISTS');
}

export function canAccessNavItem(
  user: PermissionUser,
  permission?: string,
): boolean {
  if (!permission) return true;
  return hasPermission(user, permission);
}

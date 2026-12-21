import type { PermissionSlug } from '@/lib/rbac-labels';

export interface DashboardNavItem {
  name: string;
  href: string;
  permission?: PermissionSlug;
}

/** Sidebar nav items that require a permission (Overview has none). */
export const DASHBOARD_PERMISSION_NAV: DashboardNavItem[] = [
  { name: 'My Releases', href: '/dashboard/releases', permission: 'VIEW_RELEASES' },
  { name: 'Upload Music', href: '/dashboard/upload', permission: 'UPLOAD_RELEASE' },
  { name: 'Billing', href: '/dashboard/billing', permission: 'VIEW_BILLING' },
  { name: 'Analytics', href: '/dashboard/analytics', permission: 'VIEW_ANALYTICS' },
  { name: 'Finance', href: '/dashboard/finance', permission: 'VIEW_ROYALTIES' },
  { name: 'Promotion', href: '/dashboard/promotion', permission: 'MANAGE_PROMOTION' },
  { name: 'Testimonials', href: '/dashboard/admin/testimonials', permission: 'MANAGE_TESTIMONIALS' },
  { name: 'Artist Roster', href: '/dashboard/admin/artists', permission: 'VIEW_ARTISTS' },
  { name: 'Blogs', href: '/dashboard/admin/blogs', permission: 'MANAGE_BLOGS' },
  { name: 'Inquiries', href: '/dashboard/admin/inquiries', permission: 'VIEW_CONTACT_INQUIRIES' },
  { name: 'Stream Imports', href: '/dashboard/admin/stream-imports', permission: 'MANAGE_STREAM_IMPORTS' },
  { name: 'Royalty Imports', href: '/dashboard/admin/royalties', permission: 'MANAGE_ROYALTIES' },
  { name: 'Payout Requests', href: '/dashboard/admin/payouts', permission: 'MANAGE_PAYOUTS' },
  { name: 'Profile', href: '/dashboard/profile', permission: 'PROFILE' },
  { name: 'Artist Page', href: '/dashboard/artist-page', permission: 'PROFILE' },
  { name: 'YouTube Service', href: '/dashboard/youtube-service', permission: 'USE_YOUTUBE_SERVICE' },
  { name: 'Verifications', href: '/dashboard/verifications', permission: 'APPROVE_RELEASE' },
  { name: 'Users', href: '/dashboard/users', permission: 'VIEW_USERS' },
  { name: 'Plan Management', href: '/dashboard/admin/plans', permission: 'MANAGE_PLANS' },
  { name: 'Permissions', href: '/dashboard/admin/permissions', permission: 'VIEW_PERMISSIONS' },
];

/** Unique permission slugs used by dashboard navigation (sidebar order). */
const navPermissionSlugs: PermissionSlug[] = [];
for (const item of DASHBOARD_PERMISSION_NAV) {
  if (!item.permission || navPermissionSlugs.includes(item.permission)) continue;
  navPermissionSlugs.push(item.permission);
}
export const NAV_PERMISSION_SLUGS = navPermissionSlugs;

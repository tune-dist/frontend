import { PLATFORM_BADGES } from '@/config/platform-badges';

/** Resolve badge asset for a platform key (exact id match only). */
export function getPlatformBadge(platformKey: string) {
  const key = platformKey.trim().toLowerCase();
  return PLATFORM_BADGES.find((badge) => badge.id === key);
}

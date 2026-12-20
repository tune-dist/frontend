/** Copy and helpers for the "Listen on" UI (release list and detail page). */
import { getPlatformBadge } from '@/lib/releases/platform-release-links';
import type {
  DeliveryScope,
  ListenOnLink,
  ReleasedOnPlatform,
} from '@/lib/releases/release.types';

export const STORE_SPEED_NOTE =
  'Stores add new releases at different speeds, so some can take a few days to show it.';

/**
 * Display names: the distributor's raw platform names ("Spotify-DDex",
 * "YouTubeCMS", "iTunes") mapped to what artists know. The YouTube delivery
 * covers YouTube in general, so it is not called "YouTube Music" here.
 */
const DELIVERED_NAME_BY_KEY: Record<string, string> = {
  'youtube-music': 'YouTube',
};

/** Store names a Released release was delivered to, de-duplicated, in order. */
export function deliveredStoreNames(
  platforms: ReleasedOnPlatform[] | null | undefined,
): string[] {
  const names: string[] = [];
  for (const platform of platforms ?? []) {
    const key = (platform?.key ?? '').trim().toLowerCase();
    const name =
      DELIVERED_NAME_BY_KEY[key] ??
      getPlatformBadge(key)?.name ??
      platform?.name?.trim();
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Sent to every store (with or without YouTube), not a single one. */
export function isWideDelivery(scope: DeliveryScope | null | undefined): boolean {
  return scope === 'all' || scope === 'all_except_youtube';
}

/** Headline for where a release was sent; null when we don't know. */
export function deliveryHeadline(scope: DeliveryScope | null | undefined): string | null {
  switch (scope) {
    case 'all':
      return 'Sent to all stores';
    case 'all_except_youtube':
      return 'Sent to all stores except YouTube';
    case 'youtube_only':
      return 'Sent to YouTube only';
    default:
      return null;
  }
}

/** Short button label: "All stores" (with "+" when icons sit before it). */
export function deliveryButtonLabel(
  scope: DeliveryScope | null | undefined,
  hasLinks: boolean,
  otherCount: number,
): string | null {
  if (isWideDelivery(scope)) return hasLinks ? '+ All stores' : 'All stores';
  if (scope === 'youtube_only') return 'YouTube';
  if (otherCount > 0) return `+${otherCount} more`;
  return null;
}

/** Stores the distributor confirmed, minus the ones already shown as links. */
export function otherConfirmedStores(
  platforms: ReleasedOnPlatform[] | null | undefined,
  links: ListenOnLink[] | null | undefined,
): string[] {
  const linkedKeys = new Set((links ?? []).map((link) => link.key));
  return deliveredStoreNames(
    (platforms ?? []).filter(
      (platform) => !linkedKeys.has((platform?.key ?? '').trim().toLowerCase()),
    ),
  );
}

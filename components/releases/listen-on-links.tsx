"use client";

import { ChevronDown, ExternalLink } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  STORE_SPEED_NOTE,
  deliveryButtonLabel,
  deliveryHeadline,
  isWideDelivery,
  otherConfirmedStores,
} from "@/lib/releases/listen-on";
import { getPlatformBadge } from "@/lib/releases/platform-release-links";
import type {
  DeliveryScope,
  ListenOnLink,
  ReleasedOnPlatform,
} from "@/lib/releases/release.types";

/** What a release knows about where it can be heard. */
export interface ListenOnProps {
  status?: string;
  links?: ListenOnLink[] | null;
  deliveryScope?: DeliveryScope | null;
  /** Stores the distributor confirmed (releasedOn.platforms). */
  deliveredPlatforms?: ReleasedOnPlatform[] | null;
}

const ICONS_IN_ROW = 3;

/** Table cell: up to three store icons, then an "All stores" menu. */
export function ListenOnIcons({ status, links, deliveryScope, deliveredPlatforms }: ListenOnProps) {
  if (status !== "Released") return <span className="text-muted-foreground">–</span>;

  const list = links ?? [];
  const others = otherConfirmedStores(deliveredPlatforms, list);
  const label = deliveryButtonLabel(deliveryScope, list.length > 0, others.length);

  if (list.length === 0 && !label) return <span className="text-muted-foreground">–</span>;

  return (
    <div className="flex items-center gap-1.5">
      {list.slice(0, ICONS_IN_ROW).map((link) => (
        <a
          key={link.key}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          title={`Listen on ${link.name}`}
          aria-label={`Listen on ${link.name}`}
          className="inline-flex shrink-0 transition-transform hover:scale-110"
        >
          <StoreLogo link={link} className="h-7 w-7 border border-border/60 bg-background" />
        </a>
      ))}
      {label && (
        <AllStoresMenu label={label} links={list} others={others} deliveryScope={deliveryScope} />
      )}
    </div>
  );
}

/** Detail page: a button per store link, then where else the release was sent. */
export function ListenOnButtons({ status, links, deliveryScope, deliveredPlatforms }: ListenOnProps) {
  if (status !== "Released") return null;

  const list = links ?? [];
  const others = otherConfirmedStores(deliveredPlatforms, list);
  const headline = deliveryHeadline(deliveryScope);

  return (
    <div className="space-y-2.5">
      {list.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {list.map((link) => (
            <a
              key={link.key}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-white/90 transition-colors hover:bg-white/[0.08]"
            >
              <StoreLogo link={link} className="h-6 w-6" />
              {link.name}
            </a>
          ))}
        </div>
      )}
      {(headline || others.length > 0) && (
        <p className="text-xs leading-relaxed text-white/45">
          {headline && <span className="font-semibold text-white/70">{headline}.</span>}{" "}
          {others.length > 0 && <>Also confirmed on {others.join(", ")}. </>}
          {isWideDelivery(deliveryScope) && STORE_SPEED_NOTE}
        </p>
      )}
    </div>
  );
}

function AllStoresMenu({
  label,
  links,
  others,
  deliveryScope,
}: {
  label: string;
  links: ListenOnLink[];
  others: string[];
  deliveryScope?: DeliveryScope | null;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        aria-label="See all stores for this release"
      >
        {label}
        <ChevronDown className="h-3 w-3" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-0">
        <div className="px-3.5 pb-2.5 pt-3">
          <p className="text-sm font-semibold">{deliveryHeadline(deliveryScope) ?? "Where it’s live"}</p>
          {isWideDelivery(deliveryScope) && (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Delivered to every store we distribute to. {STORE_SPEED_NOTE}
            </p>
          )}
        </div>

        {links.length > 0 && (
          <>
            <DropdownMenuSeparator className="my-0" />
            <DropdownMenuLabel className="px-3.5 pb-1 pt-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Listen on
            </DropdownMenuLabel>
            <div className="px-1.5 pb-1.5">
              {links.map((link) => (
                <DropdownMenuItem key={link.key} asChild className="cursor-pointer gap-2.5 rounded-md px-2 py-1.5">
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    <StoreLogo link={link} className="h-6 w-6" />
                    <span className="flex-1 text-sm">{link.name}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                  </a>
                </DropdownMenuItem>
              ))}
            </div>
          </>
        )}

        {others.length > 0 && (
          <>
            <DropdownMenuSeparator className="my-0" />
            <div className="px-3.5 pb-3 pt-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Also confirmed on
              </p>
              <p className="mt-1 text-xs leading-relaxed">{others.join(", ")}</p>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function StoreLogo({ link, className }: { link: ListenOnLink; className: string }) {
  const badge = getPlatformBadge(link.key);
  if (badge) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={badge.logoUrl} alt="" className={`${className} rounded-full object-cover`} />;
  }
  return (
    <span className={`${className} flex items-center justify-center rounded-full bg-muted text-[10px] font-bold`}>
      {link.name.slice(0, 2).toUpperCase()}
    </span>
  );
}

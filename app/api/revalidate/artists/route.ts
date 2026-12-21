import { timingSafeEqual } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { ARTISTS_CACHE_TAG } from '@/lib/api/fetch-artists.server';

/**
 * Called by the backend (server to server) after any artist change. Needs
 * the shared REVALIDATE_SECRET in the x-revalidate-secret header; without
 * it, anyone could make us re-render every artist page.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET?.trim();
  const sent = request.headers.get('x-revalidate-secret')?.trim() ?? '';
  if (!secret || !safeEqual(sent, secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  revalidateTag(ARTISTS_CACHE_TAG);
  revalidatePath('/artists');
  revalidatePath('/sitemap.xml');
  return NextResponse.json({ ok: true });
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

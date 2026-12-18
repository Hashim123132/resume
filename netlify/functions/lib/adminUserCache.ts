import { AuthUser, pageUsers } from "./adminAuth";

const CACHE_TTL_MS = 30_000;
const MAX_PAGES = 40;
const PAGE_SIZE = 500;

// This GoTrue build exposes no total, so the registered-user list can only be
// produced by paging. Warm containers cache it briefly; admin pages are
// low-traffic and a short staleness window is acceptable, while a full scan
// per keystroke is not.
let cache: { at: number; users: AuthUser[]; complete: boolean } | null = null;

export async function allUsers(): Promise<{ users: AuthUser[]; complete: boolean }> {
  // An incomplete scan is never reused: it is a floor, and searching a partial
  // list would silently hide accounts.
  if (cache && Date.now() - cache.at < CACHE_TTL_MS && cache.complete) {
    return cache;
  }

  const collected: AuthUser[] = [];
  const { complete } = await pageUsers(
    (batch) => {
      collected.push(...batch);
      return false;
    },
    MAX_PAGES,
    PAGE_SIZE
  );

  cache = { at: Date.now(), users: collected, complete };
  return cache;
}

export function invalidateUserCache(): void {
  cache = null;
}

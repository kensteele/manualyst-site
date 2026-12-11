// session.js: the signed-in session on manualyst.com (the contract on #190, section 4): what the service
// gave, {accessToken, refreshToken, expiresAt}, kept in this tab's sessionStorage and nowhere else, so it ends
// with the tab. Only /signin reads it (and later the download page of #192, which reuses this file); the viewer
// at /s never imports it. A token is refreshed when less than five minutes are left, and once more after a 401.
import { ApiError, call } from "./api.js";

export const SESSION_KEY = "manualyst-session";
export const REFRESH_BEFORE = 5 * 60;

const valid = (s) => s && typeof s.accessToken === "string" && typeof s.refreshToken === "string" && Number.isFinite(s.expiresAt);

/** A store over a Storage (sessionStorage by default). A broken or foreign value reads as no session. */
export function sessionStore(storage = globalThis.sessionStorage) {
  return {
    load() {
      try {
        const s = JSON.parse(storage.getItem(SESSION_KEY) ?? "null");
        return valid(s) ? { accessToken: s.accessToken, refreshToken: s.refreshToken, expiresAt: s.expiresAt } : null;
      } catch {
        return null;
      }
    },
    save(s) {
      if (!valid(s)) throw new Error("not a session");
      storage.setItem(SESSION_KEY, JSON.stringify({ accessToken: s.accessToken, refreshToken: s.refreshToken, expiresAt: s.expiresAt }));
    },
    clear() {
      try {
        storage.removeItem(SESSION_KEY);
      } catch {}
    },
  };
}

export const needsRefresh = (session, now = Date.now() / 1000) => session.expiresAt - now < REFRESH_BEFORE;

async function refresh(store, session, fetchImpl) {
  const r = await call("POST", "/auth/refresh", { body: { refreshToken: session.refreshToken }, fetchImpl });
  store.save(r.session);
  return store.load();
}

// `unauthorized` is the one answer that means the session is over; anything else may pass, so it is kept.
const over = (e) => e instanceof ApiError && e.code === "unauthorized";

/**
 * Runs one request that needs the access token: refreshed first when it is nearly over, and once more after
 * a 401. Returns { value } or { signedOut: true } (no session, or one the service no longer takes: then the
 * local copy is deleted). Throws ApiError for anything else, and the session is kept.
 */
async function withToken({ store, fetchImpl, now }, request) {
  let session = store.load();
  if (!session) return { signedOut: true };
  const out = () => {
    store.clear();
    return { signedOut: true };
  };
  let refreshed = false;
  if (needsRefresh(session, now)) {
    try {
      session = await refresh(store, session, fetchImpl);
      refreshed = true;
    } catch (e) {
      if (over(e)) return out();
      throw e;
    }
  }
  try {
    return { value: await request(session.accessToken) };
  } catch (e) {
    if (!over(e)) throw e;
    if (refreshed) return out();
  }
  try {
    session = await refresh(store, session, fetchImpl);
    return { value: await request(session.accessToken) };
  } catch (e) {
    if (over(e)) return out();
    throw e;
  }
}

/** The signed-in account, or null when nobody is signed in. Throws ApiError when the service cannot say. */
export async function currentAccount({ store = sessionStore(), fetchImpl, now } = {}) {
  const r = await withToken({ store, fetchImpl, now }, (token) => call("GET", "/account", { token, fetchImpl }));
  return r.signedOut ? null : r.value;
}

/**
 * Deletes the signed-in account at the service: its row, every page it shared and its sign-in. True when it
 * is deleted (the local session goes with it), false when nobody was signed in any more. Throws ApiError when
 * the service did not delete it; the session is kept then, so the person can try again.
 */
export async function deleteAccount({ store = sessionStore(), fetchImpl, now } = {}) {
  const r = await withToken({ store, fetchImpl, now }, (token) => call("DELETE", "/account", { token, confirm: "delete", fetchImpl }));
  if (r.signedOut) return false;
  store.clear();
  return true;
}

/**
 * Signs out: the service revokes the refresh token, and the local copy goes whatever it answered. The logout
 * needs a token the service still takes, so one that is over or nearly over is refreshed first; without that
 * the service would refuse the logout and the refresh token would stay good until it ran out by itself.
 */
export async function signOut({ store = sessionStore(), fetchImpl, now } = {}) {
  let session = store.load();
  if (!session) return;
  try {
    if (needsRefresh(session, now)) session = await refresh(store, session, fetchImpl);
    try {
      await call("POST", "/auth/logout", { token: session.accessToken, fetchImpl });
    } catch (e) {
      // A token the service stopped taking early (its clock, a revoke elsewhere): one refresh, one more try.
      if (!over(e)) throw e;
      session = await refresh(store, session, fetchImpl);
      await call("POST", "/auth/logout", { token: session.accessToken, fetchImpl });
    }
  } catch {
  } finally {
    store.clear();
  }
}

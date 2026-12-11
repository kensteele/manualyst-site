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

/**
 * The signed-in account, or null when nobody is signed in (no session, or one the service no longer takes:
 * then the local copy is deleted). Refreshes first when the token is nearly over, and once after a 401.
 * Throws ApiError for anything else (the service down, the limit reached): the session is kept then.
 */
export async function currentAccount({ store = sessionStore(), fetchImpl, now } = {}) {
  let session = store.load();
  if (!session) return null;
  // `unauthorized` is the one answer that means the session is over; anything else may pass, so it is kept.
  const signedOut = (e) => {
    if (!(e instanceof ApiError) || e.code !== "unauthorized") return false;
    store.clear();
    return true;
  };
  let refreshed = false;
  if (needsRefresh(session, now)) {
    try {
      session = await refresh(store, session, fetchImpl);
      refreshed = true;
    } catch (e) {
      if (signedOut(e)) return null;
      throw e;
    }
  }
  try {
    return await call("GET", "/account", { token: session.accessToken, fetchImpl });
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== "unauthorized") throw e;
    if (refreshed) {
      store.clear();
      return null;
    }
  }
  try {
    session = await refresh(store, session, fetchImpl);
    return await call("GET", "/account", { token: session.accessToken, fetchImpl });
  } catch (e) {
    if (signedOut(e)) return null;
    throw e;
  }
}

/** Signs out: the service revokes the refresh token, and the local copy goes whatever it answered. */
export async function signOut({ store = sessionStore(), fetchImpl } = {}) {
  const session = store.load();
  store.clear();
  if (!session) return;
  try {
    await call("POST", "/auth/logout", { token: session.accessToken, fetchImpl });
  } catch {}
}

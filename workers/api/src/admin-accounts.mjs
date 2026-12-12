// admin-accounts.mjs: the accounts list on the owner's page and its three buttons (#208):
// GET /v1/admin/accounts, and POST /v1/admin/accounts/<id>/approve, /suspend and /unsuspend, the only admin
// routes that change anything. The rules and the SQL are the admin script's (status.mjs has them for both),
// and so are the notice and how it is sent. A change takes what the reads do not: a token whose emailed code
// is at most ten minutes old (jwt.mjs `freshCode`), so a session taken from a browser can read here and
// change nothing. Nothing new is stored or logged about a change.
import codeHtml from "../emails/code.html";
import { renderNotice } from "../emails/notices.mjs";
import { live } from "./accounts.mjs";
import { adminEmails, answer, requireAdmin } from "./admin.mjs";
import { ApiError } from "./errors.mjs";
import { freshCode } from "./jwt.mjs";
import { log } from "./log.mjs";
import { DEFAULT_REPLY_TO, RESEND_EMAILS, noticeRequest, outcomeOf } from "./notice-mail.mjs";
import { CHANGES, changeFor, changeStatements, mayChange } from "./status.mjs";
import { ACCOUNT_ID, iso, normalEmail, nowSeconds } from "./util.mjs";

/** The most accounts one answer lists; `more` says that there are others, which the admin script shows. */
export const ACCOUNTS_LISTED = 200;

// One statement for the whole list. The three counts are looked up by the account's id, each in an index
// (signins_account, downloads_account, shares_account), and only for the accounts the LIMIT left.
const rowsSql = (which) =>
  `SELECT a.id, a.email, a.status, a.created_at,
     (SELECT MAX(at) FROM signins WHERE account_id = a.id) AS last_signin,
     (SELECT COUNT(*) FROM downloads WHERE account_id = a.id) AS downloads,
     (SELECT COUNT(*) FROM shares WHERE account_id = a.id AND ${live("?1")}) AS live_links
   FROM (SELECT id, email, status, created_at FROM accounts ${which}) a`;
const ORDER = "ORDER BY status = 'pending' DESC, created_at DESC, id";
// The order is written again outside: a subquery's order is not a promise about the outer rows.
const LIST_SQL = `${rowsSql(`${ORDER} LIMIT ?2`)} ${ORDER}`;
const ONE_SQL = rowsSql("WHERE id = ?2");

/** The admin's own account, and every address in ADMIN_EMAILS: pausing one from the page could lock the owner out of it. */
const isProtected = (row, admin, env) => row.id === admin.id || adminEmails(env).includes(normalEmail(row.email));

/** One account as the page gets it. `change` is the one change it can have from here, or null. */
function accountRow(row, admin, env) {
  const change = changeFor(row.status);
  return {
    id: row.id,
    email: row.email,
    status: row.status,
    createdAt: iso(row.created_at),
    lastSignin: row.last_signin === null ? null : iso(row.last_signin),
    downloads: row.downloads,
    liveLinks: row.live_links,
    change: change === "suspend" && isProtected(row, admin, env) ? null : change,
  };
}

/** GET /v1/admin/accounts: the accounts waiting for approval first, then the newest. */
export async function adminAccounts(request, env) {
  const { account: admin } = await requireAdmin(request, env);
  const { results } = await env.DB.prepare(LIST_SQL).bind(nowSeconds(), ACCOUNTS_LISTED + 1).all();
  return answer({ accounts: results.slice(0, ACCOUNTS_LISTED).map((row) => accountRow(row, admin, env)), more: results.length > ACCOUNTS_LISTED });
}

/** Everything the notice needs, before anything is changed: no mail key or a broken template stops the change. */
function prepareNotice(env, kind) {
  const key = typeof env.RESEND_API_KEY === "string" ? env.RESEND_API_KEY.trim() : "";
  // A key that cannot go in a header would fail only after the change, and look like an outage.
  if (!/^[\x21-\x7e]+$/.test(key)) throw new ApiError("mail_not_set");
  return { key, replyTo: DEFAULT_REPLY_TO, notice: renderNotice(kind, { replies: true, html: codeHtml }) };
}

/** POST /v1/admin/accounts/<id>/<change>. Answers { changed, notice, account }: the account as it is now. */
export async function adminChange(request, env, ctx, url, id, change) {
  const { account: admin, claims } = await requireAdmin(request, env);
  if (!freshCode(claims, nowSeconds())) throw new ApiError("code_too_old");
  if (!ACCOUNT_ID.test(id) || !Object.hasOwn(CHANGES, change) || url.search !== "") throw new ApiError("bad_request");
  const read = async () => {
    const row = await env.DB.prepare(ONE_SQL).bind(nowSeconds(), id).first();
    if (!row) throw new ApiError("gone", { message: "That account no longer exists." });
    return row;
  };
  const row = await read();
  // A repeat, or a button that another tab or the script has overtaken: nothing is changed or sent, and
  // the answer says what the account is now.
  const unchanged = (now) => answer({ changed: false, notice: "none", account: accountRow(now, admin, env) });
  if (!mayChange(change, row.status)) return unchanged(row);
  if (change === "suspend" && isProtected(row, admin, env)) throw new ApiError("protected_account");
  const { to, notice: kind } = CHANGES[change];
  const prepared = prepareNotice(env, kind);

  const work = (async () => {
    // One batch is one transaction, and each statement asks for the status again: all of it happens or none.
    const statements = await changeStatements(change, row, nowSeconds());
    const done = await env.DB.batch(statements.map(({ sql, values }) => env.DB.prepare(sql).bind(...values)));
    if (done.at(-1).meta.changes !== 1) return unchanged(await read());
    const sent = await outcomeOf(() => fetch(RESEND_EMAILS, { method: "POST", ...noticeRequest({ ...prepared, to: row.email }) }));
    // The change stands whatever the mail did. The log says that a notice failed, never whose.
    if (sent.outcome !== "sent") log("admin.notice", { kind: sent.outcome, status: sent.status ?? 0 });
    return answer({ changed: true, notice: { sent: "sent", timeout: "unknown" }[sent.outcome] ?? "failed", account: accountRow({ ...row, status: to }, admin, env) });
  })();
  // A tab closed between the change and the notice must not leave the person untold.
  ctx.waitUntil(work.catch(() => {}));
  return work;
}

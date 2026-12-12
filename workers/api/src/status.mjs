// status.mjs: the three changes of an account's status that the owner can make from the admin page and from
// the admin script (approve, suspend, unsuspend): which status each starts from, what it leads to, which
// notice it owes the person, and the SQL that makes it. Both sides take the rules and the statements from
// here. The statements use ?n parameters: the Worker binds them, and the script, whose `wrangler d1 execute`
// takes none, fills them with quoted values (admin-core.mjs `inline`). A ban is not here: it deletes pages,
// and only the script can do it.
import { sha256Hex } from "./util.mjs";

/**
 * Each change starts from exactly one status, which is the whole rule: a suspended account has one way
 * out, unsuspend, which also lifts the hold on its address (approving it would leave that hold behind, to
 * come back after a delete); a pending one is never suspended, since lifting that would approve it by the
 * back door; a banned one is in no row here.
 */
export const CHANGES = Object.freeze({
  approve: Object.freeze({ from: "pending", to: "approved", notice: "approved" }),
  suspend: Object.freeze({ from: "approved", to: "suspended", notice: "suspended" }),
  unsuspend: Object.freeze({ from: "suspended", to: "approved", notice: "unsuspended" }),
});

/** May this change be made to an account with this status? */
export const mayChange = (change, status) => Object.hasOwn(CHANGES, change) && CHANGES[change].from === status;

/** The one change an account with this status can have, or null (a banned account). */
export const changeFor = (status) => Object.keys(CHANGES).find((change) => CHANGES[change].from === status) ?? null;

// A ban is never weakened to a suspension.
const KEEP_A_BAN = "ON CONFLICT(hash) DO UPDATE SET status = CASE WHEN held_addresses.status = 'banned' THEN 'banned' ELSE excluded.status END";
// The account as it was when the change was decided. Every statement of a change asks for it again, the
// hold's too: one that lost a race (another tab, the script, the person deleting the account) then does nothing at all.
const STILL = "id = ?1 AND email = ?2 AND status = ?3";

/** Keeps a status ("banned" or "suspended") for an address, by its hash: a ban's hold, and a delete's. */
export const HOLD_SQL = `INSERT INTO held_addresses (hash, status, held_at) VALUES (?1, ?2, ?3) ${KEEP_A_BAN}`;
/** Forgets the suspension held for an address, whether or not an account is left. Never a ban. */
export const LIFT_SQL = "DELETE FROM held_addresses WHERE hash = ?1 AND status = 'suspended'";
const HOLD_FOR_SQL = `INSERT INTO held_addresses (hash, status, held_at) SELECT ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM accounts WHERE ${STILL}) ${KEEP_A_BAN}`;
const LIFT_FOR_SQL = `DELETE FROM held_addresses WHERE hash = ?4 AND status = 'suspended' AND EXISTS (SELECT 1 FROM accounts WHERE ${STILL})`;
const STATUS_SQL = `UPDATE accounts SET status = ?4 WHERE ${STILL}`;

/**
 * The statements of one change to one account ({id, email}), in order, as [{ sql, values }]. The last one
 * sets the status: the change was made when, and only when, that one changed a row.
 */
export async function changeStatements(change, { id, email }, now) {
  const { from, to } = CHANGES[change];
  const still = [id, email, from];
  const status = { sql: STATUS_SQL, values: [...still, to] };
  // The address is held as suspended too, so deleting the account and signing up again does not lift it.
  if (change === "suspend") return [{ sql: HOLD_FOR_SQL, values: [...still, await sha256Hex(email), "suspended", now] }, status];
  if (change === "unsuspend") return [{ sql: LIFT_FOR_SQL, values: [...still, await sha256Hex(email)] }, status];
  return [status];
}

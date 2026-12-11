// log.mjs: the Worker's only way to log. One JSON line per event, built from a fixed list of fields, so a
// token, an email, a body, an IP or a whole share id can never reach a log by accident: a share id is cut
// to its first 6 characters, and an error is logged by its class name, never its message (a message from
// D1 or from Supabase can repeat what was sent).

// version and file are a served release file's (a name of at most 40 characters): never its link, the
// account's key or the signature.
const FIELDS = new Set(["id", "size", "once", "count", "where", "kind", "status", "version", "file"]);

/** The first 6 characters of an id: enough to find a share with the admin script, not enough to open it. */
export const short = (id) => String(id).slice(0, 6);

export function log(event, fields = {}) {
  const line = { event: String(event) };
  for (const [k, v] of Object.entries(fields)) {
    if (!FIELDS.has(k)) continue;
    if (k === "id") line.id = short(v);
    else if (typeof v === "number" || typeof v === "boolean") line[k] = v;
    else line[k] = String(v).slice(0, 40);
  }
  console.log(JSON.stringify(line));
}

/** Logs a failure by where it happened and the error's class, nothing from its message or stack. */
export function logError(where, err) {
  log("error", { where, kind: err && err.constructor ? err.constructor.name : "unknown" });
}

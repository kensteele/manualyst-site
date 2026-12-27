// vercel-serve.mjs: a stand-in for Vercel's static hosting, for the tests of the pages whose behaviour depends
// on vercel.json (the viewer at /s/<id>, /report, /signin, a folded post's redirect). `astro preview` applies
// neither the headers, the redirects nor the rewrites, so a test against it could never show that the viewer's
// policy reaches the shared page's frame, or that /s/<id> is served at all. This serves a dist/ folder the way
// the project is configured: a trailing slash redirects first (trailingSlash: false), then the redirects (a
// fixed destination; 308 when permanent, else 307, or the entry's statusCode), then a path's file, then the
// rewrites, then 404.html; and every header entry whose source matches the request's own path (before any
// rewrite) is applied, a later entry replacing an earlier one's key. What the deployed site does with the same
// file is a live check (the README lists it).
// A source in a syntax this does not model throws, so a new pattern can never pass by being ignored.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { ROOT } from "./build.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

/**
 * A vercel.json `source` as a RegExp over the whole path. Modelled: literal text, a parenthesised regular
 * expression (lookaheads included), `:name` (one segment) and `:name*` (the rest, possibly empty). Anything else
 * (`?`, `+`, braces, a named group with its own pattern) throws.
 */
export function sourceToRegExp(source) {
  if (typeof source !== "string" || !source.startsWith("/")) throw new Error(`vercel-serve: a source must start with "/": ${source}`);
  let out = "";
  for (let i = 0; i < source.length; ) {
    const c = source[i];
    if (c === "(") {
      let depth = 0;
      let j = i;
      for (; j < source.length; j++) {
        if (source[j] === "\\") j++;
        else if (source[j] === "(") depth++;
        else if (source[j] === ")" && --depth === 0) break;
      }
      if (j >= source.length) throw new Error(`vercel-serve: an unclosed group in ${source}`);
      out += source.slice(i, j + 1);
      i = j + 1;
      if (i < source.length && "?+*{".includes(source[i])) throw new Error(`vercel-serve: a modifier after a group is not modelled: ${source}`);
    } else if (c === ":") {
      const m = /^:([A-Za-z_][A-Za-z0-9_]*)(\*?)/.exec(source.slice(i));
      if (!m) throw new Error(`vercel-serve: a bad parameter in ${source}`);
      i += m[0].length;
      if (i < source.length && "?+({".includes(source[i])) throw new Error(`vercel-serve: a parameter with a modifier or pattern is not modelled: ${source}`);
      out += m[2] ? "(.*)" : "([^/]+)";
    } else if ("?+*{}[]|^$".includes(c)) {
      throw new Error(`vercel-serve: "${c}" outside a group is not modelled: ${source}`);
    } else {
      out += /[.\\]/.test(c) ? `\\${c}` : c;
      i++;
    }
  }
  return new RegExp(`^${out}$`);
}

/** The headers vercel.json gives a path: every matching entry in order, a later one replacing an earlier key. */
export function headersFor(config, path) {
  const out = new Map();
  for (const entry of config.headers ?? []) {
    if (entry.has || entry.missing) throw new Error(`vercel-serve: has/missing is not modelled: ${entry.source}`);
    if (!sourceToRegExp(entry.source).test(path)) continue;
    for (const { key, value } of entry.headers) out.set(key.toLowerCase(), { key, value });
  }
  return [...out.values()];
}

/** The destination of the first rewrite that matches a path, or null. Only a fixed destination is modelled. */
export function rewriteFor(config, path) {
  for (const r of config.rewrites ?? []) {
    if (r.has || r.missing) throw new Error(`vercel-serve: has/missing is not modelled: ${r.source}`);
    if (/[:$(]/.test(r.destination)) throw new Error(`vercel-serve: a destination with parameters is not modelled: ${r.destination}`);
    if (sourceToRegExp(r.source).test(path)) return r.destination;
  }
  return null;
}

/** The first redirect that matches a path, as { status, location }, or null. Only a fixed destination is modelled. */
export function redirectFor(config, path) {
  for (const r of config.redirects ?? []) {
    if (r.has || r.missing) throw new Error(`vercel-serve: has/missing is not modelled: ${r.source}`);
    if (/[:$(]/.test(r.destination)) throw new Error(`vercel-serve: a destination with parameters is not modelled: ${r.destination}`);
    if (!sourceToRegExp(r.source).test(path)) continue;
    return { status: r.statusCode ?? (r.permanent === false ? 307 : 308), location: r.destination };
  }
  return null;
}

function fileFor(dist, path) {
  if (path.includes("..") || path.includes("\0")) return null;
  const rel = path.replace(/^\/+/, "");
  const candidates = rel === "" ? ["index.html"] : [rel, `${rel}/index.html`, `${rel}.html`];
  for (const c of candidates) {
    const full = join(dist, c);
    if (existsSync(full) && statSync(full).isFile()) return full;
  }
  return null;
}

/**
 * Serves `dist` on a free port of 127.0.0.1 with `config` (default: this project's vercel.json).
 * Returns { url, requests, stop }; `requests` lists the paths asked for, in order.
 */
export async function startSite({ dist = join(ROOT, "dist"), config = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8")) } = {}) {
  if (config.trailingSlash !== false) throw new Error("vercel-serve: only trailingSlash: false is modelled");
  if (config.cleanUrls || config.routes) throw new Error("vercel-serve: cleanUrls and routes are not modelled");
  // Every pattern is compiled once here, so a source this cannot read fails the start, not one request.
  for (const e of [...(config.headers ?? []), ...(config.redirects ?? []), ...(config.rewrites ?? [])]) sourceToRegExp(e.source);
  const requests = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    let path;
    try {
      path = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    requests.push(path);
    if (path.length > 1 && path.endsWith("/")) {
      res.writeHead(308, { Location: path.replace(/\/+$/, "") + url.search }).end();
      return;
    }
    const headers = Object.fromEntries(headersFor(config, path).map((h) => [h.key, h.value]));
    const moved = redirectFor(config, path);
    if (moved) {
      res.writeHead(moved.status, { ...headers, Location: moved.location + url.search }).end();
      return;
    }
    let status = 200;
    let file = fileFor(dist, path);
    if (!file) {
      const to = rewriteFor(config, path);
      if (to) file = fileFor(dist, to);
    }
    if (!file) {
      status = 404;
      file = join(dist, "404.html");
    }
    res.writeHead(status, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store", ...headers });
    res.end(req.method === "HEAD" ? undefined : readFileSync(file));
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const stop = () =>
    new Promise((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    });
  return { url: `http://127.0.0.1:${server.address().port}`, requests, stop };
}

// site.mjs: the static checks over a built dist/ folder, as functions that return a list of problems (an
// empty list is a pass). The tests run them on the production build and on mutated copies, so every check is
// shown to fail on the defect it is for. Nothing here touches the network.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { parse } from "node-html-parser";
import { XMLParser, XMLValidator } from "fast-xml-parser";

export const ORIGIN = "https://manualyst.com";

/** Every file under `dir`, as paths relative to it with "/" separators. */
export function files(dir) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p).split(sep).join("/"));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * The address the pages load a fingerprinted page asset from (scripts/fingerprint-assets.mjs): the one file
 * `/_astro/<name>.<hash><ext>` in `dist`. Throws unless there is exactly one, so a stale copy is never picked.
 */
export function fingerprinted(dist, name, ext) {
  const re = new RegExp(`^${name}\\.[A-Za-z0-9]{8}${ext.replace(".", "\\.")}$`);
  const found = readdirSync(join(dist, "_astro")).filter((f) => re.test(f));
  if (found.length !== 1) throw new Error(`${found.length} files ${name}.<hash>${ext} in ${dist}/_astro`);
  return `/_astro/${found[0]}`;
}

/** The URL path a built HTML file is served at: index.html is "/", a/b/index.html is "/a/b", 404.html "/404". */
export function pagePath(file) {
  if (file === "index.html") return "/";
  if (file.endsWith("/index.html")) return "/" + file.slice(0, -"/index.html".length);
  return "/" + file.replace(/\.html$/, "");
}

/** The expected canonical URL of a path: the origin, no trailing slash except the home page's. */
export const canonicalOf = (path) => (path === "/" ? `${ORIGIN}/` : `${ORIGIN}${path}`);

/** The built pages: { file, path, html, root (parsed) }. */
export function pages(dist) {
  return files(dist)
    .filter((f) => f.endsWith(".html"))
    .map((file) => {
      const html = readFileSync(join(dist, file), "utf8");
      return { file, path: pagePath(file), html, root: parse(html, { comment: false }) };
    });
}

export const isNoindex = (page) =>
  page.root.querySelectorAll('meta[name="robots"]').some((m) => /noindex/i.test(m.getAttribute("content") ?? ""));
export const isDraft = (page) => /data-draft/.test(page.html);
/** A page that search engines should list: not noindex, not a draft, not the 404 page. */
export const isIndexable = (page) => !isNoindex(page) && !isDraft(page) && page.path !== "/404";

/** Resolves a site path ("/a/b", "/x.png") to the built file that serves it, or null. */
export function resolveFile(dist, path) {
  let p;
  try {
    p = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (!p.startsWith("/") || p.includes("..")) return null;
  const candidates = p === "/" ? ["index.html"] : [p.slice(1), `${p.slice(1).replace(/\/$/, "")}/index.html`, `${p.slice(1)}.html`];
  for (const c of candidates) {
    const full = join(dist, c);
    if (c && existsSync(full) && statSync(full).isFile()) return c;
  }
  return null;
}

/**
 * The internal URL a reference points at, as { path, hash }, or null when it leaves the site (another host,
 * mailto:, data:, javascript:). `from` is the referring page's path, for relative references.
 */
export function internal(ref, from = "/") {
  const r = (ref ?? "").trim();
  if (!r || /^(mailto|tel|data|javascript|blob):/i.test(r)) return null;
  let u;
  try {
    // Pages are served without a trailing slash (trailingSlash: "never"), so that is the base a browser uses.
    u = new URL(r, ORIGIN + from);
  } catch {
    return { path: r, hash: "", bad: true };
  }
  if (u.origin !== ORIGIN) {
    if (/^(www\.)?manualyst\.com$/i.test(u.hostname)) return { path: u.pathname, hash: u.hash.slice(1), bad: true, why: `not the canonical origin (${u.origin})` };
    return null;
  }
  // A relative "#x" on a page means that page; new URL already did it.
  return { path: u.pathname, hash: decodeURIComponent(u.hash.slice(1)) };
}

const srcsetUrls = (v) => (/^\s*data:/i.test(v ?? "") ? [] : (v ?? "").split(",")).map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);
const cssUrls = (css) => [...css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map((m) => m[2]);

/** Every reference a page makes: [{ ref, what }] (links, scripts, images, sources, posters, og images, CSS urls). */
export function references(page) {
  const out = [];
  const add = (ref, what) => ref && out.push({ ref, what });
  const r = page.root;
  for (const el of r.querySelectorAll("a[href], link[href], area[href]")) add(el.getAttribute("href"), `<${el.rawTagName} href>`);
  for (const el of r.querySelectorAll("[src]")) add(el.getAttribute("src"), `<${el.rawTagName} src>`);
  for (const el of r.querySelectorAll("[data-src]")) add(el.getAttribute("data-src"), `<${el.rawTagName} data-src>`);
  for (const el of r.querySelectorAll("[srcset]")) for (const u of srcsetUrls(el.getAttribute("srcset"))) add(u, `<${el.rawTagName} srcset>`);
  for (const el of r.querySelectorAll("video[poster]")) add(el.getAttribute("poster"), "<video poster>");
  for (const el of r.querySelectorAll('meta[property="og:image"], meta[property="og:url"], meta[name="twitter:image"]'))
    add(el.getAttribute("content"), `<meta ${el.getAttribute("property") ?? el.getAttribute("name")}>`);
  for (const el of r.querySelectorAll("style")) for (const u of cssUrls(el.text)) add(u, "CSS url()");
  for (const el of r.querySelectorAll("[style]")) for (const u of cssUrls(el.getAttribute("style"))) add(u, "style url()");
  return out;
}

/** The ids (and a[name]s) on a page, for anchor checks. */
export const anchorsOf = (page) => new Set([...page.root.querySelectorAll("[id]")].map((e) => e.id).concat([...page.root.querySelectorAll("a[name]")].map((e) => e.getAttribute("name"))));

/** Internal links and assets: each resolves to a built file, and each #anchor exists on its page. */
export function checkLinks(dist) {
  const all = pages(dist);
  const byFile = new Map(all.map((p) => [p.file, p]));
  const problems = [];
  let checked = 0;
  for (const page of all) {
    for (const { ref, what } of references(page)) {
      const t = internal(ref, page.path);
      if (!t) continue;
      checked++;
      if (t.bad) {
        problems.push(`${page.path}: ${what} ${ref}: ${t.why ?? "not a valid URL"}`);
        continue;
      }
      const file = resolveFile(dist, t.path);
      if (!file) {
        problems.push(`${page.path}: ${what} ${ref}: no built file for ${t.path}`);
        continue;
      }
      if (t.hash && file.endsWith(".html")) {
        const target = byFile.get(file);
        if (!anchorsOf(target).has(t.hash)) problems.push(`${page.path}: ${what} ${ref}: no id "${t.hash}" on ${pagePath(file)}`);
      }
    }
  }
  // The text files that list site URLs: sitemap, RSS, llms.txt and robots.txt.
  for (const f of ["sitemap.xml", "rss.xml", "llms.txt", "robots.txt"]) {
    if (!existsSync(join(dist, f))) continue;
    const text = readFileSync(join(dist, f), "utf8");
    for (const m of text.matchAll(/https?:\/\/(?:www\.)?manualyst\.com[^\s<>"')\]]*/g)) {
      const t = internal(m[0]);
      checked++;
      if (t?.bad) problems.push(`${f}: ${m[0]}: ${t.why ?? "not a valid URL"}`);
      else if (t && !resolveFile(dist, t.path)) problems.push(`${f}: ${m[0]}: no built file for ${t.path}`);
    }
  }
  return { problems, checked };
}

/** Width and height of a PNG from its header, or null. */
export function pngSize(buf) {
  if (buf.length < 24 || buf.toString("latin1", 1, 4) !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Head metadata: one title, description, canonical (the right one), og:url, and an og/twitter image that exists. */
export function checkMeta(dist) {
  const problems = [];
  const titles = new Map();
  const descriptions = new Map();
  for (const page of pages(dist)) {
    const at = page.path;
    const q = (s) => page.root.querySelectorAll(s);
    const one = (sel, name) => {
      const els = q(sel);
      if (els.length !== 1) problems.push(`${at}: ${els.length} ${name} (want exactly 1)`);
      return els[0];
    };
    const title = one("head title", "<title>");
    if (title && !title.text.trim()) problems.push(`${at}: empty <title>`);
    const desc = one('meta[name="description"]', "meta description");
    const d = desc?.getAttribute("content")?.trim() ?? "";
    if (desc && !d) problems.push(`${at}: empty meta description`);
    const canon = one('link[rel="canonical"]', "canonical link");
    const want = canonicalOf(at);
    if (canon && canon.getAttribute("href") !== want) problems.push(`${at}: canonical ${canon.getAttribute("href")}, want ${want}`);
    const ogUrl = one('meta[property="og:url"]', "og:url");
    if (ogUrl && ogUrl.getAttribute("content") !== want) problems.push(`${at}: og:url ${ogUrl.getAttribute("content")}, want ${want}`);
    for (const [sel, name] of [['meta[property="og:title"]', "og:title"], ['meta[property="og:description"]', "og:description"]]) one(sel, name);
    const w = Number(q('meta[property="og:image:width"]')[0]?.getAttribute("content"));
    const h = Number(q('meta[property="og:image:height"]')[0]?.getAttribute("content"));
    for (const [sel, name] of [['meta[property="og:image"]', "og:image"], ['meta[name="twitter:image"]', "twitter:image"]]) {
      const el = one(sel, name);
      if (!el) continue;
      const url = el.getAttribute("content") ?? "";
      if (!url.startsWith(`${ORIGIN}/`)) {
        problems.push(`${at}: ${name} ${url} is not an absolute ${ORIGIN} URL`);
        continue;
      }
      const file = resolveFile(dist, new URL(url).pathname);
      if (!file) {
        problems.push(`${at}: ${name} ${url}: no such file in dist/`);
        continue;
      }
      const size = pngSize(readFileSync(join(dist, file)));
      if (!size) problems.push(`${at}: ${name} ${url} is not a PNG`);
      else if (size.width !== w || size.height !== h) problems.push(`${at}: ${name} ${url} is ${size.width} x ${size.height}, the page says ${w} x ${h}`);
    }
    if (isIndexable(page)) {
      const t = title?.text.trim();
      if (t) titles.set(t, [...(titles.get(t) ?? []), at]);
      if (d) descriptions.set(d, [...(descriptions.get(d) ?? []), at]);
    }
  }
  for (const [t, at] of titles) if (at.length > 1) problems.push(`the title "${t}" is on ${at.length} indexable pages: ${at.join(", ")}`);
  for (const [t, at] of descriptions) if (at.length > 1) problems.push(`one description is on ${at.length} indexable pages: ${at.join(", ")}: "${t.slice(0, 60)}..."`);
  return problems;
}

// Required properties per JSON-LD type, as paths; "a|b" means either.
const REQUIRED = {
  Organization: ["@id", "name", "url", "logo"],
  WebSite: ["@id", "name", "url", "publisher"],
  SoftwareApplication: ["@id", "name", "applicationCategory", "operatingSystem", "offers.price", "offers.priceCurrency", "downloadUrl", "softwareVersion"],
  FAQPage: ["mainEntity"],
  Question: ["name", "acceptedAnswer.text"],
  Answer: ["text"],
  BreadcrumbList: ["itemListElement"],
  ListItem: ["position", "name", "item"],
  BlogPosting: ["headline", "description", "datePublished", "dateModified", "author.name", "publisher", "image", "mainEntityOfPage"],
  Offer: ["price", "priceCurrency"],
  Person: ["name"],
  // A question page (src/layouts/Guide.astro): its author is the founder, its dates its frontmatter's.
  Article: ["@id", "headline", "description", "url", "mainEntityOfPage", "datePublished", "dateModified", "author", "publisher"],
  // A docs page (src/layouts/Doc.astro), with the git dates of src/lib/doc-dates.ts.
  TechArticle: ["@id", "headline", "description", "url", "mainEntityOfPage", "datePublished", "dateModified", "author", "publisher"],
  // The comparison: its dateModified is the day its sources were read.
  WebPage: ["@id", "name", "url", "description", "dateModified"],
  // A showcase explainer, and the patent it is about (both CreativeWork): a name and an address each.
  CreativeWork: ["name", "url"],
  // The paper a showcase explainer is about.
  ScholarlyArticle: ["name", "identifier", "url", "author"],
};
const get = (o, path) => path.split(".").reduce((v, k) => (v == null ? undefined : v[k]), o);
const present = (v) => v !== undefined && v !== null && !(typeof v === "string" && v.trim() === "") && !(Array.isArray(v) && v.length === 0);

/** A URL value inside the site: https://manualyst.com, no trailing slash (but the home page's), no query, built. */
function urlProblem(dist, url, { fragmentOk = false } = {}) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return "not a URL";
  }
  if (u.origin !== ORIGIN) return /manualyst\.com$/i.test(u.hostname) ? `not the canonical origin ${ORIGIN}` : null;
  if (u.search) return "has a query string";
  if (u.hash && !fragmentOk) return "has a fragment";
  if (u.pathname !== "/" && u.pathname.endsWith("/")) return "has a trailing slash";
  if (/\.html$/.test(u.pathname)) return "ends in .html";
  if (!resolveFile(dist, u.pathname)) return "no built page or file";
  return null;
}

/** JSON-LD: parses, has a known @type with its required properties, URLs canonical, @id references defined. */
export function checkJsonLd(dist) {
  const problems = [];
  const types = new Map();
  for (const page of pages(dist)) {
    const at = page.path;
    const blocks = page.root.querySelectorAll('script[type="application/ld+json"]');
    if (blocks.length !== 1) problems.push(`${at}: ${blocks.length} JSON-LD blocks (want exactly 1)`);
    for (const b of blocks) {
      let data;
      try {
        data = JSON.parse(b.text);
      } catch (e) {
        problems.push(`${at}: JSON-LD does not parse: ${e.message}`);
        continue;
      }
      if (data["@context"] !== "https://schema.org") problems.push(`${at}: @context is ${JSON.stringify(data["@context"])}`);
      const nodes = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
      const ids = new Set();
      const refs = [];
      const visit = (node, where) => {
        if (Array.isArray(node)) return node.forEach((n, i) => visit(n, `${where}[${i}]`));
        if (!node || typeof node !== "object") return;
        const type = node["@type"];
        const keys = Object.keys(node);
        if (keys.length === 1 && keys[0] === "@id") refs.push({ id: node["@id"], where });
        else if (!type) problems.push(`${at}: ${where}: an object without @type`);
        if (type) {
          types.set(type, (types.get(type) ?? 0) + 1);
          if (!REQUIRED[type]) problems.push(`${at}: ${where}: @type ${type} has no required-property list in test/lib/site.mjs (add one)`);
          for (const path of REQUIRED[type] ?? []) if (!present(get(node, path))) problems.push(`${at}: ${where} (${type}): missing ${path}`);
          if (node["@id"]) ids.add(node["@id"]);
        }
        if (type === "BreadcrumbList") {
          const items = node.itemListElement ?? [];
          items.forEach((it, i) => it.position !== i + 1 && problems.push(`${at}: breadcrumb ${i} has position ${it.position}, want ${i + 1}`));
          const last = items[items.length - 1]?.item;
          if (last && last !== canonicalOf(at)) problems.push(`${at}: the last breadcrumb is ${last}, want this page's canonical ${canonicalOf(at)}`);
          if (items[0]?.item !== `${ORIGIN}/`) problems.push(`${at}: the first breadcrumb is ${items[0]?.item}, want ${ORIGIN}/`);
        }
        if (type === "BlogPosting") {
          if (node.mainEntityOfPage !== canonicalOf(at)) problems.push(`${at}: BlogPosting mainEntityOfPage ${node.mainEntityOfPage}, want ${canonicalOf(at)}`);
          for (const k of ["datePublished", "dateModified"]) if (Number.isNaN(Date.parse(node[k]))) problems.push(`${at}: BlogPosting ${k} is not a date: ${node[k]}`);
        }
        for (const [k, v] of Object.entries(node)) {
          if (typeof v === "string" && /^https?:\/\//i.test(v)) {
            const why = urlProblem(dist, v, { fragmentOk: k === "@id" });
            if (why) problems.push(`${at}: ${where}.${k} ${v}: ${why}`);
          } else if (typeof v === "object") visit(v, `${where}.${k}`);
        }
      };
      nodes.forEach((n, i) => visit(n, `@graph[${i}]`));
      for (const r of refs) if (!ids.has(r.id)) problems.push(`${at}: ${r.where} refers to @id ${r.id}, which this page does not define`);
    }
  }
  return { problems, types };
}

/** The sitemap lists exactly the indexable pages, by canonical URL, and nothing else. */
export function checkSitemap(dist) {
  const problems = [];
  const xml = readFileSync(join(dist, "sitemap.xml"), "utf8");
  const valid = XMLValidator.validate(xml);
  if (valid !== true) return [`sitemap.xml does not parse: ${valid.err.msg} (line ${valid.err.line})`];
  const doc = new XMLParser({ isArray: (name) => name === "url" }).parse(xml);
  const locs = (doc.urlset?.url ?? []).map((u) => String(u.loc));
  const listed = new Set(locs);
  if (listed.size !== locs.length) problems.push("sitemap.xml lists a URL twice");
  const all = pages(dist);
  const byCanon = new Map(all.map((p) => [canonicalOf(p.path), p]));
  for (const p of all.filter(isIndexable)) if (!listed.has(canonicalOf(p.path))) problems.push(`sitemap.xml: missing the indexable page ${canonicalOf(p.path)}`);
  for (const loc of locs) {
    const p = byCanon.get(loc);
    if (!p) problems.push(`sitemap.xml: ${loc} is not a built page (or not its canonical URL)`);
    else if (isDraft(p)) problems.push(`sitemap.xml: ${loc} is a draft`);
    else if (isNoindex(p)) problems.push(`sitemap.xml: ${loc} is noindex`);
    else if (p.path === "/404") problems.push(`sitemap.xml: lists the 404 page`);
  }
  const robots = existsSync(join(dist, "robots.txt")) ? readFileSync(join(dist, "robots.txt"), "utf8") : "";
  if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`)) problems.push("robots.txt does not name the sitemap");
  return problems;
}

/** RSS 2.0 parses, the channel is complete, and each item links an indexable, built post. */
export function checkRss(dist) {
  const problems = [];
  const xml = readFileSync(join(dist, "rss.xml"), "utf8");
  const valid = XMLValidator.validate(xml);
  if (valid !== true) return { problems: [`rss.xml does not parse: ${valid.err.msg} (line ${valid.err.line})`], items: [] };
  const doc = new XMLParser({ ignoreAttributes: false, isArray: (name) => name === "item" }).parse(xml);
  if (doc.rss?.["@_version"] !== "2.0") problems.push(`rss.xml: version ${doc.rss?.["@_version"]}, want 2.0`);
  const ch = doc.rss?.channel ?? {};
  for (const k of ["title", "link", "description"]) if (!present(ch[k])) problems.push(`rss.xml: channel has no ${k}`);
  const byCanon = new Map(pages(dist).map((p) => [canonicalOf(p.path), p]));
  const items = ch.item ?? [];
  for (const it of items) {
    for (const k of ["title", "link", "description", "pubDate", "guid"]) if (!present(typeof it[k] === "object" ? it[k]["#text"] : it[k])) problems.push(`rss.xml: an item has no ${k}`);
    if (Number.isNaN(Date.parse(it.pubDate))) problems.push(`rss.xml: ${it.link}: pubDate is not a date: ${it.pubDate}`);
    const p = byCanon.get(String(it.link));
    if (!p) problems.push(`rss.xml: ${it.link} is not a built page's canonical URL`);
    else if (!isIndexable(p)) problems.push(`rss.xml: ${it.link} is a draft or noindex page`);
  }
  return { problems, items };
}

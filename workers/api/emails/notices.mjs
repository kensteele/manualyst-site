// notices.mjs: the account notices the admin script and the owner's page send (approved, suspended,
// unsuspended, banned, deleted): each one's subject and words, and its HTML and plain-text bodies. The HTML
// is code.html's own shell with the part between its content markers replaced, so a notice and the sign-in
// code email cannot drift apart in look. Nothing of the account goes into a body: the words are fixed, so
// there is nothing to escape and nothing a stranger's address could inject. The script reads code.html from
// the disk; the Worker has no disk, so it imports the same file into its bundle and passes it as `html`
// (src/admin-accounts.mjs), and this file imports nothing of Node's.

export const FROM = "Manualyst <no-reply@mail.manualyst.com>";

const SIGNIN = "https://manualyst.com/signin";

/**
 * What each notice says. `paragraphs` are plain sentences; `action` is one link, shown under them.
 * "Paused" is the word the site and the app use for a suspended account.
 */
export const NOTICES = Object.freeze({
  approved: {
    subject: "Your Manualyst account is approved",
    heading: "Your account is approved",
    paragraphs: [
      // The version is named because an app older than 0.1.11 has no Share link to find.
      "Your Manualyst account can now make private links to pages. In Manualyst 0.1.11 or later, choose Share link beside Publish.",
      "The page is encrypted on your computer before it is uploaded, and only someone with the link can open it. You choose when the link expires, and you can revoke it at any time.",
      // Downloading never waited for approval (a signed-in account may, pending or approved), so this
      // says where, not that it is new.
      "The same account downloads Manualyst itself: sign in at https://manualyst.com/download/mac.",
    ],
    action: { label: "See your account", url: SIGNIN },
  },
  suspended: {
    subject: "Your Manualyst account is paused",
    heading: "Your account is paused",
    paragraphs: [
      "Sharing is paused for your Manualyst account, so it cannot make new private links for now.",
      "The links it already made stay as they are, and you can still sign in. The Manualyst app on your computer works as before.",
    ],
    action: { label: "See your account", url: SIGNIN },
  },
  unsuspended: {
    subject: "Your Manualyst account can share again",
    heading: "Your account can share again",
    paragraphs: [
      "The pause on your Manualyst account is lifted. It can make private links to pages again, from the app's Share link.",
    ],
    action: { label: "See your account", url: SIGNIN },
  },
  banned: {
    subject: "Your Manualyst account is banned",
    heading: "Your account is banned",
    paragraphs: [
      "Your Manualyst account has been banned. Every page it shared has been deleted, and the links to them no longer open.",
      "No sign-in code will be sent to this address, and an account made for it later starts banned.",
      "The Manualyst app on your computer needs no account and works as before.",
    ],
    action: null,
  },
  deleted: {
    subject: "Your Manualyst account was deleted",
    heading: "Your account was deleted",
    paragraphs: [
      "We deleted your Manualyst account: the account, every page it shared and its sign-in record. The links it made no longer open.",
      "The Manualyst app on your computer needs no account and works as before.",
    ],
    action: null,
  },
});

const SANS = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The text between two marker comments of the shell is replaced; the markers themselves go too. */
function swap(html, name, replacement) {
  const open = `<!-- ${name} -->`;
  const close = `<!-- /${name} -->`;
  const from = html.indexOf(open);
  const to = html.indexOf(close);
  if (from < 0 || to < from) throw new Error(`code.html has no ${name} markers`);
  return html.slice(0, from) + replacement + html.slice(to + close.length);
}

/**
 * code.html as it is on disk, in Node only. Read on each call: the admin script sends one notice and ends.
 * Node's fs is asked for here and not imported, because an import would stop the Worker from loading.
 */
export const shell = () => process.getBuiltinModule("node:fs").readFileSync(new URL("code.html", import.meta.url), "utf8");

/**
 * One notice, ready for the mail service: {subject, html, text}. `replies` says whether a reply reaches
 * a person (a Reply-To is set); without one both bodies say that replies are not read. `html` is the text
 * of code.html, for a caller that cannot read it.
 */
export function renderNotice(kind, { replies = false, html = shell() } = {}) {
  if (!Object.hasOwn(NOTICES, kind)) throw new Error(`no notice called ${kind}`);
  const n = NOTICES[kind];
  const unread = "Replies to this email are not read.";
  const content = [
    `            <h1 class="m-ink" style="margin:0 0 12px 0; font-family:Georgia, 'Times New Roman', serif; font-size:24px; line-height:30px; font-weight:bold; color:#15212a;">${escapeHtml(n.heading)}</h1>`,
    ...n.paragraphs.map((p, i) => `            <p class="m-ink" style="margin:${i === 0 ? "0" : "12px 0 0 0"}; font-family:${SANS}; font-size:16px; line-height:24px; color:#15212a;">${escapeHtml(p)}</p>`),
    ...(n.action ? [`            <p style="margin:20px 0 0 0; font-family:${SANS}; font-size:16px; line-height:24px;"><a class="m-link" href="${escapeHtml(n.action.url)}" style="color:#1f6b5a; font-weight:bold; text-decoration:underline;">${escapeHtml(n.action.label)}</a></p>`] : []),
    `            <p class="m-soft" style="margin:20px 0 0 0; font-family:${SANS}; font-size:14px; line-height:21px; color:#3e4d58;">This is a notice about the Manualyst account for this email address.</p>`,
  ].join("\n");
  // The shell's own first comment names the sign-in code email: a notice does not carry it.
  html = html.replace(/^(<!DOCTYPE html>\n)<!--[^>]*-->\n/, "$1");
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(n.subject)}</title>`);
  html = swap(html, "content", content);
  html = swap(html, "replies", replies ? "" : `            <br>${unread}`);
  const text = [
    n.subject,
    ...n.paragraphs,
    ...(n.action ? [`${n.action.label}: ${n.action.url}`] : []),
    "This is a notice about the Manualyst account for this email address.",
    ["Manualyst, https://manualyst.com/", "Privacy: https://manualyst.com/privacy", ...(replies ? [] : [unread])].join("\n"),
  ].join("\n\n") + "\n";
  return { subject: n.subject, html, text };
}

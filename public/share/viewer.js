// viewer.js: draws the viewer at /s/<id> (src/pages/s.astro). The shared page goes into the sandboxed frame
// through its `srcdoc` property and nowhere else: this document only ever gets text this file wrote itself, set
// with `textContent`. The frame's sandbox is in the page's markup and is never touched from script. The key
// is read from the address and at once moved out of it, into this tab's history entry (view.js, hideKey), so
// the shared page cannot read it from its base URL; it is never sent to any server, put in web storage or a
// cookie, or logged. The share is read only once the page is really shown, and only by a browser that can
// open it, so a one-view link is not spent on a background tab, a prerender or an old browser.
import { BANNER, ONCE_NOTE, PASS_ON, STATES, expiryText, fragmentKey, hideKey, linkParts, loadShare, whenShown } from "./view.js";

const $ = (id) => document.getElementById(id);

function showState(name, detail = "") {
  const s = STATES[name] ?? STATES.error;
  $("status-title").textContent = s.title;
  $("status-text").textContent = detail || s.text;
  $("status-text").hidden = !(detail || s.text);
  document.body.dataset.state = name;
}

// The key this page was opened with, for the listener below. A change of fragment makes a new history entry
// whose state is empty, so the entry alone cannot say which key is in use.
let openedWith = null;

async function main() {
  const link = linkParts(location, history.state);
  openedWith = link.key;
  // Before anything else can run: from here on the address holds no key.
  if (link.key && link.fromAddress) hideKey(link.key, window);
  // Before the read, so the id is in the Report link even when the page turns out to be gone.
  if (link.id) $("report-link").href = `/report#${link.id}`;
  // "waiting" is the loading line on screen; the name only says the read has not started.
  document.body.dataset.state = "waiting";
  await whenShown(document);
  document.body.dataset.state = "loading";
  const result = await loadShare(link);
  if (result.state !== "ok") {
    showState(result.state, result.detail);
    if (result.once && result.state !== "broken") {
      $("status-once").textContent = "This link allowed one view, and this was it.";
      $("status-once").hidden = false;
    }
    return;
  }
  $("banner-text").textContent = BANNER;
  $("banner-expiry").textContent = expiryText(result.expires);
  $("banner-pass").textContent = PASS_ON;
  if (result.once) {
    $("banner-once").textContent = ONCE_NOTE;
    $("banner-once").hidden = false;
  }
  const frame = $("page");
  // The reader can close the notice, for this view only: nothing is kept, so a reload shows it again. Only the
  // notice goes; the frame is not touched, so what the page holds stays and the share is not read again. The
  // button is missing beside an older copy of the page.
  const close = $("banner-close");
  if (close) {
    close.addEventListener("click", () => {
      $("banner").hidden = true;
      // A turn later: while a key is being handled, Firefox lets no focus into a frame of another origin, and a
      // reader who closed the notice with Enter would be left with the focus nowhere.
      setTimeout(() => frame.focus(), 0);
    });
    close.hidden = false;
  }
  frame.srcdoc = result.html;
  $("status").hidden = true;
  $("banner").hidden = false;
  frame.hidden = false;
  document.body.dataset.state = "ok";
}

// The whole link pasted into this tab again (or typed after it) changes only the fragment: no page load, but
// the key is back in the address while the frame exists. It is taken out again at once. A different key, or
// a key arriving when no page is shown, is a link to open: the tab reloads and reads it from the history
// entry. The same key under a page that is shown or being read needs nothing more (a reload there would read
// a one-view link a second time).
addEventListener("hashchange", () => {
  const pasted = fragmentKey(location.hash);
  if (!pasted.has) return;
  const inHand = ["ok", "waiting", "loading"].includes(document.body.dataset.state);
  // The new entry gets the pasted key, or keeps the one in use when what was pasted is no key, so a reload
  // of this entry still opens the page.
  hideKey(pasted.key ?? openedWith, window);
  if (pasted.key && !(inHand && pasted.key === openedWith)) location.reload();
});

main();

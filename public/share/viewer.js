// viewer.js: draws the viewer at /s/<id> (src/pages/s.astro). The shared page goes into the sandboxed frame
// through its `srcdoc` property and nowhere else: this document only ever gets text this file wrote itself, set
// with `textContent`. The frame's sandbox is in the page's markup and is never touched from script. Nothing
// here reads storage or cookies, and the key stays in the address: it is never sent, stored or logged.
import { BANNER, ONCE_NOTE, STATES, expiryText, linkParts, loadShare } from "./view.js";

const $ = (id) => document.getElementById(id);

function showState(name, detail = "") {
  const s = STATES[name] ?? STATES.error;
  $("status-title").textContent = s.title;
  $("status-text").textContent = detail || s.text;
  $("status-text").hidden = !(detail || s.text);
  document.body.dataset.state = name;
}

async function main() {
  const link = linkParts(location);
  // Before the read, so the id is in the Report link even when the page turns out to be gone.
  if (link.id) $("report-link").href = `/report#${link.id}`;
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
  if (result.once) {
    $("banner-once").textContent = ONCE_NOTE;
    $("banner-once").hidden = false;
  }
  const frame = $("page");
  frame.srcdoc = result.html;
  $("status").hidden = true;
  $("banner").hidden = false;
  frame.hidden = false;
  document.body.dataset.state = "ok";
}

main();

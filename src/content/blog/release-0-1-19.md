---
title: "0.1.19: choose who answers, and follow a crawl"
description: "Choose who answers: a local model, your own key or Claude. The 0.1.19 release also shows a crawl's progress and keeps the advisor off until you tick it."
pubDate: release
tags: ["Releases"]
draft: false
ogAlt: "0.1.19: choose who answers, and follow a crawl"
---

With the 0.1.19 release you choose who answers, and Claude Code can stay off for good: a model in LM Studio or Ollama, or a
key of your own, is enough to ask your documents. You can also see how far a website's crawl is, and when a site's
robots.txt asks programs to stay away, you can decide to go on, at your own risk. The advisor is now off until you tick
its box, and a page that could not be shared because of "Invalid code point" can be checked and shared again.

In the app, choose **Check for Updates...**, then **Download and Install**. From 0.1.16 no account is needed; on
0.1.11 to 0.1.15, sign in to your Manualyst account first. Or download it from the
[download page](/download/mac). If you have 0.1.10 or earlier, the app cannot find this update, so download it
once and replace the app. Your library and chats are kept.

**After the update, look whether one of these is you:**

- **You set up 0.1.18 with a local model and without a signed-in Claude Code.** Claude Code is off now, and the app says so.
  If you want it, [turn it on in Settings](#claude-code-can-stay-off).
- **You start Manualyst from Terminal with `ANTHROPIC_API_KEY` set.** Claude Code [no longer gets that key](#a-key-from-your-environment).
- **You relied on "Default" for the advisor.** [Tick its box](#the-advisor-is-off-until-you-tick-it) once in each project.
- **You installed Crawl4AI.** [Update it](#update-crawl4ai-yourself) in Setup and Checks.
- **Manualyst is open in a browser or on your phone.** Load that page again. Otherwise it may refuse a question: "This page is from
  before the update. Load it again, then ask."

## You choose who answers

Setup now shows what is there: the models in LM Studio and Ollama, whether a key is set in your environment, and whether
Claude Code is signed in. It picks nobody. You choose, or press **Later**. After an update the app opens as before, and the
question is in **Setup and Checks**.

- **Your choice is the default** for every project that did not choose for itself. A project's own choice wins.
- **Settings, Answering and defaults,** is where you change it, at the Mac. The effort, an advisor and web lookup for
  new projects have a default there too.
- **If your default cannot answer,** Manualyst says so and asks nobody else.
- **What you pick for a project at the Mac** now also counts on your phone and for `manualyst ask`. A pick on the phone counts
  on that phone only.

## Claude Code can stay off

Choose **Never use it** for Claude Code, in the same part of Settings, and Manualyst does not start it for anything, in any project,
until you turn it on. Importing, searching and answers with links to the pages work without it. Left out are, among other things, web lookup,
interactive pages, figure descriptions, translation, document graphs, speakers' names and the drafts of a project's questions and profile.

While Claude Code may be used, it also reads documents that another model answers from: for those drafts after an import and, in a small
document, for the figures, the translation, the speakers' names and the graph. When a website has more pages than your limit, it also
picks among their addresses and titles. All of that goes to Anthropic. With **Never use it**, none of it runs.

When you turn it on again, it does not catch up by itself on what was passed over. [How the choice works](/docs/claude-plan#who-answers-by-default).

## A key from your environment

If `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` is set, Setup and Settings offer to use it, without Claude Code. Manualyst stores only the
variable's name and sends the key only to api.anthropic.com or api.openai.com. The service bills you.

An app opened from the Finder does not get a variable that only your shell sets. Setup in the Mac app can ask your shell for it, if that
is zsh or bash. If you choose such a key while Manualyst is open, the app says: "Quit Manualyst and open it again to use this key."
We have not tried this yet in the app opened from the Finder. [How it works](/docs/claude-plan#with-your-own-key-without-claude-code).

Claude Code no longer gets that key from Manualyst. If it is signed out now, sign in, or choose the key itself as your way to answer.

## See how far a crawl is

While Manualyst reads a website into a project, the project's settings and the top bar say how far it is, whatever chat is
open. Press it for the list, where each crawl has **Cancel**.

- **Start the crawl** in an existing project's settings starts at once. Before, the crawl waited for **Save** and the
  row did not say so. It goes on when you save or close the settings. Files and links still wait for Save.
- The project's [document graph](/docs/document-graphs) is put together once the pages are in, not before.
- A large document still goes into the graph only when you say so. The top bar now offers it, and **Add them** shows the
  cost before anything is read.
- A crawl that failed stays in the top bar, with its reason, until you dismiss it.

## Crawl a site on your own Mac or network

A wiki at home, the docs your project serves at `http://localhost:3000`: from 0.1.19 Manualyst can read such a site into a
project, over plain http too. Type its address whole, with **Crawl the site** ticked. The crawl is refused first, and
**Crawl anyway...** asks you, since the choice is at your own risk.

- **What a yes opens:** that one address, for that one crawl. Another port, or another device on your network, stays closed.
- **What is read:** the site's pages, also those only you can reach. An answer from the document sends passages of them to
  the model you chose. While Claude Code may be used, Claude may read them right after the crawl.
- **Only at the Mac that runs Manualyst.** Over the [phone link](/docs/phone) there is no button for it.
- **Nothing is loaded from the internet during such a crawl.** A site that builds its text with a script from there reads
  as empty, and the app says why.
- **The document starts as Not for publishing**, so a page that cites it cannot be shared or published. You can untick
  that in the Library.

A certificate that does not check is refused, and so is a Tailscale address. In Terminal, `--allow-local` asks the same
question. We tried this with made-up sites on one Mac, not yet with a real site on a home or office network.

## When a site's robots.txt says no

A robots.txt file says which pages a site wants programs to leave alone. Manualyst follows it. From 0.1.19, when it
refuses a crawl, or cannot be read, the crawl's row has **Crawl anyway...**. The question names the site, and nothing
goes on until you press **Crawl at my own risk**.

- The yes is for that one crawl. Crawling the site again asks again. You can give it over the [phone link](/docs/phone) too.
- Every page of the site within your page limit may then be read, also those that robots.txt keeps out. The page limit
  and the pause between pages stay.
- The site's terms may forbid the crawl, and the site may block your computer.
- The document says that robots.txt was not followed. Pages that the chat proposes always follow it.

If you crawl a site again and it comes back much smaller than the document, the document still stays as it was. New is
**Keep the smaller crawl...**, for when the site really did shrink.

## When a site turns programs away

Some sites answer Manualyst's browsers with a refusal, or with a check for a person. The crawl's row then says what the site
answered, and has **Crawl anyway...** with a question of its own. After a yes, at your own risk and for that one crawl, Manualyst
tries once more with a browser that looks more like a person's.

**That may not get further either.** It solves no captcha and signs in nowhere. It got into sites we made up for the test, and
it did not get into the one public test page we tried that really refuses. It needs Crawl4AI. The page limit and the pause
between pages stay.

If you chose not to follow a site's robots.txt and the site turns programs away as well, that crawl has this further try too.

When it fails, open the pages in your own browser, save them as HTML files, and add those to the project. In
Terminal, `--ignore-block` asks the same question.

## The advisor is off until you tick it

An advisor is a stronger Claude model that the answering one can consult, and it uses more of your plan. Until now the
chip under the message box had "Default" for it, which left the choice to your Claude Code settings. If those named an
advisor, every message had one, and the app did not say so.

Now there is a box, **Advisor**, with no tick in it. Tick it and choose Opus, Sonnet or Fable. Each project remembers
your choice.

- If you relied on "Default", tick the box once in each project where you want an advisor.
- An advisor you had picked by name stays on.
- In Terminal, `manualyst ask` without `--advisor` follows the project's choice or your default, and if neither says, your
  Claude Code settings. `--advisor off` turns it off.

## Update Crawl4AI yourself

Crawl4AI is the second, optional crawler. If you installed it, open **Setup and Checks** and use the button in its row:
updating Manualyst does not update it. Crawl4AI 0.9.7 closes security holes. The download is about 186 MB. If you only
have agent-browser, there is nothing to do. On an Intel Mac, on macOS 13, or for a copy that you named to Manualyst
yourself, the row says what to update by hand.

With either version, Manualyst now takes in the words of a page's frames as text.

## Fixed

- **Share link, Publish and Check sources** failed on some pages with "Invalid code point" and a number. The page's
  script held a character code that Manualyst read wrongly.
- **The thinking text** jumped back to its top while a reply was written. Now it stays where you scrolled it. Scroll it to
  its bottom and it follows the newest line.
- **Save in a project's settings** could leave out a document that arrived while they were open. It is still in the
  Library: tick it in the project's settings to have it back.

## Compared with 0.1.18

We ran both versions before release, with the tested Docling. The answers are Claude's: Claude Code &lt;N1&gt; with Opus 5.5 at
high effort, without Manualyst's skills and without the web.

- **Page text:** the same on &lt;N2&gt; pages of our test documents.
- **Twenty questions, asked once of each version:** 0.1.19 cited every page we had noted as needed in &lt;N3&gt; of 20 answers,
  0.1.18 in &lt;N4&gt;. Answers that cited a page that does not exist: &lt;N5&gt;. With one answer a question, a small difference can
  be chance.
- **Our citation test, ten other questions asked twice of 0.1.19 alone:** &lt;N6&gt; of 20 answers passed.

## Known limits

- We have not tried this version with a key of your own on a real account, with a real Claude subscription in the new Setup, on a
  real phone, on an Intel Mac or with a screen reader. We tested with stand-ins and made-up keys.
- If you go back to 0.1.18, it knows neither your defaults nor **Never use it**: it may start Claude Code again, also where a
  model in LM Studio or Ollama answers, and it asks again for a key that came from your environment. A page of 0.1.19 that is
  still open must be loaded again before it can send a question. We know this from the code and did not try it.
- We have not tried **Crawl anyway** on a real site whose robots.txt refuses. We tried it on made-up ones.
- A page that was shared before can be refused now. Share link and Publish also see a citation or a serial number that a
  page's script holds in character codes, and a page that cites a document marked **Not for publishing** that way is refused.
- That no advisor is asked without the tick rests on a switch of Claude Code's own. We send it, and did not check in a live
  run what Claude Code does with it.
- While a failed crawl stands in the top bar, the offer to add new pages to the graph waits behind it. The Library has
  that offer too.

[What's new](/whats-new) has every release in short.

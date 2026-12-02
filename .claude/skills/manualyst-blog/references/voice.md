# Voice and structure

The owner's rules for how a Manualyst post reads, adapted for the site. They come from the owner's own
style guide for the article series; the examples there are not repeated here.

## Who reads it

Technical leaders who are responsible for what their teams build with AI agents come first, then the
engineers who use Claude Code in their daily work, then founders judging whether software is real. A post
succeeds when such a reader comes away convinced that every claim in Manualyst is backed by something they
could check: a test, a measurement, an enforced boundary or a stated limit. How fast something was built
can open a post; it never carries one.

## Voice

| Rule | What it means |
| --- | --- |
| Lead with the result | The first sentence says what was built, changed or found. No warm-up of any kind: not a question, a quotation, an anecdote or commentary on the AI industry. |
| First person for decisions | "I" for a decision or a judgment the owner made. Work done by AI agents is credited to the agents, with the owner as the one who directed and checked it. Never "we" for one person's work. Most sentences describe the app and need no person at all. |
| Sentence length | Mostly 10 to 25 words. At most one short sentence per section to land a point. |
| Paragraphs | Two to four sentences, one idea each. |
| Numbers carry the argument | A count with its unit and condition, never an adjective standing in for one. "Faster" needs both numbers. |
| Punctuation | Commas, colons, parentheses and separate sentences. No em dashes. A range is written "5 to 9", not with a dash. |
| Honesty | Every post has a part that says what does not work yet, as plainly as the results. A heuristic is called a heuristic. |
| Register | Plain and technical, as between colleagues who both know the field. No hype or superlatives, no claims of breakthroughs, and no filler intensifiers. |
| Spelling | en-US. |

## Structure

- **Opening, no heading, three paragraphs:** what changed; the hard numbers; what the reader gets from it.
- **Headings state findings** where possible ("Answers now cite the moment in a recording"), not labels
  ("Recordings").
- **Technical stories** follow one shape: the problem, the number before, the change, the number after, and
  the test or check that guards it.
- **Lists:** at most two per post. Everything else is prose. A release post's "Fixed" and "Known limits"
  are its two.
- **One table at most.**
- **Code** only as inline names (`npm test`, `claude -p`). A short block only when the post is about the
  command itself.
- **The limits part** is required ("What it does not do yet", "Known limits").
- **No summary and no call to action** at the end. The blog layout closes every post with a download card.
  End on the last finding, or on a pointer to the next post in a series (only a published one may be
  linked).

## Words

- A **project** is a set of documents with its own chats. Never call that an "assistant". "Assistant" is
  fine for the product as a whole and for what answers in a chat.
- Name features as the app names them: **Check sources**, **Open on YouTube at 12:47**, **Download and
  Install**, **Fix**.
- Say what was checked by a test, what was measured live, and what was only checked with a stand-in.
- Credit open-source projects accurately. Docling is "the open-source document converter that began at IBM
  Research", now a Linux Foundation (LF AI & Data) project, never "IBM's". The owner's one contribution to
  Docling is MLX Whisper support in its speech (ASR) pipeline, docling-project/docling pull request 2366;
  never describe it as a contribution to PDF conversion.
- Never call anything new in another project (Docling, Claude Code) unless its tracker was checked on the
  day and the check is in the ledger.
- Clients and employers stay unnamed unless the owner already named them in his own published material.

## Length, by kind

| Kind | Words in the body |
| --- | --- |
| release | 700 to 1,200 (one section per headline feature) |
| deep-dive | 1,000 to 1,500 |
| showcase | 600 to 1,200 |
| series | 1,200 to 1,600 |
| novel-use | 700 to 1,200 |
| comparison | 600 to 1,200 |

The published posts run from about 600 (the comparison) to about 1,300 words.

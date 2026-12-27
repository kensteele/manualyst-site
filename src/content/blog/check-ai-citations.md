---
title: "Hallucinated citations: how to check them"
description: "A reference from an AI tool can be invented, or real and wrong. Four checks you can do with a browser and the document: does it exist, does it say that, is the page right, are the numbers there."
pubDate: 2026-12-25
tags: ["Citations", "Check sources"]
draft: true
ogAlt: "Hallucinated citations: how to check them"
---

A hallucinated citation is a reference that an AI tool made up, or a real one that does not say what the text claims. To
check a citation, ask four questions in this order: does the work exist, does it say that, is the page right, and are
the numbers and quotes there? The first takes a browser. The other three take the document itself.

None of this needs Manualyst. The last part of this post says which of the four it helps with, and which it does not.

## How often are citations made up?

Often enough to check every one, though the rate depends on the tool, the subject and the year. Two studies give an
idea:

- In 2023, William H. Walters and Esther Isabelle Wilder had ChatGPT write 84 short literature reviews and looked up all
  636 references. They found that "55% of the GPT-3.5 citations but just 18% of the GPT-4 citations are fabricated". Of
  the references that were real, 43% and 24% had substantive errors
  ([Scientific Reports, 7 September 2023](https://doi.org/10.1038/s41598-023-41032-5)). Those models are old now, so
  do not take these numbers for today's.
- In a preprint of 8 May 2026, Zhenyue Zhao and colleagues checked the references of 2.5 million papers and found "a
  sharp rise in non-existent references following widespread LLM adoption"
  ([arXiv:2605.07723v1](https://arxiv.org/abs/2605.07723v1)).

So a wrong reference may also sit in a published paper that you trust. Check what you copy from a reference list too.

## The four checks

| Check | Where you look | What gives it away | Can Manualyst help? |
| --- | --- | --- | --- |
| 1. Does the work exist? | doi.org, Crossref, a library catalog, the journal's own issue | No such title, or a DOI that opens another paper | No |
| 2. Does it say that? | The results and limits in the work itself | The passage is about something else, or claims less | It opens the page; you read it |
| 3. Is the page right? | The number printed on the page | The passage is on another page, or in another edition | It cites the printed number and opens that page; you compare |
| 4. Are the numbers and quotes there? | The cited page, word for word | A different unit, a changed word, a missing "not" | Yes, for quotes and for values with a unit: Check sources, when you press it |

Stop at the first no. A work that does not exist has no page to check.

## 1. Does the work exist?

Look the title up somewhere that did not come from the AI tool.

1. **Follow the DOI, if there is one.** Put it after `https://doi.org/` in a browser. It should open a page with the same
   title and the same authors. A DOI that opens a different paper is as bad as one that opens nothing.
2. **Search for the title.** [Crossref's search](https://search.crossref.org/) covers journal articles, books, standards
   and datasets. For a whole reference list, its [Simple Text Query](https://apps.crossref.org/SimpleTextQuery) takes up
   to 1,000 references at once and returns the DOIs it can match.
3. **For a book, use a library catalog,** such as [WorldCat](https://search.worldcat.org/) or your own library's.
4. **Still nothing? Open the journal.** Go to the volume and issue the reference names and look for the paper there.

That last step is what Walters and Wilder did before they called a reference fabricated: they "browsed the relevant
journal volume/issue and used the search function on the publisher's website".

Do not take one empty search as proof. Older works, reports and journals in other languages can be missing from an index,
and a real paper can be cited with a wrong year or a wrong journal. Search for the title without the rest before you
decide.

Do not ask the chatbot whether its reference is real. The same study notes, from earlier work, that ChatGPT "often
provides incorrect responses" to that question.

While you are there, see whether the paper was retracted. The publisher's page should say so, and Crossref keeps the
[Retraction Watch data](https://www.crossref.org/documentation/retrieve-metadata/retraction-watch/) open to all.

## 2. Does it say that?

Open the work and find the passage. This is the slow check, and it finds what a title search cannot. The authors of the 2026
preprint call real citations used for "claims the cited references do not actually make" more common than invented ones
and harder to detect (page 9).

Read the results and the limits, not only the abstract. Here is a real case. A paper on a swimming robot
([arXiv:2608.17455v2](https://arxiv.org/abs/2608.17455v2)) prints that one stroke has a "45% greater Lighthill's
efficiency" than another. It would be easy to write: "the robot swam 45% more efficiently". The number is on the page,
and the sentence is still wrong. The 45% was computed for a model of the robot, and the paper says that its best
strokes "have not yet been experimentally demonstrated".

Ask three things of the passage:

- Is it the authors' own result, or do they report someone else's? If it is someone else's, cite that work.
- Is it measured, computed or suggested?
- Does it hold for the group, the place and the conditions that your sentence names?

## 3. Is the page right?

Compare the number in the citation with the number printed on the page, not with the counter of your PDF reader. The two
often differ: a cover, a preface or a journal's running numbers shift them. Some preprints print no page numbers at all.
Then say that you counted the pages of the file.

Page numbers are a weak spot of generated references. In the 2023 study, more than a third of the real articles that
GPT-3.5 cited had an incorrect volume, issue or page number.

If the passage is a page away, correct the number. If it is nowhere, go back to the second check.

## 4. Are the numbers and quotes there?

Put the sentence and the page side by side, and compare:

- **The number, whole.** The value, its unit, and its interval or sample. "61.4%" and "61.4% (95% CI 58.2 to 64.5)" do
  not say the same thing.
- **What the number counts.** A share of patients is not a share of visits.
- **The quote, word for word.** Look for a dropped "not", a "may" that became "does", and two sentences joined as one.
- **The table's row and column.** Copying from the row above is an easy mistake for a person and for a model.

The search box of your PDF reader finds a number or a phrase quickly. When it finds nothing, look at the page before you decide. The value may be in a
figure, or the text of a scan may be misread.

## What Manualyst checks, and what it does not

**Manualyst does not check whether a paper exists.** It has no index of the world's papers to look in. For the first
question, use the steps above.

It works the other way round. You import the documents you already have, and the assistant answers from those and cites
their pages. That helps with the last three questions:

- A tap on a citation opens the page, with the number printed in the document.
- [Check sources](/docs/check-sources), a button under an answer, looks up each quote, and each value with a unit, that
  stands beside a citation: a percentage, an interval, a count with its percentage. A bare count, such as "12 of 50", is
  not looked up. It is plain code, with no second AI. It says whether each one was found on its page.

It runs when you press it, and it is a heuristic. In twenty saved answers it found 118 of 133 quotes and values on their
cited pages; the rest need your eyes. A number found on its page does not make the sentence around it right:
the 45% above is an example. [How Check sources works](/blog/check-sources) has earlier measurements.

If you are reading many papers for a review, write the page down as you go: a
[literature review matrix](/guides/literature-review-matrix) has a place for it in every cell. To find a passage again in
your own files, see [AI document search that cites the page](/use-cases/document-search).

Manualyst is an app for a Mac with macOS 13 or later, and its answers need a model in LM Studio or
Ollama, or your own paid Claude plan or an Anthropic API key.

## Questions

### What is a hallucinated citation?

It is a reference that an AI tool produced and that does not hold up: the work does not exist, or it exists and does not
say what the text claims. The first kind looks normal, with real-sounding authors, a journal and a year, which is why it
has to be looked up and not judged by its looks.

### Does a working DOI prove that a citation is right?

No. It proves that some work has that DOI. Check that the title and the authors on the page it opens are the ones in the
reference, and then that the work says what the sentence claims. A real paper cited for something it does not say passes
every search for its title.

### Does Manualyst tell me whether a cited paper exists?

No. Manualyst checks an answer against documents you have already imported. With web lookup ticked for a message, the
assistant can search the web, but that is one more AI answer and not a check. Use doi.org, Crossref or your library
first, get the paper, and import it if you want to ask it questions with the page cited.

### Is there a quick way to check a long reference list?

For the first question, yes. Paste the list into Crossref's Simple Text Query, numbered or in alphabetical order, with an empty line between
references, and
look by hand at each one it cannot match. For the others there is no shortcut: open the works that carry your argument
first, and check their pages, numbers and quotes.

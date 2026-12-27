---
layout: ../../layouts/Guide.astro
title: "Literature review matrix: a template and a filled example, with page numbers"
metaTitle: "Literature review matrix template and example"
description: "What a literature review matrix is, how it differs from a synthesis matrix and an evidence table, a template to copy, and four papers filled in with their pages."
section: "Guides"
published: "2026-12-25"
updated: "2026-12-26"
---

A literature review matrix is a table with one row for each source and one column for each thing you want to know
about all of them: the question, the method, the finding, the limits. Once it is filled in, you compare papers by
reading down a column instead of opening them again. Put a page number in every cell, so that you or a reader can go
back to the passage.

## What is the difference between a literature matrix, a synthesis matrix and an evidence table?

A literature matrix describes each paper, a synthesis matrix sorts what the papers say by theme, and an evidence table
is a table of studies in a health review, with columns such as the study design, the outcomes and the limitations. The names overlap,
and library guides do not all use them the same way, so go by the columns your course or journal asks for.

| Name | Rows | Columns | Use it to |
| --- | --- | --- | --- |
| Literature review matrix, also called a research table | One for each source | The same facts about each: question, method, sample, finding, limits | Record what you read, once |
| Synthesis matrix | One for each source | Your themes, or the findings you compare | See who agrees, who does not, and what nobody covers |
| Evidence table | One for each study | Population and setting, design, intervention, outcomes, limitations | Weigh studies in a health review |

Three library guides show the shapes. Montclair State University calls a synthesis matrix "a table that can be used to
organize your research by theme and source" ([Synthesis Matrix](https://montclair.libguides.com/literature-reviews/matrix)).
The University of Southern Indiana starts with a research table and moves to a synthesis table once the sources are
gathered ([Using Research & Synthesis Tables](https://usi.libguides.com/literature-review-basics/tables)). The
University of Iowa has a small evidence table with made-up data
([Synthesis](https://guides.lib.uiowa.edu/reviewshealthsciences/synthesis)). All three were read on 25 December 2026.

## How do you fill in a literature review matrix?

One paper at a time, from the paper itself and not from its abstract.

1. **Write your review question** above the table. A column that does not help to answer it can go.
2. **Choose four to six columns** and keep them the same for every paper.
3. **Try them on two or three papers first.** You will want to change a column, and it is cheaper now.
4. **Fill each cell from the results and methods,** in a few words of your own. Put words you copy in quotation marks.
5. **Write the page in the cell,** next to the fact. If two pages support it, give both.
6. **Keep the authors' words apart from yours.** Limits the authors state go in one column, your doubts in another.
7. **Write "not stated"** where a paper says nothing. An empty cell looks like one you forgot.

The Cochrane Handbook, written for systematic reviews, asks for the same as steps 3 and 5: check early extractions
"against the source document", and "retain clear information on the provenance of the data"
([Chapter 5: Collecting data](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-05)).

## A literature review matrix template to copy

Select the table and paste it into Word, Google Docs or a spreadsheet, then add a row for each paper.

| Paper | Question | Method and data | Main finding | Limits the authors state | My notes |
| --- | --- | --- | --- | --- | --- |
| Author, year | What did they ask? (p.&nbsp;) | How, and on what? (p.&nbsp;) | What did they find? (p.&nbsp;) | What do they say it cannot show? (p.&nbsp;) | How does it bear on my question? |

For a spreadsheet, download the <a href="/templates/literature-review-matrix.csv" download>blank literature review matrix
template (CSV, under 1&nbsp;KB)</a>, which has a page column beside each fact. It is an empty table to
fill in by hand, free to use and change. The file starts with these two lines:

```csv
Paper,Question,Question page,Method and data,Method page,Main finding,Finding page,Limits,Limits page,My notes
"Author, year",,,,,,,,,
```

## What does a filled literature review matrix look like?

Here are four open-access papers from arXiv, with the page behind each cell. The example was put together for this
page from the papers' own PDFs; it is not an answer or a table made by Manualyst. A real review would hold papers on
one question. These four come from different fields, so look at the form and not for a conclusion.

| Paper | Question | Method and data | Main finding | Limits the authors state |
| --- | --- | --- | --- | --- |
| Chrupała 2026, bee dances | Can a colony move from a dance that points at food to one that refers to gravity, and still communicate? (p.&nbsp;14) | Simulated colonies, with selection between colonies (p.&nbsp;1). 1,024 trials for each of two ways to read a dance, 10 seeds a trial, 120 generations (p.&nbsp;22) | With the best settings found, the change was stable in 95 of 100 new runs for one way of reading and 90 of 100 for the other (p.&nbsp;27) | The dance carries direction only. The benefit of a vertical comb is put in from outside, not derived (p.&nbsp;31) |
| Zhou et al. 2026, heat | Can heat be followed over time with no volume mesh and no time steps? (p.&nbsp;2) | Random walks with a time budget (p.&nbsp;2), compared with other random-walk methods (p.&nbsp;13) and finite elements (p.&nbsp;14) | For one point on a reactor part, a million walks took about three minutes. Finite elements with a coarse time step took about an hour and overestimated the temperature (p.&nbsp;15) | "The primary limitation remains Monte Carlo variance" (p.&nbsp;15). It assumes constant diffusivity (p.&nbsp;16) |
| Berkovich Lahav et al. 2026, swimming robot | Which strokes carry a three-link swimmer farthest in a cycle, and which use energy best? (PDF&nbsp;p.&nbsp;3) | A robot in thick silicone oil, tracked by camera (PDF&nbsp;p.&nbsp;3). A model with two parameters fitted to those runs (PDF&nbsp;p.&nbsp;4), then optimal control (PDF&nbsp;p.&nbsp;5) | In the fitted model, the large stroke is 45% more efficient than the first, smaller optimum (PDF&nbsp;p.&nbsp;11) | The best strokes "have not yet been experimentally demonstrated" (PDF&nbsp;pp.&nbsp;11&nbsp;to&nbsp;12) |
| Pasqualetti and Guo 2026, oscillator attention | Can physical oscillators that settle together do the work of softmax attention? (p.&nbsp;1) | Transformers trained with each kind of attention on keyword spotting (p.&nbsp;9), subject-verb agreement (p.&nbsp;10) and language modeling (p.&nbsp;11) | On subject-verb agreement, training failed in 3 of 50 oscillator runs and 12 of 50 softmax runs (p.&nbsp;10). Softmax stays ahead on language modeling (p.&nbsp;12) | The language models are small, and real hardware "will face effects we do not model" (p.&nbsp;18) |

"PDF p." means the paper prints no page numbers, so the number counts the pages of the file. A first page
without a number is p. 1. Say so in your own
matrix too: a reader with the printed journal will look for the printed number.

The papers, each licensed CC BY 4.0, in the versions used here:

- Grzegorz Chrupała, "The rise and evolution of a referential code in populations of bee-like agents",
  [arXiv:2608.25779v3](https://arxiv.org/abs/2608.25779v3)
- Zihong Zhou, Rohan Sawhney, Eugene d'Eon and Wojciech Jarosz, "Grid-Free Monte Carlo for Time-Dependent Diffusion",
  [arXiv:2609.12306v1](https://arxiv.org/abs/2609.12306v1)
- Noam Berkovich Lahav, Oren Wiezel and Yizhar Or, "Optimal control of a swimming robot based on Purcell's microswimmer
  model", [arXiv:2608.17455v2](https://arxiv.org/abs/2608.17455v2)
- Fabio Pasqualetti and Taosha Guo, "Attention by Synchronization in Coupled Oscillator Networks",
  [arXiv:2606.12059v2](https://arxiv.org/abs/2606.12059v2)

Manualyst did make an interactive explainer of each one: they are on the [showcase](/showcase).

## A synthesis matrix example: from the matrix to a synthesis

Turn the columns into themes. Take a question that cuts across the papers, and write what each one says about it.

| Paper | Tested on a physical system, or computed? | Compared with what? |
| --- | --- | --- |
| Chrupała 2026 | Computed. "Our goal is not to model bee biology in detail" (p.&nbsp;7) | One way of reading a dance against another (p.&nbsp;22) |
| Zhou et al. 2026 | Computed, on a public model of a reactor part, "rather than a complete thermal-hydraulic model" (p.&nbsp;15) | Two other random-walk methods (p.&nbsp;13) and finite elements (p.&nbsp;14) |
| Berkovich Lahav et al. 2026 | Both. The robot's movement was measured (PDF&nbsp;p.&nbsp;4); the best strokes were only computed (PDF&nbsp;pp.&nbsp;11&nbsp;to&nbsp;12) | Circular and square strokes (PDF&nbsp;p.&nbsp;9) |
| Pasqualetti and Guo 2026 | Computed in software, from a formula (p.&nbsp;16). What real hardware would add is left to a follow-up (p.&nbsp;18) | Softmax attention with the same architecture and settings (p.&nbsp;8) |

Now read down the first column, and there is a sentence for the review: only the robot paper reports measurements of
a physical system, and even there the best strokes were not tried. No single row says that. The table shows it, and
the pages let a reader check it.

## Why put a page number in every cell?

Because you will use the matrix weeks after you filled it in. "45% more efficient" with no page looks like a
measurement. With "PDF p. 11" beside it, one look shows that it comes from a model. A page also keeps what you read
apart from what you remember, and you will need it when you quote the passage.

## Can Manualyst fill in a literature review matrix?

You can ask it for one. Manualyst has no separate matrix feature: a matrix is a table you ask for in a chat, like any
other answer, and it is drawn from the papers you imported.

1. Put the papers in one project of the kind [Research papers](/docs/research-papers). You need a Mac with macOS 13 or
   later, and your own paid Claude plan, an Anthropic API key or a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) ([Installing Manualyst](/docs/install-mac)).
2. Ask for the table, and name the columns: "Make a table with one row for each paper: question, method and data, main
   finding, and the limits the authors state. Cite the page for each cell."
3. Tap a page in the answer to open it, and read the passage.
4. Press [Check sources](/docs/check-sources) to look up the table's quotes, and its values that have a unit or a
   percent sign, on the pages they cite. A bare count, such as "3 of 50 runs", is not looked up: read those on the page.
5. From version 0.1.17, press **Save as CSV** under the table. The file has your columns, and a last one, **Sources**,
   with the document and page each row cites.

Two things to know about the file. The pages are gathered for the row, not kept in each cell, so keep the chat if you
want to know which page belongs to which cell. And Sources stays empty where Manualyst cannot read a row's page for
sure, so compare it with the table.

The table is written by a model. It can miss a paper or misread a result, and how well it fills in a matrix has not been
measured. Check sources is a heuristic: it finds quotes and values with a unit, not bare counts, and does not judge
whether a summary is fair. Your
question, the project's context and the pages it reads go to Claude ([what is sent](/docs/claude-plan)), or to LM Studio or Ollama if you picked a model there.

For the rest of the review, see [AI for research papers and literature review](/use-cases/research-papers). To find a
passage again across the papers, see [document search](/use-cases/document-search).

## Questions

### What columns should a literature review matrix have?

Start with six: the paper, its question, its method and data, its main finding, the limits its authors state, and your
own notes. Add a column only when your review question needs it, such as the population, the country or the measure.
Give each fact its page. A health review usually also needs the study design and an assessment of the risk of bias.

### Is a synthesis matrix the same as a literature review matrix?

Not quite, though the names are often mixed. A literature review matrix records the same facts about every paper. A
synthesis matrix has your themes as its columns, and shows what each paper says about each theme. Most people fill in
the first while they read, and build the second from it when they start to write.

### Can I fill in a matrix from the abstracts?

For sorting papers, yes; for the limits, no. In the example above, the bee paper's abstract gives the finding: under
favorable conditions the change of code "proceeds reliably", and outside them it "remains possible, though rarer". Only
page 31 says how far that reaches: "a claim about what is possible, not what was likely in the actual evolutionary
history of Apis". You need the second to cite the first fairly.

### Can I make the matrix in Excel or Google Sheets?

Yes. A spreadsheet is the better place once the review grows, because you can sort and filter. Copy the template above, or
download it as a CSV file. Manualyst does not read Excel files, but from 0.1.17 it can save a table from an answer as
a CSV file that a spreadsheet opens.

### Does Manualyst find the papers for me?

No. It works with papers you already have: a PDF, or a link to one. Find them in a database such as PubMed, arXiv or your
library's catalog, then import them. With web lookup ticked for a message it can look for a published version or a
correction, but it is not a search engine for papers.

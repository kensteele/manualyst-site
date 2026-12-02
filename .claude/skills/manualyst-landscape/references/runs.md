# Landscape runs

One entry per run, newest last, headed `## YYYY-MM-DD` (a second run on the same day adds " (2)").
`test/static/landscape.test.mjs` checks the headings. Each entry has these lines:

- **Window**: what the run looked at (since each row's last check, or a stated start date).
- **Claude Code**: installed version, versions read, and what touches Manualyst (or "nothing").
- **Queries**: the WebSearch queries, in order.
- **Tools checked**: each tool with its new change, or "no change".
- **Issues filed**: URLs and titles, with the rolling 7-day count after this run.
- **Comments**: URLs.
- **Blog ideas**: calendar rows added, or ideas listed when the calendar is missing.
- **Skipped**: findings judged "nothing" or under the bar, one line each with the reason.

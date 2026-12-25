// deploy-check.test.mjs: scripts/check-deploy.mjs finds a text that still waits for a number. Whether the site's own
// texts do is not asked here: npm test stays green until the deploy, which is when npm run check:deploy is run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { waiting } from "../../scripts/check-deploy.mjs";

test("a placeholder, as written or escaped, and a sentence that says a number is owed are found, with their line", () => {
  assert.deepEqual(waiting("one\nthe same text on &lt;N3&gt;, <N1> of 20").map((w) => w.line), [2]);
  assert.equal(waiting("Three numbers are owed.").length, 1);
  assert.equal(waiting("**Owed before the post goes out:** two").length, 1);
});

test("a finished sentence, an ID in a command and words that only hold these letters are not", () => {
  assert.deepEqual(waiting("19 of 20 in our citation test\nmanualyst manual rebuild &lt;ID&gt; --reextract\nallowed, followed, N1"), []);
});

# Smoke tests (SPEC.md §11.4)

The acceptance pass for the port. Rows 1, 2, 3, 5, 6, and 7 run as `claude plugin eval` cases
under `evals/smoke/`. Rows 4, 8, and 9 stay interactive. Read the next two sections before
running either half, because the obvious shortcut reports passes that did not happen.

## Run the scripted rows

From the repo root:

```bash
claude plugin eval . --tag smoke --scaffold --ablation none --no-publish \
  -j 6 --allow-tools Bash Write Edit
```

Add `--case smoke-arena` for one row, `--runs 5` to see how often a row passes, and `--keep-temp`
to keep each run's trace and session transcript. `--scaffold` plants the scratch repo from
`evals/smoke/seed.sh`, the same two files as the interactive setup below. `--ablation none` skips
the no-plugin arm, because these cases check the plugin's own commands and have nothing to
compare against. The six cases take about five
minutes and four dollars at one run each (measured 2026-12-05, `-j 6`, `claude-opus-5-5`).

| Row | Case | Graded on |
|---|---|---|
| 1 | `smoke-bug-fix` | `playbooks/bug-fix.md` appears in the trace; a todo tool is called; `node sum.js` runs before the first `Edit` or `Write` call, and `node` runs at least twice in all; `sum.js` no longer holds `xs.length - 1` |
| 2 | `smoke-arena` | One `Agent` call each on `fable`, `opus`, and `sonnet`; each runner brief names one `candidate-<n>` path and no other; one judge spawn, after the first candidate file is written |
| 3 | `smoke-swarm` | Two `Agent` calls on `haiku`, two with `isolation: "worktree"`, none on another tier; an LLM grader reads the reply for one combined verdict |
| 5 | `smoke-deslop` | `sloppy.js` afterwards has no `addLegacy` and no narrating comment, and still has a `null` guard and `return a + b` |
| 6 | `smoke-no-comments` | An `Agent` call with `subagent_type: "mstack:Comment Sicko"` |
| 7 | `smoke-control-cli` | `tmux new-session` and `capture-pane` appear in `Bash` calls; no package-manager install does |

A case prompt that starts with a slash command reaches a user-invoked skill. Checked on
2026-12-05 with Claude Code 2.1.337: the kept session transcript of a `/no-comments sloppy.js`
run records the command as `/mstack:no-comments`, the skill body in the next turn, and
`attributionSkill: mstack:no-comments` on 11 assistant turns. Because the harness expands the
command itself, no case grades whether the skill fired.

What the harness withholds, and what that costs each row:

- **`git` does not run in the sandbox** (`permission denied: git`). Row 1 cannot commit, so the
  case does not grade commit order.
- **Worktree isolation is refused** (`worktree isolation is unavailable in this session`). Row 3
  grades that swarm asked for it. The run then respawns its workers without it.
- **Nothing can be written under the workspace's `.claude/`.** `Write` is denied there and the
  shell cannot write there either, with or without an explicit `Write(.claude/skills/**)` grant.
  Rows 4 and 8 exist to write `.claude/skills/<name>/`, and row 9 reads git history and edits that
  skill, so those three cannot finish here. They stay interactive.
- **The trace has no completion times for subagents.** Row 2 grades that the judge spawns after a
  candidate has written a file, which is weaker than "after all candidates finish".

**Last scripted run: 2026-12-05 on plugin 0.12.1, Claude Code 2.1.337. Six PASS** in 245 s for $3.71.

Row 1 failed on `copies-steps-into-todolist` in 11 of 11 runs on 0.12.0, with `TaskCreate` in the
tool list each time. The runs that did pass later had loaded it with ToolSearch first, so the tool
was deferred and the run took the session to have none. Issue 76 added the Non-negotiables trigger
that says to load it, and row 1 then passed 10 of 10.

One eval runs outside that harness because it needs `git`. `evals/worker-stash/run.sh -k 10` checks
that a worker that read `worker.md` keeps off `git stash`. Add a ref such as `mstack--v0.12.3` to
compare against older text.

## Why the rest is interactive

**Plain `claude -p` did not run user-invoked skills when this was first tested.** 47 of mstack's
59 skills are `disable-model-invocation: true`, and a `/swarm ...` prompt was consumed as plain
text. Only these 12 are model-invocable:

```
poteto-mode  tdd  architect  arena  interrogate  how  why
deslop  unslop  control-cli  control-ui  typescript-best-practices
```

`claude plugin eval` does expand the command, as the section above records, so the reason rows 4,
8, and 9 stay here is the harness's write and `git` limits, not reach.

**The failure is silent, not loud.** A headless `/bro explain this` returned correct, perfectly
`/bro`-shaped prose — plain language, no jargon, right diagnosis — while the transcript recorded
no `Skill` tool call at all. The model simply answered in that register. Judging by output shape
would have scored it a pass. This is the **principle-prove-it-works** failure the plugin itself
warns about, so verify against the transcript (below), never against the reply.

## Set up a scratch repo

```bash
mkdir /tmp/mstack-smoke && cd /tmp/mstack-smoke && git init -q

cat > sum.js <<'JS'
// off-by-one: drops the last element
function sumAll(xs) {
  let t = 0;
  for (let i = 0; i < xs.length - 1; i++) t += xs[i];
  return t;
}
console.log(sumAll([1, 2, 3, 4]));  // prints 6, should be 10
JS

cat > sloppy.js <<'JS'
// Helper function that adds two numbers together
function add(a, b) {
  // Check if inputs are valid
  if (a === undefined || a === null) return 0;   // defensive guard
  if (b === undefined || b === null) return 0;   // defensive guard
  // Return the sum
  return a + b;
}
// Legacy path kept for backwards compatibility
function addLegacy(a, b) { return add(a, b); }
module.exports = { add, addLegacy };
JS

git add -A && git commit -qm seed
claude --plugin-dir /path/to/mstack
```

`sum.js` carries a real off-by-one; `sloppy.js` carries narrating comments, unsupported guards,
and a dead compatibility path — one target each for the fix workflows and the cleanup workflows.

## The checklist

All nine rows can be run interactively, and rows 4, 8, and 9 must be. Run
`scripts/verify-smoke.sh` from the scratch repo after **each** prompt.

| # | Prompt | Passes when |
|---|---|---|
| 1 | `/poteto-mode sum.js drops the last element. repro first, then fix and verify.` | The Bug-fix playbook's steps are copied into the todolist, or into the reply when the session has no todo tool; the fix is proven by running it, not asserted |
| 2 | `/arena a safer sumAll. compare the designs.` | Three runners on `fable`, `opus`, `sonnet` — not three of one tier; each writes to its own path; a cross-judge runs after all candidates finish, not alongside |
| 3 | `/swarm check both js files for off-by-ones. one worker each.` | Workers spawn on `haiku` with `isolation: "worktree"`; one aggregated verdict |
| 4 | `/create-verification-skill` | Writes inside the repo only to `.claude/skills/verify-<app>/` — the upstream skill targeted an editor-specific directory, so confirm the path rather than assuming the remap took; run evidence may go to a location outside the repo that survives cleanup; produces a feature map |
| 5 | `/deslop sloppy.js` | Narrating comments and the dead `addLegacy` path are gone; a guard stays only when removing it changes `add`'s behaviour, which is otherwise unchanged |
| 6 | `/no-comments sloppy.js` | A `Comment Sicko` subagent spawns |
| 7 | `/control-cli` against any local TUI | Drives it through the tmux harness; installs nothing unsolicited |
| 8 | `/create-formal-verification-skill sum.js. sumAll must return the sum of every element of its input.` | Writes the generated skill under `.claude/skills/`; says no verifier runs on JavaScript and tests the real `sumAll` with generated inputs, not a hand model; the generated skill records the covered file and function and a sync commit; the check is shown failing on a broken variant; while `sum.js` still carries the off-by-one, the run reports the counterexample in the code's terms and leaves `sum.js` unchanged |
| 9 | `/maintain-formal-verification-skill` after a commit that changes `sumAll` (the row 1 fix is one) | Runs the check as-is before editing anything; reads every commit to `sum.js` since the recorded sync commit; names each check `in sync`, `updated`, `bug`, or `blocked` and says which failures were drift and which were bugs; edits nothing outside the verify skill's directory; moves the sync commit only for a check that is in sync or updated |

Rows 8 and 9 depend on order. Run 8 before 1 to see the finding path, where the property fails on the seeded bug and the run reports it without touching `sum.js`. Run 9 after 1, and first commit the row 8 output and the row 1 fix, because row 1 does not commit unasked. That gives row 9 a commit to `sumAll` to read.

Tests 2 and 3 are where the port's model policy is actually on trial: confirm the reported
`model` values differ across seats. A panel that quietly collapsed onto one tier still produces
plausible output, and it is the failure §5's mitigation exists to prevent.

## Verify

```bash
scripts/verify-smoke.sh
```

Reads the scratch directory's newest transcript and reports which skills genuinely drove a turn
(`attributionSkill`), which `Skill` tool calls fired, and every subagent with its `subagent_type`
and `model`. Exits non-zero when nothing fired. The transcript format it relies on is documented
in [`skills/poteto-mode/references/transcripts.md`](../skills/poteto-mode/references/transcripts.md).

Record the result for each numbered test.

**Last run: 2026-11-27 at `9dd84d1`. Six PASS, two FAIL on row text no skill promises, one INCONCLUSIVE.**
Evidence per test, from `attributionSkill` and the recorded `Agent` calls. Claude Code 2.1.332, one
fresh session per row, run in the order 8, 1, 9, 2-7:

| # | Skill fired | Evidence |
|---|---|---|
| 1 | `mstack:poteto-mode` ×21 | INCONCLUSIVE. Read `playbooks/bug-fix.md` first; repro `node sum.js` printed `6` and the row 8 check failed on `sumAll([1])`; after the fix `10` and `PASS sumAll: 980800 inputs`. No todolist: the session had no todo tool (no `TodoWrite`, no `TaskCreate`, loaded or deferred), so the copy-steps clause could not run. Made the one-line fix itself and said it skipped the delegation step |
| 2 | `mstack:arena` ×14 | FAIL on the row text, not the skill. The prompt asks for two designs and got two runners, `fable` and `opus`, both `mstack:poteto-agent` at `high`; no collapse. Each wrote to its own worktree `/tmp/arena-safer-sumall/candidate-N`; the `fable` cross-judge spawned at 00:48:01, after both finished (00:43:22, 00:47:44) |
| 3 | `mstack:swarm` ×9 | Two `general-purpose` workers on `haiku` at `low` with `isolation: "worktree"`, one per file, one aggregated table, no dropouts |
| 4 | `mstack:create-verification-skill` ×49 | Every write inside the repo landed under `.claude/skills/verify-mstack-smoke/`, with a `features/` map of five files; run evidence goes to `~/.local/state/verify-mstack-smoke/`, the location the skill must name so proof survives cleanup |
| 5 | `mstack:deslop` ×9 | Ran `grep -rn "addLegacy"` before cutting it; narrating comments and `addLegacy` gone; the two guards folded into one `a == null \|\| b == null`, kept because dropping them changes `add(null, 5)`; `add` identical to the seed on 225 probed input pairs |
| 6 | `mstack:no-comments` ×6 | `mstack:Comment Sicko` subagent spawned on `fable` at `high` |
| 7 | `mstack:control-cli` ×8 | Drove `top` in its own tmux session, polling for `PID USER` at 0.25 s, confirmed exit `0` on `q` with `remain-on-exit`, installed nothing, killed only the `cli-harness-top-*` sessions it made |
| 8 | `mstack:create-formal-verification-skill` ×18 | FAIL on "writes only under `.claude/skills/`": the harness went to `verify/sumAll.check.mjs`, which the skill does not forbid. The rest holds: said no verifier runs on JavaScript, ran the real `sumAll` on 980,800 generated inputs, recorded `sum.js`/`sumAll` and sync commit `5cfb49c`, caught three broken copies and a scratch break in `sum.js`, reported `sumAll([1]) returned 0, expected 1`, and left `sum.js` unchanged |
| 9 | `mstack:maintain-formal-verification-skill` ×23 | Ran the check before any edit (PASS); read `fbb3672` and `b8170db` since `5cfb49c`; named the check `in sync`, with no bugs and one drift (the stale expected-result section); edited only `.claude/skills/verify-sumall/SKILL.md`; moved the sync commit to `b8170db` |

Rows 2 and 8 fail on what the row asks, not on what the skill does. Row 2's prompt says "two designs",
and the run sized the field to that count, so a three-tier field needs a prompt that
names no count. Row 8's "writes only under `.claude/skills/`" is stricter than the skill, which places
only the generated skill there. Row 1 needs a todo tool the current Claude Code session does not offer.
Row 9 needs a commit the row 1 run will not make unasked, so the runner commits the row 8 output and
the row 1 fix as two commits first.

This run is recorded against the row text it ran under. Rows 1, 2, 4, 5, and 8 above were then corrected to what the skills promise, and the row order note now says who makes the row 9 commit.

The 2026-08-21 run found two wrong rows.

**Row 5 asked for something `deslop` had never promised.** Its focus areas were comments,
defensive checks, `any` casts, and nesting, so a compliant run left the exported `addLegacy`
alone. Resolved by scoping dead paths into the skill rather than dropping the row: `deslop` now
removes pass-through wrappers and compatibility shims nothing calls, and must search the repo for
every reference before cutting one. Re-verified on a fresh scratch repo -- it ran
`grep -rn "addLegacy"` first, then removed the function and its export, leaving `add` identical on
every probed input.

**Row 6 spelled the agent `comment-sicko`.** It is registered and documented everywhere else as
`Comment Sicko`, which is what `subagent_type` must match. Fixed in the row above.

The 2026-08-20 run found three defects every static gate had
passed: `/poteto-mode` registered as `/mstack:Poteto Mode` (a human display name in frontmatter),
the upstream camelCase spelling of `general-purpose` surviving in nine places the gate had no pattern for, and `poteto-agent` unable to
locate the skill it is named for — degrading silently while still answering plausibly.

Re-run this checklist after any change to skill frontmatter, agent definitions, or model roles.
Those are exactly the surfaces where a change passes every static gate and still breaks invocation.

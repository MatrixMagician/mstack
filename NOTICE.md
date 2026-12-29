# NOTICE

mstack is a port of two Cursor plugins to Claude Code. It is a new lineage, not a fork:
the upstream `pstack` lives inside the `cursor/plugins` monorepo, and this port also merges
content from a second plugin, which a fork cannot represent cleanly.

## Provenance

| Component | Upstream | Copyright | Licence |
|---|---|---|---|
| Everything except the four skills below | [`cursor/plugins`](https://github.com/cursor/plugins) — `pstack/` at `aa9d1dfe` (v0.15.51), by Lauren Tan ([poteto](https://x.com/poteto)) | © 2026 Lauren Tan | MIT — [`LICENSE`](./LICENSE) |
| `skills/deslop/`, `skills/control-cli/`, `skills/control-ui/` | [`cursor/plugins`](https://github.com/cursor/plugins) — `cursor-team-kit/skills/` | © 2026 Cursor | MIT — [`LICENSES/cursor-team-kit.LICENSE`](./LICENSES/cursor-team-kit.LICENSE) |
| Port modifications | this repository | © 2026 Oliver H. | MIT — [`LICENSE`](./LICENSE) |

The upstream history is preserved: this repository was created with `git-filter-repo` over a
full clone of `cursor/plugins`, so `git log` retains the original authorship of every file it
extracted. Because filter-repo rewrites SHAs, upstream commits cannot be cherry-picked by hash;
later upstream improvements are ported by diffing files.

## Modifications

- **Claude models only.** Every non-Anthropic model slug is removed rather than stubbed. Roles
  name Claude Code tier aliases (`fable`, `opus`, `sonnet`, `haiku`), which track the current
  release, so the upstream model-setup skill has no reason to exist and was deleted.
- **Panels manufacture their own independence.** Upstream's review panels assumed decorrelated
  blind spots across labs. A Claude-only panel cannot, so each panel section now spreads seats
  across tiers, varies reasoning effort, and leans harder on persona and rubric differentiation.
  Arena's "different model family from the parent" became "different tier, independent context".
  This is an accepted loss, not a claimed equivalence.
- **Claude Code harness.** `.claude-plugin/` manifest; `.claude/skills/` paths; `AskUserQuestion`
  in place of `AskQuestion`; MCP servers enumerated from the session tool list; skill authoring
  routed to Claude Code's `skill-creator` / `plugin-dev`.
- **Execution model.** Cursor cloud agents became background subagents with `isolation: "worktree"`
  for bounded fan-out, and dispatched background sessions for long-lived per-PR owners. Upstream's
  cloud/local partitioning prose is deleted outright: every agent is local and reads transcripts,
  simulators, and local auth directly. Outside a git repo, where the harness refuses worktree
  isolation, `swarm` and the feature playbook fall back to an exclusive `/tmp` directory per agent,
  as `arena` already did.
- **Vendored, not depended on.** `deslop`, `control-cli`, and `control-ui` are copied in from
  `cursor-team-kit` so no cross-plugin install is required. Invocation names are unchanged.
- **Review-bot triage generalised.** The Bugbot-specific reference and the PR watcher's detection
  logic now apply to whatever review bot a repo runs, with `claude-code-action` as the worked
  example.
- **Sticky mode is a hook.** Upstream's `mode`, `icon`, `color`, and `reminder` frontmatter are Cursor
  sticky-mode keys that Claude Code ignores. `hooks/hooks.json` registers a `SessionStart` hook that
  injects `hooks/session-start-context.md` at startup, on resume, after `/clear`, and after compaction, routing
  non-trivial work into `mstack:poteto-mode`. The skills that block names are model-invocable so the
  Skill tool can reach them; the `principle-*` leaves stay user-invoked only. The approach follows
  [michael-denyer/pstack-claude](https://github.com/michael-denyer/pstack-claude) (MIT).
- **Install lock for the `watch-pr` tools (issues 95 and 98).** `bootstrap.ts` holds a lock while it
  installs, so copies that start together no longer break each other's install. Copies that waited on a
  failed install report it and do not repeat it. Upstream's file has no lock.
- **Two rules ahead of upstream (issue 93).** The bug-fix playbook fixes every site of the same fault, and
  a started agent sends an `ask` review finding up to the operator. Upstream has open, unmerged PRs for
  both (1237, 1503). The first sentence is close to 1237, and the second rule is written for this port.
  Both are pinned in `skill-rules.test.mjs`. On upstream PR 1237's stock task, Opus fixed every graded
  site in 0 of 6 runs without the first rule and 6 of 6 with it. Haiku edited code for an undecided
  security finding in 7 of 15 runs without the second rule and 0 of 15 with it. Upstream PR 1513 tells
  agents to wait for subagents in headless runs. Its text had no effect here (0 of 5), so guide page 07
  names the Claude Code setting that removes the time limit. The pin stays at `aa9d1dfe`.
- **Superseded failures ahead of upstream (issue 92).** `watch-pr` keeps waiting when a check has failed,
  another is pending, and GitHub reports the head commit as `PENDING`, because GitHub then no longer
  counts the failure. Upstream has an open, unmerged PR for this (1244). The condition is the same as
  upstream's. The tests are written for this port and also hold that a failure GitHub still counts
  stops the watcher. The pin stays at `aa9d1dfe`.
- **Four short rules ahead of upstream (issue 86).** Workers never run `git stash`, because worktrees share
  it. `principle-prove-it-works` does not count empty output as a pass. The formal verification skill
  breaks each guard alone. `teach` quotes Mermaid flowchart labels. Upstream has open, unmerged PRs with
  these ideas (1363, 383, 1221, 1350). The guards sentence is reworded from 1221. The rest is written for
  this port. The rules add no new principle and are pinned in `skill-rules.test.mjs`. On Haiku, 10 of 30
  workers kept off `git stash` without the rule and 30 of 30 with it (PRs 89 and 91). The other three showed
  no clear effect, so their text is short. `evals/worker-stash/run.sh` reruns the stash comparison.
- **Four text fixes ahead of upstream (issue 81).** The PTY example in `control-cli` reads the reply, its
  tmux examples keep the output of a command that crashes, and `NODE_OPTIONS` reaches the command when
  a tmux server is already running. `/no-comments`, Comment Sicko, and `/deslop` diff against the merge
  base. Hillclimb logs each attempt in the columns that `log.sh` accepts. Upstream has open, unmerged
  PRs for these (839, 884, 886, 1294, 1534), none of which covers `/deslop`. The text here is written
  for this port.
- **Four script fixes ahead of upstream (issue 80).** `watch-pr` ends its walk when two PRs target each
  other's branches. In single and stack mode it waits while GitHub computes mergeability, and it
  reports a branch behind its base as a blocker, exit 6. It reports a `gh` that cannot start as a
  `status-query` blocker, exit 7, with no retries. `worktree-audit.sh` counts ignored files that are
  not known build output and gives a merged worktree that holds any the `verify-ignored` bucket.
  Upstream has open, unmerged PRs for each (816, 848, 856, 820, 770). The code here is written for
  this port. It differs from 856, which waits on a behind branch until timeout, and from 770, which
  holds every ignored path. The pin stays at `aa9d1dfe`.
- **Synced to upstream `aa9d1dfe` (v0.15.51, issue 72).** The pin in the table moves from `9e278fe`
  to `aa9d1dfe`. `/no-prose` is new. It audits agent-facing markdown, replaces enforceable rules with
  code, types, lints, or tests, and prunes what is left by blinded ablation. It runs only when the
  operator types it. Its inventory names `.claude/rules/**`, `.claude/skills/**`, and a plugin's
  `skills/**`, and its judge runs on a different tier. The Eval playbook takes upstream's controls:
  preregistration, a paired control arm, a negative-control task, ablation, deterministic checks
  before a judge, swapped-order pairwise judging, a baseline pilot, repeat trials, and a contamination
  audit of the transcripts. It keeps mstack's tier rule for the judge and its transcript path.
  `skill-rules.test.mjs` pins both. `poteto-help` gains the `/reframe` and `/no-prose` recipes. Not
  ported: `4d5593ed` and `eb55343a`, which add Lean 4 proof compilation to `statechart` and tighten
  its prose, and the vendor rule for the judge.
- **Follow-ups from the `9e278fe` sync (issue 67).** `how` spawns its `Explore` subagent on the
  `judgment and prose` line, default `fable`. When a session has no todo tool, `poteto-mode` keeps the
  playbook steps in the reply, as upstream's Claude Code adapter does. The README playbook table,
  guide page 04, SPEC.md, and the smoke tests match the synced skills.
- **The todolist copy binds (issue 76).** `poteto-mode` carries a Non-negotiables trigger that
  upstream does not: a matched playbook's steps go into the todolist before the first tool call
  that works the task, and a deferred todo tool is loaded with ToolSearch first. Without it the
  `smoke-bug-fix` case never saw a todo call in 11 runs. With it, 10 of 10. The same hint in the
  Playbooks paragraph alone scored 0 of 10. `skill-rules.test.mjs` pins the sentence.
- **Program routing ahead of upstream.** `poteto-mode` checks scale before it matches a playbook. A
  program is one goal that the agent breaks into many PRs, across many packages or over several
  days. It routes to `figure-it-out` even when a narrower playbook fits. Upstream's sentence names
  that route last. On `evals/program-routing`, upstream's sentence opened `figure-it-out` first in
  0 of 10 runs and a narrower playbook in 8. The sentence here opened `figure-it-out` first in 10 of
  10. `skill-rules.test.mjs` pins the sentence so a sync cannot drop it.
- **Synced to upstream `9e278fe` (v0.15.48).** The pin in the table moves from `101b274` to `9e278fe`.
  Every `pstack/` commit in that range is ported in a bullet below or listed here as not ported. The
  `101b274` to `c742dd6` range also had a line check in issues 49 and 55. `/reframe` is new. It
  teaches the expert words for what the operator is building, borrows terms from neighboring fields,
  and rewrites the operator's description with them. It runs only when the operator types it. Not
  ported from `c742dd6` to `9e278fe`: the Gemini panel seat, every model-slug default and the
  Opus-first routing, `statechart` and its Windows fix, `setup-pstack`, the benny automations, and
  upstream's own Claude Code adapter doc, `docs/harness/claude-code.md`.
- **Shorter playbooks, `worker.md`, and no Orchestrate from upstream `2f87c85` (v0.15.43).**
  `poteto-mode` takes upstream's short trigger list, Subagents lead, reply paragraph, and playbook
  list, and loses its Comments section. `worker.md` is new. It gives every started agent the
  operator's rules, and `poteto-mode` makes its absolute path the first line of every kickoff. The
  Orchestrate playbook is deleted, and program-scale work routes to `figure-it-out` (ADR 0004, which
  supersedes ADR 0003). `opening-a-pr` is three paragraphs plus the rule to stop live agents,
  `babysit` is six rules, and `multi-phase-plan` is five steps that never run `check-plan.mjs`, so
  the script and its test are deleted. `reflect` is one file with no subagents. `architect` is a
  short brief that sends a large design to `arena`. Both lose their reference files and their role
  lines. `arena` states its runner and cross-judge steps in fewer words and keeps its tier rules.
- **Not ported from upstream `2f87c85`: the model routing.** The Opus-first defaults, the Fable
  exception, the xhigh cap, the `-fast` slug rule, the `# defaults: 3` marker, the second opinion
  from another vendor, and the model pin in `poteto-agent` stay out. mstack's routing is tier
  aliases that it owns, so it keeps its Effort by tier table, the `.claude/rules/mstack-models.md`
  override, its tier defaults, and its tier rules for panels and the cross-judge. `setup-pstack` and
  the guide section on running many projects are not ported either.
- **Shorter leaf texts from upstream `2f87c85` (v0.15.43).** Fourteen principle leaves, `unslop`, and
  `technical-writing` take upstream's shorter bodies. Upstream cut some rules along with the longer text,
  such as the persisted-state rule in `principle-fix-root-causes`, and the port takes those cuts.
  `unslop` keeps its rule numbers, so a retired rule leaves a gap and rule 14 is still the colon
  rule. The frontmatter and the two port-local paragraphs in `principle-prove-it-works` stay as this
  port has them.
- **One-file `why` and `how` from upstream `bf0c7cd` (v0.15.42).** `why` is one short file. It
  answers from the commits and PR discussions behind the code, cites what the authors wrote, and
  says what the record does not answer. `how` starts one `Explore` subagent, which has no edit
  tools, in place of upstream's read-only `generalPurpose` spawn. Both skills lose their reference
  files and their role lines. `poteto-mode` no longer routes to `how`, and its playbooks,
  `architect`, `no-comments`, and the Comment Sicko agent trace the code. `sharpen`'s rewrite asks
  the agent to prototype any choice an experiment can settle, and `teach` and `blast-radius` stop
  pointing at parts `why` lost. `recall` starts one `general-purpose` investigator per source, which
  keeps MCP access. `how` and `why` stay model-invocable so that the SessionStart hook can reach
  them. Upstream makes them user-invoked only. Not ported: the new default model slugs and the
  vendor rule for the cross-judge (mstack keeps its tier table and its tier rule), the `statechart`
  fixes, `setup-pstack`, and the setup page of the guide.
- **Guide wording and the plan playbook rule from upstream `c742dd6` (v0.15.36).** Guide pages 02 to
  10 take the plain wording of upstream `019a6a2`. The plan playbook states when to pick
  Autopilot-full and when to pick Autopilot-stack. It pointed at a paragraph that the `ab1f702` port
  removed. Not ported: the `/statechart` and `/ketchup-video` sections of the guide.
- **Two script fixes ahead of upstream.** `watch-pr` no longer attaches a fork PR to the watched stack
  as a child. Its `--pretty` output removes CSI sequences and control characters from review comment
  text, failed check text, and query failure details, and it turns a tab or a carriage return into a
  space. Text inside other escape sequences stays visible as plain text. `log.sh` in
  `show-me-your-work` writes to a log path that starts with a dash. Upstream has open, unmerged PRs
  for the fork child, the review comment text, and the dash path. The code here is written for this
  port.
- **Three missed fixes from upstream `c742dd6` (v0.15.36).** A line check of upstream's `101b274` to
  `c742dd6` range found three merged fixes that the earlier ports skipped. `ketchup` lists every item
  that waits on the user and never cuts an item to fit a word count. `reflect` never edits a skill
  under `plugins/cache/` and copies the skill to `.claude/skills/` first. `typescript-best-practices`
  makes a brand with a type guard, not with `as`. The `101b274` pin below then marked the last
  full sync.
- **Agentic Orchestrate from upstream `c742dd6` (v0.15.36).** The playbook runs on the coordinator's own
  tools and `scripts/orch/` is deleted, as upstream did (ADR 0003). Verifiers differ by tier, not
  family, and workers use worktree isolation in place of cloud VMs.
- **Skill updates from upstream `ab1f702` (v0.15.35).** `poteto-mode` restates the goal and chains
  model fallbacks. The autopilot playbooks block a PR only on a shown problem, push each finished
  unit, and give wording-only changes no verifier. `interrogate` keeps only findings a rerun proves and
  loses its four reference files. `arena` drops or replaces a rejected seat and may skip the judge.
  Autopilot-stack is Autopilot-full without the merge, and a PR stacks only on a PR it builds on.
  Not ported: the cross-judge family rule (every Claude Code model is one family, so mstack keeps
  its tier rule), `ketchup-video`, and `setup-pstack`.
- **Formal verification from upstream `9f844cd` (v0.15.35).** `create-formal-verification-skill` and
  `maintain-formal-verification-skill` are new, with the `poteto-help`, guide, `sharpen`, and `swarm`
  edits that came with them. Not ported: `statechart` (it needs a TLA+ toolchain fetched at run time),
  `ketchup-video`, `make-bot-ui`, `setup-pstack`, and the `/statechart` pointer in the generated verify
  skill.
- **Script fixes from upstream `9f844cd` (v0.15.35).** Four `poteto-mode` script fixes arrive without
  a full sync. `watch-pr` ignores fork heads when it orders a stack and caps each poll sleep at the
  remaining deadline. `orch` prefers a branch's sole open PR over its closed history. `check-plan`
  matches code-span delimiters of equal length. The `101b274` pin below then marked the last
  full sync.
- **Synced to upstream `101b274`.** Upstream's v0.15.16 to v0.15.25 work arrives. Three skills
  (`ketchup`, `in-your-own-words`, `sharpen`) are new. `poteto-mode` runs in the chat that receives
  it and `poteto-agent` is a delegate wrapper. Subagent effort matches the job. Four principles are
  restated as reasoning, and `why`, `how`, `interrogate`, `arena`, and `reflect` are distilled.
  `watch-pr` paginates review threads, `worktree-audit` checks MERGED against the default branch,
  and `check-plan` respects fenced code blocks. Upstream's Claude Code and Codex packaging, the
  generated harness trees, and the Grok-only agent rename are not ported.
- **Synced to upstream `df58112`.** Upstream's v0.15.6 to v0.15.15 work arrives. Two skills
  (`correct`, `benchmark-checklist`) and one principle (`explain-the-number`) are new, and
  `poteto-help` is rewritten for Claude Code. It points at this repo, describes the SessionStart
  hook in place of Custom Modes, and has no setup skill to send users to. Subagents are fresh by
  default, the autopilot tick runs as `/loop 1h` with no armed goal, `architect` screens designs
  against an agent contributor, and perf work orders fixes by the performance mantras. The model
  slug changes, `setup-pstack`, `make-bot-ui`, the built-in PR tool rule, and the guide sections
  on platform-only features are not ported.
- **Synced to upstream `12d587d`.** Upstream's v0.15.5 rule-conflict fixes arrive. Autopilot owners
  babysit their own PRs and publish their own rebases with `--force-with-lease`. Every routed skill
  reads its named line in `.claude/rules/mstack-models.md` the same way, and the decision-log audit
  is append-only with per-run `start` rows. The cross-lab family fallback, the `setup-pstack`
  retired-role cleanup are not ported, and the plan lane check already read `swarm workers`.
- **Synced to upstream `b0b9c7a`.** Upstream's v0.15.4 passes arrive: verification rounds that start
  at the code-ready head, a `children.tsv` stuck-agent audit, and quiet audit ticks in the autopilots
  and the multi-phase plan. The patch-id rule gains a noise test for test, doc, and lint-only drift,
  swarm briefs pin SHAs and method, and the two cuts of instructions current models follow unaided are
  taken. `log.sh` appends its header rather than truncating. The `setup-pstack` budget ask and the
  model slug bumps are not ported.
- **Synced to upstream `f5bdd68`.** Upstream's v0.15.0 punctuation, evidence-label, and
  operator-neutral pronoun passes, merged the same way.
- **Synced to upstream `e8d856f`.** Two principle leaves arrive (`attack-the-premise`,
  `test-behavior-not-implementation`). `how` loses its Critique Mode with upstream, so the panel
  note above no longer applies to it; adversarial architecture review lives in `interrogate`. The
  stack playbooks are forge-neutral through `gh`, and Graphite stays only in `orchestrate` and the
  `orch` script. The multi-phase plan skeleton translates upstream's `/goal` to standing orders plus
  the todolist, trunk re-reads to the installed plugin, cloud VMs per lane to worktrees, and the lane
  model to the `swarm workers` alias. Upstream's model slug bumps are not ported; roles keep tier aliases.
- **Worktree audit hardened.** `skills/poteto-mode/scripts/worktree-audit.sh` and its test are
  taken from [michael-denyer/pstack-claude](https://github.com/michael-denyer/pstack-claude) (MIT),
  a sibling port: it scans every `~/.claude/projects/` directory rather than one slug, warns when
  `jq` or `rg` is missing instead of silently blanking columns, never labels a worktree safe on
  unknown facts, and runs on GNU coreutils.
- **Dropped.** The benny automation pack (no Claude Code counterpart for Cursor's Slack-triggered
  automations) and the model-setup skill.

Skill invocation names (`/poteto-mode`, `/arena`, `/deslop`, …) are deliberately unchanged from
upstream, and the `poteto` name is retained wherever it refers to the author's style or persona.

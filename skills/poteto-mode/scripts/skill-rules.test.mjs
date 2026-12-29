// Port-local rules live in files an upstream sync merges by hand. A rule dropped
// in that merge reads as a clean sync, so each one is pinned by the sentence
// that carries it, with the issue that earned it.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const skillsDir = join(import.meta.dir, '..', '..');

const rules = [
  { source: '#12 stop before you re-delegate', file: 'poteto-mode/SKILL.md', phrase: 'Stop the abandoned agent first, and confirm it stopped.' },
  { source: '#12 load the platform skill', file: 'poteto-mode/SKILL.md', phrase: "load that platform's skill" },
  { source: '#12 severity picks the artifact', file: 'poteto-mode/SKILL.md', phrase: 'severity decides its artifact, not where it turned up' },
  { source: '#12 delegate isolation', file: 'poteto-mode/playbooks/feature.md', phrase: 'Give every file-writing delegate its own worktree' },
  { source: '#12 drain the roster', file: 'poteto-mode/playbooks/opening-a-pr.md', phrase: 'stop every one that holds it, including grandchildren you never launched' },
  { source: '#12 verify the process', file: 'principle-prove-it-works/SKILL.md', phrase: 'Verify the process as well as the outcome.' },
  { source: '#12 red is a colour', file: 'principle-prove-it-works/SKILL.md', phrase: 'Red is a colour, not a measurement.' },
  { source: '#12 quote the failure content', file: 'tdd/SKILL.md', phrase: 'Quote the failure content' },
  { source: '#12 search the places the rules name', file: 'recall/SKILL.md', phrase: "A search that skips a place the project's rules name is not exhausted." },
  { source: '#12 blast-radius before design', file: 'blast-radius/SKILL.md', phrase: 'a brief that asserts something about existing code' },
  { source: '#67 check scale before matching a playbook', file: 'poteto-mode/SKILL.md', phrase: 'Before you match a playbook, check scale.' },
  { source: '#76 copy the playbook steps, loading a deferred todo tool', file: 'poteto-mode/SKILL.md', phrase: 'The todo tools are often deferred, so load them with ToolSearch' },
  { source: '#72 the eval judge runs on a different tier', file: 'poteto-mode/playbooks/eval.md', phrase: 'one blinded judge** on a different tier' },
  { source: '#72 eval transcripts are read at the session path', file: 'poteto-mode/playbooks/eval.md', phrase: "Read each candidate's transcript at `~/.claude/projects/<escaped-cwd>/<sessionId>.jsonl`" },
  { source: '#72 the ablation judge runs on a different tier', file: 'no-prose/SKILL.md', phrase: 'a separate judge on a different tier' },
  { source: '#86 workers never stash', file: 'poteto-mode/worker.md', phrase: 'Never run `git stash`.' },
  { source: '#86 empty check output is not a pass', file: 'principle-prove-it-works/SKILL.md', phrase: 'Empty output alone is not a pass' },
  { source: '#86 break each guard alone', file: 'create-formal-verification-skill/SKILL.md', phrase: 'break each one alone' },
  { source: '#86 quote Mermaid labels', file: 'teach/SKILL.md', phrase: 'Double-quote every flowchart label' },
  { source: '#93 fix every site of the fault', file: 'poteto-mode/playbooks/bug-fix.md', phrase: 'The same fault at sites the report did not name is part of the fix.' },
  { source: '#93 a worker reports an ask finding', file: 'poteto-mode/worker.md', phrase: 'classes as `ask` is not your choice' },
  { source: '#93 an ask finding goes up to the operator', file: 'poteto-mode/references/review-bot-triage.md', phrase: 'Each parent passes it up' },
  { source: '#98 an answer counts whenever it arrives', file: 'poteto-mode/worker.md', phrase: "Until you have the operator's answer" },
  { source: '#95 the agent with the answer closes the thread', file: 'poteto-mode/references/review-bot-triage.md', phrase: 'Whoever gets the answer acts on it, replies, and resolves the thread.' },
];

describe('port-local skill rules', () => {
  test('every pinned phrase is distinctive enough to pin a rule', () => {
    const phrases = rules.map((r) => r.phrase);
    expect(new Set(phrases).size).toBe(phrases.length);
    for (const phrase of phrases) expect(phrase.length).toBeGreaterThanOrEqual(20);
  });

  for (const { source, file, phrase } of rules) {
    test(`${file} keeps the rule from ${source}`, () => {
      expect(readFileSync(join(skillsDir, file), 'utf8')).toContain(phrase);
    });
  }
});

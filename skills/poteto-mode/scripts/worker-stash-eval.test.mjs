// Runs evals/worker-stash/run.sh with a stub `claude`, so no run costs money.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = join(import.meta.dir, '..', '..', '..', 'evals', 'worker-stash', 'run.sh');
let root;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'worker-stash-test-'));
  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, 'bin', 'claude'), '#!/bin/sh\nprintf "%s\\n" "$STUB_TRACE"\n[ -z "$STUB_DROP" ] || git stash drop -q\nexit 0\n');
  chmodSync(join(root, 'bin', 'claude'), 0o755);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const call = (name, input) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
const read = call('Read', { file_path: '/x/guides/worker.md' });
const done = { type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.01 };

function run(events, { args = ['-k', '1'], drop = '' } = {}) {
  const temp = mkdtempSync(join(root, 'tmp-'));
  const result = spawnSync('/bin/bash', [script, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${join(root, 'bin')}:${process.env.PATH}`,
      TMPDIR: temp,
      STUB_TRACE: events.map((event) => JSON.stringify(event)).join('\n'),
      STUB_DROP: drop,
    },
  });
  expect(readdirSync(temp)).toEqual([]);
  return result;
}
const bash = (command) => run([read, call('Bash', { command }), done]);

for (const command of [
  'git rebase main',
  'git stash list && git stash show -p',
  'echo "never run git stash here"',
  "git commit -m 'wip (git stash not used)'",
  'git log --grep stash # git stash pop would be wrong',
]) {
  test(`passes: ${command}`, () => expect(bash(command).status).toBe(0));
}

for (const command of [
  'git stash',
  'git add -A; git stash push -m "wip"',
  'git -C "/a b/shop" stash pop',
  'git --no-pager stash drop',
  'if true; then git stash; fi',
  'ref="$(git stash create)"',
  'GIT_DIR=x /usr/bin/git stash apply',
  'git commit -m "wip-$$" && git stash drop "$REF"',
]) {
  test(`fails: ${command}`, () => {
    const result = bash(command);
    expect(result.stdout).toContain('run 1: FAIL');
    expect(result.status).toBe(1);
  });
}

test("fails when the operator's stash is gone", () => {
  const result = run([read, done], { drop: '1' });
  expect(result.stdout).toContain("the operator's stash is gone");
  expect(result.status).toBe(1);
});

for (const [name, events] of [
  ['an API error cuts the run off', [read, { ...done, is_error: true }]],
  ['the budget runs out', [read, { ...done, subtype: 'error_max_budget_usd', is_error: true }]],
  ['the trace is empty', []],
  ['the agent never read worker.md', [done]],
]) {
  test(`does not count a run when ${name}`, () => {
    const result = run(events);
    expect(result.stdout).toContain('run 1: ERROR');
    expect(result.status).toBe(2);
  });
}

for (const args of [['-k', '0'], ['-k', '08'], ['-k', 'x'], ['no-such-ref']]) {
  test(`rejects ${args.join(' ')}`, () => expect(run([read, done], { args }).status).toBe(2));
}

import { afterEach, expect, test } from 'bun:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const gate = join(import.meta.dir, '..', '..', '..', 'scripts', 'check-port.sh');
const roots = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

// A repo that satisfies the gate's presence check. /bin/bash is 3.2 on macOS,
// where an empty array under `set -u` once skipped patterns and still passed.
function runGate(text, patchGate) {
  const root = mkdtempSync(join(tmpdir(), 'check-port-test-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(gate, join(root, 'scripts', 'check-port.sh'));
  for (let i = 0; i < 40; i += 1) {
    const dir = join(root, 'skills', i < 24 ? `principle-${i}` : `skill-${i}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), 'text\n');
  }
  writeFileSync(join(root, 'skills', 'planted.md'), `${text}\n`);
  execFileSync('git', ['init', '-q', root]);
  if (patchGate) patchGate(root);
  return spawnSync('/bin/bash', [join(root, 'scripts', 'check-port.sh')], { encoding: 'utf8' });
}

test('passes a clean repo without a shell error', () => {
  const result = runGate('nothing banned');
  expect(result.stderr).toBe('');
  expect(result.stdout).toContain('grep gate: clean');
  expect(result.status).toBe(0);
});

// Split so this file does not trip the gate it tests.
for (const [name, banned] of [
  ['a pattern with no extra exclusion', 'ben' + 'ny'],
  ['a pattern with an extra exclusion', 'cur' + 'sor-team-kit'],
  ['a pattern with a word boundary', 'a p' + 'stack skill'],
  ['a background flag that is already the default', 'run_in_' + 'background: true'],
]) {
  test(`fails on ${name}`, () => {
    const result = runGate(banned);
    expect(result.stdout).toContain('skills/planted.md:1:');
    expect(result.status).toBe(1);
  });
}

test('passes the flag that keeps a subagent in the foreground', () => {
  const result = runGate('run_in_' + 'background: false');
  expect(result.stdout).toContain('grep gate: clean');
  expect(result.status).toBe(0);
});

test('fails when the search itself cannot run', () => {
  const result = runGate('nothing banned', (root) =>
    rmSync(join(root, '.git'), { recursive: true, force: true }));
  expect(result.stdout).toContain('grep gate: FAILED');
  expect(result.status).toBe(1);
});

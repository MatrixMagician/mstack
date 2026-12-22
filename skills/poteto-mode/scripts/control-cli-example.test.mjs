import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const skill = readFileSync(join(import.meta.dir, '..', '..', 'control-cli', 'SKILL.md'), 'utf8');
const example = /```python\n([\s\S]*?)```/.exec(skill)[1];

// Runs the skill's PTY example as written, with only its placeholders filled.
function runExample(program) {
  const source = example
    .replace('["<command>", "<arg>"]', JSON.stringify(['sh', '-c', program]))
    .replace('<ready text>', 'READY')
    .replace('<reply text>', 'commands:');
  return spawnSync('python3', ['-c', source], { encoding: 'utf8', timeout: 10_000 });
}

test('the PTY example captures a reply that arrives late', () => {
  const result = runExample('printf READY; read line; sleep 1; echo "commands: $line"; sleep 5');
  expect(result.stdout).toContain('commands: help');
  expect(result.status).toBe(0);
});

test('the PTY example shows the output of a CLI that crashes before it replies', () => {
  const result = runExample('printf READY; read line; echo boom; exit 1');
  expect(result.stdout).toContain('boom');
  expect(result.status).not.toBe(0);
});

test('the PTY example lets a wrapper stop its own child', () => {
  const result = runExample(
    'sleep 30 & child=$!; trap "kill $child; exit" TERM; echo "child=$child"; printf READY; read line; echo "commands: $line"; wait');
  const child = Number(/child=(\d+)/.exec(result.stdout)[1]);
  let orphaned = true;
  try {
    process.kill(child, 'SIGKILL');
  } catch {
    orphaned = false;
  }
  expect(orphaned).toBe(false);
});

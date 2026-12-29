import { afterEach, beforeEach, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

let scripts;

beforeEach(() => {
  scripts = join(mkdtempSync(join(tmpdir(), 'poteto-tools-')), 'scripts');
  cpSync(import.meta.dir, scripts, {
    recursive: true,
    filter: (path) => basename(path) !== 'node_modules',
  });
});

afterEach(() => rmSync(join(scripts, '..'), { recursive: true, force: true }));

const start = () =>
  Bun.spawn([process.execPath, join(scripts, 'watch-pr', 'watch-pr'), '--help'], {
    stdout: 'pipe',
    stderr: 'pipe',
  });

const finish = async (copy) => ({
  exitCode: await copy.exited,
  stderr: await new Response(copy.stderr).text(),
  showsHelp: (await new Response(copy.stdout).text()).includes('--status-only'),
});

const works = { exitCode: 0, stderr: '', showsHelp: true };

const startTogether = (count) =>
  Promise.all(Array.from({ length: count }, () => finish(start())));

test('copies that start together before the install all work', async () => {
  expect(await startTogether(8)).toEqual(Array(8).fill(works));
}, 30_000);

test('copies that start together over an outdated install all work', async () => {
  expect(await finish(start())).toEqual(works);
  writeFileSync(join(scripts, 'node_modules', '.poteto-mode-tools-install-key'), 'outdated\n');
  rmSync(join(scripts, 'node_modules', 'typescript'), { recursive: true });
  expect(await startTogether(8)).toEqual(Array(8).fill(works));
}, 30_000);

test('a copy killed while it installs does not block the next one', async () => {
  const killed = start();
  while (!existsSync(join(scripts, 'node_modules', 'commander'))) await Bun.sleep(1);
  killed.kill('SIGKILL');
  await killed.exited;
  expect(await finish(start())).toEqual(works);
}, 30_000);

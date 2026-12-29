import { Database } from 'bun:sqlite';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

const attemptsLog = () => join(scripts, 'attempts.log');
const attempts = () => readFileSync(attemptsLog(), 'utf8').split('\n').length - 1;

const runBeforeInstall = (command) => {
  const manifest = join(scripts, 'package.json');
  const preinstall = `echo attempt >> attempts.log; ${command}`;
  writeFileSync(
    manifest,
    JSON.stringify({ ...JSON.parse(readFileSync(manifest, 'utf8')), scripts: { preinstall } }),
  );
};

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

test('copies that waited on a failed install report it and do not repeat it', async () => {
  const manifest = join(scripts, 'package.json');
  const working = readFileSync(manifest, 'utf8');
  runBeforeInstall('echo registry is down >&2; sleep 2; exit 1');

  for (const copy of await startTogether(6)) {
    expect(copy.exitCode).toBe(1);
    expect(copy.stderr).toContain('registry is down');
    expect(copy.stderr).toContain('bun install --frozen-lockfile exited with status 1');
  }
  expect(attempts()).toBe(1);

  expect((await finish(start())).exitCode).toBe(1);
  expect(attempts()).toBe(2);

  writeFileSync(manifest, working);
  expect(await finish(start())).toEqual(works);
}, 30_000);

test('a copy that gives up waiting names the install it waited for', async () => {
  const modules = join(scripts, 'node_modules');
  mkdirSync(modules);
  const holder = new Database(join(modules, '.poteto-mode-tools-install-lock'));
  holder.run('BEGIN EXCLUSIVE');
  const waiting = Bun.spawn(
    [
      process.execPath,
      '-e',
      `import { ensureDependenciesInstalled } from ${JSON.stringify(join(scripts, 'bootstrap.ts'))};
       ensureDependenciesInstalled({ lockTimeoutMs: 200 });`,
    ],
    { stdout: 'pipe', stderr: 'pipe', timeout: 5_000 },
  );
  const { exitCode, stderr } = await finish(waiting);
  holder.close();
  expect(exitCode).toBe(1);
  expect(stderr).toContain(`Another copy is still installing the dependencies in ${scripts}`);
  expect(stderr).not.toContain('database is locked');
}, 30_000);

test('a collision with the install of a killed copy fails no waiting copy', async () => {
  runBeforeInstall('case $(wc -l < attempts.log) in 1) sleep 1; exit 1;; 2) exit 1;; esac');
  const killed = start();
  while (!existsSync(attemptsLog())) await Bun.sleep(1);
  const waiting = startTogether(4);
  await Bun.sleep(300);
  killed.kill('SIGKILL');
  expect(await waiting).toEqual(Array(4).fill(works));
  expect(attempts()).toBe(3);
}, 30_000);

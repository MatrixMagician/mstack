import { Database, SQLiteError } from "bun:sqlite";
import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const scriptsDirectory = import.meta.dir;
const nodeModulesDirectory = join(scriptsDirectory, "node_modules");
const commanderPackagePath = join(
  nodeModulesDirectory,
  "commander",
  "package.json"
);
const installKeyPath = join(
  nodeModulesDirectory,
  ".poteto-mode-tools-install-key"
);
const installLockPath = join(
  nodeModulesDirectory,
  ".poteto-mode-tools-install-lock"
);
const installMarkPath = join(
  nodeModulesDirectory,
  ".poteto-mode-tools-installing"
);
const installFailurePath = join(
  nodeModulesDirectory,
  ".poteto-mode-tools-install-failure"
);

function currentInstallKey(): string {
  return createHash("sha256")
    .update(readFileSync(join(scriptsDirectory, "package.json")))
    .update("\0")
    .update(readFileSync(join(scriptsDirectory, "bun.lock")))
    .digest("hex");
}

function dependenciesInstalled(installKey: string): boolean {
  return (
    existsSync(commanderPackagePath) &&
    existsSync(installKeyPath) &&
    readFileSync(installKeyPath, "utf8").trim() === installKey
  );
}

// The operating system drops a SQLite lock when its holder dies, so a copy
// killed during the install leaves nothing to clean up.
function withInstallLock(timeoutMs: number, action: () => void): void {
  mkdirSync(nodeModulesDirectory, { recursive: true });
  const lock = new Database(installLockPath);
  try {
    lock.run(`PRAGMA busy_timeout = ${timeoutMs}`);
    try {
      lock.run("BEGIN EXCLUSIVE");
    } catch (error) {
      if (!(error instanceof SQLiteError && error.code === "SQLITE_BUSY"))
        throw error;
      throw new Error(
        `Another copy is still installing the dependencies in ${scriptsDirectory}. ` +
          `Gave up after ${timeoutMs / 1000} seconds. ` +
          "If its bun install hangs, stop it and start again."
      );
    }
    action();
  } finally {
    lock.close();
  }
}

function installDependencies(installKey: string): void {
  const result = Bun.spawnSync(
    [process.execPath, "install", "--frozen-lockfile"],
    { cwd: scriptsDirectory }
  );
  if (result.exitCode !== 0) {
    throw new Error(
      `bun install --frozen-lockfile exited with status ${result.exitCode}\n` +
        `${result.stdout}${result.stderr}`
    );
  }
  if (!existsSync(commanderPackagePath)) {
    throw new Error(
      "bun install --frozen-lockfile completed without installing commander"
    );
  }

  writeFileSync(installKeyPath, `${installKey}\n`);
}

// A copy killed during its install leaves the mark, and its bun install can
// run on and collide with this one. That collision is over by the second try.
function installAfterAnyKilledCopy(installKey: string): void {
  const copyWasKilled = existsSync(installMarkPath);
  writeFileSync(installMarkPath, "");
  try {
    installDependencies(installKey);
  } catch (error) {
    if (!copyWasKilled) throw error;
    installDependencies(installKey);
  } finally {
    rmSync(installMarkPath, { force: true });
  }
}

// The first line is a random id, so two equal errors still differ.
function lastInstallFailure(): string | null {
  return existsSync(installFailurePath)
    ? readFileSync(installFailurePath, "utf8")
    : null;
}

function recordInstallFailure(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  try {
    writeFileSync(installFailurePath, `${randomUUID()}\n${message}`);
  } catch {
    // On a full disk the install error matters more than this record.
  }
}

export function ensureDependenciesInstalled({
  lockTimeoutMs = 5 * 60 * 1000,
} = {}): void {
  const installKey = currentInstallKey();
  if (dependenciesInstalled(installKey)) return;

  const failureBefore = lastInstallFailure();
  withInstallLock(lockTimeoutMs, () => {
    if (dependenciesInstalled(installKey)) return;
    const failure = lastInstallFailure();
    if (failure !== null && failure !== failureBefore)
      throw new Error(failure.slice(failure.indexOf("\n") + 1));
    try {
      installAfterAnyKilledCopy(installKey);
    } catch (error) {
      recordInstallFailure(error);
      throw error;
    }
  });

  const restarted = Bun.spawnSync([process.execPath, ...process.argv.slice(1)], {
    cwd: process.cwd(),
    env: process.env,
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });
  process.exit(restarted.exitCode ?? 1);
}

import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
const installLockTimeoutMs = 5 * 60 * 1000;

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
function withInstallLock(action: () => void): void {
  mkdirSync(nodeModulesDirectory, { recursive: true });
  const lock = new Database(installLockPath);
  try {
    lock.run(`PRAGMA busy_timeout = ${installLockTimeoutMs}`);
    lock.run("BEGIN EXCLUSIVE");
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
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
    throw new Error(
      `bun install --frozen-lockfile exited with status ${result.exitCode}`
    );
  }
  if (!existsSync(commanderPackagePath)) {
    throw new Error(
      "bun install --frozen-lockfile completed without installing commander"
    );
  }

  writeFileSync(installKeyPath, `${installKey}\n`);
}

export function ensureDependenciesInstalled(): void {
  const installKey = currentInstallKey();
  if (dependenciesInstalled(installKey)) return;

  withInstallLock(() => {
    if (!dependenciesInstalled(installKey)) installDependencies(installKey);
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

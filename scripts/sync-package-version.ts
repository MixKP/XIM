import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { semverTagService } from "../src/domain/class/git/semver-tag-service.js";

const XIM_VERSION_PATTERN = /export const XIM_VERSION = "[^"]+";/;

interface SyncVersionCliArguments {
  readonly cwd: string;
  readonly rawVersion: string;
}

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseCliArguments = (argv: readonly string[]): SyncVersionCliArguments => {
  let cwd = process.cwd();
  let rawVersion = "";

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index] ?? "";
    const nextValue = argv[index + 1];
    if (token === "--cwd" && nextValue !== undefined) {
      cwd = path.resolve(nextValue);
      index += 1;
    } else if (token === "--version" && nextValue !== undefined) {
      rawVersion = nextValue;
      index += 1;
    } else if (!token.startsWith("-") && rawVersion.length === 0) {
      rawVersion = token;
    }
  }

  return { cwd, rawVersion };
};

const syncPackageJson = async (cwd: string, normalizedVersion: string): Promise<void> => {
  const packageJsonPath = path.join(cwd, "package.json");
  const parsed: unknown = JSON.parse(await readFile(packageJsonPath, "utf8"));
  if (!isPlainRecord(parsed)) {
    throw new Error("package.json must contain a JSON object.");
  }
  parsed["version"] = normalizedVersion;
  await writeFile(packageJsonPath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
};

const syncPackageLockJson = async (cwd: string, normalizedVersion: string): Promise<void> => {
  const lockfilePath = path.join(cwd, "package-lock.json");
  if (!existsSync(lockfilePath)) {
    return;
  }

  const parsed: unknown = JSON.parse(await readFile(lockfilePath, "utf8"));
  if (!isPlainRecord(parsed)) {
    throw new Error("package-lock.json must contain a JSON object.");
  }

  parsed["version"] = normalizedVersion;
  const packages = parsed["packages"];
  if (isPlainRecord(packages)) {
    const rootPackage = packages[""];
    if (isPlainRecord(rootPackage)) {
      rootPackage["version"] = normalizedVersion;
    }
  }

  await writeFile(lockfilePath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
};

const syncDomainVersionModule = async (cwd: string, normalizedVersion: string): Promise<void> => {
  const versionModulePath = path.join(cwd, "src", "domain", "model", "version.ts");
  const currentContent = await readFile(versionModulePath, "utf8");
  if (!XIM_VERSION_PATTERN.test(currentContent)) {
    throw new Error("Could not locate XIM_VERSION declaration in src/domain/model/version.ts.");
  }

  const updatedContent = currentContent.replace(
    XIM_VERSION_PATTERN,
    `export const XIM_VERSION = "${normalizedVersion}";`,
  );
  await writeFile(versionModulePath, updatedContent, "utf8");
};

const runSyncPackageVersionCli = async (argv: readonly string[]): Promise<void> => {
  const { cwd, rawVersion } = parseCliArguments(argv);
  const parsed = semverTagService.parseSemver(rawVersion);
  if (parsed === null) {
    throw new Error(`Invalid SemVer version '${rawVersion}'.`);
  }

  const normalizedVersion = semverTagService.formatSemver(parsed);
  await syncPackageJson(cwd, normalizedVersion);
  await syncPackageLockJson(cwd, normalizedVersion);
  await syncDomainVersionModule(cwd, normalizedVersion);
  process.stdout.write(`ok synced version to ${normalizedVersion}\n`);
};

await runSyncPackageVersionCli(process.argv.slice(2));

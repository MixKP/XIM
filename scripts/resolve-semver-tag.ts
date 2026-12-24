import { execFile } from "node:child_process";
import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { semverTagService } from "../src/domain/class/git/semver-tag-service.js";

const execFileAsync = promisify(execFile);

interface CliArguments {
  readonly cwd: string;
  readonly githubOutputPath?: string;
}

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseCliArguments = (argv: readonly string[]): CliArguments => {
  let cwd = process.cwd();
  let githubOutputPath: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    const nextValue = argv[index + 1];
    if (token === "--cwd" && nextValue !== undefined) {
      cwd = path.resolve(nextValue);
      index += 1;
    } else if (token === "--github-output" && nextValue !== undefined) {
      githubOutputPath = path.resolve(nextValue);
      index += 1;
    }
  }

  return { cwd, githubOutputPath };
};

const runGit = async (cwd: string, args: readonly string[]): Promise<string> => {
  const { stdout } = await execFileAsync("git", [...args], {
    cwd,
    maxBuffer: 1024 * 1024 * 4,
  });
  return stdout;
};

const readPackageVersion = async (cwd: string): Promise<string> => {
  const rawPackageJson = await readFile(path.join(cwd, "package.json"), "utf8");
  const parsed: unknown = JSON.parse(rawPackageJson);
  if (!isPlainRecord(parsed) || typeof parsed["version"] !== "string") {
    throw new Error("package.json must contain a string 'version' field.");
  }
  return parsed["version"];
};

const findLatestReachableTag = async (cwd: string): Promise<string | null> => {
  try {
    const raw = await runGit(cwd, ["describe", "--tags", "--abbrev=0", "--match", "v*.*.*"]);
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  }
};

const runResolveSemverTagCli = async (argv: readonly string[]): Promise<void> => {
  const { cwd, githubOutputPath } = parseCliArguments(argv);
  const packageVersion = await readPackageVersion(cwd);
  const rawTags = await runGit(cwd, ["tag", "--list", "v*.*.*"]);
  const existingTags = rawTags
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const latestReachableTag = await findLatestReachableTag(cwd);

  const commitMessagesSinceTag =
    latestReachableTag !== null
      ? (await runGit(cwd, ["log", `${latestReachableTag}..HEAD`, "--format=%B%x1e"]))
          .split("\x1e")
          .map((entry) => entry.trim())
          .filter((entry) => entry.length > 0)
      : [];

  const resolved = semverTagService.resolveNextTag({
    packageVersion,
    existingTags,
    latestReachableTag,
    commitMessagesSinceTag,
  });

  if (githubOutputPath !== undefined) {
    const outputLines = [
      `version=${resolved.version}`,
      `tag=${resolved.tag}`,
      `bump_kind=${resolved.bumpKind}`,
      `should_create_tag=${String(resolved.shouldCreateTag)}`,
    ];
    await appendFile(githubOutputPath, `${outputLines.join("\n")}\n`, "utf8");
  }

  process.stdout.write(`${JSON.stringify(resolved)}\n`);
};

await runResolveSemverTagCli(process.argv.slice(2));

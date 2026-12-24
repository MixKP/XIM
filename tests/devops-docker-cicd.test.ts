import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { filesystemPathService } from "../src/adapters/class/foundation/filesystem-path-service.js";
import { semverTagService } from "../src/domain/class/git/semver-tag-service.js";
import { XIM_VERSION } from "../src/domain/model/version.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const RESOLVE_SEMVER_SCRIPT = path.join(PACKAGE_ROOT, "scripts", "resolve-semver-tag.ts");
const SYNC_VERSION_SCRIPT = path.join(PACKAGE_ROOT, "scripts", "sync-package-version.ts");
const execFileAsync = promisify(execFile);

void describe("SemVer auto-tagger, multi-stage Docker build, Trivy & optional SonarCloud CI/CD", () => {
  void it("parses valid SemVer strings and rejects malformed versions upfront", () => {
    assert.deepEqual(semverTagService.parseSemver("0.1.0"), { major: 0, minor: 1, patch: 0 });
    assert.deepEqual(semverTagService.parseSemver("v1.2.3"), { major: 1, minor: 2, patch: 3 });
    assert.equal(semverTagService.parseSemver(""), null);
    assert.equal(semverTagService.parseSemver("0.1"), null);
    assert.equal(semverTagService.parseSemver("1.2.3.4"), null);
    assert.equal(semverTagService.parseSemver("v01.1.0"), null);
    assert.equal(semverTagService.parseSemver("abc"), null);
    assert.throws(
      () =>
        semverTagService.resolveNextTag({
          packageVersion: "not-semver",
          existingTags: [],
          commitMessagesSinceTag: [],
        }),
      /Invalid package\.json SemVer version/,
    );
  });

  void it("resolves initial, idempotent, patch, minor, major, floor-override, and collision-safe SemVer tags", () => {
    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.1.0",
        existingTags: [],
        latestReachableTag: null,
        commitMessagesSinceTag: [],
      }),
      {
        version: "0.1.0",
        tag: "v0.1.0",
        bumpKind: "none",
        shouldCreateTag: true,
      },
    );

    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.1.0",
        existingTags: ["v0.1.0"],
        latestReachableTag: "v0.1.0",
        commitMessagesSinceTag: [],
      }),
      {
        version: "0.1.0",
        tag: "v0.1.0",
        bumpKind: "none",
        shouldCreateTag: false,
      },
    );

    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.1.0",
        existingTags: ["v0.1.0"],
        latestReachableTag: "v0.1.0",
        commitMessagesSinceTag: ["docs: update readme", "ci: tune layer cache"],
      }),
      {
        version: "0.1.0",
        tag: "v0.1.0",
        bumpKind: "none",
        shouldCreateTag: false,
      },
    );

    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.1.0",
        existingTags: ["v0.1.0"],
        latestReachableTag: "v0.1.0",
        commitMessagesSinceTag: ["fix: handle edge case"],
      }),
      {
        version: "0.1.1",
        tag: "v0.1.1",
        bumpKind: "patch",
        shouldCreateTag: true,
      },
    );

    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.1.0",
        existingTags: ["v0.1.0"],
        latestReachableTag: "v0.1.0",
        commitMessagesSinceTag: ["fix: typo", "feat(mcp): add tool"],
      }),
      {
        version: "0.2.0",
        tag: "v0.2.0",
        bumpKind: "minor",
        shouldCreateTag: true,
      },
    );

    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.2.0",
        existingTags: ["v0.2.0"],
        latestReachableTag: "v0.2.0",
        commitMessagesSinceTag: ["feat!: drop legacy flag"],
      }),
      {
        version: "1.0.0",
        tag: "v1.0.0",
        bumpKind: "major",
        shouldCreateTag: true,
      },
    );

    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.2.0",
        existingTags: ["v0.2.0"],
        latestReachableTag: "v0.2.0",
        commitMessagesSinceTag: [
          "refactor(config): simplify schema\n\nBREAKING CHANGE: new format",
        ],
      }),
      {
        version: "1.0.0",
        tag: "v1.0.0",
        bumpKind: "major",
        shouldCreateTag: true,
      },
    );

    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.4.0",
        existingTags: ["v0.1.0"],
        latestReachableTag: "v0.1.0",
        commitMessagesSinceTag: ["fix: minor patch"],
      }),
      {
        version: "0.4.0",
        tag: "v0.4.0",
        bumpKind: "patch",
        shouldCreateTag: true,
      },
    );

    assert.deepEqual(
      semverTagService.resolveNextTag({
        packageVersion: "0.1.0",
        existingTags: ["v0.1.0", "v0.1.1"],
        latestReachableTag: "v0.1.0",
        commitMessagesSinceTag: ["fix: patch collision"],
      }),
      {
        version: "0.1.2",
        tag: "v0.1.2",
        bumpKind: "patch",
        shouldCreateTag: true,
      },
    );
  });

  void it("resolves SemVer tags end-to-end via scripts/resolve-semver-tag.ts in an isolated Git repository", async () => {
    const tempRepo = await mkdtemp(path.join(os.tmpdir(), "xim-semver-autotag-"));
    const outputFile = path.join(tempRepo, "github-output.txt");

    try {
      await execFileAsync("git", ["init", "-b", "main"], { cwd: tempRepo });
      await execFileAsync("git", ["config", "user.name", "Xim Bot"], { cwd: tempRepo });
      await execFileAsync("git", ["config", "user.email", "bot@example.com"], { cwd: tempRepo });
      await writeFile(
        path.join(tempRepo, "package.json"),
        `${JSON.stringify({ name: "demo", version: "0.1.0" }, null, 2)}\n`,
        "utf8",
      );
      await execFileAsync("git", ["add", "-A"], { cwd: tempRepo });
      await execFileAsync("git", ["commit", "-m", "chore: initial commit"], { cwd: tempRepo });

      await writeFile(outputFile, "", "utf8");
      await execFileAsync(
        process.execPath,
        [
          "--import",
          "tsx",
          RESOLVE_SEMVER_SCRIPT,
          "--cwd",
          tempRepo,
          "--github-output",
          outputFile,
        ],
        { cwd: PACKAGE_ROOT },
      );
      const initialOut = await readFile(outputFile, "utf8");
      assert.match(initialOut, /^version=0\.1\.0$/m);
      assert.match(initialOut, /^tag=v0\.1\.0$/m);
      assert.match(initialOut, /^should_create_tag=true$/m);

      await execFileAsync("git", ["tag", "-a", "v0.1.0", "-m", "Release v0.1.0"], {
        cwd: tempRepo,
      });
      await writeFile(outputFile, "", "utf8");
      await execFileAsync(
        process.execPath,
        [
          "--import",
          "tsx",
          RESOLVE_SEMVER_SCRIPT,
          "--cwd",
          tempRepo,
          "--github-output",
          outputFile,
        ],
        { cwd: PACKAGE_ROOT },
      );
      const idempotentOut = await readFile(outputFile, "utf8");
      assert.match(idempotentOut, /^version=0\.1\.0$/m);
      assert.match(idempotentOut, /^should_create_tag=false$/m);

      await writeFile(path.join(tempRepo, "feature.txt"), "hello\n", "utf8");
      await execFileAsync("git", ["add", "-A"], { cwd: tempRepo });
      await execFileAsync("git", ["commit", "-m", "feat: add container support"], {
        cwd: tempRepo,
      });

      await writeFile(outputFile, "", "utf8");
      await execFileAsync(
        process.execPath,
        [
          "--import",
          "tsx",
          RESOLVE_SEMVER_SCRIPT,
          "--cwd",
          tempRepo,
          "--github-output",
          outputFile,
        ],
        { cwd: PACKAGE_ROOT },
      );
      const bumpedOut = await readFile(outputFile, "utf8");
      assert.match(bumpedOut, /^version=0\.2\.0$/m);
      assert.match(bumpedOut, /^tag=v0\.2\.0$/m);
      assert.match(bumpedOut, /^bump_kind=minor$/m);
      assert.match(bumpedOut, /^should_create_tag=true$/m);
    } finally {
      await rm(tempRepo, { recursive: true, force: true });
    }
  });

  void it("synchronizes package.json, package-lock.json, and XIM_VERSION atomically via scripts/sync-package-version.ts", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-sync-version-"));
    try {
      const versionModuleDir = path.join(tempDir, "src", "domain", "model");
      await mkdir(versionModuleDir, { recursive: true });
      await writeFile(
        path.join(tempDir, "package.json"),
        `${JSON.stringify({ name: "@mixkp/xim", version: "0.1.0" }, null, 2)}\n`,
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "package-lock.json"),
        `${JSON.stringify(
          {
            name: "@mixkp/xim",
            version: "0.1.0",
            packages: { "": { name: "@mixkp/xim", version: "0.1.0" } },
          },
          null,
          2,
        )}\n`,
        "utf8",
      );
      await writeFile(
        path.join(versionModuleDir, "version.ts"),
        'export const XIM_PACKAGE_NAME = "@mixkp/xim";\nexport const XIM_VERSION = "0.1.0";\n',
        "utf8",
      );

      await execFileAsync(
        process.execPath,
        ["--import", "tsx", SYNC_VERSION_SCRIPT, "--cwd", tempDir, "--version", "v0.3.5"],
        { cwd: PACKAGE_ROOT },
      );

      const updatedPkg: unknown = JSON.parse(
        await readFile(path.join(tempDir, "package.json"), "utf8"),
      );
      assert.ok(filesystemPathService.isPlainRecord(updatedPkg));
      assert.equal(updatedPkg["version"], "0.3.5");

      const updatedLock: unknown = JSON.parse(
        await readFile(path.join(tempDir, "package-lock.json"), "utf8"),
      );
      assert.ok(filesystemPathService.isPlainRecord(updatedLock));
      assert.equal(updatedLock["version"], "0.3.5");
      const lockPackages = updatedLock["packages"];
      assert.ok(filesystemPathService.isPlainRecord(lockPackages));
      const rootLockPkg = lockPackages[""];
      assert.ok(filesystemPathService.isPlainRecord(rootLockPkg));
      assert.equal(rootLockPkg["version"], "0.3.5");

      const updatedVersionTs = await readFile(path.join(versionModuleDir, "version.ts"), "utf8");
      assert.match(updatedVersionTs, /export const XIM_VERSION = "0\.3\.5";/);

      await assert.rejects(
        () =>
          execFileAsync(
            process.execPath,
            ["--import", "tsx", SYNC_VERSION_SCRIPT, "--cwd", tempDir, "--version", "invalid"],
            { cwd: PACKAGE_ROOT },
          ),
        /Invalid SemVer version/,
      );
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("defines a hardened 4-stage BuildKit Dockerfile, clean .dockerignore, SonarCloud config, CI/CD workflow, and docs", async () => {
    const [dockerfile, dockerignore, sonarProps, workflowYml, readme, rawPkg] = await Promise.all([
      readFile(path.join(PACKAGE_ROOT, "Dockerfile"), "utf8"),
      readFile(path.join(PACKAGE_ROOT, ".dockerignore"), "utf8"),
      readFile(path.join(PACKAGE_ROOT, "sonar-project.properties"), "utf8"),
      readFile(path.join(PACKAGE_ROOT, ".github", "workflows", "ci.yml"), "utf8"),
      readFile(path.join(PACKAGE_ROOT, "README.md"), "utf8"),
      readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8"),
    ]);

    const parsedPkg: unknown = JSON.parse(rawPkg);
    assert.ok(filesystemPathService.isPlainRecord(parsedPkg));
    assert.equal(parsedPkg["version"], "0.2.0");
    assert.equal(XIM_VERSION, "0.2.0");

    assert.ok(dockerfile.startsWith("# syntax=docker/dockerfile:1.7"));
    assert.match(dockerfile, /FROM node:22-alpine AS deps/);
    assert.match(dockerfile, /FROM deps AS builder/);
    assert.match(dockerfile, /FROM node:22-alpine AS prod-deps/);
    assert.match(dockerfile, /FROM node:22-alpine AS runtime/);
    assert.equal(
      (dockerfile.match(/--mount=type=cache,target=\/root\/\.npm,sharing=locked/g) ?? []).length,
      2,
    );
    assert.doesNotMatch(dockerfile, /npm cache clean/);
    assert.match(dockerfile, /npm ci --omit=dev/);
    assert.match(dockerfile, /^USER node$/m);
    assert.match(dockerfile, /^HEALTHCHECK\b/m);
    assert.match(
      dockerfile,
      /ENTRYPOINT \["\/sbin\/tini", "--", "node", "\/app\/dist\/main\.js"\]/,
    );
    assert.match(dockerfile, /CMD \["mcp"\]/);

    const ignoredLines = new Set(
      dockerignore
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    );
    for (const requiredIgnore of [
      ".git",
      "node_modules",
      "dist",
      "tests",
      "coverage",
      "README.md",
      "sonar-project.properties",
    ]) {
      assert.ok(ignoredLines.has(requiredIgnore), `.dockerignore must exclude ${requiredIgnore}`);
    }
    assert.equal(ignoredLines.has("knowledge"), false);
    assert.equal(ignoredLines.has("skills"), false);

    assert.match(sonarProps, /^sonar\.sources=src$/m);
    assert.match(sonarProps, /^sonar\.tests=tests$/m);
    assert.match(sonarProps, /^sonar\.javascript\.lcov\.reportPaths=coverage\/lcov\.info$/m);

    assert.match(workflowYml, /push:/);
    assert.match(workflowYml, /^\s*name:\s*Verify Quality Gates\s*$/m);
    assert.match(workflowYml, /Run CSpell repository spell check/);
    assert.match(
      workflowYml,
      /npx --yes cspell@10 --no-progress --no-must-find-files --dot "\*\*"/,
    );
    assert.match(workflowYml, /"v\*\.\*\.\*"/);
    assert.match(workflowYml, /npm run test:coverage:lcov/);
    assert.match(
      workflowYml,
      /aquasecurity\/trivy-action@ed142fd0673e97e23eac54620cfb913e5ce36c25/,
    );
    assert.match(workflowYml, /SonarSource\/sonarqube-scan-action@v8/);
    assert.match(workflowYml, /scripts\/resolve-semver-tag\.ts/);
    assert.match(workflowYml, /actions\/checkout@v6/);
    assert.match(workflowYml, /actions\/setup-node@v7/);
    assert.match(workflowYml, /actions\/upload-artifact@v7/);
    assert.match(workflowYml, /actions\/download-artifact@v8/);
    assert.match(workflowYml, /docker\/setup-buildx-action@v4/);
    assert.match(workflowYml, /docker\/metadata-action@v6/);
    assert.match(workflowYml, /docker\/login-action@v4/);
    assert.match(workflowYml, /docker\/build-push-action@v7/);
    assert.doesNotMatch(workflowYml, /actions\/checkout@v[1-4]\b/);
    assert.doesNotMatch(workflowYml, /actions\/setup-node@v[1-4]\b/);
    assert.doesNotMatch(workflowYml, /actions\/upload-artifact@v[1-5]\b/);
    assert.doesNotMatch(workflowYml, /actions\/download-artifact@v[1-6]\b/);
    assert.doesNotMatch(workflowYml, /docker\/setup-buildx-action@v[1-3]\b/);
    assert.doesNotMatch(workflowYml, /docker\/build-push-action@v[1-6]\b/);
    assert.match(workflowYml, /cache-from:\s*type=gha/);
    assert.match(workflowYml, /cache-to:\s*type=gha,mode=max/);
    assert.match(workflowYml, /ghcr\.io/);
    assert.match(workflowYml, /^ {2}npm-publish:/m);
    assert.match(workflowYml, /id-token:\s*write/);
    assert.match(workflowYml, /npm install -g npm@latest/);
    assert.match(workflowYml, /scripts\/sync-package-version\.ts/);
    assert.match(workflowYml, /npm publish --provenance --access public/);
    assert.doesNotMatch(workflowYml, /registry-url:/);

    assert.match(readme, /ghcr\.io\/mixkp\/xim/);
    assert.match(readme, /Trivy/);
    assert.match(readme, /SonarCloud/);
    assert.match(readme, /Auto-Tag/i);
    assert.match(readme, /Trusted Publisher/);
    assert.match(readme, /--provenance/);
    assert.match(
      readme,
      /\[!\[Socket Badge\]\(https:\/\/badge\.socket\.dev\/npm\/package\/@mixkp\/xim\)\]\(https:\/\/socket\.dev\/npm\/package\/@mixkp\/xim\)/,
    );
  });
});

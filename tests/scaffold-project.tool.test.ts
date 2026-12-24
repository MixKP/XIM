import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { CliProjectScaffolder } from "../src/adapters/class/workspace/cli-project-scaffolder.js";
import { ScaffoldPresetRegistry } from "../src/adapters/class/workspace/scaffold-preset-registry.js";
import { filesystemPathService } from "../src/adapters/class/foundation/filesystem-path-service.js";
import type { GitWorkflowConfig } from "../src/domain/model/setup-config.js";
import { ScaffoldProjectTool } from "../src/mcp/class/tools/scaffold-project-tool.js";

const execFileAsync = promisify(execFile);

const TEST_WORKFLOW_CONFIG: GitWorkflowConfig = {
  mainBranch: "main",
  devBranch: "dev",
  branchPrefixes: ["feat", "fix", "refactor", "docs", "test", "chore"],
  blockDirectCommitOnProtectedBranches: true,
  useCommitizenCheck: true,
};

async function runGit(cwd: string, args: readonly string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", [...args], { cwd });
  return stdout.trim();
}

function createScaffolder(): CliProjectScaffolder {
  return new CliProjectScaffolder(TEST_WORKFLOW_CONFIG, ScaffoldPresetRegistry.createDefault());
}

void describe("ScaffoldProjectTool (xim_scaffold_project)", () => {
  void it("plans exact non-interactive official CLI commands in dry-run across web, backend, and systems presets", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scaffold-dryrun-"));
    try {
      const scaffolder = createScaffolder();

      const vitePnpm = await scaffolder.scaffold({
        projectName: "shop-web",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "vite",
        template: "vue-ts",
        packageManager: "pnpm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(vitePnpm.status, "dry-run");
      assert.equal(vitePnpm.plannedCommands[0]?.binary, "pnpm");
      assert.deepEqual(vitePnpm.plannedCommands[0]?.args, [
        "create",
        "vite",
        "shop-web",
        "--template",
        "vue-ts",
        "--no-interactive",
      ]);

      const viteNpm = await scaffolder.scaffold({
        projectName: "react-web",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "vite",
        template: "react-ts",
        packageManager: "npm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(viteNpm.status, "dry-run");
      assert.deepEqual(viteNpm.plannedCommands[0]?.args, [
        "create",
        "vite@latest",
        "react-web",
        "--",
        "--template",
        "react-ts",
        "--no-interactive",
      ]);

      const nextjsPlan = await scaffolder.scaffold({
        projectName: "portal-app",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "nextjs",
        packageManager: "pnpm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(nextjsPlan.status, "dry-run");
      assert.ok(nextjsPlan.plannedCommands[0]?.args.includes("--yes"));
      assert.ok(nextjsPlan.plannedCommands[0]?.args.includes("--disable-git"));
      assert.ok(nextjsPlan.plannedCommands[0]?.args.includes("--skip-install"));
      assert.ok(nextjsPlan.plannedCommands[0]?.args.includes("--use-pnpm"));

      const angularPlan = await scaffolder.scaffold({
        projectName: "admin-ng",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "angular",
        packageManager: "npm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(angularPlan.status, "dry-run");
      assert.ok(angularPlan.plannedCommands[0]?.args.includes("--defaults"));
      assert.ok(angularPlan.plannedCommands[0]?.args.includes("--skip-git"));
      assert.ok(angularPlan.plannedCommands[0]?.args.includes("--skip-install"));

      const nestPlan = await scaffolder.scaffold({
        projectName: "orders-api",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "nestjs",
        packageManager: "pnpm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(nestPlan.status, "dry-run");
      assert.ok(nestPlan.plannedCommands[0]?.args.includes("--skip-git"));
      assert.ok(nestPlan.plannedCommands[0]?.args.includes("--strict"));
      assert.ok(nestPlan.plannedCommands[0]?.args.includes("--skip-install"));

      const honoPlan = await scaffolder.scaffold({
        projectName: "edge-api",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "hono",
        template: "cloudflare-workers",
        packageManager: "pnpm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(honoPlan.status, "dry-run");
      assert.deepEqual(honoPlan.plannedCommands[0]?.args, [
        "create",
        "hono@latest",
        "edge-api",
        "--",
        "--template",
        "cloudflare-workers",
        "--pm",
        "pnpm",
      ]);

      const turboPlan = await scaffolder.scaffold({
        projectName: "turbo-suite",
        parentDir: tempDir,
        topology: "monorepo",
        preset: "turborepo",
        packageManager: "pnpm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(turboPlan.status, "dry-run");
      assert.ok(turboPlan.plannedCommands[0]?.args.includes("--skip-install"));

      const springPlan = await scaffolder.scaffold({
        projectName: "ledger-svc",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "spring-boot",
        template: "web,data-jpa",
        packageManager: "npm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(springPlan.status, "dry-run");
      assert.equal(springPlan.plannedCommands[0]?.binary, "curl");
      assert.equal(springPlan.plannedCommands[1]?.binary, "tar");

      const uvPlan = await scaffolder.scaffold({
        projectName: "ml-service",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "python-uv",
        packageManager: "npm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(uvPlan.status, "dry-run");
      assert.equal(uvPlan.plannedCommands[0]?.binary, "uv");
      assert.ok(uvPlan.plannedCommands[0]?.args.includes("--vcs"));
      assert.ok(uvPlan.plannedCommands[0]?.args.includes("none"));

      const goPlan = await scaffolder.scaffold({
        projectName: "gateway-go",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "go-mod",
        moduleName: "github.com/acme/gateway-go",
        packageManager: "npm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(goPlan.status, "dry-run");
      assert.deepEqual(goPlan.plannedCommands[0]?.args, [
        "mod",
        "init",
        "github.com/acme/gateway-go",
      ]);

      const rustPlan = await scaffolder.scaffold({
        projectName: "worker-rs",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "rust-cargo",
        packageManager: "npm",
        shouldSkipInstall: true,
        shouldInitGit: true,
        isDryRun: true,
      });
      assert.equal(rustPlan.status, "dry-run");
      assert.equal(rustPlan.plannedCommands[0]?.binary, "cargo");
      assert.ok(rustPlan.plannedCommands[0]?.args.includes("--vcs"));
      assert.ok(rustPlan.plannedCommands[0]?.args.includes("none"));
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("scaffolds a single-repo project and initializes main -> dev Git topology", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scaffold-single-"));
    try {
      const tool = new ScaffoldProjectTool(createScaffolder());
      const response = await tool.execute({
        projectName: "clean-service",
        parentDir: tempDir,
        topology: "single-repo",
        preset: "ts-clean",
      });

      assert.equal(response.isError, undefined);
      assert.match(
        response.content[0]?.text ?? "",
        /^ok \[single-repo\] .+clean-service \(commands=0, files=11, git=clean-service:main->dev@[0-9a-f]+\)$/,
      );

      const projectDir = path.join(tempDir, "clean-service");
      assert.equal(
        await filesystemPathService.pathExists(path.join(projectDir, "tsconfig.json")),
        true,
      );
      assert.equal(
        await filesystemPathService.pathExists(path.join(projectDir, "eslint.config.mjs")),
        true,
      );
      assert.equal(
        await filesystemPathService.pathExists(path.join(projectDir, ".prettierrc.json")),
        true,
      );
      assert.equal(
        await filesystemPathService.pathExists(path.join(projectDir, ".markdownlint.json")),
        true,
      );
      assert.equal(
        await filesystemPathService.pathExists(path.join(projectDir, "README.md")),
        true,
      );
      assert.equal(
        await filesystemPathService.pathExists(path.join(projectDir, "src", "index.ts")),
        true,
      );

      const activeBranch = await runGit(projectDir, ["symbolic-ref", "--short", "HEAD"]);
      assert.equal(activeBranch, "dev");

      const mainCommit = await runGit(projectDir, ["log", "-1", "--pretty=%s", "main"]);
      assert.equal(mainCommit, "feat(init): initialize clean-service scaffold");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("scaffolds a monorepo with members and monorepo-member without nested .git folders", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scaffold-mono-"));
    try {
      const tool = new ScaffoldProjectTool(createScaffolder());
      const monoResponse = await tool.execute({
        projectName: "acme-platform",
        parentDir: tempDir,
        topology: "monorepo",
        packageManager: "pnpm",
        members: [
          { relativePath: "apps/api", preset: "ts-clean" },
          { relativePath: "packages/shared", preset: "ts-clean" },
        ],
      });

      assert.equal(monoResponse.isError, undefined);
      const monoDir = path.join(tempDir, "acme-platform");
      const workspaceYaml = await readFile(path.join(monoDir, "pnpm-workspace.yaml"), "utf8");
      assert.match(workspaceYaml, /apps\/\*/);
      assert.equal(await filesystemPathService.pathExists(path.join(monoDir, ".git")), true);
      assert.equal(
        await filesystemPathService.pathExists(path.join(monoDir, "apps", "api", ".git")),
        false,
      );
      assert.equal(
        await filesystemPathService.pathExists(path.join(monoDir, "packages", "shared", ".git")),
        false,
      );

      const activeBranch = await runGit(monoDir, ["symbolic-ref", "--short", "HEAD"]);
      assert.equal(activeBranch, "dev");

      const memberResponse = await tool.execute({
        projectName: "contracts",
        parentDir: path.join(monoDir, "packages"),
        topology: "monorepo-member",
        preset: "ts-clean",
      });
      assert.equal(memberResponse.isError, undefined);
      assert.match(memberResponse.content[0]?.text ?? "", /git=none/);
      assert.equal(
        await filesystemPathService.pathExists(path.join(monoDir, "packages", "contracts", ".git")),
        false,
      );
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("scaffolds a multi-repo workspace with independent main -> dev Git repos per member", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scaffold-multi-"));
    try {
      const tool = new ScaffoldProjectTool(createScaffolder());
      const response = await tool.execute({
        projectName: "platform-repos",
        parentDir: tempDir,
        topology: "multi-repo",
        members: [
          { relativePath: "web-service", preset: "ts-clean" },
          { relativePath: "order-service", preset: "ts-clean" },
        ],
      });

      assert.equal(response.isError, undefined);
      const workspaceDir = path.join(tempDir, "platform-repos");
      assert.equal(await filesystemPathService.pathExists(path.join(workspaceDir, ".git")), false);

      for (const repoName of ["web-service", "order-service"]) {
        const repoDir = path.join(workspaceDir, repoName);
        assert.equal(await filesystemPathService.pathExists(path.join(repoDir, ".git")), true);
        const branch = await runGit(repoDir, ["symbolic-ref", "--short", "HEAD"]);
        assert.equal(branch, "dev");
        const mainSubject = await runGit(repoDir, ["log", "-1", "--pretty=%s", "main"]);
        assert.equal(mainSubject, `feat(init): initialize ${repoName} scaffold`);
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("rejects invalid names, path traversal, non-empty target dirs, and invalid Vite templates upfront", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scaffold-invalid-"));
    try {
      const tool = new ScaffoldProjectTool(createScaffolder());

      const badName = await tool.execute({
        projectName: "Bad_Name",
        parentDir: tempDir,
        preset: "ts-clean",
      });
      assert.equal(badName.isError, true);
      assert.match(badName.content[0]?.text ?? "", /Invalid projectName/);

      const traversal = await tool.execute({
        projectName: "safe-mono",
        parentDir: tempDir,
        topology: "monorepo",
        members: [{ relativePath: "../escape", preset: "ts-clean" }],
      });
      assert.equal(traversal.isError, true);
      assert.match(traversal.content[0]?.text ?? "", /escapes workspace root/);

      const badVite = await tool.execute({
        projectName: "bad-vite",
        parentDir: tempDir,
        preset: "vite",
        template: "unknown-framework",
        isDryRun: true,
      });
      assert.equal(badVite.isError, true);
      assert.match(badVite.content[0]?.text ?? "", /Unsupported Vite template/);

      const occupiedDir = path.join(tempDir, "occupied-app");
      await tool.execute({
        projectName: "occupied-app",
        parentDir: tempDir,
        preset: "ts-clean",
        shouldInitGit: false,
      });
      await writeFile(path.join(occupiedDir, "extra.txt"), "data\n", "utf8");

      const overwriteAttempt = await tool.execute({
        projectName: "occupied-app",
        parentDir: tempDir,
        preset: "ts-clean",
      });
      assert.equal(overwriteAttempt.isError, true);
      assert.match(overwriteAttempt.content[0]?.text ?? "", /already exists and is not empty/);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});

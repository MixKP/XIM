import { execFile } from "node:child_process";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { GitWorkflowConfig } from "../../domain/setup/config.js";
import type {
  InitializedGitRepoSummary,
  PlannedCommand,
  ProjectScaffolder,
  ScaffoldMemberSpec,
  ScaffoldOutcome,
  ScaffoldRequest,
} from "../../domain/scaffold/project-scaffold.js";
import { isPlainRecord, pathExists } from "../system/filesystem-path.js";
import type {
  GeneratedFileSpec,
  PresetExecutionPlan,
  ScaffoldPresetResolver,
} from "./scaffold-preset.strategy.js";

const PROJECT_NAME_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const MAX_PROCESS_BUFFER_BYTES = 1024 * 1024 * 8;

const NON_INTERACTIVE_ENV_DEFAULTS: Readonly<Record<string, string>> = {
  CI: "true",
  FORCE_COLOR: "0",
  npm_config_yes: "true",
};

interface MutableCompositePlanDraft {
  readonly commands: PlannedCommand[];
  readonly files: GeneratedFileSpec[];
  readonly cleanupPaths: string[];
  readonly requiredBinaries: Set<string>;
}

function appendPresetExecutionPlan(
  draft: MutableCompositePlanDraft,
  plan: PresetExecutionPlan,
): void {
  draft.commands.push(...plan.commands);
  draft.files.push(...plan.files);
  if (plan.cleanupPaths !== undefined) {
    draft.cleanupPaths.push(...plan.cleanupPaths);
  }
  for (const binary of plan.requiredBinaries) {
    draft.requiredBinaries.add(binary);
  }
}

interface CompositeScaffoldPlan {
  readonly rootPath: string;
  readonly commands: readonly PlannedCommand[];
  readonly files: readonly GeneratedFileSpec[];
  readonly cleanupPaths: readonly string[];
  readonly requiredBinaries: readonly string[];
  readonly nestedGitDirsToStrip: readonly string[];
  readonly gitRootsToInit: readonly string[];
}

function formatProcessFailure(error: unknown): string {
  const stderr = isPlainRecord(error) && typeof error["stderr"] === "string" ? error["stderr"] : "";
  const stdout = isPlainRecord(error) && typeof error["stdout"] === "string" ? error["stdout"] : "";
  const lines = [stderr, stdout]
    .join("\n")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length > 0) {
    return lines.slice(-15).join("\n");
  }
  return error instanceof Error ? error.message : String(error);
}

function runNonInteractiveProcess(
  cwd: string,
  binary: string,
  args: readonly string[],
  extraEnv: Readonly<Record<string, string>> = {},
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      binary,
      [...args],
      {
        cwd,
        maxBuffer: MAX_PROCESS_BUFFER_BYTES,
        env: {
          ...process.env,
          ...NON_INTERACTIVE_ENV_DEFAULTS,
          ...extraEnv,
        },
      },
      (error, stdout, stderr) => {
        if (error !== null) {
          reject(new Error(formatProcessFailure({ message: error.message, stdout, stderr })));
          return;
        }
        resolve(stdout);
      },
    );
    child.stdin?.end();
  });
}

export class CliProjectScaffolder implements ProjectScaffolder {
  private readonly workflowConfig: GitWorkflowConfig;
  private readonly presetResolver: ScaffoldPresetResolver;

  public constructor(workflowConfig: GitWorkflowConfig, presetResolver: ScaffoldPresetResolver) {
    this.workflowConfig = workflowConfig;
    this.presetResolver = presetResolver;
  }

  public async scaffold(request: ScaffoldRequest): Promise<ScaffoldOutcome> {
    this.validateProjectName(request.projectName, "projectName");
    const parentDir = path.resolve(request.parentDir);
    const rootPath = path.join(parentDir, request.projectName);
    await this.assertDirectoryAvailable(rootPath);

    const plan = this.buildCompositePlan(request, parentDir, rootPath);

    if (request.isDryRun) {
      return {
        status: "dry-run",
        rootPath: plan.rootPath,
        topology: request.topology,
        plannedCommands: plan.commands,
        plannedFiles: plan.files.map((file) => file.filePath),
        plannedGitRepos: plan.gitRootsToInit,
      };
    }

    await this.assertRequiredBinariesAvailable(plan.requiredBinaries);
    await this.executePlan(plan);
    const gitRepos = await this.initializeGitRepositories(plan.gitRootsToInit);

    return {
      status: "scaffolded",
      rootPath: plan.rootPath,
      topology: request.topology,
      executedCommands: plan.commands,
      createdFiles: plan.files.map((file) => file.filePath),
      gitRepos,
    };
  }

  private buildCompositePlan(
    request: ScaffoldRequest,
    parentDir: string,
    rootPath: string,
  ): CompositeScaffoldPlan {
    const draft: MutableCompositePlanDraft = {
      commands: [],
      files: [],
      cleanupPaths: [],
      requiredBinaries: new Set<string>(),
    };
    const nestedGitDirsToStrip: string[] = [];
    const gitRootsToInit: string[] = [];

    if (request.topology === "single-repo" || request.topology === "monorepo-member") {
      if (request.preset === undefined) {
        throw new Error(`Topology '${request.topology}' requires a 'preset'.`);
      }
      if (request.members !== undefined && request.members.length > 0) {
        throw new Error(
          `Topology '${request.topology}' does not accept 'members'. Use 'monorepo' or 'multi-repo'.`,
        );
      }
      const strategy = this.presetResolver.resolve(request.preset);
      appendPresetExecutionPlan(
        draft,
        strategy.buildPlan({
          projectName: request.projectName,
          targetDir: rootPath,
          parentDir,
          directoryArg: request.projectName,
          packageManager: request.packageManager,
          template: request.template,
          moduleName: request.moduleName,
          shouldSkipInstall: request.shouldSkipInstall,
        }),
      );

      if (request.topology === "monorepo-member") {
        nestedGitDirsToStrip.push(path.join(rootPath, ".git"));
      } else if (request.shouldInitGit) {
        gitRootsToInit.push(rootPath);
      }
    } else if (request.topology === "monorepo") {
      const rootPreset = request.preset ?? "pnpm-monorepo";
      const rootStrategy = this.presetResolver.resolve(rootPreset);
      appendPresetExecutionPlan(
        draft,
        rootStrategy.buildPlan({
          projectName: request.projectName,
          targetDir: rootPath,
          parentDir,
          directoryArg: request.projectName,
          packageManager: request.packageManager,
          template: request.template,
          moduleName: request.moduleName,
          shouldSkipInstall: request.shouldSkipInstall,
        }),
      );

      const seenMemberDirs = new Set<string>();
      for (const member of request.members ?? []) {
        const resolvedMember = this.resolveMemberTarget(rootPath, member, seenMemberDirs);
        const memberStrategy = this.presetResolver.resolve(member.preset);
        appendPresetExecutionPlan(
          draft,
          memberStrategy.buildPlan({
            projectName: resolvedMember.memberName,
            targetDir: resolvedMember.targetDir,
            parentDir: resolvedMember.parentDir,
            directoryArg: resolvedMember.memberName,
            packageManager: request.packageManager,
            template: member.template,
            moduleName: member.moduleName,
            shouldSkipInstall: request.shouldSkipInstall,
          }),
        );
        nestedGitDirsToStrip.push(path.join(resolvedMember.targetDir, ".git"));
      }

      if (request.shouldInitGit) {
        gitRootsToInit.push(rootPath);
      }
    } else {
      const members = request.members ?? [];
      if (members.length === 0) {
        throw new Error(
          "Topology 'multi-repo' requires at least one member repository in 'members'.",
        );
      }

      const seenMemberDirs = new Set<string>();
      for (const member of members) {
        const resolvedMember = this.resolveMemberTarget(rootPath, member, seenMemberDirs);
        const memberStrategy = this.presetResolver.resolve(member.preset);
        appendPresetExecutionPlan(
          draft,
          memberStrategy.buildPlan({
            projectName: resolvedMember.memberName,
            targetDir: resolvedMember.targetDir,
            parentDir: resolvedMember.parentDir,
            directoryArg: resolvedMember.memberName,
            packageManager: request.packageManager,
            template: member.template,
            moduleName: member.moduleName,
            shouldSkipInstall: request.shouldSkipInstall,
          }),
        );
        if (request.shouldInitGit) {
          gitRootsToInit.push(resolvedMember.targetDir);
        }
      }
    }

    if (gitRootsToInit.length > 0) {
      draft.requiredBinaries.add("git");
    }

    return {
      rootPath,
      commands: draft.commands,
      files: draft.files,
      cleanupPaths: draft.cleanupPaths,
      requiredBinaries: Array.from(draft.requiredBinaries).sort(),
      nestedGitDirsToStrip,
      gitRootsToInit,
    };
  }

  private resolveMemberTarget(
    rootPath: string,
    member: ScaffoldMemberSpec,
    seenMemberDirs: Set<string>,
  ): {
    readonly memberName: string;
    readonly targetDir: string;
    readonly parentDir: string;
  } {
    const trimmedRelative = member.relativePath.trim();
    if (trimmedRelative.length === 0 || path.isAbsolute(trimmedRelative)) {
      throw new Error(
        `Invalid member path '${member.relativePath}'. Expected a relative path inside the workspace.`,
      );
    }

    const targetDir = path.resolve(rootPath, trimmedRelative);
    const relativeToRoot = path.relative(rootPath, targetDir);
    if (
      relativeToRoot.length === 0 ||
      relativeToRoot === "." ||
      relativeToRoot.startsWith("..") ||
      path.isAbsolute(relativeToRoot)
    ) {
      throw new Error(`Member path '${member.relativePath}' escapes workspace root '${rootPath}'.`);
    }

    if (seenMemberDirs.has(targetDir)) {
      throw new Error(`Duplicate member path '${member.relativePath}'.`);
    }
    seenMemberDirs.add(targetDir);

    const memberName = path.basename(targetDir);
    this.validateProjectName(memberName, `member '${member.relativePath}'`);

    return {
      memberName,
      targetDir,
      parentDir: path.dirname(targetDir),
    };
  }

  private validateProjectName(name: string, fieldLabel: string): void {
    const trimmed = name.trim();
    if (!PROJECT_NAME_PATTERN.test(trimmed)) {
      throw new Error(
        `Invalid ${fieldLabel} '${name}'. Expected lowercase kebab-case starting with a letter (e.g. 'my-app').`,
      );
    }
  }

  private async assertDirectoryAvailable(targetDir: string): Promise<void> {
    if (!(await pathExists(targetDir))) {
      return;
    }
    const entries = await readdir(targetDir);
    if (entries.length > 0) {
      throw new Error(`Target directory '${targetDir}' already exists and is not empty.`);
    }
  }

  private async assertRequiredBinariesAvailable(binaries: readonly string[]): Promise<void> {
    const missing: string[] = [];
    for (const binary of binaries) {
      const hasBinary = await this.hasBinary(binary);
      if (!hasBinary) {
        missing.push(binary);
      }
    }
    if (missing.length > 0) {
      throw new Error(
        `Missing required CLI binaries on PATH: ${missing.join(", ")}. Install them before running scaffold.`,
      );
    }
  }

  private async hasBinary(binaryName: string): Promise<boolean> {
    try {
      await runNonInteractiveProcess(process.cwd(), "which", [binaryName]);
      return true;
    } catch {
      return false;
    }
  }

  private async executePlan(plan: CompositeScaffoldPlan): Promise<void> {
    try {
      for (const file of plan.files) {
        await mkdir(path.dirname(file.filePath), { recursive: true });
        await writeFile(file.filePath, file.content, "utf8");
      }

      for (const command of plan.commands) {
        await mkdir(command.cwd, { recursive: true });
        await runNonInteractiveProcess(command.cwd, command.binary, command.args);
      }
    } finally {
      for (const cleanupPath of plan.cleanupPaths) {
        await rm(cleanupPath, { recursive: true, force: true });
      }
    }

    for (const nestedGitDir of plan.nestedGitDirsToStrip) {
      await rm(nestedGitDir, { recursive: true, force: true });
    }
  }

  private async initializeGitRepositories(
    repoPaths: readonly string[],
  ): Promise<readonly InitializedGitRepoSummary[]> {
    const summaries: InitializedGitRepoSummary[] = [];
    const { mainBranch, devBranch } = this.workflowConfig;

    for (const repoPath of repoPaths) {
      await rm(path.join(repoPath, ".git"), { recursive: true, force: true });
      await runNonInteractiveProcess(repoPath, "git", ["init", "-b", mainBranch]);
      await runNonInteractiveProcess(repoPath, "git", ["add", "-A"]);

      const hasIdentity = await this.hasGitUserIdentity(repoPath);
      const identityEnv: Readonly<Record<string, string>> = hasIdentity
        ? {}
        : {
            GIT_AUTHOR_NAME: "xim",
            GIT_AUTHOR_EMAIL: "xim@localhost",
            GIT_COMMITTER_NAME: "xim",
            GIT_COMMITTER_EMAIL: "xim@localhost",
          };

      const repoName = path.basename(repoPath);
      await runNonInteractiveProcess(
        repoPath,
        "git",
        ["commit", "--no-verify", "-m", `feat(init): initialize ${repoName} scaffold`],
        identityEnv,
      );
      await runNonInteractiveProcess(repoPath, "git", ["switch", "-c", devBranch]);
      const shortSha = (
        await runNonInteractiveProcess(repoPath, "git", ["rev-parse", "--short", "HEAD"])
      ).trim();

      summaries.push({
        repoPath,
        mainBranch,
        activeBranch: devBranch,
        shortSha,
      });
    }

    return summaries;
  }

  private async hasGitUserIdentity(repoPath: string): Promise<boolean> {
    try {
      const userName = (
        await runNonInteractiveProcess(repoPath, "git", ["config", "--get", "user.name"])
      ).trim();
      const userEmail = (
        await runNonInteractiveProcess(repoPath, "git", ["config", "--get", "user.email"])
      ).trim();
      return userName.length > 0 && userEmail.length > 0;
    } catch {
      return false;
    }
  }
}

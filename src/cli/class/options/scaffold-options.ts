import {
  FRIENDLY_STACK_NAMES,
  PACKAGE_MANAGERS,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
  type PackageManager,
  type ScaffoldMemberSpec,
  type ScaffoldPreset,
  type ScaffoldTopology,
} from "../../../domain/model/project-scaffold.js";
import { projectScaffoldService } from "../../../domain/class/workspace/project-scaffold-service.js";
import type { CliArgScanner } from "../cli-arg-scanner.js";
import { BaseCliOptions } from "./base-cli-options.js";

const parseMemberFlag = (rawSpec: string): ScaffoldMemberSpec => {
  const parts = rawSpec.split(":");
  const relativePath = parts[0]?.trim() ?? "";
  const rawPreset = parts[1]?.trim() ?? "";
  const rawTemplate = parts[2]?.trim();

  if (relativePath.length === 0 || !projectScaffoldService.isScaffoldPreset(rawPreset)) {
    throw new Error(
      `Invalid --member '${rawSpec}'. Expected '<relativePath>:<preset>[:<template>]' with preset in: ${SCAFFOLD_PRESETS.join(", ")}.`,
    );
  }

  return {
    relativePath,
    preset: rawPreset,
    template: rawTemplate !== undefined && rawTemplate.length > 0 ? rawTemplate : undefined,
  };
};

export class ScaffoldOptions extends BaseCliOptions {
  private projectName: string | undefined;
  private topology: ScaffoldTopology = "single-repo";
  private hasExplicitTopology = false;
  private preset: ScaffoldPreset | undefined;
  private template: string | undefined;
  private frontend: string | undefined;
  private backend: string | undefined;
  private packageManager: PackageManager = "npm";
  private moduleName: string | undefined;
  private readonly members: ScaffoldMemberSpec[] = [];
  private shouldSkipInstall = true;
  private shouldInitGit = true;
  private isDryRun = false;
  private parentDir: string | undefined;
  private configPath: string | undefined;
  private readonly positionalArgs: string[] = [];

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): ScaffoldOptions {
    return new ScaffoldOptions(args);
  }

  public getProjectName(): string | undefined {
    return this.projectName;
  }

  public setProjectName(projectName: string | undefined): void {
    this.projectName = projectName;
  }

  public getTopology(): ScaffoldTopology {
    return this.topology;
  }

  public setTopology(topology: string, isExplicit = true): void {
    if (!projectScaffoldService.isScaffoldTopology(topology)) {
      throw new Error(`--topology must be one of: ${SCAFFOLD_TOPOLOGIES.join(", ")}`);
    }
    this.topology = topology;
    if (isExplicit) {
      this.hasExplicitTopology = true;
    }
  }

  public getHasExplicitTopology(): boolean {
    return this.hasExplicitTopology;
  }

  public setHasExplicitTopology(hasExplicitTopology: boolean): void {
    this.hasExplicitTopology = hasExplicitTopology;
  }

  public getPreset(): ScaffoldPreset | undefined {
    return this.preset;
  }

  public setPreset(preset: string | undefined): void {
    if (preset !== undefined && !projectScaffoldService.isScaffoldPreset(preset)) {
      throw new Error(`--preset must be one of: ${SCAFFOLD_PRESETS.join(", ")}`);
    }
    this.preset = preset;
  }

  public getTemplate(): string | undefined {
    return this.template;
  }

  public setTemplate(template: string | undefined): void {
    this.template = template;
  }

  public getFrontend(): string | undefined {
    return this.frontend;
  }

  public setFrontend(frontend: string | undefined): void {
    this.frontend = frontend;
  }

  public getBackend(): string | undefined {
    return this.backend;
  }

  public setBackend(backend: string | undefined): void {
    this.backend = backend;
  }

  public getPackageManager(): PackageManager {
    return this.packageManager;
  }

  public setPackageManager(packageManager: string): void {
    if (!projectScaffoldService.isPackageManager(packageManager)) {
      throw new Error(`--pm must be one of: ${PACKAGE_MANAGERS.join(", ")}`);
    }
    this.packageManager = packageManager;
  }

  public getModuleName(): string | undefined {
    return this.moduleName;
  }

  public setModuleName(moduleName: string | undefined): void {
    this.moduleName = moduleName;
  }

  public getMembers(): readonly ScaffoldMemberSpec[] {
    return this.members;
  }

  public setMembers(members: readonly ScaffoldMemberSpec[]): void {
    this.members.splice(0, this.members.length, ...members);
  }

  public addMemberFromSpec(rawSpec: string): void {
    this.members.push(parseMemberFlag(rawSpec));
  }

  public getShouldSkipInstall(): boolean {
    return this.shouldSkipInstall;
  }

  public setShouldSkipInstall(shouldSkipInstall: boolean): void {
    this.shouldSkipInstall = shouldSkipInstall;
  }

  public getShouldInitGit(): boolean {
    return this.shouldInitGit;
  }

  public setShouldInitGit(shouldInitGit: boolean): void {
    this.shouldInitGit = shouldInitGit;
  }

  public getIsDryRun(): boolean {
    return this.isDryRun;
  }

  public setIsDryRun(isDryRun: boolean): void {
    this.isDryRun = isDryRun;
  }

  public getParentDir(): string | undefined {
    return this.parentDir;
  }

  public setParentDir(parentDir: string | undefined): void {
    this.parentDir = parentDir;
  }

  public getConfigPath(): string | undefined {
    return this.configPath;
  }

  public setConfigPath(configPath: string | undefined): void {
    this.configPath = configPath;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (this.applyBooleanFlag(token)) {
      return;
    }
    if (this.applyValueFlag(token, scanner)) {
      return;
    }
    if (!token.startsWith("-")) {
      this.positionalArgs.push(token);
      return;
    }
    throw new Error(`Unknown option for 'xim create': ${token}`);
  }

  private applyBooleanFlag(token: string): boolean {
    if (token === "--install") {
      this.setShouldSkipInstall(false);
      return true;
    }
    if (token === "--no-git") {
      this.setShouldInitGit(false);
      return true;
    }
    if (token === "--dry-run") {
      this.setIsDryRun(true);
      return true;
    }
    if (token === "--multi-repo") {
      this.setTopology("multi-repo", true);
      return true;
    }
    return false;
  }

  private applyValueFlag(token: string, scanner: CliArgScanner): boolean {
    const handlers = new Map<string, (value: string) => void>([
      ["--name", (value) => this.setProjectName(value)],
      ["-n", (value) => this.setProjectName(value)],
      ["--topology", (value) => this.setTopology(value, true)],
      ["--preset", (value) => this.setPreset(value)],
      ["-p", (value) => this.setPreset(value)],
      ["--template", (value) => this.setTemplate(value)],
      ["-t", (value) => this.setTemplate(value)],
      ["--frontend", (value) => this.setFrontend(value)],
      ["--fe", (value) => this.setFrontend(value)],
      ["--backend", (value) => this.setBackend(value)],
      ["--be", (value) => this.setBackend(value)],
      ["--pm", (value) => this.setPackageManager(value)],
      ["--module", (value) => this.setModuleName(value)],
      ["--member", (value) => this.addMemberFromSpec(value)],
      ["--cwd", (value) => this.setParentDir(value)],
      ["--config", (value) => this.setConfigPath(value)],
    ]);
    const handler = handlers.get(token);
    if (handler === undefined) {
      return false;
    }
    handler(scanner.readRequiredValue(token));
    return true;
  }

  protected override finalize(): void {
    let positionalStack: string | undefined;
    if (this.projectName === undefined && this.positionalArgs.length > 0) {
      this.setProjectName(this.positionalArgs[0]);
      positionalStack = this.positionalArgs[1];
    } else if (this.positionalArgs.length > 0) {
      positionalStack = this.positionalArgs[0];
    }

    if (positionalStack === undefined) {
      return;
    }

    if (positionalStack.includes("+")) {
      const [feRaw, beRaw, ...extra] = positionalStack.split("+");
      if (!feRaw || !beRaw || extra.length > 0) {
        throw new Error(
          `Invalid full-stack expression '${positionalStack}'. Expected '<frontend>+<backend>' (e.g. 'react+nestjs').`,
        );
      }
      if (this.frontend === undefined) {
        this.setFrontend(feRaw);
      }
      if (this.backend === undefined) {
        this.setBackend(beRaw);
      }
      return;
    }

    const resolved = projectScaffoldService.resolveFriendlyStackShorthand(positionalStack);
    if (resolved === null) {
      throw new Error(
        `Unknown stack '${positionalStack}'. Try one of: ${FRIENDLY_STACK_NAMES.join(", ")} or '<frontend>+<backend>' (e.g. react+nestjs).`,
      );
    }
    if (this.preset === undefined) {
      this.setPreset(resolved.preset);
    }
    if (this.template === undefined && resolved.template !== undefined) {
      this.setTemplate(resolved.template);
    }
    if (!this.hasExplicitTopology && resolved.topology !== undefined) {
      this.setTopology(resolved.topology, false);
    }
  }
}

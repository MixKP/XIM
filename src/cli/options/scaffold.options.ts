import {
  FRIENDLY_STACK_NAMES,
  isPackageManager,
  isScaffoldPreset,
  isScaffoldTopology,
  PACKAGE_MANAGERS,
  resolveFriendlyStackShorthand,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
  type PackageManager,
  type ScaffoldMemberSpec,
  type ScaffoldPreset,
  type ScaffoldTopology,
} from "../../domain/scaffold/project-scaffold.js";
import { CliArgScanner } from "../shared/cli-arg-scanner.js";

function parseMemberFlag(rawSpec: string): ScaffoldMemberSpec {
  const parts = rawSpec.split(":");
  const relativePath = parts[0]?.trim() ?? "";
  const rawPreset = parts[1]?.trim() ?? "";
  const rawTemplate = parts[2]?.trim();

  if (relativePath.length === 0 || !isScaffoldPreset(rawPreset)) {
    throw new Error(
      `Invalid --member '${rawSpec}'. Expected '<relativePath>:<preset>[:<template>]' with preset in: ${SCAFFOLD_PRESETS.join(", ")}.`,
    );
  }

  return {
    relativePath,
    preset: rawPreset,
    template: rawTemplate !== undefined && rawTemplate.length > 0 ? rawTemplate : undefined,
  };
}

export class ScaffoldOptions {
  #projectName: string | undefined;
  #topology: ScaffoldTopology = "single-repo";
  #hasExplicitTopology = false;
  #preset: ScaffoldPreset | undefined;
  #template: string | undefined;
  #frontend: string | undefined;
  #backend: string | undefined;
  #packageManager: PackageManager = "npm";
  #moduleName: string | undefined;
  readonly #members: ScaffoldMemberSpec[] = [];
  #shouldSkipInstall = true;
  #shouldInitGit = true;
  #isDryRun = false;
  #parentDir: string | undefined;
  #configPath: string | undefined;

  public constructor(args: readonly string[]) {
    const positionalArgs: string[] = [];
    const scanner = new CliArgScanner(args);

    while (scanner.hasMore) {
      this.#applyToken(scanner.nextToken(), scanner, positionalArgs);
    }

    this.#applyPositionalArgs(positionalArgs);
  }

  public static fromArgs(args: readonly string[]): ScaffoldOptions {
    return new ScaffoldOptions(args);
  }

  public get projectName(): string | undefined {
    return this.#projectName;
  }

  public get topology(): ScaffoldTopology {
    return this.#topology;
  }

  public get hasExplicitTopology(): boolean {
    return this.#hasExplicitTopology;
  }

  public get preset(): ScaffoldPreset | undefined {
    return this.#preset;
  }

  public get template(): string | undefined {
    return this.#template;
  }

  public get frontend(): string | undefined {
    return this.#frontend;
  }

  public get backend(): string | undefined {
    return this.#backend;
  }

  public get packageManager(): PackageManager {
    return this.#packageManager;
  }

  public get moduleName(): string | undefined {
    return this.#moduleName;
  }

  public get members(): readonly ScaffoldMemberSpec[] {
    return this.#members;
  }

  public get shouldSkipInstall(): boolean {
    return this.#shouldSkipInstall;
  }

  public get shouldInitGit(): boolean {
    return this.#shouldInitGit;
  }

  public get isDryRun(): boolean {
    return this.#isDryRun;
  }

  public get parentDir(): string | undefined {
    return this.#parentDir;
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }

  #applyToken(token: string, scanner: CliArgScanner, positionalArgs: string[]): void {
    if (token === "--install") {
      this.#shouldSkipInstall = false;
      return;
    }
    if (token === "--no-git") {
      this.#shouldInitGit = false;
      return;
    }
    if (token === "--dry-run") {
      this.#isDryRun = true;
      return;
    }
    if (token === "--multi-repo") {
      this.#topology = "multi-repo";
      this.#hasExplicitTopology = true;
      return;
    }
    if (token === "--name" || token === "-n") {
      this.#projectName = scanner.readRequiredValue(token);
      return;
    }
    if (token === "--topology") {
      const value = scanner.readRequiredValue(token);
      if (!isScaffoldTopology(value)) {
        throw new Error(`--topology must be one of: ${SCAFFOLD_TOPOLOGIES.join(", ")}`);
      }
      this.#topology = value;
      this.#hasExplicitTopology = true;
      return;
    }
    if (token === "--preset" || token === "-p") {
      const value = scanner.readRequiredValue(token);
      if (!isScaffoldPreset(value)) {
        throw new Error(`--preset must be one of: ${SCAFFOLD_PRESETS.join(", ")}`);
      }
      this.#preset = value;
      return;
    }
    if (token === "--template" || token === "-t") {
      this.#template = scanner.readRequiredValue(token);
      return;
    }
    if (token === "--frontend" || token === "--fe") {
      this.#frontend = scanner.readRequiredValue(token);
      return;
    }
    if (token === "--backend" || token === "--be") {
      this.#backend = scanner.readRequiredValue(token);
      return;
    }
    if (token === "--pm") {
      const value = scanner.readRequiredValue(token);
      if (!isPackageManager(value)) {
        throw new Error(`--pm must be one of: ${PACKAGE_MANAGERS.join(", ")}`);
      }
      this.#packageManager = value;
      return;
    }
    if (token === "--module") {
      this.#moduleName = scanner.readRequiredValue(token);
      return;
    }
    if (token === "--member") {
      this.#members.push(parseMemberFlag(scanner.readRequiredValue(token)));
      return;
    }
    if (token === "--cwd") {
      this.#parentDir = scanner.readRequiredValue(token);
      return;
    }
    if (token === "--config") {
      this.#configPath = scanner.readRequiredValue(token);
      return;
    }
    if (!token.startsWith("-")) {
      positionalArgs.push(token);
      return;
    }
    throw new Error(`Unknown option for 'xim create': ${token}`);
  }

  #applyPositionalArgs(positionalArgs: readonly string[]): void {
    let positionalStack: string | undefined;
    if (this.#projectName === undefined && positionalArgs.length > 0) {
      this.#projectName = positionalArgs[0];
      positionalStack = positionalArgs[1];
    } else if (positionalArgs.length > 0) {
      positionalStack = positionalArgs[0];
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
      this.#frontend = this.#frontend ?? feRaw;
      this.#backend = this.#backend ?? beRaw;
      return;
    }

    const resolved = resolveFriendlyStackShorthand(positionalStack);
    if (resolved === null) {
      throw new Error(
        `Unknown stack '${positionalStack}'. Try one of: ${FRIENDLY_STACK_NAMES.join(", ")} or '<frontend>+<backend>' (e.g. react+nestjs).`,
      );
    }
    if (this.#preset === undefined) {
      this.#preset = resolved.preset;
    }
    if (this.#template === undefined && resolved.template !== undefined) {
      this.#template = resolved.template;
    }
    if (!this.#hasExplicitTopology && resolved.topology !== undefined) {
      this.#topology = resolved.topology;
    }
  }
}

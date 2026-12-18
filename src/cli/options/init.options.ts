import type { TargetScope } from "../../domain/setup/setup-config.model.js";
import type { CliArgScanner } from "../shared/cli-arg-scanner.service.js";
import { BaseCliOptions } from "./base-cli.options.js";

export type InitMcpMode = "local-node" | "global-bin" | "npx";

const TARGET_NAME_ALIASES: Readonly<Record<string, string>> = {
  agy: "antigravity",
  claude: "claude-code",
};

const normalizeTargetName = (rawTarget: string): string => {
  const trimmed = rawTarget.trim().toLowerCase();
  return TARGET_NAME_ALIASES[trimmed] ?? trimmed;
};

export class InitOptions extends BaseCliOptions {
  private scope: TargetScope | undefined;
  private targets: readonly string[] | undefined;
  private configPath: string | undefined;
  private mcpMode: InitMcpMode | undefined;
  private cwd: string | undefined;
  private isDryRun = false;
  private shouldInitConfig = false;
  private readonly collectedTargets: string[] = [];

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): InitOptions {
    return new InitOptions(args);
  }

  public getScope(): TargetScope | undefined {
    return this.scope;
  }

  public setScope(scope: string | undefined): void {
    if (scope !== undefined && scope !== "project" && scope !== "global") {
      throw new Error("--scope must be 'project' or 'global'.");
    }
    this.scope = scope;
  }

  public getTargets(): readonly string[] | undefined {
    return this.targets;
  }

  public setTargets(targets: readonly string[] | undefined): void {
    if (targets === undefined) {
      this.targets = undefined;
      return;
    }
    const normalized = targets.map(normalizeTargetName).filter((entry) => entry.length > 0);
    this.targets = normalized.length > 0 ? Array.from(new Set(normalized)) : undefined;
  }

  public addTargetsFromCsv(rawCsv: string, flagName?: string): void {
    const parsedTargets = rawCsv
      .split(",")
      .map(normalizeTargetName)
      .filter((entry) => entry.length > 0);
    if (flagName !== undefined && parsedTargets.length === 0) {
      throw new Error(`${flagName} requires at least one target name.`);
    }
    this.collectedTargets.push(...parsedTargets);
  }

  public getConfigPath(): string | undefined {
    return this.configPath;
  }

  public setConfigPath(configPath: string | undefined): void {
    this.configPath = configPath;
  }

  public getMcpMode(): InitMcpMode | undefined {
    return this.mcpMode;
  }

  public setMcpMode(mcpMode: string | undefined): void {
    if (
      mcpMode !== undefined &&
      mcpMode !== "local-node" &&
      mcpMode !== "global-bin" &&
      mcpMode !== "npx"
    ) {
      throw new Error("--mode must be 'local-node', 'global-bin', or 'npx'.");
    }
    this.mcpMode = mcpMode;
  }

  public getCwd(): string | undefined {
    return this.cwd;
  }

  public setCwd(cwd: string | undefined): void {
    this.cwd = cwd;
  }

  public getIsDryRun(): boolean {
    return this.isDryRun;
  }

  public setIsDryRun(isDryRun: boolean): void {
    this.isDryRun = isDryRun;
  }

  public getShouldInitConfig(): boolean {
    return this.shouldInitConfig;
  }

  public setShouldInitConfig(shouldInitConfig: boolean): void {
    this.shouldInitConfig = shouldInitConfig;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--dry-run") {
      this.setIsDryRun(true);
      return;
    }
    if (token === "--init-config") {
      this.setShouldInitConfig(true);
      return;
    }
    if (token === "--portable") {
      this.setMcpMode("npx");
      return;
    }
    if (token === "--scope") {
      this.setScope(scanner.readRequiredValue("--scope"));
      return;
    }
    if (token === "--mode") {
      this.setMcpMode(scanner.readRequiredValue("--mode"));
      return;
    }
    if (token === "--target" || token === "--targets") {
      this.addTargetsFromCsv(scanner.readRequiredValue(token), token);
      return;
    }
    if (token === "--cwd") {
      this.setCwd(scanner.readRequiredValue("--cwd"));
      return;
    }
    if (token === "--config") {
      this.setConfigPath(scanner.readRequiredValue("--config"));
      return;
    }
    if (token === "--global" || token === "global") {
      this.setScope("global");
      return;
    }
    if (token === "--project" || token === "project") {
      this.setScope("project");
      return;
    }
    if (!token.startsWith("-")) {
      this.addTargetsFromCsv(token);
      return;
    }
    throw new Error(`Unknown option for 'xim setup': ${token}`);
  }

  protected override finalize(): void {
    if (this.collectedTargets.length > 0) {
      this.setTargets(this.collectedTargets);
    }
  }
}

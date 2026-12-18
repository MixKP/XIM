import type { TargetScope } from "../../domain/setup/config.js";
import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export type InitMcpMode = "local-node" | "global-bin" | "npx";

const TARGET_NAME_ALIASES: Readonly<Record<string, string>> = {
  agy: "antigravity",
  claude: "claude-code",
};

function normalizeTargetName(rawTarget: string): string {
  const trimmed = rawTarget.trim().toLowerCase();
  return TARGET_NAME_ALIASES[trimmed] ?? trimmed;
}

export class InitOptions {
  #scope: TargetScope | undefined;
  readonly #targets: readonly string[] | undefined;
  #configPath: string | undefined;
  #mcpMode: InitMcpMode | undefined;
  #cwd: string | undefined;
  #isDryRun = false;
  #shouldInitConfig = false;

  public constructor(args: readonly string[]) {
    const collectedTargets: string[] = [];
    const scanner = new CliArgScanner(args);

    while (scanner.hasMore) {
      this.#applyToken(scanner.nextToken(), scanner, collectedTargets);
    }

    this.#targets = collectedTargets.length > 0 ? Array.from(new Set(collectedTargets)) : undefined;
  }

  public static fromArgs(args: readonly string[]): InitOptions {
    return new InitOptions(args);
  }

  public get scope(): TargetScope | undefined {
    return this.#scope;
  }

  public get targets(): readonly string[] | undefined {
    return this.#targets;
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }

  public get mcpMode(): InitMcpMode | undefined {
    return this.#mcpMode;
  }

  public get cwd(): string | undefined {
    return this.#cwd;
  }

  public get isDryRun(): boolean {
    return this.#isDryRun;
  }

  public get shouldInitConfig(): boolean {
    return this.#shouldInitConfig;
  }

  #applyToken(token: string, scanner: CliArgScanner, collectedTargets: string[]): void {
    if (token === "--dry-run") {
      this.#isDryRun = true;
      return;
    }
    if (token === "--init-config") {
      this.#shouldInitConfig = true;
      return;
    }
    if (token === "--portable") {
      this.#mcpMode = "npx";
      return;
    }
    if (token === "--scope") {
      const nextValue = scanner.readRequiredValue("--scope");
      if (nextValue !== "project" && nextValue !== "global") {
        throw new Error("--scope must be 'project' or 'global'.");
      }
      this.#scope = nextValue;
      return;
    }
    if (token === "--mode") {
      const nextValue = scanner.readRequiredValue("--mode");
      if (nextValue !== "local-node" && nextValue !== "global-bin" && nextValue !== "npx") {
        throw new Error("--mode must be 'local-node', 'global-bin', or 'npx'.");
      }
      this.#mcpMode = nextValue;
      return;
    }
    if (token === "--target" || token === "--targets") {
      const nextValue = scanner.readRequiredValue(token);
      const parsedTargets = nextValue
        .split(",")
        .map(normalizeTargetName)
        .filter((entry) => entry.length > 0);
      if (parsedTargets.length === 0) {
        throw new Error(`${token} requires at least one target name.`);
      }
      collectedTargets.push(...parsedTargets);
      return;
    }
    if (token === "--cwd") {
      this.#cwd = scanner.readRequiredValue("--cwd");
      return;
    }
    if (token === "--config") {
      this.#configPath = scanner.readRequiredValue("--config");
      return;
    }
    if (token === "--global" || token === "global") {
      this.#scope = "global";
      return;
    }
    if (token === "--project" || token === "project") {
      this.#scope = "project";
      return;
    }
    if (!token.startsWith("-")) {
      const positionalTargets = token
        .split(",")
        .map(normalizeTargetName)
        .filter((entry) => entry.length > 0);
      collectedTargets.push(...positionalTargets);
      return;
    }
    throw new Error(`Unknown option for 'xim setup': ${token}`);
  }
}

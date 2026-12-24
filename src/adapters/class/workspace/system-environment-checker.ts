import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import type {
  EnvironmentAuditResult,
  RequirementCheckItem,
} from "../../../domain/model/environment-check.js";
import type { EnvironmentChecker } from "../../../domain/interface/environment-checker.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";

const execFileAsync = promisify(execFile);
const MINIMUM_NODE_MAJOR = 22;
const VERSION_PROBE_TIMEOUT_MS = 3000;

interface ClientHomeProbeDef {
  readonly target: string;
  readonly relativeSegments: readonly string[];
}

const CLIENT_HOME_PROBES: readonly ClientHomeProbeDef[] = [
  { target: "antigravity", relativeSegments: [".gemini"] },
  { target: "claude-code", relativeSegments: [".claude"] },
  { target: "cursor", relativeSegments: [".cursor"] },
  { target: "windsurf", relativeSegments: [".codeium", "windsurf"] },
];

const probeBinaryVersion = async (
  binary: string,
  args: readonly string[] = ["--version"],
): Promise<string | null> => {
  try {
    const { stdout, stderr } = await execFileAsync(binary, [...args], {
      timeout: VERSION_PROBE_TIMEOUT_MS,
    });
    const combined = `${stdout}\n${stderr}`.trim();
    const firstLine = combined.split(/\r?\n/)[0]?.trim() ?? "";
    return firstLine.length > 0 ? firstLine : "installed";
  } catch {
    return null;
  }
};

const parseNodeMajorVersion = (versionText: string): number => {
  const firstSegment = versionText.split(".")[0] ?? "0";
  return Number.parseInt(firstSegment, 10);
};

export class SystemEnvironmentChecker implements EnvironmentChecker {
  public async audit(packageRoot: string, homeDir: string): Promise<EnvironmentAuditResult> {
    const nodeVersion = process.versions.node;
    const isNodeSupported = parseNodeMajorVersion(nodeVersion) >= MINIMUM_NODE_MAJOR;

    const [
      gitVersion,
      npmVersion,
      npxVersion,
      hasSkillTemplate,
      hasKnowledgeDir,
      pnpmVersion,
      uvVersion,
      goVersion,
      cargoVersion,
      javaVersion,
      curlVersion,
    ] = await Promise.all([
      probeBinaryVersion("git", ["--version"]),
      probeBinaryVersion("npm", ["--version"]),
      probeBinaryVersion("npx", ["--version"]),
      filesystemPathService.pathExists(path.join(packageRoot, "skills", "xim", "SKILL.md")),
      filesystemPathService.pathExists(path.join(packageRoot, "knowledge")),
      probeBinaryVersion("pnpm", ["--version"]),
      probeBinaryVersion("uv", ["--version"]),
      probeBinaryVersion("go", ["version"]),
      probeBinaryVersion("cargo", ["--version"]),
      probeBinaryVersion("java", ["-version"]),
      probeBinaryVersion("curl", ["--version"]),
    ]);

    const hasXimAssets = hasSkillTemplate && hasKnowledgeDir;

    const items: RequirementCheckItem[] = [
      {
        id: "node",
        label: `Node.js (>= ${MINIMUM_NODE_MAJOR})`,
        isRequired: true,
        isAvailable: isNodeSupported,
        versionOrDetail: `v${nodeVersion}`,
        installHint: `Upgrade Node.js to >= ${MINIMUM_NODE_MAJOR} from https://nodejs.org`,
      },
      {
        id: "git",
        label: "Git CLI",
        isRequired: true,
        isAvailable: gitVersion !== null,
        versionOrDetail: gitVersion ?? undefined,
        installHint: "Install Git from https://git-scm.com (or 'xcode-select --install' on macOS)",
      },
      {
        id: "npm",
        label: "npm CLI",
        isRequired: true,
        isAvailable: npmVersion !== null,
        versionOrDetail: npmVersion ?? undefined,
        installHint: "Install npm (bundled with Node.js >= 22)",
      },
      {
        id: "npx",
        label: "npx package runner",
        isRequired: true,
        isAvailable: npxVersion !== null,
        versionOrDetail: npxVersion ?? undefined,
        installHint: "Install npx (bundled with Node.js >= 22)",
      },
      {
        id: "xim-assets",
        label: "xim playbooks & skill assets",
        isRequired: true,
        isAvailable: hasXimAssets,
        versionOrDetail: hasXimAssets ? "ready" : undefined,
        installHint: "Reinstall xim or run 'npm install && npm run build'",
      },
      {
        id: "pnpm",
        label: "pnpm",
        isRequired: false,
        isAvailable: pnpmVersion !== null,
        versionOrDetail: pnpmVersion ?? undefined,
      },
      {
        id: "uv",
        label: "uv (Python)",
        isRequired: false,
        isAvailable: uvVersion !== null,
        versionOrDetail: uvVersion ?? undefined,
      },
      {
        id: "go",
        label: "Go",
        isRequired: false,
        isAvailable: goVersion !== null,
        versionOrDetail: goVersion ?? undefined,
      },
      {
        id: "cargo",
        label: "Cargo (Rust)",
        isRequired: false,
        isAvailable: cargoVersion !== null,
        versionOrDetail: cargoVersion ?? undefined,
      },
      {
        id: "java",
        label: "Java",
        isRequired: false,
        isAvailable: javaVersion !== null,
        versionOrDetail: javaVersion ?? undefined,
      },
      {
        id: "curl",
        label: "curl",
        isRequired: false,
        isAvailable: curlVersion !== null,
        versionOrDetail: curlVersion ?? undefined,
      },
    ];

    const detectedClientTargets = await this.detectInstalledClients(homeDir);
    const missingRequiredItems = items.filter((item) => item.isRequired && !item.isAvailable);

    return {
      items,
      detectedClientTargets,
      isReadyForSetup: missingRequiredItems.length === 0,
      missingRequiredItems,
    };
  }

  public async checkBinaries(binaries: readonly string[]): Promise<ReadonlyMap<string, boolean>> {
    const result = new Map<string, boolean>();
    await Promise.all(
      binaries.map(async (binary) => {
        const version = await probeBinaryVersion(binary, ["--version"]);
        result.set(binary, version !== null);
      }),
    );
    return result;
  }

  private async detectInstalledClients(homeDir: string): Promise<readonly string[]> {
    const detected: string[] = [];
    for (const probe of CLIENT_HOME_PROBES) {
      if (await filesystemPathService.pathExists(path.join(homeDir, ...probe.relativeSegments))) {
        detected.push(probe.target);
      }
    }
    return detected;
  }
}

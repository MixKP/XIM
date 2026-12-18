import path from "node:path";
import { formatArchitectureSummary } from "../../domain/architecture/architecture-auditor.js";
import {
  DEFAULT_ARCHITECTURE_FILE,
  type ArchitectureRepository,
  type ArchitectureStudioLauncher,
} from "../../domain/architecture/architecture-types.js";
import { parseDrawioXml } from "../../domain/architecture/drawio-xml-parser.js";
import { renderDrawioXml } from "../../domain/architecture/drawio-xml-renderer.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

type ArchMode = "open" | "show" | "import";

interface ParsedArchFlags {
  readonly mode: ArchMode;
  readonly filePath?: string;
  readonly cwd?: string;
  readonly port?: number;
  readonly shouldOpenBrowser: boolean;
  readonly shouldForceImport: boolean;
}

function parseArchFlags(args: readonly string[]): ParsedArchFlags {
  let mode: ArchMode = "open";
  let filePath: string | undefined;
  let cwd: string | undefined;
  let port: number | undefined;
  let shouldOpenBrowser = true;
  let shouldForceImport = false;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "show" || token === "--show" || token === "--summary") {
      mode = "show";
    } else if (token === "import" || token === "--import" || token === "--scan") {
      shouldForceImport = true;
      if (token === "import") {
        mode = "import";
      }
    } else if (token === "open") {
      mode = "open";
    } else if (token === "--no-open") {
      shouldOpenBrowser = false;
    } else if (token === "--file" || token === "-f") {
      filePath = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--cwd") {
      cwd = readRequiredFlagValue(args, index, "--cwd");
      index += 1;
    } else if (token === "--port" || token === "-p") {
      const rawPort = readRequiredFlagValue(args, index, token);
      const parsedPort = Number.parseInt(rawPort, 10);
      if (!Number.isInteger(parsedPort) || parsedPort < 0 || parsedPort > 65535) {
        throw new Error(`${token} must be an integer between 0 and 65535.`);
      }
      port = parsedPort;
      index += 1;
    } else {
      throw new Error(`Unknown option for 'xim arch': ${token}`);
    }
  }

  return { mode, filePath, cwd, port, shouldOpenBrowser, shouldForceImport };
}

export class ArchCommand implements CliCommand {
  public readonly name = "arch";
  public readonly aliases = ["architecture", "diagram"] as const;
  public readonly group = "guides" as const;
  public readonly summary = "arch [open|show|import]";
  public readonly description =
    "Open interactive draw.io web studio with your project architecture auto-imported";
  public readonly usage =
    "arch [open|show|import] [--file docs/architecture.drawio] [--port <n>] [--no-open] [--cwd <dir>]";
  public readonly options = [
    { flags: "open (default)", description: "Launch local draw.io popup studio synced with disk" },
    {
      flags: "show, --show",
      description: "Print parsed architecture summary & Mermaid in terminal",
    },
    {
      flags: "import, --import",
      description: "Re-scan project codebase into docs/architecture.drawio",
    },
    {
      flags: "--file, -f <path>",
      description: "Custom .drawio path (default: docs/architecture.drawio)",
    },
    { flags: "--port, -p <port>", description: "Local studio port (default: automatic free port)" },
    { flags: "--no-open", description: "Skip auto-opening the browser window" },
    { flags: "--cwd <dir>", description: "Target project directory (default: current directory)" },
  ] as const;
  public readonly examples = [
    "xim arch",
    "xim arch import",
    "xim arch show",
    "xim arch --file docs/billing-arch.drawio",
  ] as const;

  private readonly repository: ArchitectureRepository;
  private readonly studioLauncher: ArchitectureStudioLauncher;

  public constructor(
    repository: ArchitectureRepository,
    studioLauncher: ArchitectureStudioLauncher,
  ) {
    this.repository = repository;
    this.studioLauncher = studioLauncher;
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = parseArchFlags(args);
      const workspaceRoot = path.resolve(flags.cwd ?? process.cwd());
      const diagramFilePath = path.resolve(
        workspaceRoot,
        flags.filePath ?? DEFAULT_ARCHITECTURE_FILE,
      );

      if (flags.shouldForceImport) {
        const scanned = await this.repository.scanWorkspaceArchitecture(workspaceRoot);
        const xml = renderDrawioXml(scanned);
        await this.repository.saveDiagramXml(diagramFilePath, xml);
        process.stdout.write(`Imported workspace architecture into ${diagramFilePath}\n`);
      }

      if (flags.mode === "show" || (flags.mode === "import" && !flags.shouldOpenBrowser)) {
        let rawXml = await this.repository.readDiagramXml(diagramFilePath);
        if (rawXml === null) {
          const scanned = await this.repository.scanWorkspaceArchitecture(workspaceRoot);
          rawXml = renderDrawioXml(scanned);
          await this.repository.saveDiagramXml(diagramFilePath, rawXml);
        }
        const parsed = parseDrawioXml(rawXml);
        process.stdout.write(`${formatArchitectureSummary(parsed, diagramFilePath)}\n`);
        return 0;
      }

      const session = await this.studioLauncher.launchStudio({
        diagramFilePath,
        workspaceRoot,
        port: flags.port,
        shouldOpenBrowser: flags.shouldOpenBrowser,
        shouldWaitUntilClosed: true,
      });

      if (session.didAutoImportFromWorkspace) {
        process.stdout.write(
          `Auto-imported workspace architecture to ${session.diagramFilePath}\n`,
        );
      }
      process.stdout.write(
        `xim arch studio running at ${session.studioUrl}\n` +
          `Editing: ${session.diagramFilePath}\n` +
          `Save in draw.io or click 'Approve & Finish' to sync and exit (Ctrl+C to stop).\n`,
      );

      const handleSigint = (): void => {
        void session.closeServer();
      };
      process.once("SIGINT", handleSigint);
      try {
        await session.waitUntilClosed();
      } finally {
        process.off("SIGINT", handleSigint);
      }

      const finalXml = await this.repository.readDiagramXml(diagramFilePath);
      if (finalXml !== null) {
        const parsed = parseDrawioXml(finalXml);
        process.stdout.write(`\n${formatArchitectureSummary(parsed, diagramFilePath)}\n`);
      }

      return 0;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`error: ${message}\n`);
      return 1;
    }
  }
}

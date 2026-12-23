import path from "node:path";
import { architectureAuditService } from "../../../domain/class/architecture-audit-service.js";
import { diagnosticErrorService } from "../../../domain/class/diagnostic-error-service.js";
import { DEFAULT_ARCHITECTURE_FILE } from "../../../domain/model/architecture-diagram.js";
import type { ArchitectureRepository } from "../../../domain/repository/architecture-repository.js";
import type { ArchitectureStudioLauncher } from "../../../domain/interface/architecture-studio-launcher.js";
import { drawioXmlParserService } from "../../../domain/class/drawio-xml-parser-service.js";
import { drawioXmlRendererService } from "../../../domain/class/drawio-xml-renderer-service.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { ArchOptions } from "../options/arch-options.js";

export class ArchCommand implements CliCommand {
  public readonly name = "arch";
  public readonly aliases = ["architecture", "diagram"] as const;
  public readonly group = "guides" as const;
  public readonly summary = "arch [open|show|import]";
  public readonly description =
    "Open interactive draw.io web studio with multi-tab project architecture & UML diagrams auto-imported";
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
      const flags = ArchOptions.fromArgs(args);
      const workspaceRoot = path.resolve(flags.getCwd() ?? process.cwd());
      const diagramFilePath = path.resolve(
        workspaceRoot,
        flags.getFilePath() ?? DEFAULT_ARCHITECTURE_FILE,
      );

      if (flags.getShouldForceImport()) {
        const scanned = await this.repository.scanWorkspaceArchitecture(workspaceRoot);
        const xml = drawioXmlRendererService.renderDrawioXml(scanned);
        await this.repository.saveDiagramXml(diagramFilePath, xml);
        process.stdout.write(`Imported workspace architecture into ${diagramFilePath}\n`);
      }

      if (
        flags.getMode() === "show" ||
        (flags.getMode() === "import" && !flags.getShouldOpenBrowser())
      ) {
        let rawXml = await this.repository.readDiagramXml(diagramFilePath);
        if (rawXml === null) {
          const scanned = await this.repository.scanWorkspaceArchitecture(workspaceRoot);
          rawXml = drawioXmlRendererService.renderDrawioXml(scanned);
          await this.repository.saveDiagramXml(diagramFilePath, rawXml);
        }
        const parsed = drawioXmlParserService.parseDrawioXml(rawXml);
        process.stdout.write(
          `${architectureAuditService.formatArchitectureSummary(parsed, diagramFilePath)}\n`,
        );
        return 0;
      }

      const session = await this.studioLauncher.launchStudio({
        diagramFilePath,
        workspaceRoot,
        port: flags.getPort(),
        shouldOpenBrowser: flags.getShouldOpenBrowser(),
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
        const parsed = drawioXmlParserService.parseDrawioXml(finalXml);
        process.stdout.write(
          `\n${architectureAuditService.formatArchitectureSummary(parsed, diagramFilePath)}\n`,
        );
      }

      return 0;
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim arch", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }
  }
}

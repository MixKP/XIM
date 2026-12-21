import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import { architectureAuditService } from "../../domain/class/architecture-audit-service.js";
import { architectureTechService } from "../../domain/class/architecture-tech-service.js";
import type { ArchitectureRepository } from "../../domain/repository/architecture-repository.js";
import type { ArchitectureStudioLauncher } from "../../domain/interface/architecture-studio-launcher.js";
import type {
  ArchitectureStudioSessionOutcome,
  LaunchArchitectureStudioRequest,
} from "../../domain/model/architecture-diagram.js";
import { drawioXmlParserService } from "../../domain/class/drawio-xml-parser-service.js";
import { drawioXmlRendererService } from "../../domain/class/drawio-xml-renderer-service.js";
import { httpJsonService } from "./http-json-service.js";
import { filesystemPathService } from "./filesystem-path-service.js";
import { architectureStudioPageService } from "./architecture-studio-page-service.js";

const LOOPBACK_HOST = "127.0.0.1";

interface StudioRequestContext {
  readonly diagramFilePath: string;
  readonly htmlPage: string;
  readonly studioUrl: string;
  readonly closeServer: () => Promise<void>;
}

export class HttpArchitectureStudioLauncher implements ArchitectureStudioLauncher {
  private readonly repository: ArchitectureRepository;
  private activeCloseHandler: (() => Promise<void>) | null = null;

  public constructor(repository: ArchitectureRepository) {
    this.repository = repository;
  }

  public async launchStudio(
    request: LaunchArchitectureStudioRequest,
  ): Promise<ArchitectureStudioSessionOutcome> {
    if (this.activeCloseHandler !== null) {
      await this.activeCloseHandler();
      this.activeCloseHandler = null;
    }

    const diagramFilePath = path.resolve(request.diagramFilePath);
    let existingXml = await this.repository.readDiagramXml(diagramFilePath);
    let didAutoImportFromWorkspace = false;

    if (existingXml === null) {
      const scannedSpec = await this.repository.scanWorkspaceArchitecture(request.workspaceRoot);
      existingXml = drawioXmlRendererService.renderDrawioXml(scannedSpec);
      await this.repository.saveDiagramXml(diagramFilePath, existingXml);
      didAutoImportFromWorkspace = true;
    }

    const relativeLabel = path.relative(request.workspaceRoot, diagramFilePath).replace(/\\/g, "/");
    const displayLabel =
      relativeLabel.length > 0 && !relativeLabel.startsWith("..")
        ? relativeLabel
        : path.basename(diagramFilePath);
    const htmlPage = architectureStudioPageService.buildStudioHtmlPage(displayLabel);

    let resolveClosed: (() => void) | null = null;
    const closedPromise = new Promise<void>((resolve) => {
      resolveClosed = resolve;
    });

    let isServerClosed = false;
    let httpServer: Server | null = null;

    const closeServer = async (): Promise<void> => {
      if (isServerClosed) {
        return;
      }
      isServerClosed = true;
      const serverToClose = httpServer;
      if (serverToClose !== null) {
        await new Promise<void>((resolve) => {
          serverToClose.close(() => {
            resolve();
          });
          serverToClose.closeAllConnections();
        });
      }
      if (resolveClosed !== null) {
        resolveClosed();
      }
    };

    let studioUrl = "";
    httpServer = createServer((req, res) => {
      void this.handleRequest(req, res, {
        diagramFilePath,
        htmlPage,
        studioUrl,
        closeServer,
      });
    });

    const listenPort = request.port ?? 0;
    await new Promise<void>((resolve, reject) => {
      httpServer?.once("error", reject);
      httpServer?.listen(listenPort, LOOPBACK_HOST, () => {
        resolve();
      });
    });

    const addressInfo = httpServer.address();
    const boundPort =
      addressInfo !== null && typeof addressInfo !== "string" ? addressInfo.port : listenPort;
    studioUrl = `http://${LOOPBACK_HOST}:${boundPort}`;

    this.activeCloseHandler = closeServer;

    if (request.shouldOpenBrowser) {
      httpJsonService.openUrlInDefaultBrowser(studioUrl);
    }

    return {
      studioUrl,
      diagramFilePath,
      didAutoImportFromWorkspace,
      waitUntilClosed: async (): Promise<void> => {
        if (request.shouldWaitUntilClosed) {
          await closedPromise;
        }
      },
      closeServer,
    };
  }

  private async handleRequest(
    request: IncomingMessage,
    response: ServerResponse,
    context: StudioRequestContext,
  ): Promise<void> {
    const requestUrl = request.url ?? "/";
    const method = request.method ?? "GET";

    if (method === "PUT" || method === "POST") {
      const originHeader = request.headers.origin;
      if (originHeader !== undefined && originHeader !== context.studioUrl) {
        httpJsonService.sendJsonResponse(response, 403, {
          error: "Forbidden cross-origin studio mutation.",
        });
        return;
      }
    }

    if (method === "GET" && (requestUrl === "/" || requestUrl.startsWith("/?"))) {
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end(context.htmlPage);
      return;
    }

    if (method === "GET" && requestUrl === "/api/library.xml") {
      response.writeHead(200, {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      });
      response.end(drawioXmlRendererService.renderDrawioCustomLibraryXml());
      return;
    }

    if (method === "GET" && requestUrl === "/api/diagram") {
      const xml = (await this.repository.readDiagramXml(context.diagramFilePath)) ?? "";
      httpJsonService.sendJsonResponse(response, 200, {
        xml,
        title: path.basename(context.diagramFilePath),
        filePath: context.diagramFilePath,
      });
      return;
    }

    if (method === "PUT" && requestUrl === "/api/diagram") {
      await this.handleSaveDiagram(request, response, context.diagramFilePath);
      return;
    }

    if (method === "POST" && requestUrl === "/api/nodes") {
      await this.handleAppendNode(request, response, context.diagramFilePath);
      return;
    }

    if (method === "POST" && requestUrl === "/api/close") {
      httpJsonService.sendJsonResponse(response, 200, { ok: true });
      setImmediate(() => {
        void context.closeServer();
      });
      return;
    }

    httpJsonService.sendJsonResponse(response, 404, { error: "Not found" });
  }

  private async readValidatedJsonBody(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<{ readonly isOk: true; readonly body: unknown } | { readonly isOk: false }> {
    const outcome = await httpJsonService.readJsonRequestBody(request);
    if (outcome.status === "ok") {
      return { isOk: true, body: outcome.body };
    }
    if (outcome.status === "payload_too_large") {
      httpJsonService.sendJsonResponse(response, 413, {
        error: "Diagram payload exceeds 2 MB limit.",
      });
      return { isOk: false };
    }
    if (outcome.status === "invalid_json") {
      httpJsonService.sendJsonResponse(response, 400, {
        error: "Invalid JSON request body.",
      });
      return { isOk: false };
    }
    httpJsonService.sendJsonResponse(response, 400, {
      error: "Failed to read request body.",
    });
    return { isOk: false };
  }

  private async handleSaveDiagram(
    request: IncomingMessage,
    response: ServerResponse,
    diagramFilePath: string,
  ): Promise<void> {
    try {
      const bodyResult = await this.readValidatedJsonBody(request, response);
      if (!bodyResult.isOk) {
        return;
      }
      const body = bodyResult.body;
      if (!filesystemPathService.isPlainRecord(body) || typeof body["xml"] !== "string") {
        httpJsonService.sendJsonResponse(response, 400, {
          error: "Expected JSON body with string 'xml'.",
        });
        return;
      }
      const xml = body["xml"];
      if (!xml.includes("<mxfile") && !xml.includes("<mxGraphModel")) {
        httpJsonService.sendJsonResponse(response, 400, {
          error: "Invalid draw.io XML: expected '<mxfile' or '<mxGraphModel'.",
        });
        return;
      }
      const parsedSpec = drawioXmlParserService.parseDrawioXml(xml);
      const warnings = architectureAuditService.auditArchitectureBoundaries(parsedSpec);
      await this.repository.saveDiagramXml(diagramFilePath, xml);
      httpJsonService.sendJsonResponse(response, 200, {
        ok: true,
        nodeCount: parsedSpec.nodes.length,
        edgeCount: parsedSpec.edges.length,
        warningCount: warnings.length,
      });
    } catch {
      httpJsonService.sendJsonResponse(response, 500, {
        error: "Failed to save architecture diagram.",
      });
    }
  }

  private async handleAppendNode(
    request: IncomingMessage,
    response: ServerResponse,
    diagramFilePath: string,
  ): Promise<void> {
    try {
      const bodyResult = await this.readValidatedJsonBody(request, response);
      if (!bodyResult.isOk) {
        return;
      }
      const body = bodyResult.body;
      if (!filesystemPathService.isPlainRecord(body) || typeof body["tech"] !== "string") {
        httpJsonService.sendJsonResponse(response, 400, {
          error: "Expected JSON body with string 'tech'.",
        });
        return;
      }
      const techSlug = architectureTechService.normalizeTechSlug(body["tech"]);
      if (techSlug === undefined) {
        httpJsonService.sendJsonResponse(response, 400, {
          error: `Unknown tech slug '${body["tech"]}'.`,
        });
        return;
      }
      const customLabel = typeof body["label"] === "string" ? body["label"] : undefined;
      const currentXml = await this.repository.readDiagramXml(diagramFilePath);
      if (currentXml === null) {
        httpJsonService.sendJsonResponse(response, 404, { error: "Diagram file not found." });
        return;
      }
      const currentSpec = drawioXmlParserService.parseDrawioXml(currentXml);
      const updatedSpec = drawioXmlRendererService.appendTechNodeToDiagram(
        currentSpec,
        techSlug,
        customLabel,
      );
      const updatedXml = drawioXmlRendererService.renderDrawioXml(updatedSpec);
      const warnings = architectureAuditService.auditArchitectureBoundaries(updatedSpec);
      await this.repository.saveDiagramXml(diagramFilePath, updatedXml);
      httpJsonService.sendJsonResponse(response, 200, {
        ok: true,
        xml: updatedXml,
        nodeCount: updatedSpec.nodes.length,
        edgeCount: updatedSpec.edges.length,
        warningCount: warnings.length,
      });
    } catch {
      httpJsonService.sendJsonResponse(response, 500, {
        error: "Failed to update architecture diagram.",
      });
    }
  }
}

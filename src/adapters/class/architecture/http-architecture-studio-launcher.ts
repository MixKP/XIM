import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import { architectureAuditService } from "../../../domain/class/architecture/architecture-audit-service.js";
import { architectureMarkdownService } from "../../../domain/class/architecture/architecture-markdown-service.js";
import { architectureTechService } from "../../../domain/class/architecture/architecture-tech-service.js";
import { diagramSvgPreviewService } from "../../../domain/class/architecture/diagram-svg-preview-service.js";
import type { ArchitectureRepository } from "../../../domain/repository/architecture-repository.js";
import type { ArchitectureStudioLauncher } from "../../../domain/interface/architecture-studio-launcher.js";
import type {
  ArchitectureStudioSessionOutcome,
  LaunchArchitectureStudioRequest,
} from "../../../domain/model/architecture-diagram.js";
import {
  UML_DIAGRAM_PAGE_KINDS,
  type UmlDiagramPageKind,
} from "../../../domain/model/uml-diagram.js";
import { drawioUmlRendererService } from "../../../domain/class/architecture/drawio-uml-renderer-service.js";
import { drawioXmlParserService } from "../../../domain/class/architecture/drawio-xml-parser-service.js";
import { drawioXmlRendererService } from "../../../domain/class/architecture/drawio-xml-renderer-service.js";
import { httpJsonService } from "../foundation/http-json-service.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";
import { architectureStudioPageService } from "./architecture-studio-page-service.js";

const LOOPBACK_HOST = "127.0.0.1";
const ALLOWED_FETCH_SITES: ReadonlySet<string> = new Set(["same-origin", "none"]);
const JSON_MUTATION_ROUTES: ReadonlySet<string> = new Set([
  "PUT /api/diagram",
  "POST /api/nodes",
  "POST /api/uml-pages",
  "POST /api/export-markdown",
]);

interface StudioRequestContext {
  readonly diagramFilePath: string;
  readonly workspaceRoot: string;
  readonly displayLabel: string;
  readonly expectedHost: string;
  readonly studioUrl: string;
  readonly closeServer: () => Promise<void>;
}

type StudioSecurityCheckOutcome =
  | { readonly isAllowed: true }
  | { readonly isAllowed: false; readonly statusCode: number; readonly errorMessage: string };

const buildStudioCspHeader = (cspNonce: string): string => {
  return [
    "default-src 'none'",
    `script-src 'nonce-${cspNonce}'`,
    `style-src 'nonce-${cspNonce}'`,
    "connect-src 'self'",
    "img-src 'self' data:",
    "frame-src https://embed.diagrams.net",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join("; ");
};

const isAllowedMutationOrigin = (request: IncomingMessage, studioUrl: string): boolean => {
  const originHeader = request.headers.origin;
  if (originHeader !== undefined && originHeader !== studioUrl) {
    return false;
  }
  const refererHeader = request.headers.referer;
  if (
    refererHeader !== undefined &&
    refererHeader !== studioUrl &&
    !refererHeader.startsWith(`${studioUrl}/`)
  ) {
    return false;
  }
  return true;
};

const validateStudioRequestSecurity = (
  request: IncomingMessage,
  context: StudioRequestContext,
): StudioSecurityCheckOutcome => {
  if (request.headers.host !== context.expectedHost) {
    return { isAllowed: false, statusCode: 403, errorMessage: "Forbidden host header." };
  }

  const secFetchSite = request.headers["sec-fetch-site"];
  if (typeof secFetchSite === "string" && !ALLOWED_FETCH_SITES.has(secFetchSite)) {
    return {
      isAllowed: false,
      statusCode: 403,
      errorMessage: "Forbidden cross-site studio request.",
    };
  }

  const method = request.method ?? "GET";
  if (
    (method === "PUT" || method === "POST") &&
    !isAllowedMutationOrigin(request, context.studioUrl)
  ) {
    return {
      isAllowed: false,
      statusCode: 403,
      errorMessage: "Forbidden cross-origin studio mutation.",
    };
  }

  const requestUrl = request.url ?? "/";
  if (JSON_MUTATION_ROUTES.has(`${method} ${requestUrl}`)) {
    const contentType = request.headers["content-type"] ?? "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
      return {
        isAllowed: false,
        statusCode: 415,
        errorMessage: "Expected Content-Type 'application/json'.",
      };
    }
  }

  return { isAllowed: true };
};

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
    let expectedHost = "";
    httpServer = createServer((req, res) => {
      void this.handleRequest(req, res, {
        diagramFilePath,
        workspaceRoot: path.resolve(request.workspaceRoot),
        displayLabel,
        expectedHost,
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
    expectedHost = `${LOOPBACK_HOST}:${boundPort}`;
    studioUrl = `http://${expectedHost}`;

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
    const securityCheck = validateStudioRequestSecurity(request, context);
    if (!securityCheck.isAllowed) {
      httpJsonService.sendJsonResponse(response, securityCheck.statusCode, {
        error: securityCheck.errorMessage,
      });
      return;
    }

    const requestUrl = request.url ?? "/";
    const method = request.method ?? "GET";

    if (method === "GET" && (requestUrl === "/" || requestUrl.startsWith("/?"))) {
      this.serveStudioHtml(response, context.displayLabel);
      return;
    }

    await this.dispatchApiRoute(`${method} ${requestUrl}`, request, response, context);
  }

  private serveStudioHtml(response: ServerResponse, displayLabel: string): void {
    const cspNonce = randomBytes(16).toString("base64");
    const htmlPage = architectureStudioPageService.buildStudioHtmlPage(displayLabel, cspNonce);
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": buildStudioCspHeader(cspNonce),
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    response.end(htmlPage);
  }

  private async dispatchApiRoute(
    routeKey: string,
    request: IncomingMessage,
    response: ServerResponse,
    context: StudioRequestContext,
  ): Promise<void> {
    if (routeKey === "GET /api/library.xml") {
      response.writeHead(200, {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Cross-Origin-Resource-Policy": "same-origin",
      });
      response.end(drawioXmlRendererService.renderDrawioCustomLibraryXml());
      return;
    }

    if (routeKey === "GET /api/diagram") {
      const xml = (await this.repository.readDiagramXml(context.diagramFilePath)) ?? "";
      httpJsonService.sendJsonResponse(response, 200, {
        xml,
        title: path.basename(context.diagramFilePath),
        displayPath: context.displayLabel,
      });
      return;
    }

    if (routeKey === "PUT /api/diagram") {
      await this.handleSaveDiagram(request, response, context.diagramFilePath);
      return;
    }

    if (routeKey === "POST /api/nodes") {
      await this.handleAppendNode(request, response, context.diagramFilePath);
      return;
    }

    if (routeKey === "POST /api/uml-pages") {
      await this.handleAppendUmlPage(request, response, context.diagramFilePath);
      return;
    }

    if (routeKey === "GET /api/mermaid") {
      await this.handleGetMermaid(response, context);
      return;
    }

    if (routeKey === "POST /api/export-markdown") {
      await this.handleExportMarkdown(response, context);
      return;
    }

    if (routeKey === "POST /api/close") {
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
        umlTabCount: parsedSpec.umlPages?.length ?? 0,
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
        umlTabCount: updatedSpec.umlPages?.length ?? 0,
        warningCount: warnings.length,
      });
    } catch {
      httpJsonService.sendJsonResponse(response, 500, {
        error: "Failed to update architecture diagram.",
      });
    }
  }

  private async handleAppendUmlPage(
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
      if (!filesystemPathService.isPlainRecord(body) || typeof body["kind"] !== "string") {
        httpJsonService.sendJsonResponse(response, 400, {
          error: "Expected JSON body with string 'kind'.",
        });
        return;
      }
      const kind: UmlDiagramPageKind | undefined = UML_DIAGRAM_PAGE_KINDS.find(
        (candidate) => candidate === body["kind"],
      );
      if (kind === undefined) {
        httpJsonService.sendJsonResponse(response, 400, {
          error: `Unknown UML page kind '${body["kind"]}'.`,
        });
        return;
      }
      const customTitle = typeof body["title"] === "string" ? body["title"] : undefined;
      const currentXml = await this.repository.readDiagramXml(diagramFilePath);
      if (currentXml === null) {
        httpJsonService.sendJsonResponse(response, 404, { error: "Diagram file not found." });
        return;
      }
      const currentSpec = drawioXmlParserService.parseDrawioXml(currentXml);
      const updatedSpec = drawioUmlRendererService.appendStarterUmlPage(
        currentSpec,
        kind,
        customTitle,
      );
      const updatedXml = drawioXmlRendererService.renderDrawioXml(updatedSpec);
      const warnings = architectureAuditService.auditArchitectureBoundaries(updatedSpec);
      await this.repository.saveDiagramXml(diagramFilePath, updatedXml);
      httpJsonService.sendJsonResponse(response, 200, {
        ok: true,
        xml: updatedXml,
        nodeCount: updatedSpec.nodes.length,
        edgeCount: updatedSpec.edges.length,
        umlTabCount: updatedSpec.umlPages?.length ?? 0,
        warningCount: warnings.length,
      });
    } catch {
      httpJsonService.sendJsonResponse(response, 500, {
        error: "Failed to append UML diagram tab.",
      });
    }
  }

  private async handleGetMermaid(
    response: ServerResponse,
    context: StudioRequestContext,
  ): Promise<void> {
    try {
      const currentXml = await this.repository.readDiagramXml(context.diagramFilePath);
      if (currentXml === null) {
        httpJsonService.sendJsonResponse(response, 404, { error: "Diagram file not found." });
        return;
      }
      const spec = drawioXmlParserService.parseDrawioXml(currentXml);
      const markdown = architectureMarkdownService.renderArchitectureMarkdown(spec);
      const tabs = architectureMarkdownService.buildMermaidTabItems(spec).map((tab) => ({
        id: tab.id,
        title: tab.title,
        kind: tab.kind,
        mermaidCode: tab.mermaidCode,
        svgDataUri: diagramSvgPreviewService.renderTabSvgDataUri(spec, tab.id),
      }));
      const mdFilePath = path.join(path.dirname(context.diagramFilePath), "ARCHITECTURE.md");
      const relMd = path.relative(context.workspaceRoot, mdFilePath).replace(/\\/g, "/");
      const displayMarkdownPath =
        relMd.length > 0 && !relMd.startsWith("..") ? relMd : "ARCHITECTURE.md";
      httpJsonService.sendJsonResponse(response, 200, {
        title: spec.title,
        displayMarkdownPath,
        markdown,
        tabs,
      });
    } catch {
      httpJsonService.sendJsonResponse(response, 500, {
        error: "Failed to render Mermaid architecture view.",
      });
    }
  }

  private async handleExportMarkdown(
    response: ServerResponse,
    context: StudioRequestContext,
  ): Promise<void> {
    try {
      const currentXml = await this.repository.readDiagramXml(context.diagramFilePath);
      if (currentXml === null) {
        httpJsonService.sendJsonResponse(response, 404, { error: "Diagram file not found." });
        return;
      }
      const spec = drawioXmlParserService.parseDrawioXml(currentXml);
      const markdown = architectureMarkdownService.renderArchitectureMarkdown(spec);
      const mdFilePath = path.join(path.dirname(context.diagramFilePath), "ARCHITECTURE.md");
      if (this.repository.saveMarkdownDoc !== undefined) {
        await this.repository.saveMarkdownDoc(mdFilePath, markdown);
      } else {
        await this.repository.saveDiagramXml(mdFilePath, markdown);
      }
      const relMd = path.relative(context.workspaceRoot, mdFilePath).replace(/\\/g, "/");
      const displayPath = relMd.length > 0 && !relMd.startsWith("..") ? relMd : "ARCHITECTURE.md";
      const tabCount = architectureMarkdownService.buildMermaidTabItems(spec).length;
      httpJsonService.sendJsonResponse(response, 200, {
        ok: true,
        displayPath,
        tabCount,
      });
    } catch {
      httpJsonService.sendJsonResponse(response, 500, {
        error: "Failed to export ARCHITECTURE.md.",
      });
    }
  }
}

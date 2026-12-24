import type { ArchitectureDiagramSpec } from "../../model/architecture-diagram.js";
import {
  UML_25_DISPLAY_STEREOTYPE,
  UML_STEREOTYPE_PALETTE,
  type UmlClassDiagramPageSpec,
  type UmlDiagramPageSpec,
  type UmlSequenceDiagramPageSpec,
  type UmlStateDiagramPageSpec,
  type UmlUseCaseDiagramPageSpec,
} from "../../model/uml-diagram.js";
import { architecturePaletteService } from "./architecture-palette-service.js";
import { umlClassLayoutService } from "./uml-class-layout-service.js";
import { xmlTextService } from "../foundation/xml-text-service.js";

const SVG_FONT_SANS = "-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif";
const SVG_FONT_MONO = "Courier New,monospace";

const encodeSvgDataUri = (svgMarkup: string): string => {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
};

const wrapSvgCanvas = (width: number, height: number, title: string, body: string): string => {
  const safeTitle = xmlTextService.escapeXml(title);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    "<defs>",
    '<marker id="arr-solid" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#1E293B"/></marker>',
    '<marker id="arr-hollow" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M 1 1 L 11 6 L 1 11 z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.5"/></marker>',
    '<marker id="arr-open" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#1E293B" stroke-width="1.5"/></marker>',
    "</defs>",
    `<rect width="${width}" height="${height}" fill="#F8FAFC"/>`,
    `<text x="${Math.round(width / 2)}" y="34" text-anchor="middle" font-family="${SVG_FONT_SANS}" font-size="18" font-weight="700" fill="#0F172A">${safeTitle}</text>`,
    body,
    "</svg>",
  ].join("");
};

const renderOverviewSvg = (spec: ArchitectureDiagramSpec): string => {
  const layers = spec.layers;
  const nodeCountByLayer = new Map<string, number>();
  for (const node of spec.nodes) {
    if (node.layerId !== undefined) {
      nodeCountByLayer.set(node.layerId, (nodeCountByLayer.get(node.layerId) ?? 0) + 1);
    }
  }
  const boxW = 360;
  const boxH = 54;
  const gapY = 38;
  const startX = 120;
  const startY = 64;
  const yByLayerId = new Map<string, number>();
  const parts: string[] = [];

  for (let idx = 0; idx < layers.length; idx += 1) {
    const layer = layers[idx];
    if (layer === undefined) {
      continue;
    }
    const y = startY + idx * (boxH + gapY);
    yByLayerId.set(layer.id, y);
    const palette = architecturePaletteService.resolvePalette(layer.kind ?? "module");
    const count = nodeCountByLayer.get(layer.id) ?? 0;
    const label = xmlTextService.escapeXml(`${layer.label} (${count})`);
    parts.push(
      `<rect x="${startX}" y="${y}" width="${boxW}" height="${boxH}" rx="10" fill="${palette.headerFill}" stroke="${palette.stroke}" stroke-width="1.8"/>`,
      `<text x="${startX + boxW / 2}" y="${y + 32}" text-anchor="middle" font-family="${SVG_FONT_SANS}" font-size="14" font-weight="600" fill="${palette.headerText}">${label}</text>`,
    );
  }

  const nodeLayer = new Map(spec.nodes.map((node) => [node.id, node.layerId ?? ""]));
  const seen = new Set<string>();
  let laneOffset = 0;
  for (const edge of spec.edges) {
    const fromL = nodeLayer.get(edge.from) ?? "";
    const toL = nodeLayer.get(edge.to) ?? "";
    const fromY = yByLayerId.get(fromL);
    const toY = yByLayerId.get(toL);
    if (fromY === undefined || toY === undefined || fromL === toL || seen.has(`${fromL}->${toL}`)) {
      continue;
    }
    seen.add(`${fromL}->${toL}`);
    const edgeX = startX + boxW + 24 + laneOffset * 18;
    laneOffset += 1;
    parts.push(
      `<path d="M ${startX + boxW} ${fromY + boxH / 2} H ${edgeX} V ${toY + boxH / 2} H ${startX + boxW + 4}" fill="none" stroke="#334155" stroke-width="1.8" marker-end="url(#arr-solid)"/>`,
    );
  }

  const width = Math.max(640, startX + boxW + 80 + laneOffset * 18);
  const height = Math.max(260, startY + Math.max(1, layers.length) * (boxH + gapY) + 24);
  return wrapSvgCanvas(width, height, `${spec.title} — Layer Overview`, parts.join(""));
};

const renderUmlClassSvg = (page: UmlClassDiagramPageSpec): string => {
  const { placedClasses, totalRows } = umlClassLayoutService.orderAndPlaceClasses(page, 3);
  const cardW = 304;
  const alleyW = 92;
  const padX = 44;
  const gapY = 36;
  const rowHeights = new Array<number>(totalRows).fill(104);
  for (const item of placedClasses) {
    const h = umlClassLayoutService.computeClassDimensions(item.cls).totalH;
    if (h > (rowHeights[item.globalRow] ?? 0)) {
      rowHeights[item.globalRow] = h;
    }
  }
  const rowY: number[] = [];
  let cursorY = 64;
  for (let row = 0; row < totalRows; row += 1) {
    rowY.push(cursorY);
    cursorY += (rowHeights[row] ?? 104) + gapY;
  }

  const rectById = new Map<
    string,
    {
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly col: number;
    }
  >();
  const cardParts: string[] = [];

  for (const item of placedClasses) {
    const dims = umlClassLayoutService.computeClassDimensions(item.cls);
    const palette = UML_STEREOTYPE_PALETTE[dims.stereotype];
    const x = padX + item.col * (cardW + alleyW);
    const y = rowY[item.globalRow] ?? 64;
    rectById.set(item.cls.id, { x, y, w: cardW, h: dims.totalH, col: item.col });
    const titleY = dims.stereotype === "class" ? y + 20 : y + 32;
    const displayStereo = UML_25_DISPLAY_STEREOTYPE[dims.stereotype];
    const stereoLine =
      displayStereo.length === 0
        ? ""
        : `<text x="${x + cardW / 2}" y="${y + 15}" text-anchor="middle" font-family="${SVG_FONT_SANS}" font-size="10" font-style="italic" fill="#334155">«${xmlTextService.escapeXml(displayStereo)}»</text>`;
    const attrLines = (item.cls.attributes ?? [])
      .map(
        (attr, idx) =>
          `<text x="${x + 10}" y="${y + dims.headerH + 16 + idx * 17}" font-family="${SVG_FONT_MONO}" font-size="10.5" fill="#0F172A">${xmlTextService.escapeXml(attr.slice(0, 42))}</text>`,
      )
      .join("");
    const methodTop = y + dims.headerH + dims.attrH + 8;
    const methodLines = (item.cls.methods ?? [])
      .map(
        (method, idx) =>
          `<text x="${x + 10}" y="${methodTop + 16 + idx * 17}" font-family="${SVG_FONT_MONO}" font-size="10.5" fill="#0F172A">${xmlTextService.escapeXml(method.slice(0, 32))}</text>`,
      )
      .join("");
    cardParts.push(
      `<rect x="${x}" y="${y}" width="${cardW}" height="${dims.totalH}" rx="8" fill="#FFFFFF" stroke="${palette.stroke}" stroke-width="1.8"/>`,
      `<path d="M ${x} ${y + dims.headerH} V ${y + 8} Q ${x} ${y} ${x + 8} ${y} H ${x + cardW - 8} Q ${x + cardW} ${y} ${x + cardW} ${y + 8} V ${y + dims.headerH} Z" fill="${palette.headerFill}" stroke="${palette.stroke}" stroke-width="1.8"/>`,
      stereoLine,
      `<text x="${x + cardW / 2}" y="${titleY}" text-anchor="middle" font-family="${SVG_FONT_SANS}" font-size="12.5" font-weight="700" fill="#0F172A">${xmlTextService.escapeXml(item.cls.name)}</text>`,
      attrLines,
      `<line x1="${x}" y1="${y + dims.headerH + dims.attrH + 4}" x2="${x + cardW}" y2="${y + dims.headerH + dims.attrH + 4}" stroke="${palette.stroke}" stroke-width="1.2"/>`,
      methodLines,
    );
  }

  const edgeParts: string[] = [];
  for (const rel of page.relations ?? []) {
    const src = rectById.get(rel.from);
    const tgt = rectById.get(rel.to);
    if (src === undefined || tgt === undefined) {
      continue;
    }
    const isRight = tgt.col >= src.col;
    const startX = isRight ? src.x + src.w : src.x;
    const endX = isRight ? tgt.x : tgt.x + tgt.w;
    const startY = Math.round(src.y + src.h / 2);
    const endY = Math.round(tgt.y + tgt.h / 2);
    const midX = Math.round((startX + endX) / 2);
    const dash =
      rel.kind === "implements" || rel.kind === "dependency" ? ' stroke-dasharray="6 4"' : "";
    const marker =
      rel.kind === "extends" || rel.kind === "implements" ? "url(#arr-hollow)" : "url(#arr-open)";
    edgeParts.push(
      `<path d="M ${startX} ${startY} H ${midX} V ${endY} H ${endX}" fill="none" stroke="#1E293B" stroke-width="1.6"${dash} marker-end="${marker}"/>`,
    );
  }

  const width = Math.max(760, padX * 2 + 3 * cardW + 2 * alleyW);
  const height = Math.max(320, cursorY + 24);
  return wrapSvgCanvas(width, height, page.title, `${edgeParts.join("")}${cardParts.join("")}`);
};

const collectSimpleUmlLabels = (
  page: UmlSequenceDiagramPageSpec | UmlUseCaseDiagramPageSpec | UmlStateDiagramPageSpec,
): readonly string[] => {
  if (page.diagramKind === "uml-sequence") {
    return page.participants.map((p) => p.label);
  }
  if (page.diagramKind === "uml-use-case") {
    return page.useCases.map((uc) => uc.label);
  }
  return page.states.map((st) => st.label);
};

const renderSimpleUmlSvg = (
  page: UmlSequenceDiagramPageSpec | UmlUseCaseDiagramPageSpec | UmlStateDiagramPageSpec,
): string => {
  const labels = collectSimpleUmlLabels(page);
  const boxW = 176;
  const gapX = 36;
  const startX = 40;
  const parts = labels.map((label, idx) => {
    const x = startX + idx * (boxW + gapX);
    return [
      `<rect x="${x}" y="88" width="${boxW}" height="52" rx="10" fill="#BAE6FD" stroke="#1E293B" stroke-width="1.6"/>`,
      `<text x="${x + boxW / 2}" y="118" text-anchor="middle" font-family="${SVG_FONT_SANS}" font-size="12" font-weight="600" fill="#0F172A">${xmlTextService.escapeXml(label)}</text>`,
    ].join("");
  });
  const width = Math.max(640, startX * 2 + Math.max(1, labels.length) * (boxW + gapX));
  return wrapSvgCanvas(width, 220, page.title, parts.join(""));
};

const renderTabSvgDataUri = (spec: ArchitectureDiagramSpec, tabId: string): string => {
  if (tabId === "overview" || tabId === "components") {
    return encodeSvgDataUri(renderOverviewSvg(spec));
  }
  const umlPage: UmlDiagramPageSpec | undefined = (spec.umlPages ?? []).find(
    (page) => page.id === tabId,
  );
  if (umlPage === undefined) {
    return encodeSvgDataUri(renderOverviewSvg(spec));
  }
  if (umlPage.diagramKind === "uml-class") {
    return encodeSvgDataUri(renderUmlClassSvg(umlPage));
  }
  return encodeSvgDataUri(renderSimpleUmlSvg(umlPage));
};

class DiagramSvgPreviewService {
  public renderTabSvgDataUri(spec: ArchitectureDiagramSpec, tabId: string): string {
    return renderTabSvgDataUri(spec, tabId);
  }
}

export const diagramSvgPreviewService = new DiagramSvgPreviewService();

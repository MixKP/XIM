import type {
  AlleyBounds,
  CorridorBounds,
  GridEdgeInput,
  GridNodePlacement,
  PositionedBoxRect,
} from "../../model/diagram-layout.js";
import {
  UML_RELATION_STYLE_LOOKUP,
  type UmlUseCaseDiagramPageSpec,
  type UmlUseCaseLinkKind,
  type UmlUseCaseLinkSpec,
} from "../../model/uml-diagram.js";
import { xmlTextService } from "../foundation/xml-text-service.js";
import { orthogonalEdgeRouterService } from "./orthogonal-edge-router-service.js";

const BOUNDARY_X = 210;
const BOUNDARY_Y = 40;
const BOUNDARY_WIDTH = 552;
const LEFT_ACTOR_X = 80;
const RIGHT_ACTOR_X = 852;
const ACTOR_WIDTH = 40;
const ACTOR_HEIGHT = 72;
const UC_WIDTH = 204;
const UC_HEIGHT = 64;
const UC_COL1_REL_X = 40;
const UC_COL2_REL_X = 308;
const ROW_ORIGIN_Y = 100;
const ROW_STEP_Y = 116;

const USE_CASE_ALLEY_BOUNDS: readonly AlleyBounds[] = [
  { leftX: 16, rightX: LEFT_ACTOR_X },
  { leftX: LEFT_ACTOR_X + ACTOR_WIDTH, rightX: BOUNDARY_X + UC_COL1_REL_X },
  {
    leftX: BOUNDARY_X + UC_COL1_REL_X + UC_WIDTH,
    rightX: BOUNDARY_X + UC_COL2_REL_X,
  },
  { leftX: BOUNDARY_X + UC_COL2_REL_X + UC_WIDTH, rightX: RIGHT_ACTOR_X },
  { leftX: RIGHT_ACTOR_X + ACTOR_WIDTH, rightX: RIGHT_ACTOR_X + ACTOR_WIDTH + 64 },
];

const toSafeId = (prefix: string, rawId: string): string => {
  const cleaned = rawId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-");
  return `${prefix}-${cleaned.length > 0 ? cleaned : "item"}`;
};

const buildUseCaseCorridors = (
  totalRows: number,
): { readonly corridors: readonly CorridorBounds[]; readonly rowBypassTops: readonly number[] } => {
  const corridors: CorridorBounds[] = [{ topY: BOUNDARY_Y + 34, bottomY: ROW_ORIGIN_Y }];
  const rowBypassTops: number[] = [];

  for (let row = 0; row < totalRows; row += 1) {
    const rowBottom = ROW_ORIGIN_Y + row * ROW_STEP_Y + ACTOR_HEIGHT;
    const nextRowTop = ROW_ORIGIN_Y + (row + 1) * ROW_STEP_Y;
    corridors.push({ topY: rowBottom, bottomY: nextRowTop });
    rowBypassTops.push(rowBottom);
  }
  return { corridors, rowBypassTops };
};

const resolveUseCaseLinkBaseStyle = (kind: UmlUseCaseLinkKind): string => {
  if (kind === "include") {
    return `${UML_RELATION_STYLE_LOOKUP.include}ximRel=include;`;
  }
  if (kind === "extend") {
    return `${UML_RELATION_STYLE_LOOKUP.extend}ximRel=extend;`;
  }
  return "edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#475569;strokeWidth=1.4;endArrow=none;labelBackgroundColor=#FFFFFF;ximRel=association;";
};

const appendUseCaseActorCells = (
  actors: UmlUseCaseDiagramPageSpec["actors"],
  idMap: ReadonlyMap<string, string>,
  boxesById: ReadonlyMap<string, PositionedBoxRect>,
  lines: string[],
): void => {
  for (const actor of actors) {
    const box = boxesById.get(actor.id);
    const cellId = idMap.get(actor.id);
    if (box === undefined || cellId === undefined) {
      continue;
    }
    const isRight = actor.side === "right";
    const side = isRight ? "right" : "left";
    const fill = isRight ? "#FEF3C7" : "#EFF6FF";
    const stroke = isRight ? "#92400E" : "#1E3A8A";
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(cellId)}" value="${xmlTextService.escapeXml(actor.label)}" style="shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;fillColor=${fill};strokeColor=${stroke};fontColor=#0F172A;fontSize=12;ximUml=actor;ximSide=${side};" vertex="1" parent="1">`,
      `          <mxGeometry x="${box.x}" y="${box.y}" width="${ACTOR_WIDTH}" height="${ACTOR_HEIGHT}" as="geometry" />`,
      "        </mxCell>",
    );
  }
};

const appendUseCaseLinkCells = (
  links: readonly UmlUseCaseLinkSpec[],
  placements: readonly GridNodePlacement[],
  totalRows: number,
  idMap: ReadonlyMap<string, string>,
  boxesById: ReadonlyMap<string, PositionedBoxRect>,
): readonly string[] => {
  const edgeInputs: GridEdgeInput[] = links.map((link, idx) => ({
    id: `uml-uc-link-${idx + 1}`,
    from: link.from,
    to: link.to,
  }));
  const linkById = new Map<string, UmlUseCaseLinkSpec>(
    links.map((link, idx) => [`uml-uc-link-${idx + 1}`, link]),
  );
  const routingPlan = orthogonalEdgeRouterService.planGridCorridors(
    placements,
    edgeInputs,
    4,
    totalRows,
    true,
  );
  const { corridors, rowBypassTops } = buildUseCaseCorridors(totalRows);
  const routedEdges = orthogonalEdgeRouterService.routeGridEdges(routingPlan, {
    boxesById,
    alleyBounds: USE_CASE_ALLEY_BOUNDS,
    corridors,
    rowBypassTops,
  });

  const linkLines: string[] = [];
  for (const routed of routedEdges) {
    const link = linkById.get(routed.id);
    const sourceId = idMap.get(routed.from);
    const targetId = idMap.get(routed.to);
    if (link === undefined || sourceId === undefined || targetId === undefined) {
      continue;
    }
    const kind = link.kind ?? "association";
    const fallback = kind === "include" ? "<<include>>" : kind === "extend" ? "<<extend>>" : "";
    const labelText = link.label !== undefined ? link.label.trim() : fallback;
    const style = `${resolveUseCaseLinkBaseStyle(kind)}${orthogonalEdgeRouterService.buildPortStyleSuffix(routed)}`;
    linkLines.push(
      `        <mxCell id="${xmlTextService.escapeXml(routed.id)}" value="${xmlTextService.escapeXml(labelText)}" style="${style}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      ...orthogonalEdgeRouterService.renderEdgeGeometryLines(routed.waypoints, "          "),
      "        </mxCell>",
    );
  }
  return linkLines;
};

const renderUmlUseCasePage = (page: UmlUseCaseDiagramPageSpec, tabIndex: number): string => {
  const lines: string[] = [];
  const idMap = new Map<string, string>();
  const boxesById = new Map<string, PositionedBoxRect>();
  const placements: GridNodePlacement[] = [];

  let leftCount = 0;
  let rightCount = 0;
  for (const actor of page.actors) {
    const isRight = actor.side === "right";
    const row = isRight ? rightCount : leftCount;
    if (isRight) {
      rightCount += 1;
    } else {
      leftCount += 1;
    }
    const col = isRight ? 3 : 0;
    const x = isRight ? RIGHT_ACTOR_X : LEFT_ACTOR_X;
    const y = ROW_ORIGIN_Y + row * ROW_STEP_Y;
    idMap.set(actor.id, toSafeId("uml-actor", actor.id));
    boxesById.set(actor.id, {
      id: actor.id,
      x,
      y,
      width: ACTOR_WIDTH,
      height: ACTOR_HEIGHT,
      globalRow: row,
      col,
    });
    placements.push({
      id: actor.id,
      globalRow: row,
      col,
      width: ACTOR_WIDTH,
      height: ACTOR_HEIGHT,
    });
  }

  const ucRows = Math.max(1, Math.ceil(page.useCases.length / 2));
  const totalRows = Math.max(ucRows, leftCount, rightCount, 1);
  const boundaryHeight = Math.max(280, ROW_ORIGIN_Y - BOUNDARY_Y + ucRows * ROW_STEP_Y + 24);

  lines.push(
    `        <mxCell id="uml-sys-boundary" value="${xmlTextService.escapeXml(page.systemName)}" style="swimlane;startSize=34;rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor=#F1F5F9;swimlaneFillColor=#F8FAFC;strokeColor=#334155;strokeWidth=1.5;fontColor=#0F172A;fontStyle=1;fontSize=13;ximUml=system-boundary;" vertex="1" parent="1">`,
    `          <mxGeometry x="${BOUNDARY_X}" y="${BOUNDARY_Y}" width="${BOUNDARY_WIDTH}" height="${boundaryHeight}" as="geometry" />`,
    "        </mxCell>",
  );
  appendUseCaseActorCells(page.actors, idMap, boxesById, lines);

  for (let index = 0; index < page.useCases.length; index += 1) {
    const uc = page.useCases[index];
    if (uc === undefined) {
      continue;
    }
    const row = Math.floor(index / 2);
    const isSecondCol = index % 2 === 1;
    const relX = isSecondCol ? UC_COL2_REL_X : UC_COL1_REL_X;
    const relY = ROW_ORIGIN_Y - BOUNDARY_Y + row * ROW_STEP_Y;
    const cellId = toSafeId("uml-uc", uc.id);
    idMap.set(uc.id, cellId);
    boxesById.set(uc.id, {
      id: uc.id,
      x: BOUNDARY_X + relX,
      y: BOUNDARY_Y + relY,
      width: UC_WIDTH,
      height: UC_HEIGHT,
      globalRow: row,
      col: isSecondCol ? 2 : 1,
    });
    placements.push({
      id: uc.id,
      globalRow: row,
      col: isSecondCol ? 2 : 1,
      width: UC_WIDTH,
      height: UC_HEIGHT,
    });
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(cellId)}" value="${xmlTextService.escapeXml(uc.label)}" style="ellipse;whiteSpace=wrap;html=1;fillColor=#DBEAFE;strokeColor=#2563EB;strokeWidth=1.5;fontColor=#1E3A8A;fontSize=12;ximUml=use-case;" vertex="1" parent="uml-sys-boundary">`,
      `          <mxGeometry x="${relX}" y="${relY}" width="${UC_WIDTH}" height="${UC_HEIGHT}" as="geometry" />`,
      "        </mxCell>",
    );
  }

  lines.push(...appendUseCaseLinkCells(page.links ?? [], placements, totalRows, idMap, boxesById));

  const pageHeight = Math.max(520, BOUNDARY_Y + boundaryHeight + 60);
  return [
    `  <diagram id="${xmlTextService.escapeXml(toSafeId(`xim-uml-uc-${tabIndex}`, page.id))}" name="${xmlTextService.escapeXml(page.title)}">`,
    `    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="980" pageHeight="${pageHeight}" math="0" shadow="0">`,
    "      <root>",
    '        <mxCell id="0" />',
    '        <mxCell id="1" parent="0" />',
    ...lines,
    "      </root>",
    "    </mxGraphModel>",
    "  </diagram>",
  ].join("\n");
};

class DrawioUmlUseCaseRendererService {
  public renderUmlUseCasePage(page: UmlUseCaseDiagramPageSpec, tabIndex: number): string {
    return renderUmlUseCasePage(page, tabIndex);
  }
}

export const drawioUmlUseCaseRendererService = new DrawioUmlUseCaseRendererService();

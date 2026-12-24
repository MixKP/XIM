import type {
  ArchitectureDiagramSpec,
  DrawioCustomLibraryEntry,
} from "../../model/architecture-diagram.js";
import type {
  GridEdgeInput,
  GridNodePlacement,
  PositionedBoxRect,
} from "../../model/diagram-layout.js";
import {
  UML_CLASS_LIBRARY_SAMPLES,
  UML_DEFAULT_USE_CASE_EDGE_PORTS,
  UML_RELATION_STYLE_LOOKUP,
  UML_SEQUENCE_MSG_STYLE_LOOKUP,
  UML_SIMPLE_LIBRARY_SPECS,
  UML_STARTER_CLASS_TEMPLATE,
  UML_STARTER_SEQUENCE_TEMPLATE,
  UML_STARTER_STATE_TEMPLATE,
  UML_STARTER_USE_CASE_TEMPLATE,
  UML_STATE_NODE_STYLE_LOOKUP,
  UML_STEREOTYPE_PALETTE,
  UML_USE_CASE_EDGE_PORTS,
  type UmlClassDiagramPageSpec,
  type UmlClassNodeSpec,
  type UmlClassRelationSpec,
  type UmlClassStereotype,
  type UmlDiagramPageKind,
  type UmlDiagramPageSpec,
  type UmlSequenceDiagramPageSpec,
  type UmlStateDiagramPageSpec,
  type UmlUseCaseDiagramPageSpec,
  type UmlUseCaseLinkKind,
} from "../../model/uml-diagram.js";
import { orthogonalEdgeRouterService } from "./orthogonal-edge-router-service.js";
import { umlClassLayoutService } from "./uml-class-layout-service.js";
import { xmlTextService } from "../foundation/xml-text-service.js";

const CLASS_COLS = 3;
const CLASS_WIDTH = 252;
const CLASS_OUTER_PAD_X = 48;
const CLASS_ALLEY_WIDTH = 104;
const CLASS_CORRIDOR_HEIGHT = 56;
const CLASS_ORIGIN_Y = 44;
const DIVIDER_HEIGHT = 8;

const SEQ_ORIGIN_X = 50;
const SEQ_ORIGIN_Y = 40;
const SEQ_PARTICIPANT_WIDTH = 148;
const SEQ_PARTICIPANT_GAP_X = 64;
const SEQ_MSG_START_Y = 120;
const SEQ_MSG_STEP_Y = 52;

const STATE_COLS = 3;
const STATE_CELL_W = 184;
const STATE_CELL_H = 72;
const STATE_OUTER_PAD_X = 56;
const STATE_ALLEY_WIDTH = 88;
const STATE_CORRIDOR_HEIGHT = 76;
const STATE_ORIGIN_Y = 56;

const toSafeId = (prefix: string, rawId: string): string => {
  const cleaned = rawId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-");
  return `${prefix}-${cleaned.length > 0 ? cleaned : "item"}`;
};

const wrapDiagramTag = (
  diagramId: string,
  title: string,
  pageWidth: number,
  pageHeight: number,
  cellLines: readonly string[],
): string => {
  return [
    `  <diagram id="${xmlTextService.escapeXml(diagramId)}" name="${xmlTextService.escapeXml(title)}">`,
    `    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${pageWidth}" pageHeight="${pageHeight}" math="0" shadow="0">`,
    "      <root>",
    '        <mxCell id="0" />',
    '        <mxCell id="1" parent="0" />',
    ...cellLines,
    "      </root>",
    "    </mxGraphModel>",
    "  </diagram>",
  ].join("\n");
};

const buildClassHeaderHtml = (name: string, stereotype: UmlClassStereotype): string => {
  const safeName = `<b>${xmlTextService.escapeHtmlFragment(name)}</b>`;
  if (stereotype === "class") {
    return safeName;
  }
  const stereoTag = `«${xmlTextService.escapeHtmlFragment(stereotype)}»`;
  return `<i>${stereoTag}</i><br>${safeName}`;
};

const buildCompartmentHtml = (items: readonly string[]): string => {
  return items.map((item) => xmlTextService.escapeHtmlFragment(item.trim())).join("<br>");
};

const renderSingleClassCells = (
  cls: UmlClassNodeSpec,
  x: number,
  y: number,
): { readonly cellId: string; readonly lines: readonly string[]; readonly height: number } => {
  const { stereotype, headerH, attrH, methodH, totalH } =
    umlClassLayoutService.computeClassDimensions(cls);
  const palette = UML_STEREOTYPE_PALETTE[stereotype];
  const cellId = toSafeId("uml-cls", cls.id);
  const escId = xmlTextService.escapeXml(cellId);
  const parentStyle = `swimlane;fontStyle=0;childLayout=stackLayout;horizontal=1;startSize=${headerH};horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=1;marginBottom=0;rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=${palette.headerFill};swimlaneFillColor=#FFFFFF;strokeColor=${palette.stroke};strokeWidth=1.8;fontColor=#0F172A;fontSize=12;ximUml=class;ximStereotype=${stereotype};`;
  const textStyle =
    "text;strokeColor=none;fillColor=none;align=left;verticalAlign=top;spacingLeft=10;spacingRight=10;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;html=1;fontFamily=Courier New;fontSize=11;fontColor=#0F172A;";
  const dividerStyle = `line;strokeWidth=1.3;fillColor=none;align=left;verticalAlign=middle;spacingTop=-1;spacingLeft=3;spacingRight=3;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;strokeColor=${palette.stroke};ximCompartment=divider;`;

  const lines = [
    `        <mxCell id="${escId}" value="${xmlTextService.escapeXml(buildClassHeaderHtml(cls.name, stereotype))}" style="${parentStyle}" vertex="1" parent="1">`,
    `          <mxGeometry x="${x}" y="${y}" width="${CLASS_WIDTH}" height="${totalH}" as="geometry" />`,
    "        </mxCell>",
    `        <mxCell id="${escId}-attrs" value="${xmlTextService.escapeXml(buildCompartmentHtml(cls.attributes ?? []))}" style="${textStyle}ximCompartment=attributes;" vertex="1" parent="${escId}">`,
    `          <mxGeometry y="${headerH}" width="${CLASS_WIDTH}" height="${attrH}" as="geometry" />`,
    "        </mxCell>",
    `        <mxCell id="${escId}-sep" value="" style="${dividerStyle}" vertex="1" parent="${escId}">`,
    `          <mxGeometry y="${headerH + attrH}" width="${CLASS_WIDTH}" height="${DIVIDER_HEIGHT}" as="geometry" />`,
    "        </mxCell>",
    `        <mxCell id="${escId}-methods" value="${xmlTextService.escapeXml(buildCompartmentHtml(cls.methods ?? []))}" style="${textStyle}ximCompartment=methods;" vertex="1" parent="${escId}">`,
    `          <mxGeometry y="${headerH + attrH + DIVIDER_HEIGHT}" width="${CLASS_WIDTH}" height="${methodH}" as="geometry" />`,
    "        </mxCell>",
  ];
  return { cellId, lines, height: totalH };
};

const renderUmlClassPage = (page: UmlClassDiagramPageSpec, tabIndex: number): string => {
  const { placedClasses, totalRows } = umlClassLayoutService.orderAndPlaceClasses(page, CLASS_COLS);
  const rowHeights = new Array<number>(totalRows).fill(94);
  const placements: GridNodePlacement[] = placedClasses.map((entry) => {
    const height = umlClassLayoutService.computeClassDimensions(entry.cls).totalH;
    if (height > (rowHeights[entry.globalRow] ?? 0)) {
      rowHeights[entry.globalRow] = height;
    }
    return {
      id: entry.cls.id,
      globalRow: entry.globalRow,
      col: entry.col,
      width: CLASS_WIDTH,
      height,
    };
  });

  const relations = page.relations ?? [];
  const edgeInputs: GridEdgeInput[] = relations.map((rel, idx) => ({
    id: `uml-rel-${idx + 1}`,
    from: rel.from,
    to: rel.to,
  }));
  const relById = new Map<string, UmlClassRelationSpec>(
    relations.map((rel, idx) => [`uml-rel-${idx + 1}`, rel]),
  );

  const routingPlan = orthogonalEdgeRouterService.planGridCorridors(
    placements,
    edgeInputs,
    CLASS_COLS,
    totalRows,
    true,
  );
  const {
    colRelX: colX,
    alleyBounds,
    totalWidth,
  } = orthogonalEdgeRouterService.computeGridColumns(
    {
      maxCols: CLASS_COLS,
      cellWidth: CLASS_WIDTH,
      outerPad: CLASS_OUTER_PAD_X,
      baseAlley: CLASS_ALLEY_WIDTH,
      originX: 0,
    },
    routingPlan.alleyTrackCounts,
  );
  const { rowY, corridors, rowBypassTops, totalHeight } =
    orthogonalEdgeRouterService.computeGridRows(
      {
        totalRows,
        rowHeights,
        originY: CLASS_ORIGIN_Y,
        baseCorridor: CLASS_CORRIDOR_HEIGHT,
      },
      routingPlan.corridorTrackCounts,
      routingPlan.rowBypassTrackCounts,
    );

  const idMap = new Map<string, string>();
  const boxesById = new Map<string, PositionedBoxRect>();
  const lines: string[] = [];

  for (const entry of placedClasses) {
    const x = colX[entry.col] ?? CLASS_OUTER_PAD_X;
    const y = rowY[entry.globalRow] ?? CLASS_ORIGIN_Y;
    const rendered = renderSingleClassCells(entry.cls, x, y);
    idMap.set(entry.cls.id, rendered.cellId);
    boxesById.set(entry.cls.id, {
      id: entry.cls.id,
      x,
      y,
      width: CLASS_WIDTH,
      height: rendered.height,
      globalRow: entry.globalRow,
      col: entry.col,
    });
    lines.push(...rendered.lines);
  }

  const routedEdges = orthogonalEdgeRouterService.routeGridEdges(routingPlan, {
    boxesById,
    alleyBounds,
    corridors,
    rowBypassTops,
  });

  for (const routed of routedEdges) {
    const rel = relById.get(routed.id);
    const sourceId = idMap.get(routed.from);
    const targetId = idMap.get(routed.to);
    if (rel === undefined || sourceId === undefined || targetId === undefined) {
      continue;
    }
    const labelParts = [rel.label?.trim(), rel.multiplicity?.trim()].filter(
      (part): part is string => part !== undefined && part.length > 0,
    );
    const style = `${UML_RELATION_STYLE_LOOKUP[rel.kind]}ximRel=${rel.kind};${orthogonalEdgeRouterService.buildPortStyleSuffix(routed)}`;
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(routed.id)}" value="${xmlTextService.escapeXml(labelParts.join(" "))}" style="${style}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      ...orthogonalEdgeRouterService.renderEdgeGeometryLines(routed.waypoints, "          "),
      "        </mxCell>",
    );
  }

  return wrapDiagramTag(
    toSafeId(`xim-uml-class-${tabIndex}`, page.id),
    page.title,
    Math.max(960, totalWidth),
    Math.max(600, totalHeight),
    lines,
  );
};

const renderUmlSequencePage = (page: UmlSequenceDiagramPageSpec, tabIndex: number): string => {
  const lines: string[] = [];
  const centerXByParticipant = new Map<string, number>();
  const cellIdByParticipant = new Map<string, string>();
  const lifelineHeight = Math.max(
    280,
    SEQ_MSG_START_Y + page.messages.length * SEQ_MSG_STEP_Y + 68,
  );

  for (let index = 0; index < page.participants.length; index += 1) {
    const participant = page.participants[index];
    if (participant === undefined) {
      continue;
    }
    const kind = participant.kind ?? "participant";
    const x = SEQ_ORIGIN_X + index * (SEQ_PARTICIPANT_WIDTH + SEQ_PARTICIPANT_GAP_X);
    const cellId = toSafeId("uml-seq", participant.id);
    cellIdByParticipant.set(participant.id, cellId);
    centerXByParticipant.set(participant.id, x + Math.round(SEQ_PARTICIPANT_WIDTH / 2));
    const actorExtra = kind === "actor" ? "participant=umlActor;size=40;" : "";
    const style = `shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=1;collapsible=0;recursiveResize=0;outlineConnect=0;fillColor=#EFF6FF;strokeColor=#2563EB;fontColor=#0F172A;fontStyle=1;fontSize=12;ximUml=lifeline;ximParticipantKind=${kind};${actorExtra}`;
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(cellId)}" value="${xmlTextService.escapeXml(participant.label)}" style="${style}" vertex="1" parent="1">`,
      `          <mxGeometry x="${x}" y="${SEQ_ORIGIN_Y}" width="${SEQ_PARTICIPANT_WIDTH}" height="${lifelineHeight}" as="geometry" />`,
      "        </mxCell>",
    );
  }

  for (let index = 0; index < page.messages.length; index += 1) {
    const msg = page.messages[index];
    if (msg === undefined) {
      continue;
    }
    const sourceId = cellIdByParticipant.get(msg.from);
    const targetId = cellIdByParticipant.get(msg.to);
    const sourceX = centerXByParticipant.get(msg.from);
    const targetX = centerXByParticipant.get(msg.to);
    if (
      sourceId === undefined ||
      targetId === undefined ||
      sourceX === undefined ||
      targetX === undefined
    ) {
      continue;
    }
    const isSelfCall = msg.from === msg.to;
    const msgKind = msg.kind ?? (isSelfCall ? "self" : "sync");
    const y = SEQ_MSG_START_Y + index * SEQ_MSG_STEP_Y;
    const endY = isSelfCall ? y + 20 : y;
    const style = `${UML_SEQUENCE_MSG_STYLE_LOOKUP[msgKind]}ximMsgKind=${msgKind};`;
    lines.push(
      `        <mxCell id="uml-msg-${index + 1}" value="${xmlTextService.escapeXml(`${index + 1}: ${msg.label.trim()}`)}" style="${style}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      '          <mxGeometry relative="1" as="geometry">',
      `            <mxPoint x="${sourceX}" y="${y}" as="sourcePoint" />`,
      `            <mxPoint x="${targetX}" y="${endY}" as="targetPoint" />`,
    );
    if (isSelfCall) {
      lines.push(
        '            <Array as="points">',
        `              <mxPoint x="${sourceX + 40}" y="${y}" />`,
        `              <mxPoint x="${sourceX + 40}" y="${endY}" />`,
        "            </Array>",
      );
    }
    lines.push("          </mxGeometry>", "        </mxCell>");
  }

  const pageWidth = Math.max(
    900,
    SEQ_ORIGIN_X * 2 +
      Math.max(1, page.participants.length) * (SEQ_PARTICIPANT_WIDTH + SEQ_PARTICIPANT_GAP_X),
  );
  const pageHeight = Math.max(520, SEQ_ORIGIN_Y + lifelineHeight + 60);
  return wrapDiagramTag(
    toSafeId(`xim-uml-seq-${tabIndex}`, page.id),
    page.title,
    pageWidth,
    pageHeight,
    lines,
  );
};

const renderUseCaseLinkStyle = (
  kind: UmlUseCaseLinkKind,
  fromSide: "left" | "right" | "inside",
  toSide: "left" | "right" | "inside",
): string => {
  const base =
    kind === "include"
      ? `${UML_RELATION_STYLE_LOOKUP.include}ximRel=include;`
      : kind === "extend"
        ? `${UML_RELATION_STYLE_LOOKUP.extend}ximRel=extend;`
        : "edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#475569;strokeWidth=1.4;endArrow=none;labelBackgroundColor=#FFFFFF;ximRel=association;";
  const portSuffix =
    UML_USE_CASE_EDGE_PORTS[`${fromSide}->${toSide}`] ?? UML_DEFAULT_USE_CASE_EDGE_PORTS;
  return `${base}${portSuffix}`;
};

const renderUmlUseCasePage = (page: UmlUseCaseDiagramPageSpec, tabIndex: number): string => {
  const lines: string[] = [];
  const idMap = new Map<string, string>();
  const sideMap = new Map<string, "left" | "right" | "inside">();
  const ucRows = Math.max(1, Math.ceil(page.useCases.length / 2));
  const boundaryHeight = Math.max(280, 60 + ucRows * 104 + 34);

  lines.push(
    `        <mxCell id="uml-sys-boundary" value="${xmlTextService.escapeXml(page.systemName)}" style="swimlane;startSize=34;rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor=#F1F5F9;swimlaneFillColor=#F8FAFC;strokeColor=#334155;strokeWidth=1.5;fontColor=#0F172A;fontStyle=1;fontSize=13;ximUml=system-boundary;" vertex="1" parent="1">`,
    `          <mxGeometry x="210" y="40" width="540" height="${boundaryHeight}" as="geometry" />`,
    "        </mxCell>",
  );

  let leftCount = 0;
  let rightCount = 0;
  for (const actor of page.actors) {
    const isRight = actor.side === "right";
    const x = isRight ? 830 : 80;
    const y = 84 + (isRight ? rightCount : leftCount) * 124;
    if (isRight) {
      rightCount += 1;
    } else {
      leftCount += 1;
    }
    const cellId = toSafeId("uml-actor", actor.id);
    idMap.set(actor.id, cellId);
    const side = isRight ? "right" : "left";
    sideMap.set(actor.id, side);
    const fill = isRight ? "#FEF3C7" : "#EFF6FF";
    const stroke = isRight ? "#92400E" : "#1E3A8A";
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(cellId)}" value="${xmlTextService.escapeXml(actor.label)}" style="shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;fillColor=${fill};strokeColor=${stroke};fontColor=#0F172A;fontSize=12;ximUml=actor;ximSide=${side};" vertex="1" parent="1">`,
      `          <mxGeometry x="${x}" y="${y}" width="40" height="72" as="geometry" />`,
      "        </mxCell>",
    );
  }

  for (let index = 0; index < page.useCases.length; index += 1) {
    const uc = page.useCases[index];
    if (uc === undefined) {
      continue;
    }
    const cellId = toSafeId("uml-uc", uc.id);
    idMap.set(uc.id, cellId);
    sideMap.set(uc.id, "inside");
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(cellId)}" value="${xmlTextService.escapeXml(uc.label)}" style="ellipse;whiteSpace=wrap;html=1;fillColor=#DBEAFE;strokeColor=#2563EB;strokeWidth=1.5;fontColor=#1E3A8A;fontSize=12;ximUml=use-case;" vertex="1" parent="uml-sys-boundary">`,
      `          <mxGeometry x="${40 + (index % 2) * 256}" y="${60 + Math.floor(index / 2) * 104}" width="204" height="64" as="geometry" />`,
      "        </mxCell>",
    );
  }

  const links = page.links ?? [];
  for (let index = 0; index < links.length; index += 1) {
    const link = links[index];
    if (link === undefined) {
      continue;
    }
    const sourceId = idMap.get(link.from);
    const targetId = idMap.get(link.to);
    if (sourceId === undefined || targetId === undefined) {
      continue;
    }
    const kind = link.kind ?? "association";
    const fallback = kind === "include" ? "<<include>>" : kind === "extend" ? "<<extend>>" : "";
    const labelText = link.label !== undefined ? link.label.trim() : fallback;
    const style = renderUseCaseLinkStyle(
      kind,
      sideMap.get(link.from) ?? "inside",
      sideMap.get(link.to) ?? "inside",
    );
    lines.push(
      `        <mxCell id="uml-uc-link-${index + 1}" value="${xmlTextService.escapeXml(labelText)}" style="${style}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      '          <mxGeometry relative="1" as="geometry" />',
      "        </mxCell>",
    );
  }

  return wrapDiagramTag(
    toSafeId(`xim-uml-uc-${tabIndex}`, page.id),
    page.title,
    980,
    Math.max(520, 100 + boundaryHeight),
    lines,
  );
};

const renderUmlStatePage = (page: UmlStateDiagramPageSpec, tabIndex: number): string => {
  const totalRows = Math.max(1, Math.ceil(page.states.length / STATE_COLS));
  const placements: GridNodePlacement[] = page.states.map((state, index) => {
    const visual = UML_STATE_NODE_STYLE_LOOKUP[state.kind ?? "state"];
    return {
      id: state.id,
      globalRow: Math.floor(index / STATE_COLS),
      col: index % STATE_COLS,
      width: visual.w,
      height: visual.h,
    };
  });

  const edgeInputs: GridEdgeInput[] = page.transitions.map((tr, idx) => ({
    id: `uml-tr-${idx + 1}`,
    from: tr.from,
    to: tr.to,
  }));
  const transitionById = new Map(page.transitions.map((tr, idx) => [`uml-tr-${idx + 1}`, tr]));
  const routingPlan = orthogonalEdgeRouterService.planGridCorridors(
    placements,
    edgeInputs,
    STATE_COLS,
    totalRows,
  );
  const {
    colRelX: colX,
    alleyBounds,
    totalWidth,
  } = orthogonalEdgeRouterService.computeGridColumns(
    {
      maxCols: STATE_COLS,
      cellWidth: STATE_CELL_W,
      outerPad: STATE_OUTER_PAD_X,
      baseAlley: STATE_ALLEY_WIDTH,
      originX: 0,
    },
    routingPlan.alleyTrackCounts,
  );
  const rowHeights = new Array<number>(totalRows).fill(STATE_CELL_H);
  const { rowY, corridors, rowBypassTops, totalHeight } =
    orthogonalEdgeRouterService.computeGridRows(
      {
        totalRows,
        rowHeights,
        originY: STATE_ORIGIN_Y,
        baseCorridor: STATE_CORRIDOR_HEIGHT,
      },
      routingPlan.corridorTrackCounts,
      routingPlan.rowBypassTrackCounts,
    );

  const lines: string[] = [];
  const idMap = new Map<string, string>();
  const boxesById = new Map<string, PositionedBoxRect>();

  for (let index = 0; index < page.states.length; index += 1) {
    const state = page.states[index];
    if (state === undefined) {
      continue;
    }
    const kind = state.kind ?? "state";
    const visual = UML_STATE_NODE_STYLE_LOOKUP[kind];
    const col = index % STATE_COLS;
    const row = Math.floor(index / STATE_COLS);
    const x = (colX[col] ?? STATE_OUTER_PAD_X) + Math.round((STATE_CELL_W - visual.w) / 2);
    const y = (rowY[row] ?? STATE_ORIGIN_Y) + Math.round((STATE_CELL_H - visual.h) / 2);
    const cellId = toSafeId("uml-st", state.id);
    idMap.set(state.id, cellId);
    boxesById.set(state.id, {
      id: state.id,
      x,
      y,
      width: visual.w,
      height: visual.h,
      globalRow: row,
      col,
    });
    const isPseudo = kind === "initial" || kind === "final";
    const descHtml =
      state.description !== undefined && state.description.trim().length > 0
        ? `<br><i>${xmlTextService.escapeHtmlFragment(state.description.trim())}</i>`
        : "";
    const valueHtml = isPseudo
      ? ""
      : `<b>${xmlTextService.escapeHtmlFragment(state.label)}</b>${descHtml}`;
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(cellId)}" value="${xmlTextService.escapeXml(valueHtml)}" style="${visual.style}" vertex="1" parent="1">`,
      `          <mxGeometry x="${x}" y="${y}" width="${visual.w}" height="${visual.h}" as="geometry" />`,
      "        </mxCell>",
    );
  }

  const routedEdges = orthogonalEdgeRouterService.routeGridEdges(routingPlan, {
    boxesById,
    alleyBounds,
    corridors,
    rowBypassTops,
  });

  for (const routed of routedEdges) {
    const tr = transitionById.get(routed.id);
    const sourceId = idMap.get(routed.from);
    const targetId = idMap.get(routed.to);
    if (tr === undefined || sourceId === undefined || targetId === undefined) {
      continue;
    }
    const label = tr.label !== undefined ? xmlTextService.escapeXml(tr.label.trim()) : "";
    const style = `edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#334155;strokeWidth=1.5;endArrow=open;endFill=0;endSize=10;labelBackgroundColor=#FFFFFF;ximUml=transition;${orthogonalEdgeRouterService.buildPortStyleSuffix(routed)}`;
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(routed.id)}" value="${label}" style="${style}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      ...orthogonalEdgeRouterService.renderEdgeGeometryLines(routed.waypoints, "          "),
      "        </mxCell>",
    );
  }

  return wrapDiagramTag(
    toSafeId(`xim-uml-st-${tabIndex}`, page.id),
    page.title,
    Math.max(820, totalWidth),
    Math.max(520, totalHeight),
    lines,
  );
};

const wrapLibrarySnippet = (cellsXml: string): string => {
  return `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cellsXml}</root></mxGraphModel>`;
};

const buildDrawioUmlLibraryEntries = (): readonly DrawioCustomLibraryEntry[] => {
  const classEntries = UML_CLASS_LIBRARY_SAMPLES.map(({ title, spec }) => {
    const rendered = renderSingleClassCells(spec, 0, 0);
    return {
      title,
      w: CLASS_WIDTH,
      h: rendered.height,
      xml: wrapLibrarySnippet(rendered.lines.join("")),
    };
  });

  const simpleEntries = UML_SIMPLE_LIBRARY_SPECS.map((item) => ({
    title: item.title,
    w: item.w,
    h: item.h,
    xml: wrapLibrarySnippet(
      `<mxCell id="2" value="${item.value}" style="${item.style}" vertex="1" parent="1"><mxGeometry width="${item.w}" height="${item.h}" as="geometry"/></mxCell>`,
    ),
  }));

  return [...classEntries, ...simpleEntries];
};

const createStarterUmlPage = (
  kind: UmlDiagramPageKind,
  suffix: number,
  customTitle?: string,
): UmlDiagramPageSpec => {
  const cleanTitle = customTitle !== undefined ? customTitle.trim() : "";
  const titleOr = (fallback: string): string => (cleanTitle.length > 0 ? cleanTitle : fallback);
  const id = `${kind}-${suffix}`;
  if (kind === "uml-class") {
    return { ...UML_STARTER_CLASS_TEMPLATE, id, title: titleOr(`UML Class Diagram ${suffix}`) };
  }
  if (kind === "uml-sequence") {
    return {
      ...UML_STARTER_SEQUENCE_TEMPLATE,
      id,
      title: titleOr(`UML Sequence Diagram ${suffix}`),
    };
  }
  if (kind === "uml-use-case") {
    return {
      ...UML_STARTER_USE_CASE_TEMPLATE,
      id,
      title: titleOr(`UML Use Case Diagram ${suffix}`),
    };
  }
  return { ...UML_STARTER_STATE_TEMPLATE, id, title: titleOr(`UML State Machine ${suffix}`) };
};

class DrawioUmlRendererService {
  public renderUmlDiagramTagXml(page: UmlDiagramPageSpec, tabIndex: number): string {
    if (page.diagramKind === "uml-class") {
      return renderUmlClassPage(page, tabIndex);
    }
    if (page.diagramKind === "uml-sequence") {
      return renderUmlSequencePage(page, tabIndex);
    }
    if (page.diagramKind === "uml-use-case") {
      return renderUmlUseCasePage(page, tabIndex);
    }
    return renderUmlStatePage(page, tabIndex);
  }

  public buildDrawioUmlLibraryEntries(): readonly DrawioCustomLibraryEntry[] {
    return buildDrawioUmlLibraryEntries();
  }

  public appendStarterUmlPage(
    spec: ArchitectureDiagramSpec,
    kind: UmlDiagramPageKind,
    customTitle?: string,
  ): ArchitectureDiagramSpec {
    const existingPages = spec.umlPages ?? [];
    const nextPage = createStarterUmlPage(kind, existingPages.length + 1, customTitle);
    return {
      title: spec.title,
      layers: spec.layers,
      nodes: spec.nodes,
      edges: spec.edges,
      umlPages: [...existingPages, nextPage],
    };
  }
}

export const drawioUmlRendererService = new DrawioUmlRendererService();

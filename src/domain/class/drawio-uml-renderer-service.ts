import type {
  ArchitectureDiagramSpec,
  DrawioCustomLibraryEntry,
} from "../model/architecture-diagram.js";
import {
  UML_RELATION_STYLE_LOOKUP,
  UML_SEQUENCE_MSG_STYLE_LOOKUP,
  UML_SIMPLE_LIBRARY_SPECS,
  UML_STATE_NODE_STYLE_LOOKUP,
  UML_STEREOTYPE_PALETTE,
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
} from "../model/uml-diagram.js";
import { xmlTextService } from "./xml-text-service.js";

const CLASS_COLS = 4;
const CLASS_WIDTH = 244;
const CLASS_GAP_X = 36;
const CLASS_GAP_Y = 36;
const CLASS_ORIGIN_X = 40;
const CLASS_ORIGIN_Y = 40;
const LINE_HEIGHT = 18;
const DIVIDER_HEIGHT = 8;

const SEQ_ORIGIN_X = 50;
const SEQ_ORIGIN_Y = 40;
const SEQ_PARTICIPANT_WIDTH = 148;
const SEQ_PARTICIPANT_GAP_X = 64;
const SEQ_MSG_START_Y = 120;
const SEQ_MSG_STEP_Y = 48;

const STATE_COLS = 3;
const STATE_GAP_X = 72;
const STATE_GAP_Y = 64;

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
  const stereotype = cls.stereotype ?? "class";
  const palette = UML_STEREOTYPE_PALETTE[stereotype];
  const headerH = stereotype === "class" ? 30 : 42;
  const attrH = Math.max(22, (cls.attributes?.length ?? 0) * LINE_HEIGHT + 8);
  const methodH = Math.max(22, (cls.methods?.length ?? 0) * LINE_HEIGHT + 8);
  const totalH = headerH + attrH + DIVIDER_HEIGHT + methodH;
  const cellId = toSafeId("uml-cls", cls.id);
  const escId = xmlTextService.escapeXml(cellId);
  const parentStyle = `swimlane;fontStyle=0;childLayout=stackLayout;horizontal=1;startSize=${headerH};horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=1;marginBottom=0;whiteSpace=wrap;html=1;fillColor=${palette.headerFill};swimlaneFillColor=#FFFFFF;strokeColor=${palette.stroke};strokeWidth=1.5;fontColor=#0F172A;fontSize=12;ximUml=class;ximStereotype=${stereotype};`;
  const textStyle =
    "text;strokeColor=none;fillColor=none;align=left;verticalAlign=top;spacingLeft=8;spacingRight=8;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;html=1;fontSize=11;";
  const dividerStyle = `line;strokeWidth=1;fillColor=none;align=left;verticalAlign=middle;spacingTop=-1;spacingLeft=3;spacingRight=3;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;strokeColor=${palette.stroke};ximCompartment=divider;`;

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

const renderClassRelations = (
  relations: readonly UmlClassRelationSpec[],
  idMap: ReadonlyMap<string, string>,
): readonly string[] => {
  const lines: string[] = [];
  for (let index = 0; index < relations.length; index += 1) {
    const rel = relations[index];
    if (rel === undefined) {
      continue;
    }
    const sourceId = idMap.get(rel.from);
    const targetId = idMap.get(rel.to);
    if (sourceId === undefined || targetId === undefined) {
      continue;
    }
    const labelParts = [rel.label?.trim(), rel.multiplicity?.trim()].filter(
      (part): part is string => part !== undefined && part.length > 0,
    );
    const style = `${UML_RELATION_STYLE_LOOKUP[rel.kind]}ximRel=${rel.kind};`;
    lines.push(
      `        <mxCell id="uml-rel-${index + 1}" value="${xmlTextService.escapeXml(labelParts.join(" "))}" style="${style}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      '          <mxGeometry relative="1" as="geometry" />',
      "        </mxCell>",
    );
  }
  return lines;
};

const renderUmlClassPage = (page: UmlClassDiagramPageSpec, tabIndex: number): string => {
  const idMap = new Map<string, string>();
  const lines: string[] = [];
  let rowY = CLASS_ORIGIN_Y;
  let rowMaxHeight = 0;

  for (let index = 0; index < page.classes.length; index += 1) {
    const cls = page.classes[index];
    if (cls === undefined) {
      continue;
    }
    const col = index % CLASS_COLS;
    if (col === 0 && index > 0) {
      rowY += rowMaxHeight + CLASS_GAP_Y;
      rowMaxHeight = 0;
    }
    const x = CLASS_ORIGIN_X + col * (CLASS_WIDTH + CLASS_GAP_X);
    const rendered = renderSingleClassCells(cls, x, rowY);
    idMap.set(cls.id, rendered.cellId);
    lines.push(...rendered.lines);
    if (rendered.height > rowMaxHeight) {
      rowMaxHeight = rendered.height;
    }
  }

  lines.push(...renderClassRelations(page.relations ?? [], idMap));
  const pageWidth = CLASS_ORIGIN_X * 2 + CLASS_COLS * CLASS_WIDTH + (CLASS_COLS - 1) * CLASS_GAP_X;
  const pageHeight = Math.max(600, rowY + rowMaxHeight + 80);
  return wrapDiagramTag(
    toSafeId(`xim-uml-class-${tabIndex}`, page.id),
    page.title,
    pageWidth,
    pageHeight,
    lines,
  );
};

const renderUmlSequencePage = (page: UmlSequenceDiagramPageSpec, tabIndex: number): string => {
  const lines: string[] = [];
  const centerXByParticipant = new Map<string, number>();
  const cellIdByParticipant = new Map<string, string>();
  const lifelineHeight = Math.max(
    260,
    SEQ_MSG_START_Y + page.messages.length * SEQ_MSG_STEP_Y + 60,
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
    const msgKind = msg.kind ?? (msg.from === msg.to ? "self" : "sync");
    const y = SEQ_MSG_START_Y + index * SEQ_MSG_STEP_Y;
    const style = `${UML_SEQUENCE_MSG_STYLE_LOOKUP[msgKind]}ximMsgKind=${msgKind};`;
    lines.push(
      `        <mxCell id="uml-msg-${index + 1}" value="${xmlTextService.escapeXml(`${index + 1}: ${msg.label.trim()}`)}" style="${style}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      '          <mxGeometry relative="1" as="geometry">',
      `            <mxPoint x="${sourceX}" y="${y}" as="sourcePoint" />`,
      `            <mxPoint x="${targetX}" y="${y}" as="targetPoint" />`,
      "          </mxGeometry>",
      "        </mxCell>",
    );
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

const renderUseCaseLinkStyle = (kind: UmlUseCaseLinkKind): string => {
  if (kind === "include") {
    return `${UML_RELATION_STYLE_LOOKUP.include}ximRel=include;`;
  }
  if (kind === "extend") {
    return `${UML_RELATION_STYLE_LOOKUP.extend}ximRel=extend;`;
  }
  return "edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#475569;strokeWidth=1.4;endArrow=none;labelBackgroundColor=#FFFFFF;ximRel=association;";
};

const renderUmlUseCasePage = (page: UmlUseCaseDiagramPageSpec, tabIndex: number): string => {
  const lines: string[] = [];
  const idMap = new Map<string, string>();
  const ucRows = Math.max(1, Math.ceil(page.useCases.length / 2));
  const boundaryHeight = Math.max(260, 56 + ucRows * 92 + 30);

  lines.push(
    `        <mxCell id="uml-sys-boundary" value="${xmlTextService.escapeXml(page.systemName)}" style="swimlane;startSize=34;rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor=#F1F5F9;swimlaneFillColor=#F8FAFC;strokeColor=#334155;strokeWidth=1.5;fontColor=#0F172A;fontStyle=1;fontSize=13;ximUml=system-boundary;" vertex="1" parent="1">`,
    `          <mxGeometry x="210" y="40" width="520" height="${boundaryHeight}" as="geometry" />`,
    "        </mxCell>",
  );

  let leftCount = 0;
  let rightCount = 0;
  for (const actor of page.actors) {
    const isRight = actor.side === "right";
    const x = isRight ? 810 : 80;
    const y = 80 + (isRight ? rightCount : leftCount) * 120;
    if (isRight) {
      rightCount += 1;
    } else {
      leftCount += 1;
    }
    const cellId = toSafeId("uml-actor", actor.id);
    idMap.set(actor.id, cellId);
    const fill = isRight ? "#FEF3C7" : "#EFF6FF";
    const stroke = isRight ? "#92400E" : "#1E3A8A";
    const side = isRight ? "right" : "left";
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
    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(cellId)}" value="${xmlTextService.escapeXml(uc.label)}" style="ellipse;whiteSpace=wrap;html=1;fillColor=#DBEAFE;strokeColor=#2563EB;strokeWidth=1.5;fontColor=#1E3A8A;fontSize=12;ximUml=use-case;" vertex="1" parent="uml-sys-boundary">`,
      `          <mxGeometry x="${36 + (index % 2) * 240}" y="${56 + Math.floor(index / 2) * 92}" width="204" height="64" as="geometry" />`,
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
    lines.push(
      `        <mxCell id="uml-uc-link-${index + 1}" value="${xmlTextService.escapeXml(labelText)}" style="${renderUseCaseLinkStyle(kind)}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      '          <mxGeometry relative="1" as="geometry" />',
      "        </mxCell>",
    );
  }

  return wrapDiagramTag(
    toSafeId(`xim-uml-uc-${tabIndex}`, page.id),
    page.title,
    960,
    Math.max(520, 100 + boundaryHeight),
    lines,
  );
};

const renderUmlStatePage = (page: UmlStateDiagramPageSpec, tabIndex: number): string => {
  const lines: string[] = [];
  const idMap = new Map<string, string>();
  const cellW = 184;
  const cellH = 72;

  for (let index = 0; index < page.states.length; index += 1) {
    const state = page.states[index];
    if (state === undefined) {
      continue;
    }
    const kind = state.kind ?? "state";
    const visual = UML_STATE_NODE_STYLE_LOOKUP[kind];
    const x =
      60 + (index % STATE_COLS) * (cellW + STATE_GAP_X) + Math.round((cellW - visual.w) / 2);
    const y =
      60 +
      Math.floor(index / STATE_COLS) * (cellH + STATE_GAP_Y) +
      Math.round((cellH - visual.h) / 2);
    const cellId = toSafeId("uml-st", state.id);
    idMap.set(state.id, cellId);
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

  for (let index = 0; index < page.transitions.length; index += 1) {
    const tr = page.transitions[index];
    if (tr === undefined) {
      continue;
    }
    const sourceId = idMap.get(tr.from);
    const targetId = idMap.get(tr.to);
    if (sourceId === undefined || targetId === undefined) {
      continue;
    }
    const label = tr.label !== undefined ? xmlTextService.escapeXml(tr.label.trim()) : "";
    lines.push(
      `        <mxCell id="uml-tr-${index + 1}" value="${label}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#334155;strokeWidth=1.5;endArrow=open;endFill=0;endSize=10;labelBackgroundColor=#FFFFFF;ximUml=transition;" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceId)}" target="${xmlTextService.escapeXml(targetId)}">`,
      '          <mxGeometry relative="1" as="geometry" />',
      "        </mxCell>",
    );
  }

  const rows = Math.max(1, Math.ceil(page.states.length / STATE_COLS));
  const pageWidth = 120 + STATE_COLS * (cellW + STATE_GAP_X);
  const pageHeight = Math.max(520, 120 + rows * (cellH + STATE_GAP_Y));
  return wrapDiagramTag(
    toSafeId(`xim-uml-st-${tabIndex}`, page.id),
    page.title,
    pageWidth,
    pageHeight,
    lines,
  );
};

const wrapLibrarySnippet = (cellsXml: string): string => {
  return `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cellsXml}</root></mxGraphModel>`;
};

const buildDrawioUmlLibraryEntries = (): readonly DrawioCustomLibraryEntry[] => {
  const classSamples: readonly { readonly title: string; readonly spec: UmlClassNodeSpec }[] = [
    {
      title: "UML Class",
      spec: {
        id: "class",
        name: "OrderService",
        stereotype: "class",
        attributes: ["- repo: OrderRepository"],
        methods: ["+ placeOrder(dto): Receipt"],
      },
    },
    {
      title: "UML Interface",
      spec: {
        id: "iface",
        name: "OrderRepository",
        stereotype: "interface",
        methods: ["+ save(order): Promise<void>"],
      },
    },
    {
      title: "UML Abstract Class",
      spec: {
        id: "abstract",
        name: "BaseEntity",
        stereotype: "abstract",
        attributes: ["# id: string"],
        methods: ["+ validate(): void"],
      },
    },
  ];

  const classEntries = classSamples.map(({ title, spec }) => {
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
  if (kind === "uml-class") {
    return {
      diagramKind: "uml-class",
      id: `uml-class-${suffix}`,
      title: cleanTitle.length > 0 ? cleanTitle : `UML Class Diagram ${suffix}`,
      classes: [
        {
          id: "order-port",
          name: "OrderRepository",
          stereotype: "interface",
          methods: ["+ save(order): Promise<void>"],
        },
        {
          id: "order-service",
          name: "OrderService",
          stereotype: "service",
          attributes: ["- repo: OrderRepository"],
          methods: ["+ placeOrder(dto): Promise<Receipt>"],
        },
      ],
      relations: [{ from: "order-service", to: "order-port", kind: "aggregation" }],
    };
  }
  if (kind === "uml-sequence") {
    return {
      diagramKind: "uml-sequence",
      id: `uml-sequence-${suffix}`,
      title: cleanTitle.length > 0 ? cleanTitle : `UML Sequence Diagram ${suffix}`,
      participants: [
        { id: "user", label: "User", kind: "actor" },
        { id: "api", label: "API Controller", kind: "participant" },
        { id: "domain", label: "Domain Service", kind: "participant" },
      ],
      messages: [
        { from: "user", to: "api", label: "request()", kind: "sync" },
        { from: "api", to: "domain", label: "execute()", kind: "sync" },
        { from: "domain", to: "api", label: "Result", kind: "return" },
      ],
    };
  }
  if (kind === "uml-use-case") {
    return {
      diagramKind: "uml-use-case",
      id: `uml-use-case-${suffix}`,
      title: cleanTitle.length > 0 ? cleanTitle : `UML Use Case Diagram ${suffix}`,
      systemName: "Target System",
      actors: [{ id: "user", label: "User", side: "left" }],
      useCases: [
        { id: "uc-primary", label: "Execute Primary Flow" },
        { id: "uc-auth", label: "Authenticate" },
      ],
      links: [
        { from: "user", to: "uc-primary", kind: "association" },
        { from: "uc-primary", to: "uc-auth", kind: "include" },
      ],
    };
  }
  return {
    diagramKind: "uml-state",
    id: `uml-state-${suffix}`,
    title: cleanTitle.length > 0 ? cleanTitle : `UML State Machine ${suffix}`,
    states: [
      { id: "start", label: "Start", kind: "initial" },
      { id: "active", label: "Active", kind: "state" },
      { id: "done", label: "Completed", kind: "final" },
    ],
    transitions: [
      { from: "start", to: "active" },
      { from: "active", to: "done", label: "finish()" },
    ],
  };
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

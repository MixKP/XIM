import {
  UML_25_DISPLAY_STEREOTYPE,
  type UmlClassDiagramPageSpec,
  type UmlDiagramPageSpec,
  type UmlRelationKind,
  type UmlSequenceDiagramPageSpec,
  type UmlStateDiagramPageSpec,
  type UmlUseCaseDiagramPageSpec,
} from "../../model/uml-diagram.js";

const toMermaidId = (rawId: string, fallbackPrefix: string, index: number): string => {
  const cleaned = rawId.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+/, "");
  return cleaned.length > 0 && /^[A-Za-z]/.test(cleaned)
    ? cleaned
    : `${fallbackPrefix}${index + 1}`;
};

const escapeQuoted = (text: string): string => {
  return text.replace(/"/g, "'");
};

const CLASS_ARROW_BY_RELATION: Readonly<Record<UmlRelationKind, string>> = {
  extends: "--|>",
  implements: "..|>",
  composition: "*--",
  aggregation: "o--",
  dependency: "..>",
  association: "-->",
  include: "..>",
  extend: "..>",
};

const formatClassRelationLine = (
  fromId: string,
  toId: string,
  kind: UmlRelationKind,
  multiplicity?: string,
  label?: string,
): string => {
  const arrow = CLASS_ARROW_BY_RELATION[kind];
  const cardinality = multiplicity?.trim();
  const cardinalityToken =
    cardinality !== undefined && cardinality.length > 0 ? ` "${escapeQuoted(cardinality)}"` : "";
  const suffix = label !== undefined && label.length > 0 ? ` : ${label}` : "";
  return `  ${fromId} ${arrow}${cardinalityToken} ${toId}${suffix}`;
};

const formatMermaidClassMember = (member: string): string => {
  return member.replace(/</g, "~").replace(/>/g, "~");
};

const renderClassMermaid = (page: UmlClassDiagramPageSpec): string => {
  const lines: string[] = ["```mermaid", "classDiagram", "  direction LR"];
  const idMap = new Map<string, string>();

  for (let index = 0; index < page.classes.length; index += 1) {
    const cls = page.classes[index];
    if (cls === undefined) {
      continue;
    }
    const mId = toMermaidId(cls.name, "C", index);
    idMap.set(cls.id, mId);
    lines.push(`  class ${mId} {`);
    if (cls.stereotype !== undefined && cls.stereotype !== "class") {
      lines.push(`    <<${UML_25_DISPLAY_STEREOTYPE[cls.stereotype]}>>`);
    }
    for (const attr of cls.attributes ?? []) {
      lines.push(`    ${formatMermaidClassMember(attr)}`);
    }
    for (const method of cls.methods ?? []) {
      lines.push(`    ${formatMermaidClassMember(method)}`);
    }
    lines.push("  }");
  }

  for (const rel of page.relations ?? []) {
    const fromId = idMap.get(rel.from);
    const toId = idMap.get(rel.to);
    if (fromId !== undefined && toId !== undefined) {
      lines.push(formatClassRelationLine(fromId, toId, rel.kind, rel.multiplicity, rel.label));
    }
  }

  lines.push("```");
  return lines.join("\n");
};

const renderSequenceMermaid = (page: UmlSequenceDiagramPageSpec): string => {
  const lines: string[] = ["```mermaid", "sequenceDiagram"];
  const idMap = new Map<string, string>();

  for (let index = 0; index < page.participants.length; index += 1) {
    const p = page.participants[index];
    if (p === undefined) {
      continue;
    }
    const mId = toMermaidId(p.id, "P", index);
    idMap.set(p.id, mId);
    const keyword = p.kind === "actor" ? "actor" : "participant";
    lines.push(`  ${keyword} ${mId} as ${escapeQuoted(p.label)}`);
  }

  for (const msg of page.messages) {
    const fromId = idMap.get(msg.from);
    const toId = idMap.get(msg.to);
    if (fromId === undefined || toId === undefined) {
      continue;
    }
    const arrow = msg.kind === "return" ? "-->>" : "->>";
    lines.push(`  ${fromId}${arrow}${toId}: ${msg.label}`);
  }

  lines.push("```");
  return lines.join("\n");
};

const renderUseCaseMermaid = (page: UmlUseCaseDiagramPageSpec): string => {
  const lines: string[] = ["```mermaid", "flowchart LR"];
  const idMap = new Map<string, string>();

  for (let index = 0; index < page.actors.length; index += 1) {
    const actor = page.actors[index];
    if (actor === undefined) {
      continue;
    }
    const mId = toMermaidId(actor.id, "A", index);
    idMap.set(actor.id, mId);
    lines.push(`  ${mId}["Actor: ${escapeQuoted(actor.label)}"]`);
  }

  lines.push(`  subgraph SYS["${escapeQuoted(page.systemName)}"]`);
  for (let index = 0; index < page.useCases.length; index += 1) {
    const uc = page.useCases[index];
    if (uc === undefined) {
      continue;
    }
    const mId = toMermaidId(uc.id, "UC", index);
    idMap.set(uc.id, mId);
    lines.push(`    ${mId}(["${escapeQuoted(uc.label)}"])`);
  }
  lines.push("  end");

  for (const link of page.links ?? []) {
    const fromId = idMap.get(link.from);
    const toId = idMap.get(link.to);
    if (fromId === undefined || toId === undefined) {
      continue;
    }
    if (link.kind === "include" || link.kind === "extend") {
      const tag = link.label ?? `<<${link.kind}>>`;
      lines.push(`  ${fromId} -.->|"${escapeQuoted(tag)}"| ${toId}`);
    } else {
      lines.push(`  ${fromId} --- ${toId}`);
    }
  }

  lines.push("```");
  return lines.join("\n");
};

const renderStateMermaid = (page: UmlStateDiagramPageSpec): string => {
  const lines: string[] = ["```mermaid", "stateDiagram-v2"];
  const idMap = new Map<string, string>();

  for (let index = 0; index < page.states.length; index += 1) {
    const state = page.states[index];
    if (state === undefined) {
      continue;
    }
    if (state.kind === "initial" || state.kind === "final") {
      idMap.set(state.id, "[*]");
      continue;
    }
    const mId = toMermaidId(state.id, "S", index);
    idMap.set(state.id, mId);
    if (state.kind === "choice") {
      lines.push(`  state ${mId} <<choice>>`);
    } else {
      lines.push(`  state "${escapeQuoted(state.label)}" as ${mId}`);
    }
  }

  for (const tr of page.transitions) {
    const fromId = idMap.get(tr.from);
    const toId = idMap.get(tr.to);
    if (fromId === undefined || toId === undefined) {
      continue;
    }
    const suffix = tr.label !== undefined && tr.label.length > 0 ? `: ${tr.label}` : "";
    lines.push(`  ${fromId} --> ${toId}${suffix}`);
  }

  lines.push("```");
  return lines.join("\n");
};

const formatSingleUmlPage = (page: UmlDiagramPageSpec): string => {
  if (page.diagramKind === "uml-class") {
    return [
      `### ${page.title} (UML Class — ${page.classes.length} class(es), ${page.relations?.length ?? 0} relation(s))`,
      "",
      renderClassMermaid(page),
    ].join("\n");
  }
  if (page.diagramKind === "uml-sequence") {
    return [
      `### ${page.title} (UML Sequence — ${page.participants.length} participant(s), ${page.messages.length} message(s))`,
      "",
      renderSequenceMermaid(page),
    ].join("\n");
  }
  if (page.diagramKind === "uml-use-case") {
    return [
      `### ${page.title} (UML Use Case — ${page.actors.length} actor(s), ${page.useCases.length} use case(s))`,
      "",
      renderUseCaseMermaid(page),
    ].join("\n");
  }
  return [
    `### ${page.title} (UML State Machine — ${page.states.length} state(s), ${page.transitions.length} transition(s))`,
    "",
    renderStateMermaid(page),
  ].join("\n");
};

class UmlMermaidService {
  public formatUmlPagesSummary(umlPages: readonly UmlDiagramPageSpec[]): string {
    if (umlPages.length === 0) {
      return "";
    }
    const sections = umlPages.map((page) => formatSingleUmlPage(page));
    return ["", `## UML Diagrams (${umlPages.length} tab(s))`, "", ...sections].join("\n");
  }
}

export const umlMermaidService = new UmlMermaidService();

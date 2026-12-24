export const UML_DIAGRAM_PAGE_KINDS = [
  "uml-class",
  "uml-sequence",
  "uml-use-case",
  "uml-state",
] as const;

export type UmlDiagramPageKind = (typeof UML_DIAGRAM_PAGE_KINDS)[number];

export const UML_CLASS_STEREOTYPES = [
  "class",
  "interface",
  "abstract",
  "enum",
  "service",
  "value-object",
] as const;

export type UmlClassStereotype = (typeof UML_CLASS_STEREOTYPES)[number];

export const UML_RELATION_KINDS = [
  "extends",
  "implements",
  "composition",
  "aggregation",
  "dependency",
  "association",
  "include",
  "extend",
] as const;

export type UmlRelationKind = (typeof UML_RELATION_KINDS)[number];

export const UML_SEQUENCE_PARTICIPANT_KINDS = [
  "actor",
  "participant",
  "database",
  "external",
] as const;

export type UmlSequenceParticipantKind = (typeof UML_SEQUENCE_PARTICIPANT_KINDS)[number];

export const UML_SEQUENCE_MESSAGE_KINDS = ["sync", "async", "return", "self"] as const;

export type UmlSequenceMessageKind = (typeof UML_SEQUENCE_MESSAGE_KINDS)[number];

export const UML_USE_CASE_LINK_KINDS = ["association", "include", "extend"] as const;

export type UmlUseCaseLinkKind = (typeof UML_USE_CASE_LINK_KINDS)[number];

export const UML_STATE_NODE_KINDS = ["initial", "state", "choice", "final"] as const;

export type UmlStateNodeKind = (typeof UML_STATE_NODE_KINDS)[number];

export interface UmlClassNodeSpec {
  readonly id: string;
  readonly name: string;
  readonly stereotype?: UmlClassStereotype;
  readonly moduleGroup?: string;
  readonly attributes?: readonly string[];
  readonly methods?: readonly string[];
}

export interface UmlClassRelationSpec {
  readonly from: string;
  readonly to: string;
  readonly kind: UmlRelationKind;
  readonly label?: string;
  readonly multiplicity?: string;
}

export interface UmlClassDiagramPageSpec {
  readonly diagramKind: "uml-class";
  readonly id: string;
  readonly title: string;
  readonly classes: readonly UmlClassNodeSpec[];
  readonly relations?: readonly UmlClassRelationSpec[];
}

export interface ScannedUmlClassCandidate {
  readonly id: string;
  readonly name: string;
  readonly stereotype: UmlClassStereotype;
  readonly moduleGroup?: string;
  readonly isExported: boolean;
  readonly isGoStruct?: boolean;
  readonly relativeFilePath: string;
  readonly attributes: readonly string[];
  readonly methods: readonly string[];
  readonly publicMethodNames: readonly string[];
  readonly compositionNames: readonly string[];
  readonly extendsNames: readonly string[];
  readonly implementsNames: readonly string[];
  readonly fieldTypeNames: readonly string[];
  readonly methodTypeNames: readonly string[];
}

export interface UmlSequenceParticipantSpec {
  readonly id: string;
  readonly label: string;
  readonly kind?: UmlSequenceParticipantKind;
}

export interface UmlSequenceMessageSpec {
  readonly from: string;
  readonly to: string;
  readonly label: string;
  readonly kind?: UmlSequenceMessageKind;
}

export interface UmlSequenceDiagramPageSpec {
  readonly diagramKind: "uml-sequence";
  readonly id: string;
  readonly title: string;
  readonly participants: readonly UmlSequenceParticipantSpec[];
  readonly messages: readonly UmlSequenceMessageSpec[];
}

export interface UmlActorSpec {
  readonly id: string;
  readonly label: string;
  readonly side?: "left" | "right";
}

export interface UmlUseCaseNodeSpec {
  readonly id: string;
  readonly label: string;
}

export interface UmlUseCaseLinkSpec {
  readonly from: string;
  readonly to: string;
  readonly kind?: UmlUseCaseLinkKind;
  readonly label?: string;
}

export interface UmlUseCaseDiagramPageSpec {
  readonly diagramKind: "uml-use-case";
  readonly id: string;
  readonly title: string;
  readonly systemName: string;
  readonly actors: readonly UmlActorSpec[];
  readonly useCases: readonly UmlUseCaseNodeSpec[];
  readonly links?: readonly UmlUseCaseLinkSpec[];
}

export interface UmlStateNodeSpec {
  readonly id: string;
  readonly label: string;
  readonly kind?: UmlStateNodeKind;
  readonly description?: string;
}

export interface UmlStateTransitionSpec {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
}

export interface UmlStateDiagramPageSpec {
  readonly diagramKind: "uml-state";
  readonly id: string;
  readonly title: string;
  readonly states: readonly UmlStateNodeSpec[];
  readonly transitions: readonly UmlStateTransitionSpec[];
}

export type UmlDiagramPageSpec =
  | UmlClassDiagramPageSpec
  | UmlSequenceDiagramPageSpec
  | UmlUseCaseDiagramPageSpec
  | UmlStateDiagramPageSpec;

export interface RawMxCell {
  readonly id: string;
  readonly rawValue: string;
  readonly value: string;
  readonly style: string;
  readonly parent: string;
  readonly source: string;
  readonly target: string;
  readonly isVertex: boolean;
  readonly isEdge: boolean;
  readonly isConnectable: boolean;
}

export interface RawDrawioDiagramTab {
  readonly id: string;
  readonly name: string;
  readonly innerXml: string;
}

export const UML_25_DISPLAY_STEREOTYPE: Readonly<Record<UmlClassStereotype, string>> = {
  class: "",
  interface: "interface",
  abstract: "abstract",
  enum: "enumeration",
  service: "service",
  "value-object": "dataType",
};

export const UML_STEREOTYPE_PALETTE: Readonly<
  Record<UmlClassStereotype, { readonly headerFill: string; readonly stroke: string }>
> = {
  class: { headerFill: "#FDE68A", stroke: "#1E293B" },
  interface: { headerFill: "#BAE6FD", stroke: "#1E293B" },
  abstract: { headerFill: "#E9D5FF", stroke: "#1E293B" },
  enum: { headerFill: "#FED7AA", stroke: "#1E293B" },
  service: { headerFill: "#A7F3D0", stroke: "#1E293B" },
  "value-object": { headerFill: "#DDD6FE", stroke: "#1E293B" },
};

export const UML_RELATION_STYLE_LOOKUP: Readonly<Record<UmlRelationKind, string>> = {
  extends:
    "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=14;html=1;strokeColor=#1E293B;strokeWidth=1.6;endArrow=block;endFill=0;endSize=12;labelBackgroundColor=#FFFFFF;",
  implements:
    "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=14;html=1;strokeColor=#1E293B;strokeWidth=1.5;dashed=1;endArrow=block;endFill=0;endSize=12;labelBackgroundColor=#FFFFFF;",
  composition:
    "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=14;html=1;strokeColor=#1E293B;strokeWidth=1.6;startArrow=diamondThin;startFill=1;startSize=14;endArrow=open;endFill=0;labelBackgroundColor=#FFFFFF;",
  aggregation:
    "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=14;html=1;strokeColor=#1E293B;strokeWidth=1.5;startArrow=diamondThin;startFill=0;startSize=14;endArrow=open;endFill=0;labelBackgroundColor=#FFFFFF;",
  dependency:
    "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=14;html=1;strokeColor=#475569;strokeWidth=1.3;dashed=1;endArrow=open;endFill=0;endSize=10;labelBackgroundColor=#FFFFFF;",
  association:
    "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=14;html=1;strokeColor=#1E293B;strokeWidth=1.4;endArrow=open;endFill=0;endSize=10;labelBackgroundColor=#FFFFFF;",
  include:
    "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=14;html=1;strokeColor=#2563EB;strokeWidth=1.3;dashed=1;endArrow=open;endFill=0;endSize=10;labelBackgroundColor=#FFFFFF;",
  extend:
    "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=14;html=1;strokeColor=#7C3AED;strokeWidth=1.3;dashed=1;endArrow=open;endFill=0;endSize=10;labelBackgroundColor=#FFFFFF;",
};

export const UML_SEQUENCE_MSG_STYLE_LOOKUP: Readonly<Record<UmlSequenceMessageKind, string>> = {
  sync: "html=1;verticalAlign=bottom;endArrow=block;endFill=1;strokeColor=#0F172A;strokeWidth=1.5;labelBackgroundColor=#FFFFFF;",
  async:
    "html=1;verticalAlign=bottom;endArrow=open;endFill=0;strokeColor=#0284C7;strokeWidth=1.5;labelBackgroundColor=#FFFFFF;",
  return:
    "html=1;verticalAlign=bottom;dashed=1;endArrow=open;endFill=0;strokeColor=#475569;strokeWidth=1.4;labelBackgroundColor=#FFFFFF;",
  self: "edgeStyle=orthogonalEdgeStyle;html=1;verticalAlign=bottom;endArrow=block;endFill=1;strokeColor=#0F172A;strokeWidth=1.4;labelBackgroundColor=#FFFFFF;",
};

export const UML_STATE_NODE_STYLE_LOOKUP: Readonly<
  Record<UmlStateNodeKind, { readonly style: string; readonly w: number; readonly h: number }>
> = {
  initial: {
    style:
      "ellipse;html=1;shape=startState;fillColor=#0F172A;strokeColor=#0F172A;fontColor=#0F172A;ximUml=state;ximStateKind=initial;",
    w: 32,
    h: 32,
  },
  state: {
    style:
      "rounded=1;arcSize=20;whiteSpace=wrap;html=1;fillColor=#ECFDF5;strokeColor=#059669;strokeWidth=1.5;fontColor=#064E3B;fontSize=12;ximUml=state;ximStateKind=state;",
    w: 184,
    h: 64,
  },
  choice: {
    style:
      "rhombus;whiteSpace=wrap;html=1;fillColor=#FEF3C7;strokeColor=#D97706;strokeWidth=1.5;fontColor=#78350F;fontSize=11;ximUml=state;ximStateKind=choice;",
    w: 132,
    h: 72,
  },
  final: {
    style:
      "ellipse;html=1;shape=endState;fillColor=#0F172A;strokeColor=#0F172A;fontColor=#0F172A;ximUml=state;ximStateKind=final;",
    w: 36,
    h: 36,
  },
};

export const UML_SIMPLE_LIBRARY_SPECS: ReadonlyArray<{
  readonly title: string;
  readonly w: number;
  readonly h: number;
  readonly value: string;
  readonly style: string;
}> = [
  {
    title: "UML Actor",
    w: 40,
    h: 72,
    value: "Actor",
    style:
      "shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;fillColor=#EFF6FF;strokeColor=#1E3A8A;ximUml=actor;",
  },
  {
    title: "UML Use Case",
    w: 180,
    h: 60,
    value: "Use Case",
    style:
      "ellipse;whiteSpace=wrap;html=1;fillColor=#DBEAFE;strokeColor=#2563EB;strokeWidth=1.5;ximUml=use-case;",
  },
  {
    title: "UML Lifeline",
    w: 148,
    h: 260,
    value: "Participant",
    style:
      "shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=1;collapsible=0;recursiveResize=0;outlineConnect=0;fillColor=#EFF6FF;strokeColor=#2563EB;fontStyle=1;ximUml=lifeline;",
  },
  {
    title: "UML State",
    w: 184,
    h: 64,
    value: "&lt;b&gt;State&lt;/b&gt;",
    style: UML_STATE_NODE_STYLE_LOOKUP.state.style,
  },
  {
    title: "UML Initial State",
    w: 32,
    h: 32,
    value: "",
    style: UML_STATE_NODE_STYLE_LOOKUP.initial.style,
  },
  {
    title: "UML Final State",
    w: 36,
    h: 36,
    value: "",
    style: UML_STATE_NODE_STYLE_LOOKUP.final.style,
  },
];

export const UML_CLASS_LIBRARY_SAMPLES: ReadonlyArray<{
  readonly title: string;
  readonly spec: UmlClassNodeSpec;
}> = [
  {
    title: "UML Class",
    spec: {
      id: "class",
      name: "OrderService",
      stereotype: "class",
      attributes: ["- repo: OrderRepository"],
      methods: ["+ placeOrder(dto: OrderDto): Receipt"],
    },
  },
  {
    title: "UML Interface",
    spec: {
      id: "iface",
      name: "OrderRepository",
      stereotype: "interface",
      methods: ["+ save(order: Order): Promise<void>"],
    },
  },
  {
    title: "UML Abstract Class",
    spec: {
      id: "abstract",
      name: "BaseEntity",
      stereotype: "abstract",
      attributes: ["# id: string"],
      methods: ["+ validate()"],
    },
  },
];

export const UML_STARTER_CLASS_TEMPLATE: Omit<UmlClassDiagramPageSpec, "id" | "title"> = {
  diagramKind: "uml-class",
  classes: [
    {
      id: "order-port",
      name: "OrderRepository",
      stereotype: "interface",
      methods: ["+ save(order: Order): Promise<void>"],
    },
    {
      id: "order-service",
      name: "OrderService",
      stereotype: "service",
      attributes: ["- repo: OrderRepository"],
      methods: ["+ placeOrder(dto: OrderDto): Promise<Receipt>"],
    },
  ],
  relations: [{ from: "order-service", to: "order-port", kind: "aggregation" }],
};

export const UML_STARTER_SEQUENCE_TEMPLATE: Omit<UmlSequenceDiagramPageSpec, "id" | "title"> = {
  diagramKind: "uml-sequence",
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

export const UML_STARTER_USE_CASE_TEMPLATE: Omit<UmlUseCaseDiagramPageSpec, "id" | "title"> = {
  diagramKind: "uml-use-case",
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

export const UML_STARTER_STATE_TEMPLATE: Omit<UmlStateDiagramPageSpec, "id" | "title"> = {
  diagramKind: "uml-state",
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

export const UML_USE_CASE_EDGE_PORTS: Readonly<Record<string, string>> = {
  "left->inside":
    "exitX=1;exitY=0.35;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;jumpStyle=arc;jumpSize=6;",
  "inside->right":
    "exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.35;entryDx=0;entryDy=0;jumpStyle=arc;jumpSize=6;",
  "right->inside":
    "exitX=0;exitY=0.35;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;jumpStyle=arc;jumpSize=6;",
};

export const UML_DEFAULT_USE_CASE_EDGE_PORTS =
  "exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;jumpStyle=arc;jumpSize=6;";

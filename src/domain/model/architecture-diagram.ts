import type { UmlDiagramPageSpec } from "./uml-diagram.js";

export const ARCHITECTURE_NODE_KINDS = [
  "frontend",
  "gateway",
  "api",
  "domain",
  "queue",
  "cache",
  "database",
  "adapter",
  "infra",
  "external",
  "module",
] as const;

export type ArchitectureNodeKind = (typeof ARCHITECTURE_NODE_KINDS)[number];

export interface ArchitectureLayerSpec {
  readonly id: string;
  readonly label: string;
  readonly kind?: ArchitectureNodeKind;
}

export interface ArchitectureNodeSpec {
  readonly id: string;
  readonly label: string;
  readonly layerId?: string;
  readonly kind?: ArchitectureNodeKind;
  readonly tech?: string;
  readonly subtitle?: string;
}

export interface ArchitectureEdgeSpec {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
}

export interface ArchitectureDiagramSpec {
  readonly title: string;
  readonly layers: readonly ArchitectureLayerSpec[];
  readonly nodes: readonly ArchitectureNodeSpec[];
  readonly edges: readonly ArchitectureEdgeSpec[];
  readonly umlPages?: readonly UmlDiagramPageSpec[];
}

export interface ArchitectureBoundaryWarning {
  readonly fromLabel: string;
  readonly toLabel: string;
  readonly message: string;
}

export interface DrawioCustomLibraryEntry {
  readonly title: string;
  readonly w: number;
  readonly h: number;
  readonly xml: string;
}

export interface LaunchArchitectureStudioRequest {
  readonly diagramFilePath: string;
  readonly workspaceRoot: string;
  readonly port?: number;
  readonly shouldOpenBrowser: boolean;
  readonly shouldWaitUntilClosed: boolean;
}

export interface ArchitectureStudioSessionOutcome {
  readonly studioUrl: string;
  readonly diagramFilePath: string;
  readonly didAutoImportFromWorkspace: boolean;
  readonly waitUntilClosed: () => Promise<void>;
  readonly closeServer: () => Promise<void>;
}

export interface ArchitectureLayerPalette {
  readonly headerFill: string;
  readonly bodyFill: string;
  readonly stroke: string;
  readonly headerText: string;
}

export const DEFAULT_ARCHITECTURE_FILE = "docs/architecture.drawio" as const;

export const KIND_PALETTE: Readonly<Record<ArchitectureNodeKind, ArchitectureLayerPalette>> = {
  frontend: {
    headerFill: "#DBEAFE",
    bodyFill: "#F8FBFF",
    stroke: "#3B82F6",
    headerText: "#1E3A8A",
  },
  gateway: {
    headerFill: "#E0E7FF",
    bodyFill: "#F8F9FF",
    stroke: "#6366F1",
    headerText: "#312E81",
  },
  api: {
    headerFill: "#FEF3C7",
    bodyFill: "#FFFDF7",
    stroke: "#D97706",
    headerText: "#78350F",
  },
  domain: {
    headerFill: "#D1FAE5",
    bodyFill: "#F4FBF8",
    stroke: "#10B981",
    headerText: "#064E3B",
  },
  queue: {
    headerFill: "#EDE9FE",
    bodyFill: "#FAF8FF",
    stroke: "#8B5CF6",
    headerText: "#4C1D95",
  },
  cache: {
    headerFill: "#FEE2E2",
    bodyFill: "#FFF8F8",
    stroke: "#EF4444",
    headerText: "#7F1D1D",
  },
  database: {
    headerFill: "#FFEDD5",
    bodyFill: "#FFFBF5",
    stroke: "#EA580C",
    headerText: "#7C2D12",
  },
  adapter: {
    headerFill: "#F3E8FF",
    bodyFill: "#FCF9FF",
    stroke: "#A855F7",
    headerText: "#581C87",
  },
  infra: {
    headerFill: "#E0F2FE",
    bodyFill: "#F5FAFF",
    stroke: "#0284C7",
    headerText: "#0C4A6E",
  },
  external: {
    headerFill: "#F1F5F9",
    bodyFill: "#F8FAFC",
    stroke: "#64748B",
    headerText: "#334155",
  },
  module: {
    headerFill: "#F1F5F9",
    bodyFill: "#F8FAFC",
    stroke: "#64748B",
    headerText: "#1E293B",
  },
};

export const DEFAULT_LAYER_BY_KIND: Readonly<
  Record<ArchitectureNodeKind, { readonly id: string; readonly label: string }>
> = {
  frontend: { id: "frontend-layer", label: "Frontend & Clients" },
  gateway: { id: "gateway-layer", label: "Edge & API Gateway" },
  api: { id: "services-layer", label: "Backend Services & APIs" },
  domain: { id: "domain-layer", label: "Domain Core" },
  queue: { id: "messaging-layer", label: "Messaging & Event Bus" },
  cache: { id: "cache-layer", label: "Caching & Fast State" },
  database: { id: "storage-layer", label: "Databases & Storage" },
  adapter: { id: "adapters-layer", label: "Infrastructure Adapters" },
  infra: { id: "infra-containers", label: "Infrastructure & Containers" },
  external: { id: "external-layer", label: "External Services" },
  module: { id: "components-layer", label: "Components" },
};

export const DEFAULT_ARCHITECTURE_MARKDOWN_FILE = "docs/ARCHITECTURE.md";

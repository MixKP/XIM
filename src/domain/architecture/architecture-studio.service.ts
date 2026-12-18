import {
  ARCHITECTURE_NODE_KINDS,
  KIND_PALETTE,
  type ArchitectureLayerPalette,
  type ArchitectureNodeKind,
  type ArchitectureStudioSessionOutcome,
  type LaunchArchitectureStudioRequest,
} from "./architecture-diagram.model.js";

export interface ArchitectureStudioLauncher {
  launchStudio(request: LaunchArchitectureStudioRequest): Promise<ArchitectureStudioSessionOutcome>;
}

const NODE_KIND_SET: ReadonlySet<string> = new Set(ARCHITECTURE_NODE_KINDS);

export class ArchitecturePaletteService {
  public resolvePalette(kind?: ArchitectureNodeKind): ArchitectureLayerPalette {
    return KIND_PALETTE[kind ?? "module"];
  }

  public parseNodeKind(rawKind: string | undefined): ArchitectureNodeKind | undefined {
    if (rawKind === undefined || !NODE_KIND_SET.has(rawKind)) {
      return undefined;
    }
    for (const kind of ARCHITECTURE_NODE_KINDS) {
      if (kind === rawKind) {
        return kind;
      }
    }
    return undefined;
  }
}

export const architecturePaletteService = new ArchitecturePaletteService();

export const resolvePalette = (kind?: ArchitectureNodeKind): ArchitectureLayerPalette =>
  architecturePaletteService.resolvePalette(kind);

export const parseNodeKind = (rawKind: string | undefined): ArchitectureNodeKind | undefined =>
  architecturePaletteService.parseNodeKind(rawKind);

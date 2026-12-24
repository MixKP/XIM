import {
  ARCHITECTURE_NODE_KINDS,
  KIND_PALETTE,
  type ArchitectureLayerPalette,
  type ArchitectureNodeKind,
} from "../../model/architecture-diagram.js";

const NODE_KIND_SET: ReadonlySet<string> = new Set(ARCHITECTURE_NODE_KINDS);

class ArchitecturePaletteService {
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

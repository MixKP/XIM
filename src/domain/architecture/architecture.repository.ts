import type { ArchitectureDiagramSpec } from "./architecture-diagram.model.js";

export interface ArchitectureRepository {
  saveDiagramXml(filePath: string, xml: string): Promise<void>;
  readDiagramXml(filePath: string): Promise<string | null>;
  scanWorkspaceArchitecture(workspaceRoot: string): Promise<ArchitectureDiagramSpec>;
}

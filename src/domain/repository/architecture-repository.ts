import type { ArchitectureDiagramSpec } from "../model/architecture-diagram.js";

export interface ArchitectureRepository {
  saveDiagramXml(filePath: string, xml: string): Promise<void>;
  readDiagramXml(filePath: string): Promise<string | null>;
  scanWorkspaceArchitecture(workspaceRoot: string): Promise<ArchitectureDiagramSpec>;
  saveMarkdownDoc?(filePath: string, markdown: string): Promise<void>;
}

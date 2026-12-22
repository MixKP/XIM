import type { CodeScanReport, CodeScanRequest } from "../model/code-scan.js";

export interface WorkspaceCodeScanner {
  scan(request: CodeScanRequest): Promise<CodeScanReport>;
}

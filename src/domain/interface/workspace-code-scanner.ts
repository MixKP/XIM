import type { CodeScanOutcome, CodeScanRequest } from "../model/code-scan.js";

export interface WorkspaceCodeScanner {
  scan(request: CodeScanRequest): Promise<CodeScanOutcome>;
}

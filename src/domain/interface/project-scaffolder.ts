import type { ScaffoldOutcome, ScaffoldRequest } from "../model/project-scaffold.js";
import type { GitWorkflowConfig } from "../model/setup-config.js";

export interface ProjectScaffolder {
  scaffold(request: ScaffoldRequest): Promise<ScaffoldOutcome>;
}

export type ProjectScaffolderFactory = (workflowConfig: GitWorkflowConfig) => ProjectScaffolder;

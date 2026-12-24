import type { GitWorkflowConfig } from "../model/setup-config.js";
import type {
  CommitOutcome,
  CommitRequest,
  MergeBranchOutcome,
  MergeBranchRequest,
  PrepareWorktreeOutcome,
  PrepareWorktreeRequest,
} from "../model/git-commit.js";

export interface GitWorkflowGateway {
  commit(request: CommitRequest): Promise<CommitOutcome>;
  mergeIntoDev(request: MergeBranchRequest): Promise<MergeBranchOutcome>;
  prepareWorktree(request: PrepareWorktreeRequest): Promise<PrepareWorktreeOutcome>;
}

export type GitWorkflowGatewayFactory = (workflowConfig: GitWorkflowConfig) => GitWorkflowGateway;

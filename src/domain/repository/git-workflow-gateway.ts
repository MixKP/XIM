import type { GitWorkflowConfig } from "../model/setup-config.js";
import type {
  CommitOutcome,
  CommitRequest,
  MergeBranchOutcome,
  MergeBranchRequest,
  PrepareWorktreeOutcome,
  PrepareWorktreeRequest,
} from "../model/git-commit.js";

export interface GitCommitGateway {
  commit(request: CommitRequest): Promise<CommitOutcome>;
}

export interface GitMergeGateway {
  mergeIntoDev(request: MergeBranchRequest): Promise<MergeBranchOutcome>;
}

export interface GitWorktreeGateway {
  prepareWorktree(request: PrepareWorktreeRequest): Promise<PrepareWorktreeOutcome>;
}

export interface GitWorkflowGateway extends GitCommitGateway, GitMergeGateway, GitWorktreeGateway {}

export type GitCommitGatewayFactory = (workflowConfig: GitWorkflowConfig) => GitCommitGateway;

export type GitWorkflowGatewayFactory = (workflowConfig: GitWorkflowConfig) => GitWorkflowGateway;

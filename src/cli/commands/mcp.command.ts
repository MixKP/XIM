import type {
  ArchitectureRepository,
  ArchitectureStudioLauncher,
} from "../../domain/architecture/architecture-types.js";
import type { GitWorkflowGatewayFactory } from "../../domain/git/git-commit.js";
import type { KnowledgeRepositoryFactory } from "../../domain/knowledge/knowledge.js";
import type { ProjectStackDetector } from "../../domain/knowledge/project-stack.js";
import type { ProjectScaffolderFactory } from "../../domain/scaffold/project-scaffold.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { ChangeVerifier } from "../../domain/verification/change-verification.js";
import { CreateCommitTool } from "../../mcp/tools/create-commit.tool.js";
import { DesignArchitectureTool } from "../../mcp/tools/design-architecture.tool.js";
import { DoctorTool } from "../../mcp/tools/doctor.tool.js";
import { GetKnowledgeTool } from "../../mcp/tools/get-knowledge.tool.js";
import { ListKnowledgeTool } from "../../mcp/tools/list-knowledge.tool.js";
import { MergeBranchTool } from "../../mcp/tools/merge-branch.tool.js";
import { PrepareWorktreeTool } from "../../mcp/tools/prepare-worktree.tool.js";
import { ReadArchitectureTool } from "../../mcp/tools/read-architecture.tool.js";
import { RecommendPatternTool } from "../../mcp/tools/recommend-pattern.tool.js";
import { ScaffoldProjectTool } from "../../mcp/tools/scaffold-project.tool.js";
import { VerifyChangesTool } from "../../mcp/tools/verify-changes.tool.js";
import { createXimMcpServer, startStdioMcpServer } from "../../mcp/xim-mcp.server.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export class McpCommand implements CliCommand {
  public readonly name = "mcp";
  public readonly group = "server" as const;
  public readonly summary = "mcp [--config <path>]";
  public readonly description = "Run the xim Stdio MCP server for AI clients";
  public readonly usage = "mcp [--config <path>]";
  public readonly options = [
    { flags: "--config <path>", description: "Use a custom xim.config.json file" },
  ] as const;
  public readonly examples = ["xim mcp"] as const;

  private readonly configLoader: ConfigLoader;
  private readonly createKnowledgeRepository: KnowledgeRepositoryFactory;
  private readonly createGitGateway: GitWorkflowGatewayFactory;
  private readonly stackDetector?: ProjectStackDetector;
  private readonly createProjectScaffolder?: ProjectScaffolderFactory;
  private readonly changeVerifier?: ChangeVerifier;
  private readonly architectureRepository?: ArchitectureRepository;
  private readonly architectureStudioLauncher?: ArchitectureStudioLauncher;

  public constructor(
    configLoader: ConfigLoader,
    createKnowledgeRepository: KnowledgeRepositoryFactory,
    createGitGateway: GitWorkflowGatewayFactory,
    stackDetector?: ProjectStackDetector,
    createProjectScaffolder?: ProjectScaffolderFactory,
    changeVerifier?: ChangeVerifier,
    architectureRepository?: ArchitectureRepository,
    architectureStudioLauncher?: ArchitectureStudioLauncher,
  ) {
    this.configLoader = configLoader;
    this.createKnowledgeRepository = createKnowledgeRepository;
    this.createGitGateway = createGitGateway;
    this.stackDetector = stackDetector;
    this.createProjectScaffolder = createProjectScaffolder;
    this.changeVerifier = changeVerifier;
    this.architectureRepository = architectureRepository;
    this.architectureStudioLauncher = architectureStudioLauncher;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let configPath: string | undefined;
    try {
      for (let index = 0; index < args.length; index += 1) {
        if (args[index] === "--config") {
          configPath = readRequiredFlagValue(args, index, "--config");
          index += 1;
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }

    const { config } = await this.configLoader.load(configPath);
    const repository = this.createKnowledgeRepository(config);
    const gitGateway = this.createGitGateway(config.gitWorkflow);
    const tools = [
      new ListKnowledgeTool(repository),
      new GetKnowledgeTool(repository),
      new RecommendPatternTool(repository, this.stackDetector),
      new DoctorTool(this.configLoader, this.createKnowledgeRepository, this.stackDetector),
      new CreateCommitTool(gitGateway, this.changeVerifier),
      new MergeBranchTool(gitGateway),
      new PrepareWorktreeTool(gitGateway),
      ...(this.changeVerifier !== undefined ? [new VerifyChangesTool(this.changeVerifier)] : []),
      ...(this.architectureRepository !== undefined
        ? [
            new DesignArchitectureTool(
              this.architectureRepository,
              this.architectureStudioLauncher,
            ),
            new ReadArchitectureTool(this.architectureRepository),
          ]
        : []),
      ...(this.createProjectScaffolder !== undefined
        ? [new ScaffoldProjectTool(this.createProjectScaffolder(config.gitWorkflow))]
        : []),
    ];

    const server = createXimMcpServer(config, tools, { repository });
    await startStdioMcpServer(server);
    return 0;
  }
}

import type {
  ArchitectureStudioSessionOutcome,
  LaunchArchitectureStudioRequest,
} from "../model/architecture-diagram.js";

export interface ArchitectureStudioLauncher {
  launchStudio(request: LaunchArchitectureStudioRequest): Promise<ArchitectureStudioSessionOutcome>;
}

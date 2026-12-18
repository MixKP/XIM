import type { DetectedStack } from "../model/project-stack.js";

export interface ProjectStackDetector {
  detect(workspacePath: string): Promise<DetectedStack>;
}

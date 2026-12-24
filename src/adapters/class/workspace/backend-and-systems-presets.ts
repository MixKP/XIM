import path from "node:path";
import type {
  GeneratedFileSpec,
  PresetBuildContext,
  PresetExecutionPlan,
} from "../../model/scaffold-preset.js";
import type { ScaffoldPresetStrategy } from "../../interface/scaffold-preset-strategy.js";

export class SpringBootPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "spring-boot" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const dependencies = context.template?.trim() || "web,validation,actuator";
    const archivePath = path.join(context.targetDir, ".xim-spring-starter.tgz");

    return {
      requiredBinaries: ["curl", "tar"],
      commands: [
        {
          cwd: context.targetDir,
          binary: "curl",
          args: [
            "-fsSL",
            "https://start.spring.io/starter.tgz",
            "-d",
            "type=maven-project",
            "-d",
            "language=java",
            "-d",
            "javaVersion=21",
            "-d",
            `dependencies=${dependencies}`,
            "-d",
            `name=${context.projectName}`,
            "-d",
            `artifactId=${context.projectName}`,
            "-o",
            archivePath,
          ],
          description: `Download Spring Boot starter (${dependencies})`,
        },
        {
          cwd: context.targetDir,
          binary: "tar",
          args: ["-xzf", archivePath, "-C", context.targetDir],
          description: "Extract Spring Boot starter archive",
        },
      ],
      files: [],
      cleanupPaths: [archivePath],
    };
  }
}

export class PythonUvPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "python-uv" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    return {
      requiredBinaries: ["uv"],
      commands: [
        {
          cwd: context.parentDir,
          binary: "uv",
          args: ["init", "--app", "--no-workspace", "--vcs", "none", context.targetDir],
          description: "Scaffold Python project with uv",
        },
      ],
      files: [],
    };
  }
}

export class GoModPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "go-mod" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const resolvedModule = context.moduleName?.trim() || context.projectName;
    const files: GeneratedFileSpec[] = [
      {
        filePath: path.join(context.targetDir, ".gitignore"),
        content: "bin/\ncoverage.out\n.env\n.DS_Store\n",
      },
      {
        filePath: path.join(context.targetDir, "cmd", context.projectName, "main.go"),
        content: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("ready")\n}\n',
      },
    ];

    return {
      requiredBinaries: ["go"],
      commands: [
        {
          cwd: context.targetDir,
          binary: "go",
          args: ["mod", "init", resolvedModule],
          description: `Initialize Go module ${resolvedModule}`,
        },
      ],
      files,
    };
  }
}

export class RustCargoPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "rust-cargo" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    return {
      requiredBinaries: ["cargo"],
      commands: [
        {
          cwd: context.parentDir,
          binary: "cargo",
          args: [
            "init",
            "--bin",
            "--vcs",
            "none",
            "--name",
            context.projectName,
            context.targetDir,
          ],
          description: "Scaffold Rust binary crate with cargo",
        },
      ],
      files: [],
    };
  }
}

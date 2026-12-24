import path from "node:path";
import {
  HONO_TEMPLATES,
  VITE_TEMPLATES,
  type PackageManager,
  type PlannedCommand,
} from "../../../domain/model/project-scaffold.js";
import type {
  GeneratedFileSpec,
  PresetBuildContext,
  PresetExecutionPlan,
} from "../../model/scaffold-preset.js";
import type { ScaffoldPresetStrategy } from "../../interface/scaffold-preset-strategy.js";

const VITE_TEMPLATE_SET: ReadonlySet<string> = new Set(VITE_TEMPLATES);
const HONO_TEMPLATE_SET: ReadonlySet<string> = new Set(HONO_TEMPLATES);

const buildPackageInstallCommand = (
  packageManager: PackageManager,
  targetDir: string,
): PlannedCommand => {
  return {
    cwd: targetDir,
    binary: packageManager,
    args: ["install"],
    description: `Install dependencies with ${packageManager}`,
  };
};

export class VitePresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "vite" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const resolvedTemplate = context.template?.trim() || "react-ts";
    if (!VITE_TEMPLATE_SET.has(resolvedTemplate)) {
      throw new Error(
        `Unsupported Vite template '${resolvedTemplate}'. Expected one of: ${VITE_TEMPLATES.join(", ")}.`,
      );
    }

    const createArgs =
      context.packageManager === "npm"
        ? [
            "create",
            "vite@latest",
            context.directoryArg,
            "--",
            "--template",
            resolvedTemplate,
            "--no-interactive",
          ]
        : [
            "create",
            "vite",
            context.directoryArg,
            "--template",
            resolvedTemplate,
            "--no-interactive",
          ];

    const commands: PlannedCommand[] = [
      {
        cwd: context.parentDir,
        binary: context.packageManager,
        args: createArgs,
        description: `Scaffold Vite (${resolvedTemplate}) app`,
      },
    ];

    if (!context.shouldSkipInstall) {
      commands.push(buildPackageInstallCommand(context.packageManager, context.targetDir));
    }

    return {
      requiredBinaries: [context.packageManager],
      commands,
      files: [],
    };
  }
}

export class NextjsPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "nextjs" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const args: string[] = [
      "--yes",
      "create-next-app@latest",
      context.directoryArg,
      "--yes",
      "--typescript",
      "--eslint",
      "--tailwind",
      "--app",
      "--src-dir",
      "--import-alias",
      "@/*",
      "--disable-git",
      `--use-${context.packageManager}`,
    ];

    if (context.shouldSkipInstall) {
      args.push("--skip-install");
    }

    return {
      requiredBinaries: ["npx"],
      commands: [
        {
          cwd: context.parentDir,
          binary: "npx",
          args,
          description: "Scaffold Next.js TypeScript App Router project",
        },
      ],
      files: [],
    };
  }
}

export class AngularPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "angular" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const args: string[] = [
      "--yes",
      "@angular/cli@latest",
      "new",
      context.projectName,
      "--directory",
      context.directoryArg,
      "--defaults",
      "--skip-git",
      "--strict",
      "--package-manager",
      context.packageManager,
    ];

    if (context.shouldSkipInstall) {
      args.push("--skip-install");
    }

    return {
      requiredBinaries: ["npx"],
      commands: [
        {
          cwd: context.parentDir,
          binary: "npx",
          args,
          description: "Scaffold strict Angular workspace",
        },
      ],
      files: [],
    };
  }
}

export class NestjsPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "nestjs" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    if (context.packageManager === "bun") {
      throw new Error(
        "NestJS CLI '--package-manager' supports 'npm', 'pnpm', or 'yarn' (not 'bun').",
      );
    }

    const args: string[] = [
      "--yes",
      "@nestjs/cli@latest",
      "new",
      context.projectName,
      "--directory",
      context.directoryArg,
      "--skip-git",
      "--strict",
      "--package-manager",
      context.packageManager,
    ];

    if (context.shouldSkipInstall) {
      args.push("--skip-install");
    }

    return {
      requiredBinaries: ["npx"],
      commands: [
        {
          cwd: context.parentDir,
          binary: "npx",
          args,
          description: "Scaffold strict NestJS TypeScript service",
        },
      ],
      files: [],
    };
  }
}

export class HonoPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "hono" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const resolvedTemplate = context.template?.trim() || "nodejs";
    if (!HONO_TEMPLATE_SET.has(resolvedTemplate)) {
      throw new Error(
        `Unsupported Hono template '${resolvedTemplate}'. Expected one of: ${HONO_TEMPLATES.join(", ")}.`,
      );
    }

    const args: string[] = [
      "create",
      "hono@latest",
      context.directoryArg,
      "--",
      "--template",
      resolvedTemplate,
      "--pm",
      context.packageManager,
    ];

    if (!context.shouldSkipInstall) {
      args.push("--install");
    }

    return {
      requiredBinaries: ["npm"],
      commands: [
        {
          cwd: context.parentDir,
          binary: "npm",
          args,
          description: `Scaffold Hono (${resolvedTemplate}) HTTP service`,
        },
      ],
      files: [],
    };
  }
}

export class TurborepoPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "turborepo" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const args: string[] = [
      "--yes",
      "create-turbo@latest",
      context.directoryArg,
      "--package-manager",
      context.packageManager,
    ];

    if (context.shouldSkipInstall) {
      args.push("--skip-install");
    }

    return {
      requiredBinaries: ["npx"],
      commands: [
        {
          cwd: context.parentDir,
          binary: "npx",
          args,
          description: "Scaffold Turborepo monorepo workspace",
        },
      ],
      files: [],
    };
  }
}

export class PnpmMonorepoPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "pnpm-monorepo" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const packageJson = {
      name: context.projectName,
      version: "0.1.0",
      private: true,
      workspaces: ["apps/*", "packages/*"],
      scripts: {
        build: `${context.packageManager} -r build`,
        check: `${context.packageManager} -r check`,
        test: `${context.packageManager} -r test`,
      },
    };

    const tsconfigBase = {
      compilerOptions: {
        target: "ES2023",
        lib: ["ES2023"],
        module: "NodeNext",
        moduleResolution: "NodeNext",
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: false,
        skipLibCheck: true,
        esModuleInterop: true,
        forceConsistentCasingInFileNames: true,
      },
    };

    const files: GeneratedFileSpec[] = [
      {
        filePath: path.join(context.targetDir, "pnpm-workspace.yaml"),
        content: 'packages:\n  - "apps/*"\n  - "packages/*"\n',
      },
      {
        filePath: path.join(context.targetDir, "package.json"),
        content: `${JSON.stringify(packageJson, null, 2)}\n`,
      },
      {
        filePath: path.join(context.targetDir, "tsconfig.base.json"),
        content: `${JSON.stringify(tsconfigBase, null, 2)}\n`,
      },
      {
        filePath: path.join(context.targetDir, ".gitignore"),
        content: "node_modules/\ndist/\ncoverage/\n.env\n.env.local\n.DS_Store\n",
      },
      {
        filePath: path.join(context.targetDir, "apps", ".gitkeep"),
        content: "",
      },
      {
        filePath: path.join(context.targetDir, "packages", ".gitkeep"),
        content: "",
      },
    ];

    const commands: PlannedCommand[] = context.shouldSkipInstall
      ? []
      : [buildPackageInstallCommand(context.packageManager, context.targetDir)];

    return {
      requiredBinaries: context.shouldSkipInstall ? [] : [context.packageManager],
      commands,
      files,
    };
  }
}

export class TsCleanPresetStrategy implements ScaffoldPresetStrategy {
  public readonly preset = "ts-clean" as const;

  public buildPlan(context: PresetBuildContext): PresetExecutionPlan {
    const packageJson = {
      name: context.projectName,
      version: "0.1.0",
      private: true,
      type: "module",
      scripts: {
        build: "tsc -p tsconfig.json",
        typecheck: "tsc --noEmit",
        lint: "eslint . --max-warnings 0",
        format: "prettier --write .",
        "format:check": "prettier --check .",
        check: "npm run typecheck && npm run lint && npm run format:check",
        test: "node --test",
      },
      devDependencies: {
        "@eslint/js": "^9.22.0",
        "@types/node": "^22.13.0",
        eslint: "^9.22.0",
        "eslint-config-prettier": "^10.1.1",
        prettier: "^3.5.3",
        typescript: "^5.8.2",
        "typescript-eslint": "^8.26.0",
      },
    };

    const tsconfig = {
      compilerOptions: {
        target: "ES2023",
        lib: ["ES2023"],
        types: ["node"],
        module: "NodeNext",
        moduleResolution: "NodeNext",
        outDir: "./dist",
        rootDir: "./src",
        strict: true,
        noUncheckedIndexedAccess: true,
        skipLibCheck: true,
        esModuleInterop: true,
        forceConsistentCasingInFileNames: true,
      },
      include: ["src/**/*.ts", "tests/**/*.ts"],
    };

    const eslintConfig = [
      'import eslint from "@eslint/js";',
      'import eslintConfigPrettier from "eslint-config-prettier";',
      'import tseslint from "typescript-eslint";',
      "",
      "export default tseslint.config(",
      '  { ignores: ["dist/**", "node_modules/**", "coverage/**"] },',
      "  eslint.configs.recommended,",
      "  ...tseslint.configs.recommendedTypeChecked.map((config) => ({",
      "    ...config,",
      '    files: ["src/**/*.ts", "tests/**/*.ts"],',
      "  })),",
      "  {",
      '    files: ["src/**/*.ts", "tests/**/*.ts"],',
      "    languageOptions: {",
      "      parserOptions: {",
      "        projectService: true,",
      "        tsconfigRootDir: import.meta.dirname,",
      "      },",
      "    },",
      "    rules: {",
      '      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],',
      '      "@typescript-eslint/explicit-module-boundary-types": "error",',
      '      "@typescript-eslint/no-explicit-any": "error",',
      "    },",
      "  },",
      "  eslintConfigPrettier,",
      ");",
      "",
    ].join("\n");

    const prettierConfig = {
      semi: true,
      singleQuote: false,
      trailingComma: "all",
      printWidth: 100,
    };

    const markdownlintConfig = {
      default: true,
      MD013: false,
      MD024: {
        siblings_only: true,
      },
      MD025: {
        front_matter_title: "",
      },
      MD060: false,
    };

    const files: GeneratedFileSpec[] = [
      {
        filePath: path.join(context.targetDir, "package.json"),
        content: `${JSON.stringify(packageJson, null, 2)}\n`,
      },
      {
        filePath: path.join(context.targetDir, "tsconfig.json"),
        content: `${JSON.stringify(tsconfig, null, 2)}\n`,
      },
      {
        filePath: path.join(context.targetDir, "eslint.config.mjs"),
        content: eslintConfig,
      },
      {
        filePath: path.join(context.targetDir, ".prettierrc.json"),
        content: `${JSON.stringify(prettierConfig, null, 2)}\n`,
      },
      {
        filePath: path.join(context.targetDir, ".markdownlint.json"),
        content: `${JSON.stringify(markdownlintConfig, null, 2)}\n`,
      },
      {
        filePath: path.join(context.targetDir, "README.md"),
        content: `# ${context.projectName}\n`,
      },
      {
        filePath: path.join(context.targetDir, ".gitignore"),
        content: "node_modules/\ndist/\ncoverage/\n.env\n.DS_Store\n",
      },
      {
        filePath: path.join(context.targetDir, "src", "domain", ".gitkeep"),
        content: "",
      },
      {
        filePath: path.join(context.targetDir, "src", "adapters", ".gitkeep"),
        content: "",
      },
      {
        filePath: path.join(context.targetDir, "src", "index.ts"),
        content: "export {};\n",
      },
      {
        filePath: path.join(context.targetDir, "tests", ".gitkeep"),
        content: "",
      },
    ];

    const commands: PlannedCommand[] = context.shouldSkipInstall
      ? []
      : [buildPackageInstallCommand(context.packageManager, context.targetDir)];

    return {
      requiredBinaries: context.shouldSkipInstall ? [] : [context.packageManager],
      commands,
      files,
    };
  }
}

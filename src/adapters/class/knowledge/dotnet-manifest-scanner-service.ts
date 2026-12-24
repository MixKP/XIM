import type { Dirent } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import type { DotnetDirectoryScan } from "../../model/dotnet-directory-scan.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";

const DOTNET_PROJECT_EXTENSIONS = [".csproj", ".vbproj", ".fsproj", ".sln", ".slnx"] as const;

const DOTNET_BUILD_PROJECT_EXTENSIONS = [".csproj", ".vbproj", ".fsproj"] as const;

const ASP_LEGACY_MARKER_FILE_SET: ReadonlySet<string> = new Set([
  "web.config",
  "global.asax",
  "global.asa",
  "_pagestart.cshtml",
  "_pagestart.vbhtml",
  "_appstart.cshtml",
  "_appstart.vbhtml",
  "_viewstart.cshtml",
]);

const NET_FRAMEWORK_MARKER_FILE_SET: ReadonlySet<string> = new Set([
  "packages.config",
  "app.config",
]);

const NET_FRAMEWORK_MARKER_EXTENSIONS = [".edmx", ".svc", ".asmx"] as const;

const ASP_DOTNET_PROJECT_MARKERS = [
  "Microsoft.NET.Sdk.Web",
  "Microsoft.NET.Sdk.Razor",
  "Microsoft.NET.Sdk.BlazorWebAssembly",
  "Microsoft.AspNetCore",
  "Microsoft.AspNet.",
  "System.Web",
] as const;

const NET_FRAMEWORK_PROJECT_MARKERS = [
  "<TargetFrameworkVersion>v",
  'ToolsVersion="',
  "System.Data.Entity",
  "System.ServiceModel",
  "System.Runtime.Remoting",
] as const;

const NET_FRAMEWORK_TFM_PATTERN = /<TargetFrameworks?>[^<]*\bnet4\d{1,2}\b/i;

const WEB_CONFIG_NETFX_TARGET_PATTERN = /targetFramework\s*=\s*"[234]\./i;

const readDirectoryFileNames = async (dirPath: string): Promise<readonly string[]> => {
  let entries: Dirent[];
  try {
    entries = await readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
};

const findProjectFileFromNames = async (
  dirPath: string,
  fileNames: readonly string[],
): Promise<string | null> => {
  if (await filesystemPathService.pathExists(path.join(dirPath, "Directory.Build.props"))) {
    return "Directory.Build.props";
  }
  const matched = fileNames.find((name) =>
    DOTNET_PROJECT_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext)),
  );
  return matched ?? null;
};

const findAspMarkerFromNames = (fileNames: readonly string[]): string | null => {
  const matched = fileNames.find((name) => ASP_LEGACY_MARKER_FILE_SET.has(name.toLowerCase()));
  return matched ?? null;
};

const findNetFrameworkMarkerFromNames = (fileNames: readonly string[]): string | null => {
  const matched = fileNames.find((name) => {
    const lower = name.toLowerCase();
    return (
      NET_FRAMEWORK_MARKER_FILE_SET.has(lower) ||
      NET_FRAMEWORK_MARKER_EXTENSIONS.some((ext) => lower.endsWith(ext))
    );
  });
  return matched ?? null;
};

const inspectBuildProjects = async (
  dirPath: string,
  fileNames: readonly string[],
): Promise<{ readonly hasAspProject: boolean; readonly hasNetFxProject: boolean }> => {
  const buildFiles = fileNames.filter((name) =>
    DOTNET_BUILD_PROJECT_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext)),
  );
  let hasAspProject = false;
  let hasNetFxProject = false;

  for (const fileName of buildFiles) {
    const content = await filesystemPathService.readTextFileIfPresent(path.join(dirPath, fileName));
    if (content === null) {
      continue;
    }
    if (ASP_DOTNET_PROJECT_MARKERS.some((marker) => content.includes(marker))) {
      hasAspProject = true;
    }
    if (
      NET_FRAMEWORK_PROJECT_MARKERS.some((marker) => content.includes(marker)) ||
      NET_FRAMEWORK_TFM_PATTERN.test(content)
    ) {
      hasNetFxProject = true;
    }
  }

  return { hasAspProject, hasNetFxProject };
};

const hasNetFrameworkWebConfig = async (
  dirPath: string,
  fileNames: readonly string[],
): Promise<boolean> => {
  const webConfigName = fileNames.find((name) => name.toLowerCase() === "web.config");
  if (webConfigName === undefined) {
    return false;
  }
  const content = await filesystemPathService.readTextFileIfPresent(
    path.join(dirPath, webConfigName),
  );
  if (content === null) {
    return false;
  }
  return (
    WEB_CONFIG_NETFX_TARGET_PATTERN.test(content) ||
    content.includes("System.Data.Entity") ||
    content.includes("System.ServiceModel")
  );
};

class DotnetManifestScannerService {
  public async hasAnyDotNetOrAspManifest(dirPath: string): Promise<boolean> {
    const fileNames = await readDirectoryFileNames(dirPath);
    if ((await findProjectFileFromNames(dirPath, fileNames)) !== null) {
      return true;
    }
    if (findAspMarkerFromNames(fileNames) !== null) {
      return true;
    }
    return findNetFrameworkMarkerFromNames(fileNames) !== null;
  }

  public async scanDirectory(dirPath: string): Promise<DotnetDirectoryScan> {
    const fileNames = await readDirectoryFileNames(dirPath);
    const projectFile = await findProjectFileFromNames(dirPath, fileNames);
    const aspMarkerFile = findAspMarkerFromNames(fileNames);
    const netFrameworkMarkerFile = findNetFrameworkMarkerFromNames(fileNames);

    if (projectFile === null && aspMarkerFile === null && netFrameworkMarkerFile === null) {
      return {
        projectFile: null,
        aspMarkerFile: null,
        netFrameworkMarkerFile: null,
        hasDotNetLanguage: false,
        hasAspFramework: false,
        hasNetFramework: false,
      };
    }

    const { hasAspProject, hasNetFxProject } = await inspectBuildProjects(dirPath, fileNames);
    const hasNetFxWebConfig = await hasNetFrameworkWebConfig(dirPath, fileNames);

    return {
      projectFile,
      aspMarkerFile,
      netFrameworkMarkerFile,
      hasDotNetLanguage: projectFile !== null || netFrameworkMarkerFile !== null,
      hasAspFramework: hasAspProject || aspMarkerFile !== null,
      hasNetFramework: hasNetFxProject || hasNetFxWebConfig || netFrameworkMarkerFile !== null,
    };
  }
}

export const dotnetManifestScannerService = new DotnetManifestScannerService();

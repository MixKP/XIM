export interface DotnetDirectoryScan {
  readonly projectFile: string | null;
  readonly aspMarkerFile: string | null;
  readonly netFrameworkMarkerFile: string | null;
  readonly hasDotNetLanguage: boolean;
  readonly hasAspFramework: boolean;
  readonly hasNetFramework: boolean;
}

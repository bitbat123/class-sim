export type Mode = "manual" | "project";
export type ProjectKind = "dev" | "pdpr" | "cmake";
export type Optimization = "debug" | "release";
export type Theme = "light" | "dark";
export type SidebarView = "explorer" | "search" | "project";
export type BottomTab = "build" | "problems" | "run";

export interface ToolchainInfo {
  gccVersion: string;
  gppVersion: string;
  cmakeVersion: string;
  ninjaVersion: string;
  gccPath: string;
  gppPath: string;
  cmakePath: string;
  ninjaPath: string;
  root: string;
}

export interface AppInfo {
  name: string;
  version: string;
  toolchain: ToolchainInfo;
}

export interface FileNode {
  name: string;
  path: string;
  isDir: boolean;
  extension: string | null;
  children: FileNode[] | null;
}

export interface FolderView {
  root: string;
  name: string;
  tree: FileNode[];
}

export interface ProjectSummary {
  kind: ProjectKind;
  name: string;
  path: string;
  root: string;
  standard: string;
  optimization: Optimization;
  sources: string[];
  includeDirs: string[];
  executableName: string;
  entryFile: string;
}

export interface NewProjectInput {
  kind: ProjectKind;
  name: string;
  parentDir: string;
  standard: string;
  optimization: Optimization;
  template: "console" | "blank";
}

export interface BuildDiagnostic {
  file: string;
  line: number;
  column: number;
  severity: "error" | "warning" | "info";
  message: string;
}

export interface BuildResult {
  success: boolean;
  executable: string | null;
  diagnostics: BuildDiagnostic[];
  output: string;
  command: string;
  durationMs: number;
}

export interface RunResult {
  executable: string;
  success: boolean;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  durationMs: number;
  command: string;
}

export interface SearchMatch {
  path: string;
  relativePath: string;
  line: number;
  column: number;
  preview: string;
}

export interface SearchResponse {
  results: SearchMatch[];
  truncated: boolean;
}

export interface OpenTab {
  path: string;
  name: string;
  content: string;
  savedContent: string;
  language: string;
}

export interface Session {
  root: string | null;
  name: string | null;
  project: ProjectSummary | null;
  tree: FileNode[];
  tabs: OpenTab[];
  activePath: string | null;
  expanded: string[];
  lastExecutable: string | null;
  lastWorkingDir: string | null;
}

export interface BuildLog {
  result: BuildResult;
  label: string;
  finishedAt: number;
  root: string;
}

export interface Settings {
  theme: Theme;
  fontSize: number;
  standard: string;
  optimization: Optimization;
}

export interface RecentItem {
  kind: "manual" | ProjectKind;
  path: string;
  name: string;
  lastOpened: number;
}

export interface JumpTarget {
  path: string;
  line: number;
  column: number;
  nonce: number;
}
